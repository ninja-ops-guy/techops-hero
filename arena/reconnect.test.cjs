'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { randomBytes } = require('node:crypto');
const { start } = require('./server.cjs');
const protocol = { protocol: 2, rulesetId: require('./advanced-simulation.js').RULESET_ID };

async function arena(t, options = {}) {
  let clock = 100000;
  const server = start({ port: 0, advancedCombat: true, now: () => clock, ...options });
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const url = 'http://127.0.0.1:' + server.address().port;
  const call = async (request, headers) => {
    const response = await fetch(url + '/api', {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(request)
    });
    return { status: response.status, body: await response.json() };
  };
  const { body: host } = await call({ ...protocol, action: 'create', character: 'mike' });
  const join = async () => call({ ...protocol, action: 'join', character: 'iona', code: host.code });
  const poll = seat => call({ action: 'poll', token: seat.token });
  return { url, call, host, join, poll, advance(ms) { clock += ms; } };
}
const resume = ({ token, code, slot }) => ({
  action: 'resume', ...protocol, token, code, slot, nonce: randomBytes(16).toString('hex')
});

test('advanced resume rotates one seat, preserves its sequence floor and drops stale controls', async t => {
  const { host, join, call, poll } = await arena(t);
  const { body: peer } = await join();
  const input = { ...protocol, action: 'input', token: peer.token, round: 1, seq: 40, transitions: [2], buttons: 2 };
  assert.equal((await call(input)).status, 200);
  const change = resume(peer);
  const { status, body: seat } = await call(change);
  assert.equal(status, 200);
  assert.equal(seat.code, host.code);
  assert.equal(seat.slot, 1);
  assert.equal(seat.ack, 40);
  assert.equal(seat.state.players[1].character, 'iona');
  assert.notEqual(seat.token, peer.token);
  for (const action of ['poll', 'input', 'leave', 'ready']) {
    assert.equal((await call({ ...input, seq: 41, action })).status, 401);
  }
  const neutral = { ...input, token: seat.token, transitions: [], buttons: 0 };
  assert.equal((await call(neutral)).status, 409);
  assert.equal((await call({ ...neutral, seq: 41 })).status, 200);
  const view = (await poll(host)).body;
  assert.equal(view.slot, 0);
  assert.equal(view.ready, 0);
  for (const secret of [host.token, peer.token, seat.token, change.nonce]) {
    assert.ok(!JSON.stringify(view).includes(secret));
  }
});

test('retry after lost reply returns the same handoff until first contact with the new token', async t => {
  const { call, host, poll, join } = await arena(t);
  const change = resume(host);
  const first = await call(change);
  assert.equal(first.status, 200);
  assert.equal(first.body.waiting, true);
  assert.equal((await call(resume(host))).status, 401, 'another client cannot repeat the transfer');
  const retry = await call(change);
  assert.equal(retry.status, 200);
  assert.equal(retry.body.token, first.body.token);
  assert.equal((await poll(retry.body)).status, 200);
  assert.equal((await call(change)).status, 401);
  assert.equal((await join()).status, 200);
  assert.equal((await poll(retry.body)).body.state.phase, 'countdown');
});

test('a missing host can resume the waiting lobby before a match starts', async t => {
  const { host, call, join, advance, poll } = await arena(t);
  advance(10001);
  assert.equal((await join()).status, 409, 'no instant forfeit against a stale waiting seat');
  const seat = (await call(resume(host))).body;
  assert.equal(seat.waiting, true);
  assert.equal((await join()).status, 200);
  assert.equal((await poll(seat)).body.state.phase, 'countdown');
});

test('resume cannot refresh invalid, expired or terminal seats', async t => {
  const { host, call, join, poll, advance } = await arena(t);
  const { body: peer } = await join();
  const change = resume(host);
  advance(9000);
  assert.equal((await poll(peer)).status, 200);
  assert.equal((await call({ ...change, slot: 1 })).status, 401);
  assert.equal((await call({ ...change, token: 'unavailable' })).status, 401);
  assert.equal((await call({ ...change, code: 'X' })).status, 401);
  assert.equal((await call({ ...change, nonce: [] })).status, 400);
  assert.equal((await call({ ...change, protocol: 1 })).status, 409);
  assert.equal((await call(change, { Origin: 'https://foreign.invalid' })).status, 403);
  advance(1001);
  assert.equal((await call(change)).status, 401);
  assert.equal((await call(resume(peer))).status, 401);
  assert.deepEqual((await poll(peer)).body.state.outcome, { reason: 'timeout', winner: 1 });
  advance(10000);
  assert.equal((await poll(host)).status, 401);
});

test('handoff retries and waiting-room expiry obey the original server deadlines', async t => {
  const { host, call, join, advance, poll } = await arena(t);
  const transfer = resume(host);
  const first = await call(transfer);
  assert.equal(first.status, 200);
  advance(119999);
  assert.equal((await call(transfer)).status, 200);
  advance(2);
  assert.equal((await call(transfer)).status, 401);
  assert.equal((await poll(first.body)).status, 401);
  assert.equal((await join()).status, 409);
});

test('explicit leave invalidates the seat and its pending handoff without changing the result', async t => {
  const { host, call, join, poll } = await arena(t);
  const { body: peer } = await join();
  const transfer = resume(host);
  const seat = (await call(transfer)).body;
  assert.equal((await call({ action: 'leave', token: seat.token })).status, 200);
  assert.equal((await call(transfer)).status, 401);
  assert.equal((await call(resume(seat))).status, 401);
  assert.deepEqual((await poll(peer)).body.state.outcome, { reason: 'leave', winner: 1 });
});

test('token rotation retains the rate budget and never requires a public listener', async t => {
  const { host, call, advance, poll } = await arena(t, { rateLimits: { session: { capacity: 1, windowMs: 1000 } } });
  const transfer = resume(host);
  const seat = (await call(transfer)).body;
  assert.equal((await call(transfer)).status, 429);
  assert.equal((await poll(seat)).status, 429);
  advance(1000);
  assert.equal((await poll(seat)).status, 200);
});

test('legacy rooms expose neither advanced resume nor advanced view assets', async t => {
  const { url, host, call } = await arena(t, { advancedCombat: false });
  assert.equal((await call(resume(host))).status, 400);
  for (const route of ['/arena-view.js', '/felicia.png', '/pier.webp', '/mike.png', '/iona.webp']) {
    assert.equal((await fetch(url + route)).status, 404);
  }
});

test('advanced art is limited to selected image bytes, with no campaign-source route', async t => {
  const { url } = await arena(t);
  for (const route of ['/felicia.png', '/pier.webp', '/mike.png', '/iona.webp']) {
    const response = await fetch(url + route);
    const png = route.endsWith('.png');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), png ? 'image/png' : 'image/webp');
    const data = Buffer.from(await response.arrayBuffer());
    assert.equal(data.subarray(0, 4).toString('hex'), png ? '89504e47' : '52494646');
  }
  for (const route of ['/server.cjs', '/felicia_p1.js', '/assets/visual-combat/mike-moves.png', '/game.js']) {
    assert.equal((await fetch(url + route)).status, 404);
  }
});
