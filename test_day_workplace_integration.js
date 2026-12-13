'use strict';
// Production Day controllers with a small DOM and a fault-injectable checkpoint
// sink. Coordinates are declared proximity fixtures, never earned case evidence.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const tests=[];
function test(name,run){tests.push([name,run]);}
function clone(value){return JSON.parse(JSON.stringify(value));}
function documentMock(){
  const nodes=new Map(),listeners=new Map(),doc={activeElement:null,addEventListener(type,callback){if(!listeners.has(type))listeners.set(type,[]);listeners.get(type).push(callback);}};
  // This models handler ownership and selector membership, not browser layout
  // or native Tab navigation. Browser/device acceptance remains a separate gate.
  doc.key=function(key,options={}){
    const event=Object.assign({key,target:doc.activeElement,shiftKey:false,defaultPrevented:false,
      preventDefault(){this.defaultPrevented=true;},stopPropagation(){this.propagationStopped=true;},stopImmediatePropagation(){this.immediateStopped=true;}},options);
    for(const callback of listeners.get('keydown')||[]){callback(event);if(event.immediateStopped)break;}
    return event;
  };
  function node(id,tag='div'){
    const classes=new Set(),n={id,tagName:tag.toUpperCase(),isConnected:true,hidden:false,disabled:false,value:'',dataset:{},attributes:{},children:[],scrollTop:0,
      classList:{add(...xs){xs.forEach(x=>classes.add(x));},remove(...xs){xs.forEach(x=>classes.delete(x));},contains(x){return classes.has(x);}},
      setAttribute(k,v){this.attributes[k]=String(v);},getAttribute(k){return this.attributes[k]??null;},removeAttribute(k){delete this.attributes[k];},
      appendChild(child){this.children.push(child);child.parentElement=this;if(child.id)nodes.set(child.id,child);return child;},remove(){this.isConnected=false;if(this.id)nodes.delete(this.id);},
      focus(){doc.activeElement=this;},getClientRects(){return this.hidden?[]:[{width:100,height:44}];}};
    function attrs(target,source){for(const attr of source.matchAll(/([\w-]+)(?:="([^"]*)")?/g)){const [_,key,value='']=attr;if(key.startsWith('data-'))target.dataset[key.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())]=value;else if(key==='disabled')target.disabled=true;else if(key==='value')target.value=value;else if(key==='class')value.split(/\s+/).forEach(c=>target.classList.add(c));target.attributes[key]=value;}}
    Object.defineProperty(n,'innerHTML',{get(){return this.html||'';},set(html){
      this.html=String(html);this.children.forEach(x=>x.isConnected=false);this.children=[];
      for(const match of this.html.matchAll(/<(button|textarea|select|summary|h2)\b([^>]*)>([\s\S]*?)<\/\1>/g)){
        const child=node('',match[1]);attrs(child,match[2]);child.textContent=match[3].replace(/<[^>]*>/g,'');
        if(match[1]==='textarea')child.value=child.textContent;
        if(match[1]==='select'){const option=match[3].match(/<option\b[^>]*value="([^"]*)"/);child.value=option?option[1]:'';}
        this.appendChild(child);
      }
      for(const match of this.html.matchAll(/<input\b([^>]*)>/g)){const child=node('','input');attrs(child,match[1]);this.appendChild(child);}
    }});
    n.querySelectorAll=function(selector){
      if(selector.includes('data-workplace-action'))return this.children.filter(x=>x.dataset.workplaceAction);
      if(selector.includes('data-day-action'))return this.children.filter(x=>x.dataset.dayAction);
      const tags=Array.from(selector.matchAll(/(?:^|,)\s*(?:#[\w-]+\s+)?(button|input|select|textarea|summary)\b/g),match=>match[1].toUpperCase());
      return this.children.filter(x=>(tags.length?tags:['BUTTON','INPUT','SELECT','TEXTAREA','SUMMARY']).includes(x.tagName)&&!x.disabled);
    };
    n.querySelector=function(selector){
      if(this.id==='dialogue')return nodes.get('dlg-text').querySelector(selector);
      if(selector==='button')return this.children.find(x=>x.tagName==='BUTTON')||null;
      const data=selector.match(/\[data-([\w-]+)(?:="([^"]*)")?\]/);
      if(data){const key=data[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return this.children.find(x=>Object.hasOwn(x.dataset,key)&&(data[2]===undefined||x.dataset[key]===data[2]))||null;}
      return null;
    };
    return n;
  }
  doc.body=node('body');doc.head=node('head');doc.createElement=tag=>node('',tag);doc.getElementById=id=>nodes.get(id)||null;
  for(const id of ['dialogue','dlg-text','dlg-name','dlg-options','title-screen'])nodes.set(id,node(id));
  nodes.get('title-screen').classList.add('hidden');doc.activeElement=node('origin','button');
  doc.querySelector=selector=>nodes.get('dlg-text').querySelector(selector);
  doc.querySelectorAll=selector=>nodes.get('dlg-text').querySelectorAll(selector);
  return doc;
}
async function boot(options={}){
  const values=new Map(),storage={writes:0,getItem(k){return values.get(k)||null;},setItem(k,v){this.writes++;values.set(k,String(v));},removeItem(k){values.delete(k);}};
  const tickets=[{id:1,name:'Open ticket',dept:'Finance',age:7,type:{id:'printer'}},{id:2,name:'New ticket',dept:'HR',type:{id:'ad'}},{id:3,name:'Done ticket',dept:'Engineering',done:true,age:9,type:{id:'vpn'}},{id:4,name:'Ambient colleague',ambient:true,age:4,type:{id:'dns'}}];
  tickets.forEach((ticket,i)=>Object.assign(ticket,{x:10+i*3,y:20}));
  const ctx=vm.createContext({console,document:documentMock(),localStorage:storage,Promise,setTimeout:null,clearTimeout(){},
    S:{day:1,clock:540,budget:1000,xp:0,rep:{Engineering:1,Finance:2,HR:1},tickets,ticketsDone:3,ticketsTotal:8,npcs:tickets,
      px:21,py:16,map:Array.from({length:32},()=>Array(42).fill(0)),meta:{campaignAct1Native:{shipping:{x:8,y:26},plating:{x:18,y:26},standup:{x:34,y:12},access:{x:38,y:12}}},inDialog:false,inBattle:false,nightMode:false},
    toast(message){ctx.lastToast=message;},updateHUD(){ctx.hudUpdates++;}});
  ctx.window=ctx;ctx.saveCalls=0;ctx.hudUpdates=0;ctx.saveMode='ok';
  ctx.scriptLoads=[];
  const append=ctx.document.head.appendChild.bind(ctx.document.head);
  ctx.document.head.appendChild=function(element){
    append(element);
    if(element.tagName==='SCRIPT'){
      const file=element.src.split('?')[0];assert(/^runtime_day_[a-z_]+\.js$/.test(file),'Only declared local runtime modules can load');ctx.scriptLoads.push(file);
      Promise.resolve().then(()=>{try{vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx,{filename:file});if(element.onload)element.onload();}catch(error){if(element.onerror)element.onerror(error);else throw error;}});
    }
    return element;
  };
  if(options.restored){ctx.S=clone(options.restored);ctx.S.inDialog=false;ctx.S.inBattle=false;ctx.persisted=JSON.stringify(ctx.S);}
  ctx.save=function(){ctx.saveCalls++;if(ctx.saveMode==='false')return false;if(ctx.saveMode==='throw')throw Error('Injected checkpoint failure');ctx.persisted=JSON.stringify(ctx.S);storage.setItem('techops_save',ctx.persisted);return true;};
  // Like game.js, rank is lexical and is deliberately not window.rank.
  vm.runInContext("const rank = () => ({name:S.xp>=15?'Senior Technician':'Technician'});",ctx);
  for(const file of ['campaign_act1.js','campaign_act1_investigations.js','runtime_day_cases.js','runtime_day_world.js','runtime_day_diagrams.js','runtime_day_doors.js'].concat(options.lazy?[]:['runtime_day_workplace_cases.js','runtime_day_workplace_model.js']))vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx,{filename:file});
  const C=ctx.TechOpsCampaign,c=C.createInitialState();C.assignTicket(c,'shipping_cannot_print','mike');C.assignTicket(c,'plating_workstation_down','amit');C.assignTicket(c,'impossible_access_event','mike');C.completeStandup(c);C.completeWorkstation(c,{feliciaVideoSkipped:true});C.save(c,storage);
  ctx.dlg=function(name,body,options){if(ctx.TechOpsDayExperience)ctx.TechOpsDayExperience.release();ctx.S.inDialog=true;ctx.dialog={name,body,options};ctx.document.getElementById('dlg-name').textContent=name;ctx.document.getElementById('dlg-text').innerHTML=body;ctx.document.getElementById('dialogue').classList.remove('hidden');};
  ctx.closeDlg=function(){if(ctx.TechOpsDayExperience)ctx.TechOpsDayExperience.release();ctx.S.inDialog=false;ctx.dialog=null;ctx.document.getElementById('dialogue').classList.add('hidden');};
  ctx.TechOpsDayAudio={emit(){},unlock(){},onContext(){},resume(){}};
  ctx.TechOpsCampaignNativeAct1={openWorkstation(){return true;},openTicketFollowUp(){return true;},recordAccessEvidence(){return true;}};
  for(const file of ['runtime_day.js'].concat(options.lazy?[]:['runtime_day_workplace.js']))vm.runInContext(fs.readFileSync(path.join(__dirname,file),'utf8'),ctx,{filename:file});
  const W=ctx.TechOpsDayWorld,X=ctx.TechOpsDayExperience,F=ctx.TechOpsDayCases;
  if(!options.lazy)await ctx.TechOpsDayWorkplace.load();W.ensureWorld();
  const canonical=storage.getItem(C.SAVE_KEY||'techops_hero_campaign_v1');
  function move(id){const route=W.route(id);assert(route.ok,route.message);const end=route.path.at(-1);ctx.S.px=end.x;ctx.S.py=end.y;assert(W.at(id));}
  function buttons(prefix){return ctx.document.getElementById('dlg-text').children.filter(el=>el.dataset[prefix]);}
  function control(action,value,prefix='workplaceAction'){const el=buttons(prefix).find(el=>el.dataset[prefix]===action&&(value===undefined||el.dataset.value===value));assert(el,'Missing control '+action+' '+value);return el;}
  function click(action,value,prefix='workplaceAction'){const el=control(action,value,prefix);assert(!el.disabled,'Disabled control '+action+' '+value);return el.onclick();}
  function input(name,value){const el=ctx.document.querySelector('[data-workplace-input="'+name+'"]');assert(el,'Missing input '+name);el.value=value;}
  function transact(action,payload={}){const p=ctx.TechOpsDayWorkplace;return p.transact(action,Object.assign({expectedRevision:p.active().revision},payload));}
  function state(){return clone({workplace:ctx.S.meta.workplace,dayCases:ctx.S.meta.dayCases,clock:ctx.S.clock,budget:ctx.S.budget,xp:ctx.S.xp,rep:ctx.S.rep,pendingPromo:ctx.S.pendingPromo,tickets:ctx.S.tickets,ticketsDone:ctx.S.ticketsDone,ticketsTotal:ctx.S.ticketsTotal});}
  function surface(name){if(X.active().surface!==name)click(name,undefined,'dayAction');assert.equal(X.active().surface,name);}
  function prepareField(id){
    X.exit();move(id);assert(X.openDevice(id));const def=F.definition(id);
    for(const evidence of def.evidence){surface(evidence.surface);assert(X.transact('observe',evidence.id));}
    assert(X.transact('hypothesis',def.correctHypothesis));assert(X.transact('authorize'));surface(def.repairSurface);assert(X.transact('repair'));surface('screen');assert(X.transact('technical'));return def;
  }
  function openRequest(id){assert(ctx.TechOpsDayWorkplace.open('request',id));}
  function diagnoseRemote(id){openRequest(id);assert(click('remote_consent',id));for(const e of ctx.TechOpsDayWorkplaceModel.REMOTE_DEFINITIONS[id].evidence)assert(click('remote_observe',id+'/'+e.id));assert(click('remote_hypothesis',id+'/'+ctx.TechOpsDayWorkplaceModel.REMOTE_DEFINITIONS[id].correctHypothesis));}
  return {ctx,C,get P(){return ctx.TechOpsDayWorkplace;},W,X,get M(){return ctx.TechOpsDayWorkplaceModel;},F,storage,canonical,move,control,click,input,transact,state,surface,prepareField,openRequest,diagnoseRemote,html:()=>ctx.document.getElementById('dlg-text').innerHTML};
}

async function diagnoseWest(){
  const b=await boot();
  assert(b.P.open('west'));
  for(const step of ['receive','labels','call','compare','link'])assert(b.click('west_'+step));
  return b;
}
test('all nine Workplace sections and nested work orders retain an active parent without writing gameplay state',async()=>{
  const b=await boot(),before=b.state(),writes=b.ctx.saveCalls;
  const sections=['overview','impact','west','release','field','rooms','inventory','remote','report'];
  function checkNavigation(selected){
    const nav=b.html().match(/<nav\b[^>]*class="workplace-tabs"[^>]*>([\s\S]*?)<\/nav>/)[1];
    assert.deepEqual(Array.from(nav.matchAll(/data-value="([^"]+)"/g),match=>match[1]),sections);
    assert.equal((nav.match(/aria-current="page"/g)||[]).length,1);
    assert.match(nav,new RegExp('data-value="'+selected+'" aria-current="page"'));
  }
  for(const section of sections){assert(b.P.open(section));checkNavigation(section);}
  assert(b.P.open('asset','OPS-MAC-001'));checkNavigation('inventory');
  assert(b.P.open('procurement'));checkNavigation('inventory');
  b.openRequest('remote_vpn_profile');checkNavigation('remote');
  assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});
test('overview presents the existing critical office priority before linked work and optional cards',async()=>{
  const b=await boot();b.ctx.S.tickets[0].critical=true;const before=b.state(),writes=b.ctx.saveCalls;
  assert(b.P.open('overview'));const html=b.html(),priority=html.indexOf('data-workplace-priority="1"');
  assert(priority>=0);assert(priority<html.indexOf('class="release-summary"'));assert(priority<html.indexOf('class="workplace-metrics"'));assert(priority<html.indexOf('class="workplace-grid"'));
  assert.match(html,/A critical office incident is open/);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);
});
test('service-impact dependencies and linked routes remain evidence-safe views of their owning work orders',async()=>{
  const b=await boot(),before=b.state(),writes=b.ctx.saveCalls;assert(b.P.open('impact'));
  const html=b.html();assert.equal((html.match(/data-service-card=/g)||[]).length,9);
  assert.doesNotMatch(html,/removed at authorization|malformed batch|Drawing publisher still paused|SW-2|carton 616/);
  for(const id of ['harbor_meet','shipping_cannot_print','drawing_release','west_inc307']){
    const card=html.match(new RegExp('<article data-service-card="'+id+'"[^>]*>[\\s\\S]*?<\\/article>'))[0];
    assert(card.indexOf('workplace-service-map')<card.indexOf('<details'));
    assert.match(card,/class="workplace-service-status"/);
  }
  const controls=b.ctx.document.getElementById('dlg-text').children;
  const drawings=controls.find(control=>control.textContent==='Review Drawings');
  const west=controls.find(control=>control.textContent==='Review West Wing');
  assert(drawings&&west);assert(drawings.onclick());assert.equal(b.P.active().tab,'release');
  assert.equal(west.onclick(),false,'A route retained from the replaced impact view must stay inert');
  assert(b.P.open('impact'));const fresh=b.ctx.document.getElementById('dlg-text').children.find(control=>control.textContent==='Review West Wing');
  assert(fresh.onclick());assert.equal(b.P.active().tab,'west');
  assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});
test('either DT-214 final requester callback rolls back failed saves and commits one retained-notes reward across Continue',async()=>{
  for(const final of ['quality','assembly']){
    const b=await boot();assert(b.P.open('release'));
    for(const id of ['network','source','mirror','queue'])assert(b.click('release_observe',id));
    assert(b.click('release_hypothesis','publisher'));assert(b.click('release_authorize'));
    b.move('mike_desk');assert(b.P.open('release'));assert(b.click('release_repair'));assert(b.click('release_technical'));assert.equal(b.ctx.S.xp,0);
    if(final==='assembly')assert(b.click('release_quality'));
    assert(b.click('release_assembly'));assert.equal(b.ctx.S.meta.workplace.release.assemblyStale,true);
    assert(b.click('release_refresh'));assert.equal(b.ctx.S.meta.workplace.release.refreshed,true);assert.equal(b.ctx.S.meta.workplace.release.assemblyVerified,false);
    if(final==='quality')assert(b.click('release_assembly'));
    const before=b.state(),saved=b.ctx.persisted;assert.equal(before.xp,0);assert.equal(before.workplace.release.phase,'requester');
    for(const failure of ['false','throw']){
      b.ctx.saveMode=failure;assert.equal(b.click('release_'+final),false);
      assert.deepEqual(b.state(),before);assert.equal(b.ctx.persisted,saved);
      assert.equal(b.ctx.S.meta.workplace.release[final+'Verified'],false);
      assert.equal(b.ctx.S.meta.workplace.release.refreshed,true);assert(b.control('release_'+final));
    }
    b.ctx.saveMode='ok';const retained=b.control('release_'+final),priorWrites=b.ctx.saveCalls;assert(retained.onclick());
    const after=b.state();assert.equal(after.workplace.release.phase,'complete');assert.equal(after.xp,25);assert.equal(after.rep.Engineering,2);
    assert.equal(after.pendingPromo,'Senior Technician');assert.equal(after.clock,before.clock+2);assert.equal(after.budget,before.budget);
    assert.deepEqual(after.tickets.map(ticket=>ticket.age),before.tickets.map(ticket=>ticket.done||ticket.ambient?ticket.age:(ticket.age||0)+2));
    assert.equal(b.ctx.saveCalls,priorWrites+1);assert.equal(retained.onclick(),false);assert.deepEqual(b.state(),after);assert.equal(b.ctx.saveCalls,priorWrites+1);
    assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
    const restored=await boot({restored:JSON.parse(b.ctx.persisted)});assert(restored.P.open('release'));assert.deepEqual(restored.state(),after);
    assert(restored.transact('release_'+final));assert.deepEqual(restored.state(),after);assert.equal(restored.ctx.saveCalls,0);
    assert.equal(restored.storage.getItem(restored.C.SAVE_KEY||'techops_hero_campaign_v1'),restored.canonical);
  }
});
test('West Wing work rechecks the open incident, physical rack and change approval at each step',async()=>{
  const b=await diagnoseWest(),before=b.state();
  assert.equal(b.transact('west_trace'),false);
  assert.deepEqual(b.state(),before);
  b.move('west_rack');
  assert(b.P.open('report'));
  assert.equal(b.transact('west_trace'),false);
  assert.deepEqual(b.state(),before);
  assert(b.P.open('west'));
  assert(b.transact('west_trace'));
  assert(b.transact('west_inspect'));
  const inspected=b.state(),authorization=b.control('west_authorize');
  assert.equal(b.transact('west_seat'),false);
  assert.equal(authorization.onclick(),false,'A control from the previous view must stay inert');
  assert.deepEqual(b.state(),inspected);
  assert(b.click('west_authorize'));
  b.move('mike_desk');
  const authorized=b.state(),writes=b.ctx.saveCalls;
  assert.equal(b.transact('west_seat'),false,'A saved approval does not put Mike at the rack');
  assert.deepEqual(b.state(),authorized);
  assert.equal(b.ctx.saveCalls,writes);
});
test('West Wing callbacks resume mid-incident and commit the final reward, promotion and aging exactly once',async()=>{
  const original=await diagnoseWest();
  original.move('west_rack');
  assert(original.P.open('west'));
  assert(original.transact('west_trace'));
  assert(original.transact('west_inspect'));
  assert(original.click('west_authorize'));
  assert(original.transact('west_seat'));
  assert(original.click('west_test'));
  assert(original.click('west_meeting'));
  const b=await boot({restored:JSON.parse(original.ctx.persisted)});
  assert(b.P.open('west'));
  assert.deepEqual(b.state(),original.state());
  assert.equal(b.P.active().west.verified,1);
  assert.equal(b.ctx.S.xp,0);
  assert.equal(b.ctx.saveCalls,0);
  for(const step of ['sync','reconcile','scan'])assert(b.click('west_'+step));
  const before=b.state(),checkpoint=b.ctx.persisted;
  assert.equal(b.P.active().west.verified,2);
  assert.equal(before.xp,0);
  assert.equal(before.clock,565);
  assert.deepEqual(before.tickets.map(t=>t.age),[32,25,9,4]);
  for(const failure of ['false','throw']){
    b.ctx.saveMode=failure;
    const writes=b.ctx.saveCalls;
    assert.equal(b.click('west_print'),false);
    assert.equal(b.ctx.saveCalls,writes+1,'The final action reached the checkpoint sink');
    assert.equal(b.ctx.persisted,checkpoint);
    assert.deepEqual(b.state(),before);
    assert.equal(b.P.active().west.verified,2);
  }
  b.ctx.saveMode='ok';
  const finalButton=b.control('west_print');
  assert(finalButton.onclick());
  const after=b.state(),writes=b.ctx.saveCalls;
  assert.equal(b.P.active().west.complete,true);
  assert.equal(after.xp,30);
  assert.equal(after.rep.Engineering,2);
  assert.equal(after.pendingPromo,'Senior Technician');
  assert.equal(after.clock,567);
  assert.deepEqual(after.tickets.map(t=>t.age),[34,27,9,4]);
  assert.equal(finalButton.onclick(),false);
  assert.deepEqual(b.state(),after);
  assert.equal(b.ctx.saveCalls,writes);
  const restored=await boot({restored:JSON.parse(b.ctx.persisted)});
  assert(restored.P.open('west'));
  assert.deepEqual(restored.state(),after);
  restored.transact('west_print');
  assert.deepEqual(restored.state(),after);
  assert.equal(restored.ctx.saveCalls,0);
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});
test('inventory actions require the physical desk and save one budget/time transaction',async()=>{
  const b=await boot();assert(!b.X.desktopNearby());assert(b.P.open('procurement'));
  const before=b.state();assert.equal(b.transact('order',{catalogId:'keyboard'}),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,0);
  b.move('mike_desk');assert(b.P.open('procurement'));assert(b.click('order','keyboard'));
  assert.equal(b.ctx.S.budget,975);assert.equal(b.ctx.S.clock,543);assert.equal(b.ctx.S.meta.workplace.orders.length,1);assert.equal(b.ctx.saveCalls,1);
  assert.equal(b.ctx.S.tickets[0].age,10);assert.equal(b.ctx.S.tickets[1].age,3);assert.equal(b.ctx.S.tickets[2].age,9);assert.equal(b.ctx.S.tickets[3].age,4);
  assert.strictEqual(b.ctx.S.tickets[0],b.ctx.S.npcs[0]);assert.equal(JSON.parse(b.ctx.persisted).meta.workplace.orders.length,1);
});
test('the real Clear Head morning permits stock and remote support from 08:30 with the starting budget',async()=>{
  // game.js starts with $80/stress10; v733 setupDay gives that Clear Head
  // shift an 08:30 clock. Clock-in unlocks work without resetting this time.
  const stock=await boot();Object.assign(stock.ctx.S,{clock:510,budget:80});stock.move('mike_desk');assert(stock.P.open('procurement'));
  assert.match(stock.html(),/08:30/);assert(stock.click('order','keyboard'));assert.equal(stock.ctx.S.clock,513);assert.equal(stock.ctx.S.budget,55);
  assert.equal(JSON.parse(stock.ctx.persisted).meta.workplace.orders.length,1);
  const remote=await boot(),id='remote_vpn_profile';Object.assign(remote.ctx.S,{clock:510,budget:80});assert(!remote.X.desktopNearby());remote.diagnoseRemote(id);
  for(const action of ['remote_authorize','remote_repair','remote_technical','remote_requester'])assert(remote.click(action,id));
  assert.equal(remote.ctx.S.clock,532);assert.equal(remote.ctx.S.budget,80);assert.equal(remote.ctx.S.xp,20);assert.equal(remote.ctx.S.meta.workplace.remote[id].requesterVerified,true);
  assert.equal(JSON.parse(remote.ctx.persisted).meta.workplace.remote[id].status,'complete');
});
test('an 08:30 dock service can reach requester verification before 09:00 and save its reward',async()=>{
  const b=await boot();Object.assign(b.ctx.S,{clock:510,budget:80});b.prepareField('laptop_dock_link');
  assert.equal(b.ctx.S.clock,527);assert.equal(b.ctx.S.meta.dayCases.laptop_dock_link.phase,'requester');assert(b.X.transact('requester'));
  assert.equal(b.ctx.S.clock,530);assert.equal(b.ctx.S.budget,80);assert.equal(b.ctx.S.xp,15);assert.equal(b.ctx.S.meta.workplace.fieldAwards.laptop_dock_link,1);
  const saved=JSON.parse(b.ctx.persisted);assert.equal(saved.meta.dayCases.laptop_dock_link.phase,'complete');assert.equal(saved.clock,530);assert.equal(saved.xp,15);
});
test('save false or thrown failure restores records, budget, clock, XP, reputation and ticket age',async()=>{
  for(const failure of ['false','throw']){
    const b=await boot();b.move('mike_desk');assert(b.P.open('procurement'));const before=b.state(),rep=b.ctx.S.rep;b.ctx.saveMode=failure;
    assert.equal(b.click('order','keyboard'),false);assert.deepEqual(b.state(),before);assert.strictEqual(b.ctx.S.rep,rep);assert(!Object.hasOwn(b.ctx.S.tickets[1],'age'));assert.equal(b.ctx.persisted,undefined);
    b.ctx.saveMode='ok';assert(b.click('order','keyboard'));assert.equal(b.ctx.S.budget,975);assert.equal(b.ctx.S.meta.workplace.orders.length,1);
  }
});
test('retained button callbacks cannot charge again after a successful rerender',async()=>{
  const b=await boot();b.move('mike_desk');b.P.open('procurement');const retained=b.control('order','keyboard');assert(retained.onclick());const after=b.state(),writes=b.ctx.saveCalls;
  assert.equal(retained.onclick(),false);assert.deepEqual(b.state(),after);assert.equal(b.ctx.saveCalls,writes);
});
test('stale revisions and replacement dialogue owners reject old actions',async()=>{
  const b=await boot();b.move('mike_desk');b.P.open('procurement');const revision=b.P.active().revision;assert(b.click('order','keyboard'));const before=b.state();
  assert.equal(b.P.transact('order',{catalogId:'mouse',expectedRevision:revision}),false);assert.deepEqual(b.state(),before);
  const retained=b.control('order','mouse'),owner=b.P.active();b.ctx.dlg('UNRELATED CONVERSATION','Another owner',[]);
  assert.equal(retained.onclick(),false);assert.equal(b.P.transact('order',{catalogId:'mouse',expectedRevision:owner.revision},owner),false);assert.deepEqual(b.state(),before);
});
test('Night, combat, standalone modes, game over and clock-in gates prevent workplace mutations',async()=>{
  for(const change of [s=>s.nightMode=true,s=>s.inBattle=true,s=>s.gameOver=true,s=>s.meta._standaloneMode='nightcrawler',s=>s.room={id:'eng',x:.82}]){
    const b=await boot();b.P.open('remote');const owner=b.P.active();change(b.ctx.S);const before=b.state();
    assert.equal(b.P.open('remote'),false);assert.equal(b.P.transact('remote_consent',{requestId:'remote_vpn_profile',expectedRevision:owner.revision},owner),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,0);
  }
  const b=await boot();b.C.save(b.C.createInitialState(),b.storage);assert.equal(b.P.open('remote'),false);assert.equal(b.ctx.saveCalls,0);
});
test('a side-room workstation uses its visible desk position and never frozen floor coordinates',async()=>{
  const b=await boot();b.move('mike_desk');b.ctx.S.room={id:'itdept',x:.1};assert.equal(b.P.open('procurement'),false);
  b.ctx.S.room.x=.82;assert(b.P.open('procurement'));assert(b.click('order','mouse'));assert.equal(b.ctx.S.budget,980);
});
test('remote phone support works away from the desk but still respects urgent local work',async()=>{
  const b=await boot();assert(!b.X.desktopNearby());b.openRequest('remote_vpn_profile');assert(b.click('remote_consent','remote_vpn_profile'));
  assert.equal(b.ctx.S.meta.workplace.remote.remote_vpn_profile.phase,'inspect');assert.equal(b.ctx.S.clock,542);
  b.ctx.S.tickets[0].critical=true;b.P.render();const before=b.state();
  assert.equal(b.transact('remote_observe',{requestId:'remote_vpn_profile',evidenceId:'public_access'}),false);assert.deepEqual(b.state(),before);
  b.input('reason','Handle the office outage, then resume this session.');b.input('owner','Mike / next window');assert(b.click('remote_defer','remote_vpn_profile'));
  assert.equal(b.ctx.S.meta.workplace.remote.remote_vpn_profile.status,'deferred');assert.equal(b.ctx.S.meta.workplace.remote.remote_vpn_profile.requesterVerified,false);
});
test('room checks reject remote presence and blocked faults, then verify a cross-office call last',async()=>{
  const b=await boot();b.P.open('rooms');let before=b.state();assert.equal(b.transact('room_check',{roomId:'harbor_meet',checkId:'power'}),false);assert.deepEqual(b.state(),before);
  b.move('meet_room_audio');b.P.open('rooms');assert(b.click('room_check','harbor_meet/power'));before=b.state();
  assert.equal(b.transact('room_check',{roomId:'harbor_meet',checkId:'microphone'}),false);assert.deepEqual(b.state(),before);
  for(const id of ['meet_room_audio','meet_room_camera']){b.prepareField(id);assert(b.X.transact('requester'));}
  b.move('meet_room_audio');b.P.open('rooms');before=b.state();assert.equal(b.transact('room_check',{roomId:'harbor_meet',checkId:'cross_office'}),false);assert.deepEqual(b.state(),before);
  for(const check of b.M.ROOMS.harbor_meet.checks.filter(c=>c.id!=='power'))assert(b.click('room_check','harbor_meet/'+check.id));
  assert.equal(b.ctx.S.meta.workplace.rooms.harbor_meet.verified,true);assert.equal(b.ctx.S.meta.workplace.stats.roomsReady,1);assert.equal(b.ctx.S.xp,40);
});
test('field inspection save failure restores the authoritative case and uninitialized workplace record',async()=>{
  for(const failure of ['false','throw']){
    const b=await boot();b.move('meet_room_audio');assert(b.X.openDevice('meet_room_audio'));const def=b.F.definition('meet_room_audio'),evidence=def.evidence.find(e=>e.surface==='physical');const before=b.state();b.ctx.saveMode=failure;
    assert.equal(b.X.transact('observe',evidence.id),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.S.meta.workplace,undefined);
    b.ctx.saveMode='ok';assert(b.X.transact('observe',evidence.id));assert.deepEqual(clone(b.ctx.S.meta.dayCases.meet_room_audio.evidence),[evidence.id]);assert.equal(b.ctx.S.clock,542);
  }
});
test('field commit rejects stale priors, another active station, remote presence and a closed modal',async()=>{
  const b=await boot(),id='meet_room_audio',evidence=b.F.definition(id).evidence.find(e=>e.surface==='physical');
  b.move(id);assert(b.X.openDevice(id));const stale=b.F.create(id),staleNext=clone(stale);b.F.observe(staleNext,evidence.id,'physical');
  assert(b.X.transact('observe',evidence.id));let before=b.state();
  assert.throws(()=>b.P.commitField(id,'observe',stale,staleNext));assert.deepEqual(b.state(),before);
  const prior=clone(b.ctx.S.meta.dayCases[id]),next=clone(prior),screen=b.F.definition(id).evidence.find(e=>e.surface==='screen');b.F.observe(next,screen.id,'screen');b.surface('screen');
  b.move('mike_desk');before=b.state();assert.throws(()=>b.P.commitField(id,'observe',prior,next));assert.deepEqual(b.state(),before);
  b.X.exit();b.move('meet_room_camera');assert(b.X.openDevice('meet_room_camera'));before=b.state();assert.throws(()=>b.P.commitField(id,'observe',prior,next));assert.deepEqual(b.state(),before);
  b.X.exit();b.move(id);before=b.state();assert.throws(()=>b.P.commitField(id,'observe',prior,next));assert.deepEqual(b.state(),before);
  assert(b.X.openDevice(id));b.surface('screen');assert(b.X.transact('observe',screen.id),'The real owner can still perform the accepted next step');
});
test('base dock and printer calls cold-load workplace transactions before accepting evidence',async()=>{
  for(const id of ['laptop_dock_link','printer_queue_blocked']){
    const b=await boot({lazy:true});assert.equal(b.P,undefined);b.move(id);const before=b.ctx.S.clock;assert(b.X.openDevice(id));
    assert.equal(b.X.active(),null,'The pending load cannot expose a free legacy repair');
    for(let i=0;i<30&&!b.X.active();i++)await Promise.resolve();
    assert(b.P,'Workplace module must be loaded by the original device entry point');assert.equal(b.X.active().stationId,id,'The same requested device reopens after loading');
    const evidence=b.F.definition(id).evidence.find(e=>e.surface==='physical');assert(b.X.transact('observe',evidence.id));assert.equal(b.ctx.S.clock,before+2);assert.equal(b.ctx.saveCalls,1);
    assert.equal(b.ctx.scriptLoads.filter(file=>file==='runtime_day_workplace.js').length,1);
  }
});
test('a reloaded original field call resumes saved evidence and cannot bypass workplace time',async()=>{
  const original=await boot(),id='laptop_dock_link';original.move(id);assert(original.X.openDevice(id));const clues=original.F.definition(id).evidence;
  const first=clues.find(e=>e.surface==='physical');assert(original.X.transact('observe',first.id));
  const saved=JSON.parse(original.ctx.persisted),reloaded=await boot({lazy:true,restored:saved});assert.equal(reloaded.P,undefined);
  reloaded.move(id);assert(reloaded.X.openDevice(id));for(let i=0;i<30&&!reloaded.X.active();i++)await Promise.resolve();
  assert(reloaded.P);assert.equal(reloaded.X.active().stationId,id);assert.deepEqual(clone(reloaded.ctx.S.meta.dayCases[id].evidence),[first.id]);
  const remaining=clues.find(e=>e.id!==first.id);reloaded.surface(remaining.surface);assert(reloaded.X.transact('observe',remaining.id));
  assert.equal(reloaded.ctx.S.clock,saved.clock+2);assert.equal(reloaded.ctx.S.meta.dayCases[id].evidence.length,2);assert.equal(reloaded.ctx.saveCalls,1);
});
test('field completion and XP commit together, reward once, and survive checkpoint reload',async()=>{
  const b=await boot();b.prepareField('desk_keyboard_pairing');const before=b.state();
  for(const failure of ['false','throw']){b.ctx.saveMode=failure;assert.equal(b.X.transact('requester'),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.S.meta.dayCases.desk_keyboard_pairing.phase,'requester');}
  b.ctx.saveMode='ok';assert(b.X.transact('requester'));assert.equal(b.ctx.S.xp,15);assert.equal(b.ctx.S.rep.Engineering,2);assert.equal(b.ctx.S.meta.workplace.fieldAwards.desk_keyboard_pairing,1);
  const after=b.state(),writes=b.ctx.saveCalls;assert.equal(b.X.transact('requester'),false);assert.deepEqual(b.state(),after);assert.equal(b.ctx.saveCalls,writes);
  const restored=JSON.parse(b.ctx.persisted);restored.inDialog=false;b.ctx.closeDlg();b.ctx.S=restored;b.W.ensureWorld();b.move('desk_keyboard_pairing');assert(b.X.openDevice('desk_keyboard_pairing'));
  assert.equal(b.X.transact('requester'),false);assert.equal(b.ctx.S.xp,15);assert.match(b.P.reportHTML(),/Field jobs verified: 1/);
});
test('field rewards use lexical game rank and retain pending promotion only on successful save',async()=>{
  const b=await boot();assert.equal(b.ctx.rank,undefined);b.prepareField('desk_mouse_receiver');b.ctx.saveMode='false';assert.equal(b.X.transact('requester'),false);assert.equal(b.ctx.S.pendingPromo,undefined);
  b.ctx.saveMode='ok';assert(b.X.transact('requester'));assert.equal(b.ctx.S.pendingPromo,'Senior Technician');assert.equal(JSON.parse(b.ctx.persisted).pendingPromo,'Senior Technician');
});
test('remote restoration needs technical and requester verification with atomic save rollback',async()=>{
  const b=await boot(),id='remote_vpn_profile';b.diagnoseRemote(id);assert(b.click('remote_authorize',id));assert(b.click('remote_repair',id));const beforeCheck=b.state();
  assert.equal(b.transact('remote_requester',{requestId:id}),false);assert.deepEqual(b.state(),beforeCheck);assert(b.click('remote_technical',id));
  const before=b.state();b.ctx.saveMode='throw';assert.equal(b.click('remote_requester',id),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.S.meta.workplace.remote[id].status,'open');
  b.ctx.saveMode='ok';assert(b.click('remote_requester',id));assert.equal(b.ctx.S.meta.workplace.remote[id].status,'complete');assert.equal(b.ctx.S.xp,20);assert.equal(b.ctx.S.meta.workplace.stats.remoteResolved,1);
  const completed=b.state();assert.equal(b.transact('remote_requester',{requestId:id}),false);assert.deepEqual(b.state(),completed);
});
test('physical remote faults hand off with evidence and never grant restored-service XP',async()=>{
  const b=await boot(),id='remote_display_damage';b.diagnoseRemote(id);const before=b.state();
  assert.equal(b.transact('remote_authorize',{requestId:id}),false);assert.equal(b.transact('remote_repair',{requestId:id}),false);assert.deepEqual(b.state(),before);
  b.input('reason','Damaged display socket; preserve the built-in-screen workaround until replacement.');b.input('owner','Berlin hardware support');assert(b.click('remote_handoff',id));
  assert.equal(b.ctx.S.meta.workplace.remote[id].status,'handed_off');assert.equal(b.ctx.S.meta.workplace.remote[id].requesterVerified,false);assert.equal(b.ctx.S.xp,0);assert.equal(b.ctx.S.meta.workplace.stats.remoteResolved,0);assert.equal(b.ctx.S.meta.workplace.stats.remoteHandedOff,1);
});
test('malformed saved records are preserved and reported without accepting writes',async()=>{
  const b=await boot();b.ctx.S.meta.workplace=b.M.create(1);b.ctx.S.meta.workplace.assets[1].serial=b.ctx.S.meta.workplace.assets[0].serial;b.move('mike_desk');assert(b.P.open('inventory'));const before=b.state();
  assert.match(b.html(),/Saved workplace record needs attention/);assert.equal(b.transact('order',{catalogId:'mouse'}),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,0);
});
test('field actions cannot bypass a malformed workplace checkpoint through an intermediate phase',async()=>{
  const b=await boot();b.ctx.S.meta.workplace=b.M.create(1);b.ctx.S.meta.workplace.assets[1].serial=b.ctx.S.meta.workplace.assets[0].serial;
  b.move('meet_room_audio');assert(b.X.openDevice('meet_room_audio'));const evidence=b.F.definition('meet_room_audio').evidence.find(e=>e.surface==='physical'),before=b.state();
  assert.equal(b.X.transact('observe',evidence.id),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,0);
});
test('user-entered assignments and handoffs are escaped in records, feedback and report views',async()=>{
  const b=await boot(),injection='<img src=x onerror="alert(1)">';b.move('mike_desk');b.P.open('asset','OPS-KBD-001');b.input('assignee',injection);b.input('location','Desk <3>');assert(b.click('checkout','OPS-KBD-001'));
  assert.equal(b.ctx.S.meta.workplace.assets.find(a=>a.id==='OPS-KBD-001').assignee,injection);assert(!b.html().includes(injection));assert.match(b.html(),/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  b.openRequest('remote_display_damage');b.input('reason',injection);b.input('owner','Support <owner>');assert(b.click('remote_handoff','remote_display_damage'));assert(!b.html().includes(injection));
  assert(b.P.open('report'));assert(!b.html().includes(injection));assert.match(b.html(),/Support &lt;owner&gt;/);
});
test('commission and bench-repair buttons route real asset IDs and enforce room/desk proximity',async()=>{
  const b=await boot(),fixture=b.M.create(1),context={day:1,clock:540,budget:1000,fieldCases:{},urgentLocalPriority:Infinity};
  // Explicit valid setup: a retired room kit, its next-shift delivery, condition
  // inspection and issue to the room. No readiness or repair outcome is seeded.
  function seed(action,payload){const result=b.M.apply(fixture,action,Object.assign({expectedRevision:fixture.revision},payload),context);context.clock+=result.minutes;context.budget-=result.cost;}
  seed('mark_repair',{assetId:'OPS-MEET-001'});seed('retire',{assetId:'OPS-MEET-001'});seed('order',{catalogId:'google_meet_kit'});
  context.day=2;context.clock=540;seed('receive',{orderId:'PO-0001'});seed('inspect',{assetId:'OPS-NEW-0001'});seed('checkout',{assetId:'OPS-NEW-0001',assignee:'Harbor room',location:'Harbor room'});
  b.M.validate(fixture);b.ctx.S.meta.workplace=fixture;b.ctx.S.day=context.day;b.ctx.S.clock=context.clock;b.ctx.S.budget=context.budget;b.ctx.S.map=Array.from({length:32},()=>Array(42).fill(0));b.W.ensureWorld();
  assert(b.P.open('rooms'));assert(b.control('commission_room','harbor_meet/OPS-NEW-0001').disabled);let before=b.state();
  assert.equal(b.transact('commission_room',{roomId:'harbor_meet',assetId:'OPS-NEW-0001'}),false);assert.deepEqual(b.state(),before);
  b.P.close();b.move('meet_room_audio');assert(b.P.open('rooms'));const commissionedAt=b.ctx.S.clock,budget=b.ctx.S.budget;
  assert(b.click('commission_room','harbor_meet/OPS-NEW-0001'));assert.equal(b.ctx.S.meta.workplace.roomAssets.harbor_meet,'OPS-NEW-0001');assert.equal(b.ctx.S.meta.workplace.rooms.harbor_meet.verified,false);assert.equal(b.ctx.S.clock,commissionedAt+5);assert.equal(b.ctx.S.budget,budget);assert.equal(b.ctx.S.xp,0);
  assert(b.P.open('asset','OPS-MAC-001'));assert(b.control('repair_asset','OPS-MAC-001').disabled);before=b.state();
  assert.equal(b.transact('repair_asset',{assetId:'OPS-MAC-001'}),false);assert.deepEqual(b.state(),before);
  b.P.close();b.move('mike_desk');assert(b.P.open('asset','OPS-MAC-001'));const repairAt=b.ctx.S.clock;
  assert(b.click('repair_asset','OPS-MAC-001'));assert.equal(b.ctx.S.budget,budget-b.M.REPAIR.cost);assert.equal(b.ctx.S.clock,repairAt+b.M.REPAIR.minutes);
  assert.equal(b.ctx.S.meta.workplace.assets.find(a=>a.id==='OPS-MAC-001').status,'inspection');assert.equal(b.ctx.S.meta.workplace.assets.find(a=>a.id==='OPS-NEW-0001').status,'assigned');assert.equal(b.ctx.S.xp,0);
  assert.equal(JSON.parse(b.ctx.persisted).meta.workplace.roomAssets.harbor_meet,'OPS-NEW-0001');
});
test('workplace operations preserve canonical tickets, their save and existing day counters',async()=>{
  const b=await boot(),done=b.ctx.S.ticketsDone,total=b.ctx.S.ticketsTotal;b.move('mike_desk');b.P.open('procurement');assert(b.click('order','mouse'));
  b.prepareField('shared_display_input');assert(b.X.transact('requester'));b.diagnoseRemote('remote_vpn_profile');for(const action of ['remote_authorize','remote_repair','remote_technical','remote_requester'])assert(b.click(action,'remote_vpn_profile'));
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);assert.equal(b.ctx.S.ticketsDone,done);assert.equal(b.ctx.S.ticketsTotal,total);assert.equal(b.ctx.S.tickets[0].done,undefined);
});

// Reconciliation regressions: actual rendered Finance callbacks must use the
// workplace checkpoint owner; concise presentation must not become authority.
const FINANCE='printer_queue_blocked';
function financeOpen(b){b.X.exit();b.move(FINANCE);assert(b.X.openDevice(FINANCE));}
function financeClick(b,action,value){return b.click(action,value,'dayAction');}
function financeEvidence(b){
  financeOpen(b);financeClick(b,'observe','printer_self_test');b.surface('screen');
  financeClick(b,'doors-open','device');financeClick(b,'observe','queue_head');financeClick(b,'observe','requester_access');
  financeClick(b,'doors-open','order');
}
function financeAwaitRequester(b){
  financeEvidence(b);financeClick(b,'hypothesis','blocked_job');financeClick(b,'authorize');
  financeClick(b,'doors-repair-tool');financeClick(b,'repair');financeClick(b,'technical');financeClick(b,'doors-open','order');
  assert.equal(b.ctx.S.meta.dayCases[FINANCE].phase,'requester');
}
function financeNotes(b){return Array.from(b.html().matchAll(/data-evidence-id="([^"]+)"/g),match=>match[1]);}

test('Finance pilot callbacks checkpoint evidence, bounded repair and one requester award without canonical progress',async()=>{
  const b=await boot(),initial=b.state();financeAwaitRequester(b);
  assert.deepEqual(financeNotes(b),['printer_self_test','queue_head','requester_access']);
  assert.equal(b.ctx.S.clock,initial.clock+17);assert.equal(b.ctx.S.xp,0);assert.equal(b.ctx.S.meta.dayCases[FINANCE].requesterVerified,false);
  assert.equal(b.ctx.S.meta.workplace.fieldAwards[FINANCE],undefined);financeClick(b,'requester');
  assert.equal(b.ctx.S.clock,initial.clock+20);assert.equal(b.ctx.S.budget,initial.budget);assert.equal(b.ctx.S.xp,15);
  assert.equal(b.ctx.S.rep.Engineering,initial.rep.Engineering+1);assert.equal(b.ctx.S.meta.workplace.fieldAwards[FINANCE],1);
  assert.equal(b.ctx.S.meta.dayCases[FINANCE].requesterVerified,true);assert.equal(b.ctx.S.meta.dayCases[FINANCE].phase,'complete');
  assert.equal(b.ctx.S.tickets[0].age,initial.tickets[0].age+20);assert.equal(b.ctx.S.tickets[1].age,20);
  assert.equal(b.ctx.S.ticketsDone,initial.ticketsDone);assert.equal(b.ctx.S.ticketsTotal,initial.ticketsTotal);
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
  const saved=JSON.parse(b.ctx.persisted);assert.deepEqual(saved.meta.dayCases[FINANCE],clone(b.ctx.S.meta.dayCases[FINANCE]));
  assert.equal(saved.clock,initial.clock+20);assert.equal(saved.xp,15);assert.equal(saved.meta.workplace.fieldAwards[FINANCE],1);
});

test('inconclusive Finance access theory preserves observations, candidate, time and save until authorization is inspected',async()=>{
  const b=await boot();financeOpen(b);financeClick(b,'observe','printer_self_test');b.surface('screen');
  financeClick(b,'doors-open','device');financeClick(b,'observe','queue_head');financeClick(b,'doors-open','order');
  const before=b.state(),writes=b.ctx.saveCalls,saved=b.ctx.persisted;financeClick(b,'hypothesis','permissions');
  assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);assert.equal(b.ctx.persisted,saved);
  assert.deepEqual(financeNotes(b),['printer_self_test','queue_head']);assert(b.control('hypothesis','permissions','dayAction'));
  assert.doesNotMatch(b.X.active().notice,/passed authorization|has (?:approved )?Print access/i);
  financeClick(b,'hypothesis','blocked_job');assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);
  financeClick(b,'doors-open','device');financeClick(b,'observe','requester_access');financeClick(b,'doors-open','order');
  financeClick(b,'hypothesis','permissions');assert.deepEqual(clone(b.ctx.S.meta.dayCases[FINANCE].ruledOut),['permissions']);
  assert.deepEqual(financeNotes(b),['printer_self_test','queue_head','requester_access']);assert.equal(b.ctx.S.clock,before.clock+4);
  assert.equal(b.ctx.saveCalls,writes+2);assert.equal(b.ctx.S.xp,0);assert.equal(b.ctx.S.meta.dayCases[FINANCE].phase,'inspect');
});

test('Finance requester checkpoint failures roll back the whole award then retry once through the same work order',async()=>{
  const b=await boot();financeAwaitRequester(b);const before=b.state(),saved=b.ctx.persisted;
  for(const failure of ['false','throw']){
    b.ctx.saveMode=failure;financeClick(b,'requester');assert.deepEqual(b.state(),before);assert.equal(b.ctx.persisted,saved);
    assert.equal(b.ctx.S.meta.dayCases[FINANCE].phase,'requester');assert.equal(b.ctx.S.meta.dayCases[FINANCE].requesterVerified,false);
    assert.equal(b.ctx.S.meta.workplace.fieldAwards[FINANCE],undefined);assert(b.control('requester',undefined,'dayAction'));
  }
  b.ctx.saveMode='ok';const retained=b.control('requester',undefined,'dayAction');retained.onclick();
  const completed=b.state(),writes=b.ctx.saveCalls;assert.equal(completed.clock,before.clock+3);assert.equal(completed.xp,before.xp+15);
  assert.equal(completed.workplace.fieldAwards[FINANCE],1);assert.equal(completed.pendingPromo,'Senior Technician');
  assert.equal(retained.onclick(),false);assert.deepEqual(b.state(),completed);assert.equal(b.ctx.saveCalls,writes);
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});

test('a retained Finance pilot control cannot mutate a replacement Workplace modal',async()=>{
  const b=await boot();financeEvidence(b);const retained=b.control('hypothesis','blocked_job','dayAction');
  assert(b.P.open('remote'));assert.equal(b.X.active(),null);const before=b.state(),writes=b.ctx.saveCalls;
  assert.equal(retained.onclick(),false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);assert.equal(b.P.active().tab,'remote');
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});

test('Finance Continue restores the same evidence and lazy transaction owner without duplicating inspection costs',async()=>{
  const first=await boot();financeOpen(first);financeClick(first,'observe','printer_self_test');
  const saved=JSON.parse(first.ctx.persisted),b=await boot({lazy:true,restored:saved});b.move(FINANCE);assert(b.X.openDevice(FINANCE));
  assert.equal(b.X.active(),null);for(let i=0;i<40&&!b.X.active();i++)await Promise.resolve();
  assert(b.P);assert.equal(b.X.active().stationId,FINANCE);assert.deepEqual(financeNotes(b),['printer_self_test']);
  financeClick(b,'observe','printer_self_test');assert.equal(b.ctx.S.clock,saved.clock);assert.equal(b.ctx.saveCalls,0);
  b.surface('screen');financeClick(b,'doors-open','device');financeClick(b,'observe','queue_head');financeClick(b,'doors-open','order');
  assert.deepEqual(financeNotes(b),['printer_self_test','queue_head']);assert.equal(b.ctx.S.clock,saved.clock+2);assert.equal(b.ctx.saveCalls,1);
  assert.equal(b.ctx.scriptLoads.filter(file=>file==='runtime_day_workplace.js').length,1);
  assert.equal(JSON.parse(b.ctx.persisted).meta.dayCases[FINANCE].evidence.length,2);assert.equal(b.ctx.S.xp,0);
});

test('merged Doors extension bench completes Harbor audio through actual tool and physical repair controls',async()=>{
  const b=await boot(),id='meet_room_audio';b.move(id);assert(b.X.openDevice(id));
  b.click('observe','room_mic_lead','dayAction');b.surface('screen');b.click('doors-open','device','dayAction');
  assert.match(b.html(),/Meet Room Diagnostics/);b.click('observe','meet_audio_devices','dayAction');b.click('observe','meet_peer_check','dayAction');
  b.click('doors-open','order','dayAction');b.click('hypothesis','disconnected_microphone','dayAction');b.click('authorize',undefined,'dayAction');
  const before=b.state();assert.equal(b.X.transact('repair'),false,'The screen cannot reseat the physical microphone');assert.deepEqual(b.state(),before);
  b.surface('physical');b.click('repair',undefined,'dayAction');b.surface('screen');b.click('doors-open','device','dayAction');b.click('technical',undefined,'dayAction');
  assert.equal(b.ctx.S.meta.dayCases[id].requesterVerified,false);assert.equal(b.ctx.S.xp,0);
  b.click('doors-open','order','dayAction');b.click('requester',undefined,'dayAction');
  assert.equal(b.ctx.S.meta.dayCases[id].phase,'complete');assert.equal(b.ctx.S.clock,560);assert.equal(b.ctx.S.xp,15);
  assert.equal(b.ctx.S.meta.workplace.rooms.harbor_meet.verified,false,'A repaired microphone does not certify the room camera or cross-office meeting');
  assert.equal(b.storage.getItem(b.C.SAVE_KEY||'techops_hero_campaign_v1'),b.canonical);
});

test('combined modal focus owner includes Case notes, asset selects, handoff textareas and inputs and releases on Escape',async()=>{
  const b=await boot(),doc=b.ctx.document;
  function remainsInRing(tag){
    const element=doc.getElementById('dlg-text').children.find(node=>node.tagName===tag&&!node.disabled);assert(element,'Missing '+tag+' focus fixture');
    element.focus();const event=doc.key('Tab',{shiftKey:true});assert.equal(event.defaultPrevented,false,tag+' belongs to the current focus ring');assert.strictEqual(doc.activeElement,element);
  }
  financeEvidence(b);remainsInRing('SUMMARY');
  b.move('mike_desk');assert(b.P.open('asset','OPS-MAC-001'));remainsInRing('SELECT');
  b.openRequest('remote_display_damage');remainsInRing('TEXTAREA');remainsInRing('INPUT');
  const controls=doc.querySelectorAll('#dlg-text button:not(:disabled), #dlg-text input:not(:disabled), #dlg-text select:not(:disabled), #dlg-text textarea:not(:disabled), #dlg-text summary').filter(node=>node.getClientRects().length);
  const first=controls[0],last=controls.at(-1);first.focus();assert(doc.key('Tab',{shiftKey:true}).defaultPrevented);assert.strictEqual(doc.activeElement,last);
  assert(doc.key('Tab').defaultPrevented);assert.strictEqual(doc.activeElement,first);
  const before=b.state(),writes=b.ctx.saveCalls,escape=doc.key('Escape');assert(escape.defaultPrevented&&escape.immediateStopped);
  assert.equal(b.P.active(),null);assert.equal(b.X.active(),null);assert.equal(b.ctx.S.inDialog,false);assert.deepEqual(b.state(),before);assert.equal(b.ctx.saveCalls,writes);
});

(async()=>{let failures=0;for(const [name,run] of tests){try{await run();console.log('PASS '+name);}catch(error){failures++;console.error('FAIL '+name+'\n'+error.stack);}}console.log('Day workplace integration: '+(failures?'FAIL':'PASS')+' ('+(tests.length-failures)+'/'+tests.length+' scenarios; production UI, transactions, field authority and saved gameplay state; DOM/proximity fixtures, not browser certification)');if(failures)process.exitCode=1;})().catch(error=>{console.error(error);process.exitCode=1;});
