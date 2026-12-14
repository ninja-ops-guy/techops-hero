'use strict';

// Replays the same public combat calls against the pinned, unmodified #190
// services and the proposal with Waldo enabled. Full simulation snapshots must
// match; a passing trace is not merely a check of copied move-table numbers.
const assert = require('node:assert/strict');
const path = require('node:path');
const { fixture, plain } = require('./tests/waldo_vm.cjs');
const baseline = path.resolve(process.env.WALDO_BASELINE_DIR || path.join(__dirname, '../recovery190/source'));
const proposal = __dirname;
const actors = ['mike', 'k', 'iona', 'felicia'];
let passed = 0;
let traces = 0;

function test(name, run) {
  run(); passed++; console.log('PASS ' + name);
}
function trace(directory, prototype, actor, program, options = {}) {
  const f = fixture({ directory, prototype, actor, ...options });
  const output = [];
  const take = label => output.push({ label, state: f.snapshot() });
  take('entry'); program(f, take); take('end');
  return output;
}
function compare(actor, program, options = {}) {
  assert.deepEqual(trace(proposal, true, actor, program, options), trace(baseline, false, actor, program, options));
  traces++;
}

test('original RULES, MOVES, SKILLS and four-fighter practice modifiers are unchanged', () => {
  const b = fixture({ directory: baseline });
  const p = fixture({ directory: proposal, prototype: true });
  assert.deepEqual(plain(p.C.RULES), plain(b.C.RULES));
  assert.deepEqual(plain(p.C.MOVES), plain(b.C.MOVES));
  assert.deepEqual(plain(p.P.SKILLS), plain(b.P.SKILLS));
  for (const actor of actors) {
    assert.deepEqual(plain(p.L.ROSTER[actor]), plain(b.L.ROSTER[actor]));
  }
});

test('all original fighters preserve explicit jab → cross → launcher links and their contact clocks', () => {
  for (const actor of actors) compare(actor, (f, take) => {
    f.target();
    assert(f.C.attack(f.n, {}, 'punch'));
    f.step(60); take('anticipation'); f.step(10); take('jab');
    f.step(40); assert.equal(f.C.attack(f.n, {}, 'punch'), false);
    f.step(120); take('cross-start'); f.step(70); take('cross-contact');
    f.step(40); assert.equal(f.C.attack(f.n, {}, 'punch'), false);
    f.step(120); take('launcher-start'); f.step(70); take('launcher-contact');
    f.step(500); take('recovered');
  });
});

test('all original fighters retain paced rhythm damage, Focus gains and recovery', () => {
  for (const actor of actors) compare(actor, (f, take) => {
    f.target();
    f.C.attack(f.n, {}, 'punch'); f.step(310);
    f.C.attack(f.n, {}, 'punch'); f.step(70); take('beat-cross');
    f.step(240); f.C.attack(f.n, {}, 'punch'); f.step(70); take('beat-launcher');
  });
});

test('all original directional lights and heavies preserve mirrored contacts and reactions', () => {
  for (const actor of actors) for (const action of ['punch', 'kick']) for (const aim of ['neutral', 'up', 'down']) for (const face of [-1, 1]) {
    compare(actor, (f, take) => {
      f.n.face = face;
      f.target({ x: f.n.x + face * 40 });
      const keys = aim === 'up' ? { w: true } : aim === 'down' ? { s: true } : {};
      assert(f.C.attack(f.n, keys, action));
      take('start'); f.step(80, { physics: true }); take('80ms');
      f.step(40, { physics: true }); take('120ms');
      f.step(780, { physics: true }); take('recovery-and-landing');
    });
  }
});

test('all original fighters preserve four throw directions, crowd collision and landing recovery', () => {
  for (const actor of actors) for (const direction of ['left', 'right', 'up', 'down']) compare(actor, (f, take) => {
    f.target({ x: f.n.x + 32 });
    assert(f.C.attack(f.n, {}, 'grab')); f.step(120);
    assert(f.C.attack(f.n, { ['arrow' + direction]: true }, 'punch'));
    take('release');
    f.n.enemies.push({ ...f.e, x: f.e.x + (direction === 'left' ? -45 : 45), hp: 1000, _nightCombat: undefined });
    f.step(120, { physics: true }); take('flight');
    f.step(1100, { physics: true }); take('landing');
  });
});

test('all original two-slot specials preserve prerequisites, damage, meter and multi-contact timing', () => {
  const variants = actors.flatMap(actor => [1, 2].map(slot => ({ actor, slot })));
  variants.push({ actor: 'felicia', slot: 1, selected: 'feliciaNotes' }, { actor: 'felicia', slot: 2, selected: 'feliciaMissile' });
  for (const v of variants) compare(v.actor, (f, take) => {
    f.target(); f.c.focus = 100;
    if (v.selected) f.n._combatLab.equipped = { [v.actor + ':' + v.slot]: v.selected };
    if (v.actor === 'k' && v.slot === 2) { f.n.onGround = false; f.n.y = 350; }
    assert(f.C.special(f.n, v.slot)); take('cast');
    for (const ms of [80, 30, 120, 120, 200, 400, 300]) { f.step(ms); take('advance-' + ms); }
  });
});

test('guard, whiff and cancellation paths remain unchanged for all original fighters', () => {
  for (const actor of actors) for (const mode of ['guard', 'whiff', 'hurt', 'cancel']) compare(actor, (f, take) => {
    f.target({ x: mode === 'whiff' ? 1200 : f.n.x + 40, blocks: mode === 'guard' });
    f.c.focus = 30; f.C.attack(f.n, {}, 'punch'); f.step(180); take('contact-or-whiff');
    f.C.attack(f.n, {}, 'punch');
    if (mode === 'hurt' || mode === 'cancel') f.C[mode](f.n);
    f.step(600); take('after-cancel-or-buffer');
  });
});

test('pause, hidden document and invalid deltas cannot change original simulation behavior', () => {
  for (const actor of actors) compare(actor, (f, take) => {
    f.target(); f.C.attack(f.n, {}, 'punch'); f.step(180); f.C.attack(f.n, {}, 'punch');
    f.s.paused = true; f.step(2000); take('paused');
    f.s.paused = false; f.r.document.hidden = true; f.step(2000); take('hidden');
    f.r.document.hidden = false;
    for (const delta of [NaN, Infinity, -1, 0]) f.C.tick(f.n, delta, {});
    take('invalid-deltas'); f.step(300); take('resumed');
  });
});

test('original Arena retry and street restoration preserve loadout, checkpoint and save isolation', () => {
  for (const actor of actors) compare(actor, (f, take) => {
    if (actor === 'felicia') f.n._combatLab.equipped = { 'felicia:1': 'feliciaNotes' };
    f.target(); f.C.attack(f.n, {}, 'kick'); f.step(100); take('arena-contact');
    f.L.finish(false); const stale = f.dialog().options.find(o => o.t === 'Fight again').f;
    assert(stale()); take('retry'); assert.equal(stale(), false);
    assert(f.L.leave()); take('street');
    assert.equal(f.saves, 0);
  }, { mode: 'arena' });
});

test('existing earned progression values and saved allocations remain unchanged', () => {
  const operations = f => {
    const p = f.P.fresh();
    for (let i = 0; i < 40; i++) f.P.award(p, 'test:' + i, 200);
    for (const key of ['strength', 'speed', 'dexterity', 'intelligence']) for (let i = 0; i < 3; i++) f.P.upgrade(p, key);
    f.P.upgrade(p, 'jumps');
    for (const id of ['heavyHands', 'fleetFoot', 'flow', 'insight', 'mikeBreaker', 'kRise', 'ionaFlurry', 'feliciaSweep']) f.P.learn(p, id);
    return plain({ p, level: f.P.level(p), points: f.P.points(p), bonuses: f.P.bonuses(p) });
  };
  assert.deepEqual(operations(fixture({ directory: proposal, prototype: true })), operations(fixture({ directory: baseline })));
});

console.log(JSON.stringify({ suite: 'waldo-original-fighters-differential', passed, traces, failed: 0, baseline }));
