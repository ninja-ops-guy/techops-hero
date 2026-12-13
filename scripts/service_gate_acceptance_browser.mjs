#!/usr/bin/env node
// Production entrypoint; preceding Day/annex work and terminal approach are
// declared fixtures. The service-gate rescue uses real keyboard/touch input.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const port = Number(process.env.SERVICE_GATE_PORT || 4193);
const base = process.env.SERVICE_GATE_BASE_URL || `http://127.0.0.1:${port}/`;
const out = process.env.SERVICE_GATE_OUT_DIR || 'artifacts/service-gate';
const profiles = [
  { id: 'desktop', width: 1280, height: 800, touch: false },
  { id: 'landscape-touch', width: 844, height: 390, touch: true }
].filter(p => !process.env.SERVICE_GATE_PROFILES || process.env.SERVICE_GATE_PROFILES.split(',').includes(p.id));
const patrolHandoffRange = 76; // Same visible interaction scale; no extra state authority.
const report = {
  status: 'running', fixtureAssisted: true,
  scope: 'Actual production page. Canonical API fixture prepares preceding Day/annex isolation and places Mike at its terminal. Rescue movement, interactions and dialogue use real keyboard or touch. Reload re-enters through the existing Sector 04 API; casebook opening uses its existing UI API. Muted audio is a settings fixture. This is not an unassisted full campaign or physical-device certification.',
  profiles: []
};
await mkdir(out, { recursive: true });
const server = process.env.SERVICE_GATE_BASE_URL ? null : spawn('python3', ['scripts/media_http_server.py', '--port', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });
let browser;
async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(base)).ok) return; } catch (_) {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw Error('Service-gate acceptance server unavailable');
}
async function ready(page) {
  await page.waitForFunction(() => window.__productionBootstrapReady && window.TechOpsProductionTitleExperience?.state().ready && window.TechOpsServiceGateRuntime, null, { timeout: 45000 });
}
async function snapshot(page) {
  return page.evaluate(() => ({
    gate: TechOpsCampaign.load(localStorage).encounters?.serviceGate || null,
    day: TechOpsCampaign.load(localStorage).campaign.day,
    stage: S?.nightMode?._sector04?.stage || null,
    workerX: S?.nightMode?._sector04?.serviceGate?.workerX,
    patrol: S?.nightMode?._sector04?.serviceGate ? TechOpsServiceGateRuntime.patrolView(S.nightMode) : null,
    x: S?.nightMode ? S.nightMode.x + S.nightMode.w / 2 : null,
    inDialog: !!S?.inDialog,
    dialog: document.getElementById('dlg-text')?.textContent,
    clock: S?.clock,
    runtime: window.TechOpsNightRuntime?.health()
  }));
}
async function enterCampaignNight(page) {
  await page.evaluate(() => {
    // Observe the real mount before the next animation frame. A resumed
    // escort is allowed to walk while Playwright performs later assertions.
    // This listener reads state only; it never pauses or advances the scene.
    const observation = { sample: null };
    const capture = event => {
      const night = event?.detail?.night || S?.nightMode;
      if (observation.sample || !night?._sector04?.active) return;
      observation.sample = {
        stage: night._sector04.stage,
        workerX: night._sector04.serviceGate?.workerX,
        gate: JSON.parse(JSON.stringify(TechOpsCampaign.load(localStorage).encounters?.serviceGate || null))
      };
      window.removeEventListener('techops:night-entered', capture);
    };
    observation.dispose = () => window.removeEventListener('techops:night-entered', capture);
    window.__serviceGateReviewMount = observation;
    // The runtime's existing listener mounts the encounter first. This
    // observer is registered afterward and samples within the same dispatch.
    window.addEventListener('techops:night-entered', capture);
    try {
      if (S.inDialog) closeDlg();
      TechOpsSector04Runtime.enterBrowser();
      capture(); // Existing Night sessions mount synchronously without an event.
    } catch (error) { observation.dispose(); throw error; }
  });
  try {
    await page.waitForFunction(() => window.v722?.active() || S?.nightMode?._sector04);
    if (await page.evaluate(() => !!window.v722?.active())) await page.keyboard.press('Escape');
    await page.waitForFunction(() => !!S?.nightMode?._sector04?.active);
    const mounted = await page.evaluate(() => window.__serviceGateReviewMount.sample);
    assert.ok(mounted, 'The actual Night mount must be observed before simulation resumes');
    return mounted;
  } finally {
    await page.evaluate(() => { window.__serviceGateReviewMount?.dispose(); delete window.__serviceGateReviewMount; });
  }
}
async function run(profile) {
  const result = { ...profile, status: 'running', checks: [], errors: [], failedRequests: [] };
  report.profiles.push(result);
  const context = await browser.newContext({ viewport: { width: profile.width, height: profile.height }, hasTouch: profile.touch, deviceScaleFactor: 1 });
  context.setDefaultTimeout(15000);
  await context.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  const page = await context.newPage();
  page.on('pageerror', error => result.errors.push(String(error.stack || error)));
  page.on('requestfailed', request => { if (request.url().startsWith(base)) result.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  const cdp = profile.touch ? await context.newCDPSession(page) : null;
  const click = async locator => {
    if (!profile.touch) return locator.click();
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    assert.ok(box && box.width && box.height, 'Touch control must have actual bounds');
    return page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  };
  const option = text => page.locator('#dlg-options button').filter({ hasText: text });
  const close = async () => { await click(option(/^Continue$/)); await page.waitForFunction(() => !S.inDialog); };
  const phase = async wanted => page.waitForFunction(value => TechOpsCampaign.load(localStorage).encounters?.serviceGate?.phase === value, wanted);
  const shot = label => page.screenshot({ path: `${out}/${profile.id}-${label}.png`, fullPage: true });
  const interact = async () => {
    if (profile.touch) await click(page.locator('#tb-interact'));
    else await page.keyboard.press('e');
  };
  async function moveRightTo(x) {
    assert.equal(await page.evaluate(() => S.inDialog), false, 'Movement begins outside dialogue');
    if (profile.touch) {
      const box = await page.locator('#dpad .d-right').boundingBox();
      assert.ok(box && box.width && box.height, 'Directional touch control is rendered');
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
    } else await page.keyboard.down('ArrowRight');
    try {
      await page.waitForFunction(target => S.inDialog || S.nightMode.x + S.nightMode.w / 2 >= target, x, { timeout: 25000 });
    } finally {
      if (profile.touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await page.keyboard.up('ArrowRight');
    }
  }
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' }); await ready(page);
    await click(page.locator('#btn-start')); await click(option('Standard')); await click(option('Clock in'));
    await page.waitForFunction(() => !!S && !S.nightMode);
    await page.evaluate(() => {
      const C = TechOpsCampaign, c = C.createInitialState();
      for (const [id, owner] of [['shipping_cannot_print', 'mike'], ['plating_workstation_down', 'amit'], ['impossible_access_event', 'mike']]) C.assignTicket(c, id, owner);
      C.completeStandup(c); C.completeWorkstation(c, { redInTheMirrorHeard: true, feliciaVideoSeen: true });
      for (const id of ['shipping_cannot_print', 'plating_workstation_down']) C.resolveTicket(c, id, { technicalResolution: true, verification: 'strong', humanOutcome: 'restored' });
      C.recordGhostEvidence(c, { id: 'badge_impossible_access', perspective: 'firsthand', discoveredBy: 'mike' });
      TechOpsSector04.enter(c); TechOpsSector04.insight(c); TechOpsSector04.severController(c); C.save(c, localStorage);
      if (S.inDialog) closeDlg(); save();
    });
    await enterCampaignNight(page);
    await page.evaluate(() => { const n = S.nightMode; n.x = 1640; n.y = 430 - n.h; n.vx = n.vy = 0; });
    assert.equal(await page.evaluate(() => S.nightMode.enemies.some(e => e.alive && e.campaignSector04Guard)), false, 'Isolated annex cannot respawn its guard');
    await interact(); await click(option('Continue to the service gate')); await phase('arrival'); await close();
    assert.equal((await snapshot(page)).day, 1);
    assert.ok((await snapshot(page)).clock >= 1447, 'After-midnight scene does not increment campaign day');
    result.checks.push('Actual terminal interaction enters the continuation; isolated annex stays resolved');

    await moveRightTo(495); await interact(); await phase('authorize'); await close(); await shot('reader');
    await interact(); await phase('release');
    const dispatched = await snapshot(page);
    assert.match(dispatched.dialog, /AEROTECH SECURITY — DESK/);
    assert.match(dispatched.dialog, /Our night patrol will meet you at the street exit/);
    assert.equal(dispatched.patrol?.label, 'AEROTECH SECURITY');
    assert.equal(dispatched.patrol?.visible, true);
    assert.equal(dispatched.gate.remoteReleaseCommitted, false);
    result.checks.push('AeroTech Security desk dispatches an identified site patrol before the remote event');
    await shot('security-dispatch'); await close();
    await interact(); await phase('egress');
    let observation = await snapshot(page);
    assert.ok(observation.gate.gatePowered && observation.gate.constructActive);
    assert.equal(observation.gate.egressVerified, false);
    await close(); await phase('escort');
    observation = await snapshot(page);
    assert.ok(observation.workerX <= 440 && observation.gate.gatePowered && observation.gate.constructActive);
    await close(); await shot('worker-outside');
    result.checks.push('Security authorization and physical latch action precede real worker crossing; power remains live');

    const savedGate = JSON.stringify((await snapshot(page)).gate);
    await page.evaluate(() => save()); await page.reload({ waitUntil: 'domcontentloaded' }); await ready(page);
    await click(page.locator('#btn-continue')); await page.waitForFunction(() => !!S);
    const restoredMount = await enterCampaignNight(page); await phase('escort');
    assert.equal(restoredMount.stage, 'service_gate');
    assert.equal(restoredMount.workerX, 440, 'The actual restored worker starts at the exact verified egress checkpoint');
    assert.equal(JSON.stringify(restoredMount.gate), savedGate, 'The real mount preserves the exact canonical rescue receipt');
    assert.equal(JSON.stringify((await snapshot(page)).gate), savedGate, 'Reload cannot replay facts or duplicate actors/events');
    result.reloadMount = restoredMount;
    result.checks.push('Reload restores the existing rescue checkpoint without a second worker or annex fight');

    await moveRightTo(1100);
    // Mike can lead the slower worker. Wait for her real arrival at the
    // locked passage before asking the existing interaction owner to open it.
    await page.waitForFunction(() => S.nightMode?._sector04?.serviceGate?.workerX === TechOpsServiceGate.LAYOUT.passageWaitX, null, { timeout: 15000 });
    observation = await snapshot(page);
    assert.equal(observation.gate.phase, 'escort', 'Worker arrival alone cannot advance the passage interaction');
    assert.equal(observation.gate.passageOpened, false, 'The passage remains locked until the authored intervention');
    await page.evaluate(() => { window.V67SET = Object.assign({}, window.V67SET, { volSfx: 0 }); });
    await interact(); await phase('await_remote');
    assert.match((await snapshot(page)).dialog, /one violin note/i);
    assert.equal((await snapshot(page)).gate.passageOpened, false);
    await shot('muted-violin');
    await click(option('Step clear and listen')); await phase('escort_safe');
    observation = await snapshot(page);
    assert.ok(observation.gate.passageOpened && !observation.gate.gatePowered && !observation.gate.constructActive);
    assert.equal(observation.gate.events.filter(e => e.action === 'remote_release').length, 1);
    await close(); await shot('remote-release');
    result.checks.push('Muted clue remains readable; releasing controls permits one atomic unknown intervention');

    await moveRightTo(1580); await phase('debrief');
    observation = await snapshot(page); assert.ok(observation.workerX >= 1520);
    assert.match(observation.dialog, /AEROTECH SECURITY — PATROL/); assert.match(observation.dialog, /Stay with me/);
    assert.match(observation.dialog, /It only happens after midnight. I reported it twice. Both reports were closed/);
    assert.match(observation.dialog, /AEROTECH SECURITY — DESK/); assert.match(observation.dialog, /Not from this desk/);
    assert.ok(observation.patrol?.visible && Math.abs(observation.patrol.x - observation.workerX) < patrolHandoffRange);
    result.patrolHandoff = { patrol: observation.patrol, workerX: observation.workerX };
    await shot('security-acknowledgment'); await close(); await shot('security-handoff');
    await interact(); await phase('complete');
    observation = await snapshot(page); assert.equal(observation.gate.evidence.length, 3); assert.equal(observation.day, 1);
    const reportBefore = JSON.stringify(observation.gate); await page.keyboard.press('e');
    assert.equal(JSON.stringify((await snapshot(page)).gate), reportBefore, 'Repeated input behind the modal cannot duplicate the report');
    await shot('report'); await click(option('Continue to Tuesday morning'));
    await page.waitForFunction(() => TechOpsCampaign.load(localStorage).flags.tuesday_morning_reached);
    if (await page.evaluate(() => !!window.v725?.active())) await page.locator('#v725-cine .day-cine-skip').click();
    await page.waitForFunction(() => !S.nightMode);
    assert.equal(JSON.stringify((await snapshot(page)).gate), reportBefore, 'Day transition keeps the report intact');
    await page.evaluate(() => { if (S.inDialog) closeDlg(); TechOpsCampaignNativeAct1.openTicketHistory(); });
    await click(option('After Hours — service-gate report'));
    assert.match(await page.locator('#dlg-text').innerText(), /SOURCE UNKNOWN/);
    await shot('tuesday-casebook');
    result.checks.push('Real patrol handoff and explicit report unlock Tuesday; next-day casebook preserves bounded evidence');
    assert.deepEqual(result.errors, []); assert.deepEqual(result.failedRequests, []);
    result.status = 'passed';
  } catch (error) {
    result.status = 'failed'; result.failure = String(error.stack || error);
    result.last = await snapshot(page).catch(() => null);
    await shot('failure').catch(() => {});
  } finally {
    await context.close();
    await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));
  }
}
try {
  await waitForServer();
  browser = await chromium.launch({ headless: true, ...(process.env.SERVICE_GATE_CHROMIUM_EXECUTABLE ? { executablePath: process.env.SERVICE_GATE_CHROMIUM_EXECUTABLE } : {}) });
  report.browserVersion = browser.version();
  for (const profile of profiles) await run(profile);
  report.status = report.profiles.length && report.profiles.every(p => p.status === 'passed') ? 'passed' : 'failed';
} catch (error) { report.status = 'unavailable'; report.failure = String(error.stack || error); }
finally {
  if (browser) await browser.close(); if (server) server.kill();
  await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (report.status !== 'passed') process.exitCode = 1;
}
