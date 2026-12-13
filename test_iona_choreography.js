'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');

const binding = {runId: 'iona-motion', profileId: 'test'};
let calm = false;
const r = {
  S: {meta: {seeWorldLink: binding}},
  TechOpsLinked: {mission: () => ({actor: 'iona', district: 'industrial', ...binding}), health: () => ({selected: true})},
  matchMedia: () => ({get matches() { return calm; }}),
  Image: class {
    set src(value) {
      this.source = value;
      const cycle = value.includes('bicycle');
      this.naturalWidth = cycle ? 1254 : 1536;
      this.naturalHeight = cycle ? 1254 : 1024;
      this.complete = true;
    }
  }
};
for (const file of ['night_combat.js', 'night_move_atlas.js', 'night_move_visuals.js', 'iona_nightwalker.js']) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), r);
}
const combat = r.TechOpsNightCombat, art = r.TechOpsIonaNightwalker;
function fixture(onGround) {
  const n = r.S.nightMode = {district: 'industrial', x: 300, y: 250, w: 22, h: 34,
    hp: 100, vx: 0, vy: 0, face: 1, ifr: 0, dashT: 0, onGround, enemies: [], platforms: []};
  combat.state(n);
  return n;
}
function render(n, now = 0) {
  const calls = [], before = JSON.stringify(n);
  const ctx = new Proxy({}, {
    get: (_, name) => (...args) => calls.push([name, ...args]),
    set: (_, key, value) => { calls.push([key, value]); return true; }
  });
  assert.ok(art.draw(ctx, n, 0, 0, now, 75));
  assert.equal(JSON.stringify(n), before);
  assert.ok(calls.flat().every(v => typeof v !== 'number' || Number.isFinite(v)));
  return calls;
}

// Use the real three-hit cap, including a launch with two air hits already spent.
for (const spent of [0, 2]) {
  const n = fixture(false);
  const enemy = {x: 250, y: 250, w: 22, h: 34, hp: 100, alive: true};
  n.enemies.push(enemy);
  combat.target(n, {}, false, combat.MOVES.air);
  Object.assign(enemy._nightCombat, {air: true, airHits: spent});
  n.face = -1;
  assert.ok(combat.kick(n, {w: true}));
  n.face = 1;
  const beats = combat.MOVES['bicycle-kick'].contacts;
  for (const [i, at] of beats.entries()) {
    while (n._nightCombat.time < at - 5) combat.tick(n, .005, {});
    assert.equal(art.sample(n).cell, 0, 'knee folds before every extension');
    combat.tick(n, .005, {});
    const pose = art.sample(n);
    assert.equal(pose.cell, i + spent < 3 ? i + 1 : 0);
    assert.equal(enemy._nightCombat.airHits, Math.min(3, i + spent + 1));
    assert.equal(pose.face, -1);
    const calls = render(n);
    assert.ok(calls.some(([name, x]) => name === 'scale' && x === -1));
    assert.ok(calls.some(([name, im]) => name === 'drawImage' && im.source === art.BICYCLE_SRC));
  }
  r.S.paused = true;
  n.ifr = 1;
  const frozen = render(n);
  combat.tick(n, .05, {});
  assert.deepEqual(render(n, 80), frozen, 'pause freezes articulation and invulnerability flash');
  r.S.paused = false;
}

const {jab, cross, uppercut, launcher, kick, block} = art.CELLS;
for (const [kind, expected] of [['iona-flurry', [jab, cross, uppercut]], ['iona-burst', [jab, cross, jab]]]) {
  const n = fixture(true), c = n._nightCombat, move = combat.MOVES[kind];
  c.attack = {kind, at: 0, face: 1, windup: move.windup, duration: move.recovery * .85};
  for (const [i, at] of move.contacts.entries()) {
    c.time = at - 1;
    assert.equal(art.sample(n).cell, block);
    c.time = at;
    assert.equal(art.sample(n).cell, expected[i]);
  }
  c.time = c.attack.duration - 1;
  assert.equal(art.sample(n).cell, block);
}
{
  const n = fixture(true), c = n._nightCombat;
  combat.kick(n, {});
  const {windup, duration} = c.attack;
  const cells = [0, windup - 1, windup, windup + 90, duration - 1].map(at => {
    c.time = at;
    return art.sample(n).cell;
  });
  assert.deepEqual(cells, [block, launcher, kick, launcher, block]);
}
{
  const n = fixture(false);
  n.flip = 8;
  assert.ok(render(n).some(([name, radians]) => name === 'rotate' && Math.abs(radians - Math.PI) < .1));
  calm = true;
  assert.ok(!render(n).some(([name]) => name === 'rotate'));
  calm = false;
  n.flip = 0;
  n.onGround = true;
  combat.landed(n, 9);
  n._nightCombat.time = 55;
  assert.equal(art.sample(n).cell, block);
  n._nightCombat.time = 150;
  assert.equal(art.sample(n).cell, art.CELLS.idle);
}
console.log('Iona contact choreography, mirrored kicks, double jump, landing, pause and reduced motion: PASS');
