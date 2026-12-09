/* Meaningful contract tests: authorization, physical evidence, reveal order,
 * atomic intervention, durable checkpoints, and harmless replay/legacy reads.
 */
const assert = require("assert");
const fs = require("fs");
const vm = require("vm");
const Gate = require("./campaign_service_gate.js");

function campaign() {
  return {
    campaign: { day: 1, act: 1, phase: "night_walker", chapter: "the_queue" },
    flags: { sector04_completed: true, tuesday_morning_reached: false, later_unlock: false },
    night: { accessGuard: { dependencyIsolated: true, permanentlyDefeated: true }, sector04: { terminalViewed: true } },
    encounters: { serviceGate: null, otherEncounter: { completed: false } },
    evidence: { originalFact: { source: "existing", status: "established" } },
    history: [{ type: "existing_event" }], morningstar: { components: ["existing_part"] },
    player: { xp: 25, money: 10 }, trust: { existing: "suspicious" }
  };
}
function clone(value) { return JSON.parse(JSON.stringify(value)); }
function unchangedOutsideEncounter(state) {
  const result = clone(state);
  if (result.encounters) delete result.encounters.serviceGate;
  return result;
}
function success(result) {
  assert.strictEqual(result.ok, true, result.reason);
  assert.strictEqual(result.blocked, false);
  assert.strictEqual(result.changed, true);
  assert.strictEqual(result.repeated, false);
  return result.snapshot;
}
function rejected(state, action, input, reason) {
  const before = JSON.stringify(state);
  const result = Gate.act(state, action, input);
  assert.strictEqual(result.ok, false);
  assert.strictEqual(result.changed, false);
  assert.strictEqual(result.blocked, true);
  assert.strictEqual(result.reason, reason);
  assert.deepStrictEqual(result.dialogue, []);
  assert.strictEqual(JSON.stringify(state), before, "blocked action must not mutate or allocate state");
  return result;
}
const progression = [
  ["inspect_reader"], ["authorize"], ["release"],
  ["confirm_egress", { workerX: 440 }],
  ["try_passage", { workerX: 1060, playerX: 1100 }],
  ["remote_release", { handsClear: true }],
  ["confirm_handoff", { workerX: 1520 }], ["record_report"]
];
function reach(phase) {
  const state = campaign();
  success(Gate.begin(state));
  for (const [action, input] of progression) {
    if (Gate.snapshot(state).phase === phase) break;
    success(Gate.act(state, action, input));
  }
  assert.strictEqual(Gate.snapshot(state).phase, phase);
  return state;
}

// No external campaign, DOM, storage or wall clock is needed by the model.
const browser = { globalThis: {} };
vm.runInNewContext(fs.readFileSync(require.resolve("./campaign_service_gate.js"), "utf8"), browser);
assert.strictEqual(typeof browser.globalThis.TechOpsServiceGate.act, "function");
assert.strictEqual(browser.globalThis.TechOpsServiceGate.LAYOUT.egressX, 440);
assert.strictEqual(Object.isFrozen(Gate.LAYOUT), true);

// Queries and rejected actions do not silently allocate a quest into old saves.
for (const shape of ["absent", "null", "container_only"]) {
  const state = campaign();
  state.campaign.day = 2;
  state.flags.tuesday_morning_reached = true;
  state.night = {};
  if (shape === "absent") delete state.encounters;
  if (shape === "container_only") delete state.encounters.serviceGate;
  const before = JSON.stringify(state);
  assert.strictEqual(Gate.snapshot(state).phase, "dormant");
  assert.strictEqual(Gate.snapshot(state).canBegin, false);
  assert.strictEqual(Gate.isComplete(state), false, "old Tuesday save is not falsely credited with rescue");
  assert.strictEqual(typeof Gate.objective(state), "string");
  assert.notStrictEqual(Gate.dayReturnGuidance(state).phase, "night_return", "guidance needs the same actual completion receipt");
  const result = Gate.begin(state);
  assert.strictEqual(result.reason, "past_first_night");
  assert.strictEqual(result.changed, false);
  rejected(state, "record_report", {}, "not_started");
  rejected(state, "__proto__", {}, "unknown_action");
  assert.strictEqual(JSON.stringify(state), before, "old Tuesday save must stay byte-for-byte unchanged");
}

// Each prerequisite is independent; a legacy alias or a beaten guard is not isolation.
for (const [edit, reason] of [
  [s => { delete s.flags.sector04_completed; s.flags.sector04Completed = true; }, "annex_not_completed"],
  [s => { s.night.accessGuard.dependencyIsolated = false; s.night.accessGuard.health = 0; }, "annex_not_isolated"],
  [s => { s.night.sector04.terminalViewed = false; }, "terminal_not_viewed"],
  [s => { s.flags.tuesday_morning_reached = true; }, "past_first_night"]
]) {
  const state = campaign(); edit(state);
  const before = JSON.stringify(state);
  assert.strictEqual(Gate.begin(state).reason, reason);
  assert.strictEqual(JSON.stringify(state), before);
}

// Arrival has no early apparition; inspection establishes the contradiction first.
let state = campaign();
const untouched = unchangedOutsideEncounter(state);
let snap = success(Gate.begin(state));
assert.strictEqual(snap.phase, "arrival");
assert.strictEqual(snap.constructActive, false);
assert.strictEqual(snap.constructDamaged, false);
assert.strictEqual(snap.restoreWorkerX, 548);
const begun = JSON.stringify(state);
assert.strictEqual(Gate.begin(state).repeated, true);
assert.strictEqual(JSON.stringify(state), begun);
rejected(state, "release", {}, "out_of_order");
rejected(state, "remote_release", { handsClear: true }, "out_of_order");
snap = success(Gate.act(state, "inspect_reader"));
assert.strictEqual(snap.constructActive, true);
assert.strictEqual(snap.constructDamaged, true, "shoulder damage exists at the first spawn, before combat");
assert.strictEqual(snap.authorized, false);
rejected(state, "release", {}, "out_of_order");
success(Gate.act(state, "authorize"));
snap = success(Gate.act(state, "release"));
assert.strictEqual(snap.gateOpen, true);
assert.strictEqual(snap.gatePowered, true, "manual release must not isolate the cabinet");
assert.strictEqual(snap.constructActive, true);
assert.strictEqual(snap.egressVerified, false, "opening a latch is not evidence of human egress");
assert.strictEqual(snap.restoreWorkerX, 548);

// Actual finite coordinates, not a ready flag or player location, prove crossing.
for (const input of [{}, { workerX: 441 }, { workerX: 548 }, { workerX: -1 },
  { workerX: 359 }, { workerX: NaN }, { workerX: Infinity }, { workerX: "440" }, { playerX: 440 }]) {
  rejected(state, "confirm_egress", input, "worker_not_outside");
}
snap = success(Gate.act(state, "confirm_egress", { workerX: 438 }));
assert.strictEqual(snap.egressVerified, true);
assert.strictEqual(snap.gateOpen, false);
assert.strictEqual(snap.gatePowered, true);
assert.strictEqual(snap.restoreWorkerX, 440);
assert.deepStrictEqual(snap.checkpoints.egress, { workerX: 438 });
assert.strictEqual(snap.handoffVerified, false);

// A player sprinting ahead cannot trigger the violin/intervention without the worker.
for (const input of [{ workerX: 440, playerX: 1120 }, { workerX: 1014, playerX: 1100 },
  { workerX: 1060, playerX: 900 }, { workerX: 1520, playerX: 1120 },
  { workerX: 1060 }, { workerX: 1060, playerX: NaN }]) {
  rejected(state, "try_passage", input, "escort_not_at_passage");
}
let attempted = Gate.act(state, "try_passage", { workerX: 1060, playerX: 1100 });
snap = success(attempted);
assert.strictEqual(snap.violinHeard, true);
assert.strictEqual(snap.passageTested, true);
assert.strictEqual(snap.passageLocked, true, "the violin happens while this one door is still locked");
assert.match(attempted.dialogue[1].text, /one violin note/);
assert.strictEqual(snap.restoreWorkerX, 1060);
rejected(state, "remote_release", {}, "controls_not_clear");
rejected(state, "remote_release", { handsClear: false }, "controls_not_clear");
rejected(state, "remote_release", { handsClear: 1 }, "controls_not_clear");
snap = success(Gate.act(state, "remote_release", { handsClear: true }));
assert.deepStrictEqual([snap.passageOpened, snap.gatePowered, snap.constructActive, snap.remoteReleaseCommitted], [true, false, false, true]);
assert.strictEqual(snap.phase, "escort_safe");
assert.strictEqual(snap.restoreWorkerX, 1060, "intervention is not a false patrol handoff");
assert.strictEqual(snap.events.filter(e => e.id === Gate.IDS.remoteEvent).length, 1);
const intervened = JSON.stringify(state);
assert.strictEqual(Gate.act(state, "remote_release", { handsClear: true }).repeated, true);
assert.strictEqual(JSON.stringify(state), intervened);
rejected(state, "record_report", {}, "out_of_order");

// The actual worker—not a player at the exit—must reach the safe end.
for (const input of [{ playerX: 1600 }, { workerX: 1519 }, { workerX: 1060 },
  { workerX: 1801 }, { workerX: NaN }, { workerX: "1520" }]) {
  rejected(state, "confirm_handoff", input, "worker_not_safe");
}
const handedOff = Gate.act(state, "confirm_handoff", { workerX: 1520 });
snap = success(handedOff);
assert.strictEqual(snap.handoffVerified, true);
assert.strictEqual(snap.restoreWorkerX, 1520);
assert.strictEqual(snap.reportRecorded, false);
assert.deepStrictEqual(handedOff.dialogue.slice(0, 2).map(l => l.text), ["Patrol has her.", "Hello?"], "investigation follows the safe handoff");
snap = success(Gate.act(state, "record_report"));
assert.strictEqual(Gate.isComplete(state), true);
assert.strictEqual(snap.evidence.length, 3);
assert.strictEqual(new Set(snap.evidence.map(e => e.provenance)).size, 3);
assert.deepStrictEqual(snap.evidence.map(e => e.id), Gate.EVIDENCE_IDS);
assert.deepStrictEqual(Object.keys(snap.journal), ["service_gate_report"]);
assert.strictEqual(typeof snap.journal.service_gate_report.text, "string");
assert.strictEqual(snap.events.length, 9);
assert.deepStrictEqual(unchangedOutsideEncounter(state), untouched, "no calendar, unlock, inventory, reward or original evidence is changed");

// Every previously committed event is idempotent, including after completion.
const finished = JSON.stringify(state);
for (const [action, input] of progression) {
  const repeated = Gate.act(state, action, input);
  assert.strictEqual(repeated.repeated, true);
  assert.strictEqual(repeated.changed, false);
  assert.deepStrictEqual(repeated.dialogue, []);
}
assert.strictEqual(Gate.begin(state).repeated, true);
assert.strictEqual(JSON.stringify(state), finished);

// Snapshots and dialogue are detached: UI changes cannot corrupt durable state or constants.
snap.phase = "dormant";
snap.evidence.length = 0;
snap.journal.service_gate_report.text = "changed by UI";
assert.strictEqual(Gate.snapshot(state).phase, "complete");
assert.strictEqual(Gate.snapshot(state).evidence.length, 3);
assert.match(Gate.snapshot(state).journal.service_gate_report.text, /^SEEN:/);
attempted.dialogue[1].text = "changed by UI";
assert.match(Gate.DIALOGUE.try_passage[1].text, /one violin note/);

// Every semantic checkpoint survives JSON roundtrip and night-object reset.
const restoreCases = { arrival: 548, authorize: 548, release: 548, egress: 548,
  escort: 440, await_remote: 1060, escort_safe: 1060, debrief: 1520, complete: 1520 };
for (const [phase, workerX] of Object.entries(restoreCases)) {
  const original = reach(phase);
  const restored = clone(original);
  restored.night = { accessGuard: {}, sector04: {} };
  const before = JSON.stringify(restored);
  const view = Gate.snapshot(restored);
  assert.strictEqual(view.phase, phase);
  assert.strictEqual(view.restoreWorkerX, workerX);
  assert.strictEqual(Gate.begin(restored).changed, false, "resuming does not re-run completed prerequisites or recreate actors");
  assert.strictEqual(JSON.stringify(restored), before);
  for (const [action, input] of progression) {
    if (!Gate.isComplete(restored)) {
      const result = Gate.act(restored, action, input);
      assert.ok(result.ok || result.reason === "out_of_order");
    }
  }
  assert.strictEqual(Gate.isComplete(restored), true, "retry from " + phase + " must still complete through real remaining events");
  assert.strictEqual(Gate.snapshot(restored).events.length, 9);
  assert.strictEqual(Gate.snapshot(restored).evidence.length, 3);
}

// A completed report survives the canonical next-day night reset; no rescue restages.
state.campaign.day = 2;
state.flags.tuesday_morning_reached = true;
state.night = {};
const tuesday = JSON.stringify(state);
assert.strictEqual(Gate.isComplete(state), true);
assert.strictEqual(Gate.snapshot(state).active, false);
assert.strictEqual(Gate.begin(state).repeated, true);
assert.strictEqual(Gate.act(state, "record_report").changed, false);
assert.strictEqual(JSON.stringify(state), tuesday);

// Contradictory saved facts are errors; ordinary out-of-order requests are not.
const broken = reach("escort_safe");
broken.encounters.serviceGate.gatePowered = true;
assert.throws(() => Gate.snapshot(broken), /gatePowered contradicts/);
const missingProof = reach("debrief");
delete missingProof.encounters.serviceGate.checkpoints.handoff;
assert.throws(() => Gate.snapshot(missingProof), /physical checkpoint/);
// A witnessed recurrence cannot become Mike's direct evidence after save/load,
// and a journal must retain the exact ordered links to its three source records.
for (const [edit, message] of [
  [gate => { gate.evidence[1].provenance = "direct_observation"; }, /evidence provenance/],
  [gate => { gate.evidence[1].source = "Mike’s field observations"; }, /evidence provenance/],
  [gate => { gate.evidence[2].text = "The remote operator has been identified."; }, /evidence provenance/],
  [gate => { gate.evidence.reverse(); }, /three separate evidence/],
  [gate => { gate.journal.service_gate_report.evidenceIds.reverse(); }, /journal evidence mapping/],
  [gate => { gate.journal.service_gate_report.evidenceIds.pop(); }, /journal evidence mapping/],
  [gate => { gate.journal.service_gate_report.text = "Citywide motive confirmed."; }, /journal report content/]
]) {
  const corrupt = reach("complete"); edit(corrupt.encounters.serviceGate);
  const before = JSON.stringify(corrupt);
  assert.throws(() => Gate.snapshot(corrupt), message);
  assert.throws(() => Gate.isComplete(corrupt), message);
  assert.strictEqual(Gate.dayReturnGuidance(corrupt).phase, "service_gate", "corrupt report cannot promise morning return");
  assert.strictEqual(JSON.stringify(corrupt), before, "rejecting corrupted evidence cannot silently rewrite its provenance");
}
assert.throws(() => Gate.ensure(null), /campaign is required/);
const explicit = campaign();
assert.strictEqual(Gate.ensure(explicit), explicit.encounters.serviceGate);
assert.strictEqual(explicit.encounters.serviceGate.phase, "dormant");

// Player-facing output does not name the hidden operator or introduce later reveals.
const visible = JSON.stringify(Gate.DIALOGUE) + JSON.stringify(Gate.snapshot(reach("complete")).evidence);
assert.ok(!/Felicia|ORPHEUS|K the EMRLD|Waldo|Chorus/i.test(visible));
assert.match(visible, /source|SOURCE/);
console.log("Service-gate canonical encounter: PASS");
