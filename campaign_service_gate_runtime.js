/* TechOps Hero — playable service-gate continuation.
 * Campaign facts belong to TechOpsServiceGate. This adapter owns only the
 * current Night scene, bounded actor motion, contextual interactions and art.
 * It has no frame loop, input listener, separate save key or reward authority.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TechOpsServiceGateRuntime = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var INTERACT_RANGE = 76, WORKER_SPEED = 90, MAX_LEAD = 116, REMOTE_CLEAR_SECONDS = 0.45;
  var WORKER_SLOT = "shipping.clerk.idle";
  var WORKER_ANCHOR = { width: 256, height: 512, feetY: 498 / 512, cx: 0.5, bboxH: 385 / 512 };
  function model() { if (!root.TechOpsServiceGate) throw new Error("TechOpsServiceGate is required"); return root.TechOpsServiceGate; }
  function layout() { return model().LAYOUT; }
  function active(night) { return !!(night && night._sector04 && night._sector04.active && night._sector04.stage === "service_gate"); }
  function local(night) { return active(night) ? night._sector04.serviceGate : null; }
  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }
  function playerX(night) { return Number(night.x || 0) + Number(night.w || 22) / 2; }
  function cameraTarget(night, width) {
    var rt = local(night), x = Number(night && night.x) || 0;
    if (!rt || ["arrival", "authorize", "release", "egress"].indexOf(rt.snapshot.phase) < 0) return x;
    // The existing Night camera still interpolates and owns the viewport.
    // At the gate, keep the single construct in frame on compact canvases
    // while Mike approaches the reader. Normal escort framing then resumes.
    var view = Math.max(1, Number(width) || 960);
    return Math.min(x, layout().constructX - 55 + view / 2.4 - 12);
  }
  function browserNight() { return root.S && root.S.nightMode || null; }
  function loadCampaign() { return root.TechOpsCampaign.load(root.localStorage); }
  function saveCampaign(campaign) { return root.TechOpsCampaign.save(campaign, root.localStorage); }
  function closeDialog() { if (root.closeDlg) root.closeDlg(); }
  function escapeHtml(value) { return String(value).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
  function blocked() {
    var s = root.S;
    return !!(s && (s.inDialog || s.inBattle || s.paused || s.gameOver) || root.document && root.document.hidden);
  }
  function inputReleased() {
    var k, j;
    try { k = typeof keys !== "undefined" ? keys : root.keys; } catch (_) { k = root.keys; }
    try { j = typeof joy !== "undefined" ? joy : root.joy; } catch (_) { j = root.joy; }
    if (k && Object.keys(k).some(function (key) { return !!k[key]; })) return false;
    return !j || Math.abs(Number(j.x) || 0) < 0.12 && Math.abs(Number(j.y) || 0) < 0.12;
  }
  function resetControls(night) {
    night.vx = 0; night.vy = 0; night.block = false; night.jHeld = false;
    night.dashT = 0; night.jabAnim = 0; night.flip = 0; night.hitStop = 0;
    if (root.TechOpsNightInput && root.TechOpsNightInput.reset) root.TechOpsNightInput.reset();
  }
  function establishNightTime(night) {
    var s = root.S, target = 1447; // 00:07, still the first campaign workday
    if (!s || s.nightMode !== night || Number(s.clock) >= target) return false;
    var current = Number(s.clock) || 1080;
    if (root.TechOpsNightRuntime && root.TechOpsNightRuntime.advance) root.TechOpsNightRuntime.advance(target - current);
    else s.clock = target;
    s.meta = s.meta || {};
    if (s.meta.nightVisit) s.meta.nightVisit.clock = s.clock;
    // The profile carries the Night visit clock; the campaign carries facts.
    // This is a single scene-entry checkpoint, never a per-frame write.
    if (typeof root.save === "function") root.save();
    return true;
  }
  function snapshotInto(campaign, night) {
    var rt = local(night);
    if (rt) rt.snapshot = model().snapshot(campaign);
    return rt && rt.snapshot;
  }
  function hasContinuation(campaign) {
    var gate = campaign && campaign.encounters && campaign.encounters.serviceGate;
    var sector = campaign && campaign.night && campaign.night.sector04;
    return !!(campaign && campaign.campaign && campaign.campaign.day === 1 && !(campaign.flags && campaign.flags.tuesday_morning_reached) &&
      (gate && gate.started || sector && sector.controllerSevered && sector.terminalViewed));
  }
  function createEncounter(campaign, night) {
    if (!night || night._v736 || night._nightwalker) return { ok: false, blocked: true, changed: false, reason: "other_mode" };
    var begun = model().begin(campaign);
    if (!begun.ok) return begun;
    var L = layout(), snap = begun.snapshot;
    night._sector04 = night._sector04 || {};
    night._sector04.active = true; night._sector04.stage = "service_gate"; night._sector04.completed = false;
    var resolver = root.TechOpsSector04Runtime && root.TechOpsSector04Runtime.createAssetResolver ? root.TechOpsSector04Runtime.createAssetResolver() : null;
    night._sector04.serviceGate = { snapshot: snap, workerX: snap.restoreWorkerX, workerMoving: false,
      sceneTime: 0, remoteClearTime: 0, lastInteraction: null, assets: resolver, enteredResult: begun };
    if (resolver) resolver.requestSlot(WORKER_SLOT);
    night.district = "sector04"; night.street = 1; night.drive = null;
    night.w = Number(night.w) || 22; night.h = Number(night.h) || 34;
    night.x = snap.restorePlayerX; night.y = L.floor - night.h;
    night.face = 1; night.onGround = true; night.jumps = 0;
    night.platforms = []; night.enemies = []; night.clear = false;
    night.msg = ""; night.msgT = 0;
    night.cam = clamp(night.x - 250, 0, L.width - 600);
    resetControls(night);
    establishNightTime(night);
    return { ok: true, changed: begun.changed, snapshot: snap, dialogue: begun.dialogue, phase: snap.phase };
  }
  function moveToward(value, target, distance) {
    return Math.abs(target - value) <= distance ? target : value + Math.sign(target - value) * distance;
  }
  function enforceBoundaries(night, snap, rt) {
    var L = layout(), half = (night.w || 22) / 2;
    var max = snap.passageOpened ? L.width - 36 : L.passageX - half - 2;
    if (snap.egressVerified && !snap.handoffVerified) max = Math.min(max, rt.workerX + MAX_LEAD);
    var old = playerX(night), next = clamp(old, L.publicMinX, max);
    night.x = next - half;
    if (old !== next) { night.vx = 0; night.dashT = 0; }
    // This is a full-height closed doorway. Jumping cannot bypass the same
    // visible locked door that stops a grounded actor.
    return next;
  }
  function tick(campaign, night, dt, options) {
    var rt = local(night);
    if (!rt) return { changed: false };
    options = options || {};
    if (options.paused === true || blocked()) return { changed: false, paused: true };
    var delta = Math.min(0.05, Math.max(0, Number(dt) || 0)), snap = snapshotInto(campaign, night), L = layout();
    rt.sceneTime += delta; rt.workerMoving = false;
    var px = enforceBoundaries(night, snap, rt), target = rt.workerX, result = null;
    if (snap.phase === "egress") target = L.egressX;
    else if (snap.phase === "escort") target = clamp(px - 36, L.egressX, L.passageWaitX);
    else if (snap.phase === "await_remote") target = L.passageWaitX;
    else if (snap.phase === "escort_safe") target = clamp(px - 36, L.passageWaitX, L.safeX);
    var before = rt.workerX;
    rt.workerX = moveToward(rt.workerX, target, WORKER_SPEED * delta);
    rt.workerMoving = Math.abs(rt.workerX - before) > 0.001;
    if (snap.phase === "egress" && rt.workerX <= L.egressX) {
      result = model().act(campaign, "confirm_egress", { workerX: rt.workerX });
    } else if (snap.phase === "await_remote") {
      var released = options.controlsReleased === undefined ? inputReleased() : options.controlsReleased === true;
      var handsClear = released && !night.block && !(night.jabAnim > 0) && Math.abs(night.vx || 0) < 0.25 &&
        Math.abs(px - L.passageX) <= 95 && Math.abs(rt.workerX - L.passageWaitX) < 1;
      rt.remoteClearTime = handsClear ? rt.remoteClearTime + delta : 0;
      if (rt.remoteClearTime >= REMOTE_CLEAR_SECONDS) result = model().act(campaign, "remote_release", { handsClear: true });
    } else if (snap.phase === "escort_safe" && rt.workerX >= L.safeX) {
      result = model().act(campaign, "confirm_handoff", { workerX: rt.workerX });
    }
    if (result && result.changed) { rt.snapshot = result.snapshot; rt.remoteClearTime = 0; }
    night.clear = false; // only the authored report offers the day transition
    return result || { changed: false, phase: snap.phase, snapshot: snap };
  }
  function targets(night) {
    var rt = local(night); if (!rt) return [];
    var snap = rt.snapshot, L = layout(), y = L.floor - 20;
    switch (snap.phase) {
      case "arrival": return [{ id: "service_reader", action: "inspect_reader", x: L.gateX - 10, y: y, label: "Inspect reader / talk" }];
      case "authorize": return [{ id: "security_call", action: "authorize", x: L.gateX - 10, y: y, label: "Call AeroTech Security" }];
      case "release": return [{ id: "manual_release", action: "release", x: L.gateX - 10, y: y, label: "Manual release" }];
      case "egress": return [{ id: "worker_egress", x: L.egressX, y: y, label: "Keep the gate clear" }];
      case "escort":
        var ready = model().workerAtPassage(rt.workerX);
        return [{ id: "passage", action: ready ? "try_passage" : null, x: L.passageX, y: y,
          label: ready ? "Try passage door" : "Wait for the worker at the passage" }];
      case "await_remote": return [{ id: "passage_wait", x: L.passageWaitX, y: y, label: "Stand clear / release controls" }];
      case "escort_safe": return [{ id: "safe_street", x: L.safeX, y: y, label: "Reach AeroTech Security" }];
      case "debrief": return [{ id: "field_report", action: "record_report", x: L.safeX, y: y, label: "Record what happened" }];
      case "complete": return [{ id: "continue_home", action: "finish", x: L.safeX, y: y, label: "Continue to Tuesday" }];
      default: return [];
    }
  }
  function nearestInspectable(night, x, y) {
    var best = null;
    targets(night).forEach(function (p) {
      var d = Math.hypot(x - p.x, y - p.y);
      if (d <= INTERACT_RANGE && (!best || d < best.distance)) best = Object.assign({ distance: d }, p);
    });
    return best;
  }
  function inspectNearest(campaign, night, x, y) {
    if (!active(night)) return null;
    snapshotInto(campaign, night);
    var p = nearestInspectable(night, x, y), rt = local(night);
    if (!p) return null;
    rt.lastInteraction = p.id;
    if (!p.action) return { ok: true, changed: false, hint: true, point: p, snapshot: rt.snapshot, dialogue: [] };
    if (p.action === "finish") return { ok: model().isComplete(campaign), changed: false, finish: true, point: p, snapshot: rt.snapshot, dialogue: [] };
    var result = model().act(campaign, p.action, { workerX: rt.workerX, playerX: playerX(night) });
    rt.snapshot = result.snapshot;
    return Object.assign({ point: p }, result);
  }
  function dialogueBody(lines) {
    return (lines || []).map(function (line) {
      var label = ["CAPTION", "NOTE"].indexOf(line.speaker) >= 0 ? "" : "<b>" + escapeHtml(line.speaker) + "</b><br>";
      return label + escapeHtml(line.text);
    }).join("<br><br>");
  }
  function playViolinCue() {
    // A brief local bowed-tone prototype, not a score or a sampled recording.
    // The exact one-note caption remains available when audio is muted/absent.
    var muted = root.sfxMuted === true;
    try { muted = muted || typeof sfxMuted !== "undefined" && sfxMuted; } catch (_) {}
    var volume = root.V67SET && root.V67SET.volSfx;
    volume = typeof volume === "number" && Number.isFinite(volume) ? clamp(volume, 0, 1) : 1;
    if (muted || volume <= 0 || root.document && root.document.hidden) return false;
    var ac;
    try { ac = typeof AC !== "undefined" ? AC : root.AC; } catch (_) { ac = root.AC; }
    if (!ac || ac.state === "closed") {
      var Constructor = root.AudioContext || root.webkitAudioContext;
      if (!Constructor) return false;
      try {
        ac = new Constructor();
        // Share the same game audio context; do not introduce a second engine.
        if (typeof AC !== "undefined") AC = ac; else root.AC = ac;
      } catch (_) { return false; }
    }
    if (!ac.createOscillator || !ac.createGain || !ac.createBiquadFilter) return false;
    if (ac.state === "suspended") {
      if (!ac.resume) return false;
      // Allocate no voice until the gesture has actually unlocked the shared
      // context. The caption is shown immediately in either case.
      try { Promise.resolve(ac.resume()).then(function () { if (ac.state === "running") playViolinCue(); }).catch(function () {}); } catch (_) { return false; }
      return true;
    }
    var nodes = [], sources = [], disposed = false;
    function dispose() {
      if (disposed) return; disposed = true;
      nodes.forEach(function (node) { try { node.disconnect(); } catch (_) {} });
    }
    try {
      var t = ac.currentTime, gain = ac.createGain(), filter = ac.createBiquadFilter();
      nodes.push(gain, filter); filter.type = "lowpass"; filter.frequency.value = 1800; filter.Q.value = 0.65;
      filter.connect(gain); gain.connect(ac.destination);
      gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(0.075 * volume, t + 0.16);
      gain.gain.linearRampToValueAtTime(0.055 * volume, t + 0.67); gain.gain.linearRampToValueAtTime(0, t + 1.12);
      [1, 2, 3].forEach(function (harmonic, index) {
        var osc = ac.createOscillator(), harmonicGain = ac.createGain();
        nodes.push(osc, harmonicGain); sources.push(osc); osc.type = "sine";
        osc.frequency.value = 440 * harmonic; harmonicGain.gain.value = [1, 0.32, 0.13][index];
        osc.connect(harmonicGain); harmonicGain.connect(filter); osc.start(t); osc.stop(t + 1.16);
      });
      sources[sources.length - 1].onended = dispose;
      return true;
    } catch (_) {
      sources.forEach(function (source) { try { source.stop(); } catch (_) {} }); dispose(); return false;
    }
  }
  function presentResult(result) {
    if (!result) return false;
    // Waiting is physical simulation, not an authored conversation. A hint
    // must not open a modal that prevents the worker from reaching Mike.
    if (result.hint) {
      if (root.toast) root.toast(result.point && result.point.label || "Stay with the worker.");
      return true;
    }
    if (!root.dlg) return false;
    var snap = result.snapshot || {}, body = dialogueBody(result.dialogue);
    if (!body) {
      if (result.reason === "escort_not_at_passage") body = "Stay with the worker. Let her reach the passage before trying the door.";
      else body = escapeHtml(snap.objective || "Return to the service gate and check the next step.");
    }
    var options = [{ t: snap.phase === "await_remote" ? "Step clear and listen" : "Continue", f: closeDialog }];
    if (snap.completed || result.finish) options.unshift({ t: "Continue to Tuesday morning", f: finishBrowser });
    root.dlg("NIGHT WALKER // SERVICE GATE", body, options);
    return true;
  }
  function enterBrowser() {
    var night = browserNight(); if (!night || night._v736 || night._nightwalker || root.S.meta && root.S.meta._standaloneMode) return false;
    var campaign = loadCampaign(), result = createEncounter(campaign, night);
    if (!result.ok) { presentResult(result); return false; }
    if (result.changed) saveCampaign(campaign);
    if (result.dialogue && result.dialogue.length) presentResult(result);
    else closeDialog();
    return result;
  }
  function browserInteract() {
    var night = browserNight(); if (!active(night)) return false;
    if (blocked()) return true;
    var campaign = loadCampaign(), result = inspectNearest(campaign, night, playerX(night), night.y + night.h / 2);
    if (!result) return false;
    if (result.changed) saveCampaign(campaign);
    if (result.changed && result.point && result.point.action === "try_passage") playViolinCue();
    if (result.finish) return finishBrowser();
    presentResult(result);
    return true;
  }
  function finishBrowser() {
    var night = browserNight(); if (!active(night) || root.S.meta && root.S.meta._standaloneMode) return false;
    var campaign = loadCampaign();
    if (!model().isComplete(campaign)) return false;
    if (!root.TechOpsSector04 || !root.TechOpsNightRuntime) return false;
    root.TechOpsSector04.complete(campaign);
    saveCampaign(campaign); night._sector04.completed = true;
    closeDialog();
    return root.TechOpsNightRuntime.resumeDay();
  }

  function rect(ctx, color, x, y, w, h) { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function path(ctx, color, points, width) {
    ctx.strokeStyle = color; ctx.lineWidth = width || 2; ctx.beginPath();
    points.forEach(function (p, i) { if (i) ctx.lineTo(Math.round(p[0]), Math.round(p[1])); else ctx.moveTo(Math.round(p[0]), Math.round(p[1])); }); ctx.stroke();
  }
  function worldLabel(ctx, text, x, y, color) { ctx.fillStyle = color || "#d4dce5"; ctx.font = "10px monospace"; ctx.textAlign = "center"; ctx.fillText(text, Math.round(x), Math.round(y)); }
  function drawWorker(ctx, night, rt, behindFence) {
    var L = layout(), snap = rt.snapshot;
    var inside = !snap.egressVerified;
    if (inside !== behindFence) return;
    var record = rt.assets && rt.assets.requestSlot(WORKER_SLOT);
    var feet = L.floor - (inside ? 12 * clamp((rt.workerX - L.egressX) / (L.workerStartX - L.egressX), 0, 1) : 0);
    var bob = rt.workerMoving ? Math.sin(rt.sceneTime * 16) * 1.2 : 0;
    var x = rt.workerX - (night.cam || 0);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    rect(ctx, "#060b12", x - 15, feet, 30, 3);
    if (record && record.status === "ready" && record.image) {
      var h = 70 / WORKER_ANCHOR.bboxH, w = h * WORKER_ANCHOR.width / WORKER_ANCHOR.height;
      ctx.drawImage(record.image, Math.round(x - w * WORKER_ANCHOR.cx), Math.round(feet - h * WORKER_ANCHOR.feetY + bob), Math.round(w), Math.round(h));
    } else {
      // Readable temporary fallback while the same approved clerk PNG decodes.
      rect(ctx, "#10253c", x - 10, feet - 61, 20, 7); rect(ctx, "#bb906c", x - 7, feet - 54, 14, 13);
      rect(ctx, "#c77835", x - 11, feet - 41, 22, 25); rect(ctx, "#233142", x - 10, feet - 16, 8, 16); rect(ctx, "#233142", x + 2, feet - 16, 8, 16);
    }
    ctx.restore();
  }
  function patrolView(night) {
    var rt = local(night), L = layout();
    return { id: "service_gate:aerotech_night_security", visible: !!(rt && rt.snapshot.authorized),
      x: L.safeX - 44, feetY: L.floor, label: "AEROTECH SECURITY" };
  }
  function drawPatrol(ctx, night) {
    var view = patrolView(night); if (!view.visible) return;
    var x = view.x - (night.cam || 0), f = view.feetY;
    // Anonymous, unarmed procedural review art, using the existing staff
    // proportions/pixel-rect idiom. No named NPC or armed-guard art is reused.
    ctx.save(); ctx.imageSmoothingEnabled = false;
    rect(ctx,"#060b12",x-17,f,34,3);
    rect(ctx,"#111a27",x-11,f-24,9,24);rect(ctx,"#111a27",x+2,f-24,9,24);
    rect(ctx,"#080f18",x-14,f-4,12,4);rect(ctx,"#080f18",x+2,f-4,13,4);
    rect(ctx,"#263e53",x-13,f-48,26,27);rect(ctx,"#182a3c",x-17,f-46,6,24);
    rect(ctx,"#e8b88a",x-16,f-24,5,6);rect(ctx,"#38556a",x+12,f-44,7,16);
    rect(ctx,"#e8b88a",x+14,f-31,11,5);
    rect(ctx,"#bcc7c3",x-11,f-39,21,3);rect(ctx,"#d7c89b",x+4,f-46,5,5);
    rect(ctx,"#101c2a",x-12,f-25,24,4);rect(ctx,"#bbc5c4",x-2,f-25,4,3);
    rect(ctx,"#273240",x-8,f-63,17,15);rect(ctx,"#e8b88a",x-6,f-62,14,13);
    rect(ctx,"#172b3d",x-10,f-69,20,8);rect(ctx,"#33495d",x-11,f-64,25,3);
    rect(ctx,"#26313e",x+3,f-57,2,2);
    worldLabel(ctx,"AEROTECH",x,f-88,"#d5dfda");worldLabel(ctx,"SECURITY",x,f-77,"#d5dfda");
    ctx.restore();
  }
  function drawConstruct(ctx, night, rt) {
    if (!rt.snapshot.constructActive) return;
    var L = layout(), x = L.constructX - (night.cam || 0), f = L.floor;
    ctx.save(); ctx.globalAlpha = 0.84 + Math.sin(rt.sceneTime * 3) * 0.08;
    var violet = "#bb79ff", dim = "#593773";
    // One faceless, unarmed circuit body. The upper-left contour is already
    // absent on appearance; player attacks do not cause or repair this gap.
    path(ctx, violet, [[x-7,f-86],[x-12,f-79],[x-10,f-65],[x,f-60],[x+10,f-66],[x+12,f-79],[x+7,f-86],[x-7,f-86]], 2);
    path(ctx, violet, [[x+6,f-61],[x+20,f-52],[x+25,f-29],[x+21,f-22]], 2);
    path(ctx, violet, [[x-22,f-41],[x-26,f-28],[x-21,f-22]], 2);
    path(ctx, violet, [[x-11,f-42],[x-12,f-27],[x-8,f-18],[x-10,f-2],[x-17,f],[x-4,f],[x,f-22],[x+7,f-1],[x+17,f],[x+10,f-28],[x+13,f-53]], 2);
    path(ctx, dim, [[x+9,f-54],[x-4,f-48],[x+8,f-42],[x-10,f-35],[x+10,f-30]], 2);
    rect(ctx, violet, x-2, f-56, 4, 3); rect(ctx, violet, x-28, f-50, 3, 3); rect(ctx, dim, x-18, f-56, 2, 2);
    ctx.restore();
  }
  function drawBehind(ctx, night) {
    var rt = local(night); if (!ctx || !rt) return false;
    var s = rt.snapshot, L = layout(), c = night.cam || 0, f = L.floor, W = ctx.canvas && ctx.canvas.width || 960;
    ctx.save(); ctx.imageSmoothingEnabled = false;
    // Fixed scene geometry follows the same camera as the player; it is drawn
    // before Mike and the HUD by the existing Night renderer.
    rect(ctx, "#111b27", 305-c, f-175, 650, 175);
    for (var wx=365;wx<950;wx+=116) { rect(ctx,"#202e3a",wx-c,f-132,70,70);rect(ctx,"#655032",wx+5-c,f-127,60,5); }
    rect(ctx,"#252431",971-c,f-196,270,196);
    for (var row=0;row<10;row++) for (var col=0;col<8;col++) rect(ctx,row%2?"#3b3034":"#322a31",979+col*34+(row%2?15:0)-c,f-187+row*18,31,15);
    rect(ctx,"#121d28",1236-c,f-158,560,158);
    for(var light=1300;light<1800;light+=142) { rect(ctx,"#c69b59",light-c,f-121,30,43);rect(ctx,"#1d2b36",light+12-c,f-121,3,43); }
    rect(ctx,"#142431",0,f,W,32);rect(ctx,"#3b515b",0,f,W,3);
    for (var paving=Math.floor(c/96)*96;paving<c+W+96;paving+=96) rect(ctx,"#233946",paving-c,f+17,61,2);
    worldLabel(ctx,"WEST ANNEX / ISOLATED",172-c,f-112,"#9da9b7");
    worldLabel(ctx,"SERVICE GATE",673-c,f-155,"#d9d6b7");
    worldLabel(ctx,"PUBLIC STREET",1490-c,f-152,"#e6c47f");
    drawWorker(ctx,night,rt,true);
    // Yard is behind this fence. Egress moves the worker left through the
    // open gate before she is placed in front of the fence for the escort.
    var gateOpen=s.gateOpen;
    for(var fx=520;fx<=945;fx+=25) {
      if(gateOpen&&fx<594)continue;
      rect(ctx,"#526070",fx-c,f-108,3,99);
    }
    path(ctx,"#68727b",[[520-c,f-108],[945-c,f-108]],3);path(ctx,"#425261",[[520-c,f-11],[945-c,f-11]],3);
    for(var fy=f-87;fy<f-15;fy+=22)path(ctx,"#344553",[[gateOpen?596-c:522-c,fy],[945-c,fy]],1);
    if(gateOpen)path(ctx,"#9ca4a5",[[520-c,f-108],[495-c,f-100],[495-c,f-14],[520-c,f-11]],3);
    rect(ctx,"#8a9394",514-c,f-116,8,116);rect(ctx,"#a5a293",591-c,f-116,7,116);
    // Manual release and power supply are distinct objects. Opening the gate
    // does not repaint the supply as severed or remove the tethered body.
    rect(ctx,"#303d48",485-c,f-66,27,38);rect(ctx,"#151d28",490-c,f-60,16,26);
    if(s.authorized)path(ctx,"#a9a6a1",[[485-c,f-66],[474-c,f-60],[474-c,f-27],[485-c,f-28]],2);
    path(ctx,s.manualReleased?"#d9ac5d":"#c17152",[[498-c,f-55],[s.manualReleased?505-c:493-c,f-36]],4);
    worldLabel(ctx,"MANUAL",498-c,f-72,"#d4d5cb");
    rect(ctx,"#34434d",610-c,f-85,42,76);rect(ctx,"#101b22",615-c,f-80,32,65);
    rect(ctx,s.gatePowered?"#83ee62":"#3a4650",623-c,f-73,16,10);
    worldLabel(ctx,s.gatePowered?"LIVE":"OFF",631-c,f-47,s.gatePowered?"#b0ed92":"#89959f");
    var cable=s.gatePowered?"#9f5eda":"#394451";
    path(ctx,cable,[[628-c,f-13],[619-c,f+6],[409-c,f+7],[270-c,f-2]],3);
    path(ctx,cable,[[638-c,f-13],[626-c,f+12],[390-c,f+12],[253-c,f]],2);
    drawConstruct(ctx,night,rt);
    // Visible left-side obstruction and route guidance coincide with the
    // collision boundary; the procedural manifestation is never an enemy.
    path(ctx,s.constructActive?"#7751a0":"#475263",[[L.publicMinX-18-c,f-40],[L.publicMinX-18-c,f],[L.publicMinX-26-c,f]],3);
    rect(ctx,"#d8b16a",L.passageX+19-c,f-146,27,9);
    rect(ctx,"#080f18",L.passageX-c,f-132,77,132);
    if(!s.passageOpened) {
      rect(ctx,"#3a434a",L.passageX+4-c,f-126,67,124);rect(ctx,"#687479",L.passageX+8-c,f-121,3,115);
      rect(ctx,"#beaf86",L.passageX+50-c,f-61,13,3);
      rect(ctx,"#b76952",L.passageX+82-c,f-63,6,8);
    } else {
      rect(ctx,"#18242e",L.passageX+66-c,f-130,12,130);
      path(ctx,"#d2b97f",[[L.passageX+6-c,f-2],[L.passageX+70-c,f-2],[L.passageX+136-c,f+15]],2);
      rect(ctx,"#74c69a",L.passageX+82-c,f-63,6,8);
    }
    worldLabel(ctx,s.passageOpened?"PASSAGE OPEN":"PASSAGE",L.passageX+38-c,f-153,"#dfc791");
    drawPatrol(ctx,night);
    drawWorker(ctx,night,rt,false);
    var marker=targets(night)[0];
    if(marker&&marker.x-c>-60&&marker.x-c<W+60) {
      var near=nearestInspectable(night,playerX(night),night.y+night.h/2);
      rect(ctx,near?"#f1d58c":"#63778b",marker.x-c-3,f+6,6,5);
    }
    ctx.restore();return true;
  }
  function wrap(ctx,text,width) {
    var lines=[],current="";
    String(text).split(/\s+/).forEach(function(word){var trial=current?current+" "+word:word;if(current&&ctx.measureText(trial).width>width){lines.push(current);current=word;}else current=trial;});
    if(current)lines.push(current);return lines;
  }
  function drawOverlay(ctx,night,width) {
    var rt=local(night);if(!ctx||!rt)return false;
    var W=width||ctx.canvas&&ctx.canvas.width||960,cardW=Math.min(640,W-24),x=(W-cardW)/2,y=98;
    var near=nearestInspectable(night,playerX(night),night.y+night.h/2);
    ctx.save();ctx.font=(W<620?14:13)+"px monospace";ctx.textAlign="left";
    var lines=wrap(ctx,rt.snapshot.objective,cardW-24);
    var hint=near?(near.action?"E / A — ":"")+near.label:rt.snapshot.phase==="debrief"?"Return to Security to record what happened.":"Move along the public path. Stay with the worker.";
    var hintLines=wrap(ctx,hint,cardW-24),lineHeight=18,h=17+(lines.length+hintLines.length)*lineHeight;
    rect(ctx,"rgba(4,12,21,.92)",x,y,cardW,h);rect(ctx,"#9a779f",x,y,3,h);
    ctx.fillStyle="#e2d6b8";lines.forEach(function(line,i){ctx.fillText(line,x+12,y+18+i*lineHeight);});
    ctx.fillStyle="#9bc5db";hintLines.forEach(function(line,i){ctx.fillText(line,x+12,y+20+lines.length*lineHeight+i*lineHeight);});
    ctx.restore();return true;
  }
  return { VERSION:1,INTERACT_RANGE:INTERACT_RANGE,WORKER_SPEED:WORKER_SPEED,MAX_LEAD:MAX_LEAD,
    REMOTE_CLEAR_SECONDS:REMOTE_CLEAR_SECONDS,WORKER_SLOT:WORKER_SLOT,WORKER_ANCHOR:WORKER_ANCHOR,
    active:active,hasContinuation:hasContinuation,createEncounter:createEncounter,tick:tick,cameraTarget:cameraTarget,
    targets:targets,nearestInspectable:nearestInspectable,inspectNearest:inspectNearest,
    inputReleased:inputReleased,resetControls:resetControls,presentResult:presentResult,playViolinCue:playViolinCue,
    enterBrowser:enterBrowser,browserInteract:browserInteract,finishBrowser:finishBrowser,
    patrolView:patrolView,drawBehind:drawBehind,drawOverlay:drawOverlay };
});
