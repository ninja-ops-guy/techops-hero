'use strict';
const privateTransport = require('./private-transport.cjs');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const sim = require('./simulation.cjs');
const advanced = require('./advanced-simulation.js');
const { BUTTONS } = require('./advanced-input.js');
const transport = require('./advanced-transport.cjs');
const ACTIONS = new Set(['create', 'join', 'poll', 'input', 'ready', 'leave']);
const EDGE_KEYS = ['jump', 'punch', 'kick', 'dash'];
const DEFAULT_LIMITS = {
  request: { capacity: 300, windowMs: 1000 },
  create: { capacity: 8, windowMs: 10000 },
  join: { capacity: 30, windowMs: 10000 },
  session: { capacity: 180, windowMs: 1000 }
};
// Expose only the selected sprite bytes and scenery, never campaign source or a directory.
function advancedImages() {
  const read = filename => fs.readFileSync(path.join(__dirname, '..', filename));
  const parts = Array.from({ length: 12 }, (_, index) => {
    const payload = read('felicia_p' + (index + 1) + '.js').toString('utf8');
    const match = payload.match(/const FEL_B64_(\d+) = "([A-Za-z0-9+/=]+)"/);
    if (!match || Number(match[1]) !== index + 1) throw new Error('Invalid Felicia sprite payload');
    return match[2];
  });
  return new Map([
    ['/pier.webp', read('assets/visual-combat/longwharf.webp')],
    ['/mike.png', read('assets/visual-combat/mike-moves.png')],
    ['/iona.webp', read('assets/iona-nightwalker/iona-band-v1.webp')],
    ['/felicia.png', Buffer.from(parts.join(''), 'base64')]
  ]);
}
function start({ port = 4260, host = '127.0.0.1', allowedOrigins,
  now = Date.now, terminalTtlMs = 10000, disconnectMs = 10000,
  roomIdleMs = 120000, inputStaleMs = 250, rateLimits = {}, advancedCombat = false, privateTLS = null } = {}) {
  const loopback = ['127.0.0.1', 'localhost', '::1'].includes(host);
  if (privateTLS && (!advancedCombat || allowedOrigins)) throw Error('Private TLS requires a dedicated Arena origin');
  const listen = privateTLS ? privateTransport.listener(host,privateTLS) : http.createServer;
  if (!privateTLS && !loopback && !allowedOrigins?.length) {
    throw new Error('Non-loopback Arena requires explicit allowedOrigins; public hosting is not qualified.');
  }
  if (advancedCombat && !privateTLS && !loopback) throw new Error('Advanced combat is restricted to local review.');
  const configuredOrigins = allowedOrigins?.map(value => {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) throw new Error('Invalid Arena origin');
    return url.origin;
  });
  const limits = Object.fromEntries(Object.entries(DEFAULT_LIMITS).map(([key, value]) =>
    [key, { ...value, ...rateLimits[key] }]));
  for (const limit of Object.values(limits)) {
    if (!Number.isSafeInteger(limit.capacity) || limit.capacity < 1 ||
        !Number.isSafeInteger(limit.windowMs) || limit.windowMs < 1) throw new Error('Invalid rate limit');
  }
  const rooms = new Map(), tokens = new Map(), sources = new Map();
  const images = advancedCombat ? advancedImages() : new Map();
  const json = (res, status, value) => {
    if (res.destroyed || res.writableEnded) return;
    if (res.headersSent) return res.destroy();
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff' });
    res.end(JSON.stringify(value));
  };
  function admitted(buckets, kind, time) {
    const limit = limits[kind];
    let bucket = buckets[kind];
    if (!bucket || time - bucket.start >= limit.windowMs) bucket = buckets[kind] = { start: time, count: 0 };
    return ++bucket.count <= limit.capacity;
  }
  function sourceFor(address, time) {
    for (const [key, value] of sources) if (time - value.seen > 120000) sources.delete(key);
    let source = sources.get(address);
    if (!source) {
      if (sources.size >= 256) return null;
      source = { seen: time, buckets: {} };
      sources.set(address, source);
    }
    source.seen = time;
    return source;
  }
  function remove(code) {
    const room = rooms.get(code);
    if (room) for (const seat of room.seats) tokens.delete(seat.token);
    rooms.delete(code);
  }
  function end(room, reason, absent, time) {
    if (room.endedAt !== null || !room.state) return;
    room.endedAt = time;
    const matchComplete = room.state.phase === 'finished';
    const winner = matchComplete ? room.state.winner : (absent.length === 1 ? 1 - absent[0] : null);
    room.state.phase = 'disconnected';
    room.state.winner = winner;
    room.state.outcome = { reason, winner, ...(matchComplete ? { matchComplete: true } : {}) };
    for (let i = 0; i < room.seats.length; i++) {
      if (advancedCombat) {
        transport.clear(room.seats[i].channel);
        delete room.seats[i].handoff;
      }
      else sim.input(room.state, i, {});
    }
    room.votes.clear();
  }
  // Enforce deadlines at every action as well as on the timer. A stalled timer
  // must not let a late heartbeat refresh an already-expired match.
  function expireRoom(code, room, time) {
    if (room.endedAt !== null) {
      if (time - room.endedAt >= terminalTtlMs) remove(code);
      return true;
    }
    if (time - room.updated > roomIdleMs) { remove(code); return true; }
    if (room.state) {
      // Evaluate both prior contacts before applying either player's heartbeat.
      const absent = room.seats.flatMap((seat, slot) => time - seat.seen > disconnectMs ? [slot] : []);
      if (absent.length) { end(room, 'timeout', absent, time); return true; }
    }
    return false;
  }
  function snapshot(room, auth) {
    return { slot: auth.slot, code: auth.code, waiting: !room.state,
      ...(advancedCombat ? {protocol:2,rulesetId:advanced.RULESET_ID,ack:room.seats[auth.slot].channel.seq} : {}),
      state: room.state ? { tick: room.state.tick, phase: room.state.phase,
        remaining: room.state.remaining, roundTicks: room.state.roundTicks,
        round: room.state.round, scores: room.state.scores, winner: room.state.winner,
        ...(room.state.outcome ? { outcome: room.state.outcome } : {}),
        players: room.state.players.map(({ previous, input, buffer, buttons, lastPress, ...player }) => {
          if (advancedCombat) player.blocking = room.state.phase === 'fight' && !!(buttons & BUTTONS.block) &&
            !player.attack && room.state.tick >= player.stunUntil && room.state.tick >= player.slideUntil;
          return player;
        }) } : null,
      ready: room.votes.size };
  }
  const server = listen(async (req, res) => {
    try {
      // Pin both fields to operator configuration. Comparing Origin to the supplied
      // Host alone trusts two attacker-controlled values (including DNS rebinding).
      const actualPort = server.address().port;
      const device = privateTLS ? privateTransport.peer(req,host,actualPort) : null;
      if (privateTLS && !device) return json(res,403,{error:'Enrolled device and same origin required'});
      const origins = privateTLS ? [new URL('https://'+host+':'+actualPort).origin] : configuredOrigins || ['127.0.0.1', 'localhost', '[::1]'].map(h => `http://${h}:${actualPort}`);
      const hosts = origins.map(origin => new URL(origin).host);
      if (!hosts.includes(req.headers.host) || (req.headers.origin && !origins.includes(req.headers.origin))) {
        return json(res, 403, { error: 'Origin or host rejected' });
      }
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'GET' && images.has(url.pathname)) {
        res.writeHead(200, { 'Content-Type': url.pathname.endsWith('.png') ? 'image/png' : 'image/webp',
          'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Cross-Origin-Resource-Policy': 'same-origin' });
        return res.end(images.get(url.pathname));
      }
      const assets = { '/': 'index.html', '/client.js': 'client.js',
        '/input-contract.js': 'input-contract.js', '/simulation.cjs': 'simulation.cjs' };
      if (advancedCombat) Object.assign(assets, {'/':'advanced.html','/advanced-client.js':'advanced-client.js','/arena-view.js':'arena-view.js','/k-fighter.js':'k-fighter.js',
        '/advanced-input.js':'advanced-input.js','/advanced-moves.js':'advanced-moves.js','/advanced-simulation.js':'advanced-simulation.js'});
      if (req.method === 'GET' && Object.hasOwn(assets, url.pathname)) {
        const asset = fs.readFileSync(path.join(__dirname, assets[url.pathname]));
        res.writeHead(200, { 'Content-Type': url.pathname === '/' ? 'text/html' : 'text/javascript',
          'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
          'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
        return res.end(asset);
      }
      if (req.method !== 'POST' || url.pathname !== '/api') return json(res, 404, { error: 'Not found' });
      const receivedAt = now(), source = sourceFor(req.socket.remoteAddress, receivedAt);
      if (!source || !admitted(source.buckets, 'request', receivedAt)) return json(res, 429, { error: 'Request rate exceeded' });
      let size = 0;
      const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2048) return json(res, 413, { error: 'Request too large' });
        chunks.push(chunk);
      }
      const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!data || Array.isArray(data) || typeof data !== 'object' ||
          (!ACTIONS.has(data.action) && !(advancedCombat && data.action === 'resume'))) {
        return json(res, 400, { error: 'Unknown or invalid action' });
      }
      // Body parsing is asynchronous; authority uses the current action time.
      const time = now();
      if (data.action === 'create' || data.action === 'join') {
        if (advancedCombat && (data.protocol!==2||data.rulesetId!==advanced.RULESET_ID)) return json(res,409,{error:'Arena protocol mismatch'});
        if (!sim.ROSTER.includes(data.character)) return json(res, 400, { error: 'Choose a fighter' });
        if (!admitted(source.buckets, data.action, time)) return json(res, 429, { error: 'Room admission rate exceeded' });
        let code = data.code, room = rooms.get(code);
        if (data.action === 'join' && room) { expireRoom(code, room, time); room = rooms.get(code); }
        if (data.action === 'create') {
          // At most 32 rooms: reclaim expired capacity even if the timer stalled.
          for (const [existingCode, existingRoom] of rooms) expireRoom(existingCode, existingRoom, time);
          if (rooms.size >= 32) return json(res, 503, { error: 'Room limit reached' });
          do { code = crypto.randomBytes(4).toString('hex').toUpperCase(); } while (rooms.has(code));
          room = { seats: [], state: null, updated: time, endedAt: null, votes: new Set() };
          rooms.set(code, room);
        }
        if (!room || room.seats.length >= 2 || room.state) return json(res, 409, { error: 'Room unavailable' });
        // A waiting seat lives longer than an active one. Don't start a match
        // with a missing host who would forfeit on the very next tick.
        if (advancedCombat && room.seats.length === 1 && time - room.seats[0].seen > disconnectMs) {
          return json(res, 409, { error: 'Waiting for the host to reconnect. Try joining again.' });
        }
        if (device && room.seats.some(seat=>seat.device===device)) return json(res,409,{error:'Each player needs a different device certificate'});
        const token = crypto.randomBytes(24).toString('hex'), slot = room.seats.length;
        room.seats.push({ token, device, character: data.character, seen: time, seq: -1,
          lastInput: time, awaitingRelease: new Set(), buckets: {}, ...(advancedCombat?{channel:transport.create()}: {}) });
        tokens.set(token, { code, slot });
        room.updated = time;
        if (room.seats.length === 2) {
          if(advancedCombat){room.match=advanced.createMatch({schemaVersion:advanced.SCHEMA_VERSION,rulesetId:advanced.RULESET_ID,matchId:code,characters:room.seats.map(seat=>seat.character)});room.state=room.match.state;}
          else room.state = sim.create(room.seats.map(seat => seat.character));
        }
        return json(res, 200, { token, slot, code, ...(advancedCombat?{protocol:2,rulesetId:advanced.RULESET_ID}: {}) });
      }
      if (data.action === 'resume') {
        if (data.protocol !== 2 || data.rulesetId !== advanced.RULESET_ID) {
          return json(res, 409, { error: 'Arena protocol mismatch' });
        }
        if (![0, 1].includes(data.slot) || typeof data.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(data.nonce)) {
          return json(res, 400, { error: 'Invalid resume request' });
        }
        const room = rooms.get(data.code), seat = room?.seats[data.slot];
        // Keep one retry receipt per seat in case the browser lost the response.
        // Neither the old token nor the room code alone can replay the transfer.
        const retry = seat?.handoff && seat.handoff.token === data.token && seat.handoff.nonce === data.nonce;
        if (!seat || seat.device!==device || (!retry && seat.token !== data.token) || expireRoom(data.code, room, time)) {
          return json(res, 401, { error: 'Seat unavailable. Create or join another room.' });
        }
        if (!admitted(seat.buckets, 'session', time)) return json(res, 429, { error: 'Session rate exceeded' });
        const auth = tokens.get(seat.token);
        if (!retry) {
          const replacement = crypto.randomBytes(24).toString('hex');
          seat.handoff = { token: seat.token, nonce: data.nonce };
          tokens.delete(seat.token);
          seat.token = replacement;
          tokens.set(replacement, auth);
          transport.clear(seat.channel); // Drop queued intent but preserve the sequence floor.
          room.votes.delete(auth.slot); // A rematch always needs fresh consent from the returning player.
          seat.seen = room.updated = time;
        }
        return json(res, 200, { token: seat.token, ...snapshot(room, auth) });
      }
      const auth = tokens.get(data.token), room = auth && rooms.get(auth.code);
      if (!room || room.seats[auth.slot].device!==device) return json(res, 401, { error: 'Session expired. Create or join another room.' });
      expireRoom(auth.code, room, time);
      if (!rooms.has(auth.code) || !tokens.has(data.token)) {
        return json(res, 401, { error: 'Session expired. Create or join another room.' });
      }
      const seat = room.seats[auth.slot];
      if (!admitted(seat.buckets, 'session', time)) return json(res, 429, { error: 'Session rate exceeded' });
      delete seat.handoff; // First contact with the rotated token retires the retry receipt.
      if (data.action === 'leave') {
        tokens.delete(seat.token);
        if (!room.state) remove(auth.code);
        else end(room, 'leave', [auth.slot], time);
        return json(res, 200, { ok: true });
      }
      if (data.action === 'input') {
        if (!room.state || !['countdown', 'fight'].includes(room.state.phase)) {
          return json(res, 409, { error: 'Match is not accepting input' });
        }
        if(advancedCombat){
          const error=transport.accept(seat.channel,data,room.state.round,time,inputStaleMs);
          if(error)return json(res,error.status,{error:error.error});
        }else{
        if (!Number.isSafeInteger(data.seq) || data.seq <= seat.seq) return json(res, 409, { error: 'Stale input' });
        if (!data.keys || Array.isArray(data.keys) || typeof data.keys !== 'object' ||
            Object.keys(data.keys).some(key => !sim.KEYS.includes(key) || typeof data.keys[key] !== 'boolean')) {
          return json(res, 400, { error: 'Invalid input controls' });
        }
        const keys = { ...data.keys };
        for (const key of seat.awaitingRelease) {
          if (!keys[key]) seat.awaitingRelease.delete(key);
          else keys[key] = false;
        }
        seat.seq = data.seq;
        seat.lastInput = time;
        sim.input(room.state, auth.slot, keys);
        }
      }
      if (data.action === 'ready') {
        if (!room.state || !['round-over', 'finished'].includes(room.state.phase)) {
          return json(res, 409, { error: 'Round is not ready' });
        }
        if (advancedCombat && data.round !== room.state.round) return json(res, 409, { error: 'Arena round mismatch' });
        room.votes.add(auth.slot);
        if (room.votes.size === 2) {
          if(advancedCombat){
            if(room.state.phase==='finished'){
              // New namespace and monotonically increasing round reject old rematch input.
              room.match=advanced.createMatch({schemaVersion:advanced.SCHEMA_VERSION,rulesetId:advanced.RULESET_ID,matchId:crypto.randomBytes(12).toString('hex'),characters:room.state.characters});
              room.match.state.round=room.state.round+1;
            }else advanced.nextRound(room.match);
            room.state=room.match.state;room.events=[];room.seats.forEach(s=>transport.clear(s.channel));
          }else if (room.state.phase === 'finished') room.state = sim.create(room.state.characters);
          else sim.next(room.state);
          room.votes.clear();
        }
      }
      if (room.endedAt === null) { seat.seen = time; room.updated = time; }
      return json(res, 200, snapshot(room, auth));
    } catch (error) {
      if (req.method === 'GET') return json(res, 500, { error: 'Arena asset unavailable' });
      json(res, 400, { error: 'Invalid request' });
    }
  });
  server.requestTimeout = 5000;
  server.headersTimeout = 5000;
  server.setTimeout(5000, socket => socket.destroy());
  const timer = setInterval(() => {
    const time = now();
    for (const [code, room] of rooms) {
      if (expireRoom(code, room, time)) continue;
      if (!room.state) continue;
      if(advancedCombat){
        if(!['countdown','fight'].includes(room.state.phase))continue;
        const before=room.state.phase;
        const frames=room.seats.map(s=>transport.consume(s.channel,room.state.tick+1,room.state.round,time,inputStaleMs));
        room.events=advanced.stepMatch(room.match,frames);room.state=room.match.state;
        if(before==='countdown'&&room.state.phase==='fight')room.seats.forEach(s=>transport.clear(s.channel));
        continue;
      }
      for (let slot = 0; slot < room.seats.length; slot++) {
        const seat = room.seats[slot];
        if (time - seat.lastInput > inputStaleMs) {
          for (const key of EDGE_KEYS) if (room.state.players[slot].input[key]) seat.awaitingRelease.add(key);
          sim.input(room.state, slot, {});
        }
      }
      sim.step(room.state);
    }
  }, 1000 / sim.HZ);
  server.on('close', () => clearInterval(timer));
  server.listen(port, host);
  return server;
}
if (require.main === module) {
  const host = process.env.ARENA_HOST || '127.0.0.1', port = Number(process.env.PORT) || 4260;
  const allowedOrigins = process.env.ARENA_ALLOWED_ORIGINS?.split(',').map(value => value.trim());
  start({ port, host, allowedOrigins, advancedCombat: process.env.ARENA_ADVANCED_COMBAT === '1' });
  console.log(`Arena prototype: http://${host}:${port}`);
}
module.exports = { start };
