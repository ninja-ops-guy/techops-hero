"use strict";
const assert=require("assert"),fs=require("fs"),vm=require("vm");
const source=fs.readFileSync("runtime_state_machines.js","utf8");
function boot(extra={}){
  const writes=[],events=[];
  const context=Object.assign({console,Date,JSON,Object,Array,Number,String,Math,
    S:null,NM:null,
    localStorage:{getItem(){return null;},setItem(...args){writes.push(args);},removeItem(...args){writes.push(args);}},
    dispatchEvent(event){events.push(event);},CustomEvent:function(type,options){this.type=type;this.detail=options.detail;}
  },extra);
  context.globalThis=context;vm.createContext(context);vm.runInContext(source,context,{filename:"runtime_state_machines.js"});
  return{context,api:context.TechOpsStateMachines,instrumentation:context.TechOpsStateMachineInstrumentation,writes,events};
}
{
  const {api}=boot(),inventory=api.inventory();
  assert.equal(inventory.length,34,"the complete audited machine inventory must be registered");
  assert.equal(new Set(inventory.map(machine=>machine.id)).size,inventory.length,"machine ids must be unique");
  for(const machine of inventory){
    assert.ok(machine.file&&machine.kind&&machine.initial,`${machine.id} metadata`);
    assert.ok(machine.states.includes(machine.initial),`${machine.id} initial state must be registered`);
    for(const [from,events] of Object.entries(machine.transitions)){
      assert.ok(machine.states.includes(from),`${machine.id} has an unknown source state ${from}`);
      for(const [event,target] of Object.entries(events))assert.ok(machine.states.includes(target),`${machine.id} ${from} ${event} targets unknown state ${target}`);
    }
  }
  inventory[0].states.push("mutation-proof");
  assert.equal(api.inventory()[0].states.includes("mutation-proof"),false,"inventory must be a defensive copy");
}
{
  const {api,instrumentation:control,events}=boot();
  const path=[
    ["idle","intent.capture","intent"],["intent","launch.begin","launch"],["launch","startRun.request","start-run"],
    ["start-run","dispatch.awaiting-confirmation","dispatch"],["dispatch","dispatch.confirmed","start-run"],
    ["start-run","enterNight.request","enter-requested"],["enter-requested","v722.begin","cinematic"],
    ["cinematic","v722.end","mounting"],["mounting","router.ready","ready"],["ready","launch.failed","failed"],
    ["failed","intent.capture","intent"]
  ];
  let current="idle";
  for(const [from,event,target] of path){assert.equal(current,from);const result=control.transition("night-launch",current,event);assert.equal(result.accepted,true,`${from} ${event}`);assert.equal(result.to,target);assert.equal(result.contractTarget,target);assert.equal(result.effectiveTarget,target);current=result.to;}
  assert.equal(events.length,path.length,"every accepted transition must be observable");
  const rejected=control.next("night-launch","ready","dispatch.confirmed","launch",{test:true});
  assert.equal(rejected,"launch","compatibility fallback must preserve the legacy target");
  const last=api.history().at(-1);
  assert.equal(last.accepted,false);assert.equal(last.contractTarget,null);assert.equal(last.to,"launch");assert.equal(last.effectiveTarget,"launch");assert.equal(last.compatibilityFallback,true);assert.equal(last.reason,"unexpected-transition");
  assert.equal(events.at(-1).detail.to,"launch","listeners must receive the final effective target");
  assert.equal(events.at(-1).detail.contractTarget,null,"listeners must distinguish a missing contract target");
  assert.equal(control.transition("missing","idle","START").accepted,false,"unknown machines fail closed in strict transition reads");
}
{
  const {api,instrumentation:control}=boot();
  let current="loading";
  for(const [event,target] of [["runtime.ready","ready"],["launch.requested","launching"],["launch.cancelled","ready"],["launch.failed","failed"],["retry","loading"]]){current=control.next("title-readiness",current,event,current);assert.equal(current,target);}
  const initial=api.evidence();
  assert.equal(initial.persistent,false);assert.equal(initial.resetCount,0);assert.equal(initial.lastResetAt,null);assert.ok(initial.initializedAt>0);
  for(let index=0;index<180;index++)control.transition("mode-shell","day","ENTER_NIGHT");
  assert.equal(api.history().length,160,"transition history must remain bounded");
  const evidence=api.evidence();
  assert.equal(evidence.capacity,160);assert.equal(evidence.retained,160);assert.equal(evidence.dropped,25);assert.equal(evidence.truncated,true);assert.equal(evidence.complete,false);
  assert.equal(evidence.oldestSequence,26);assert.equal(evidence.newestSequence,185);assert.equal(evidence.nextSequence,186);
  assert.equal(api.transition,undefined);assert.equal(api.next,undefined);assert.equal(api.clearHistory,undefined,"agent inspection must expose no instrumentation or reset authority");
  assert.ok(Object.isFrozen(api));assert.ok(Object.isFrozen(control));
}
{
  const campaign=JSON.stringify({campaign:{phase:"day_shift"},investigations:{shipping_cannot_print:{phase:"gather"}}});
  const {api,writes}=boot({
    S:{map:[[0]],meta:{goodDogs:{good_dogs_protocol_complete:false}},nightMode:null},NM:null,
    localStorage:{getItem(key){assert.equal(key,"techops_hero_campaign_v1");return campaign;},setItem(){throw new Error("inspector wrote storage");},removeItem(){throw new Error("inspector cleared storage");}},
    document:{getElementById(){return null;}},
    TechOpsModeShell:{health(){return{mode:"day"};}},
    TechOpsProductionTitleExperience:{state(){return{phase:"ready"};}},
    __productionNightLaunchPhase:"dispatch"
  });
  const snapshot=api.inspect();
  assert.equal(snapshot.machineCount,34);assert.equal(snapshot.machines["title-readiness"].state,"ready");
  assert.equal(snapshot.machines["night-launch"].state,"dispatch");assert.equal(snapshot.machines["run-lifecycle"].state,"day");
  assert.equal(snapshot.machines["campaign-opening"].state,"day_shift");assert.equal(snapshot.machines["campaign-investigation"].state,"gather");
  assert.equal(snapshot.machines["day-case"].state,"context-required","record-owned machines must not be invented from globals");
  assert.doesNotThrow(()=>JSON.stringify(snapshot),"agent snapshots must be serializable");
  assert.deepEqual(writes,[],"inspection must not write storage");
}
{
  const Gate=require("./campaign_service_gate.js");
  const {SERVICE_GATE_ACTIONS}=require("./test_helpers/service_gate_fixture.js");
  const campaign={campaign:{day:1,phase:"night_walker"},flags:{sector04_completed:true,tuesday_morning_reached:false},
    night:{accessGuard:{dependencyIsolated:true},sector04:{terminalViewed:true}}};
  let stored=JSON.stringify(campaign);
  const {api,instrumentation:control}=boot({
    TechOpsServiceGate:{ensure(){throw new Error("observer allocated encounter");}},
    localStorage:{getItem(){return stored;},setItem(){throw new Error("observer saved");},removeItem(){throw new Error("observer cleared");}}
  });
  const machine=api.inventory().find(row=>row.id==="service-gate");
  assert.deepEqual(Array.from(machine.states),Array.from(Gate.PHASES),"observer phases match the actual owning model");
  assert.equal(machine.file,"campaign_service_gate.js");
  assert.equal(api.read("service-gate").state,"dormant");
  assert.equal(campaign.encounters,undefined,"read must not stage the encounter");
  let prior="dormant";
  for(const [action,input] of [["begin",{}],...SERVICE_GATE_ACTIONS]){
    const before=JSON.stringify(campaign);
    const edge=control.transition("service-gate",prior,action);
    assert.equal(edge.accepted,true,`${prior}: ${action} is registered`);
    assert.equal(JSON.stringify(campaign),before,"instrumentation cannot perform gameplay actions");
    const result=action==="begin"?Gate.begin(campaign):Gate.act(campaign,action,input);
    assert.equal(result.ok,true,result.reason);
    stored=JSON.stringify(campaign);
    const historyLength=api.history().length;
    const observed=api.read("service-gate");
    assert.equal(observed.state,result.phase);assert.equal(observed.registered,true);
    assert.equal(edge.to,result.phase,"declared action follows the real model");
    api.inspect();
    assert.equal(stored,JSON.stringify(campaign),"inspection preserves source facts and evidence");
    assert.equal(api.history().length,historyLength,"readback cannot fabricate transition evidence");
    assert.equal(control.transition("service-gate",result.phase,action).to,result.phase,"committed actions replay in place");
    prior=result.phase;
  }
  assert.equal(control.transition("service-gate","arrival","remote_release").accepted,false,"future intervention cannot be inferred from arrival");
  assert.equal(control.transition("service-gate","debrief","COMPLETE").accepted,false,"only the actual record_report action completes the encounter");
  assert.equal(campaign.encounters.serviceGate.evidence.length,3);
  assert.deepEqual(campaign.encounters.serviceGate.evidence.map(row=>row.provenance),["direct_observation","witness_account","observed_event_source_unresolved"]);
  for(const encounters of [undefined,{}, {serviceGate:null}]){
    stored=JSON.stringify({campaign:{day:2,phase:"day_shift"},flags:{tuesday_morning_reached:true},encounters});
    const before=stored;
    assert.equal(api.read("service-gate").state,"dormant","legacy Tuesday does not acquire a historical rescue");
    api.inspect();assert.equal(stored,before);
  }
  stored=JSON.stringify({encounters:{serviceGate:{id:"another_encounter",schemaVersion:1,phase:"complete"}}});
  assert.equal(api.read("service-gate").available,false,"another record cannot establish this encounter's completion");
  stored=null;assert.equal(api.read("service-gate").available,false,"no campaign is unavailable rather than an invented quest");
}
{
  let observed=null;
  const {api,instrumentation:control}=boot({
    dispatchEvent(event){observed=event.detail;throw new Error("listener failure");},
    CustomEvent:function(type,options){this.type=type;this.detail=options.detail;}
  });
  const result=control.next("night-launch","ready","dispatch.confirmed","launch");
  assert.equal(result,"launch","listener exceptions cannot change the compatibility result");
  assert.equal(observed.to,"launch");assert.equal(observed.contractTarget,null);
  assert.equal(api.history().at(-1).to,"launch");assert.equal(api.evidence().notificationErrors,1,"listener failures must be visible in evidence metadata");
}
{
  const unavailable=boot({__productionNightLaunchPhase:"ready",TechOpsNightRuntime:{health(){return{active:false};}}});
  const check=unavailable.api.invariants()[0];
  assert.equal(check.applicable,true);assert.equal(check.pass,false);assert.equal(check.enforced,false,"cross-machine checks report rather than enforce runtime invariants");
  assert.equal(unavailable.context.__productionNightLaunchPhase,"ready","an observational invariant cannot rewrite the reported phase");
  const available=boot({__productionNightLaunchPhase:"ready",TechOpsNightRuntime:{health(){return{active:true};}}});
  assert.equal(available.api.invariants()[0].pass,true);assert.equal(available.api.inspect().authority,"observational");
}
{
  const html=fs.readFileSync("index.html","utf8"),router=fs.readFileSync("production_mode_router.js","utf8"),title=fs.readFileSync("production_title_experience.js","utf8");
  const registry=html.indexOf('src="runtime_state_machines.js'),game=html.indexOf('src="game.js'),titleAt=html.indexOf('src="production_title_experience.js');
  assert.ok(registry>=0&&registry<game&&game<titleAt,"the registry must load before game and title consumers");
  assert.match(router,/TechOpsStateMachineInstrumentation/);assert.match(title,/TechOpsStateMachineInstrumentation/);
  assert.match(router,/machines\.next\("night-launch"/);assert.match(title,/machines\.next\("title-readiness"/);
  assert.doesNotMatch(source,/setInterval\s*\(|setTimeout\s*\(|requestAnimationFrame\s*\(/,"the registry must not own a clock");
  assert.doesNotMatch(source,/localStorage\.setItem|localStorage\.removeItem/,"the registry must not write saves");
}
console.log("Runtime state-machine registry, finalized evidence and read-only inspection: PASS");
