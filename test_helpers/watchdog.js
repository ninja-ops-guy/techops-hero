"use strict";
// Chapter IX regression tests. All progression goes through actual campaign
// storage, story transitions, the MORNINGSTAR owner and the chapter's buttons.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const Campaign = require("../campaign_act1");
const Story = require("../campaign_story");
const { completeServiceGate } = require("./service_gate_fixture");
const source = name => fs.readFileSync(require.resolve("../" + name), "utf8");
const chapters = source("chapters_vii_x.js");
const build = source("morningstar_build.js");
const owners = {production:"IT TEAM",access:"MIKE",telemetry:"FELICIA",network:"K",physical:"WALDO",swarm:"KATRIN + MANCHEZ"};
let passes=0;
function test(name, run) {
  run();
  passes++;
  console.log("PASS Watchdog · " + name);
}
function fixture() {
  const s=Campaign.createInitialState();
  for (const act of Story.ACTS) {
    if (act.id==="act_8") break;
    if (act.id==="act_4") s.story.facts.trust_investigation_reported=true;
    Story.completeAct(s,act.id);
  }
  s.p1={evidence:{score:3,records:["original"]},trust:{score:1,history:["original"]}};
  s.story.facts.watchdog_configured=true;
  s.lateGame={goodDogsImported:true,
    morningstar:{phase:5,completedDayTickets:[],nightRecoveredItems:[],unlocks:[],history:[]},
    chapters:{history:[],duetComplete:true,kRecognitionComplete:true,watchdogDefeated:false,watchdog:null},
    metrics:{evidence:80,trust:70}
  };
  return s;
}
function store(s=fixture()) {
  const db={
    writes:0,
    getItem(k){assert.equal(k,Campaign.SAVE_KEY); if(this.fail==="read") throw Error("denied"); return this.raw;},
    setItem(k,v){
      assert.equal(k,Campaign.SAVE_KEY);
      if(this.fail==="quota") throw Error("quota exceeded");
      if(this.fail==="silent") return;
      this.writes++;this.raw=v;
    }
  };
  Campaign.save(s,db);return db;
}
function boot(db=store(),opts={}) {
  const root=vm.createContext({
    localStorage:db,TechOpsCampaign:{...Campaign},TechOpsStory:{...Story},
    S:{inDialog:true,meta:{_v736:{m:8,done:true,k:true,waldo:true,campaignOrigin:"campaign"}}},
    setInterval(){return 0;},clearInterval(){},
    document:{hidden:false,getElementById:()=>({querySelector:()=>root.first})},
    dlg(title,body,choices){
      if (root.first) root.first.isConnected=false;
      root.first={isConnected:true};
      root.S.inDialog=true;root.dialog={title,body,choices};
    },
    closeDlg(){root.S.inDialog=false;root.dialog=null;},
    ...opts
  });
  vm.runInContext(build,root);
  vm.runInContext(chapters,root);
  root.S.inDialog=false;
  const ix=root.TechOpsChapterIX;
  const load=()=>Campaign.load(db);
  const record=()=>load().lateGame.chapters.watchdog;
  function button(label){
    const choice=root.dialog?.choices.find(o=>o.t.startsWith(label));
    assert.ok(choice,"Missing "+label+" in "+root.dialog?.title+" / "+root.dialog?.choices.map(o=>o.t).join(", "));
    return choice.f;
  }
  const click=label=>button(label)();
  return {root,ix,load,record,db,button,click};
}
const order=["Ask IT","Compare Felicia","Have Waldo"];
function route(reports=order,repair="Route dock"){
  return ["Hold the pallet","Distribute",...reports,"Both are",repair,"Trace the new","Reissue","Refresh the marker","Ask the clerk","Release P-17"];
}
function opened(db){
  const b=boot(db);
  assert.equal(b.ix.showDomainAssignment(),true);
  return b;
}
function stepTo(n){
  const b=opened();
  route().slice(0,n).forEach(b.click);
  return b;
}
function verifyLocked(s) {
  assert.ok(!s.story.completedActs.includes("act_8"));
  assert.ok(!s.story.facts.watchdog_defeated && !s.story.facts.orpheus_interface_reached);
  assert.ok(!s.lateGame.chapters.watchdogDefeated);
}
test("completion without checks cannot unlock ORPHEUS",()=>{
  const b=boot(),before=b.db.raw;
  assert.equal(b.ix.onWatchdogComplete(),false);
  assert.equal(b.ix.applyDistributedPlan(),false);
  assert.equal(b.db.raw,before);
  verifyLocked(b.load());
});
test("invalid chronology, missing recognition and false phase cannot start or settle",()=>{
  for (const breakGate of [
    s=>s.story.completedActs.pop(),s=>s.story.completedActs.splice(7,1),s=>s.story.completedActs.reverse(),
    s=>delete s.story.facts.k_personhood_affirmed, s=>delete s.story.facts.waldo_freed, s=>delete s.story.facts.warden_null_defeated,
    s=>delete s.story.facts.mike_meets_k, s=>delete s.story.facts.duet_protocol_complete,
    s=>s.lateGame.morningstar.phase=4,s=>s.lateGame.morningstar.phase=900,
    s=>s.story.ending="shutdown"
  ]) {
    const s=fixture();breakGate(s);
    const b=boot(store(s)),before=b.db.raw;
    for (const fn of ["canStart","start","showDomainAssignment","applyDistributedPlan","onWatchdogComplete"]) assert.equal(b.ix[fn](),false,fn+" "+breakGate);
    assert.equal(b.db.raw,before);
  }
});
test("standalone sessions, paused game, lost dialogue and stale callbacks leave saves alone",()=>{
  for(const change of [
    b=>b.root.S.meta._standaloneMode="nightcrawler", b=>b.root.S.meta._standaloneMode="gooddogs",
    b=>b.root.S.meta._v736.campaignOrigin="standalone", b=>b.root.S.paused=true,
    b=>b.root.S.nightMode=true, b=>b.root.document.hidden=true, b=>b.root.S.inBattle=true,
    b=>b.root.S={inDialog:true,meta:{}}, b=>b.root.closeDlg(), b=>b.root.dlg("Other","Other",[])
  ]){
    const b=opened(),hold=b.button("Hold the pallet"),raw=b.db.raw;
    change(b);hold();assert.equal(b.db.raw,raw);
  }
});
test("a declined intro can retry and a resumed incident skips the intro",()=>{
  let calls=0,done;
  const v725={active:()=>false,cines:["late_watchdog"],play(id,cb){calls++;done=cb;return calls>1;}};
  const b=boot(store(),{v725});
  assert.equal(b.ix.start(),false);
  assert.equal(b.record(),null);
  assert.equal(b.ix.start(),true);done();
  b.click("Hold the pallet");
  b.root.closeDlg();
  assert.equal(b.ix.start(),true);b.button("Distribute");
  assert.equal(calls,2);
});
test("misdiagnosis, tempting shortcuts and evidence review have no side effects",()=>{
  const b=opened();
  function review(label){
    const before=b.db.raw,writes=b.db.writes;
    b.click(label);b.click("Back to the incident");
    assert.equal(b.db.raw,before);assert.equal(b.db.writes,writes);
  }
  review("Print another");b.click("Hold the pallet");review("Have Mike");
  b.click("Distribute");order.forEach(b.click);
  review("The clerk lost");review("There’s a duplicate");review("Review the three");
  b.click("Both are");review("Clear the print");b.click("Resync");review("Accept a green");
  b.click("Trace");review("Print a test");b.click("Reissue");review("Send the driver");
  b.click("Refresh");review("Close on six");verifyLocked(b.load());
});
test("assignment grants no checks and a double tap cannot repeat an action",()=>{
  const b=stepTo(1),assign=b.button("Distribute");
  assign();const before=b.db.raw;
  assign();b.ix.applyDistributedPlan();b.ix.onWatchdogComplete();
  assert.equal(b.db.raw,before);assert.deepEqual(b.record().assignments,owners);
  assert.deepEqual(b.record().resolved,{});verifyLocked(b.load());
});
test("all six report orders × both recovery routes resume at every checkpoint",()=>{
  for(const first of order) for(const second of order.filter(x=>x!==first)) for(const repair of ["Route dock","Resync"]) {
    const reports=[first,second,order.find(x=>x!==first&&x!==second)];
    const db=store(),before=Campaign.load(db);
    let b=opened(db);
    route(reports,repair).forEach((label,i)=>{
      const raw=db.raw;
      if(i<11) assert.equal(b.ix.onWatchdogComplete(),false);
      assert.equal(db.raw,raw);
      const action=b.button(label),writes=db.writes;
      action();action();
      assert.equal(db.writes,writes+1,"one save per accepted action");
      const w=b.record();
      if(i<11){
        verifyLocked(b.load());
        assert.equal(w.steps.length,i+1);
        assert.equal(Object.keys(w.resolved).length,i<7?0:i<8?2:i<9?4:6);
        const persisted=db.raw;
        b=boot(db);assert.equal(b.root.TechOpsLateGameCampaign.check(),true);
        assert.equal(db.raw,persisted,"resume must not award, reset or write again");
      }
    });
    const s=b.load(),h=s.lateGame.chapters.history;
    assert.ok(b.record().steps.includes(repair==="Resync"?"resync":"primary"));
    assert.equal(s.story.completedActs.at(-1),"act_8");
    assert.equal(s.story.facts.watchdog_defeated,true);
    assert.equal(s.story.facts.orpheus_interface_reached,true);
    assert.equal(s.story.ending,null);assert.ok(!s.story.facts.ending_chosen);
    assert.equal(b.root.TechOpsChapterX.canStart(),true);
    assert.deepEqual(s.p1,before.p1);
    assert.deepEqual(s.lateGame.metrics,before.lateGame.metrics);
    assert.deepEqual(s.lateGame.morningstar,before.lateGame.morningstar);
    assert.deepEqual(s.tickets,before.tickets);
    for(const type of ["chapter_ix_started","watchdog_defeated"]) assert.equal(h.filter(e=>e.type===type).length,1);
    const raw=db.raw;
    const fresh=boot(db);assert.equal(fresh.ix.start(),false);
    assert.equal(fresh.ix.onWatchdogComplete(),false);
    assert.equal(db.raw,raw);
  }
});
test("a legacy auto-resolved plan requires fresh evidence and preserves the old history",()=>{
  const s=fixture();
  s.lateGame.chapters.watchdog={assignments:owners,resolved:Object.fromEntries(Object.keys(owners).map(d=>[d,true]))};
  s.lateGame.chapters.history.push({type:"chapter_ix_started",at:"legacy"});
  const db=store(s),raw=db.raw,b=opened(db);
  assert.equal(b.ix.onWatchdogComplete(),false);assert.equal(db.raw,raw);
  b.click("Reopen");assert.deepEqual(b.record().resolved,{});
  assert.equal(b.load().lateGame.chapters.history[0].at,"legacy");
  assert.equal(b.load().lateGame.chapters.history.length,1);
});
test("bad owners, missing checks, impossible order and duplicate reports cannot release a load",()=>{
  const ready=stepTo(11).load();
  for (const change of [
    w=>w.assignments.network="MIKE",w=>delete w.resolved.physical,w=>w.resolved.swarm=false,
    w=>w.steps.splice(1,1), w=>w.steps.reverse(), w=>w.steps[2]=w.steps[3],
    w=>w.steps.push("release"), w=>w.steps.pop(), w=>delete w.steps, w=>w.steps[6]="arbitrary"
  ]) {
    const s=Campaign.clone(ready);change(s.lateGame.chapters.watchdog);
    const b=boot(store(s)),raw=b.db.raw;
    assert.equal(b.ix.onWatchdogComplete(),false);assert.equal(b.db.raw,raw);verifyLocked(b.load());
  }
});
test("denied or silent saves and missing authority never grant completion",()=>{
  for(const fail of ["quota","silent","false","throw","no-op","rejected"]) {
    const b=stepTo(11),raw=b.db.raw;
    const save=b.root.TechOpsCampaign.save,complete=b.root.TechOpsStory.completeAct;
    if(fail==="false")b.root.TechOpsCampaign.save=()=>false;
    else if(fail==="throw")b.root.TechOpsStory.completeAct=(s)=>{s.story.facts.watchdog_defeated=true;throw Error("rejected");};
    else if(fail==="no-op")b.root.TechOpsStory.completeAct=()=>false;
    else if(fail==="rejected")b.root.TechOpsStory.completeAct=(s,id)=>{complete(s,id);return false;};
    else b.db.fail=fail;
    b.click("Release P-17");assert.equal(b.db.raw,raw);verifyLocked(b.load());
    b.db.fail=null;b.root.TechOpsCampaign.save=save;b.root.TechOpsStory.completeAct=complete;
    b.click("Retry this step");
    assert.ok(b.load().story.facts.watchdog_defeated);
  }
});
test("a blocked read and a concurrent checkpoint recover without replacing newer progress",()=>{
  const b=opened(),raw=b.db.raw;
  b.db.fail="read"; b.click("Hold the pallet");assert.equal(b.db.raw,raw);
  b.db.fail=null;b.click("Return to the last");
  const hold=b.button("Hold the pallet");
  const other=opened(b.db);other.click("Hold the pallet");other.click("Distribute");
  const updated=b.db.raw;hold();assert.equal(b.db.raw,updated);b.button("Ask IT");
});
test("ordered handoff from the opening through MORNINGSTAR, Duet, interlude import and Ghost Fork",()=>{
  const b=boot(store(Campaign.createInitialState())),r=b.root;
  vm.runInContext(source("campaign_act2.js"),r);
  const s=b.load(),A=r.TechOpsCampaignAct2,M=r.TechOpsMORNINGSTARBuild;
  Campaign.TICKETS.forEach((id,i)=>Campaign.assignTicket(s,id,["mike","amit","security"][i]));
  Campaign.completeStandup(s);
  Campaign.completeWorkstation(s,{redInTheMirrorHeard:true,feliciaVideoSeen:true});
  Campaign.recordGhostEvidence(s,{id:"badge_impossible_access",perspective:"firsthand"});
  Campaign.TICKETS.forEach(id=>Campaign.resolveTicket(s,id,{technicalResolution:true,verification:"strong",humanOutcome:"restored"}));
  Campaign.enterSector04(s);
  Campaign.insightAccessGuard(s);Campaign.severAccessController(s);
  assert.throws(()=>Campaign.transitionToTuesday(s),/service-gate rescue/,
    "late-game qualification must not bypass the first-night human rescue");
  completeServiceGate(s);
  const firstNightReceipt=JSON.stringify(s.encounters.serviceGate);
  Campaign.transitionToTuesday(s);
  Story.syncAct1State(s);
  A.beginGhostFrequency(s);
  A.recordBadgeClonerEvidence(s,{physicalArtifact:true,auditContradiction:true,perspective:"firsthand"});
  A.firstDaylightFeliciaConversation(s,{approach:"professional"});
  A.recordMorningstarTrace(s,{component:"telemetry",source:"trace_bay_telemetry_bus",verified:true});
  A.recordRooftopViolinEvidence(s,{signalObserved:true,corroborated:true});
  A.revealViolinist(s);
  A.beginTrustInvestigation(s);A.recordTrustInvestigation(s,{approach:"trace"});
  A.TRUST_EVIDENCE.forEach(item=>A.observeTrustEvidence(s,item.id));
  A.evaluateTrustHypothesis(s,"stale_mirror");A.applyTrustResponse(s);
  A.verifyTrustResponse(s,"technical");A.verifyTrustResponse(s,"requester");
  A.completeTrustReport(s,{reported:true,sharedOwnership:true});
  Campaign.save(s,b.db);
  for (const phase of M.PHASES){
    phase.dayTickets.forEach(id=>M.onTicketResolved(id));
    M.onNightRecovery(phase.nightRecovery);
  }
  assert.equal(M.getCurrentPhase(),5);
  assert.ok(r.TechOpsChapterVII.start());
  ["Continue","Hold the physical","Parry the signal","Verify together"].forEach(b.click);
  assert.equal(b.ix.canStart(),false);
  // Present a campaign-origin Good Dogs completion, without playing the platformer.
  const dogs=JSON.stringify(r.S.meta._v736);
  assert.ok(r.TechOpsLateGameCampaign.syncGoodBoysFacts());
  assert.ok(r.TechOpsChapterVIII.start());b.click("Continue");
  const before=b.load();
  assert.ok(b.ix.start());b.click("Continue");
  route().forEach(b.click);
  const after=b.load();
  for(const k of ["tickets","assignments","evidence","verificationHistory","humanOutcomes","p1"])
    assert.deepEqual(after[k],before[k],k);
  assert.equal(JSON.stringify(r.S.meta._v736),dogs);
  assert.equal(JSON.stringify(after.encounters.serviceGate),firstNightReceipt,
    "Watchdog must preserve the actual first-night rescue and report");
  assert.deepEqual(after.story.completedActs,Story.ACTS.slice(0,-2).map(a=>a.id));
  assert.equal(r.TechOpsChapterX.canStart(),true);
});
console.log("Watchdog campaign checks: "+passes+" groups passed");
