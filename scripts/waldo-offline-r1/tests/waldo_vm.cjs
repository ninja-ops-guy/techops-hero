'use strict';

// Independent, timer-free fixture. This is a service integration test, not a
// substitute for the production Night physics loop or physical-device review.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const plain = value => JSON.parse(JSON.stringify(value));

function fixture(options = {}) {
  const directory = path.resolve(options.directory || path.join(__dirname, '..'));
  let wall = 1000;
  let currentDialog = null;
  let saves = 0;
  let inputResets = 0;
  const s = {
    meta: { campaignSentinel: 'unchanged', _standaloneMode: 'night' },
    day: 3, clock: 1100, inDialog: false, inBattle: false,
    paused: false, gameOver: false
  };
  const r = {
    console,
    S: s,
    performance: { now: () => wall },
    document: { hidden: false },
    matchMedia: () => ({ matches: false }),
    keys: {}, joy: { x: 0, y: 0 },
    save() { saves++; return true; },
    dlg(title, body, options) {
      currentDialog = { title, body, options };
      s.inDialog = true;
      return true;
    },
    closeDlg() { s.inDialog = false; },
    TechOpsNightInput: {
      reset() { inputResets++; },
      snapshot(keys) { return { ...keys }; }
    },
    fetch() { throw new Error('Unexpected network call in offline fixture'); },
    WebSocket: function () { throw new Error('Unexpected socket in offline fixture'); },
    setInterval() { throw new Error('Unexpected second simulation timer'); },
    setTimeout() { throw new Error('Unexpected wall-clock combat timer'); }
  };
  if (options.structuredClone !== false) r.structuredClone = structuredClone;
  r.globalThis = r;
  const context = vm.createContext(r);
  const load = name => vm.runInContext(fs.readFileSync(path.join(directory, name), 'utf8'), context, { filename: name });
  if (options.prototype) load('night_waldo_prototype.js');
  for (const name of ['night_combat.js', 'night_progression.js', 'night_combat_lab.js']) load(name);
  if (options.prototype && options.enable !== false) r.TechOpsWaldoPrototype.enableOffline();
  const n = {
    district: 'downtown', street: 2, x: 600, y: 396, w: 22, h: 34,
    hp: 63, cash: 25, kills: 4, face: 1, vx: 0, vy: 0, onGround: true,
    enemies: [], platforms: [], done: { originalStreet: true }
  };
  s.nightMode = n;
  const f = {
    r, s, n, context, directory, load,
    C: r.TechOpsNightCombat,
    P: r.TechOpsNightProgression,
    L: r.TechOpsCombatLab,
    W: r.TechOpsWaldoPrototype,
    get e() { return n.enemies[0]; },
    get c() { return r.TechOpsNightCombat.state(n); },
    get saves() { return saves; },
    get inputResets() { return inputResets; },
    dialog: () => currentDialog,
    wallAdvance(ms) { wall += ms; },
    step(ms, { keys = {}, quantum = 10, physics = false, after = false } = {}) {
      for (let left = ms; left > 0;) {
        const delta = Math.min(left, quantum);
        wall += delta;
        const paused = s.paused || s.inDialog || s.inBattle || s.gameOver || r.document.hidden;
        r.TechOpsNightCombat.tick(n, delta / 1000, keys);
        if (!paused && physics) for (const enemy of n.enemies) r.TechOpsNightCombat.stepEnemy(n, enemy, delta / 1000);
        if (after) r.TechOpsCombatLab.afterStep(n);
        left -= delta;
      }
    },
    close() { r.closeDlg(); },
    snapshot() { return plain({ n, meta: s.meta, clock: s.clock, saves }); },
    events(type) { return Array.from(f.c.events).filter(event => event.type === type); },
    damageEvents() { return Array.from(f.c.events).filter(event => Number.isFinite(event.damage)); },
    target({ x = n.x + 40, y = 396, hp = 1000, blocks = false } = {}) {
      const enemy = n.enemies[0];
      Object.assign(enemy, { x, y, hp, maxHp: hp, alive: true, blocks, spd: 0, dmg: 0, windup: 0, kb: 0 });
      delete enemy._nightCombat;
      return enemy;
    }
  };
  if (options.start !== false) {
    const ok = f.L.start(options.mode || 'training', options.actor || 'mike', options.opponent || 'hunter', options.special);
    if (!ok) throw new Error('Fixture could not enter the requested Combat Lab session');
  }
  return f;
}

module.exports = { fixture, plain };
