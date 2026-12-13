'use strict';
const assert = require('node:assert/strict');
const model = require('./runtime_day_workplace_model.js');
const cases = require('./runtime_day_cases.js');
const extra = require('./runtime_day_workplace_cases.js');
const campaign = require('./campaign_act1.js');
const investigations = require('./campaign_act1_investigations.js');
const incidents = require('./runtime_day_incidents.js');
cases.register(extra.CASES);
let passed = 0;
function test(name, run) { run(); passed++; console.log('PASS ' + name); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function freeze(value) { Object.values(value).forEach(v => { if (v && typeof v === 'object') freeze(v); }); return Object.freeze(value); }
function session() {
  const record = model.create(1), context = {day: 1, clock: 540, budget: 1000, fieldCases: {}, urgentLocalPriority: Infinity};
  const canonical = campaign.createInitialState();
  campaign.assignTicket(canonical, 'shipping_cannot_print', 'mike');
  campaign.assignTicket(canonical, 'plating_workstation_down', 'amit');
  campaign.assignTicket(canonical, 'impossible_access_event', 'mike');
  campaign.completeStandup(canonical); campaign.completeWorkstation(canonical, {feliciaVideoSkipped: true});
  const awards = {xp: 0, rep: 0};
  function act(action, payload = {}) {
    const result = model.apply(record, action, Object.assign({expectedRevision: record.revision}, payload), context);
    context.clock += result.minutes; context.budget -= result.cost; awards.xp += result.xp; awards.rep += result.rep;
    return result;
  }
  function read() { return incidents.summarize(model, record, context, canonical); }
  function room(id = 'harbor_meet') { return read().rooms.find(r => r.id === id); }
  function remote(id = 'remote_vpn_profile') { return read().remote.find(r => r.id === id); }
  return {record, context, canonical, awards, act, read, room, remote};
}
function field(s, id, requester = true) {
  const rec = cases.create(id), def = cases.definition(id);
  def.evidence.forEach(e => cases.observe(rec, e.id, e.surface));
  cases.hypothesize(rec, def.correctHypothesis); cases.authorize(rec); cases.remediate(rec); cases.verifyTechnical(rec);
  if (requester) cases.verifyRequester(rec);
  s.context.fieldCases[id] = rec; return rec;
}
function ready(s, room = 'harbor_meet') {
  s.context.atRoom = room;
  for (const check of model.ROOMS[room].checks) s.act('room_check', {roomId: room, checkId: check.id});
}
function diagnoseRemote(s, id = 'remote_vpn_profile') {
  s.act('remote_consent', {requestId: id});
  for (const clue of model.REMOTE_DEFINITIONS[id].evidence) s.act('remote_observe', {requestId: id, evidenceId: clue.id});
  s.act('remote_hypothesis', {requestId: id, hypothesisId: model.REMOTE_DEFINITIONS[id].correctHypothesis});
}
function shipping(s) {
  const id = 'shipping_cannot_print';
  investigations.definition(id).evidence.forEach(e => investigations.recordEvidence(s.canonical, id, e.id));
  investigations.chooseHypothesis(s.canonical, id, 'permissions'); return id;
}

test('service impact is read-only, creates no canonical records and returns detached observations', () => {
  const s = session(); field(s, 'meet_room_audio');
  const prior = JSON.stringify([s.record, s.context, s.canonical]);
  freeze(s.record); freeze(s.context); freeze(s.canonical);
  const report = s.read(); report.rooms[0].dependencies[0].detail = 'altered view'; report.remote[0].admission.allowed = false;
  assert.equal(JSON.stringify([s.record, s.context, s.canonical]), prior);
  assert.equal(s.canonical.investigations, undefined);
  assert.equal(report.cards.length, 9);
  assert.deepEqual(report.linked.map(card => card.id), ['drawing_release', 'west_inc307']);
});
test('a microphone repair alone cannot claim a usable Harbor meeting or clear the camera', () => {
  const s = session(); field(s, 'meet_room_audio');
  assert.equal(s.room().status, 'blocked');
  assert.equal(s.room().dependencies.find(d => d.id === 'meet_room_audio').state, 'verified');
  assert.equal(s.room().dependencies.find(d => d.id === 'meet_room_camera').state, 'open');
  assert.equal(s.record.rooms.harbor_meet.checks.length, 0);
  assert.equal(s.room('orchard_teams').status, 'blocked');
});
test('technical field success remains a requester dependency until the real task is confirmed', () => {
  const s = session(), rec = field(s, 'meet_room_audio', false); field(s, 'meet_room_camera');
  assert.equal(s.room().dependencies.find(d => d.id === 'meet_room_audio').state, 'requester_due');
  assert.equal(s.room().status, 'blocked'); cases.verifyRequester(rec);
  assert.equal(s.room().status, 'verification_due');
  s.context.atRoom = 'harbor_meet';
  for (const check of model.ROOMS.harbor_meet.checks.filter(c => c.id !== 'cross_office')) s.act('room_check', {roomId: 'harbor_meet', checkId: check.id});
  assert.equal(s.room().status, 'verification_due'); assert.equal(s.awards.xp, 0);
  s.act('room_check', {roomId: 'harbor_meet', checkId: 'cross_office'});
  assert.equal(s.room().status, 'verified'); assert.equal(s.awards.xp, 10);
});
test('kit removal invalidates meeting readiness while retaining field evidence and the one daily reward', () => {
  const s = session(); field(s, 'meet_room_audio'); field(s, 'meet_room_camera'); ready(s);
  const evidence = JSON.stringify(s.context.fieldCases); assert.equal(s.room().awardRecordedToday, true);
  s.act('return', {assetId: 'OPS-MEET-001'});
  assert.equal(s.room().status, 'blocked'); assert.equal(s.room().dependencies.find(d => d.id === 'kit').state, 'blocked');
  assert.equal(s.room().awardRecordedToday, true); assert.equal(JSON.stringify(s.context.fieldCases), evidence);
  s.act('inspect', {assetId: 'OPS-MEET-001'}); s.act('checkout', {assetId: 'OPS-MEET-001', assignee: 'Harbor room'}); ready(s);
  assert.equal(s.room().status, 'verified'); assert.equal(s.awards.xp, 10); assert.equal(s.record.stats.roomsReady, 1);
});
test('next-shift projection requires fresh readiness without resetting saved history or award markers', () => {
  const s = session(); field(s, 'teams_room_account'); ready(s, 'orchard_teams');
  const prior = JSON.stringify(s.record); s.context.day = 2; s.context.clock = 540;
  assert.equal(s.room('orchard_teams').status, 'verification_due'); assert.equal(s.room('orchard_teams').awardRecordedToday, false);
  assert.match(s.room('orchard_teams').dependencies.find(d => d.id === 'local_checks').detail, /^0 \/ 6/);
  assert.equal(JSON.stringify(s.record), prior);
});
test('replacement readiness follows the commissioned asset without rewriting old field evidence', () => {
  const s = session(); field(s, 'meet_room_audio'); field(s, 'meet_room_camera'); const evidence = JSON.stringify(s.context.fieldCases);
  s.act('order', {catalogId: 'google_meet_kit'}); s.context.day = 2; s.context.clock = 540;
  s.act('receive', {orderId: 'PO-0001'}); s.act('inspect', {assetId: 'OPS-NEW-0001'});
  s.act('mark_repair', {assetId: 'OPS-MEET-001'}); s.act('replace', {assetId: 'OPS-MEET-001', spareId: 'OPS-NEW-0001'});
  assert.equal(s.room().assetId, 'OPS-NEW-0001'); assert.equal(s.room().status, 'verification_due');
  assert.equal(JSON.stringify(s.context.fieldCases), evidence); ready(s); assert.equal(s.room().status, 'verified');
});
test('print symptom cards reveal only collected observations and keep the two incidents independent', () => {
  const s = session(); let text = JSON.stringify(s.read().printing);
  assert(!text.includes('removed at authorization')); assert(!text.includes('malformed batch'));
  const finance = cases.create('printer_queue_blocked'); s.context.fieldCases.printer_queue_blocked = finance;
  cases.observe(finance, 'queue_head', 'screen');
  let report = s.read(); assert.equal(report.printing[1].evidence.length, 1); assert.equal(report.printing[0].evidence.length, 0);
  assert(!report.printComparison.includes('Shipping stopped at authorization'));
  investigations.recordEvidence(s.canonical, 'shipping_cannot_print', 'queue_trace');
  assert(!s.read().printComparison.includes('Finance passed authorization'));
  cases.observe(finance, 'requester_access', 'screen'); report = s.read();
  assert.match(report.printComparison, /Shipping stopped at authorization; Finance passed authorization/);
  assert.equal(report.printing[0].status, 'investigating'); assert.equal(report.printing[1].status, 'investigating');
  field(s, 'printer_queue_blocked'); report = s.read();
  assert.equal(report.printing[1].status, 'verified'); assert.equal(report.printing[0].status, 'investigating');
  assert.equal(s.canonical.tickets.shipping_cannot_print, undefined);
});
test('Shipping witnessed, reported and limited-service outcomes remain distinct in the projection', () => {
  for (const [choice, expected] of [['witness', 'verified'], ['report', 'reported_recovery'], ['workaround', 'limited_service']]) {
    const s = session(), id = shipping(s);
    if (choice === 'workaround') { investigations.applyWorkaround(s.canonical, id); assert.equal(s.read().printing[0].status, 'limited_service_pending'); investigations.verifyWorkaroundOutcome(s.canonical, id); }
    else { investigations.applyFix(s.canonical, id); investigations.runTechnicalCheck(s.canonical, id); assert.equal(s.read().printing[0].status, 'requester_due');
      if (choice === 'witness') investigations.verifyHumanOutcome(s.canonical, id); else investigations.recordReportedOutcome(s.canonical, id); }
    assert.equal(s.read().printing[0].status, expected); assert.equal(s.read().printing[1].status, 'evidence_needed');
    assert.match(s.read().printing[0].evidence.find(e => e.id === 'queue_trace').text, /^Recorded job trace:/);
  }
});
test('remote priority uses the existing admission policy and does not disclose uncollected diagnostics', () => {
  const s = session(); s.context.urgentLocalPriority = 1;
  assert.deepEqual(s.remote().admission, model.admission(s.record, 'remote_vpn_profile', s.context));
  assert.equal(s.remote().status, 'blocked'); assert.equal(s.remote().evidence.length, 0);
  assert(!JSON.stringify(s.remote()).includes('retired gateway'));
  s.context.urgentLocalPriority = 2; assert.equal(s.remote().status, 'open');
  s.act('remote_consent', {requestId: 'remote_vpn_profile'}); s.act('remote_observe', {requestId: 'remote_vpn_profile', evidenceId: 'public_access'});
  assert.deepEqual(s.remote().evidence.map(e => e.id), ['public_access']);
  assert(!JSON.stringify(s.remote()).includes('retired gateway'));
});
test('late-shift admission reserves verification time and retained sessions show the resume cost', () => {
  const s = session(); s.context.clock = 938; assert.equal(s.remote().remainingMinutes, 22); assert.equal(s.remote().admission.allowed, true);
  s.context.clock = 939; assert.equal(s.remote().admission.allowed, false); assert.equal(s.remote().dependencies.find(d => d.id === 'time').state, 'blocked');
  s.context.clock = 540; s.act('remote_defer', {requestId: 'remote_vpn_profile', reason: 'Handle the urgent office incident first.', owner: 'Mike / next window'});
  const prior = JSON.stringify(s.record); s.context.clock = 938;
  assert.equal(s.remote().status, 'deferred'); assert.equal(s.remote().resumeMinutes, 1);
  assert.equal(s.remote().dependencies.find(d => d.id === 'time').state, 'blocked');
  assert.match(s.remote().detail, /not enough shift time to resume and verify/);
  assert.doesNotMatch(s.remote().detail, /Support can proceed/);
  assert.equal(JSON.stringify(s.record), prior);
});
test('remote technical success never becomes requester success through a service-impact read', () => {
  const s = session(); diagnoseRemote(s);
  for (const action of ['remote_authorize', 'remote_repair', 'remote_technical']) s.act(action, {requestId: 'remote_vpn_profile'});
  assert.equal(s.remote().status, 'requester_due'); assert.equal(s.awards.xp, 0); const before = JSON.stringify(s.record);
  s.read(); s.read(); assert.equal(JSON.stringify(s.record), before);
  s.act('remote_requester', {requestId: 'remote_vpn_profile'}); assert.equal(s.remote().status, 'verified'); assert.equal(s.awards.xp, 20);
});
test('physical remote handoff keeps the receiving owner, observations and unverified outcome', () => {
  const s = session(), id = 'remote_display_damage'; diagnoseRemote(s, id);
  s.act('remote_handoff', {requestId: id, reason: 'Replace the damaged socket and verify the real review task.', owner: 'Berlin hardware support'});
  const card = s.remote(id); assert.equal(card.status, 'handed_off'); assert.equal(card.evidence.length, 3);
  assert.match(card.detail, /Berlin hardware support/); assert.match(card.detail, /remains unverified/);
  assert.equal(card.dependencies.find(d => d.id === 'task').state, 'unverified'); assert.equal(s.awards.xp, 0);
  assert.equal(s.record.stats.remoteResolved, 0);
});
test('linked service reads preserve legacy saves and withhold uncollected publication and West findings', () => {
  const s = session(); delete s.record.release;
  const before = JSON.stringify([s.record, s.context, s.canonical]);
  freeze(s.record); freeze(s.context); freeze(s.canonical);
  const report = s.read(), drawing = report.linked[0], west = report.linked[1];
  assert.equal(drawing.status, 'evidence_needed'); assert.equal(west.status, 'evidence_needed');
  assert.equal(drawing.evidence.length, 0); assert.equal(west.evidence.length, 0);
  assert.equal(west.dependencies.length, 1);
  assert.doesNotMatch(JSON.stringify(report.linked), /418|08:05|still paused|SW-2|W-07|port 7|616|lost acknowledgement|unsaved notes/);
  drawing.dependencies[0].detail = 'Changed view'; drawing.dependencyGroups[0].ids.push('local view');
  west.dependencies[0].detail = 'Changed view'; west.dependencyGroups[0].ids.push('local view');
  assert.equal(JSON.stringify([s.record, s.context, s.canonical]), before);
  assert.equal(Object.hasOwn(s.record, 'release'), false); assert.equal(Object.hasOwn(s.record, 'west'), false);
});
test('drawing observations stay independent and reveal the publication log only after it is collected', () => {
  const s = session();
  s.act('release_observe', {evidenceId: 'network'});
  let card = s.read().linked[0];
  assert.equal(card.status, 'investigating'); assert.deepEqual(card.evidence.map(item => item.id), ['network']);
  assert.doesNotMatch(JSON.stringify(card), /418|08:12|08:05|still paused/);
  s.act('release_observe', {evidenceId: 'source'});
  card = s.read().linked[0]; assert.match(JSON.stringify(card), /418/); assert.doesNotMatch(JSON.stringify(card), /08:05|still paused/);
  s.act('release_observe', {evidenceId: 'mirror'}); s.act('release_observe', {evidenceId: 'queue'});
  card = s.read().linked[0]; assert.equal(card.evidence.length, 4); assert.match(JSON.stringify(card), /still paused/);
  assert.equal(card.dependencies.find(item => item.id === 'technical').state, 'pending');
  assert.equal(s.awards.xp, 0); assert.equal(s.record.release.hypothesis, null);
});
test('DT-214 technical success preserves Assembly notes and waits for both real requester outcomes', () => {
  const s = session(); s.context.atDesk = true;
  model.RELEASE.evidence.forEach(item => s.act('release_observe', {evidenceId: item.id}));
  s.act('release_hypothesis', {hypothesisId: 'publisher'}); s.act('release_authorize'); s.act('release_repair');
  assert.equal(s.read().linked[0].status, 'technical_due');
  s.act('release_technical'); s.act('release_quality'); s.act('release_assembly');
  let card = s.read().linked[0];
  assert.equal(card.status, 'requester_due'); assert.match(card.detail, /unsaved notes/);
  assert.equal(card.dependencies.find(item => item.id === 'quality').state, 'verified');
  assert.equal(card.dependencies.find(item => item.id === 'assembly').state, 'blocked');
  assert.equal(s.record.release.assemblyStale, true); assert.equal(s.record.release.assemblyVerified, false); assert.equal(s.awards.xp, 0);
  const before = JSON.stringify([s.record, s.context, s.canonical]); s.read(); s.read();
  assert.equal(JSON.stringify([s.record, s.context, s.canonical]), before);
  s.act('release_refresh'); card = s.read().linked[0];
  assert.match(card.dependencies.find(item => item.id === 'assembly').detail, /saved the job notes/);
  assert.equal(card.status, 'requester_due'); assert.equal(s.record.release.assemblyVerified, false); assert.equal(s.awards.xp, 0);
  s.act('release_assembly'); card = s.read().linked[0];
  assert.equal(card.status, 'verified'); assert.equal(card.dependencies.find(item => item.id === 'assembly').state, 'verified');
  assert.equal(s.awards.xp, 25); assert.equal(s.record.release.refreshed, true);
  assert.equal(s.canonical.tickets.shipping_cannot_print, undefined);
});
test('INC-307 exposes recorded shared-path evidence but requires safe receipt reconciliation and three callbacks', () => {
  const s = session(); s.context.atRack = true;
  function west() { return s.read().linked[1]; }
  s.act('west_receive'); s.act('west_labels'); s.act('west_call');
  assert.doesNotMatch(JSON.stringify(west()), /SW-2|W-07|port 7|616/);
  s.act('west_compare'); assert.match(JSON.stringify(west()), /SW-2/); assert.doesNotMatch(JSON.stringify(west()), /plug sits short|616/);
  for (const id of ['link', 'trace', 'inspect', 'authorize', 'seat']) s.act('west_' + id);
  assert.equal(west().status, 'technical_due'); assert.equal(west().dependencies.find(item => item.id === 'technical').state, 'pending');
  s.act('west_test'); s.act('west_meeting'); s.act('west_sync');
  let card = west(); assert.equal(card.status, 'requester_due'); assert.match(card.detail, /1 \/ 3 workflows/);
  assert.match(card.dependencies.find(item => item.id === 'scan').detail, /receipt for carton 616/);
  assert.equal(card.dependencies.find(item => item.id === 'print').state, 'pending'); assert.equal(s.awards.xp, 0);
  const before = JSON.stringify([s.record, s.context, s.canonical]); s.read(); s.read();
  assert.equal(JSON.stringify([s.record, s.context, s.canonical]), before);
  assert.equal(s.record.west.includes('reconcile'), false); assert.equal(s.record.west.includes('scan'), false);
  s.act('west_reconcile'); assert.match(west().dependencies.find(item => item.id === 'scan').detail, /Five new receipts/);
  s.act('west_scan'); assert.equal(west().status, 'requester_due'); assert.equal(s.awards.xp, 0);
  s.act('west_print'); card = west(); assert.equal(card.status, 'verified'); assert.equal(s.awards.xp, 30);
  assert(card.dependencies.filter(item => ['meeting', 'scan', 'print'].includes(item.id)).every(item => item.state === 'verified'));
  assert.equal(s.canonical.tickets.shipping_cannot_print, undefined);
});
test('remote impact follows the model’s West Wing admission hold without blocking an already scoped session', () => {
  for (const started of [false, true]) {
    const s = session(); s.context.atRack = true;
    if (started) s.act('remote_consent', {requestId: 'remote_vpn_profile'});
    for (const id of ['receive', 'labels', 'call', 'compare', 'link']) s.act('west_' + id);
    let card = s.remote(); assert.deepEqual(card.admission, model.admission(s.record, card.id, s.context));
    assert.equal(card.admission.allowed, started);
    assert.equal(card.dependencies.find(item => item.id === 'admission').state, started ? 'available' : 'blocked');
    if (!started) assert.match(card.dependencies.find(item => item.id === 'admission').detail, /Verify the uplink/);
    const before = JSON.stringify([s.record, s.context, s.canonical]); s.read();
    assert.equal(JSON.stringify([s.record, s.context, s.canonical]), before);
    for (const id of ['trace', 'inspect', 'authorize', 'seat', 'test']) s.act('west_' + id);
    card = s.remote(); assert.equal(card.admission.allowed, true); assert.equal(card.status, 'open');
    assert.equal(card.dependencies.find(item => item.id === 'admission').state, 'available');
    assert.equal(s.record.remote.remote_vpn_profile.consent, started); assert.equal(s.awards.xp, 0);
  }
});
test('malformed workplace records fail closed without resetting the user’s saved state', () => {
  const s = session(); s.record.assets[1].serial = s.record.assets[0].serial; const before = clone(s.record);
  assert.throws(() => s.read(), /Duplicate asset tag or serial/); assert.deepEqual(s.record, before);
});
console.log('Day incident dependencies: PASS (' + passed + ' scenarios; real model transitions and read-only service impact)');
