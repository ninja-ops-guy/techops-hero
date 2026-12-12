// Browser-driver policy only. Observe the real M1 interaction predicate from
// v736_hooks.js; never write positions, puzzle flags, or mission/save state.
export function localHiddenBayExitSnapshot(readyOnly = false) {
  const n = window.NM, c = n?._v736, s = window.S;
  const coop = window.TechOpsGoodDogsCoop;
  const row = window.TechOpsLevelRegistry?.goodDogsMission(1);
  const target = Number(row?.target) || 1460;
  const characters = c?.chars;
  const pairLive = ['katrin', 'manchez'].every(id => {
    const ch = characters?.[id];
    return !!ch && ch.hp > 0 && !ch.downed && !ch.out;
  });
  const evidence = {
    mission: c?.m ?? null, metaMission: s?.meta?._v736?.m ?? null,
    mode: coop?.mode() ?? null, x: n?.x ?? null,
    partnerX: c?.partner?.x ?? null, target, exitX: target - 35,
    regroupTolerance: 180,
    distance: n && c?.partner ? Math.abs(c.partner.x - n.x) : null,
    trailComplete: !!n?._gbWaldoTrailComplete,
    puzzleComplete: !!coop?.complete(1), pairLive,
    blocked: !coop || !!coop.blocked() || !!s?.inDialog || !!c?.ending || !!c?.resolving,
    vx: n?.vx ?? null, partnerVx: c?.partner?.vx ?? null
  };
  evidence.ready = !!(s?.nightMode && evidence.mission === 1 && evidence.metaMission === 1 &&
    evidence.mode === 'local' && !evidence.blocked && pairLive &&
    evidence.puzzleComplete && evidence.trailComplete &&
    Number.isFinite(evidence.x) && Number.isFinite(evidence.partnerX) &&
    evidence.x >= evidence.exitX && evidence.distance < evidence.regroupTolerance);
  // Settling is a driver guard, not a new gameplay requirement. A sampled
  // crossing of the threshold must not authorize USE while still drifting back.
  evidence.settled = Number.isFinite(evidence.vx) && Number.isFinite(evidence.partnerVx) &&
    Math.abs(evidence.vx) < .1 && Math.abs(evidence.partnerVx) < .1;
  return readyOnly ? (evidence.ready && evidence.settled ? evidence : false) : evidence;
}

// moveDogTo is the existing trusted-keyboard route driver, passed explicitly
// so scheduling/negative cases can be tested without launching a browser.
export async function enterLocalHiddenBay(page, moveDogTo) {
  let before = null;
  try {
    const initial = await page.evaluate(localHiddenBayExitSnapshot);
    // Regroup P2 first. Runtime #888 showed that pair settling can pull P1
    // ~16 px back after moveDogTo returns, so finish near the authored target
    // instead of only 15 px inside the production exit threshold.
    await moveDogTo(page, initial.target - 50, {player: 2, tolerance: 5});
    await moveDogTo(page, initial.target - 5, {player: 1, tolerance: 5});
    const ready = await page.waitForFunction(localHiddenBayExitSnapshot, true, {timeout: 5000});
    try { before = await ready.jsonValue(); } finally { await ready.dispose(); }
    // Exactly one real interaction. Do not retry USE or synthesize progression.
    await page.keyboard.press('KeyE');
    const advanced = await page.waitForFunction(() => window.S?.meta?._v736?.m === 2, null, {timeout: 5000});
    await advanced.dispose();
    return {before, after: await page.evaluate(localHiddenBayExitSnapshot)};
  } catch (cause) {
    const observed = await page.evaluate(localHiddenBayExitSnapshot).catch(() => null);
    const error = new Error('Local co-op M1 -> M2 exit failed: ' + JSON.stringify({before, observed}), {cause});
    error.exitEvidence = {before, observed};
    throw error;
  }
}

// Hold exactly the wrapper under test. The title can disable its button
// before the Good Dogs authority arrives. Both scripts use async=false and
// the authority may be behind this request in the browser's execution queue.
export async function openCoopTitle(page, base, mode, evidence) {
  const local = mode === 'local';
  const pattern = /\/production_wrapper_guard\.js(?:\?.*)?$/;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  evidence.heldRequests = 0;
  const held = [];
  const intercept = route => {
    evidence.heldRequests++;
    const pending = gate.then(() => route.continue());
    held.push(pending);
    return pending;
  };
  if (local) await page.route(pattern, intercept);
  try {
    // bg_noc.js begins the production stack at DOMContentLoaded. Loading the
    // parser scripts must not use the ten-second gameplay action deadline.
    evidence.phase = 'navigation';
    await page.goto(base, {waitUntil: 'domcontentloaded', timeout: 60000});
    if (local) {
      evidence.phase = 'disabled title';
      const pending = await page.waitForFunction(() => !!(
        document.querySelector('script[data-production-bootstrap="production_wrapper_guard.js"]') &&
        document.querySelector('#btn-v736')?.disabled === true &&
        window.__productionTitleReadiness?.ready === false
      ), null, {timeout: 20000});
      await pending.dispose();
      await page.evaluate(() => document.querySelector('#btn-v736').click());
      await page.waitForTimeout(150);
      if (!evidence.heldRequests) throw Error('Wrapper hold never intercepted a request');
      if (await page.evaluate(() => !!document.querySelector('#gd-mode-solo') || !!window.NM?._v736))
        throw Error('Early title input entered campaign before production readiness');
      evidence.earlyInputRejected = true;
    }
  } finally {
    release();
    // Removing an in-flight route can make Playwright release it twice.
    // Drain the actual continuations before removing the handler.
    if (local) {
      try { await Promise.all(held); }
      finally { await page.unroute(pattern, intercept); }
    }
  }
  evidence.phase = 'production readiness';
  const ready = await page.waitForFunction(() => !!(
    window.TechOpsGoodBoysButtonHardFix?.VERSION >= 16 &&
    window.TechOpsGoodBoysButtonHardFix.depsReady() &&
    window.__productionTitleReadiness?.ready === true &&
    document.querySelector('#btn-v736')?.disabled === false
  ), null, {timeout: 20000});
  await ready.dispose();
  evidence.phase = 'ready';
}

// Mission metadata can appear while the home scene still owns input.
// Keep one trusted edge per player and observe the real displacement before
// releasing it. The caller independently checks both dogs for cross-talk.
export async function moveLocalPlayer(page, player, origin) {
  const key = player === 2 ? 'KeyD' : 'ArrowRight';
  await page.keyboard.down(key);
  try {
    const moved = await page.waitForFunction(({player, origin}) => {
      const n = window.NM;
      const x = player === 2 ? n?._v736?.partner?.x : n?.x;
      return Number.isFinite(x) && x - origin >= 25;
    }, {player, origin}, {timeout: 1500});
    await moved.dispose();
  } finally {
    await page.keyboard.up(key);
  }
}
