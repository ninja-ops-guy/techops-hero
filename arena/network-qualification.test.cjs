'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { start } = require('./server.cjs');
const { HZ, RULESET_ID } = require('./advanced-simulation.js');
const { BUTTONS } = require('./advanced-input.js');
const { MOVES } = require('./advanced-moves.js');

const protocol = { protocol: 2, rulesetId: RULESET_ID };
const tickMs = tick => Math.ceil(tick * 1000 / HZ);

// Only virtualize the 60 Hz timer and time source. Keep the production HTTP
// parser, input adapter, session deadlines and simulation on a real local socket.
async function loopback(t) {
  let step, now = 0, tick = 0;
  const timer = t.mock.method(globalThis, 'setInterval', (fn, interval) => {
    assert.equal(interval, 1000 / HZ);
    step = fn;
  });
  let server;
  try {
    server = start({ host: '127.0.0.1', port: 0, advancedCombat: true, now: () => now });
  } finally {
    timer.mock.restore();
  }
  t.after(() => new Promise(resolve => server.close(resolve)));
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  async function post(data, expected = 200) {
    const response = await fetch(origin + '/api', {
      method: 'POST', headers: { origin, 'content-type': 'application/json' },
      body: JSON.stringify(data), signal: AbortSignal.timeout(5000)
    });
    const body = await response.json();
    assert.equal(response.status, expected, data.action + ': ' + (body.error || response.status));
    return body;
  }
  async function pair() {
    const a = await post({ action: 'create', character: 'mike', ...protocol });
    const b = await post({ action: 'join', character: 'k', code: a.code, ...protocol });
    const seat = ({ token }) => ({
      poll: (status) => post({ token, action: 'poll' }, status),
      leave: () => post({ token, action: 'leave' }),
      ready: (round, status) => post({ token, action: 'ready', round }, status),
      input: (seq, transitions, round = 1, status) => post({
        token, action: 'input', ...protocol, seq, round, transitions, buttons: transitions.at(-1)
      }, status)
    });
    return [seat(a), seat(b)];
  }
  function advance(ms) {
    assert.ok(ms >= 0);
    const end = now + ms;
    while (tickMs(tick + 1) <= end) {
      now = tickMs(++tick);
      step();
    }
    now = end;
  }
  return { pair, advance, ticks: n => advance(tickMs(tick + n) - now),
    get now() { return now; }, get tick() { return tick; } };
}

async function agree([a, b]) {
  const first = await a.poll(), second = await b.poll();
  assert.equal(first.slot, 0);
  assert.equal(second.slot, 1);
  assert.equal(first.code, second.code);
  assert.deepEqual(first.state, second.state);
  return first.state;
}

async function approach(h, [a, b], round = 1) {
  h.ticks(180);
  for (let i = 0; i < 3; i++) {
    await a.input((round - 1) * 1000 + i, [BUTTONS.right], round);
    await b.input((round - 1) * 1000 + i, [BUTTONS.left], round);
    h.ticks(12);
  }
  await a.input((round - 1) * 1000 + 3, [0], round);
  await b.input((round - 1) * 1000 + 3, [0], round);
  h.ticks(1);
  const s = await agree([a, b]);
  assert.equal(s.phase, 'fight');
  assert.equal(s.round, round);
  assert.ok(s.players[1].x - s.players[0].x < MOVES.jab.reach);
}

function percentiles(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return [50, 95, 99].map(p => sorted[Math.ceil(p * sorted.length / 100) - 1]);
}

for (const [rtt, loss] of [[0, 0], [50, 1], [100, 5], [200, 5]]) {
  test('loopback pair: ' + rtt + ' ms RTT, ' + loss + '% request and reply loss per seat', async t => {
    const h = await loopback(t), seats = await h.pair(), [a, b] = seats;
    await approach(h, seats);
    const age = [], lag = [], contacts = [];
    let hp = 100, missed = 0, unacknowledged = 0, pending;
    // Observe the exact contact tick out of band. Polling never sends buttons.
    async function until(end) {
      if (pending && pending.at <= end) {
        h.advance(pending.at - h.now);
        const p = (await agree(seats)).players;
        assert.equal(p[0].attack?.moveId, 'jab');
        assert.equal(p[0].attack.contactDone, true);
        hp -= 2;
        assert.equal(p[1].hp, hp, 'one blocked contact per delivered tap');
        contacts.push(h.now - pending.sent);
        pending = null;
      }
      h.advance(end - h.now);
    }
    for (let i = 0; i < 100; i++) {
      const sent = h.now;
      const delay = rtt ? rtt + ((i * 17) % 41) - 20 : 0;
      const outbound = Math.floor(delay / 2);
      const interval = loss ? 100 / loss : Infinity;
      const press = i % 10 === 2, seq = 10 + i;
      await until(sent + outbound);
      if (loss && i % interval === 2) {
        missed++; // Both requests disappear before admission.
      } else {
        const replies = [
          await a.input(seq, press ? [BUTTONS.light, 0] : [0]),
          await b.input(seq, [BUTTONS.block])
        ];
        if (press) {
          assert.ok(!pending);
          pending = { sent, at: tickMs(h.tick + MOVES.jab.contactTick) };
        }
        await until(sent + delay);
        if (loss && i % interval === 12) {
          // Neither seat observes its acknowledgement. Duplicate delivery
          // must not enqueue a second attack or alter the held guard.
          unacknowledged++;
          await a.input(seq, [BUTTONS.light, 0], 1, 409);
          await b.input(seq, [0], 1, 409);
        } else {
          for (const reply of replies) {
            assert.equal(reply.ack, seq);
            age.push(h.now - tickMs(reply.state.tick));
            lag.push(h.tick - reply.state.tick);
          }
        }
      }
      await until(sent + Math.max(33, delay));
    }
    await until(h.now + 500);
    assert.equal(missed, loss);
    assert.equal(unacknowledged, loss);
    assert.equal(contacts.length, 10 - missed);
    assert.equal(age.length, 2 * (100 - missed - unacknowledged));
    assert.ok(Math.max(...age) <= Math.ceil((rtt + 20) / 2) + Math.ceil(1000 / HZ));
    assert.ok(Math.max(...contacts) <= Math.floor((rtt + 20) / 2) + tickMs(MOVES.jab.contactTick));
    const final = await agree(seats);
    assert.deepEqual(final.players.map(p => p.hp), [100, hp]);
    assert.deepEqual(final.players.map(p => p.attack), [null, null]);
    assert.equal((await a.poll()).ack, 109);
    assert.equal((await b.poll()).ack, 109);
    t.diagnostic(JSON.stringify({ rtt, missed, unacknowledged, contacts: contacts.length,
      inputToContactMs: percentiles(contacts), snapshotAgeMs: percentiles(age), lagTicks: percentiles(lag) }));
  });
}

test('a lost signature acknowledgement spends earned Focus once and produces a single hit', async t => {
  const h = await loopback(t), seats = await h.pair(), [a, b] = seats;
  await approach(h, seats);
  // Earn Focus through server-resolved blocked contacts, with no fixture state.
  const move = MOVES['mike-breaker'];
  for (let i = 0; i < 8; i++) {
    await a.input(4 + i, [BUTTONS.light, 0]);
    await b.input(4 + i, [BUTTONS.block]);
    h.ticks(MOVES.jab.durationTicks + 1);
  }
  const charged = await agree(seats);
  assert.equal(charged.players[0].focus, move.cost);
  await b.input(12, [0]);
  await a.input(12, [BUTTONS.special1, 0]);
  h.advance(100);
  await a.input(12, [BUTTONS.special1, 0], 1, 409);
  const startup = await agree(seats);
  assert.equal(startup.players[0].focus, 0);
  assert.equal(startup.players[0].attack.moveId, 'mike-breaker');
  h.ticks(move.durationTicks * 2);
  const recovered = await agree(seats);
  assert.equal(recovered.players[0].focus, 0);
  assert.equal(recovered.players[1].hp, charged.players[1].hp - move.damage);
  assert.equal(recovered.players[0].attack, null);
});

test('lost release and 250 ms / 2 s / 12 s interruptions have bounded consequences', async t => {
  const h = await loopback(t), seats = await h.pair(), [a, b] = seats;
  h.ticks(180);
  await a.input(0, [BUTTONS.right | BUTTONS.light]);
  // Release seq 1 never arrives. A poll keeps a seat alive, not its controls.
  h.advance(250);
  const boundary = await agree(seats);
  assert.ok(boundary.players[0].vx > 0);
  h.advance(1750);
  const neutral = await agree(seats);
  assert.equal(neutral.players[0].x, boundary.players[0].x);
  assert.equal(neutral.players[0].vx, 0);
  await a.input(2, [BUTTONS.light]);
  h.ticks(1);
  assert.equal((await b.poll()).state.players[0].attack, null, 'held action must be rearmed');
  await a.input(3, [0, BUTTONS.light, 0]);
  h.ticks(2);
  assert.equal((await b.poll()).state.players[0].attack.moveId, 'jab');
  await a.input(1, [BUTTONS.left], 1, 409);
  h.advance(6000);
  await b.poll();
  h.advance(6000);
  const result = await agree(seats);
  assert.equal(result.phase, 'disconnected');
  assert.deepEqual(result.outcome, { reason: 'timeout', winner: 1 });
  await a.input(4, [BUTTONS.light], 1, 409);
  h.advance(1000);
  assert.deepEqual(await agree(seats), result);
  h.advance(10000);
  await a.poll(401);
  await b.poll(401);
});

test('lost votes and late packets cannot replay a hit or advance an extra round or rematch', async t => {
  const h = await loopback(t), seats = await h.pair(), [a, b] = seats;
  for (let round = 1; round <= 2; round++) {
    await approach(h, seats, round);
    const seq = (round - 1) * 1000 + 4;
    await a.input(seq, [BUTTONS.light, 0], round);
    h.ticks(30);
    await a.input(seq, [BUTTONS.light, 0], round, 409);
    let state = await agree(seats);
    assert.equal(state.players[1].hp, 100 - MOVES.jab.damage);
    while (state.phase === 'fight') {
      h.ticks(Math.min(360, state.roundTicks));
      state = await agree(seats);
    }
    assert.equal(state.phase, round === 1 ? 'round-over' : 'finished');
    assert.deepEqual(state.scores, [round, 0]);
    if (round === 2) {
      await a.ready(1, 409);
      assert.equal((await b.poll()).ready, 0, 'delayed old vote cannot consent to a rematch');
    }
    const [first, second] = round === 1 ? [a, b] : [b, a];
    await first.ready(round); // Reply lost, vote retried by the same seat.
    assert.equal((await first.ready(round)).ready, 1);
    assert.equal((await second.poll()).state.round, round);
    await second.ready(round);
    await a.input(100000, [BUTTONS.heavy], round, 409);
    const next = await agree(seats);
    assert.equal(next.phase, 'countdown');
    assert.equal(next.round, round + 1);
    assert.deepEqual(next.scores, round === 1 ? [1, 0] : [0, 0]);
    assert.deepEqual(next.players.map(p => p.hp), [100, 100]);
    assert.equal((await a.poll()).ack, seq);
  }
  h.ticks(181);
  assert.deepEqual((await agree(seats)).players.map(p => p.attack), [null, null]);
});

test('asymmetric delays and out-of-order inputs stay isolated across two simultaneous rooms', async t => {
  const h = await loopback(t);
  const [a, b] = await h.pair(), [c, d] = await h.pair();
  assert.notEqual((await a.poll()).code, (await c.poll()).code);
  h.ticks(180);
  for (let seq = 0; seq < 3; seq++) {
    for (const seat of [a, c]) await seat.input(seq, [BUTTONS.right]);
    for (const seat of [b, d]) await seat.input(seq, [BUTTONS.left]);
    h.ticks(12);
  }
  await a.input(4, [BUTTONS.light, 0]);
  await b.input(3, [0]);
  await c.input(3, [BUTTONS.block]);
  await d.input(3, [0]);
  h.advance(100);
  const first = await agree([a, b]);
  assert.deepEqual(first.players.map(p => p.hp), [100, 100 - MOVES.jab.damage]);
  assert.deepEqual((await agree([c, d])).players.map(p => p.hp), [100, 100]);
  await a.input(3, [BUTTONS.left], 1, 409);
  await d.input(4, [BUTTONS.light, 0]);
  h.advance(100);
  assert.deepEqual((await agree([c, d])).players.map(p => p.hp), [98, 100]);
  assert.deepEqual((await agree([a, b])).players.map(p => p.hp), [100, 100 - MOVES.jab.damage]);
  await c.leave();
  h.advance(500);
  assert.equal((await d.poll()).state.phase, 'disconnected');
  const active = await agree([a, b]);
  assert.equal(active.phase, 'fight');
  assert.equal(active.players[0].x, first.players[0].x);
});

test('100 sequential room turnovers invalidate both old seats and reclaim capacity', async t => {
  const h = await loopback(t);
  for (let i = 0; i < 100; i++) {
    const seats = await h.pair();
    const state = await agree(seats);
    assert.equal(state.tick, 0);
    assert.deepEqual(state.scores, [0, 0]);
    await seats[i % 2].leave();
    await seats[i % 2].poll(401);
    assert.equal((await seats[1 - i % 2].poll()).state.winner, 1 - i % 2);
    h.advance(10050);
    await seats[1 - i % 2].poll(401);
  }
});
