'use strict';
// Cross-candidate regression: one shared storage survives Living Shift, the
// ordered rescue/report and Watchdog. DOM/proximity are declared unit fixtures;
// this does not certify rendered frames, browser performance or the platformer.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const { completeServiceGate }=require('./test_helpers/service_gate_fixture.js');
const clone=value=>JSON.parse(JSON.stringify(value));
const source=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const tests=[];
const test=(name,run)=>tests.push([name,run]);
// Selector/handler fixture follows test_day_workplace_integration.js. It is
// intentionally a small DOM, with no claimed native layout or focus proof.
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
      if(selector==='h2')return this.children.find(x=>x.tagName==='H2')||null;
      if(selector==='button')return this.children.find(x=>x.tagName==='BUTTON')||null;
      const data=selector.match(/\[data-([\w-]+)(?:="([^"]*)")?\]/);
      if(data){const key=data[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());return this.children.find(x=>Object.hasOwn(x.dataset,key)&&(data[2]===undefined||x.dataset[key]===data[2]))||null;}
      return null;
    };
    Object.defineProperty(n,'firstElementChild',{get(){return this;}});
    return n;
  }
  doc.body=node('body');doc.head=node('head');doc.createElement=tag=>node('',tag);doc.getElementById=id=>nodes.get(id)||null;
  for(const id of ['dialogue','dlg-text','dlg-name','dlg-options','title-screen'])nodes.set(id,node(id));
  nodes.get('title-screen').classList.add('hidden');doc.activeElement=node('origin','button');
  doc.querySelector=selector=>nodes.get('dlg-text').querySelector(selector);
  doc.querySelectorAll=selector=>nodes.get('dlg-text').querySelectorAll(selector);
  return doc;
}

function storage() {
  const values=new Map();
  return {writes:0,getItem:key=>values.get(key)||null,
    setItem(key,value){this.writes++;values.set(key,String(value));},
    removeItem:key=>values.delete(key)};
}
async function boot(db=storage(),restore=false) {
  const tickets=[{id:1,name:'Open office incident',age:7,type:{id:'printer'}},
    {id:2,name:'Completed incident',age:9,done:true,type:{id:'vpn'}},
    {id:3,name:'Ambient colleague',age:4,ambient:true,type:{id:'dns'}}];
  tickets.forEach((t,i)=>Object.assign(t,{x:10+i*3,y:20}));
  const root=vm.createContext({console,document:documentMock(),localStorage:db,Promise,
    setTimeout(){return 0;},clearTimeout(){},setInterval(){return 0;},clearInterval(){},
    S:{day:1,clock:510,budget:80,xp:0,rep:{Engineering:1},tickets,ticketsDone:1,ticketsTotal:2,npcs:tickets,
      px:21,py:16,map:Array.from({length:44},()=>Array(44).fill(0)),meta:{},
      inDialog:false,inBattle:false,nightMode:false},toast(){},updateHUD(){}});
  root.document.readyState='loading';root.window=root;root.saveMode='ok';root.saveAttempts=0;
  if(restore){root.S=JSON.parse(db.getItem('techops_save'));root.S.inDialog=false;root.S.inBattle=false;}
  root.save=()=>{
    root.saveAttempts++;
    if(root.saveMode==='false')return false;
    if(root.saveMode==='throw')throw Error('Injected checkpoint failure');
    db.setItem('techops_save',JSON.stringify(root.S));return true;
  };
  vm.runInContext("const rank=()=>({name:S.xp>=15?'Senior Technician':'Technician'});",root);
  root.dlg=(name,body,options)=>{
    if(root.TechOpsDayExperience)root.TechOpsDayExperience.release();
    root.S.inDialog=true;root.dialog={name,body,options};
    root.document.getElementById('dlg-name').textContent=name;
    root.document.getElementById('dlg-text').innerHTML=body;
    root.document.getElementById('dialogue').classList.remove('hidden');
  };
  root.closeDlg=()=>{
    if(root.TechOpsDayExperience)root.TechOpsDayExperience.release();
    root.S.inDialog=false;root.dialog=null;
    root.document.getElementById('dialogue').classList.add('hidden');
  };
  root.TechOpsDayAudio={emit(){},unlock(){},onContext(){},resume(){}};
  for(const file of ['campaign_act1.js','campaign_service_gate.js','campaign_sector04.js',
    'campaign_story.js','campaign_runtime.js','campaign_assets.js','campaign_native_act1.js',
    'campaign_act1_investigations.js','runtime_day_cases.js','runtime_day_world.js',
    'runtime_day_diagrams.js','runtime_day_doors.js','runtime_day_workplace_cases.js',
    'runtime_day_workplace_model.js','runtime_day_incidents.js','runtime_day_west.js',
    'runtime_day_patchbay.js','runtime_day.js','runtime_day_workplace.js','runtime_day_board.js']) {
    vm.runInContext(source(file),root,{filename:file});
  }
  const C=root.TechOpsCampaign;
  if(!db.getItem(C.SAVE_KEY)) {
    const c=C.createInitialState();
    C.assignTicket(c,'shipping_cannot_print','mike');
    C.assignTicket(c,'plating_workstation_down','amit');
    C.assignTicket(c,'impossible_access_event','mike');
    C.completeStandup(c);C.completeWorkstation(c,{redInTheMirrorHeard:true,feliciaVideoSeen:true});
    C.save(c,db);
  }
  await root.TechOpsDayWorkplace.load();
  root.TechOpsCampaignNativeAct1.ensureWorld();root.TechOpsDayWorld.ensureWorld();
  const b={root,db,C,P:root.TechOpsDayWorkplace,X:root.TechOpsDayExperience,W:root.TechOpsDayWorld,
    I:root.TechOpsCampaignInvestigations,load:()=>C.load(db),
    html:()=>root.document.getElementById('dlg-text').innerHTML};
  b.move=id=>{
    b.X.exit();const route=b.W.route(id);assert(route.ok,route.message);
    const end=route.path.at(-1);root.S.px=end.x;root.S.py=end.y;
    if(b.W.stations().some(s=>s.id===id))assert(b.W.at(id));
  };
  b.act=(action,payload={})=>b.P.transact(action,{expectedRevision:b.P.active().revision,...payload});
  b.choose=label=>{
    const option=root.dialog?.options.find(o=>o.t.startsWith(label));
    assert(option,'Missing '+label+' in '+root.dialog?.name);return option.f();
  };
  b.control=(action,value)=>{
    const button=root.document.getElementById('dlg-text').children.find(el=>el.dataset.workplaceAction===action&&(value===undefined||el.dataset.value===value));
    assert(button,'Missing workplace '+action);return button;
  };
  b.snapshot=()=>clone({workplace:root.S.meta.workplace,clock:root.S.clock,budget:root.S.budget,
    xp:root.S.xp,rep:root.S.rep,pendingPromo:root.S.pendingPromo,tickets:root.S.tickets,
    holds:root.S.meta.dayOperatorHolds});
  b.board=()=>{
    const before=JSON.stringify(root.S),canonical=db.getItem(C.SAVE_KEY),writes=db.writes;
    root.TechOpsDayBoard.open(root.S,b.load(),()=>true);
    assert.equal(JSON.stringify(root.S),before,'board changed the game state');
    assert.equal(db.getItem(C.SAVE_KEY),canonical,'board changed the campaign');
    assert.equal(db.writes,writes,'board wrote a checkpoint');
    return b.html();
  };
  return b;
}
let b,dayReceipt,rescueReceipt,midWestSave,midDrawingSave;
test('Living Shift outcomes retain canonical Day owners and reject a skipped diagnostic closure',async()=>{
  b=await boot();const canonical=b.db.getItem(b.C.SAVE_KEY);
  b.move('west_rack');assert(b.P.open('west'));
  for(const step of ['receive','labels','call','compare','link','trace','inspect','authorize','seat','test','meeting','sync','reconcile','scan'])assert(b.act('west_'+step),step);
  assert.equal(b.P.active().west.verified,2);
  assert.equal(b.root.S.xp,0,'link and partial callbacks are not the reward');
  const prior=b.snapshot(),saved=b.db.getItem('techops_save');
  midWestSave=saved;
  for(const mode of ['false','throw']){
    b.root.saveMode=mode;assert.equal(b.act('west_print'),false);
    assert.deepEqual(b.snapshot(),prior);assert.equal(b.db.getItem('techops_save'),saved);
    assert.equal(b.db.getItem(b.C.SAVE_KEY),canonical);
  }
  b.root.saveMode='ok';const last=b.control('west_print');assert(last.onclick());
  assert.equal(b.root.S.xp,30);assert.equal(last.onclick(),false,'replaced UI callback must be inert');
  assert.equal(b.db.getItem(b.C.SAVE_KEY),canonical,'optional West work cannot author canonical tickets');
  let c=b.load();assert.equal(c.assignments.plating_workstation_down,'amit');
  assert.equal(c.tickets.shipping_cannot_print,undefined);assert.equal(c.tickets.plating_workstation_down,undefined);
  b.move('shipping');const before=b.db.getItem(b.C.SAVE_KEY);
  b.root.TechOpsCampaignNativeAct1.resolveTicket('shipping_cannot_print');
  assert.equal(b.db.getItem(b.C.SAVE_KEY),before,'compatibility entrypoint must route to the diagnostic, not grant completion');
  assert.equal(b.load().tickets.shipping_cannot_print,undefined);
});
test('drawing publication and West rewards survive Continue exactly once in the same workplace ledger',async()=>{
  b.move('mike_desk');assert(b.P.open('release'));
  for(const id of ['network','source','mirror','queue'])assert(b.act('release_observe',{evidenceId:id}));
  assert(b.act('release_hypothesis',{hypothesisId:'publisher'}));
  for(const action of ['release_authorize','release_repair','release_technical','release_quality','release_assembly','release_refresh'])assert(b.act(action));
  assert.equal(b.root.S.meta.workplace.release.assemblyVerified,false,'saving notes and reopening is not requester verification');
  const before=b.snapshot(),saved=b.db.getItem('techops_save'),canonical=b.db.getItem(b.C.SAVE_KEY);
  midDrawingSave=saved;
  b.root.saveMode='false';assert.equal(b.act('release_assembly'),false);
  assert.deepEqual(b.snapshot(),before);assert.equal(b.db.getItem('techops_save'),saved);
  b.root.saveMode='ok';assert(b.act('release_assembly'));
  assert.equal(b.root.S.xp,55);assert.equal(b.root.S.meta.workplace.release.phase,'complete');
  const after=b.snapshot();b=await boot(b.db,true);
  assert.deepEqual(b.snapshot(),after);
  const writes=b.db.writes;
  assert(b.P.open('release'));assert(b.act('release_assembly'));
  assert(b.P.open('west'));assert(b.act('west_print'));
  assert.deepEqual(b.snapshot(),after);assert.equal(b.db.writes,writes);
  assert.equal(b.db.getItem(b.C.SAVE_KEY),canonical);
  const html=b.board();assert.match(html,/West Wing back online/);assert.match(html,/2 \/ 2 verified/);
  assert.equal(b.root.TechOpsDayLink.status(b.root.S),'complete');
});
test('combined Day diagnostics still require physical evidence, operator hold and requester authority',async()=>{
  const C=b.C,I=b.I,r=b.root;
  for(const id of ['shipping_cannot_print','plating_workstation_down']){
    const shipping=id==='shipping_cannot_print',def=I.definition(id);
    for(const [index,e] of def.evidence.entries()){
      b.move(shipping&&index===0?'shipping_printer':shipping?'shipping_workstation':'plating_workstation');
      assert(b.X.openDevice(shipping&&index===0?'shipping_printer':shipping?'shipping_workstation':'plating_workstation'));
      if(!(shipping&&index===0)){
        const screen=r.document.getElementById('dlg-text').children.find(el=>el.dataset.dayAction==='screen');
        assert(screen,'diagnostic screen control');screen.onclick();
      }
      assert(b.X.transact('observe',e.id),e.id);
    }
    assert(b.X.transact('hypothesis',def.correctHypothesis));
    if(!shipping){
      const canonical=b.db.getItem(C.SAVE_KEY);
      assert.equal(b.X.transact('repair'),false,'Plating cannot change the service without the operator hold');
      assert.equal(b.db.getItem(C.SAVE_KEY),canonical);assert(b.X.transact('authorize'));
    }
    assert(b.X.transact('repair'));assert(b.X.transact('technical'));
    assert.equal(b.load().tickets[id],undefined,'technical check cannot close a canonical ticket');
    assert.equal(b.X.transact('requester'),false,'a device cannot witness the requester task');
    b.move(shipping?'shipping':'plating');assert(b.X.talk(id));
    b.choose('Witness the requester’s successful task');
    assert.equal(b.load().tickets[id].verification,'strong');
    assert.equal(b.load().assignments[id],shipping?'mike':'amit');
    assert.equal(b.root.S.xp,55,'canonical closures do not repeat workplace awards');
  }
  b.move('security_workstation');assert(r.TechOpsCampaignNativeAct1.recordAccessEvidence(true));
  assert.equal(b.load().evidence.ghostIdentityEvidence.bestPerspective,'firsthand');
  const canonical=b.db.getItem(C.SAVE_KEY);b.board();assert.equal(b.db.getItem(C.SAVE_KEY),canonical);
  dayReceipt=JSON.stringify(b.root.S.meta.workplace);
});
test('annex isolation cannot skip the physical rescue and every rescue checkpoint preserves Living Shift',async()=>{
  const C=b.C,c=b.load();
  C.enterSector04(c);C.insightAccessGuard(c);C.severAccessController(c);
  assert.throws(()=>C.transitionToTuesday(c),/service-gate rescue/);
  const gameSave=b.db.getItem('techops_save');
  completeServiceGate(c,{model:b.root.TechOpsServiceGate,sector:b.root.TechOpsSector04,
    afterStep(action,state){
      C.save(state,b.db);const reloaded=C.load(b.db);
      assert.equal(JSON.stringify(reloaded.encounters.serviceGate),JSON.stringify(state.encounters.serviceGate),action);
      assert.equal(reloaded.flags.tuesday_morning_reached,false);
      assert.equal(b.db.getItem('techops_save'),gameSave,'rescue write changed the Day checkpoint');
      assert.equal(JSON.stringify(b.root.S.meta.workplace),dayReceipt);
      if(action!=='record_report')assert.throws(()=>C.transitionToTuesday(reloaded),/service-gate rescue/);
    }});
  rescueReceipt=JSON.stringify(c.encounters.serviceGate);
  C.transitionToTuesday(c);b.root.TechOpsStory.syncAct1State(c);C.save(c,b.db);
  assert.equal(b.load().campaign.day,2);assert.equal(b.db.getItem('techops_save'),gameSave);
});
test('ordered Watchdog handoff retains the exact rescue report, diagnostic evidence and workplace checkpoint',async()=>{
  const r=b.root,C=b.C,Story=r.TechOpsStory;
  for(const file of ['campaign_act2.js','morningstar_build.js','chapters_vii_x.js'])vm.runInContext(source(file),r,{filename:file});
  const s=b.load(),A=r.TechOpsCampaignAct2,M=r.TechOpsMORNINGSTARBuild;
  A.beginGhostFrequency(s);
  A.recordBadgeClonerEvidence(s,{physicalArtifact:true,auditContradiction:true,perspective:'firsthand'});
  A.firstDaylightFeliciaConversation(s,{approach:'professional'});
  A.recordMorningstarTrace(s,{component:'telemetry',source:'trace_bay_telemetry_bus',verified:true});
  A.recordRooftopViolinEvidence(s,{signalObserved:true,corroborated:true});A.revealViolinist(s);
  A.beginTrustInvestigation(s);A.recordTrustInvestigation(s,{approach:'trace'});
  A.TRUST_EVIDENCE.forEach(e=>A.observeTrustEvidence(s,e.id));A.evaluateTrustHypothesis(s,'stale_mirror');
  A.applyTrustResponse(s);A.verifyTrustResponse(s,'technical');A.verifyTrustResponse(s,'requester');
  A.completeTrustReport(s,{reported:true,sharedOwnership:true});C.save(s,b.db);
  for(const phase of M.PHASES){phase.dayTickets.forEach(id=>M.onTicketResolved(id));M.onNightRecovery(phase.nightRecovery);}
  assert.equal(M.getCurrentPhase(),5);r.closeDlg();
  assert(r.TechOpsChapterVII.start());
  ['Continue','Hold the physical','Parry the signal','Verify together'].forEach(b.choose);
  assert.equal(r.TechOpsChapterIX.canStart(),false);
  // Explicit preceding-state fixture: campaign-origin Good Dogs completion.
  // No claim is made to have played the platformer in this model regression.
  r.S.meta._v736={m:8,done:true,k:true,waldo:true,campaignOrigin:'campaign'};
  assert(r.TechOpsLateGameCampaign.syncGoodBoysFacts());
  assert(r.TechOpsChapterVIII.start());b.choose('Continue');
  const before=clone(b.load()),gameSave=b.db.getItem('techops_save');
  assert(r.TechOpsChapterIX.start());b.choose('Continue');
  const actions=['Hold the pallet','Distribute','Ask IT','Compare Felicia','Have Waldo','Both are',
    'Route dock','Trace the new','Reissue','Refresh the marker','Ask the clerk','Release P-17'];
  for(const [i,label] of actions.entries()){
    if(i<actions.length-1)assert.equal(r.TechOpsChapterIX.onWatchdogComplete(),false);
    b.choose(label);
    assert.equal(JSON.stringify(b.load().encounters.serviceGate),rescueReceipt);
    assert.equal(b.db.getItem('techops_save'),gameSave);
  }
  const after=clone(b.load());
  for(const key of ['tickets','assignments','evidence','investigations','verificationHistory','humanOutcomes'])assert.deepEqual(after[key],before[key],key);
  assert.equal(JSON.stringify(r.S.meta.workplace),dayReceipt);
  assert.deepEqual(after.story.completedActs,clone(Story.ACTS.slice(0,-2).map(a=>a.id)));
  assert(r.TechOpsChapterX.canStart());
  assert.equal(after.story.ending,null,'Watchdog must not select the final ending');
});
test('pending workplace callbacks preserve an earned rescue and Watchdog checkpoint on failure, retry and Continue',async()=>{
  const canonical=b.db.getItem(b.C.SAVE_KEY);
  for(const [tab,action,saved] of [['west','west_print',midWestSave],['release','release_assembly',midDrawingSave]]){
    // The stores have separate owners. Pair an actually earned midincident
    // Day save retained above with the actually earned late campaign save.
    // This is a persistence fixture, not an assertion of calendar synchronization.
    const db=storage();db.setItem(b.C.SAVE_KEY,canonical);db.setItem('techops_save',saved);
    let continued=await boot(db,true);assert(continued.P.open(tab));
    const before=continued.snapshot(),checkpoint=db.getItem('techops_save');
    for(const mode of ['false','throw']){
      continued.root.saveMode=mode;assert.equal(continued.act(action),false);
      assert.deepEqual(continued.snapshot(),before);assert.equal(db.getItem('techops_save'),checkpoint);
      assert.equal(db.getItem(b.C.SAVE_KEY),canonical);
      assert.equal(JSON.stringify(continued.load().encounters.serviceGate),rescueReceipt);
    }
    continued.root.saveMode='ok';assert(continued.act(action));
    const after=continued.snapshot();continued=await boot(db,true);
    assert.deepEqual(continued.snapshot(),after);assert(continued.P.open(tab));
    const writes=db.writes;assert(continued.act(action));
    assert.deepEqual(continued.snapshot(),after);assert.equal(db.writes,writes);
    assert.equal(db.getItem(b.C.SAVE_KEY),canonical);
    assert.equal(JSON.stringify(continued.load().encounters.serviceGate),rescueReceipt);
    assert.equal(continued.load().story.facts.watchdog_defeated,true);
  }
});
test('invalid Living Shift projection fails closed without touching rescue or campaign persistence',async()=>{
  const r=b.root,valid=clone(r.S.meta.workplace),canonical=b.db.getItem(b.C.SAVE_KEY);
  const beforeSave=b.db.getItem('techops_save');
  for(const corrupt of [record=>{record.west=['meeting','scan','print'];},record=>{record.release.evidence=[];}]){
    r.S.meta.workplace=clone(valid);corrupt(r.S.meta.workplace);
    const bad=JSON.stringify(r.S.meta.workplace),html=b.board();
    assert.match(html,/West Wing progress unverified/);assert.match(html,/Drawing progress could not be verified/);
    assert.doesNotMatch(html,/West Wing back online|2 \/ 2 verified/);
    assert.equal(r.TechOpsDayLink.status(r.S),'unverified');
    assert.equal(JSON.stringify(r.S.meta.workplace),bad);
    assert.equal(b.db.getItem(b.C.SAVE_KEY),canonical);assert.equal(b.db.getItem('techops_save'),beforeSave);
    assert.equal(JSON.stringify(b.load().encounters.serviceGate),rescueReceipt);
  }
  r.S.meta.workplace=valid;
});
(async()=>{
  for(const [name,run] of tests){await run();console.log('PASS Living Shift consolidation · '+name);}
  console.log('Living Shift consolidation: '+tests.length+' combined regression groups passed.');
})().catch(error=>{console.error(error);process.exitCode=1;});
