/* A Day player may leave the browser without a keyup or touchend. Capture the
   free floor once per suspension, using the same save transaction as gameplay.
   Night and Good Dogs retain their own checkpoint and completion owners. */
(function (root) {
  'use strict';
  const doc = root?.document;
  if (!doc?.addEventListener || !root.addEventListener || root.TechOpsShiftGuard) return;

  const profileKey = root.TechOpsSaveKeys?.day || 'techops_save';
  const sceneKey = root.TechOpsSaveKeys?.dayCheckpoint || 'techops_day_checkpoint_v1';
  const status = { last: 'idle', attempts: 0, saved: 0, failures: 0, conflicts: 0 };
  const notices = {
    conflict: 'The saved shift changed elsewhere. This tab kept its progress in memory. Check the other tab before continuing.',
    unavailable: 'Browser storage is unavailable. Keep this tab open until the shift can be saved.',
    failed: 'The background save failed. Keep this tab open and check browser storage before leaving.',
    partial: 'Your profile saved, but your place on the floor did not. Keep this tab open until the next successful save.'
  };
  const stale = new WeakMap();
  let busy = false, settled = false, notice = null;
  const state = () => typeof S !== 'undefined' ? S : root.S;

  function day(s) {
    return !!(s?.meta && s.map && !s.nightMode && !s.meta._standaloneMode &&
      !s.meta.nightVisit?.active && !root.__productionDesiredMode &&
      !root.__techopsAlternateStartMode && !root.__v737NightStartIntent &&
      (!root.__productionActiveMode || root.__productionActiveMode === 'day'));
  }

  function visible(id) {
    const el = doc.getElementById?.(id);
    return el && !el.hidden && !el.classList.contains('hidden') && el.style?.display !== 'none';
  }

  function freeFloor(s) {
    return day(s) && !s.room && !s.inDialog && !s.inBattle && !s.paused && !s.gameOver &&
      !s.won && !(typeof panelOpen !== 'undefined' && panelOpen) && !(typeof eodOpen !== 'undefined' && eodOpen) &&
      Number.isInteger(s.px) && Number.isInteger(s.py) && s.map[s.py]?.[s.px] === 0 &&
      Array.isArray(s.npcs) && Array.isArray(s.tickets) && !root.TechOpsPresentationDirector?.isBlocking?.() &&
      !['title-screen', 'dialogue', 'battle', 'panel', 'eod', 'v67-settings'].some(visible);
  }

  // Release the held set as well as the stick. Otherwise the next d-pad press
  // replays a direction lost when the tab was put in the background.
  function release() {
    const s = state();
    if (!day(s)) return;
    if (typeof keys !== 'undefined') for (const key of Object.keys(keys)) keys[key] = false;
    if (typeof held !== 'undefined') {
      for (const button of held) button.classList.remove('held');
      held.clear();
    }
    if (typeof joy !== 'undefined') joy.x = joy.y = 0;
    if (typeof moveAcc !== 'undefined') moveAcc = 0;
    s.moving = false;
  }

  function ownsProfile(s) {
    // Do not recreate a deleted run, adopt another tab's revision or overwrite
    // unparseable storage during eviction. Explicit Continue owns migration.
    if (stale.has(s) && stale.get(s) === s._saveRevision) return false;
    const raw = root.localStorage.getItem(profileKey);
    let stored;
    try { stored = JSON.parse(raw); } catch (_) { return false; }
    const a = stored?.meta?.seeWorldLink, b = s.meta.seeWorldLink;
    return stored?._saveRevision === s._saveRevision && stored.day === s.day &&
      stored._profileSchemaVersion === PROFILE_SAVE_SCHEMA_VERSION &&
      !!stored.meta && typeof stored.meta === 'object' && !Array.isArray(stored.meta) &&
      !stored.meta._standaloneMode && a?.profileId === b?.profileId && a?.runId === b?.runId;
  }

  function outcome(last, s) {
    status.last = last;
    if (last === 'saved') status.saved++;
    if (last === 'conflict') status.conflicts++;
    if (last === 'failed' || last === 'unavailable' || last === 'partial') status.failures++;
    // Retry a rejected write if pagehide follows visibilitychange. A partial
    // commit has already rotated the profile, so leave its backup intact.
    settled = last === 'saved' || last === 'partial' || last === 'conflict' || last === 'blocked';
    notice = notices[last] ? { state: s, message: notices[last] } : null;
  }

  function suspend() {
    if (busy || settled) return;
    busy = true;
    const s = state();
    try {
      release();
      if (!freeFloor(s) || typeof save !== 'function') return outcome('blocked', s);
      if (!Number.isSafeInteger(s._saveRevision) || s._saveRevision < 1) return outcome('failed', s);
      if (!ownsProfile(s)) return outcome('conflict', s);
      status.attempts++;
      if (save() !== true) return outcome('failed', s);
      outcome(root.__techopsCheckpointError ? 'partial' : 'saved', s);
    } catch (error) {
      root.__techopsSaveError = String(error?.message || error);
      outcome('unavailable', s);
    } finally {
      busy = false;
    }
  }

  function resume() {
    if (doc.hidden || doc.visibilityState === 'hidden') return;
    settled = false;
    const pending = notice;
    notice = null;
    if (pending && pending.state === state() && day(pending.state) && typeof toast === 'function')
      toast(pending.message, 5600);
  }

  root.TechOpsShiftGuard = Object.freeze({ diagnostics: () => ({ ...status }) });
  root.addEventListener('blur', release);
  root.addEventListener('pagehide', suspend);
  root.addEventListener('pageshow', resume);
  doc.addEventListener('visibilitychange', () => {
    if (doc.hidden || doc.visibilityState === 'hidden') suspend();
    else resume();
  });
  root.addEventListener('storage', event => {
    // A profile revision can collide across tabs within the same millisecond.
    // Hold off even in that case until an explicit save or a new run takes over.
    if (event.key !== null && event.key !== profileKey && event.key !== sceneKey) return;
    const s = state();
    if (day(s)) stale.set(s, s._saveRevision);
  });
})(typeof window !== 'undefined' ? window : null);
