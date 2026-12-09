"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Campaign = require("./campaign_act1.js");
const Gate = require("./campaign_service_gate.js");
const Sector = require("./campaign_sector04.js");
const { SERVICE_GATE_ACTIONS, completeServiceGate } = require("./test_helpers/service_gate_fixture.js");

let count = 0;
function test(name, run) { run(); count++; console.log("PASS " + name); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function storage() {
  const values = new Map();
  return {
    getItem(key) { return values.get(key) || null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); }
  };
}
function preparedNight(C = Campaign, S = Sector) {
  const state = C.createInitialState();
  for (const [ticket, owner] of [["shipping_cannot_print", "mike"], ["plating_workstation_down", "amit"], ["impossible_access_event", "mike"]]) C.assignTicket(state, ticket, owner);
  C.completeStandup(state);
  C.completeWorkstation(state, { redInTheMirrorHeard: true, feliciaVideoSeen: true });
  C.resolveTicket(state, "shipping_cannot_print", { technicalResolution: true, verification: "strong", humanOutcome: "restored" });
  C.resolveTicket(state, "plating_workstation_down", { technicalResolution: true, verification: "partial", humanOutcome: "degraded" });
  C.recordGhostEvidence(state, { id: "badge_impossible_access", perspective: "firsthand", discoveredBy: "mike" });
  S.enter(state);
  assert.equal(S.insight(state).success, true);
  S.suppress(state, 1000);
  return state;
}
function isolatedAnnex() {
  const state = preparedNight();
  Sector.severController(state);
  Sector.terminal(state);
  return state;
}
function assertTuesdayLocked(state, label) {
  assert.equal(Campaign.serviceGateComplete(state), false, label + ": incomplete rescue");
  const before = JSON.stringify(state);
  assert.throws(() => Campaign.transitionToTuesday(state), /service.gate/i, label + ": canonical gate");
  assert.equal(JSON.stringify(state), before, label + ": rejected transition must be atomic");
  assert.throws(() => Sector.complete(state), /service.gate/i, label + ": Sector 04 cannot bypass it");
  assert.equal(JSON.stringify(state), before, label + ": rejected native completion must be atomic");
  assert.equal(state.campaign.day, 1);
  assert.equal(state.flags.tuesday_morning_reached, false);
}

test("annex terminal and legacy completion aliases cannot skip the rescue", () => {
  const state = isolatedAnnex();
  assert.equal(state.night.accessGuard.dependencyIsolated, true);
  assert.equal(state.night.sector04.terminalViewed, true);
  assertTuesdayLocked(state, "annex terminal");
  state.flags.serviceGateCompleted = true;
  state.flags.service_gate_completed = true;
  assertTuesdayLocked(state, "unrecognized completion aliases");
  assert.equal(Sector.inspect(state, "locked_violin_door").blocked, true, "the old door menu cannot pre-play the later clue");
});

test("every real rescue boundary remains locked until the safe handoff and report", () => {
  const state = isolatedAnnex(), store = storage(), visited = [];
  const existing = JSON.stringify({ assignments: state.assignments, tickets: state.tickets, evidence: state.evidence,
    outcomes: state.humanOutcomes, verification: state.verificationHistory, trust: state.trust, signatures: state.orpheusSignatures });
  completeServiceGate(state, { afterStep(action, current) {
    visited.push(action);
    if (!Gate.isComplete(current)) assertTuesdayLocked(current, action);
    Campaign.save(current, store);
    const loaded = Campaign.load(store);
    assert.deepEqual(loaded.encounters.serviceGate, current.encounters.serviceGate, action + ": exact rescue reload");
    assert.equal(loaded.flags.tuesday_morning_reached, false, action + ": loading cannot advance the calendar");
  } });
  assert.deepEqual(visited, ["begin", ...SERVICE_GATE_ACTIONS.map(([action]) => action)]);
  assert.equal(Campaign.serviceGateComplete(state), true);
  assert.equal(JSON.stringify({ assignments: state.assignments, tickets: state.tickets, evidence: state.evidence,
    outcomes: state.humanOutcomes, verification: state.verificationHistory, trust: state.trust, signatures: state.orpheusSignatures }), existing,
  "the rescue cannot rewrite ordinary work, music-related knowledge, original evidence, relationships or signature scores");
  assert.doesNotMatch(JSON.stringify(state.encounters.serviceGate), /Felicia|MORNINGSTAR|ORPHEUS|Katrin|Manchez/i);
});

test("calendar authority rejects incomplete or stripped completion receipts", () => {
  const ready = isolatedAnnex();
  completeServiceGate(ready);
  const corruptions = [
    ["phase", gate => { gate.phase = "debrief"; }],
    ["missing phase", gate => { delete gate.phase; }],
    ["unknown phase", gate => { gate.phase = "unrecorded_shortcut"; }],
    ["encounter identity", gate => { gate.id = "another_encounter"; }],
    ["schema", gate => { gate.schemaVersion = 0; }],
    ...["egressVerified", "handoffVerified", "reportRecorded", "remoteReleaseCommitted", "passageOpened"].map(field => [field, gate => { gate[field] = false; }]),
    ["live gate", gate => { gate.gatePowered = true; }],
    ["active construct", gate => { gate.constructActive = true; }],
    ["missing egress checkpoint", gate => { delete gate.checkpoints.egress; }],
    ["egress still inside the yard", gate => { gate.checkpoints.egress.workerX = Gate.LAYOUT.workerStartX; }],
    ["missing passage checkpoint", gate => { delete gate.checkpoints.passage; }],
    ["missing patrol handoff checkpoint", gate => { delete gate.checkpoints.handoff; }],
    ["handoff before the safe street", gate => { gate.checkpoints.handoff.workerX = Gate.LAYOUT.passageWaitX; }],
    ["missing ordered event", gate => { gate.events.pop(); }],
    ["reordered authorization and reader events", gate => { [gate.events[1], gate.events[2]] = [gate.events[2], gate.events[1]]; }],
    ["missing report", gate => { gate.journal = {}; }],
    ["missing evidence", gate => { gate.evidence = []; }],
    ["observed sites mislabelled as hearsay", gate => { gate.evidence[0].provenance = "witness_account"; }],
    ["witness account promoted to direct evidence", gate => { gate.evidence[1].provenance = "direct_observation"; }],
    ["unresolved release source erased", gate => { gate.evidence[2].provenance = "direct_observation"; }]
  ];
  for (const [label, corrupt] of corruptions) {
    const state = clone(ready), store = storage();
    corrupt(state.encounters.serviceGate);
    assertTuesdayLocked(state, label);
    Campaign.save(ready, store);
    const goodSave = store.getItem(Campaign.SAVE_KEY);
    assert.throws(() => Campaign.save(state, store), /service.gate/i, label + ": canonical save validates the full receipt");
    assert.equal(store.getItem(Campaign.SAVE_KEY), goodSave, label + ": rejected write preserves the durable save");
    const malformed = JSON.stringify(state);
    store.setItem(Campaign.SAVE_KEY, malformed);
    assert.throws(() => Campaign.load(store), /service.gate/i, label + ": malformed persisted receipt cannot load as completed");
    assert.equal(store.getItem(Campaign.SAVE_KEY), malformed, label + ": failed load must not fabricate a replacement");
  }
});

test("browser calendar authority fails closed when the service-gate dependency is missing", () => {
  const state = isolatedAnnex(), store = storage();
  completeServiceGate(state);
  Campaign.save(state, store);
  const saved = store.getItem(Campaign.SAVE_KEY), before = JSON.stringify(state);
  const context = vm.createContext({ console, localStorage: store });
  // Deliberately omit the model here: this is a missing-dependency failure
  // case, not a valid browser fixture. Normal fixtures load the index order.
  vm.runInContext(fs.readFileSync(path.join(__dirname, "campaign_act1.js"), "utf8"), context, { filename: "campaign_act1.js" });
  const C = context.TechOpsCampaign;
  assert.equal(C.serviceGateComplete(state), false);
  assert.throws(() => C.transitionToTuesday(state), /service.gate/i);
  assert.throws(() => C.save(state, store), /service.gate/i);
  assert.throws(() => C.load(store), /service.gate/i);
  assert.equal(JSON.stringify(state), before, "missing validation authority cannot alter the rescue or calendar");
  assert.equal(store.getItem(C.SAVE_KEY), saved, "a missing script cannot replace a valid durable receipt");
  const untouched = C.createInitialState();
  C.save(untouched, store);
  assert.equal(C.load(store).encounters.serviceGate, null, "ordinary pre-rescue saves remain usable without invented progress");
});

test("Tuesday resets temporary night state but preserves the verified human outcome and bounded report", () => {
  const state = isolatedAnnex(), store = storage();
  completeServiceGate(state);
  const receipt = clone(state.encounters.serviceGate);
  assert.deepEqual(receipt.evidence.map(item => item.provenance), ["direct_observation", "witness_account", "observed_event_source_unresolved"]);
  assert.deepEqual(receipt.journal.service_gate_report.evidenceIds, receipt.evidence.map(item => item.id));
  assert.equal(Object.keys(receipt.journal).length, 1);
  Sector.complete(state);
  Campaign.save(state, store);
  const loaded = Campaign.load(store);
  assert.equal(loaded.campaign.day, 2);
  assert.equal(loaded.flags.tuesday_morning_reached, true);
  assert.equal(loaded.night.sector, null);
  assert.equal(loaded.night.combatActive, false);
  assert.deepEqual(loaded.encounters.serviceGate, receipt);
  const after = JSON.stringify(loaded);
  Campaign.transitionToTuesday(loaded);
  Sector.complete(loaded);
  assert.equal(JSON.stringify(loaded), after, "repeated completion cannot duplicate the report or reset later work");
});

for (const version of [1, 2]) test("historical v" + version + " Tuesday migration does not invent service-gate facts", () => {
  // This intentionally represents a save made BEFORE the new scene existed.
  // New-route fixtures above always play the model instead of seeding progress.
  const old = isolatedAnnex(), store = storage();
  old.schemaVersion = version;
  old.campaign.day = 2; old.campaign.chapter = "ghost_frequency"; old.campaign.phase = "morning";
  old.flags.tuesday_morning_reached = true; old.flags.tuesdayMorningReached = true;
  old.night = Campaign.createInitialState().night;
  delete old.encounters;
  if (version === 1) delete old.flags.tuesday_morning_reached;
  const originalHistory = clone(old.history), originalEvidence = clone(old.evidence);
  store.setItem(Campaign.SAVE_KEY, JSON.stringify(old));
  const loaded = Campaign.load(store);
  assert.equal(loaded.campaign.day, 2);
  assert.equal(loaded.flags.tuesday_morning_reached, true);
  assert.equal(Campaign.serviceGateComplete(loaded), false);
  assert.deepEqual(loaded.history, originalHistory);
  assert.deepEqual(loaded.evidence, originalEvidence);
  const result = Gate.begin(loaded);
  assert.equal(result.ok, false);
  assert.equal(result.reason, "past_first_night");
  assert.equal(result.snapshot.phase, "dormant");
  assert.deepEqual(result.snapshot.events, []);
  assert.deepEqual(result.snapshot.evidence, []);
  assert.deepEqual(result.snapshot.journal, {});
  assert.equal(result.snapshot.handoffVerified, false);
  assert.equal(loaded.encounters.serviceGate, null, "a blocked historical entry must not allocate a new encounter");
  const before = JSON.stringify(loaded);
  Campaign.transitionToTuesday(loaded);
  Sector.complete(loaded);
  assert.equal(JSON.stringify(loaded), before, "historical progress remains usable without backfilling a rescue");
});

function nativeContext() {
  const store = storage();
  const context = vm.createContext({ console, localStorage: store, setTimeout: null,
    S: { day: 1, clock: 540, map: Array.from({ length: 44 }, () => Array(44).fill(0)), npcs: [], meta: {}, px: 0, py: 0, inDialog: false, inBattle: false, nightMode: false },
    dlg(name, body, options) { context.dialog = { name, body, options }; context.S.inDialog = true; },
    closeDlg() { context.S.inDialog = false; context.dialog = null; },
    toast() {}, adjacent(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1; }
  });
  for (const file of ["campaign_act1.js", "campaign_service_gate.js", "campaign_sector04.js", "campaign_runtime.js", "campaign_native_act1.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context, { filename: file });
  }
  return { context, store, C: context.TechOpsCampaign, S: context.TechOpsSector04, N: context.TechOpsCampaignNativeAct1 };
}

test("native fallback preserves a pending rescue and a recoverable continuation", () => {
  const b = nativeContext(), state = preparedNight(b.C, b.S);
  b.C.save(state, b.store);
  b.N.completeSector04();
  const pending = b.C.load(b.store);
  assert.equal(b.context.dialog.name, "SECTOR 04 // ANNEX ISOLATED");
  assert.equal(pending.encounters.serviceGate.phase, "arrival");
  assert.equal(pending.flags.tuesday_morning_reached, false);
  const continuation = b.context.dialog.options.find(option => option.t === "Continue to the service gate");
  assert.ok(continuation);
  const saved = b.store.getItem(b.C.SAVE_KEY);
  continuation.f();
  assert.equal(b.context.dialog.name, "SERVICE GATE");
  assert.match(b.context.dialog.body, /saved|continue/i);
  assert.equal(b.store.getItem(b.C.SAVE_KEY), saved, "missing runtime must not silently author completion");
  assert.equal(b.N.currentWorldProgress().serviceGate, false);
  assert.equal(b.N.currentWorldProgress().tuesday, false);
});

test("the daytime casebook exposes only the completed, read-only after-hours report", () => {
  const b = nativeContext(), state = preparedNight(b.C, b.S);
  b.C.save(state, b.store);
  b.N.completeSector04();
  b.N.openTicketHistory();
  assert.ok(!b.context.dialog.options.some(option => /service-gate report/.test(option.t)), "pending rescue is not a finished casebook record");
  const pending = b.C.load(b.store);
  completeServiceGate(pending, { model: b.context.TechOpsServiceGate, sector: b.S });
  b.S.complete(pending);
  b.C.save(pending, b.store);
  const saved = b.store.getItem(b.C.SAVE_KEY);
  b.N.openTicketHistory();
  const report = b.context.dialog.options.find(option => option.t === "After Hours — service-gate report");
  assert.ok(report, "the completed rescue must remain accessible on Tuesday");
  report.f();
  assert.equal(b.context.dialog.name, "CASEBOOK // AFTER HOURS");
  for (const heading of ["SEEN: ANNEX / SERVICE GATE", "WITNESS: REPEATS AFTER MIDNIGHT", "REMOTE RELEASE: SOURCE UNKNOWN"]) assert.ok(b.context.dialog.body.includes(heading));
  assert.match(b.context.dialog.body, /does not establish motive or a citywide policy/);
  assert.match(b.context.dialog.body, /actor and cause remain unproven/);
  b.context.dialog.options.find(option => option.t === "Back to ticket history").f();
  assert.equal(b.store.getItem(b.C.SAVE_KEY), saved, "reviewing the report cannot duplicate evidence or rewrite the save");
});

test("native continuation mounts the real rescue runtime and finishes through canonical Tuesday", () => {
  const b = nativeContext(), state = preparedNight(b.C, b.S), context = b.context;
  b.C.save(state, b.store);
  b.N.completeSector04();
  const continuation = context.dialog.options.find(option => option.t === "Continue to the service gate");
  assert.ok(continuation);
  for (const file of ["campaign_assets.js", "campaign_service_gate_runtime.js", "campaign_sector04_runtime.js"]) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), "utf8"), context, { filename: file });
  }
  let entered = 0, resumed = 0;
  context.enterNight = function () {
    entered++;
    context.S.nightMode = { x: 120, y: 396, w: 22, h: 34, hp: 100, enemies: [], platforms: [], done: {}, clear: false, cam: 0 };
  };
  context.TechOpsNightRuntime = { resumeDay() {
    const committed = b.C.load(b.store);
    assert.equal(committed.flags.tuesday_morning_reached, true, "day presentation may resume only after canonical commit");
    assert.equal(b.C.serviceGateComplete(committed), true);
    resumed++;
    context.S.nightMode = null;
    context.S.day = committed.campaign.day;
    return true;
  } };
  continuation.f();
  const night = context.S.nightMode, runtime = context.TechOpsServiceGateRuntime;
  assert.equal(entered, 1);
  assert.equal(night._sector04.stage, "service_gate");
  assert.equal(night._nightwalker, undefined, "the continuation must retain the existing Night ownership path");
  assert.equal(night.enemies.length, 0, "the persistent construct is not a farmable ordinary enemy");
  assert.equal(b.C.load(b.store).encounters.serviceGate.phase, "arrival");
  assert.equal(b.C.load(b.store).flags.tuesday_morning_reached, false);

  function phase() { return b.C.load(b.store).encounters.serviceGate.phase; }
  function closeCurrent() {
    if (!context.S.inDialog) return;
    const option = context.dialog.options.find(item => item.t === "Continue" || item.t === "Step clear and listen");
    assert.ok(option, "the current authored dialogue must have its normal continuation");
    option.f();
  }
  function interactAt(x) {
    closeCurrent();
    night.x = x - night.w / 2;
    assert.equal(runtime.browserInteract(), true, "the visible target must be reachable at " + x);
  }
  function advanceTo(targetPhase, walkTo) {
    closeCurrent();
    for (let frame = 0; frame < 700 && phase() !== targetPhase; frame++) {
      if (walkTo !== undefined) night.x = Math.min(walkTo - night.w / 2, night.x + 4);
      const current = b.C.load(b.store);
      const result = runtime.tick(current, night, 0.05, { controlsReleased: true });
      if (result.changed) b.C.save(current, b.store);
    }
    assert.equal(phase(), targetPhase, "runtime movement must reach " + targetPhase);
    assert.equal(resumed, 0, "movement alone must not skip the final report/continue boundary");
  }

  interactAt(510); assert.equal(phase(), "authorize");
  interactAt(510); assert.equal(phase(), "release");
  interactAt(510); assert.equal(phase(), "egress");
  advanceTo("escort");
  for (let frame = 0; frame < 250 && night._sector04.serviceGate.workerX < 1060; frame++) {
    night.x = Math.min(1110 - night.w / 2, night.x + 4);
    runtime.tick(b.C.load(b.store), night, 0.05, { controlsReleased: true });
  }
  assert.equal(night._sector04.serviceGate.workerX, 1060);
  interactAt(1110); assert.equal(phase(), "await_remote");
  advanceTo("escort_safe");
  advanceTo("debrief", 1560);
  assert.equal(b.C.load(b.store).encounters.serviceGate.handoffVerified, true);
  assert.equal(b.C.load(b.store).encounters.serviceGate.reportRecorded, false);
  interactAt(1540);
  assert.equal(phase(), "complete");
  assert.equal(b.C.load(b.store).flags.tuesday_morning_reached, false);
  const finish = context.dialog.options.find(option => option.t === "Continue to Tuesday morning");
  assert.ok(finish);
  finish.f();
  assert.equal(resumed, 1);
  assert.equal(context.S.day, 2);
  assert.equal(context.S.nightMode, null);
  const completed = b.store.getItem(b.C.SAVE_KEY);
  continuation.f();
  assert.equal(entered, 1, "stale native continuation cannot restage the rescue on Tuesday");
  assert.equal(b.store.getItem(b.C.SAVE_KEY), completed);
});

console.log("Service-gate canonical integration: " + count + " tests passed");
