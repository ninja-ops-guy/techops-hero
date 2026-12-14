'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { fixture, plain } = require('./tests/waldo_vm.cjs');

function waldo(special = 'waldoGoodDogs', options = {}) {
  return fixture({ prototype: true, actor: 'waldo', special, ...options });
}
function summon(f) {
  f.c.focus = 100;
  assert(f.C.special(f.n, 1));
  assert.equal(f.C.focus(f.n), 0);
  f.step(300);
  assert(f.W.dogsActive(f.c));
  return f;
}
function sweep(f) {
  f.target({ x: f.n.x + 32 });
  assert(f.C.attack(f.n, { s: true }, 'kick'));
  f.step(90);
  assert(f.c.waldoPending, 'the confirmed heavy schedules its own follow-up');
  return f;
}
function fakeAtlas(f) {
  const names = new Set(['grab', 'throw', 'throw-up', 'throw-down', 'dash', 'block', 'hurt', 'down', 'get-up']);
  for (const [name, move] of Object.entries({ ...f.C.MOVES, ...f.W.MOVES })) names.add(move.visual || name);
  const frame = () => ({ rect: [0, 0, 16, 16], pivot: [8, 16] });
  f.r.TECHOPS_NIGHT_MOVE_ATLAS = { standingHeight: 75, moves: Object.fromEntries([...names].map(name => [name, { frames: Array.from({ length: 4 }, frame) }])) };
  f.load('night_move_visuals.js');
}

test('Waldo requires explicit offline enablement and a selected valid loadout', () => {
  const f = fixture({ prototype: true, enable: false, start: false });
  const original = plain(f.n);
  assert.equal(f.W.enabled, false);
  assert.equal(f.L.start('training', 'waldo', 'guard', 'waldoGoodDogs'), false);
  f.r.location = { protocol: 'https:', hostname: 'ninja-ops-guy.github.io' };
  assert.equal(f.W.enableOffline(), false);
  assert.equal(f.W.enabled, false);
  f.r.location = { protocol: 'http:', hostname: '127.0.0.1' };
  assert.equal(f.W.enableOffline(), true);
  for (const id of [undefined, null, '', 'good-dogs', 'waldoGoodDogs+waldoGJ', ['waldoGoodDogs', 'waldoGJ'], '__proto__']) {
    assert.equal(f.L.start('training', 'waldo', 'guard', id), false);
    assert.deepEqual(plain(f.n), original);
    assert.equal(f.L.checkpointNight(), null);
  }
  assert(f.L.start('training', 'waldo', 'guard', 'waldoGoodDogs'));
});

test('both alternatives occupy Special 1 exclusively; Special 2 and saved unlocks stay unavailable', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) {
    const f = waldo(id);
    const other = id === 'waldoGoodDogs' ? 'waldoGJ' : 'waldoGoodDogs';
    assert.equal(f.C.actor(f.n), 'waldo');
    assert.equal(f.P.selected(f.n, 1)[0], id);
    assert.equal(f.P.selected(f.n, 2), null);
    assert.equal(f.P.has(f.n, id), true);
    assert.equal(f.P.has(f.n, other), false);
    assert.equal(f.W.bind(f.n, other), false);
    assert.equal(Object.isFrozen(f.n._combatLab.equipped), true);
    assert.throws(() => { f.n._combatLab.equipped['waldo:1'] = other; });
    assert.throws(() => { f.n._combatLab.equipped = { 'waldo:1': other }; });
    assert.throws(() => { f.n._combatLab.preselectedSpecial = other; });
    assert.equal(f.P.selected(f.n, 1)[0], id);
    f.c.focus = 100;
    assert.equal(f.C.special(f.n, 2), false);
    assert.equal(f.c.focus, 100);
    assert.throws(() => f.P.learn(f.P.fresh(), id), /Unknown skill/);
    assert.equal(Object.hasOwn(f.P.SKILLS, id), false);
    assert.equal(f.saves, 0);
  }
});

test('Waldo loadout inspection is read-only and incompatible generic drills are not offered', () => {
  const f = waldo();
  assert.equal(f.L.lessons(), false);
  assert.equal(f.L.beginDrill(0), false);
  assert(f.P.characterMoves('waldo', () => true));
  assert.match(f.dialog().title, /LOCKED LOADOUT/);
  assert.deepEqual(Array.from(f.dialog().options, o => o.t), ['Back']);
  f.close();
  assert(f.L.sessionMenu());
  assert.equal(f.dialog().options.some(o => /Guided combat drills/.test(o.t)), false);
  assert.equal(f.P.selected(f.n, 1)[0], 'waldoGoodDogs');
});

test('forged or copied Lab states cannot acquire Waldo actions or replay a paid effect', () => {
  const f = waldo();
  f.c.focus = 100;
  const forged = plain(f.n);
  f.s.nightMode = forged;
  assert.equal(f.W.active(f.n), false);
  assert.equal(f.W.active(forged), false);
  assert.equal(f.P.selected(forged, 1), null);
  assert.equal(f.C.special(forged, 1), false);
  assert.equal(f.C.attack(forged, {}, 'punch'), false);
  assert.equal(forged._nightCombat.focus, 100);
  assert.equal(f.L.checkpointNight(), null);
  assert.equal(f.L.leave(), false);
});

test('binding rejects a forged Lab without an owned street checkpoint, including a cloned replacement world', () => {
  for (const mode of ['fresh-forgery', 'cloned-replacement']) {
    const f = mode === 'fresh-forgery' ? fixture({ prototype: true, start: false }) : waldo();
    let forged;
    if (mode === 'fresh-forgery') {
      forged = f.n;
      forged._combatLab = { mode: 'training', actor: 'waldo', done: false };
    } else {
      forged = plain(f.n);
      f.s.nightMode = forged;
    }
    assert.equal(f.L.checkpointNight(), null);
    assert.equal(f.W.bind(forged, 'waldoGoodDogs'), false, mode);
    assert.equal(f.W.active(forged), false);
    f.C.state(forged).focus = 100;
    assert.equal(f.C.special(forged, 1), false);
    assert.equal(f.C.attack(forged, {}, 'punch'), false);
  }
});

test('replacing a marker on the same world cannot inherit the original Lab ownership', () => {
  const f = waldo();
  const originalMarker = f.n._combatLab;
  const replacement = plain(originalMarker);
  f.n._combatLab = replacement;
  assert.equal(f.L.owns(f.n), false);
  assert.equal(f.W.active(f.n), false);
  assert.equal(f.W.bind(f.n, 'waldoGoodDogs'), false);
  f.C.state(f.n).focus = 100;
  assert.equal(f.C.special(f.n, 1), false);
  assert.equal(f.C.attack(f.n, {}, 'punch'), false);
  assert.equal(f.C.focus(f.n), 100);
  f.n._combatLab = originalMarker;
  assert.equal(f.L.owns(f.n), true);
  assert.equal(f.W.active(f.n), true);
});

test('legacy Waldo district and locked campaign encounters cannot start the prototype', () => {
  for (const marker of [{ district: 'waldo' }, { _sector04: {} }, { _nightwalker: {} }, { _livingWorld: {} }, { _v736: {} }, { drive: {} }, { hp: 0 }]) {
    const f = fixture({ prototype: true, start: false });
    Object.assign(f.n, marker);
    const before = plain(f.n);
    assert.equal(f.L.start('training', 'waldo', 'guard', 'waldoGoodDogs'), false);
    assert.deepEqual(plain(f.n), before);
    assert.equal(f.saves, 0);
  }
});

test('light and explicit grab use the recovered 100 ms reach and never deal pre-throw damage', () => {
  for (const action of ['punch', 'grab', 'legacy']) {
    const f = waldo(); f.target({ x: f.n.x + 32 });
    assert(f.C.attack(f.n, {}, action));
    assert.equal(f.c.attack.kind, 'waldo-grab');
    assert.equal(f.c.grab, null);
    f.step(99);
    assert.equal(f.e.hp, 1000); assert.equal(f.c.grab, null);
    f.step(1);
    assert.equal(f.c.grab.enemy, f.e); assert.equal(f.c.attack, null);
    assert.equal(f.e.hp, 1000);
    assert.equal(f.C.focus(f.n), 0);
  }
});

test('light rechecks range and posture at contact, then retains full miss recovery', () => {
  for (const change of ['range', 'posture', 'ungrabbable', 'hover']) {
    const f = waldo(); f.target({ x: f.n.x + 32 });
    assert(f.C.attack(f.n, {}, 'punch'));
    f.step(50);
    if (change === 'range') f.e.x = 1400;
    if (change === 'posture') f.n.onGround = false;
    if (change === 'ungrabbable') f.e.grabbable = false;
    if (change === 'hover') f.e.hover = true;
    f.step(50);
    assert.equal(f.c.grab, null, change);
    assert.equal(f.e.hp, 1000);
    assert.equal(f.c.attack.kind, 'waldo-grab');
    assert.equal(f.C.attack(f.n, {}, 'punch'), false);
    f.step(249); assert(f.c.attack, 'miss recovery lasts until 350 ms');
    f.step(1); assert.equal(f.c.attack, null);
    assert.equal(f.C.focus(f.n), 0);
  }
});

test('four throws preserve release delay, directional launches, baseline damage and +10 prototype Focus', () => {
  const values = { left: 24, right: 24, up: 16, down: 22 };
  for (const [direction, damage] of Object.entries(values)) {
    const f = waldo(); f.target({ x: f.n.x + 32 });
    f.C.attack(f.n, {}, 'punch'); f.step(100);
    assert.equal(f.C.attack(f.n, { ['arrow' + direction]: true }, 'punch'), false);
    f.step(119); assert.equal(f.e.hp, 1000);
    f.step(1); assert.equal(f.e.hp, 1000 - damage);
    assert.equal(f.c.grab, null);
    assert.equal(f.C.focus(f.n), 10);
    assert.equal(f.events('throw').length, 1);
    assert.equal(f.e._nightCombat.air, true);
    if (direction === 'left') assert(f.e._nightCombat.vx < 0);
    if (direction === 'right') assert(f.e._nightCombat.vx > 0);
    if (direction === 'up') { assert(f.e._nightCombat.vy < 0); assert(f.C.jumpCancel(f.n)); }
    if (direction === 'down') { assert(f.e._nightCombat.vy > 0); assert.equal(f.e._nightCombat.locked, true); }
  }
});

test('Waldo heavy strikes preserve the recovered engine damage and directional move choices', () => {
  for (const [keys, airborne, kind, damage] of [
    [{}, false, 'kick', 22], [{ w: true }, false, 'rising-kick', 26], [{ s: true }, false, 'sweep', 16],
    [{}, true, 'air-kick', 18], [{ s: true }, true, 'air-slam', 22]
  ]) {
    const f = waldo(); f.target();
    if (airborne) { f.n.onGround = false; f.n.y = 350; }
    assert(f.C.attack(f.n, keys, 'kick'));
    assert.equal(f.c.attack.kind, kind);
    const time = f.c.attack.windup;
    f.step(time - 1); assert.equal(f.e.hp, 1000);
    f.step(1); assert.equal(f.e.hp, 1000 - damage);
    assert.equal(f.C.focus(f.n), 8);
    assert.equal(f.events('waldo-assist').length, 0);
  }
});

test('air grapples keep the existing locked finisher and three-contact limit', () => {
  const f = waldo(); f.target({ x: f.n.x + 32, y: 320 });
  f.n.onGround = false; f.n.y = 320;
  f.C.stepEnemy(f.n, f.e, 0);
  Object.assign(f.e._nightCombat, { air: true, airHits: 1, locked: false });
  assert(f.C.attack(f.n, {}, 'grab')); f.step(220);
  assert(f.C.attack(f.n, { s: true }, 'punch'));
  assert.equal(f.e._nightCombat.airHits, 3);
  assert.equal(f.e._nightCombat.locked, true);
  assert.equal(f.e._nightCombat.vy, 10);
});

test('both specials reject incomplete or invalid meter and debit exactly one full bar', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) {
    const f = waldo(id); f.target();
    for (const value of [-1, 0, 99, NaN, Infinity, 101]) {
      f.c.focus = value;
      assert.equal(f.C.special(f.n, 1), false);
      assert(Object.is(f.c.focus, value));
      assert.equal(f.c.attack, null);
    }
    f.c.focus = 100;
    assert(f.C.special(f.n, 1));
    assert.equal(f.c.focus, 0);
    assert.equal(f.C.special(f.n, 1), false);
    assert.equal(f.c.focus, 0);
  }
});

test('Good Dogs lasts exactly 30,000 simulation ms, cannot stack and freezes while paused or hidden', () => {
  const f = summon(waldo());
  assert.equal(f.c.waldoUntil, 30000);
  f.c.focus = 100;
  assert.equal(f.C.special(f.n, 1), false);
  const paused = plain(f.n);
  f.s.paused = true; f.step(5000); f.wallAdvance(1000000);
  assert.deepEqual(plain(f.n), paused);
  f.s.paused = false; f.r.document.hidden = true; f.step(5000);
  assert.deepEqual(plain(f.n), paused);
  f.r.document.hidden = false;
  f.step(29699);
  assert.equal(f.c.time, 29999); assert(f.W.dogsActive(f.c));
  f.step(1);
  assert.equal(f.W.dogsActive(f.c), false);
  assert.equal(f.c.waldoDogs, undefined);
  assert.equal(f.c.waldoPending, undefined);
  assert.equal(f.c.focus, 100);
});

test('Good Dogs emits no autonomous damage, and heavy whiffs or guards schedule no follow-up', () => {
  for (const mode of ['idle', 'whiff', 'guard']) {
    const f = summon(waldo());
    f.target({ x: mode === 'whiff' ? 1400 : f.n.x + 40, blocks: mode === 'guard' });
    if (mode !== 'idle') f.C.attack(f.n, {}, 'kick');
    f.step(1500);
    assert.equal(f.events('waldo-assist').length, 0);
    assert(!f.c.waldoPending);
    assert.equal(f.e.hp, mode === 'guard' ? 995 : 1000);
    assert.equal(f.C.focus(f.n), 0);
  }
});

test('a confirmed low heavy gets one coordinated two-dog event, no extra meter and no stun extension', () => {
  const f = sweep(summon(waldo()));
  const originalStun = f.e._nightCombat.stunUntil;
  assert.equal(f.e.hp, 984);
  assert.equal(f.C.focus(f.n), 8);
  f.step(179); assert.equal(f.events('waldo-assist').length, 0);
  f.step(821);
  const hits = f.events('waldo-assist');
  assert.equal(hits.length, 1);
  assert.deepEqual(Array.from(hits[0].dogs), ['manchez', 'katrin']);
  assert.equal(hits[0].damage, 8);
  assert.equal(f.e.hp, 976);
  assert.equal(f.C.focus(f.n), 8);
  assert.equal(f.e._nightCombat.stunUntil, originalStun);
  assert(!f.c.waldoPending);
  f.step(2000);
  assert.equal(f.e.hp, 976, 'an assist cannot schedule another assist');
});

test('dog assignments distinguish rising heavy, forward heavy and coordinated sweep', () => {
  for (const [keys, expected] of [[{ w: true }, ['manchez']], [{}, ['katrin']], [{ s: true }, ['manchez', 'katrin']]]) {
    const f = summon(waldo()); f.target();
    assert(f.C.attack(f.n, keys, 'kick'));
    assert.deepEqual(Array.from(f.c.waldoIntent.dogs), expected);
    f.step(f.c.attack.windup);
    assert.deepEqual(Array.from(f.c.waldoPending.dogs), expected);
  }
});

test('ordinary grapple and throw do not trigger a heavy-hit dog follow-up', () => {
  const f = summon(waldo()); f.target({ x: f.n.x + 32 });
  f.C.attack(f.n, {}, 'punch'); f.step(220);
  assert(f.C.attack(f.n, { arrowright: true }, 'punch'));
  f.step(1000);
  assert.equal(f.events('waldo-assist').length, 0);
  assert.equal(f.e.hp, 976);
  assert.equal(f.C.focus(f.n), 10);
});

test('hurt cancels a scheduled assist but retains the paid summon until its original expiry', () => {
  const f = sweep(summon(waldo()));
  const until = f.c.waldoUntil;
  f.C.hurt(f.n);
  assert.equal(f.c.waldoPending, undefined);
  assert.equal(f.c.waldoIntent, undefined);
  assert.equal(f.c.waldoUntil, until);
  f.step(1000);
  assert.equal(f.e.hp, 984);
  assert.equal(f.events('waldo-assist').length, 0);
  assert(f.W.dogsActive(f.c));
});

test('dead, removed and same-id replacement targets cannot receive or redirect queued dog damage', () => {
  for (const mode of ['dead', 'removed', 'same-id-replacement']) {
    const f = sweep(summon(waldo()));
    const original = f.e;
    const replacement = { ...original, hp: 1000, alive: true, _nightCombat: { ...original._nightCombat } };
    if (mode === 'dead') { original.alive = false; original.hp = 0; f.n.enemies.push(replacement); }
    else if (mode === 'removed') f.n.enemies = [];
    else f.n.enemies = [replacement];
    f.step(1000);
    assert.equal(f.events('waldo-assist').length, 0);
    assert(!f.c.waldoPending);
    assert.equal(replacement.hp, 1000);
  }
});

test('dogs obey bounded travel, cover and expiry instead of granting a remote follow-up', () => {
  for (const mode of ['distance', 'cover', 'height']) {
    const f = sweep(summon(waldo()));
    if (mode === 'distance') f.e.x = 1500;
    if (mode === 'height') f.e.y = 100;
    if (mode === 'cover') f.n.platforms = [{ x: f.n.x + 18, y: 365, w: 20, h: 70 }];
    const before = plain(f.c.waldoDogs);
    f.step(50, { quantum: 50 });
    for (const name of ['manchez', 'katrin']) {
      assert(Math.abs(f.c.waldoDogs[name].x - before[name].x) <= 22.000001);
      assert(Math.abs(f.c.waldoDogs[name].y - before[name].y) <= 22.000001);
    }
    f.step(950);
    assert.equal(f.events('waldo-assist').length, 0, mode);
    assert.equal(f.e.hp, 984, mode);
    assert(!f.c.waldoPending);
  }
});

test('dog assistance consumes the remaining air contact and cannot reset the three-hit cap', () => {
  const f = summon(waldo()); f.target({ y: 350 });
  f.n.onGround = false; f.n.y = 350;
  f.C.stepEnemy(f.n, f.e, 0);
  Object.assign(f.e._nightCombat, { air: true, airHits: 1, locked: false });
  assert(f.C.attack(f.n, {}, 'kick'));
  f.step(70);
  assert.equal(f.e._nightCombat.airHits, 2);
  f.step(500);
  assert.equal(f.events('waldo-assist').length, 1);
  assert.equal(f.e._nightCombat.airHits, 3);
  assert.equal(f.e._nightCombat.locked, true);
  const hp = f.e.hp;
  f.C.attack(f.n, {}, 'kick'); f.step(500);
  assert.equal(f.e.hp, hp);
  assert.equal(f.e._nightCombat.airHits, 3);
});

test('G & J requires a live front target and clear fire lane before charging the full bar', () => {
  for (const mode of ['none', 'behind', 'far', 'cover', 'held', 'locked']) {
    const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
    if (mode === 'none') f.n.enemies = [];
    if (mode === 'behind') f.e.x = f.n.x - 80;
    if (mode === 'far') f.e.x = f.n.x + 500;
    if (mode === 'cover') f.n.platforms = [{ x: f.n.x + 20, y: 385, w: 10, h: 40 }];
    if (mode === 'held' || mode === 'locked') { f.C.stepEnemy(f.n, f.e, 0); f.e._nightCombat[mode] = true; }
    assert.equal(f.C.special(f.n, 1), false, mode);
    assert.equal(f.c.focus, 100);
    assert.equal(f.c.attack, null);
  }
});

test('G & J has three exact contacts, one meter debit, complete recovery and no dog summon', () => {
  const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
  assert(f.C.special(f.n, 1));
  assert.equal(f.c.attack.kind, 'waldo-g-and-j');
  assert.equal(f.C.tick(f.n, 0, {}).locked, true);
  f.step(109); assert.equal(f.e.hp, 1000);
  f.step(1); assert.equal(f.e.hp, 988);
  f.step(119); assert.equal(f.e.hp, 988);
  f.step(1); assert.equal(f.e.hp, 976);
  f.step(119); assert.equal(f.e.hp, 976);
  f.step(1); assert.equal(f.e.hp, 964);
  assert.deepEqual(f.events('waldo-g-and-j').map(e => [e.time, e.damage]), [[110, 12], [230, 12], [350, 12]]);
  assert.equal(f.c.focus, 0);
  assert(!f.c.waldoUntil); assert(!f.c.waldoDogs);
  f.step(299); assert(f.c.attack);
  f.step(1); assert.equal(f.c.attack, null);
  assert.equal(f.C.tick(f.n, 0, {}).locked, false);
  assert(f.C.attack(f.n, {}, 'punch'));
  assert.equal(f.c.attack.kind, 'waldo-grab');
});

test('G & J captures object identity at cast and never switches to another target', () => {
  for (const mode of ['replacement-before-first', 'replacement-after-first', 'dead-after-first']) {
    const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
    const original = f.e;
    assert(f.C.special(f.n, 1));
    if (mode !== 'replacement-before-first') f.step(110);
    const replacement = { ...original, hp: 1000, alive: true, _nightCombat: { ...original._nightCombat } };
    if (mode === 'dead-after-first') { original.alive = false; original.hp = 0; f.n.enemies.push(replacement); }
    else f.n.enemies = [replacement];
    f.step(1000);
    assert.equal(replacement.hp, 1000);
    assert.equal(f.events('waldo-g-and-j').length, mode === 'replacement-before-first' ? 0 : 1);
    assert.equal(f.c.focus, 0);
  }
});

test('G & J rechecks cover, range and direction before each later contact', () => {
  for (const mode of ['cover', 'range', 'direction']) {
    const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
    f.C.special(f.n, 1); f.step(110);
    if (mode === 'cover') f.n.platforms = [{ x: f.n.x + 20, y: 385, w: 10, h: 40 }];
    if (mode === 'range') f.e.x = f.n.x + 500;
    if (mode === 'direction') f.e.x = f.n.x - 80;
    f.step(1000);
    assert.equal(f.e.hp, 988, mode);
    assert.equal(f.events('waldo-g-and-j').length, 1);
    assert.equal(f.c.focus, 0, 'an interrupted paid finisher does not refund');
  }
});

test('G & J interruptions stop remaining contacts and never refund or grant Focus', () => {
  for (const method of ['hurt', 'cancel']) for (const at of [100, 110]) {
    const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
    f.C.special(f.n, 1); f.step(at); f.C[method](f.n); f.step(1000);
    assert.equal(f.e.hp, at < 110 ? 1000 : 988);
    assert.equal(f.c.focus, 0);
    assert.equal(f.c.attack, null);
  }
});

test('G & J cannot gravity-cancel its holster or recovery; original fighters retain confirmed-hit cancels', () => {
  const f = waldo('waldoGJ'); f.target({ y: 350 });
  f.n.onGround = false; f.n.y = 350; f.c.focus = 100;
  assert(f.C.special(f.n, 1)); f.step(350);
  assert.equal(f.e.hp, 964);
  assert.equal(f.C.gravityCancel(f.n), false);
  assert.equal(f.c.attack.kind, 'waldo-g-and-j');
  f.step(60); assert.equal(f.W.animation(f.n).phase, 'holster');
  assert.equal(f.C.gravityCancel(f.n), false);
  f.step(240); assert.equal(f.c.attack, null);
  assert.equal(f.C.gravityCancel(f.n), true, 'ordinary movement resumes after the complete 650 ms action');
  for (const actor of ['mike', 'k', 'iona', 'felicia']) {
    const original = fixture({ prototype: true, actor });
    original.target({ y: 350 }); original.n.onGround = false; original.n.y = 350;
    assert(original.C.attack(original.n, {}, 'kick')); original.step(70);
    assert.equal(original.C.gravityCancel(original.n), true, actor + ' keeps the existing confirmed-hit cancel');
  }
});

test('paused G & J cannot advance damage, choreography or remaining recovery', () => {
  const f = waldo('waldoGJ'); f.target(); f.c.focus = 100;
  f.C.special(f.n, 1); f.step(109);
  const before = plain(f.n), visual = plain(f.W.animation(f.n));
  f.s.paused = true; f.step(5000); f.wallAdvance(10000000);
  assert.deepEqual(plain(f.n), before);
  assert.deepEqual(plain(f.W.animation(f.n)), visual);
  f.s.paused = false; f.step(1); assert.equal(f.e.hp, 988);
});

test('training reset cancels all transient specials while retaining the locked choice', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) {
    const f = waldo(id); f.target(); f.c.focus = 100;
    f.C.special(f.n, 1); f.step(100);
    const old = f.c;
    assert(f.L.resetTraining());
    assert.equal(f.P.selected(f.n, 1)[0], id);
    assert.equal(f.P.selected(f.n, 2), null);
    assert.equal(f.C.focus(f.n), 0);
    assert.equal(f.c.attack, null);
    assert(!f.c.waldoUntil); assert(!f.c.waldoPending); assert(!f.c.waldoDogs);
    assert(!old.waldoUntil); assert(!old.waldoPending); assert(!old.waldoDogs);
    assert.equal(f.e.hp, 100000);
  }
});

test('Arena retry keeps the preselection, cancels transient effects and rejects stale result callbacks', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) {
    const f = waldo(id, { mode: 'arena' }); f.target(); f.c.focus = 100;
    f.C.special(f.n, 1); f.step(100);
    assert(f.L.finish(false));
    const retry = f.dialog().options.find(o => o.t === 'Fight again').f;
    const leave = f.dialog().options.find(o => o.t === 'Return to the street').f;
    assert(retry());
    assert.equal(f.P.selected(f.n, 1)[0], id);
    assert.equal(f.C.focus(f.n), 0);
    assert.equal(f.e.hp, 120);
    assert.equal(f.c.attack, null);
    assert(!f.c.waldoDogs); assert(!f.c.waldoPending);
    assert.equal(retry(), false); assert.equal(leave(), false);
    assert.equal(f.n.hp, 100);
  }
});

test('KOs from Waldo specials award no campaign cash, kills, XP, saves or clock progression', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) {
    const f = waldo(id, { mode: 'arena' });
    const meta = plain(f.s.meta), clock = f.s.clock;
    f.r.v733 = { equipped() { throw new Error('Read campaign equipment'); } };
    f.r.nmCheckClear = () => { throw new Error('Awarded campaign street clear'); };
    f.P.defeat = () => { throw new Error('Awarded campaign defeat XP'); };
    f.target({ hp: id === 'waldoGoodDogs' ? 20 : 12 }); f.c.focus = 100;
    assert(f.C.special(f.n, 1));
    if (id === 'waldoGoodDogs') { f.step(300); f.C.attack(f.n, { s: true }, 'kick'); }
    f.step(1100, { after: true });
    assert.equal(f.e.alive, false);
    assert.equal(f.n._combatLab.won, true);
    assert.equal(f.n.cash, 25); assert.equal(f.n.kills, 4);
    assert.deepEqual(plain(f.s.meta), meta);
    assert.equal(f.s.clock, clock); assert.equal(f.saves, 0);
  }
});

test('checkpoint and leave restore the original street without retaining special state or loadout', () => {
  for (const id of ['waldoGoodDogs', 'waldoGJ']) for (const structuredClone of [false, true]) {
    const f = fixture({ prototype: true, start: false, structuredClone });
    f.C.state(f.n).focus = 58;
    const original = plain(f.n), meta = plain(f.s.meta);
    assert(f.L.start('training', 'waldo', 'guard', id)); f.target(); f.c.focus = 100;
    assert(f.C.special(f.n, 1)); f.step(100);
    const checkpoint = f.L.checkpointNight();
    assert.deepEqual(plain(checkpoint), original);
    assert.equal(checkpoint._combatLab, undefined);
    checkpoint._nightCombat.focus = 0;
    assert.equal(f.L.checkpointNight()._nightCombat.focus, 58);
    assert(f.L.leave());
    assert.deepEqual(plain(f.n), original);
    assert.deepEqual(plain(f.s.meta), meta);
    assert.equal(f.W.active(f.n), false);
    assert.equal(f.L.checkpointNight(), null);
    assert.equal(f.saves, 0);
  }
});

test('replacing the current world cancels old pending damage and cannot restore another street', () => {
  const f = sweep(summon(waldo()));
  const old = f.n, target = f.e, hp = target.hp;
  f.s.nightMode = { district: 'industrial', hp: 50, enemies: [], _combatLab: { mode: 'training', actor: 'waldo', preselectedSpecial: 'waldoGoodDogs', equipped: { 'waldo:1': 'waldoGoodDogs' } } };
  assert.equal(f.W.active(old), false);
  assert.equal(f.L.leave(), false);
  assert.equal(f.L.checkpointNight(), null);
  f.C.tick(old, .05, {});
  assert.equal(target.hp, hp);
  assert(!old._nightCombat.waldoPending); assert(!old._nightCombat.waldoDogs);
  assert.equal(f.W.active(f.s.nightMode), false);
});

test('Waldo-specific poses share the #190 simulation clock and rendering cannot create contacts', () => {
  const f = waldo('waldoGJ'); f.target(); fakeAtlas(f); f.c.focus = 100;
  assert(f.C.special(f.n, 1)); f.step(109);
  assert.equal(f.r.TechOpsNightMoves.sample(f.n, 1000000).frame, 0);
  const before = plain(f.n);
  for (const now of [0, 100, 1000000]) { f.r.TechOpsNightMoves.sample(f.n, now); f.W.animation(f.n); }
  assert.deepEqual(plain(f.n), before);
  f.step(1);
  const hit = f.r.TechOpsNightMoves.sample(f.n, 0);
  assert.equal(hit.frame, 1); assert.equal(hit.contactIndex, 0);
  assert.equal(hit.motion.extension, 1);
  assert.equal(f.W.animation(f.n).phase, 'G contact');
  f.step(120);
  assert.equal(f.r.TechOpsNightMoves.sample(f.n).contactIndex, 1);
  assert.equal(f.W.animation(f.n).phase, 'J contact');
  f.step(120);
  assert.equal(f.r.TechOpsNightMoves.sample(f.n).contactIndex, 2);
  assert.equal(f.W.animation(f.n).phase, 'dual finish');
  f.step(60); assert.equal(f.W.animation(f.n).phase, 'holster');
  f.step(180); assert.deepEqual(Array.from(f.W.animation(f.n).weapons), []);
  assert.equal(f.e.hp, 964);
});

test('reduced motion preserves Waldo contact articulation while removing decorative movement', () => {
  const f = waldo('waldoGJ'); f.target(); fakeAtlas(f); f.c.focus = 100;
  f.C.special(f.n, 1); f.step(110);
  const regular = f.r.TechOpsNightMoves.sample(f.n);
  f.r.matchMedia = () => ({ matches: true });
  const before = plain(f.n), reduced = f.r.TechOpsNightMoves.sample(f.n);
  assert.equal(reduced.frame, regular.frame);
  assert.equal(reduced.contactIndex, regular.contactIndex);
  assert.equal(reduced.motion.extension, regular.motion.extension);
  for (const key of ['x', 'y', 'lean', 'turn']) assert.equal(reduced.motion[key], 0);
  assert.equal(reduced.motion.scaleX, 1); assert.equal(reduced.motion.scaleY, 1);
  assert.deepEqual(plain(f.n), before);
});
