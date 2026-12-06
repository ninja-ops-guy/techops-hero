'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('./campaign_living_world');let checks=0;
const test=(name,fn)=>{fn();checks++;console.log('PASS',name);};
const ready=()=>{const s=A.initial();s.done=A.Data.episodes.map(e=>e.id).filter(id=>id!=='waldo_visit');return s;};
function at(s,g){s.active.room=g.room;s.active.x=g.x-11;s.active.y=g.y-17;}
test('later invitation and physical visit are independently required, including legacy completed Iona saves',()=>{
 const s=ready();for(const e of A.Data.episodes.filter(e=>e.requiresVisit))assert.equal(A.gate(s,e.id,{}).open,false);
 A.start(s,'waldo_visit',{});const invite=A.current(s);at(s,invite);
 assert.equal(s.flags.waldo_invited,undefined);
 for(let i=0;i<invite.lines.length-1;i++){A.interact(s);assert.equal(s.flags.waldo_invited,undefined);}
 A.interact(s);assert.equal(s.flags.waldo_invited,true);assert.equal(A.gate(s,'low_quarter',{}).open,false);
 at(s,A.current(s));A.interact(s);const visit=A.current(s);
 assert.equal(A.interact(s).ok,false,'a distant conversation cannot count as visiting');at(s,visit);
 for(let i=0;i<visit.lines.length-1;i++){A.interact(s);assert.equal(A.gate(s,'iona_local',{}).open,false);}
 A.interact(s);assert.equal(s.flags.waldo_visit_received,true);assert.equal(A.gate(s,'iona_local',{}).open,true);
 assert.equal(s.knowledge.iona,undefined,'Mike did not hear Iona’s private scenes');
});
test('dialogue resumes on the exact unread line without completion flags',()=>{
 const s=ready();A.start(s,'waldo_visit',{});at(s,A.current(s));A.interact(s);A.leave(s);
 const restored=A.validate(JSON.parse(JSON.stringify(s)));A.start(restored,'waldo_visit',{});
 assert.deepEqual(A.sceneLine(restored),['Mike','Just to hang out?']);assert.equal(restored.flags.waldo_invited,undefined);
 const bad=A.clone(restored);bad.active.sceneIndex=999;assert.throws(()=>A.validate(bad));
});
test('all three dispatch orders preserve first-call consequences and cannot repeat completed calls',()=>{
 for(const first of ['power','access','people']){
  const s=ready();A.start(s,'three_calls',{},true);at(s,A.current(s));A.interact(s,first);const g=A.current(s);at(s,g);A.interact(s);
  for(let i=0;g.kind==='hold'&&A.current(s)===g&&i<150;i++)A.tick(s,.05,{x:s.active.x,y:s.active.y,vx:0});
  at(s,A.current(s));assert.equal(A.interact(s,first).ok,false);assert.equal(s.choices.first_call,first);
  const restored=A.validate(JSON.parse(JSON.stringify(s)));assert.deepEqual(restored.active.tasks,[first]);
  assert.equal(A.holdSeconds(s,A.episode('last_shift').goals[1]),first==='power'?3:6);
  A.start(s,'last_shift',{},true);assert.equal(A.routes(s).find(r=>r.to==='muster').open,first==='access');
  assert.equal(A.holdSeconds(s,A.episode('moving_safehouse').goals[3]),first==='people'?2:4);
 }
});
test('multi-chapter optional chains cannot advance from the old location or a supplied coordinate',()=>{
 const s=ready(),q=A.Data.sidequests.find(q=>q.id==='spare_key');A.start(s,'service_ring',{},true);s.active.room='service';s.active.x=339;A.sidequest(s,q.id);
 assert.throws(()=>A.sidequest(s,q.id,350));assert.equal(s.side[q.id],1);assert.equal(s.flags[q.reward],undefined);
 A.start(s,'last_shift',{},true);s.active.room='floor';s.active.x=339;A.sidequest(s,q.id);assert.equal(s.side[q.id],2);
});
test('delayed relay requires delivery and never copies private records',()=>{
 assert.equal(A.episode('no_common_channel').privateCompletion,true,'Iona’s final relay entry is not automatically delivered back into Mike’s general journal');
 const s=ready();s.flags.waldo_invited=s.flags.waldo_visit_received=true;s.knowledge.mike=['Private memory'];
 A.start(s,'no_common_channel',{},true);s.active.step=2;A.switchActor(s);at(s,A.current(s));assert.equal(A.interact(s).ok,false);
 s.flags.relay_queued=true;assert.equal(s.knowledge.iona,undefined);A.interact(s);
 assert.equal(s.flags.relay_delivered,true);assert(!s.knowledge.iona.includes('Private memory'));assert.equal(s.flags.relay_iona,undefined);
});
test('old completed records remain replayable without inventing new completion or visit facts',()=>{
 const s=A.initial();s.done=['service_ring','annex'];s.runs={};assert.equal(A.gate(s,'annex',{}).open,true);
 A.validate(s);assert.equal(s.done.includes('three_calls'),false);assert.equal(s.flags.waldo_visit_received,undefined);
});
test('runtime Iona combat ownership requires the current authorized expedition viewpoint',()=>{
 const r={};r.globalThis=r;vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);
 const n={district:'industrial',enemies:[],_livingWorld:{active:true}};r.S={nightMode:n};let view=null;
 r.TechOpsLivingWorldRuntime={viewpoint:world=>world===n?view:null};
 assert.equal(r.TechOpsNightCombat.actor(n),'mike');view='iona';assert.equal(r.TechOpsNightCombat.actor(n),'iona');
 assert.equal(r.TechOpsNightCombat.actor({...n}),'mike');n.drive={};assert.equal(r.TechOpsNightCombat.actor(n),'mike');delete n.drive;view='mike';assert.equal(r.TechOpsNightCombat.actor(n),'mike');
});
test('browser bridge keeps an undelivered Iona completion out of Mike’s general journal',()=>{
 function finish(id){
  const s=ready();s.done=s.done.filter(x=>x!==id);s.flags.waldo_invited=s.flags.waldo_visit_received=s.flags.relay_delivered=s.flags.relay_iona=true;
  A.start(s,id,{},true);s.active.step=A.episode(id).goals.length-1;const g=A.current(s);s.active.actor=g.actor||A.episode(id).actor;at(s,g);
  const n={x:s.active.x,y:s.active.y,w:22,h:34,enemies:[],_livingWorld:{active:true}},journal=[{title:'Existing personal record'}];let options,saves=0;
  const r={TechOpsLivingWorld:A,TechOpsLivingWorldData:A.Data,S:{meta:{livingWorld:s},nightMode:n,journal,day:1},document:{getElementById:()=>null},save:()=>{saves++;return true;},dlg:(title,body,choices)=>{options=choices;},closeDlg:()=>{}};r.globalThis=r;
  vm.runInNewContext(fs.readFileSync('campaign_living_world_runtime.js','utf8'),r);r.TechOpsLivingWorldRuntime.interact();options[0].f();
  assert.equal(s.active.finished,true);assert.equal(saves,1);return r.S.journal;
 }
 assert.equal(finish('no_common_channel').length,1);assert.equal(finish('service_ring').length,2);
});
test('aftermath reports only completed consequences',()=>{
 const s=A.initial();assert(!A.consequences(s).includes('An Unfinished Song:'));s.flags.song_shared=true;
 assert(A.consequences(s).includes('An Unfinished Song:'));assert(!A.consequences(s).includes('The Spare Key:'));
});
function counterFixture(){
 const s=A.initial('standalone');s.done=['fracture'];
 const run=A.start(s,A.G_EPISODE,{});run.room='shop';run.step=2;run.x=A.G_COUNTER_X-11;s.flags.g_fair_haven_met=true;
 const night={_livingWorld:{active:true},x:run.x,y:396,w:22,h:34,cam:0,enemies:[],platforms:[],hp:100};
 const player={budget:200,meta:{livingWorld:s},nightMode:night};
 const dialog={choices:[]},checkpoint={fail:false,count:0,bytes:null};
 const r={
  TechOpsLivingWorld:A,S:player,document:{getElementById:()=>null},
  STORE_STOCK:[{id:'supply_dressing',name:'Field Dressing',cost:20},{id:'supply_firstaid',name:'First Aid Kit',cost:40}],
  supplyCount:id=>player.supplies?.[id]||0,
  dlg(title,body,choices){Object.assign(dialog,{title,body,choices});player.inDialog=true;},
  closeDlg(){player.inDialog=false;},
  save(){checkpoint.count++;if(checkpoint.fail)return false;checkpoint.bytes=JSON.stringify(player);return true;},
  Image:class{
    get complete(){return true;}
    get naturalWidth(){return this.src?.includes('-street-portrait')?1024:this.src?.includes('-portrait-v2')?941:1672;}
    get naturalHeight(){return this.src?.includes('-street-portrait')?1536:this.src?.includes('-portrait-v2')?1672:941;}
  },
 };r.globalThis=r;
 vm.runInNewContext(fs.readFileSync('campaign_living_world_runtime.js','utf8'),r);
 function choice(prefix){const item=dialog.choices.find(c=>c.t.startsWith(prefix));assert.ok(item,prefix+' in '+dialog.title);return item.f;}
 return {api:r.TechOpsLivingWorldRuntime,s,night,player,checkpoint,dialog,choice,context:r};
}
test('every buildable uses one Barrel, one Chassis and one Stock, obtainable in any order',()=>{
 const slots=['barrel','chassis','stock'];
 assert.deepEqual(A.G_PART_SLOTS.map(slot=>slot.id),slots);
 assert.deepEqual(A.G_PART_SLOTS.map(slot=>slot.label),['Barrel','Chassis','Stock']);
 for(const recipe of A.G_RECIPES){
  assert.deepEqual(Object.keys(recipe.parts).sort(),[...slots].sort());
  for(const first of slots)for(const second of slots.filter(id=>id!==first)){
   const order=[first,second,slots.find(id=>id!==first&&id!==second)];
   let {s}=counterFixture();
   const counter=()=>{s.active.room='shop';s.active.x=A.G_COUNTER_X-11;s.active.y=396;};
   for(const [index,id] of order.entries()){
    counter();assert.equal(A.buildGWeapon(s,recipe.id),false,'incomplete recipe');
    const part=recipe.parts[id];s.active.room=part.room;s.active.x=part.x-11;s.active.y=396;
    assert.equal(A.collectGPart(s,recipe.id,id),true);
    assert.equal(A.collectGPart(s,recipe.id,id),false,'same pickup cannot fill another slot');
    s=A.validate(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(A.gBuildStatus(s,recipe.id).collected,slots.filter(i=>order.slice(0,index+1).includes(i)));
   }
   counter();assert.equal(A.buildGWeapon(s,recipe.id),true);
   s=A.validate(JSON.parse(JSON.stringify(s)));
   assert.deepEqual(A.gBuildStatus(s,recipe.id),{owned:true,collected:[]});
   assert.equal(A.buildGWeapon(s,recipe.id),false);
   for(const id of slots){
    const p=recipe.parts[id];s.active.room=p.room;s.active.x=p.x-11;
    assert.equal(A.collectGPart(s,recipe.id,id),false,'built sets stay spent');
   }
   assert.equal(s.active.step,2,'optional scavenging leaves the chapter cursor alone');
  }
 }
});
test('Fair Haven parts respect the meeting, pickup location and the player’s own save',()=>{
 const {s}=counterFixture(),recipe=A.G_RECIPES.find(r=>r.id==='rw01'),p=recipe.parts.barrel;
 s.active.room=p.room;s.active.x=p.x-11;
 delete s.flags.g_fair_haven_met;
 assert.equal(A.collectGPart(s,recipe.id,'barrel'),false);
 s.flags.g_fair_haven_met=true;s.active.room='yard';
 assert.equal(A.collectGPart(s,recipe.id,'barrel'),false);
 s.active.room=p.room;s.active.y=150;
 assert.equal(A.collectGPart(s,recipe.id,'barrel'),false);
 s.active.y=396;s.active.x=p.x+160;
 assert.equal(A.collectGPart(s,recipe.id,'barrel'),false);
 s.active.x=p.x-11;assert.equal(A.collectGPart(s,recipe.id,'barrel'),true);
 A.leave(s);assert.equal(A.collectGPart(s,recipe.id,'chassis'),false);
 const old=A.initial('campaign');
 assert.deepEqual(A.gBuildStatus(old,recipe.id),{owned:false,collected:[]});
 assert.equal(old.gBuilds,undefined,'viewing an old profile does not write progress');
 for(const entry of [
  {owned:false,collected:['stock','stock']},
  {owned:false,collected:['barrel','chassis','extra']},
  {owned:true,collected:['stock']}
 ]){
  const bad=A.clone(old);bad.gBuilds={rw01:entry};
  assert.throws(()=>A.validate(bad));
 }
});
test('G’s workbench preserves parts on a failed save and grants ownership only once',()=>{
 const {api,night,player,checkpoint,choice,dialog}=counterFixture();
 const recipe=A.G_RECIPES.find(item=>item.id==='rw01');
 const state=()=>player.meta.livingWorld;
 const stand=(room,x)=>{state().active.room=room;night.x=x-11;night.y=396;};
 const openBench=()=>{stand('shop',A.G_COUNTER_X);api.interact();choice('Open G’s workbench')();};
 const canBuild=()=>dialog.choices.some(button=>button.t==='Build RW-01');
 openBench();assert.match(dialog.body,/0\s*\/\s*3/);assert(!canBuild());
 choice('Back to the counter')();choice('Leave the counter')();
 const getPart=id=>{const p=recipe.parts[id];stand(p.room,p.x);api.interact();};
 checkpoint.fail=true;getPart('stock');assert.equal(dialog.title,'PROGRESS NOT SAVED');
 assert.deepEqual(A.gBuildStatus(state(),recipe.id).collected,[]);
 choice('Keep playing')();checkpoint.fail=false;
 for(const id of ['stock','barrel','chassis']){
  getPart(id);assert.equal(dialog.title,'Part collected');choice('Continue')();
 }
 openBench();assert.match(dialog.body,/3\s*\/\s*3/);assert(canBuild());
 const distant=choice('Build RW-01');night.x=200;const writes=checkpoint.count;distant();
 assert.equal(checkpoint.count,writes);assert.equal(A.gBuildStatus(state(),recipe.id).owned,false);
 stand('shop',A.G_COUNTER_X);
 checkpoint.fail=true;choice('Build RW-01')();assert.equal(dialog.title,'PROGRESS NOT SAVED');
 assert.equal(A.gBuildStatus(state(),recipe.id).collected.length,3);
 checkpoint.fail=false;choice('Keep playing')();openBench();
 const build=choice('Build RW-01');build();assert.match(dialog.body,/Owned/i);assert(!canBuild());
 const savedWrites=checkpoint.count;build();assert.equal(checkpoint.count,savedWrites);
 const saved=JSON.parse(checkpoint.bytes);assert.equal(saved.budget,200);
 assert.deepEqual(A.gBuildStatus(A.validate(saved.meta.livingWorld),recipe.id),{owned:true,collected:[]});
});
test('Fair Haven trades commit wallet, inventory and stock together; old or distant callbacks cannot trade',()=>{
 const {api,player,night,checkpoint,dialog,choice}=counterFixture();
 const receipt=()=>[player.budget,player.supplies?.supply_dressing||0,A.gShop(player.meta.livingWorld).stock.supply_dressing];
 api.interact();assert.equal(dialog.title,'G’s Weapon Supply');
 const oldBuy=choice('Buy Field Dressing');oldBuy();assert.deepEqual(receipt(),[180,1,1]);
 oldBuy();assert.equal(checkpoint.count,1);
 choice('Sell Field Dressing')();assert.deepEqual(receipt(),[190,0,2]);
 checkpoint.fail=true;choice('Buy Field Dressing')();assert.equal(dialog.title,'PROGRESS NOT SAVED');
 assert.deepEqual(receipt(),[190,0,2]);
 choice('Keep playing')();checkpoint.fail=false;api.interact();choice('Upgrade Field Lamp')();
 assert.equal(player.budget,130);assert.equal(JSON.parse(checkpoint.bytes).meta.livingWorld.gShop.fieldLamp,true);
 assert(!dialog.choices.some(c=>c.t.startsWith('Upgrade')));
 choice('Buy First Aid Kit')();assert(!dialog.choices.some(c=>c.t.startsWith('Buy First Aid Kit')));
 const writes=checkpoint.count;player.budget=0;choice('Buy Field Dressing')();assert.equal(checkpoint.count,writes);
 night.x=375;choice('Sell First Aid Kit')();assert.equal(checkpoint.count,writes);
});
function armoryFixture(){
 const fixture=counterFixture(),{context}=fixture;
 context.TechOpsSafehouseArms=require('./safehouse_arms');
 vm.runInNewContext(fs.readFileSync('safehouse_arms_shop.js','utf8'),context);
 const node=()=>({style:{},append(){},setAttribute(){},querySelector:()=>({}),classList:{remove(){}}});
 Object.assign(context.document,{createElement:node,head:node(),body:node()});
 return {...fixture,arms:context.TechOpsSafehouseArms};
}
test('G sells six standard families; buying, equipping and room transitions preserve the right visit',()=>{
 const {api,arms,context,player,night,dialog,checkpoint,choice}=armoryFixture();
 const site=A.G_EPISODE,budget=player.budget;
 function browse(){night.x=A.G_COUNTER_X-11;api.interact({type:'trade'});choice('Browse standard weapons')();}
 function travel(room){night.x=1550;api.openRoutes();choice('Travel — '+room)();}
 browse();const first=arms.offers(player,site),pistol=first[0];
 assert.equal(first.length,6);assert.equal(arms.visit(player).number,1);
 assert.deepEqual(dialog.choices.slice(0,6).map(c=>c.t.split(' · ')[0]).join('/'),first.map(item=>item.name).join('/'));
 choice(pistol.name)();assert(dialog.body.includes(pistol.damage+' HP'));
 const stale=choice('Buy and equip');night.x=425;stale();assert.equal(player.budget,budget);
 night.x=A.G_COUNTER_X-11;checkpoint.fail=true;stale();assert.equal(dialog.title,'PROGRESS NOT SAVED');
 assert.equal(player.budget,budget);assert.deepEqual(arms.owned(player),[]);
 checkpoint.fail=false;choice('Keep playing')();browse();choice(pistol.name)();const buy=choice('Buy and equip');
 buy();buy();stale();assert.equal(player.budget,budget-pistol.price);assert.equal(arms.equipped(player).id,pistol.id);
 const saved=JSON.parse(checkpoint.bytes);assert.deepEqual(arms.offers(saved,site),first);
 choice('Holster')();assert.equal(arms.equipped(player),null);
 choice('Back to this visit')();choice('Carried weapons')();choice(pistol.name)();choice('Equip '+pistol.name)();
 assert.equal(arms.equipped(player).id,pistol.id);context.closeDlg();
 checkpoint.fail=true;travel('Sheltered service yard');assert.equal(dialog.title,'PROGRESS NOT SAVED');
 assert.equal(player.meta.livingWorld.active.room,'shop');assert.deepEqual(arms.offers(player,site),first);
 checkpoint.fail=false;choice('Keep playing')();travel('Sheltered service yard');assert.equal(arms.visit(player),null);
 travel('G’s Weapon Supply');browse();assert.equal(arms.visit(player).number,2);
 const next=arms.offers(player,site);assert(next.every((item,i)=>item.family===first[i].family && item.id!==first[i].id));
 assert.equal(arms.equipped(player).id,pistol.id);assert.equal(player.budget,budget-pistol.price);
});
test('the moving safehouse stocks the same six families at the staffed destination on physical arrival',()=>{
 const {api,arms,player,night,s,dialog,choice}=armoryFixture(),site='moving_safehouse';
 s.done.push('last_shift');A.start(s,site,{},true);s.active.room='stop';
 s.flags.safehouse_cooling=s.flags.passengers_ready=true;
 night.x=1550;api.openRoutes();choice('Travel — Staffed destination')();assert.equal(arms.visit(player).site,site);
 night.x=710-night.w/2;api.interact({type:'armory'});assert.equal(dialog.title,'Standard weapons');
 assert.equal(arms.offers(player,site).length,6);
 player.budget=0;choice(arms.offers(player,site).find(item=>item.family==='bow').name)();assert.match(dialog.body,/more needed/);assert(!dialog.choices.some(x=>x.t.includes('Buy and equip')));
 choice('Back to this visit')();choice('Back to safehouse')();assert.equal(player.inDialog,false);
 night.x=1550;api.openRoutes();choice('Travel — Roadside service stop')();assert.equal(arms.visit(player),null);
 night.x=710;assert.equal(api.interact({type:'armory'}),false);
});
test('Fair Haven returns preserve completion, replay cursor, lasting stock and earlier saves',()=>{
 const {s}=counterFixture();assert.equal(A.canVisitGSafehouse(s),false);
 while(!s.active.finished){at(s,A.current(s));assert(A.interact(s).ok);}
 const after=A.gShop(s);after.stock.supply_firstaid=0;after.fieldLamp=true;s.gShop=after;A.leave(s);
 const reload=A.validate(JSON.parse(JSON.stringify(s)));A.visitGSafehouse(reload,{});
 assert.equal(reload.active.room,'shop');assert(reload.active.finished);assert.deepEqual(reload.gShop,after);
 A.leave(reload);A.start(reload,A.G_EPISODE,{},true);at(reload,A.current(reload));A.interact(reload);
 at(reload,A.current(reload));A.interact(reload);const line=A.sceneLine(reload);A.leave(reload);
 A.visitGSafehouse(reload,{});assert.deepEqual(A.sceneLine(reload),line);assert.equal(reload.active.finished,false);
 const legacy=A.validate(A.initial());assert.deepEqual(A.gShop(legacy),{stock:{supply_dressing:2,supply_firstaid:1},fieldLamp:false});
 reload.gShop.stock.supply_firstaid=-1;assert.throws(()=>A.validate(reload),/stock/);
});
test('Fair Haven uses separate approach and counter sprite cells and the lamp widens Mike’s dark view',()=>{
 const {s,api,night,context,choice}=counterFixture();let reduced=false,frames=[],light;
 context.matchMedia=()=>({matches:reduced});
 const ctx=new Proxy({
  drawImage(img,sourceX){if(img.src.endsWith('/g-fair-haven.png'))frames.push(sourceX/160);},
  createRadialGradient(...args){light=[args[2],args[5]];return {addColorStop(){}};},
 },{get:(target,key)=>target[key]??(()=>{})});
 const draw=()=>{frames=[];light=null;assert(api.drawScene(ctx,night,960,540,0));return frames;};
 assert.deepEqual(draw(),[6,0]);
 night.x=A.G_COUNTER_X-218;
 for(let i=0;i<4;i++)api.afterStep(night,.05);
 assert(draw().some(i=>i>0&&i<4));
 reduced=true;assert.deepEqual(draw(),[6,0]);reduced=false;
 night.x=A.G_COUNTER_X-11;api.interact();assert.deepEqual(draw(),[5]);
 choice('Leave the counter')();s.active.room='yard';assert.deepEqual(draw(),[]);
 A.start(s,'fracture',{},true);draw();const dim=light;
 s.gShop={...A.gShop(s),fieldLamp:true};draw();assert(light[0]>dim[0]&&light[1]>dim[1]);
});
test('each Fair Haven room uses its own full-bleed painting through the camera range',()=>{
 const {s,night,api,context}=counterFixture();
 context.drawNightPlayerAtlas=()=>true;
 let plates=[],labels=[];
 const ctx=new Proxy({
   drawImage(img,x,y,width,height){if(img.src.endsWith('.webp'))plates.push({src:img.src,x,y,width,height});},
   fillText(label){labels.push(label);},
 },{get:(obj,key)=>obj[key]??(()=>{})});
 for(const [room,file] of [['street','g-street-v2'],['shop','g-workshop-v2'],['yard','g-yard-v2']]){
   s.active.room=room;
   for(const [width,height] of [[1152,720],[333,720],[1169,540]]){
     for(const cam of [0,400,Math.max(0,1800-width)]){
       night.cam=cam;night.x=cam===0?60:cam===400?940:1700;plates=[];labels=[];
       assert(api.drawScene(ctx,night,width,height,0));
       assert.equal(plates.length,1);const plate=plates[0];assert.equal(plate.src,'assets/chorus-g/'+file.replace('-v2',width/height<.82?'-portrait-v2':'-v2')+'.webp');
       assert(plate.x<=0&&plate.y<=0&&plate.x+plate.width>=width&&plate.y+plate.height>=height);
       const sourceAspect=width/height<.82?(room==='street'?1024/1536:941/1672):1672/941;
       assert(Math.abs(plate.width/plate.height-sourceAspect)<.01,'painting keeps its aspect ratio');
       assert.deepEqual(labels,[],'objectives and routes are shown by the interactive HUD');
     }
   }
 }
});
console.log(JSON.stringify({suite:'living-world-progression',checks}));
