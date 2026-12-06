/* The Cylinder. World coordinates use tiles, seconds, radians and feet-at-floor height. */
(function (root, factory) {
  'use strict';
  const world = factory(typeof module === 'object' && module.exports ? require('./safehouse_arms.js') : root.TechOpsSafehouseArms);
  if (typeof module === 'object' && module.exports) module.exports = world;
  if (root) root.TechOpsChorusWorld = world;
})(typeof globalThis === 'object' ? globalThis : null, function (arms) {
  'use strict';
  const map = Object.freeze([
    '#################',
    '#....#..........#',
    '#....#..###.....#',
    '#....#....#.....#',
    '#....#....v.....#',
    '#....#....#.....#',
    '#.........m.....#',
    '#....#..###.mm..#',
    '#....#......mm..#',
    '#....#..###.....#',
    '#....#..........#',
    '#....#..........#',
    '#################'
  ]);
  const door = { x: 5.5, y: 6.5, label: 'Push-bar door', kind: 'door' };
  const counter = { x: 2.5, y: 4.5, label: 'Supply counter', kind: 'supply' };
  const rack = {x: 2.5, y: 7.5, label: 'Browse standard weapons', kind: 'arms'};
  const storeSite = 'simulacrum';
  const escape = { x: 2.5, y: 1.5, label: 'Service exit', kind: 'escape' };
  const clues = [
    { id: 'clock', x: 2.5, y: 2.5, label: 'Stopped clock', after: 1, note: 'The clock showed the same minute before the alarm.' },
    { id: 'stock', x: 3.5, y: 9.5, label: 'Reset shelf', after: 2, note: 'The scratched tin has returned to the same place.' },
    { id: 'closer', x: 4.5, y: 7.5, label: 'Repeating door chime', after: 3, note: 'The chime sounds before the push bar moves.' },
    { id: 'feed', x: 7.5, y: 3.5, label: 'Loop monitor', after: 4, note: 'The service exit is open for one frame in every loop.' }
  ];
  const station = (x, y, label, verb) => ({ x, y, label, verb, kind: 'objective' });
  const missions = [
    { title: 'Restore', actions: [station(13.5, 4.5, 'Relay cabinet', 'Restore the relay')] },
    { title: 'Recover', actions: [station(14.5, 9.5, 'Waiting partner', 'Reach your partner')] },
    { title: 'Receive', actions: [station(7.5, 10.5, 'Receiving station', 'Open the receiving station')], hold: 5 },
    { title: 'Interrupt', actions: [station(13.5, 2.5, 'Loop transmitter', 'Interrupt the false signal'), station(6.5, 3.5, 'Local receiver', 'Verify the local signal')] },
    { title: 'Hold', actions: [station(13.5, 6.5, 'Return relay', 'Open the return route')], hold: 8 }
  ];
  const spawns = [[14.5, 1.5], [15.5, 10.5], [7.5, 1.5], [7.5, 11.5]];
  const radius = 0.17;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const copy = value => JSON.parse(JSON.stringify(value));
  const tileAt = (x, y) => (map[Math.floor(y)] || '')[Math.floor(x)] || '#';
  const wallHeight = tile => tile === '#' ? 2.3 : tile === 'm' ? 1 : tile === 'v' ? 0.55 : 0;
  const mission = s => missions[(Math.max(1, s.round) - 1) % missions.length];
  const known = s => new Set(s.puzzle);
  const validClues = items => Array.isArray(items) && items.length <= clues.length && items.every(id => clues.some(c => c.id === id)) && new Set(items).size === items.length;
  const inRange = (a, b, range = 1.18) => length(a, b) <= range;
  function change(s, message) {
    s.revision++;
    s.message = message;
  }
  function fresh(puzzle = [], previous) {
    const session = {
      version: 1, phase: 'safehouse', round: 0, completed: 0, revision: 0, elapsed: 0,
      budget: previous?.budget ?? 80, meta: previous?.meta || {},
      player: { x: 4.45, y: 6.5, angle: 0, z: 0, vz: 0, health: 100, ammo: 22, stamina: 100, traverse: null },
      ally: { x: 3.5, y: 6.5, health: 100, state: 'following', active: true, cooldown: 0 },
      enemies: [], hits: 0, salvage: 0, puzzle: puzzle.slice(), stage: 0,
      hold: 0, spawnIn: 0, remaining: 0, serial: 0, fireIn: 0, flash: 0,
      message: 'The push-bar door leads back into the street.', input: { jump: false, interact: false }
    };
    arms.beginVisit(session, storeSite, () => true);
    return session;
  }
  function validActor(actor) {
    return actor && Number.isFinite(actor.x) && Number.isFinite(actor.y) && tileAt(actor.x, actor.y) !== '#'
      && Number.isFinite(actor.health) && actor.health >= 0 && actor.health <= 100;
  }
  function boundedNumber(obj, key, min, max) {
    return Number.isFinite(obj[key]) && obj[key] >= min && obj[key] <= max;
  }
  function isValidSnapshot(saved) {
    if (!saved || saved.version !== 1 || !['safehouse', 'round', 'down', 'escaped'].includes(saved.phase)) return false;
    if (saved.budget !== undefined && (!Number.isSafeInteger(saved.budget) || saved.budget < 0)) return false;
    if (saved.meta !== undefined && (!saved.meta || typeof saved.meta !== 'object' || Array.isArray(saved.meta))) return false;
    if (!arms.valid(saved)) return false;
    if (saved.meta?.safehouseArms && (saved.phase === 'safehouse' ? arms.visit(saved)?.site !== storeSite : !!arms.visit(saved))) return false;
    if (!validActor(saved.player) || !validActor(saved.ally) || !validClues(saved.puzzle) || !Array.isArray(saved.enemies) || saved.enemies.length > 12) return false;
    if (saved.enemies.some(e => !validActor(e) || !['pursuer', 'binder'].includes(e.kind) || !Number.isSafeInteger(e.id) || !boundedNumber(e, 'cooldown', 0, 10))) return false;
    if (!['following', 'pinned', 'down', 'waiting'].includes(saved.ally.state) || !boundedNumber(saved.ally, 'cooldown', 0, 10)) return false;
    if (!['completed', 'round', 'stage', 'salvage', 'hits', 'serial', 'remaining', 'revision'].every(k => Number.isSafeInteger(saved[k]) && saved[k] >= 0)) return false;
    if (saved.completed > saved.round || saved.round > saved.completed + 1 || (saved.phase === 'round' && saved.completed === saved.round) || saved.stage > mission(saved).actions.length) return false;
    if (!['hold', 'elapsed', 'fireIn', 'flash', 'spawnIn'].every(k => Number.isFinite(saved[k]) && saved[k] >= 0)) return false;
    if (!boundedNumber(saved.player, 'health', 0, 100) || !boundedNumber(saved.player, 'stamina', 0, 100) || !boundedNumber(saved.player, 'ammo', 0, 99)
      || !boundedNumber(saved.player, 'z', 0, 2.5) || !boundedNumber(saved.player, 'vz', -12, 7) || !Number.isFinite(saved.player.angle)) return false;
    if (typeof saved.message !== 'string' || typeof saved.ally.active !== 'boolean') return false;
    if (saved.phase === 'escaped' && (saved.completed < 5 || saved.puzzle.length !== clues.length)) return false;
    if ((saved.phase === 'safehouse' || saved.phase === 'escaped') && saved.completed !== saved.round) return false;
    if (saved.player.traverse != null || !walkable(saved.ally.x, saved.ally.y, 0)) return false;
    if (saved.enemies.some(e => !walkable(e.x, e.y, 0) || typeof e.pin !== 'boolean')) return false;
    const p = saved.player;
    // Allow a legacy checkpoint just past the platform edge to regain its footing.
    // A falling or jumping player above open ground keeps their original velocity.
    if (wallHeight(tileAt(p.x, p.y)) > p.z + 0.025 || !walkable(p.x, p.y, Math.max(p.z, supportHeight(p.x, p.y)))) return false;
    return true;
  }
  function create(saved) {
    if (!isValidSnapshot(saved)) return fresh();
    const result = copy(saved);
    result.budget ??= 80;
    result.meta ??= {};
    if (result.phase === 'safehouse' && !arms.visit(result)) arms.beginVisit(result, storeSite, () => true);
    result.input = { jump: false, interact: false };
    result.player.traverse = null;
    return result;
  }
  function snapshot(s) {
    const result = copy(s);
    // Parkour checkpoints resume at the last stable foothold, never inside a blocker.
    const action = s.player.traverse;
    if (action) Object.assign(result.player, { x: action.fromX, y: action.fromY, z: action.fromZ, vz: 0, traverse: null });
    result.input = { jump: false, interact: false };
    return result;
  }
  function supportHeight(x, y) {
    // Keep the feet supported until the same footprint used by lateral collision clears the ledge.
    let floor = 0;
    for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
      const tile = tileAt(x + dx, y + dy);
      if (tile !== '#') floor = Math.max(floor, wallHeight(tile));
    }
    return floor;
  }
  function walkable(x, y, z) {
    for (const dx of [-radius, radius]) for (const dy of [-radius, radius]) {
      const tile = tileAt(x + dx, y + dy);
      if (tile === '#' || wallHeight(tile) > z + 0.025) return false;
    }
    return true;
  }
  function move(actor, dx, dy, z) {
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.075));
    for (let n = 0; n < count; n++) {
      const x = actor.x + dx / count;
      if (walkable(x, actor.y, z)) actor.x = x;
      const y = actor.y + dy / count;
      if (walkable(actor.x, y, z)) actor.y = y;
    }
  }
  function clearSight(a, b, eye = 0.8) {
    const n = Math.ceil(length(a, b) / 0.1);
    for (let i = 1; i < n; i++) {
      const t = i / n;
      if (wallHeight(tileAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) >= eye) return false;
    }
    return true;
  }
  function beginJump(s) {
    const p = s.player;
    if (p.z > supportHeight(p.x, p.y) + 0.04 || p.vz > 0.02) return;
    const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
    // A deliberate approach to a marked ledge takes priority over an ordinary jump.
    const cx = Math.abs(dx) >= Math.abs(dy) ? Math.sign(dx) : 0;
    const cy = cx === 0 ? Math.sign(dy) : 0;
    const tx = Math.floor(p.x + cx * 0.86), ty = Math.floor(p.y + cy * 0.86);
    const tile = tileAt(tx, ty);
    if (p.z < 0.05 && (tile === 'v' || tile === 'm')) {
      const landingX = tx + 0.5 + (tile === 'v' ? cx : 0);
      const landingY = ty + 0.5 + (tile === 'v' ? cy : 0);
      const height = tile === 'v' ? 0 : 1;
      let clear = walkable(landingX, landingY, height);
      const samples = Math.ceil(Math.hypot(landingX - p.x, landingY - p.y) / 0.07);
      for (let i = 0; clear && i <= samples; i++) {
        const t = i / samples;
        clear = walkable(p.x + (landingX - p.x) * t, p.y + (landingY - p.y) * t, wallHeight(tile));
      }
      if (clear) {
        p.traverse = { fromX: p.x, fromY: p.y, fromZ: p.z, toX: landingX, toY: landingY, toZ: height, time: 0, duration: tile === 'v' ? 0.46 : 0.57 };
        change(s, tile === 'v' ? 'Vaulted the barrier.' : 'Mantled the service ledge.');
        return;
      }
    }
    p.vz = 3.5;
  }
  function updatePlayer(s, input, dt) {
    const p = s.player;
    p.angle = (p.angle + clamp(Number(input.turn) || 0, -12, 12) * dt) % (2 * Math.PI);
    if (p.traverse) {
      const a = p.traverse;
      a.time += dt;
      const t = Math.min(1, a.time / a.duration);
      p.x = a.fromX + (a.toX - a.fromX) * t;
      p.y = a.fromY + (a.toY - a.fromY) * t;
      p.z = a.fromZ + (a.toZ - a.fromZ) * t + Math.sin(t * Math.PI) * 0.68;
      if (t === 1) { p.traverse = null; p.vz = 0; }
      return;
    }
    const forward = clamp(Number(input.forward) || 0, -1, 1), strafe = clamp(Number(input.strafe) || 0, -1, 1);
    const moving = Math.hypot(forward, strafe);
    const sprint = moving > 0.1 && input.sprint && p.stamina >= 1;
    p.stamina = clamp(p.stamina + (sprint ? -18 : 12) * dt, 0, 100);
    const speed = (sprint ? 3.8 : 2.45) * dt / Math.max(1, moving);
    move(p, (Math.cos(p.angle) * forward - Math.sin(p.angle) * strafe) * speed,
      (Math.sin(p.angle) * forward + Math.cos(p.angle) * strafe) * speed, p.z);
    const floor = supportHeight(p.x, p.y);
    p.vz -= 8.5 * dt;
    p.z = Math.max(floor, p.z + p.vz * dt);
    if (p.z === floor) p.vz = 0;
  }
  function readyReturn(s) {
    return s.stage >= mission(s).actions.length && s.hold <= 0;
  }
  function markers(s) {
    if (s.phase === 'escaped' || s.phase === 'down') return [];
    const result = clues.filter(c => s.completed >= c.after && !known(s).has(c.id))
      .map(c => ({ ...c, label: c.label, kind: 'clue', active: false }));
    if (s.phase === 'safehouse') {
      result.push({ ...door, label: 'Open door for round ' + (s.completed + 1), active: true }, { ...counter, active: false }, { ...rack, active: false });
      if (s.completed >= 5 && s.puzzle.length === clues.length) result.push({ ...escape, active: true });
    } else {
      const current = mission(s);
      if (s.stage < current.actions.length) result.push({ ...current.actions[s.stage], active: true });
      else if (s.hold > 0) result.push({ ...current.actions[current.actions.length - 1], label: 'Hold this station', active: true });
      else result.push({ ...door, label: 'Return to The Cylinder', active: true });
    }
    return result;
  }
  function objective(s) {
    if (s.phase === 'down') return 'The street resets. Retry the run with your remembered clues.';
    if (s.phase === 'escaped') return 'You escaped the simulacrum.';
    if (s.phase === 'safehouse') return s.completed >= 5 && s.puzzle.length === clues.length ? 'Take the service exit, or use the push bar to stay for another round.'
      : s.completed >= 5 ? 'Investigate the four repeating details, or open the push-bar door for another round.' : 'Browse the weapon rack or check supplies, then open the push-bar door for round ' + (s.completed + 1) + '.';
    const m = mission(s);
    if (s.stage < m.actions.length) return m.actions[s.stage].verb + '.';
    if (s.hold > 0) return 'Stay close to the station: ' + Math.ceil(s.hold) + 's.';
    return 'Bring your partner to the push-bar door and get inside.';
  }
  function nearestUse(s) {
    const items = markers(s).filter(m => inRange(s.player, m) && clearSight(s.player, m));
    if (s.phase === 'round' && ['pinned', 'down'].includes(s.ally.state) && inRange(s.player, s.ally) && clearSight(s.player, s.ally)) return { kind: 'help', label: 'Help your partner' };
    return items.sort((a, b) => length(s.player, a) - length(s.player, b))[0];
  }
  function prompt(s) {
    if (s.phase === 'down') return 'Interact to retry';
    if (s.phase === 'escaped') return 'Interact to begin a new loop';
    const item = nearestUse(s);
    if (!item) return '';
    if (item.kind === 'supply') return s.salvage >= 2 ? 'Trade 2 salvage for medical supplies and ammo' : 'Supplies cost 2 salvage';
    if (item.kind === 'clue') return 'Inspect ' + item.label.toLowerCase();
    return item.verb || item.label;
  }
  function atRack(s) {
    return s.phase === 'safehouse' && nearestUse(s)?.kind === 'arms';
  }
  function weaponStats(item) {
    // The FPS uses tiles and an enemy health scale separate from the street brawler.
    if (!item) return {damage:44, recovery:.32, reach:12};
    // A pistol trades some impact for a quicker second shot than the starter.
    const recoveryMs = item.family === 'pistol' ? Math.round(item.cooldown * .7) : item.cooldown;
    return {damage:item.damage * 3, recovery:recoveryMs / 1000, reach:item.reach / 20};
  }
  const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const width = map[0].length;
  const fields = new Map();
  function floorField(target) {
    let tx = Math.floor(target.x), ty = Math.floor(target.y);
    // Partners and infected use the ordinary path around parkour shortcuts.
    if (tileAt(tx, ty) !== '.') {
      // Choose the closest reachable neighboring floor by actual center distance.
      const nearby = [];
      const ox = Math.floor(target.x), oy = Math.floor(target.y);
      for (let y = oy - 2; y <= oy + 2; y++) for (let x = ox - 2; x <= ox + 2; x++) {
        if (tileAt(x, y) === '.') nearby.push({ x, y, d: Math.hypot(target.x - x - 0.5, target.y - y - 0.5) });
      }
      nearby.sort((a, b) => a.d - b.d);
      if (nearby.length) { tx = nearby[0].x; ty = nearby[0].y; }
    }
    const key = ty * width + tx;
    if (fields.has(key)) return fields.get(key);
    const field = new Int16Array(width * map.length).fill(-1);
    const queue = [key];
    field[key] = 0;
    for (let i = 0; i < queue.length; i++) {
      const cell = queue[i], x = cell % width, y = Math.floor(cell / width);
      for (const [dx, dy] of neighbors) {
        const nx = x + dx, ny = y + dy, next = ny * width + nx;
        if (tileAt(nx, ny) !== '.' || field[next] !== -1) continue;
        field[next] = field[cell] + 1;
        queue.push(next);
      }
    }
    fields.set(key, field);
    return field;
  }
  function seek(actor, target, speed, dt, stop) {
    if (length(actor, target) <= stop) return;
    const field = floorField(target), x = Math.floor(actor.x), y = Math.floor(actor.y);
    let waypoint = { x: x + 0.5, y: y + 0.5 };
    const current = field[y * width + x];
    if (current === 0 && tileAt(target.x, target.y) === '.') waypoint = target;
    if (current > 0) {
      for (const [dx, dy] of neighbors) {
        if (field[(y + dy) * width + x + dx] === current - 1) {
          // Recenter before turning through a one-tile corner.
          if ((dx && Math.abs(actor.y - waypoint.y) < 0.22) || (dy && Math.abs(actor.x - waypoint.x) < 0.22)) {
            waypoint = { x: x + dx + 0.5, y: y + dy + 0.5 };
          }
          break;
        }
      }
    }
    const distance = length(actor, waypoint);
    if (distance < 0.005) return;
    const factor = Math.min(1, speed * dt / distance);
    move(actor, (waypoint.x - actor.x) * factor, (waypoint.y - actor.y) * factor, 0);
  }
  function shoot(s) {
    if (s.phase !== 'round' || s.fireIn > 0 || s.player.ammo <= 0 || s.player.traverse) return;
    const stats = weaponStats(arms.equipped(s));
    s.fireIn = stats.recovery;
    s.flash = 0.10;
    s.player.ammo--;
    const p = s.player, dx = Math.cos(p.angle), dy = Math.sin(p.angle);
    const targets = s.enemies.filter(e => {
      const x = e.x - p.x, y = e.y - p.y;
      const along = x * dx + y * dy;
      return along > 0 && along <= stats.reach && Math.abs(x * dy - y * dx) < 0.36 && clearSight(p, e, 0.8);
    }).sort((a, b) => length(p, a) - length(p, b));
    if (targets.length) {
      targets[0].health = Math.max(0, targets[0].health - stats.damage);
      s.hits++;
    }
  }
  function startRound(s) {
    arms.endVisit(s, storeSite, () => true);
    s.phase = 'round';
    s.round = s.completed + 1;
    s.stage = 0; s.hold = 0; s.elapsed = 0; s.spawnIn = 2.8;
    s.remaining = Math.min(19, 2 + s.round * 2);
    s.enemies = [];
    Object.assign(s.ally, { x: 4.2, y: 6.5, health: 100, state: 'following', cooldown: 0 });
    if (mission(s) === missions[1]) {
      const dest = mission(s).actions[0];
      Object.assign(s.ally, { x: dest.x, y: dest.y, state: 'waiting' });
    }
    change(s, 'Round ' + s.round + ' · ' + mission(s).title);
  }
  function interact(s) {
    if (s.phase === 'down' || s.phase === 'escaped') {
      const stored = s.puzzle.slice(), revision = s.revision;
      Object.assign(s, fresh(stored, s), { revision });
      change(s, 'Back at the counter. The details you remember are still here.');
      return;
    }
    const item = nearestUse(s);
    if (!item) return;
    if (item.kind === 'help') {
      s.ally.state = 'following'; s.ally.health = Math.max(55, s.ally.health);
      for (const e of s.enemies) if (e.pin) { e.pin = false; e.cooldown = 3; }
      change(s, 'Your partner is back on their feet.');
    } else if (item.kind === 'clue') {
      s.puzzle.push(item.id); change(s, item.note);
    } else if (item.kind === 'escape') {
      arms.endVisit(s, storeSite, () => true);
      s.phase = 'escaped'; change(s, 'The chime repeats. This time you take the service exit.');
    } else if (item.kind === 'supply') {
      if (s.salvage < 2) return;
      if (s.player.health >= 100 && s.player.ammo >= 45) { s.message = 'Your supplies are full.'; return; }
      s.salvage -= 2;
      s.player.health = Math.min(100, s.player.health + 35);
      s.player.ammo = Math.min(60, s.player.ammo + 16);
      change(s, 'Medical supplies and ammunition restocked.');
    } else if (item.kind === 'door') {
      if (s.phase === 'safehouse') { startRound(s); return; }
      if (!readyReturn(s)) return;
      if (s.ally.state !== 'following' || !inRange(s.ally, door, 2.15) || !clearSight(s.ally, door)) {
        s.message = 'Wait for your partner at the push bar.';
        return;
      }
      s.completed = s.round; s.phase = 'safehouse'; s.enemies = []; s.remaining = 0;
      s.budget += 25;
      arms.beginVisit(s, storeSite, () => true);
      s.salvage += 2; s.player.ammo = Math.max(12, s.player.ammo);
      Object.assign(s.player, { x: 4.45, y: 6.5, angle: Math.PI, z: 0, vz: 0, traverse: null });
      Object.assign(s.ally, { x: 3.5, y: 6.5, state: 'following' });
      change(s, 'Round ' + s.completed + ' survived. +$25 weapon credit. The shop clock is still stopped.');
    } else if (item.kind === 'objective') {
      const m = mission(s);
      if (s.stage >= m.actions.length) return;
      s.stage++;
      if (s.ally.state === 'waiting' && m === missions[1]) s.ally.state = 'following';
      if (s.stage === m.actions.length) s.hold = m.hold || 0;
      change(s, s.hold ? 'Keep the station occupied until the signal comes through.' : 'Signal acknowledged. ' + objective(s));
    }
  }
  function spawn(s) {
    if (s.remaining <= 0 || s.enemies.length >= 7) return;
    const options = spawns.filter(([x, y]) => Math.hypot(x - s.player.x, y - s.player.y) >= 3);
    const [x, y] = options[s.serial % options.length] || spawns[0];
    s.serial++; s.remaining--;
    const kind = s.round >= 2 && s.serial % 3 === 0 ? 'binder' : 'pursuer';
    s.enemies.push({ id: s.serial, kind, x, y, health: kind === 'binder' ? 86 : 64, cooldown: 1, pin: false });
    s.spawnIn = Math.max(2.6, 6.2 - s.round * 0.4);
  }
  function alliesAndEnemies(s, dt) {
    const a = s.ally;
    if (a.state === 'following') {
      seek(a, s.player, 2.15, dt, 0.8);
      a.cooldown = Math.max(0, a.cooldown - dt);
      if (!a.cooldown) {
        const threat = s.enemies.filter(e => e.health > 0 && inRange(a, e, 4.75) && clearSight(a, e)).sort((x, y) => length(a, x) - length(a, y))[0];
        if (threat) { threat.health = Math.max(0, threat.health - 22); a.cooldown = 1.25; }
      }
    }
    for (const e of s.enemies) {
      if (e.health <= 0) continue;
      e.cooldown = Math.max(0, e.cooldown - dt);
      if (e.pin && a.state === 'pinned') {
        if (e.cooldown === 0) { a.health = Math.max(0, a.health - 5); e.cooldown = 1.2; }
        if (a.health === 0) { a.state = 'down'; e.pin = false; change(s, 'Your partner needs help getting up.'); }
        continue;
      }
      const pursuesAlly = e.kind === 'binder' && a.state === 'following' && inRange(a, e, 5);
      const target = pursuesAlly ? a : s.player;
      seek(e, target, e.kind === 'binder' ? 1.55 : 1.05 + Math.min(0.45, s.round * 0.04), dt, 0.45);
      if (e.cooldown || !inRange(e, target, 0.78) || !clearSight(e, target) || (target === s.player && s.player.z > 0.85)) continue;
      if (pursuesAlly) { e.pin = true; a.state = 'pinned'; change(s, 'A binder has your partner. Interrupt it or get close and help.'); }
      else { s.player.health = Math.max(0, s.player.health - 7); }
      e.cooldown = 1.15;
    }
    const dead = s.enemies.filter(e => e.health <= 0);
    s.salvage += dead.length;
    s.enemies = s.enemies.filter(e => e.health > 0);
    if (a.state === 'pinned' && !s.enemies.some(e => e.pin)) {
      a.state = 'following'; change(s, 'Your partner broke free.');
    }
    if (s.player.health === 0) { s.phase = 'down'; change(s, 'Everything in the street starts repeating.'); }
  }
  function step(s, input = {}, seconds = 0) {
    if (!Number.isFinite(seconds) || seconds <= 0) return s;
    const weapon = input.fire && arms.equipped(s);
    const repeatFire = !weapon || weapon.family === 'smg' || weapon.family === 'hmg';
    let firstFire = !!input.fire && !s.input.fire;
    if (input.interact && !s.input.interact) interact(s);
    if (input.jump && !s.input.jump && (s.phase === 'round' || s.phase === 'safehouse') && !s.player.traverse) beginJump(s);
    s.input = { jump: !!input.jump, interact: !!input.interact, fire: !!input.fire };
    if (s.phase === 'down' || s.phase === 'escaped') return s;
    let remaining = Math.min(seconds, 0.25);
    while (remaining > 0.000001) {
      const dt = Math.min(remaining, 1 / 30); remaining -= dt;
      updatePlayer(s, input, dt);
      s.flash = Math.max(0, s.flash - dt);
      s.fireIn = Math.max(0, s.fireIn - dt);
      if (s.phase !== 'round') continue;
      s.elapsed += dt;
      s.spawnIn = Math.max(0, s.spawnIn - dt);
      if (!s.spawnIn) spawn(s);
      if (input.fire && (firstFire || repeatFire)) shoot(s);
      firstFire = false;
      alliesAndEnemies(s, dt);
      if (s.phase === 'down') break;
      if (s.hold > 0) {
        const actions = mission(s).actions, marker = actions[actions.length - 1];
        if (inRange(s.player, marker, 1.55) && clearSight(s.player, marker)) {
          s.hold = Math.max(0, s.hold - dt);
          if (!s.hold) change(s, 'The receiver answered. Return to the shop together.');
        }
      }
    }
    return s;
  }
  return { map, tileAt, wallHeight, create, snapshot, isValidSnapshot, step, markers, objective, prompt, atRack, weaponStats };
});
