"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
global.TechOpsCampaign = require("./campaign_act1.js");
global.TechOpsServiceGate = require("./campaign_service_gate.js");
global.TechOpsCampaignAssets = require("./campaign_assets.js");
global.TechOpsSector04 = require("./campaign_sector04.js");
const Campaign = global.TechOpsCampaign, Gate = global.TechOpsServiceGate, Sector = global.TechOpsSector04;
const Runtime = require("./campaign_service_gate_runtime.js");
const SectorRuntime = require("./campaign_sector04_runtime.js");
const { SERVICE_GATE_ACTIONS } = require("./test_helpers/service_gate_fixture.js");
const runtimeSource = fs.readFileSync(require.resolve("./campaign_service_gate_runtime.js"), "utf8");
const sectorSource = fs.readFileSync(require.resolve("./campaign_sector04_runtime.js"), "utf8");
let tests = 0;
function test(name, run) { run(); tests++; console.log("PASS " + name); }
function copy(value) { return JSON.parse(JSON.stringify(value)); }
function store() {
  const rows = new Map();
  return { getItem:k=>rows.get(k)||null, setItem:(k,v)=>rows.set(k,String(v)), removeItem:k=>rows.delete(k) };
}
function isolated(readTerminal = true) {
  const state = Campaign.createInitialState();
  for (const [ticket, owner] of [["shipping_cannot_print", "mike"], ["plating_workstation_down", "amit"], ["impossible_access_event", "mike"]]) Campaign.assignTicket(state, ticket, owner);
  Campaign.completeStandup(state);
  Campaign.completeWorkstation(state, { redInTheMirrorHeard:true, feliciaVideoSeen:true });
  Campaign.resolveTicket(state, "shipping_cannot_print", { technicalResolution:true, verification:"strong", humanOutcome:"restored" });
  Campaign.resolveTicket(state, "plating_workstation_down", { technicalResolution:true, verification:"strong", humanOutcome:"restored" });
  Campaign.recordGhostEvidence(state, { id:"badge_impossible_access", perspective:"firsthand", discoveredBy:"mike" });
  Sector.enter(state); Sector.insight(state); Sector.severController(state);
  if (readTerminal) Sector.terminal(state);
  return state;
}
function night() { return { x:120,y:396,w:22,h:34,hp:100,vx:0,vy:0,enemies:[],platforms:[],clear:false }; }
function local(n) { return n._sector04.serviceGate; }
function phase(s) { return Gate.snapshot(s).phase; }
function mount() { const state=isolated(), n=night(); assert.equal(Runtime.createEncounter(state,n).ok,true); return {state,n}; }
function interactAt(state,n,x=510) {
  n.x=x-n.w/2; n.y=430-n.h;
  return Runtime.inspectNearest(state,n,x,n.y+n.h/2);
}
function reachEgress(state,n) {
  for (let i=0;i<3;i++) assert.equal(interactAt(state,n).ok,true);
  assert.equal(phase(state),"egress");
}
function walkRight(state,n,until,limit=500) {
  let frames=0;
  while(!until() && frames++<limit) {
    const before=local(n).workerX;
    n.x+=18; n.vx=0;
    Runtime.tick(state,n,.05,{controlsReleased:true});
    assert.ok(Math.abs(local(n).workerX-before)<=Runtime.WORKER_SPEED*.05+1e-9,"bounded physical worker motion");
    if(!Gate.snapshot(state).handoffVerified) assert.ok(n.x+n.w/2-local(n).workerX<=Runtime.MAX_LEAD+1e-9,"Mike stays within escort lead");
  }
  assert.ok(until(),"reachable destination within bounded frame budget");
}

test("resolved annex reload keeps the terminal playable without resurrecting its guard or earlier violin door",()=>{
  const state=isolated(false),n=night();
  SectorRuntime.createEncounter(state,n);
  assert.equal(n._sector04.stage,"annex");
  assert.equal(n.enemies.length,0);
  assert.equal(Sector.snapshot(state).terminalViewed,false);
  assert.equal(SectorRuntime.POINTS.some(p=>p.id==="locked_violin_door"),false);
  const terminal=SectorRuntime.inspectNearest(state,n,1660,372);
  assert.equal(terminal.serviceGateAvailable,true);
  assert.equal(state.campaign.day,1);
  SectorRuntime.createEncounter(state,n);
  assert.equal(n._sector04.stage,"service_gate");
  assert.equal(n.enemies.length,0);
  assert.equal(n.platforms.length,0);
  assert.equal(phase(state),"arrival");
});

test("actual egress is speed limited, pauses in dialogue, and leaves the separate supply powered",()=>{
  const {state,n}=mount(); reachEgress(state,n);
  const firstX=local(n).workerX;
  Runtime.tick(state,n,10,{controlsReleased:true});
  assert.equal(firstX-local(n).workerX,4.5,"long frame cannot teleport the worker");
  const before=JSON.stringify(state),position=local(n).workerX;
  Runtime.tick(state,n,.05,{paused:true});
  assert.equal(local(n).workerX,position);
  global.S={nightMode:n,inDialog:true};
  for(let i=0;i<60;i++) Runtime.tick(state,n,.05,{controlsReleased:true});
  delete global.S;
  assert.equal(local(n).workerX,position);
  assert.equal(JSON.stringify(state),before);
  for(let i=0;i<40 && phase(state)==="egress";i++) Runtime.tick(state,n,.05);
  assert.equal(phase(state),"escort");
  const snap=Gate.snapshot(state);
  assert.equal(local(n).workerX,440);
  assert.equal(snap.egressVerified,true);
  assert.equal(snap.gateOpen,false);
  assert.equal(snap.gatePowered,true);
  assert.equal(snap.constructActive,true);
  assert.equal(state.encounters.serviceGate.events.filter(e=>e.action==="confirm_egress").length,1);
});

test("grounded, jumping, and dashing actors cannot bypass either visible route boundary",()=>{
  const {state,n}=mount();
  n.x=2000;n.y=90;n.vx=160;n.dashT=20;
  Runtime.tick(state,n,.016);
  assert.ok(n.x+n.w<=Gate.LAYOUT.passageX-2,"entire actor stays outside the closed doorway");
  assert.equal(n.vx,0); assert.equal(n.dashT,0);
  n.x=-200;n.y=20;n.vx=-160;n.dashT=20;
  Runtime.tick(state,n,.016);
  assert.ok(n.x+n.w/2>=Gate.LAYOUT.publicMinX);
  assert.equal(n.vx,0); assert.equal(n.dashT,0);
  assert.equal(Gate.snapshot(state).passageOpened,false);
});

test("compact gate framing keeps the first construct visible and releases camera authority for the escort",()=>{
  const {state,n}=mount();n.x=499;
  assert.equal(Runtime.cameraTarget(n,960),499);
  const target=Runtime.cameraTarget(n,600),camera=target+12-600/2.4;
  assert.ok(Gate.LAYOUT.constructX-camera>=55,"whole construct clears the left edge at the reader");
  assert.ok(Gate.LAYOUT.workerStartX-camera<=600-30,"worker and reader stay in the same frame");
  reachEgress(state,n);
  while(phase(state)==="egress")Runtime.tick(state,n,.05);
  assert.equal(Runtime.cameraTarget(n,600),n.x,"normal camera interpolation tracks the escort again");
});

test("escort, note, released controls, remote event, and actual handoff remain distinct physical boundaries",()=>{
  const {state,n}=mount();reachEgress(state,n);
  while(phase(state)==="egress") Runtime.tick(state,n,.05);
  const tooEarly=interactAt(state,n,1100);
  assert.equal(tooEarly.hint,true);
  assert.equal(tooEarly.point.action,null,"waiting prompt never advertises an unavailable action");
  assert.equal(phase(state),"escort");
  n.x=480;
  walkRight(state,n,()=>local(n).workerX===1060);
  const note=interactAt(state,n,1100);
  assert.equal(note.changed,true);
  assert.ok(note.dialogue.some(l=>l.text==="From the other side: one violin note."));
  const eventCount=state.encounters.serviceGate.events.length;
  for(let i=0;i<40;i++) Runtime.tick(state,n,.05,{controlsReleased:false});
  assert.equal(phase(state),"await_remote");
  assert.equal(Gate.snapshot(state).gatePowered,true);
  assert.equal(Gate.snapshot(state).constructActive,true);
  for(let i=0;i<40;i++) Runtime.tick(state,n,.05,{paused:true,controlsReleased:true});
  assert.equal(phase(state),"await_remote","dialogue never supplies the hands-clear interval");
  n.vx=0;
  for(let i=0;i<20 && phase(state)==="await_remote";i++) Runtime.tick(state,n,.05,{controlsReleased:true});
  const opened=Gate.snapshot(state);
  assert.equal(opened.phase,"escort_safe");
  assert.equal(opened.gatePowered,false); assert.equal(opened.constructActive,false); assert.equal(opened.passageOpened,true);
  assert.equal(state.encounters.serviceGate.events.length,eventCount+1,"one atomic remote event");
  assert.equal(opened.handoffVerified,false);
  walkRight(state,n,()=>phase(state)==="debrief");
  assert.equal(local(n).workerX,1520);
  assert.equal(state.encounters.serviceGate.checkpoints.handoff.workerX,1520);
  assert.equal(state.campaign.day,1,"handoff alone does not advance Tuesday");
  const report=interactAt(state,n,1520);
  assert.equal(report.changed,true);
  assert.equal(Gate.isComplete(state),true);
  assert.equal(n.enemies.length,0,"procedural obstruction never enters combat/reward authority");
  assert.equal(n.hp,100);
});

test("waiting interaction stays nonmodal and lets the worker reach the passage",()=>{
  const {state,n}=mount();reachEgress(state,n);
  while(phase(state)==="egress")Runtime.tick(state,n,.05);
  walkRight(state,n,()=>n.x+n.w/2>=1090);
  assert.equal(Gate.workerAtPassage(local(n).workerX),false);
  const storage=store();Campaign.save(state,storage);
  const before=JSON.stringify(Campaign.load(storage)),hints=[];
  let dialogs=0,saves=0;
  const old={S:global.S,localStorage:global.localStorage,dlg:global.dlg,toast:global.toast,campaign:global.TechOpsCampaign};
  try {
    global.S={nightMode:n,inDialog:false};global.localStorage=storage;
    global.dlg=()=>{dialogs++;global.S.inDialog=true;};global.toast=text=>hints.push(text);
    global.TechOpsCampaign={...Campaign,save(s,t){saves++;return Campaign.save(s,t);}};
    const workerBefore=local(n).workerX;
    assert.equal(Runtime.browserInteract(),true);
    assert.equal(dialogs,0,"a waiting hint must not pause the escorted actor");
    assert.equal(global.S.inDialog,false);
    assert.deepEqual(hints,["Wait for the worker at the passage"]);
    assert.equal(saves,0);assert.equal(JSON.stringify(Campaign.load(storage)),before);
    Runtime.tick(state,n,.05);
    assert.ok(local(n).workerX>workerBefore,"the worker continues her real movement after the hint");
    walkRight(state,n,()=>local(n).workerX===Gate.LAYOUT.passageWaitX);
    assert.equal(Runtime.targets(n)[0].action,"try_passage");
    assert.equal(Runtime.browserInteract(),true);
    assert.equal(dialogs,1,"arrival exposes the real authored interaction");
    assert.equal(saves,1);
    const saved=Gate.snapshot(Campaign.load(storage));
    assert.equal(saved.phase,"await_remote");assert.equal(saved.violinHeard,true);
    assert.equal(saved.passageOpened,false);assert.equal(saved.gatePowered,true);
  } finally {
    global.TechOpsCampaign=old.campaign;
    for(const key of ["S","localStorage","dlg","toast"]) {
      if(old[key]===undefined)delete global[key];else global[key]=old[key];
    }
  }
});

test("every saved phase resumes at its verified checkpoint without duplicate observations or a new Night session",()=>{
  const state=isolated(); Gate.begin(state);
  const check=()=>{
    const saved=copy(state),before=JSON.stringify(saved),snapshot=Gate.snapshot(saved),n=night();
    const result=Runtime.createEncounter(saved,n);
    assert.equal(result.ok,true);assert.equal(result.changed,false);
    assert.equal(JSON.stringify(saved),before);
    assert.equal(local(n).workerX,snapshot.restoreWorkerX);
    assert.equal(n.x,snapshot.restorePlayerX);
    assert.equal(n._sector04.stage,"service_gate");assert.equal(n._nightwalker,undefined);
    assert.equal(n.enemies.length,0);assert.equal(n.clear,false);
  };
  check();
  for(const [action,input] of SERVICE_GATE_ACTIONS) { Gate.act(state,action,{...input});check(); }
});

test("browser frame wrapper writes only semantic changes and carries real dt into actor motion",()=>{
  const storage=store(),state=isolated(),n=night();Gate.begin(state);Campaign.save(state,storage);
  let writes=0,profileWrites=0;
  const context={console,localStorage:storage,S:{clock:1080,meta:{nightVisit:{clock:1080}},nightMode:n},
    TechOpsCampaign:{...Campaign,save(s,t){writes++;return Campaign.save(s,t);}},TechOpsServiceGate:Gate,TechOpsSector04:Sector,
    TechOpsCampaignAssets:global.TechOpsCampaignAssets,stepNM(){},nmJab(){},interact(){},save(){profileWrites++;}};
  vm.createContext(context);vm.runInContext(runtimeSource,context);vm.runInContext(sectorSource,context);
  context.TechOpsServiceGateRuntime.createEncounter(Campaign.load(storage),n);
  assert.equal(context.S.clock,1447);assert.equal(context.S.meta.nightVisit.clock,1447);assert.equal(profileWrites,1);
  context.TechOpsSector04Runtime.install();
  for(let i=0;i<120;i++) context.stepNM(1/60);
  assert.equal(writes,0,"waiting/render frames do not write campaign storage");
  const releasing=Campaign.load(storage);
  for(const action of ["inspect_reader","authorize","release"]) Gate.act(releasing,action);
  Campaign.save(releasing,storage);
  const x=local(n).workerX;
  context.stepNM(.01);
  assert.ok(Math.abs(x-local(n).workerX-.9)<1e-8,"the host dt reaches worker integration");
  assert.equal(writes,0);
  for(let i=0;i<140;i++) context.stepNM(.01);
  assert.equal(writes,1,"the verified egress produces one campaign write");
  assert.equal(phase(Campaign.load(storage)),"escort");
  context.TechOpsServiceGateRuntime.createEncounter(Campaign.load(storage),n);
  assert.equal(profileWrites,1,"later reload cannot rewind or re-save the clock");
});

function fakeAudio() {
  const nodes=[],sources=[];
  function param(){return {value:0,points:[],setValueAtTime(v,t){this.points.push([v,t]);},linearRampToValueAtTime(v,t){this.points.push([v,t]);}};}
  function node(kind){const n={kind,disconnectCount:0,connect(){return this;},disconnect(){this.disconnectCount++;}};nodes.push(n);return n;}
  return {state:"running",currentTime:5,destination:{},nodes,sources,
    createGain(){const n=node("gain");n.gain=param();return n;},
    createBiquadFilter(){const n=node("filter");n.frequency=param();n.Q=param();return n;},
    createOscillator(){const n=node("osc");n.frequency=param();n.start=t=>{n.started=t;};n.stop=t=>{n.stopped=t;};sources.push(n);return n;}};
}
test("one-note cue respects the shared context, legacy mute, SFX volume, unavailable audio, and bounded cleanup",()=>{
  const ac=fakeAudio();let created=0;
  const context={console,AC:ac,V67SET:{volSfx:.4},AudioContext:function(){created++;return fakeAudio();}};
  vm.createContext(context);vm.runInContext("let sfxMuted = false;",context);vm.runInContext(runtimeSource,context);
  const play=context.TechOpsServiceGateRuntime.playViolinCue;
  vm.runInContext("sfxMuted = true;",context);assert.equal(play(),false);assert.equal(ac.nodes.length,0);
  vm.runInContext("sfxMuted = false;",context);context.V67SET.volSfx=0;assert.equal(play(),false);
  context.V67SET.volSfx=.4;assert.equal(play(),true);assert.equal(created,0,"existing game context is reused");
  assert.deepEqual(ac.sources.map(s=>s.frequency.value),[440,880,1320]);
  assert.ok(ac.sources.every(s=>s.stopped-s.started<=1.2));
  assert.ok(ac.nodes.find(n=>n.kind==="gain").gain.points.every(([value])=>value<=.075*.4));
  ac.sources[2].onended();ac.sources[2].onended();
  assert.ok(ac.nodes.every(n=>n.disconnectCount===1),"every temporary voice node disconnects once");
  context.AC=null;delete context.AudioContext;
  assert.equal(play(),false,"caption-only operation supports a browser without audio");
});

test("named site patrol is dispatched before intervention and acknowledges only a physical handoff",()=>{
  const {state,n}=mount();
  assert.equal(Runtime.patrolView(n).visible,false,"no responder is advertised before dispatch");
  interactAt(state,n);
  const dispatch=interactAt(state,n);
  assert.ok(dispatch.dialogue.some(l=>l.speaker==="AEROTECH SECURITY — DESK" && l.text.includes("Our night patrol")));
  const patrol=Runtime.patrolView(n);
  assert.equal(patrol.visible,true);
  assert.equal(patrol.label,"AEROTECH SECURITY");
  assert.ok(patrol.x>Gate.LAYOUT.passageX && Math.abs(patrol.x-Gate.LAYOUT.safeX)<Runtime.INTERACT_RANGE,"responding person is at the actual street handoff");
  assert.equal(Gate.snapshot(state).remoteReleaseCommitted,false,"dispatch does not imply the remote event");
  const bad=Gate.act(state,"confirm_handoff",{workerX:548});
  assert.equal(bad.changed,false);assert.deepEqual(bad.dialogue,[],"a waiting guard cannot declare an early rescue");
  interactAt(state,n);
  while(phase(state)==="egress")Runtime.tick(state,n,.05);
  walkRight(state,n,()=>local(n).workerX===Gate.LAYOUT.passageWaitX);
  interactAt(state,n,1100);
  for(let i=0;i<20 && phase(state)==="await_remote";i++)Runtime.tick(state,n,.05,{controlsReleased:true});
  assert.match(Gate.snapshot(state).objective,/Security at the street exit/);
  let handoff;
  for(let i=0;i<500 && phase(state)!=="debrief";i++){
    n.x+=18;n.vx=0;
    const result=Runtime.tick(state,n,.05,{controlsReleased:true});
    if(result.changed)handoff=result;
  }
  assert.equal(phase(state),"debrief");
  assert.equal(handoff.dialogue[0].speaker,"AEROTECH SECURITY — PATROL");
  assert.equal(handoff.dialogue[0].text,"Stay with me.");
  assert.ok(handoff.dialogue.some(l=>l.speaker==="AEROTECH SECURITY — DESK" && l.text==="Not from this desk."));
  assert.ok(handoff.dialogue.some(l=>l.speaker==="SHIPPING WORKER" && l.text==="It only happens after midnight. I reported it twice. Both reports were closed."));
  const before=JSON.stringify(state),position=Runtime.patrolView(n);
  Runtime.createEncounter(state,n);
  assert.deepEqual(Runtime.patrolView(n),position,"reload preserves the same responding person and location");
  assert.equal(JSON.stringify(state),before);
  assert.equal(n.enemies.length,0,"site staff are not a combat actor or a reward");
});

test("scene draw uses the original clerk and presents power/door changes without mutating campaign facts",()=>{
  const {state,n}=mount();reachEgress(state,n);
  const calls=[],image={originalShippingClerk:true};
  local(n).assets={requestSlot(slot){assert.equal(slot,"shipping.clerk.idle");return {status:"ready",image};}};
  const ctx={canvas:{width:960,height:540},save(){},restore(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
    measureText(t){return {width:t.length*7};},fillRect(...args){calls.push({type:"rect",color:this.fillStyle,args});},
    fillText(text,x,y){calls.push({type:"text",text,x,y});},drawImage(...args){calls.push({type:"image",args});}};
  const before=JSON.stringify(state);
  Runtime.drawBehind(ctx,n);Runtime.drawOverlay(ctx,n,960);
  assert.equal(JSON.stringify(state),before);
  assert.equal(calls.filter(c=>c.type==="image").length,1);
  assert.equal(calls.find(c=>c.type==="image").args[0],image);
  assert.ok(calls.some(c=>c.color==="#83ee62"),"manual release keeps the green supply visible");
  assert.ok(calls.filter(c=>c.type==="text" && c.text.includes("manual release")).every(c=>c.y>=98),"instructions sit below the existing HUD");
  Gate.act(state,"confirm_egress",{workerX:440});Gate.act(state,"try_passage",{workerX:1060,playerX:1100});Gate.act(state,"remote_release",{handsClear:true});
  Runtime.createEncounter(state,n);local(n).assets={requestSlot(){return {status:"ready",image};}};calls.length=0;
  Runtime.drawBehind(ctx,n);
  assert.equal(calls.some(c=>c.color==="#83ee62"),false);
  assert.ok(calls.some(c=>c.type==="text"&&c.text==="PASSAGE OPEN"));
  assert.ok(calls.some(c=>c.type==="text"&&c.text==="OFF"));
});

console.log("Service-gate runtime: "+tests+" tests passed.");
