#!/usr/bin/env node
// Fixture-assisted acceptance for the Day workplace expansion.
// Morning unlock, floor positions, budget, priority and late-clock probes are
// declared fixtures. Case observations and outcomes use real rendered controls.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readlinkSync, readdirSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, relative } from 'node:path';
import { chromium } from 'playwright';

const port = Number(process.env.WORKPLACE_PORT || 4199);
const base = process.env.WORKPLACE_BASE_URL || `http://127.0.0.1:${port}/`;
const origin = new URL(base).origin;
const out = resolve(process.env.WORKPLACE_OUT_DIR || '/tmp/techops-workplace');
const allProfiles = [
  { id: 'desktop', width: 1280, height: 800, touch: false },
  { id: 'portrait', width: 390, height: 844, touch: true },
  { id: 'compact', width: 320, height: 568, touch: true },
  { id: 'landscape', width: 844, height: 390, touch: true }
];
const profiles = allProfiles.filter(p => !process.env.WORKPLACE_PROFILES || process.env.WORKPLACE_PROFILES.split(',').includes(p.id));
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function git(...args) { return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).trim(); }
function sourceIdentity() {
  // Review snapshots have no commit. Record the actual served bytes instead.
  try { git('rev-parse', '--show-toplevel'); } catch (_) {
    const root = process.cwd(), paths = [];
    function visit(directory) {
      for (const item of readdirSync(directory, { withFileTypes: true })) {
        const full = resolve(directory, item.name);
        if (item.isDirectory()) visit(full);
        else if (item.isFile()) paths.push(full);
      }
    }
    for (const item of readdirSync(root, { withFileTypes: true })) {
      if (item.isFile() && !item.name.startsWith('test_') && /\.(js|css|html|json)$/.test(item.name)) paths.push(resolve(root, item.name));
    }
    if (existsSync(resolve(root, 'assets'))) visit(resolve(root, 'assets'));
    paths.push(resolve(root, 'scripts/day_workplace_browser.mjs'));
    const files = paths.sort().map(path => ({ path: relative(root, path), bytes: lstatSync(path).size, sha256: hash(readFileSync(path)) }));
    return { kind: 'isolated-source-snapshot', scope: 'Root runtime JS/CSS/HTML/JSON excluding tests, all assets, and this harness; no candidate commit is claimed.', files, fingerprint: hash(JSON.stringify(files)) };
  }
  // Base commit plus each working-tree override identifies the actual candidate,
  // including new files that are not represented by `git diff HEAD` yet.
  const changed = git('diff', '--name-only', 'HEAD').split('\n').filter(Boolean);
  const added = git('ls-files', '--others', '--exclude-standard').split('\n').filter(Boolean);
  const files = [...new Set(changed.concat(added))].sort().map(path => {
    if (!existsSync(path)) return { path, kind: 'deleted', sha256: null };
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return { path, kind: 'symlink', sha256: hash(readlinkSync(path)) };
    if (!stat.isFile()) return { path, kind: 'directory', sha256: null };
    return { path, kind: 'file', sha256: hash(readFileSync(path)) };
  });
  const identity = { baseCommit: git('rev-parse', 'HEAD'), baseTree: git('rev-parse', 'HEAD^{tree}'), overrides: files };
  return { ...identity, fingerprint: hash(JSON.stringify(identity)) };
}
const report = {
  status: 'running', startedAt: new Date().toISOString(), browser: 'chromium', fixtureAssisted: true,
  scope: 'Production startup, real workplace and field controls, local asset operations, remote diagnosis and handoff, room readiness and save/Continue. Morning unlock, budget, exact station approaches with public modal entry in the same frame, and two priority/time probes are declared fixtures. Startup exercises the real floor-board buttons; all service actions use rendered controls. External requests are blocked. This is not an unassisted campaign playthrough, physical iPhone/Safari, decoded media or audible soundtrack certification.',
  fixtures: ['After real New Day / Standard / dispatch controls, production Campaign assignment, standup and workstation transitions establish the declared morning fixture with the company video deliberately skipped; the real shift clock, including the 08:30 Clear Head opening, is preserved.', 'Budget set to $1000 for procurement coverage; original procedural critical flags cleared for the baseline remote-support scenario.', 'Player placed at the actual world-generated station approach. For workplace panels, public TechOpsDayExperience.openWorkplace(tab) claims its modal in the placement frame so native biome entry cannot race. This also reopens lazy tools after Continue. No case observations, hypotheses, repairs or requester outcomes are manufactured.', 'The real toast API displays a deterministic shift notice during an unchanged modal hit-test audit, then dismisses it through that API.', 'P1 and 15:39 clock probes temporarily change priority/clock and restore their prior values.'],
  source: sourceIdentity(), executedBrowserChecks: 0,
  profiles: profiles.map(p => ({ ...p, status: 'not_run', stages: [], fixtures: [], layouts: [], screenshots: [], pageErrors: [], nativeTaps: 0, nativeClicks: 0 }))
};
let browser, server, activePage, activeResult;
await mkdir(out, { recursive: true });

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try { const r = await fetch(base); await r.arrayBuffer(); if (r.ok) return; } catch (_) {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw Error('Local workplace acceptance server unavailable: ' + base);
}
async function press(page, locator) {
  await locator.waitFor({ state: 'visible', timeout: 15000 });
  if (activeResult.touch) { await locator.tap({ timeout: 15000 }); activeResult.nativeTaps++; }
  else { await locator.click({ timeout: 15000 }); activeResult.nativeClicks++; }
}
const workControl = (page, action, value) => page.locator('[data-workplace-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : '')).first();
const dayControl = (page, action, value) => page.locator('[data-day-action="' + action + '"]' + (value ? '[data-value="' + value + '"]' : '')).first();
async function work(page, action, value) { await press(page, workControl(page, action, value)); }
async function day(page, action, value) { await press(page, dayControl(page, action, value)); }
async function stage(name, run) {
  activeResult.currentStage = name;
  console.log(activeResult.id + ': ' + name);
  const detail = await run();
  activeResult.stages.push({ name, status: 'pass', detail: detail ?? null });
  report.executedBrowserChecks++;
}
async function screenshot(page, name) {
  const path = `${out}/${activeResult.id}-${name}.png`;
  await page.screenshot({ path, fullPage: true });
  activeResult.screenshots.push({ name, path, sha256: hash(readFileSync(path)) });
}
async function auditLayout(page, name, selector = '#dialogue.day-workplace-mode') {
  const modal = page.locator(selector);
  await modal.waitFor({ state: 'visible' });
  const frame = await modal.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { bounds: r.toJSON(), width: innerWidth, height: innerHeight, bodyScrollWidth: document.body.scrollWidth,
      regions: [...el.querySelectorAll('.workplace-shell,.workplace-content,.workplace-grid,.day-console,.day-workspace,.day-evidence,.doors-field,.doors-pane')].map(n => ({ name: n.className, clientWidth: n.clientWidth, scrollWidth: n.scrollWidth })) };
  });
  assert(frame.bounds.left >= -1 && frame.bounds.top >= -1 && frame.bounds.right <= frame.width + 1 && frame.bounds.bottom <= frame.height + 1, name + ': modal stays in the viewport');
  assert(frame.bodyScrollWidth <= frame.width + 1, name + ': no page horizontal overflow');
  for (const region of frame.regions) assert(region.scrollWidth <= region.clientWidth + 1, name + ': horizontal overflow in ' + region.name);
  const targets = [];
  for (const control of await modal.locator('button,input,select,textarea').all()) {
    if (!await control.isVisible()) continue;
    await control.scrollIntoViewIfNeeded();
    const target = await control.evaluate(el => {
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { label: el.getAttribute('aria-label') || el.textContent || el.name || el.tagName, width: r.width, height: r.height, hit: hit === el || el.contains(hit) };
    });
    assert(target.width >= 43.9 && target.height >= 43.9, name + ': target smaller than 44px: ' + JSON.stringify(target));
    assert(target.hit, name + ': obscured control: ' + target.label);
    targets.push(target);
  }
  activeResult.layouts.push({ name, ...frame, targets });
  await page.locator('.workplace-content,.day-workspace,.day-evidence,.doors-pane').evaluateAll(nodes => nodes.forEach(n => { n.scrollTop = 0; }));
  return { name, targets: targets.length };
}
async function atStation(page, id, openDevice = false, workplaceTab = null) {
  assert(!(openDevice && workplaceTab), 'A placement fixture must select one modal owner');
  const placement = await page.evaluate(({ id, openDevice, workplaceTab }) => {
    if (S.inDialog) closeDlg();
    if (S.room) { if (typeof v69ExitRoom !== 'function') throw Error('Missing side-room exit'); v69ExitRoom(); }
    if (!TechOpsDayWorld.ensureWorld()) throw Error('Day station world is unavailable');
    const station = TechOpsDayWorld.stations().find(s => s.id === id);
    if (!station?.available || !station.approach || S.map[station.approach.y]?.[station.approach.x] !== 0) throw Error('No reachable station approach: ' + id);
    S.px = station.approach.x; S.py = station.approach.y;
    if (!TechOpsDayWorld.at(id)) throw Error('Fixture did not reach ' + id);
    if (openDevice && !TechOpsDayExperience.openDevice(id)) throw Error('Station refused device interaction: ' + id);
    // The public entry claims the existing modal synchronously before the next
    // game frame can turn this coordinate fixture into a side-room entry.
    if (workplaceTab && (!TechOpsDayExperience.openWorkplace(workplaceTab) || !S.inDialog)) throw Error('Station refused workplace modal: ' + id);
    TechOpsDayExperience.syncHud();
    return { station: id, approach: station.approach, scene: S.room?.id || 'floor', input: 'declared coordinate fixture', modalEntry: workplaceTab ? 'public openWorkplace in placement frame' : openDevice ? 'public openDevice in placement frame' : null, workplaceTab };
  }, { id, openDevice, workplaceTab });
  activeResult.fixtures.push(placement);
  if (workplaceTab) {
    await page.locator('.workplace-shell').waitFor({ state: 'visible', timeout: 15000 });
    assert.equal(await page.evaluate(({ id, workplaceTab }) => !S.room && S.inDialog && TechOpsDayWorld.at(id) && TechOpsDayWorkplace.active()?.tab === workplaceTab, { id, workplaceTab }), true, 'Placement retains the expected floor station and workplace modal');
  }
}
async function board(page, tab = 'overview') {
  if (!await page.locator('.workplace-shell').isVisible()) {
    if (await page.locator('#dialogue').isVisible()) await page.evaluate(() => closeDlg());
    await page.evaluate(() => TechOpsDayExperience.syncHud());
    await press(page, page.locator('[data-day-jobs]'));
    await press(page, page.locator('.dispatch [data-panel="work"]'));
    await page.locator('.workplace-shell').waitFor();
  }
  if (tab !== 'overview') await work(page, 'tab', tab);
}
async function startup(page) {
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.TechOpsProductionTitleExperience?.state().ready, null, { timeout: 45000 });
  await press(page, page.locator('#btn-start'));
  await press(page, page.locator('#dlg-options button').filter({ hasText: 'Standard' }));
  await press(page, page.locator('#dlg-options button').filter({ hasText: 'Clock in' }));
  await page.waitForFunction(() => window.S?.map && window.TechOpsDayExperience && window.TechOpsDayWorld && window.TechOpsCampaignNativeAct1);
  const fixture = await page.evaluate(() => {
    if (S.inDialog) closeDlg();
    if (S.room) v69ExitRoom();
    const productionClock = S.clock, clearHead = !!S._v733clear;
    const campaign = TechOpsCampaign.load(localStorage);
    if (!campaign.flags.standup_completed) {
      const owners = { shipping_cannot_print: 'mike', plating_workstation_down: 'amit', impossible_access_event: 'mike' };
      for (const [id, owner] of Object.entries(owners)) {
        if (!campaign.assignments[id]) TechOpsCampaign.assignTicket(campaign, id, owner);
      }
      TechOpsCampaign.completeStandup(campaign);
    }
    if (!campaign.flags.day_work_unlocked) TechOpsCampaign.completeWorkstation(campaign, { feliciaVideoSkipped: true });
    if (TechOpsCampaign.save(campaign, localStorage) === false) throw Error('Morning fixture could not be saved');
    S.meta.dayStandupIntroSeen = S.day;
    S.meta.dayWorkUnlocked = true; S.meta.ticketTimersActive = true;
    S.budget = 1000;
    const critical = S.tickets.map(t => ({ id: t.id, critical: !!t.critical }));
    S.tickets.forEach(t => { t.critical = false; });
    TechOpsCampaignNativeAct1.ensureWorld(); TechOpsDayWorld.ensureWorld(); TechOpsDayExperience.syncHud();
    return { morningUnlocked: true, setup: 'guarded production Campaign transitions; declared opening fixture', originalCritical: critical, budget: S.budget, productionClock, clearHead, clock: S.clock, canonicalFlags: campaign.flags, canonicalAssignments: campaign.assignments, canonicalTickets: Object.keys(campaign.tickets) };
  });
  activeResult.fixtures.push({ kind: 'morning-and-budget', ...fixture });
  assert.equal(fixture.clock, fixture.productionClock, 'Morning unlock fixture preserves the real production clock');
  if (fixture.clearHead) assert.equal(fixture.clock, 510, 'Clear Head keeps the production 08:30 opening for workplace transactions');
  await board(page);
  await auditLayout(page, 'overview');
  await screenshot(page, 'overview');
  assert.equal(await page.evaluate(() => TechOpsDayWorld.stations().filter(s => s.caseId && TechOpsDayWorkplaceCases.CASES[s.caseId]).length), 7);
}
async function linkedReports(page) {
  await work(page, 'close');
  await press(page, page.locator('[data-day-jobs]'));
  await page.locator('.day-field-queue').waitFor();
  await screenshot(page, 'dispatch');
  await press(page, page.locator('[data-panel="release"]'));
  await auditLayout(page, 'linked-reports');
  const state = () => page.evaluate(() => ({
    order: S.meta.workplace?.release, xp: S.xp, clock: S.clock,
    campaign: TechOpsCampaign.load(localStorage).tickets
  }));
  const start = await state();
  assert.equal(await page.locator('.release-map').innerText().then(t => t.includes('Paused')), false);
  for (const check of ['network','source','mirror','queue']) await work(page, 'release_observe', check);
  await page.mouse.move(0, 0);
  await screenshot(page, 'diagnosis');
  await work(page, 'release_hypothesis', 'cache');
  assert.equal((await state()).order.phase, 'diagnose');
  await work(page, 'release_hypothesis', 'publisher');
  await work(page, 'release_authorize');
  assert.equal(await workControl(page, 'release_repair').count(), 0, 'The publisher cannot be restarted from the floor');
  await work(page, 'route', 'mike_desk');
  assert.equal(await page.evaluate(() => TechOpsDayWorld.currentRoute()?.target?.id), 'mike_desk');
  await atStation(page, 'mike_desk', false, 'release');
  await work(page, 'release_repair');
  await work(page, 'release_technical');
  assert.equal((await state()).order.phase, 'requester');
  await work(page, 'release_quality');
  await work(page, 'release_assembly');
  const stale = await state();
  assert(stale.order.qualityVerified && stale.order.assemblyStale && !stale.order.assemblyVerified);
  assert.equal(stale.xp, start.xp);
  await screenshot(page, 'open-traveler');
  await work(page, 'release_refresh');
  await work(page, 'release_assembly');
  const done = await state();
  assert.equal(done.order.phase, 'complete');
  assert.equal(done.clock - start.clock, 28);
  assert.equal(done.xp - start.xp, 25);
  assert.deepEqual(done.campaign, start.campaign);
  await screenshot(page, 'linked-complete');
  return { phase: done.order.phase, elapsed: done.clock - start.clock, reward: done.xp - start.xp };
}

async function priorityAndTime(page) {
  await work(page, 'tab', 'remote');
  await work(page, 'request', 'remote_vpn_profile');
  const baseline = await page.evaluate(() => ({ clock: S.clock, critical: S.tickets.map(t => !!t.critical) }));
  const priorityTicket = await page.evaluate(() => {
    const index = S.tickets.findIndex(t => !t.done && !t.ambient);
    if (index < 0) throw Error('No active procedural ticket for the priority fixture');
    S.tickets[index].critical = true; TechOpsDayWorkplace.render();
    return { index, id: S.tickets[index].id };
  });
  assert.equal(await workControl(page, 'remote_consent', 'remote_vpn_profile').isDisabled(), true, 'P1 office incident blocks lower-priority remote session');
  await page.evaluate(critical => { S.tickets.forEach((t, i) => { t.critical = critical[i]; }); S.clock = 939; TechOpsDayWorkplace.render(); }, baseline.critical);
  assert.equal(await workControl(page, 'remote_consent', 'remote_vpn_profile').isDisabled(), true, 'Late-shift session reserves verification time');
  const unchanged = await page.evaluate(() => S.meta.workplace?.remote.remote_vpn_profile.phase || 'queued');
  assert.equal(unchanged, 'queued');
  await page.evaluate(({ clock, critical }) => { S.clock = clock; S.tickets.forEach((t, i) => { t.critical = critical[i]; }); TechOpsDayWorkplace.render(); }, baseline);
  assert.equal(await workControl(page, 'remote_consent', 'remote_vpn_profile').isDisabled(), false);
  activeResult.fixtures.push({ kind: 'priority-and-clock', p1Probe: priorityTicket, lateClock: 939, restored: baseline });
}
async function toastLayer(page) {
  await page.evaluate(() => {
    if (typeof toast !== 'function') throw Error('The production toast API is unavailable');
    toast('<b>Modal-layer regression</b><br>A delayed shift notice must remain behind workplace controls at every viewport.', 30000);
  });
  const notice = page.locator('#toast');
  await notice.waitFor({ state: 'visible' });
  activeResult.fixtures.push({ kind: 'visible-shift-toast', api: 'toast', effect: 'presentation only; no gameplay state change' });
  try {
    const layout = await auditLayout(page, 'workplace-with-visible-toast');
    assert.equal(await notice.isVisible(), true, 'The toast remains present throughout the strict control hit-test audit');
    return { ...layout, toastVisibleDuringAudit: true };
  } catch (error) {
    await screenshot(page, 'toast-obstruction');
    throw error;
  } finally {
    await page.evaluate(() => toast('', 0));
    await notice.waitFor({ state: 'hidden' });
  }
}
async function assetOperations(page) {
  await atStation(page, 'mike_desk', false, 'inventory');
  await work(page, 'asset', 'OPS-KBD-001');
  await page.locator('[data-workplace-input="assignee"]').fill('Priya');
  await page.locator('[data-workplace-input="location"]').fill('Engineering desk 4');
  await work(page, 'checkout', 'OPS-KBD-001');
  assert.equal(await page.evaluate(() => S.meta.workplace.assets.find(a => a.id === 'OPS-KBD-001').status), 'assigned');
  await work(page, 'return', 'OPS-KBD-001');
  assert.equal(await page.evaluate(() => S.meta.workplace.assets.find(a => a.id === 'OPS-KBD-001').status), 'inspection');
  await work(page, 'inspect', 'OPS-KBD-001');
  const before = await page.evaluate(() => ({ clock: S.clock, revision: S.meta.workplace.revision }));
  await page.locator('[data-workplace-input="serial"]').fill('MISMATCH');
  await work(page, 'reconcile', 'OPS-KBD-001');
  await page.locator('.workplace-feedback[data-error="true"]').waitFor();
  assert.deepEqual(await page.evaluate(() => ({ clock: S.clock, revision: S.meta.workplace.revision })), before);
  const serial = await page.evaluate(() => S.meta.workplace.assets.find(a => a.id === 'OPS-KBD-001').serial);
  await page.locator('[data-workplace-input="serial"]').fill(serial); await work(page, 'reconcile', 'OPS-KBD-001');
  await auditLayout(page, 'asset-record'); await screenshot(page, 'asset-record');
  await work(page, 'tab', 'inventory'); await work(page, 'asset', 'OPS-MAC-001');
  await page.locator('[data-workplace-input="spareId"]').selectOption('OPS-MAC-002');
  await work(page, 'replace', 'OPS-MAC-001');
  const replacement = await page.evaluate(() => S.meta.workplace.assets.filter(a => ['OPS-MAC-001', 'OPS-MAC-002'].includes(a.id)).map(a => ({ id: a.id, status: a.status, assignee: a.assignee })));
  assert.deepEqual(replacement, [{ id: 'OPS-MAC-001', status: 'retired', assignee: '' }, { id: 'OPS-MAC-002', status: 'assigned', assignee: 'Design engineer' }]);
  await work(page, 'tab', 'inventory'); await work(page, 'tab', 'procurement');
  await workControl(page, 'order', 'keyboard').evaluate(el => { window.__workplaceRetainedOrder = el; });
  await work(page, 'order', 'keyboard');
  const ordered = await page.evaluate(() => ({ budget: S.budget, clock: S.clock, orders: S.meta.workplace.orders.length }));
  await page.evaluate(() => window.__workplaceRetainedOrder.onclick());
  assert.deepEqual(await page.evaluate(() => ({ budget: S.budget, clock: S.clock, orders: S.meta.workplace.orders.length })), ordered, 'Detached prior order callback cannot create a second purchase');
  assert.equal(await workControl(page, 'receive', 'PO-0001').isDisabled(), true, 'Delivery cannot arrive in the ordering shift');
  await screenshot(page, 'procurement');
  return { replacement, staleOrderRejected: true, ordered };
}
async function remoteSupport(page, id, handoff = false) {
  await board(page, 'remote'); await work(page, 'request', id);
  const def = await page.evaluate(id => TechOpsDayWorkplaceModel.REMOTE_DEFINITIONS[id], id);
  await work(page, 'remote_consent', id);
  for (const clue of def.evidence) await work(page, 'remote_observe', id + '/' + clue.id);
  if (!handoff) {
    const wrong = def.hypotheses.find(h => h.id !== def.correctHypothesis);
    await work(page, 'remote_hypothesis', id + '/' + wrong.id);
    assert.equal(await page.evaluate(id => S.meta.workplace.remote[id].phase, id), 'inspect');
  }
  await work(page, 'remote_hypothesis', id + '/' + def.correctHypothesis);
  await auditLayout(page, 'remote-' + id); await screenshot(page, id);
  if (handoff) {
    assert.equal(await workControl(page, 'remote_authorize', id).count(), 0, 'Physical repair has no remote approval shortcut');
    assert.equal(await workControl(page, 'remote_repair', id).count(), 0, 'Physical repair has no remote fix button');
    await page.locator('[data-workplace-input="reason"]').fill('Damaged socket verified with the teammate. Use the built-in display until Berlin hardware support delivers and verifies a replacement.');
    await page.locator('[data-workplace-input="owner"]').fill('Berlin hardware support');
    await work(page, 'remote_handoff', id);
    const req = await page.evaluate(id => S.meta.workplace.remote[id], id);
    assert.equal(req.status, 'handed_off'); assert.equal(req.requesterVerified, false);
    return { request: id, status: req.status, owner: req.disposition.owner };
  }
  for (const action of ['remote_authorize', 'remote_repair', 'remote_technical']) await work(page, action, id);
  assert.equal(await page.evaluate(id => S.meta.workplace.remote[id].status, id), 'open', 'Technical success does not claim requester success');
  await work(page, 'remote_requester', id);
  const req = await page.evaluate(id => S.meta.workplace.remote[id], id);
  assert.equal(req.status, 'complete'); assert.equal(req.requesterVerified, true);
  return { request: id, status: req.status, evidence: req.evidence };
}
async function surface(page, desired) {
  const actual = await page.evaluate(() => TechOpsDayExperience.active()?.surface);
  if (actual !== desired) await day(page, desired);
  if (desired === 'screen') await page.locator('.doors-field').waitFor();
}
async function app(page, id) {
  await surface(page, 'screen');
  await day(page, 'doors-home'); await day(page, 'doors-open', id);
}
async function fieldCase(page, id, capture = false) {
  await atStation(page, id, true);
  const def = await page.evaluate(id => TechOpsDayCases.definition(id), id);
  if (capture) {
    await page.locator('.day-device-stage svg').waitFor();
    await auditLayout(page, 'physical-' + id, '#dialogue.day-device-mode'); await screenshot(page, id + '-physical');
  }
  for (const clue of def.evidence) {
    await surface(page, clue.surface);
    if (clue.surface === 'screen') await app(page, 'device');
    const control = clue.surface === 'physical' ? page.locator('.day-hotspot-labels [data-day-action="observe"][data-value="' + clue.id + '"]') : dayControl(page, 'observe', clue.id);
    await press(page, control);
  }
  await app(page, 'order'); await day(page, 'hypothesis', def.correctHypothesis); await day(page, 'authorize');
  if (def.repairSurface === 'physical') { await surface(page, 'physical'); await day(page, 'repair'); }
  else { await app(page, 'device'); await day(page, 'repair'); }
  await app(page, 'device'); await day(page, 'technical');
  assert.equal(await page.evaluate(id => S.meta.dayCases[id].phase, id), 'requester');
  await app(page, 'order'); await day(page, 'requester');
  const outcome = await page.evaluate(id => ({ record: S.meta.dayCases[id], award: S.meta.workplace.fieldAwards[id], clock: S.clock }), id);
  assert.equal(outcome.record.phase, 'complete'); assert.equal(outcome.record.requesterVerified, true); assert.equal(outcome.award, 1);
  if (capture) await screenshot(page, id + '-verified');
  await day(page, 'exit');
  return { caseId: id, phase: outcome.record.phase, evidence: outcome.record.evidence, awardedDay: outcome.award, clock: outcome.clock };
}
async function rooms(page) {
  const outcomes = [];
  for (const roomId of ['harbor_meet', 'orchard_teams']) {
    const room = await page.evaluate(id => TechOpsDayWorkplaceModel.ROOMS[id], roomId);
    await atStation(page, room.stationId, false, 'rooms');
    for (const check of room.checks) await work(page, 'room_check', roomId + '/' + check.id);
    const state = await page.evaluate(id => S.meta.workplace.rooms[id], roomId);
    assert.equal(state.verified, true); assert.equal(state.checks.length, 7);
    outcomes.push({ roomId, checks: state.checks });
  }
  await auditLayout(page, 'room-readiness'); await screenshot(page, 'room-readiness');
  return outcomes;
}
async function continueSaved(page) {
  const saved = await page.evaluate(() => {
    if (save() === false) throw Error('Cannot save workplace acceptance checkpoint');
    return { workplace: structuredClone(S.meta.workplace), cases: structuredClone(S.meta.dayCases), clock: S.clock, budget: S.budget, xp: S.xp };
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.TechOpsProductionTitleExperience?.state().ready, null, { timeout: 45000 });
  await press(page, page.locator('#btn-continue'));
  await page.waitForFunction(() => window.S?.map && window.TechOpsDayExperience);
  const resumed = await page.evaluate(() => ({ workplace: S.meta.workplace, cases: S.meta.dayCases, clock: S.clock, budget: S.budget, xp: S.xp }));
  assert.deepEqual(resumed, saved, 'Continue retains exact inventory, work, rewards and shift clock');
  let interruption = null;
  const queueLabel = '⏰ "I\'ll come by — put it in the queue"';
  const queue = page.getByRole('button', { name: queueLabel, exact: true });
  if (await queue.isVisible()) {
    const title = await page.locator('#dlg-name').innerText();
    assert.match(title, /^🙋 .+ flags you down$/, 'Only the known ambient queue prompt is handled after Continue');
    await press(page, queue);
    interruption = { title, choice: queueLabel, input: activeResult.touch ? 'native tap' : 'native click', effect: 'Acknowledged the existing request; its queue cooldown and stress response use the production callback.' };
  }
  assert.equal(await page.evaluate(() => !!S.inDialog), false, 'Continue must not silently dismiss an unrecognized dialogue');
  // Startup already exercises the real floor-board buttons. Reuse the declared
  // same-frame placement/modal fixture here to restore only lazy definitions/UI.
  await atStation(page, 'mike_desk', false, 'report');
  assert.deepEqual(await page.evaluate(() => ({ workplace: S.meta.workplace, cases: S.meta.dayCases, clock: S.clock, budget: S.budget, xp: S.xp })), saved, 'Reopening lazy tools cannot recreate jobs or duplicate rewards');
  await auditLayout(page, 'resumed-handoff'); await screenshot(page, 'resumed-handoff');
  return { clock: saved.clock, budget: saved.budget, xp: saved.xp, fieldCases: Object.keys(saved.cases), orderCount: saved.workplace.orders.length, interruption };
}

try {
  if (!profiles.length) throw Error('WORKPLACE_PROFILES selected no profiles');
  const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  // Use only the explicitly supplied executable or installed Playwright build.
  // Never download or search alternate hosts from this acceptance script.
  report.browserExecutable = executablePath || chromium.executablePath();
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  report.browserVersion = browser.version();
  if (!process.env.WORKPLACE_BASE_URL) server = spawn('python3', ['scripts/media_http_server.py', '--port', String(port), '--bind', '127.0.0.1'], { stdio: 'ignore' });
  await waitForServer();
  for (const result of report.profiles) {
    activeResult = result; result.status = 'running';
    const context = await browser.newContext({ viewport: { width: result.width, height: result.height }, hasTouch: result.touch, isMobile: result.touch, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await context.route('**/*', route => {
      const url = route.request().url();
      return url.startsWith(origin + '/') || /^(data|blob):/.test(url) ? route.continue() : route.abort();
    });
    const page = await context.newPage(); activePage = page;
    page.setDefaultTimeout(15000);
    page.on('pageerror', error => result.pageErrors.push(String(error.stack || error)));
    await stage('production-start-and-overview', () => startup(page));
    await stage('workplace-modal-above-day-toast', () => toastLayer(page));
    await stage('priority-and-remaining-shift-guards', () => priorityAndTime(page));
    await stage('dt214-linked-reports', () => linkedReports(page));
    await stage('asset-lifecycle-and-stale-order', () => assetOperations(page));
    await stage('remote-vpn-complete', () => remoteSupport(page, 'remote_vpn_profile'));
    await stage('physical-remote-handoff', () => remoteSupport(page, 'remote_display_damage', true));
    const ids = await page.evaluate(() => Object.keys(TechOpsDayWorkplaceCases.CASES));
    const run = result.id === 'desktop' ? ids : ['meet_room_audio', 'meet_room_camera', 'teams_room_account', 'desk_keyboard_pairing', 'apple_laptop_enrollment'];
    for (const id of run) await stage('field-' + id, () => fieldCase(page, id, ['meet_room_audio', 'desk_keyboard_pairing', 'apple_laptop_enrollment'].includes(id)));
    await stage('both-room-readiness-checklists', () => rooms(page));
    await stage('checkpoint-and-continue', () => continueSaved(page));
    assert.deepEqual(result.pageErrors, [], 'Production runtime raised page errors');
    if (result.touch) assert(result.nativeTaps > 0 && result.nativeClicks === 0, 'Touch profile must use real tap delivery');
    result.status = 'pass'; delete result.currentStage;
    await context.close(); activePage = null;
  }
  report.sourceAtCompletion = sourceIdentity();
  assert.equal(report.sourceAtCompletion.fingerprint, report.source.fingerprint, 'Source changed during browser validation; rerun against a stable candidate');
  report.status = 'pass';
} catch (error) {
  report.error = String(error.stack || error);
  const environmentBlocked = !browser && /Executable doesn't exist|executable.*not.*exist|ENOENT|EACCES|Failed to launch|browserType\.launch/i.test(report.error);
  report.status = environmentBlocked ? 'blocked' : 'fail';
  if (activeResult) activeResult.status = 'fail';
  if (activePage) {
    try { await screenshot(activePage, 'failure'); } catch (_) {}
    try { report.failureDOM = await activePage.locator('#dialogue').innerText(); } catch (_) {}
  }
  process.exitCode = 1;
} finally {
  report.finishedAt = new Date().toISOString();
  if (browser) await browser.close();
  if (server) server.kill();
  await writeFile(`${out}/report.json`, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ status: report.status, executedBrowserChecks: report.executedBrowserChecks, report: `${out}/report.json`, profiles: report.profiles.map(p => ({ id: p.id, status: p.status, stages: p.stages.length, taps: p.nativeTaps, pageErrors: p.pageErrors.length })), error: report.error?.split('\n')[0] }, null, 2));
}
