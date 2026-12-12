'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const api = require('./runtime_day_cases.js');
const bundle = require('./runtime_day_workplace_cases.js');
const expected = ['meet_room_audio', 'meet_room_camera', 'teams_room_account', 'shared_display_input', 'desk_keyboard_pairing', 'desk_mouse_receiver', 'apple_laptop_enrollment'];
const physicalRepairs = new Set(['meet_room_audio', 'shared_display_input', 'desk_keyboard_pairing', 'desk_mouse_receiver']);
let checks = 0;
function check(value, message) { assert.ok(value, message); checks++; }
function unchanged(record, action, message) {
  const before = JSON.stringify(record);
  assert.throws(action, message);
  assert.equal(JSON.stringify(record), before);
  checks += 2;
}
function roundTrip(record) { return JSON.parse(JSON.stringify(record)); }

// A lazy content download must not advance a shift, spend money or write saves.
const writes = [];
const context = vm.createContext({
  S: { day: 1, clock: 540, budget: 800, meta: {} },
  localStorage: { setItem(key) { writes.push(key); } }
});
const beforeLoad = JSON.stringify(context.S);
vm.runInContext(fs.readFileSync(require.resolve('./runtime_day_workplace_cases.js'), 'utf8'), context);
assert.equal(JSON.stringify(context.S), beforeLoad);
assert.deepEqual(writes, []);
check(context.TechOpsDayWorkplaceCases && Object.isFrozen(context.TechOpsDayWorkplaceCases.CASES), 'Browser download only exposes immutable content');

assert.deepEqual(Object.keys(bundle.CASES), expected);
assert.deepEqual(bundle.STATIONS.map(s => s.id), expected);
assert.deepEqual(Object.keys(bundle.BENCHES), expected);
const originalIds = api.ids().slice();
api.register(bundle.CASES);
assert.deepEqual(api.ids().filter(id => !originalIds.includes(id)), expected);
check(api.definition('laptop_dock_link').correctHypothesis === 'upstream_disconnected', 'Existing dock fault remains intact');
check(api.definition('printer_queue_blocked').correctHypothesis === 'blocked_job', 'Existing printer fault remains intact');
check(!expected.includes('shipping_cannot_print') && !expected.includes('plating_workstation_down'), 'Expansion does not redefine authored opening ticket IDs');

for (const id of expected) {
  const def = api.definition(id);
  const station = bundle.STATIONS.find(s => s.id === id);
  const bench = bundle.BENCHES[id];
  check(Object.isFrozen(def) && Object.isFrozen(def.evidence) && Object.isFrozen(def.evidence[0].hotspot), id + ': immutable content');
  check(station.caseId === id && station.deviceType === def.deviceKind && station.zoneId === def.zoneId, id + ': case and reachable station describe the same device');
  check(station.kind === 'device' && station.surface === 'both' && ['exec', 'sales', 'office', 'lobby', 'finance', 'eng'].includes(station.zoneId), id + ': uses existing floor zones and both inspection surfaces');
  check(Number.isInteger(station.x) && Number.isInteger(station.y) && Number.isInteger(station.art), id + ': bounded placement input');
  check(bench.length === 5 && bench[0] && bench[2] && bench[4], id + ': local screen has tools and explicit verification');
  check(['display', 'link', 'services', 'key', 'notes'].includes(bench[1]), id + ': screen icon exists');
  check(def.repairSurface === (physicalRepairs.has(id) ? 'physical' : 'screen'), id + ': repair takes place on its actual surface');
  check(physicalRepairs.has(id) ? bench[3] === '' : !!bench[3], id + ': desktop does not expose physical repairs');
  check(def.evidence.some(e => e.surface === 'physical') && def.evidence.some(e => e.surface === 'screen'), id + ': independent physical and diagnostic observations');
  check(def.hypotheses.length >= 3 && def.requiredEvidence.length === 3, id + ': reasoning requires multiple independent clues');
  check(def.authorization && def.remediation && def.technicalCheck && def.requesterCheck, id + ': consent and both verification steps authored');

  let record = api.create(id);
  unchanged(record, () => api.remediate(record), /authorization/);
  unchanged(record, () => api.verifyRequester(record), /Technical verification/);
  const first = def.evidence[0];
  unchanged(record, () => api.observe(record, first.id, first.surface === 'physical' ? 'screen' : 'physical'), /inspection surface/);
  unchanged(record, () => api.observe(record, 'unknown', 'physical'), /Unknown evidence/);
  for (const clue of def.evidence) {
    const h = clue.hotspot;
    check(h.x >= 0 && h.y >= 0 && h.w > 0 && h.h > 0 && h.x + h.w <= 100 && h.y + h.h <= 100, id + ': clue fits its inspection surface');
  }
  def.evidence.slice(0, 2).forEach(e => api.observe(record, e.id, e.surface));
  const incomplete = JSON.stringify(record);
  const guessed = api.hypothesize(record, def.correctHypothesis);
  check(!guessed.correct && guessed.needsEvidence, id + ': guessing the correct cause cannot skip a decisive clue');
  assert.equal(JSON.stringify(record), incomplete);
  const wrong = def.hypotheses.find(h => h.id !== def.correctHypothesis);
  const rejected = api.hypothesize(record, wrong.id);
  check(!rejected.correct && rejected.reason === wrong.reason && record.phase === 'inspect', id + ': wrong explanation teaches without applying a repair');
  record = roundTrip(record);
  def.evidence.forEach(e => api.observe(record, e.id, e.surface));
  check(api.hypothesize(record, def.correctHypothesis).correct, id + ': complete evidence supports the cause');
  unchanged(record, () => api.remediate(record), /authorization/);
  api.authorize(record);
  record = roundTrip(record);
  api.remediate(record);
  unchanged(record, () => api.verifyRequester(record), /Technical verification/);
  api.verifyTechnical(record);
  record = roundTrip(record);
  check(!api.summary(record).complete && record.phase === 'requester', id + ': a technical pass leaves requester confirmation open');
  api.verifyRequester(record);
  check(api.summary(record).complete && !api.summary(record).perfect, id + ': verified closure records the earlier rejected guess');
  const closed = JSON.stringify(record);
  api.authorize(record); api.remediate(record); api.verifyTechnical(record); api.verifyRequester(record);
  assert.equal(JSON.stringify(record), closed);
  checks++;

  const corrupt = roundTrip(record);
  corrupt.evidence = [];
  unchanged(corrupt, () => api.verifyRequester(corrupt), /missing required evidence/);
  const mismatched = api.create(id);
  mismatched.fixApplied = true;
  unchanged(mismatched, () => api.verifyTechnical(mismatched), /flags disagree/);
}

check(/two-way audio/.test(bundle.CASES.meet_room_audio.requesterCheck), 'Meet audio closes only with an actual two-way call result');
check(/remote teammate/i.test(bundle.CASES.meet_room_camera.requesterCheck), 'Meet camera verification includes a remote observer');
check(/calendar.*authenticated test join/.test(bundle.CASES.teams_room_account.technicalCheck), 'Teams room verifies its resource calendar and authenticated join');
check(/shared presentation/.test(bundle.CASES.teams_room_account.requesterCheck), 'Teams requester confirms the complete collaboration path');
check(/same laptop asset/.test(bundle.CASES.apple_laptop_enrollment.requesterCheck), 'Apple handoff retains device identity');
check(/keep enrollment and security controls enabled/.test(bundle.CASES.apple_laptop_enrollment.remediation), 'Apple setup finishes managed enrollment without bypassing it');

// Added equipment must fit the real procedural office without sealing an aisle
// or forcing the player through another device or a campaign contact.
const world = require('./runtime_day_world.js');
world.registerStations(bundle.STATIONS);
const gameSource = fs.readFileSync(require.resolve('./game.js'), 'utf8');
const mapSource = gameSource.slice(gameSource.indexOf('const SRV ='), gameSource.indexOf('function freeSpot('));
const campaign = { flags: {}, tickets: {}, investigations: {}, evidence: {} };
global.TechOpsCampaign = { load() { return campaign; } };
function mapFor(seed) {
  function rand() { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }
  const math = Object.create(Math); math.random = rand;
  const ctx = vm.createContext({ MAPW: 42, MAPH: 32, Math: math, R: (a, b) => a + Math.floor(rand() * (b - a + 1)), pick: items => items[Math.floor(rand() * items.length)] });
  vm.runInContext(mapSource, ctx);
  return roundTrip(ctx.genMap());
}
for (let seed = 1; seed <= 24; seed++) {
  const map = mapFor(seed);
  const contacts = [
    { id: 'campaign_standup', x: 34, y: 12 },
    { id: 'campaign_shipping', x: 8, y: 26 },
    { id: 'campaign_plating', x: 18, y: 26 },
    { id: 'campaign_access', x: 38, y: 12 }
  ];
  contacts.forEach(n => { map[n.y][n.x] = 0; });
  global.S = { day: 1, px: 21, py: 16, map, npcs: contacts, meta: { campaignAct1Native: { standup: { x: 34, y: 12 }, shipping: { x: 8, y: 26 }, plating: { x: 18, y: 26 }, access: { x: 38, y: 12 } } } };
  const originalMap = roundTrip(map);
  const campaignBefore = JSON.stringify(campaign);
  check(world.ensureWorld(), 'Procedural seed ' + seed + ': expanded field can be placed');
  const stations = world.stations();
  check(stations.length === 20 && new Set(stations.map(s => s.x + ',' + s.y)).size === 20, 'Procedural seed ' + seed + ': original and expanded equipment have distinct positions');
  for (const station of stations) {
    check(station.available, 'Procedural seed ' + seed + ': ' + station.id + ' is reachable');
    assert.equal(originalMap[station.y][station.x], 0, station.id + ' must not replace a wall or existing equipment');
    const route = world.route(station.id);
    check(route.ok, 'Procedural seed ' + seed + ': floor route to ' + station.id);
    route.path.forEach((point, i) => {
      assert.equal(map[point.y][point.x], 0, 'Floor route cannot cross equipment');
      assert(!contacts.some(n => n.x === point.x && n.y === point.y), 'Floor route cannot cross a campaign contact');
      if (i) assert.equal(Math.abs(point.x - route.path[i - 1].x) + Math.abs(point.y - route.path[i - 1].y), 1, 'Floor route must stay contiguous');
    });
    const end = route.path[route.path.length - 1];
    assert.equal(Math.abs(end.x - station.x) + Math.abs(end.y - station.y), 1, 'Route must finish beside equipment');
  }
  assert.deepEqual([global.S.px, global.S.py], [21, 16], 'Opening the expansion cannot teleport Mike');
  assert.equal(JSON.stringify(campaign), campaignBefore, 'Equipment placement cannot advance campaign tickets');
  global.S = roundTrip(global.S);
  const saved = JSON.stringify(global.S);
  check(world.ensureWorld(), 'Procedural seed ' + seed + ': expanded layout resumes');
  assert.equal(JSON.stringify(global.S), saved, 'Reload cannot duplicate or relocate equipment');
}
console.log('Workplace field cases: PASS (' + checks + ' checks; 7 complete paths, 24 procedural floors, save roundtrips, wrong causes, surface and authority negatives)');
