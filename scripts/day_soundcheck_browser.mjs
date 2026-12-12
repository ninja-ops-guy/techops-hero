#!/usr/bin/env node
// Day sound check acceptance. The only fixture is the morning unlock.
// Run from the game root. SOUNDCHECK_PROFILES selects a comma-separated subset.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = Number(process.env.SOUNDCHECK_PORT || 4289);
const base = process.env.SOUNDCHECK_BASE_URL || 'http://127.0.0.1:' + port + '/';
const origin = new URL(base).origin;
const out = resolve(process.env.SOUNDCHECK_OUT_DIR || '/tmp/techops-soundcheck');
const profiles = [
  ['desktop', 1280, 800, false], ['portrait', 390, 844, true],
  ['compact', 320, 568, true], ['landscape', 844, 390, true]
].filter(([name]) => !process.env.SOUNDCHECK_PROFILES || process.env.SOUNDCHECK_PROFILES.split(',').includes(name));
const report = {
  status: 'running', fixtureAssisted: true, browser: 'chromium', profiles: [],
  scope: 'Clock in, then complete morning prerequisites with campaign APIs. All subsequent travel, sound settings and service actions use normal controls. Chromium Web Audio and emulated touch only.'
};
let server, browser, page, result;
const work = (action, value) => page.locator('[data-workplace-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : ''));
async function press(target) {
  const control = typeof target === 'string' ? page.locator(target) : target;
  await control.waitFor({ state: 'visible' });
  await control.click({ trial: true });
  const box = await control.boundingBox();
  if (target !== '#day-mix-captions') assert(box && box.width >= 43.9 && box.height >= 43.9, 'Small target ' + control + ' ' + JSON.stringify(box));
  assert(await control.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }), 'Obstructed target ' + control);
  if (result.touch) { await control.tap(); result.taps++; }
  else { await control.click(); result.clicks++; }
}
async function shot(label) {
  const path = resolve(out, result.id + '-' + label + '.png');
  await page.screenshot({ path });
  result.images.push({ label, path, sha256: createHash('sha256').update(await readFile(path)).digest('hex') });
}
async function snapshot() {
  return page.evaluate(() => ({
    soundcheck: S.meta.workplace?.soundcheck, revision: S.meta.workplace?.revision || 0,
    clock: S.clock, xp: S.xp, budget: S.budget, tickets: TechOpsCampaign.load(localStorage).tickets
  }));
}
async function startup() {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.TechOpsProductionTitleExperience?.state().ready, null, { timeout: 45000 });
  await press('#btn-start');
  for (const hasText of ['Standard', 'Clock in']) await press(page.locator('#dlg-options button').filter({ hasText }));
  await page.waitForFunction(() => window.S?.map && window.TechOpsDayExperience && window.TechOpsDayWorld && window.TechOpsCampaignNativeAct1);
  result.spawn = await page.evaluate(() => {
    if (S.inDialog) closeDlg();
    if (S.room) v69ExitRoom();
    const campaign = TechOpsCampaign.load(localStorage);
    const owners = { shipping_cannot_print: 'mike', plating_workstation_down: 'amit', impossible_access_event: 'mike' };
    for (const [id, owner] of Object.entries(owners)) TechOpsCampaign.assignTicket(campaign, id, owner);
    TechOpsCampaign.completeStandup(campaign);
    TechOpsCampaign.completeWorkstation(campaign, { feliciaVideoSkipped: true });
    if (TechOpsCampaign.save(campaign, localStorage) === false) throw Error('Morning fixture save failed');
    S.meta.dayStandupIntroSeen = S.day;
    S.meta.dayWorkUnlocked = true;
    S.meta.ticketTimersActive = true;
    TechOpsCampaignNativeAct1.ensureWorld();
    TechOpsDayWorld.ensureWorld();
    TechOpsDayExperience.syncHud();
    return { x: S.px, y: S.py };
  });
}
async function openSoundcheck() {
  await press('[data-day-jobs]');
  await press('[data-panel="soundcheck"]');
  await page.locator('.workplace-shell[data-section="soundcheck"]').waitFor();
}
async function continueSaved() {
  const before = await snapshot();
  // Use the actual action's durable checkpoint, without forcing an extra save.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.TechOpsProductionTitleExperience?.state().ready, null, { timeout: 45000 });
  await press('#btn-continue');
  await page.waitForFunction(() => window.S?.map && window.TechOpsDayExperience);
  assert.deepEqual(await snapshot(), before, 'Continue preserves the latest service action');
  const queue = page.getByRole('button', { name: /put it in the queue/ });
  if (await queue.isVisible()) {
    assert.match(await page.locator('#dlg-name').innerText(), /flags you down/);
    await press(queue);
  }
  assert.deepEqual(await page.evaluate(() => TechOpsDaySound.settings()), result.settings, 'Saved mixer values');
  await openSoundcheck();
  assert.deepEqual(await snapshot(), before, 'Opening the board cannot repeat a charge or credit');
  result.continuedAfter = before.soundcheck.events.at(-1);
}
// Read the marked path after every step. Keyboard events are the sole writer
// of player movement, even on profiles where the work order uses touch taps.
async function walk() {
  const steps = result.route;
  for (let i = 0; i < 220; i++) {
    const next = await page.evaluate(() => {
      if (S.room || S.inBattle || S.inDialog || S.nightMode) throw Error('Lost the floor during cart travel');
      if (TechOpsDayWorld.at('av_cart')) return null;
      const route = TechOpsDayWorld.currentRoute();
      if (route?.target?.id !== 'av_cart') throw Error('AV cart is not marked');
      if (route.status === 'unreachable') return { blocked: true };
      const p = route.path[1], dx = p.x - S.px, dy = p.y - S.py;
      if (Math.abs(dx) + Math.abs(dy) !== 1 || S.map[p.y][p.x] !== 0) throw Error('Invalid route step');
      return { x: p.x, y: p.y, key: dx === 1 ? 'ArrowRight' : dx === -1 ? 'ArrowLeft' : dy === 1 ? 'ArrowDown' : 'ArrowUp' };
    });
    if (!next) return;
    if (next.blocked) {
      await page.waitForFunction(() => TechOpsDayWorld.currentRoute()?.ok, null, { timeout: 6000 });
      continue;
    }
    await page.keyboard.down(next.key);
    try { await page.waitForFunction(p => S.px === p.x && S.py === p.y, next, { timeout: 2300 }); }
    finally { await page.keyboard.up(next.key); }
    assert(await page.evaluate(p => !S.room && S.px === p.x && S.py === p.y, next), 'Single floor step per key');
    steps.push(next);
  }
  throw Error('Travel exceeded the step budget');
}
const sound = () => page.evaluate(() => ({
  ...TechOpsDaySound.diagnostics(), state: AC?.state, seconds: AC?.currentTime
}));
const position = () => page.evaluate(() => ({ x: S.px, y: S.py }));
async function checkMixer() {
  await press('#v67-gear');
  await page.locator('#day-mix-captions').waitFor();
  assert.equal(await page.locator('#day-route-hud:visible,#see-world-linked-button:visible').count(), 0, 'Floor prompts hidden in settings');
  const before = await page.evaluate(() => TechOpsDaySound.settings());
  await press('#day-mix-captions');
  await page.locator('#mx-devices').press(before.devices > .5 ? 'ArrowLeft' : 'ArrowRight', { delay: 220 });
  assert.deepEqual(await position(), result.spawn, 'Mixer keys cannot move the player');
  result.settings = await page.evaluate(() => TechOpsDaySound.settings());
  assert.equal(result.settings.captions, !before.captions);
  assert.equal(await page.isChecked('#day-mix-captions'), !before.captions);
  assert.notEqual(result.settings.devices, before.devices);
  result.previews = [];
  for (const key of ['ambience', 'footsteps', 'interface', 'devices']) {
    const sources = result.buffers;
    await press('[data-mix-preview="' + key + '"]');
    const note = await page.locator('.mx-readout').innerText();
    assert.match(note, /preview at \d+%/i);
    if (key === 'devices') assert(result.buffers > sources, 'Equipment preview starts a Web Audio buffer');
    result.previews.push({ key, note, buffers: result.buffers - sources });
  }
  assert.equal((await sound()).state, 'running');
  await shot('mixer');
  await press('#v67-set-x');
}
async function check(context) {
  // Observe native Web Audio sources without wrapping game functions or changing the graph.
  const cdp = await context.newCDPSession(page);
  result.buffers = 0;
  cdp.on('WebAudio.audioNodeCreated', ({ node }) => {
    if (node.nodeType.startsWith('AudioBufferSource')) result.buffers++;
  });
  await cdp.send('WebAudio.enable');
  await startup();
  await page.waitForFunction(() => !document.body.classList.contains('arrival-card-on'));
  const start = await snapshot();
  await checkMixer();
  await openSoundcheck();
  await shot('brief');
  await press(work('route', 'av_cart'));
  await page.waitForFunction(() => !S.inDialog && TechOpsDayWorld.currentRoute()?.target?.id === 'av_cart');
  assert.deepEqual(await position(), result.spawn, 'Route never teleports');
  result.departure = await sound();
  await walk();
  await page.waitForFunction(() => !S.moving);
  result.arrival = await sound();
  assert(result.route.length && result.arrival.steps > result.departure.steps, 'Audible footsteps on the floor');
  assert(result.arrival.seconds > result.departure.seconds, 'The browser audio clock advances');
  await shot('cart-floor');
  if (result.touch) await press('#tb-interact');
  else await page.keyboard.press('e');
  if (await page.locator('#dialogue:visible #dlg-name', { hasText: 'CHOOSE' }).isVisible()) {
    await press(page.getByRole('button', { name: /Training bay AV cart/i }));
  }
  await page.locator('.probe-console').waitFor();
  const traces = () => page.locator('.av-strip').evaluateAll(rows => rows.map(row => row.dataset.kind));
  assert.deepEqual(await traces(), ['idle', 'idle']);
  const events = [];
  async function act(step, action = 'probe_' + step, value) {
    const before = await snapshot(), played = (await sound()).played, buffers = result.buffers;
    await press(work(action, value));
    const now = await snapshot(), audio = await sound();
    assert.equal(audio.failures, 0);
    if (['local', 'return', 'replay', 'retest'].includes(step)) {
      assert.equal(audio.state, 'running');
      assert(audio.played > played && result.buffers > buffers, 'Web Audio playback for ' + step);
      const caption = page.locator('#day-sound-caption:visible');
      audio.caption = await caption.innerText();
      assert.match(audio.caption, ['return', 'replay'].includes(step) ? /repeat/i : /clear/i);
      // Let the full 940 ms probe play before a second signal replaces it.
      await page.waitForFunction(end => AC.currentTime >= end, audio.seconds + .94);
    }
    if (step === 'replay') {
      assert.deepEqual(now, before, 'Replay is free and cannot change incident progress');
    } else {
      events.push(step);
      assert.deepEqual(now.soundcheck, { day: 1, events });
      assert.equal(now.revision, before.revision + 1);
      assert.equal(now.clock - before.clock, step === 'duplicate' ? 3 : 2, 'Charge once for ' + step);
      assert.equal(now.xp, start.xp + (step === 'confirm' ? 15 : 0), 'Only confirmation earns XP');
      assert.equal(now.budget, start.budget);
      assert.deepEqual(now.tickets, start.tickets);
    }
    assert(await page.evaluate(() => [...document.querySelectorAll('body,.workplace-shell,.workplace-content,.probe-console')]
      .every(n => n.scrollWidth <= n.clientWidth + 1)), 'No horizontal overflow at ' + step);
    result.actions.push({ step, cost: now.clock - before.clock, xp: now.xp, audio });
  }
  await act('local');
  await act('return');
  assert.deepEqual(await traces(), ['probe', 'reverb']);
  assert.equal(await page.locator('.av-scope svg path').count(), 2, 'Both test waveforms are rendered');
  if (result.touch) await page.locator('.av-deck').scrollIntoViewIfNeeded();
  await shot('return');
  await act('replay', 'replay', 'return');
  await act('input', 'probe_fix', 'input');
  await shot('wrong-input');
  await continueSaved();
  await act('duplicate', 'probe_fix', 'duplicate');
  assert.deepEqual(await traces(), ['probe', 'reverb'], 'Original readings remain until retest');
  await act('retest');
  assert.deepEqual(await traces(), ['probe', 'probe']);
  await shot('retest');
  await act('confirm');
  await shot('confirmed');
  result.minutes = result.actions.reduce((sum, action) => sum + action.cost, 0);
  assert.equal(result.minutes, 13);
}

try {
  if (!profiles.length) throw Error('SOUNDCHECK_PROFILES selected no profiles');
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  browser = await chromium.launch({ headless: true, ignoreDefaultArgs: ['--mute-audio'], ...(executablePath ? { executablePath } : {}) });
  report.browserVersion = browser.version();
  if (!process.env.SOUNDCHECK_BASE_URL) {
    server = spawn('python3', ['scripts/media_http_server.py', '--port', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });
    for (let attempt = 0; attempt < 100; attempt++) {
      try { const r = await fetch(base); await r.arrayBuffer(); if (r.ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
  await mkdir(out, { recursive: true });
  for (const [id, width, height, touch] of profiles) {
    result = { id, width, height, touch, taps: 0, clicks: 0, actions: [], route: [], images: [], errors: [], status: 'running' };
    report.profiles.push(result);
    const context = await browser.newContext({
      viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1,
      reducedMotion: 'reduce'
    });
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      return url.origin === origin || ['data:', 'blob:'].includes(url.protocol) ? route.continue() : route.abort();
    });
    page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', err => result.errors.push(String(err.stack || err)));
    await check(context);
    assert.deepEqual(result.errors, []);
    assert(touch ? result.taps > 0 && result.clicks === 0 : result.clicks > 0);
    result.status = 'passed';
    console.log(id + ' passed, ' + result.route.length + ' steps, ' + result.minutes + ' minutes');
    await context.close();
    page = null;
  }
  report.status = 'passed';
} catch (error) {
  report.status = 'failed'; report.error = String(error.stack || error);
  if (result) result.status = 'failed';
  if (page) {
    try { await shot('failure'); report.failureDialog = await page.locator('#dialogue').innerText(); } catch {}
  }
  console.error(report.error);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  if (server) server.kill();
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
}
