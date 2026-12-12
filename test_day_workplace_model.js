'use strict';
const assert=require('node:assert/strict');
const model=require('./runtime_day_workplace_model.js');
let tests=0;
function test(name,run){try{run();tests++;console.log('PASS '+name);}catch(error){console.error('FAIL '+name);throw error;}}
function clone(value){return JSON.parse(JSON.stringify(value));}
function session(options={}){
  const record=model.create(options.day||1),context=Object.assign({day:1,clock:540,budget:1000,fieldCases:{},urgentLocalPriority:Infinity},options);
  const outcomes={xp:0,rep:0};
  function act(action,payload={}){const result=model.apply(record,action,Object.assign({expectedRevision:record.revision},payload),context);context.clock+=result.minutes;context.budget-=result.cost;outcomes.xp+=result.xp;outcomes.rep+=result.rep;return result;}
  return {record,context,outcomes,act};
}
function rejects(s,action,payload,pattern){const before=JSON.stringify(s.record);assert.throws(()=>s.act(action,payload),pattern);assert.equal(JSON.stringify(s.record),before,'Rejected transition must preserve the complete record');}
function beginRemote(s,id){s.act('remote_consent',{requestId:id});for(const evidence of model.REMOTE_DEFINITIONS[id].evidence)s.act('remote_observe',{requestId:id,evidenceId:evidence.id});s.act('remote_hypothesis',{requestId:id,hypothesisId:model.REMOTE_DEFINITIONS[id].correctHypothesis});}
function completeRemote(s,id){beginRemote(s,id);for(const action of ['remote_authorize','remote_repair','remote_technical','remote_requester'])s.act(action,{requestId:id});}
function fields(s){for(const id of model.FIELD_IDS)s.context.fieldCases[id]={phase:'complete'};}
function readyRoom(s,id){s.context.atRoom=id;for(const check of model.ROOMS[id].checks)s.act('room_check',{roomId:id,checkId:check.id});}

test('definitions are immutable and initial on-site stock has unique tags and serials',()=>{
  const s=session();assert.equal(model.validate(s.record),s.record);assert.equal(s.record.assets.length,12);
  assert.equal(new Set(s.record.assets.map(a=>a.id)).size,12);assert.equal(new Set(s.record.assets.map(a=>a.serial)).size,12);
  assert(Object.isFrozen(model.CATALOG.apple_laptop));assert(Object.isFrozen(model.ROOMS.harbor_meet.checks));assert(Object.isFrozen(model.REMOTE_DEFINITIONS.remote_vpn_profile.evidence));
  const summary=model.summary(s.record,s.context);assert.equal(summary.stock.apple_laptop,1);assert.equal(summary.stock.keyboard,1);assert.equal(summary.stock.google_meet_kit,0);assert.equal(summary.remoteOpen,3);
  const available=model.available(s.record,'apple_laptop');available[0].status='retired';assert.equal(model.available(s.record,'apple_laptop').length,1);
});
test('Clear Head early starts accept field completion and finite fractional play values',()=>{
  // v733_hooks.js starts a recovered shift at 08:30, before the default 09:00.
  const s=session({clock:510,budget:80.25});fields(s);
  assert.equal(s.record.remote.remote_vpn_profile.openedClock,510);
  s.act('field_complete',{caseId:'laptop_dock_link'});assert.equal(s.outcomes.xp,15);assert.equal(s.context.clock,510);
  s.context.clock=533.5;s.act('field_complete',{caseId:'printer_queue_blocked'});assert.equal(s.outcomes.xp,30);
  s.act('order',{catalogId:'keyboard'});assert.equal(s.context.clock,536.5);assert.equal(s.context.budget,55.25);
  const saved=clone(s.record);saved.remote.remote_vpn_profile.openedClock=540;model.validate(saved);
  model.apply(saved,'reconcile',{expectedRevision:saved.revision,assetId:'OPS-MAC-003',serial:'TH-SIM-0003'},s.context);
  assert.equal(saved.remote.remote_vpn_profile.openedClock,540,'Existing request ages survive the earlier shift window');
});
test('shift guard rejects invalid clocks, days and budgets without any record mutation',()=>{
  const s=session();fields(s);const payload={caseId:'laptop_dock_link'};
  for(const clock of [NaN,Infinity,-Infinity,-1,509.99,960.01,Number.MAX_VALUE]){
    s.context.clock=clock;rejects(s,'field_complete',payload,/valid active shift/);
  }
  s.context.clock=510;
  for(const budget of [NaN,Infinity,-Infinity,-0.01]){
    s.context.budget=budget;rejects(s,'field_complete',payload,/valid active shift/);
  }
  s.context.budget=80.25;
  for(const day of [NaN,Infinity,0,1.5]){
    s.context.day=day;rejects(s,'field_complete',payload,/valid active shift/);
  }
});
test('checkout, return and inspection enforce stock and assignment transitions',()=>{
  const s=session(),id='OPS-KBD-001';
  rejects(s,'checkout',{assetId:id,assignee:''},/Name the assigned/);
  s.act('checkout',{assetId:id,assignee:'Priya',location:'Engineering desk 4'});assert.equal(model.summary(s.record,s.context).stock.keyboard,0);
  rejects(s,'checkout',{assetId:id,assignee:'Luis'},/not available/);
  s.act('return',{assetId:id});assert.equal(model.summary(s.record,s.context).stock.keyboard,0);
  rejects(s,'return',{assetId:id},/Only an assigned/);rejects(s,'checkout',{assetId:id,assignee:'Luis'},/not available/);
  s.act('inspect',{assetId:id});assert.equal(model.summary(s.record,s.context).stock.keyboard,1);assert.equal(s.record.assets.find(a=>a.id===id).assignee,'');
  rejects(s,'inspect',{assetId:id},/Only a returned/);
});
test('serial reconciliation detects mismatches and repeated scans do not consume time',()=>{
  const s=session(),id='OPS-MAC-003',asset=s.record.assets.find(a=>a.id===id);
  rejects(s,'reconcile',{assetId:id,serial:'UNKNOWN-SERIAL'},/serial does not match/);
  s.act('reconcile',{assetId:id,serial:asset.serial});const clock=s.context.clock,revision=s.record.revision;
  assert.equal(s.act('reconcile',{assetId:id,serial:asset.serial}).changed,false);assert.equal(s.context.clock,clock);assert.equal(s.record.revision,revision);
});
test('replacement retires the failed serial and transfers its owner to one compatible spare',()=>{
  const s=session();rejects(s,'replace',{assetId:'OPS-MAC-001',spareId:'OPS-DSP-002'},/matching available/);
  s.act('replace',{assetId:'OPS-MAC-001',spareId:'OPS-MAC-002'});
  const failed=s.record.assets.find(a=>a.id==='OPS-MAC-001'),spare=s.record.assets.find(a=>a.id==='OPS-MAC-002');
  assert.equal(failed.status,'retired');assert.equal(failed.serial,'TH-SIM-0001');assert.equal(spare.status,'assigned');assert.equal(spare.assignee,'Design engineer');assert.equal(spare.location,'Engineering');assert.equal(model.available(s.record,'apple_laptop').length,0);
  rejects(s,'replace',{assetId:'OPS-MAC-001',spareId:'OPS-MAC-002'},/failed asset/);rejects(s,'retire',{assetId:'OPS-MAC-002'},/mark a failed/);
});
test('purchase debits once, cannot arrive early, and must be inspected before checkout',()=>{
  const s=session({budget:80});rejects(s,'order',{catalogId:'apple_laptop'},/budget/);
  const stale={expectedRevision:s.record.revision,catalogId:'keyboard'};s.act('order',stale);assert.equal(s.context.budget,55);assert.equal(s.record.stats.spent,25);
  rejects(s,'order',stale,/stale/);rejects(s,'receive',{orderId:'PO-0001'},/not reached/);
  s.context.day=2;s.context.clock=540;s.act('receive',{orderId:'PO-0001'});assert.equal(s.record.orders[0].status,'received');
  rejects(s,'receive',{orderId:'PO-0001'},/not awaiting/);rejects(s,'checkout',{assetId:'OPS-NEW-0001',assignee:'Luis'},/not available/);
  s.act('inspect',{assetId:'OPS-NEW-0001'});s.act('checkout',{assetId:'OPS-NEW-0001',assignee:'Luis'});assert.equal(s.record.assets.length,13);assert.equal(s.record.day,2);
});
test('procurement allocation is finite across deliveries and shift changes',()=>{
  const s=session();for(let i=0;i<model.CATALOG.mouse.limit;i++)s.act('order',{catalogId:'mouse'});
  rejects(s,'order',{catalogId:'mouse'},/allocation/);s.context.day=3;s.context.clock=540;
  for(const order of s.record.orders)s.act('receive',{orderId:order.id});
  rejects(s,'order',{catalogId:'mouse'},/allocation/);assert.equal(new Set(s.record.assets.map(a=>a.serial)).size,s.record.assets.length);
});
test('room readiness requires presence, resolved faults, and a cross-office verification last',()=>{
  const s=session();rejects(s,'room_check',{roomId:'harbor_meet',checkId:'power'},/Visit this meeting room/);
  s.context.atRoom='harbor_meet';rejects(s,'room_check',{roomId:'harbor_meet',checkId:'microphone'},/Resolve and verify/);
  rejects(s,'room_check',{roomId:'harbor_meet',checkId:'cross_office'},/Resolve and verify/);fields(s);
  rejects(s,'room_check',{roomId:'harbor_meet',checkId:'cross_office'},/local room checks/);
  readyRoom(s,'harbor_meet');assert.equal(s.record.rooms.harbor_meet.verified,true);assert.equal(s.outcomes.xp,10);assert.equal(s.outcomes.rep,1);
  const revision=s.record.revision,clock=s.context.clock;assert.equal(s.act('room_check',{roomId:'harbor_meet',checkId:'cross_office'}).changed,false);assert.equal(s.record.revision,revision);assert.equal(s.context.clock,clock);
});
test('room kit removal invalidates readiness without allowing another same-day reward',()=>{
  const s=session();fields(s);readyRoom(s,'harbor_meet');s.act('return',{assetId:'OPS-MEET-001'});
  assert.equal(s.record.rooms.harbor_meet.verified,false);rejects(s,'room_check',{roomId:'harbor_meet',checkId:'power'},/out of service/);
  s.act('inspect',{assetId:'OPS-MEET-001'});s.act('checkout',{assetId:'OPS-MEET-001',assignee:'Harbor room',location:'Harbor room'});readyRoom(s,'harbor_meet');
  assert.equal(s.outcomes.xp,10);assert.equal(s.record.stats.roomsReady,1);
});
test('room kit replacement updates the physical reference and permits a fresh test',()=>{
  const s=session();fields(s);s.act('order',{catalogId:'google_meet_kit'});s.context.day=2;s.context.clock=540;s.act('receive',{orderId:'PO-0001'});s.act('inspect',{assetId:'OPS-NEW-0001'});
  s.act('mark_repair',{assetId:'OPS-MEET-001'});s.act('replace',{assetId:'OPS-MEET-001',spareId:'OPS-NEW-0001'});
  assert.equal(s.record.roomAssets.harbor_meet,'OPS-NEW-0001');readyRoom(s,'harbor_meet');assert(s.record.rooms.harbor_meet.verified);
});
test('retired room hardware can be replaced later by commissioning a delivered kit',()=>{
  const s=session();fields(s);s.act('mark_repair',{assetId:'OPS-MEET-001'});s.act('retire',{assetId:'OPS-MEET-001'});
  s.act('order',{catalogId:'google_meet_kit'});s.context.day=2;s.context.clock=540;s.act('receive',{orderId:'PO-0001'});s.act('inspect',{assetId:'OPS-NEW-0001'});
  s.act('checkout',{assetId:'OPS-NEW-0001',assignee:'Harbor room'});
  rejects(s,'commission_room',{roomId:'harbor_meet',assetId:'OPS-NEW-0001'},/Visit this meeting room/);
  s.context.atRoom='harbor_meet';rejects(s,'room_check',{roomId:'harbor_meet',checkId:'power'},/out of service/);
  s.act('commission_room',{roomId:'harbor_meet',assetId:'OPS-NEW-0001'});assert.equal(s.record.roomAssets.harbor_meet,'OPS-NEW-0001');assert.equal(s.record.rooms.harbor_meet.verified,false);assert.equal(s.outcomes.xp,0);
  readyRoom(s,'harbor_meet');assert(s.record.rooms.harbor_meet.verified);assert.equal(s.outcomes.xp,10);assert.equal(s.record.assets.find(a=>a.id==='OPS-MEET-001').status,'retired');
  const clock=s.context.clock,revision=s.record.revision;assert.equal(s.act('commission_room',{roomId:'harbor_meet',assetId:'OPS-NEW-0001'}).changed,false);assert.equal(s.context.clock,clock);assert.equal(s.record.revision,revision);assert(s.record.rooms.harbor_meet.verified);
});
test('commissioning requires the room assignment and cannot replace another active kit',()=>{
  const s=session();fields(s);s.act('order',{catalogId:'teams_room_kit'});s.context.day=2;s.context.clock=540;s.act('receive',{orderId:'PO-0001'});
  s.context.atRoom='orchard_teams';rejects(s,'commission_room',{roomId:'orchard_teams',assetId:'OPS-NEW-0001'},/matching inspected kit/);
  s.act('inspect',{assetId:'OPS-NEW-0001'});s.act('checkout',{assetId:'OPS-NEW-0001',assignee:'Overflow room'});rejects(s,'commission_room',{roomId:'orchard_teams',assetId:'OPS-NEW-0001'},/matching inspected kit/);
  s.act('return',{assetId:'OPS-NEW-0001'});s.act('inspect',{assetId:'OPS-NEW-0001'});s.act('checkout',{assetId:'OPS-NEW-0001',assignee:'Orchard room'});
  rejects(s,'commission_room',{roomId:'orchard_teams',assetId:'OPS-NEW-0001'},/current room kit out of service/);
  readyRoom(s,'orchard_teams');assert.equal(s.outcomes.xp,10);s.act('return',{assetId:'OPS-TEAMS-001'});s.act('commission_room',{roomId:'orchard_teams',assetId:'OPS-NEW-0001'});assert.equal(s.record.rooms.orchard_teams.checks.length,0);
  readyRoom(s,'orchard_teams');assert.equal(s.outcomes.xp,10);assert.equal(s.record.stats.roomsReady,1);
  s.act('return',{assetId:'OPS-NEW-0001'});s.act('inspect',{assetId:'OPS-NEW-0001'});s.act('checkout',{assetId:'OPS-NEW-0001',assignee:'Orchard room'});assert.equal(s.record.rooms.orchard_teams.checks.length,0);readyRoom(s,'orchard_teams');assert.equal(s.outcomes.xp,10);
});
test('exhausted room allocation retains a paid repair path for the final kit',()=>{
  const s=session();fields(s);s.act('order',{catalogId:'google_meet_kit'});s.context.day=2;s.context.clock=540;s.act('receive',{orderId:'PO-0001'});s.act('inspect',{assetId:'OPS-NEW-0001'});
  s.act('mark_repair',{assetId:'OPS-MEET-001'});s.act('replace',{assetId:'OPS-MEET-001',spareId:'OPS-NEW-0001'});readyRoom(s,'harbor_meet');assert.equal(s.outcomes.xp,10);
  s.act('mark_repair',{assetId:'OPS-NEW-0001'});rejects(s,'order',{catalogId:'google_meet_kit'},/allocation/);rejects(s,'retire',{assetId:'OPS-NEW-0001'},/last recoverable room kit/);
  const priorBudget=s.context.budget,priorClock=s.context.clock,priorAssets=s.record.assets.length;
  const repaired=s.act('repair_asset',{assetId:'OPS-NEW-0001'});assert.equal(repaired.cost,model.REPAIR.cost);assert.equal(repaired.minutes,model.REPAIR.minutes);assert.equal(repaired.xp,0);assert.equal(s.context.budget,priorBudget-40);assert.equal(s.context.clock,priorClock+20);
  const kit=s.record.assets.find(a=>a.id==='OPS-NEW-0001');assert.equal(kit.status,'inspection');assert.equal(kit.assignee,'Harbor room');assert.equal(s.record.assets.length,priorAssets);assert.equal(s.record.rooms.harbor_meet.verified,false);
  rejects(s,'repair_asset',{assetId:'OPS-NEW-0001'},/Only equipment marked/);rejects(s,'room_check',{roomId:'harbor_meet',checkId:'power'},/out of service/);
  s.act('inspect',{assetId:kit.id});s.act('checkout',{assetId:kit.id,assignee:'Harbor room'});readyRoom(s,'harbor_meet');assert.equal(s.outcomes.xp,10);assert.equal(s.record.roomAssets.harbor_meet,kit.id);
});
test('bench repair rejects insufficient budget and shift time without charging or changing status',()=>{
  const s=session({budget:39});rejects(s,'repair_asset',{assetId:'OPS-MAC-001'},/budget/);s.context.budget=40;s.context.clock=941;rejects(s,'repair_asset',{assetId:'OPS-MAC-001'},/not enough shift time/);
  s.context.clock=940;s.act('repair_asset',{assetId:'OPS-MAC-001'});assert.equal(s.context.budget,0);assert.equal(s.context.clock,960);assert.equal(s.outcomes.xp,0);assert.equal(s.record.assets.find(a=>a.id==='OPS-MAC-001').status,'inspection');
});
test('new shift resets room checks while preserving inventory, open support, and prior awards',()=>{
  const s=session();fields(s);readyRoom(s,'orchard_teams');s.act('checkout',{assetId:'OPS-MSE-001',assignee:'Rosa'});
  s.act('remote_consent',{requestId:'remote_vpn_profile'});s.context.day=2;s.context.clock=540;
  assert.equal(model.summary(s.record,s.context).rooms.find(r=>r.id==='orchard_teams').ready,false);
  s.act('reconcile',{assetId:'OPS-MSE-001',serial:s.record.assets.find(a=>a.id==='OPS-MSE-001').serial});
  assert.equal(s.record.rooms.orchard_teams.checks.length,0);assert.equal(s.record.remote.remote_vpn_profile.phase,'inspect');assert.equal(s.record.assets.find(a=>a.id==='OPS-MSE-001').assignee,'Rosa');
  readyRoom(s,'orchard_teams');assert.equal(s.outcomes.xp,20);assert.equal(s.record.stats.roomsReady,2);
});
test('remote priority uses impact and waiting time, allowing equal priority across locations',()=>{
  const s=session({urgentLocalPriority:2});
  assert.equal(model.admission(s.record,'remote_vpn_profile',s.context).allowed,true);
  assert.equal(model.admission(s.record,'remote_software_session',s.context).allowed,false);rejects(s,'remote_consent',{requestId:'remote_software_session'},/higher-priority/);
  s.context.clock=720;assert.equal(model.priority(s.record.remote.remote_software_session,s.context),2);assert.equal(model.admission(s.record,'remote_software_session',s.context).allowed,true);
  s.context.urgentLocalPriority=1;rejects(s,'remote_consent',{requestId:'remote_software_session'},/higher-priority/);
  s.context.day=2;s.context.clock=540;assert.equal(model.priority(s.record.remote.remote_software_session,s.context),1);
});
test('both remote software workflows require consent, evidence, approval, and requester success',()=>{
  for(const id of ['remote_vpn_profile','remote_software_session']){
    const s=session(),def=model.REMOTE_DEFINITIONS[id];
    rejects(s,'remote_observe',{requestId:id,evidenceId:def.evidence[0].id},/consent/);rejects(s,'remote_repair',{requestId:id},/Approve/);
    s.act('remote_consent',{requestId:id});rejects(s,'remote_hypothesis',{requestId:id,hypothesisId:def.correctHypothesis},/independent remote/);
    for(const e of def.evidence)s.act('remote_observe',{requestId:id,evidenceId:e.id});
    const wrong=def.hypotheses.find(h=>h.id!==def.correctHypothesis);const feedback=s.act('remote_hypothesis',{requestId:id,hypothesisId:wrong.id});assert.equal(feedback.message,wrong.reason);assert.equal(s.record.remote[id].phase,'inspect');
    const revision=s.record.revision;assert.equal(s.act('remote_hypothesis',{requestId:id,hypothesisId:wrong.id}).changed,false);assert.equal(s.record.revision,revision);
    s.act('remote_hypothesis',{requestId:id,hypothesisId:def.correctHypothesis});rejects(s,'remote_repair',{requestId:id},/Approve/);
    s.act('remote_authorize',{requestId:id});s.act('remote_repair',{requestId:id});rejects(s,'remote_requester',{requestId:id},/Technical verification/);
    s.act('remote_technical',{requestId:id});assert.equal(model.summary(s.record,s.context).remoteResolved,0);s.act('remote_requester',{requestId:id});assert.equal(model.summary(s.record,s.context).remoteResolved,1);assert.equal(s.outcomes.xp,20);
    rejects(s,'remote_requester',{requestId:id},/Resume or review/);assert.equal(s.outcomes.xp,20);
  }
});
test('physical remote faults can only hand off and never claim remote restoration',()=>{
  const s=session(),id='remote_display_damage';beginRemote(s,id);rejects(s,'remote_authorize',{requestId:id},/physical fault/);rejects(s,'remote_repair',{requestId:id},/physical fault/);
  rejects(s,'remote_handoff',{requestId:id,reason:'Damaged socket',owner:''},/receiving owner/);
  s.act('remote_handoff',{requestId:id,reason:'Damaged socket; use built-in display until local replacement is verified.',owner:'Berlin hardware support'});
  const summary=model.summary(s.record,s.context);assert.equal(summary.remoteHandedOff,1);assert.equal(summary.remoteResolved,0);assert.equal(s.record.remote[id].requesterVerified,false);assert.equal(s.outcomes.xp,0);
  rejects(s,'remote_resume',{requestId:id},/Only a deferred/);rejects(s,'remote_requester',{requestId:id},/Resume or review/);
});
test('deferred and escalated sessions retain evidence, require named ownership, and resume once',()=>{
  const s=session(),id='remote_vpn_profile';s.act('remote_consent',{requestId:id});s.act('remote_observe',{requestId:id,evidenceId:'public_access'});
  s.context.urgentLocalPriority=1;rejects(s,'remote_observe',{requestId:id,evidenceId:'profile_version'},/higher-priority/);
  s.act('remote_defer',{requestId:id,reason:'Restore the P1 office service first.',owner:'Mike / next support window'});assert.equal(s.record.remote[id].status,'deferred');
  rejects(s,'remote_resume',{requestId:id},/higher-priority/);s.context.urgentLocalPriority=Infinity;s.act('remote_resume',{requestId:id});assert.deepEqual(s.record.remote[id].evidence,['public_access']);
  s.act('remote_escalate',{requestId:id,reason:'Network owner review requested.',owner:'Network support'});assert.equal(s.record.remote[id].status,'escalated');s.act('remote_resume',{requestId:id});assert.equal(s.record.remote[id].phase,'inspect');
});
test('late-shift admission reserves verification time and rejects overrun atomically',()=>{
  const s=session({clock:939});rejects(s,'remote_consent',{requestId:'remote_vpn_profile'},/not enough shift time/);
  s.context.clock=938;s.act('remote_consent',{requestId:'remote_vpn_profile'});assert.equal(s.context.clock,940);
  s.context.clock=959;rejects(s,'order',{catalogId:'keyboard'},/not enough shift time/);assert.equal(s.context.budget,1000);
  s.context.clock=960;rejects(s,'remote_handoff',{requestId:'remote_vpn_profile',owner:'Network support',reason:'Continue next shift.'},/not enough shift time/);
});
test('field reward reads authoritative case completion and pays once across reloads',()=>{
  const s=session();rejects(s,'field_complete',{caseId:'meet_room_audio'},/Requester verification/);rejects(s,'field_complete',{caseId:'shipping_cannot_print'},/Unknown workplace/);
  s.context.fieldCases.meet_room_audio={phase:'complete'};s.act('field_complete',{caseId:'meet_room_audio'});assert.equal(s.outcomes.xp,15);assert.equal(s.outcomes.rep,1);
  const saved=clone(s.record);model.validate(saved);const result=model.apply(saved,'field_complete',{caseId:'meet_room_audio',expectedRevision:saved.revision},s.context);assert.equal(result.changed,false);assert.equal(result.xp,0);
});
test('roundtrip resumes exact support, inventory and readiness without touching source snapshots',()=>{
  const s=session();fields(s);s.act('checkout',{assetId:'OPS-KBD-001',assignee:'Priya'});beginRemote(s,'remote_vpn_profile');s.context.atRoom='harbor_meet';s.act('room_check',{roomId:'harbor_meet',checkId:'power'});
  const saved=JSON.stringify(s.record),restored=JSON.parse(saved);model.validate(restored);assert.deepEqual(model.summary(restored,s.context),model.summary(s.record,s.context));
  model.apply(restored,'remote_authorize',{requestId:'remote_vpn_profile',expectedRevision:restored.revision},s.context);assert.equal(JSON.stringify(s.record),saved);assert.equal(restored.remote.remote_vpn_profile.phase,'repair');
});
test('malformed state, unknown commands and stale revisions fail without partial mutation',()=>{
  const s=session();rejects(s,'order',{catalogId:'__proto__'},/Unknown procurement/);rejects(s,'remote_consent',{requestId:'__proto__'},/Unknown remote/);rejects(s,'invented',{},/Unknown workplace/);rejects(s,'checkout',{assetId:'OPS-MSE-001',assignee:'Dana',expectedRevision:99},/stale/);
  const duplicate=clone(s.record);duplicate.assets[1].serial=duplicate.assets[0].serial;assert.throws(()=>model.validate(duplicate),/Duplicate asset/);
  const falseComplete=clone(s.record);falseComplete.remote.remote_vpn_profile.requesterVerified=true;assert.throws(()=>model.validate(falseComplete),/flags disagree/);
  const badRoom=clone(s.record);badRoom.rooms.harbor_meet.checks=['cross_office'];assert.throws(()=>model.validate(badRoom),/Cross-office/);
  const badReward=clone(s.record);badReward.fieldAwards.shipping_cannot_print=1;assert.throws(()=>model.validate(badReward),/field reward/);
  const fakeOutcome=clone(s.record);fakeOutcome.stats.remoteResolved=1;assert.throws(()=>model.validate(fakeOutcome),/counters disagree/);
});

console.log('Day workplace model: PASS ('+tests+' scenarios; transactional inventory, room readiness, remote support and persistence)');
