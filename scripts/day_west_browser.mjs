#!/usr/bin/env node
// Day West Wing acceptance. The only fixture is the morning unlock.
// Run from the game root. WEST_PROFILES selects a comma-separated subset.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const port = Number(process.env.WEST_PORT || 4278);
const base = process.env.WEST_BASE_URL || 'http://127.0.0.1:' + port + '/';
const origin = new URL(base).origin;
const out = resolve(process.env.WEST_OUT_DIR || '/tmp/techops-west');
const profiles = [
  ['desktop', 1280, 800, false], ['portrait', 390, 844, true],
  ['compact', 320, 568, true], ['landscape', 844, 390, true]
].filter(([name]) => !process.env.WEST_PROFILES || process.env.WEST_PROFILES.split(',').includes(name));
const report = {
  status: 'running', fixtureAssisted: true, browser: 'chromium', profiles: [],
  scope: 'Title buttons, then a morning fixture using campaign assignments, standup and a skipped company video. All West Wing investigations, equipment actions and confirmations use in-game controls. Keyboard travel follows a generated route. No coordinates, time, budget, tickets or outcomes are injected. Not physical-device certification.'
};
let server, browser, page, result;
const work = (action, value) => page.locator('[data-workplace-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : ''));
async function press(target) {
  const control = typeof target === 'string' ? page.locator(target) : target;
  await control.waitFor({ state: 'visible' });
  await control.click({ trial: true });
  const box = await control.boundingBox();
  assert(box && box.width >= 43.9 && box.height >= 43.9, 'Small target ' + control);
  assert(await control.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
  }), 'Obstructed target ' + control);
  if (result.marks) {
    // Preserve real target locations for a pointer overlay on captured footage.
    await control.hover();
    await page.waitForTimeout(240);
    result.presses.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, time: Date.now() / 1000 });
  }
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
    west: S.meta.workplace?.west || [], revision: S.meta.workplace?.revision || 0,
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
async function openWest() {
  await press('[data-day-jobs]');
  await press('[data-panel="west"]');
  await page.locator('.workplace-shell').waitFor();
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
  await openWest();
  assert.deepEqual(await snapshot(), before, 'Opening the board cannot repeat a charge or credit');
  result.continuedAfter = before.west.at(-1);
}
// Read the marked path after every step. Keyboard events are the sole writer
// of player movement, even on profiles where the work order uses touch taps.
async function walk() {
  const steps = result.route;
  for (let i = 0; i < 220; i++) {
    const next = await page.evaluate(() => {
      if (S.room || S.inBattle || S.inDialog || S.nightMode) throw Error('Lost the floor during rack travel');
      if (TechOpsDayWorld.at('west_rack')) return null;
      const route = TechOpsDayWorld.currentRoute();
      if (route?.target?.id !== 'west_rack') throw Error('West rack is not marked');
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
async function recording(context) {
  if (result.id !== 'desktop' || process.env.WEST_RECORD !== '1') return;
  const cdp = await context.newCDPSession(page);
  const frames = [], pending = [];
  const dir = resolve(out, 'frames');
  await mkdir(dir, { recursive: true });
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    const filename = String(frames.length).padStart(5, '0') + '.jpg';
    frames.push({ filename, timestamp: metadata.timestamp });
    pending.push(writeFile(resolve(dir, filename), Buffer.from(data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 94, everyNthFrame: 1 });
  result.marks = [];
  result.presses = [];
  return {
    async hold(name, ms) {
      result.marks.push({ name, frame: frames.length });
      await page.waitForTimeout(ms);
    },
    async stop() {
      await cdp.send('Page.stopScreencast');
      await Promise.all(pending);
      await writeFile(resolve(dir, 'frames.json'), JSON.stringify({ frames, marks: result.marks }));
    }
  };
}
async function check(context) {
  await startup();
  const start = await snapshot();
  assert.deepEqual(start.west, []);
  const capture = await recording(context);
  const hold = (name, ms = 950) => capture?.hold(name, ms);
  const expected = [];
  async function act(step, selector = work('west_' + step)) {
    const before = await snapshot();
    await press(selector);
    expected.push(step);
    const now = await snapshot();
    assert.deepEqual(now.west, expected, 'Persist the selected action exactly once');
    assert.equal(now.revision, before.revision + 1);
    assert.equal(now.xp, start.xp + (step === 'print' ? 30 : 0), 'Only the final requester earns credit');
    assert.equal(now.budget, start.budget);
    assert.deepEqual(now.tickets, start.tickets, 'Keep campaign outcomes independent');
    const minutes = ['trace','inspect','authorize'].includes(step) ? 1 : 2;
    assert.equal(now.clock - before.clock, minutes, 'Charge once for ' + step);
    assert(await page.evaluate(() => [...document.querySelectorAll('body, .workplace-shell, .workplace-content')].every(n => n.scrollWidth <= n.clientWidth + 1)), 'No horizontal overflow at ' + step);
    result.actions.push({ step, cost: now.clock - before.clock, xp: now.xp });
    await hold(step);
  }
  try {
    await page.waitForFunction(() => !document.body.classList.contains('arrival-card-on'));
    await hold('floor', 3500);
    await press('[data-day-jobs]');
    await page.locator('[data-panel="west"]').waitFor();
    await hold('board', 1600);
    await shot('board');
    await press('[data-panel="west"]');
    await page.locator('.workplace-shell').waitFor();
    await hold('reports', 1800);
    await shot('reports');
    for (const id of ['receive','labels','call','compare','app','link']) await act(id);
    await shot('diagnosis');
    assert.equal(await page.locator('[data-patch-seat]').count(), 0);
    await press(work('route', 'west_rack'));
    await page.waitForFunction(() => !S.inDialog && TechOpsDayWorld.currentRoute()?.target?.id === 'west_rack');
    assert.deepEqual(await page.evaluate(() => ({ x: S.px, y: S.py })), result.spawn, 'Route never teleports');
    await hold('route');
    await walk();
    assert(result.route.length > 0, 'Location reached by ordinary floor movement');
    await hold('arrival');
    await shot('rack-floor');
    await page.keyboard.press('e');
    if (await page.locator('#dialogue:visible #dlg-name', { hasText: 'CHOOSE' }).isVisible()) {
      await press(page.getByRole('button', { name: /West Wing patch rack/i }));
    }
    await page.locator('[data-patch-trace="07"]').waitFor();
    await hold('rack', 1500);
    await shot('rack');
    const beforeWrong = await snapshot();
    await press('[data-patch-trace="03"]');
    await hold('other-lead');
    assert.deepEqual(await snapshot(), beforeWrong, 'Examining an unrelated live circuit cannot change the incident');
    await act('trace', '[data-patch-trace="07"]');
    await act('inspect', '[data-patch-inspect="07"]');
    await shot('inspected');
    assert.equal(await page.locator('[data-patch-seat]:enabled').count(), 0, 'No repair prior to authorization');
    await act('authorize');
    await act('seat', '[data-patch-seat]');
    await shot('seated');
    await act('test');
    await act('meeting');
    await shot('partial');
    if (!capture) await continueSaved();
    for (const id of ['sync','reconcile','scan','print']) await act(id);
    await hold('restored', 2100);
    await shot('restored');
    if (capture) {
      await press(work('close'));
      await page.waitForFunction(() => !S.inDialog);
      await hold('back-on-floor', 2600);
      await shot('back-on-floor');
    }
    result.minutes = result.actions.reduce((total, event) => total + event.cost, 0);
    assert.equal(result.minutes, 29);
    result.audio = await page.evaluate(() => TechOpsDayAudio.diagnostics());
  } finally { await capture?.stop(); }
  if (capture) await continueSaved();
}
try {
  if (!profiles.length) throw Error('WEST_PROFILES selected no profiles');
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  report.browserVersion = browser.version();
  if (!process.env.WEST_BASE_URL) {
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
      reducedMotion: process.env.WEST_RECORD === '1' && !touch ? 'no-preference' : 'reduce'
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
