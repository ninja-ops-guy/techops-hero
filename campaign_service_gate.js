/* TechOps Hero — first-night service-gate encounter.
 * Pure campaign-state contract. Positions and animation stay in the runtime;
 * only observed physical boundaries advance this persistent encounter.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TechOpsServiceGate = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var VERSION = 1;
  var ENCOUNTER_ID = "new_haven_service_gate";
  var LAYOUT = Object.freeze({ floor: 430, width: 1800, gateX: 520, workerStartX: 548,
    egressX: 440, publicMinX: 360, passageX: 1120, passageWaitX: 1060,
    safeX: 1520, playerStartX: 390, constructX: 250 });
  var IDS = Object.freeze({ encounter: ENCOUNTER_ID, worker: "service_gate:shipping_worker",
    construct: "service_gate:access_construct", remoteEvent: "service_gate:remote_release",
    journal: "service_gate_report" });
  var PHASES = Object.freeze(["dormant", "arrival", "authorize", "release", "egress",
    "escort", "await_remote", "escort_safe", "debrief", "complete"]);
  var ACTION_PHASE = Object.freeze({ inspect_reader: "arrival", authorize: "authorize",
    release: "release", confirm_egress: "egress", try_passage: "escort",
    remote_release: "await_remote", confirm_handoff: "escort_safe", record_report: "debrief" });
  var EVIDENCE_IDS = Object.freeze(["service_gate:observed_sites", "service_gate:witness_recurrence",
    "service_gate:unknown_release"]);

  function line(speaker, text) { return { speaker: speaker, text: text }; }
  var DIALOGUE = {
    begin: [line("MIKE", "Annex isolated. Please block access."), line("AEROTECH SECURITY — DESK", "Logged. I’ll keep access blocked.")],
    inspect_reader: [line("MIKE", "That reader’s still live."), line("AEROTECH SECURITY — DESK", "Separate supply. Service gate."),
      line("SHIPPING WORKER", "Mike? It says I already left."), line("SCREEN", "EXIT RECORDED"), line("MIKE", "Step aside. Let me see the latch.")],
    authorize: [line("MIKE", "Someone’s trapped. I need the manual release."), line("AEROTECH SECURITY — DESK", "Use the manual release. Our night patrol will meet you at the street exit.")],
    release: [line("MIKE", "Now. Push.")],
    confirm_egress: [line("MIKE", "Clear?"), line("SHIPPING WORKER", "I’m out."),
      line("MIKE", "She’s out. The gate is still live."), line("AEROTECH SECURITY — DESK", "Stay clear. Our patrol is at the street exit."), line("MIKE", "With me. Stay clear of it.")],
    try_passage: [line("MIKE", "Locked."), line("CAPTION", "From the other side: one violin note.")],
    remote_release: [line("SCREEN", "REMOTE RELEASE"), line("SOUND", "CLICK"), line("MIKE", "Go.")],
    confirm_handoff: [line("AEROTECH SECURITY — PATROL", "Stay with me."), line("MIKE", "Hello?"),
      line("SHIPPING WORKER", "It only happens after midnight. I reported it twice. Both reports were closed."), line("MIKE", "I’ll add what I saw."),
      line("MIKE", "Who opened the passage?"), line("AEROTECH SECURITY — DESK", "Not from this desk.")],
    record_report: [line("NOTE", "SEEN: ANNEX / SERVICE GATE"), line("NOTE", "WITNESS: REPEATS AFTER MIDNIGHT"),
      line("NOTE", "REMOTE RELEASE: SOURCE UNKNOWN")]
  };
  Object.keys(DIALOGUE).forEach(function (key) {
    DIALOGUE[key].forEach(Object.freeze);
    Object.freeze(DIALOGUE[key]);
  });
  Object.freeze(DIALOGUE);

  function assert(condition, message) { if (!condition) throw new Error("Invalid service-gate state: " + message); }
  function object(value) { return !!value && typeof value === "object" && !Array.isArray(value); }
  function own(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }
  function clone(value) { return JSON.parse(JSON.stringify(value)); }
  function finitePosition(value) { return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= LAYOUT.width; }
  function workerAtPassage(value) { return finitePosition(value) && value >= LAYOUT.passageWaitX - 45 && value <= LAYOUT.passageX; }
  function eventId(action) { return "service_gate:" + action; }
  function fresh() {
    return { id: ENCOUNTER_ID, schemaVersion: VERSION, phase: "dormant", started: false,
      workerId: IDS.worker, constructId: IDS.construct, remoteEventId: IDS.remoteEvent,
      annexIsolated: false, readerInspected: false, authorized: false, manualReleased: false,
      gateOpen: false, egressVerified: false, passageTested: false, violinHeard: false,
      passageOpened: false, remoteReleaseCommitted: false, gatePowered: true,
      constructActive: false, handoffVerified: false, reportRecorded: false, completed: false,
      checkpoints: {}, events: [], evidence: [], journal: {} };
  }

  function validate(gate) {
    assert(object(gate), "encounter must be an object");
    assert(gate.id === ENCOUNTER_ID && gate.schemaVersion === VERSION, "unsupported encounter identity/version");
    var index = PHASES.indexOf(gate.phase);
    assert(index >= 0, "unknown phase");
    assert(gate.workerId === IDS.worker && gate.constructId === IDS.construct && gate.remoteEventId === IDS.remoteEvent, "actor/event identity changed");
    var expected = { started: index > 0, annexIsolated: index > 0, readerInspected: index >= 2,
      authorized: index >= 3, manualReleased: index >= 4, gateOpen: index === 4,
      egressVerified: index >= 5, passageTested: index >= 6, violinHeard: index >= 6,
      passageOpened: index >= 7, remoteReleaseCommitted: index >= 7,
      gatePowered: index < 7, constructActive: index >= 2 && index < 7,
      handoffVerified: index >= 8, reportRecorded: index === 9, completed: index === 9 };
    Object.keys(expected).forEach(function (key) {
      assert(gate[key] === expected[key], key + " contradicts phase " + gate.phase);
    });
    assert(object(gate.checkpoints) && Array.isArray(gate.events) && Array.isArray(gate.evidence) && object(gate.journal), "invalid checkpoint/evidence stores");
    var actions = ["begin"].concat(Object.keys(ACTION_PHASE));
    assert(gate.events.length === index, "event count contradicts phase");
    gate.events.forEach(function (entry, i) {
      assert(object(entry) && entry.id === eventId(actions[i]) && entry.action === actions[i] && entry.sequence === i + 1, "event order or identity changed");
    });
    if (gate.egressVerified) {
      var egress = gate.checkpoints.egress;
      assert(object(egress) && finitePosition(egress.workerX) && egress.workerX >= LAYOUT.publicMinX && egress.workerX <= LAYOUT.egressX, "verified egress needs its physical checkpoint");
    }
    if (gate.passageTested) {
      var passage = gate.checkpoints.passage;
      assert(object(passage) && workerAtPassage(passage.workerX) &&
        finitePosition(passage.playerX) && Math.abs(passage.playerX - LAYOUT.passageX) <= 90, "passage attempt needs both actors at the route");
    }
    if (gate.handoffVerified) {
      var handoff = gate.checkpoints.handoff;
      assert(object(handoff) && finitePosition(handoff.workerX) && handoff.workerX >= LAYOUT.safeX, "verified handoff needs its physical checkpoint");
    }
    if (gate.completed) {
      var evidence = reportEvidence(), report = reportJournal(), journal = gate.journal[IDS.journal];
      assert(gate.evidence.length === evidence.length && gate.evidence.every(function (entry, i) { return object(entry) && entry.id === evidence[i].id; }), "completion requires three separate evidence records");
      gate.evidence.forEach(function (entry, i) {
        assert(["provenance", "source", "text"].every(function (key) { return entry[key] === evidence[i][key]; }), "evidence provenance, source or text changed");
      });
      assert(object(journal) && journal.id === IDS.journal && Object.keys(gate.journal).length === 1, "completion requires the keyed report");
      assert(["title", "text", "status"].every(function (key) { return journal[key] === report[key]; }), "journal report content changed");
      assert(Array.isArray(journal.evidenceIds) && journal.evidenceIds.length === EVIDENCE_IDS.length &&
        journal.evidenceIds.every(function (id, i) { return id === EVIDENCE_IDS[i]; }), "journal evidence mapping changed");
    } else {
      assert(gate.evidence.length === 0 && Object.keys(gate.journal).length === 0, "report cannot precede verified handoff");
    }
    return gate;
  }

  function validateCampaign(state) {
    assert(object(state) && object(state.campaign), "campaign is required");
    assert(typeof state.campaign.day === "number" && Number.isFinite(state.campaign.day) && state.campaign.day >= 1, "campaign day is required");
    if (state.encounters != null) assert(object(state.encounters), "encounters must be an object");
  }
  // Reading an old or not-yet-eligible campaign must never create a new quest.
  function read(state) {
    validateCampaign(state);
    if (!state.encounters || state.encounters.serviceGate == null) return fresh();
    return validate(state.encounters.serviceGate);
  }
  function ensure(state) {
    validateCampaign(state);
    if (state.encounters == null) state.encounters = {};
    if (state.encounters.serviceGate == null) state.encounters.serviceGate = fresh();
    return validate(state.encounters.serviceGate);
  }
  function pastFirstNight(state) {
    return state.campaign.day !== 1 || !!(state.flags && (state.flags.tuesday_morning_reached || state.flags.tuesdayMorningReached));
  }
  function prerequisiteFailure(state) {
    if (pastFirstNight(state)) return "past_first_night";
    if (!state.flags || state.flags.sector04_completed !== true) return "annex_not_completed";
    if (!state.night || !state.night.accessGuard || state.night.accessGuard.dependencyIsolated !== true) return "annex_not_isolated";
    if (!state.night.sector04 || state.night.sector04.terminalViewed !== true) return "terminal_not_viewed";
    return null;
  }
  function objectiveFor(gate) {
    switch (gate.phase) {
      case "arrival": return "Inspect the live service-gate reader and speak to the worker still inside.";
      case "authorize": return "Ask AeroTech Security to authorize the service gate’s manual release.";
      case "release": return "Operate the authorized manual release. Keep the gate swing clear.";
      case "egress": return "Wait for the worker to reach the public pavement. Confirm that she is out.";
      case "escort": return "Escort the worker to the passage on the right. Stay clear of the powered construct.";
      case "await_remote": return "The passage is locked. Step away from the controls and listen.";
      case "escort_safe": return "Escort the worker to Security at the street exit.";
      case "debrief": return "Record the observed sites, the worker’s account, and the unexplained release.";
      case "complete": return "Service-gate report recorded. Continue the route home.";
      default: return "Finish the annex isolation and read its terminal before following the perimeter path.";
    }
  }
  function restoreWorkerX(gate) {
    if (gate.handoffVerified) return LAYOUT.safeX;
    if (gate.passageTested) return LAYOUT.passageWaitX;
    if (gate.egressVerified) return LAYOUT.egressX;
    return LAYOUT.workerStartX;
  }
  function restorePlayerX(gate) {
    if (gate.handoffVerified) return LAYOUT.safeX - 60;
    if (gate.passageTested) return LAYOUT.passageX - 50;
    if (gate.egressVerified) return LAYOUT.egressX + 40;
    return LAYOUT.playerStartX;
  }
  function snapshot(state) {
    var gate = read(state);
    var copy = clone(gate);
    copy.objective = objectiveFor(gate);
    copy.active = gate.started && !gate.completed && !pastFirstNight(state);
    copy.passageLocked = !gate.passageOpened;
    copy.constructDamaged = gate.readerInspected;
    copy.restoreWorkerX = restoreWorkerX(gate);
    copy.restorePlayerX = restorePlayerX(gate);
    copy.canBegin = gate.started ? !pastFirstNight(state) && !gate.completed : prerequisiteFailure(state) === null;
    return copy;
  }
  function result(state, ok, changed, repeated, reason, action) {
    var snap = snapshot(state);
    return { ok: ok, blocked: !ok, changed: changed, repeated: repeated, reason: reason || null,
      phase: snap.phase, snapshot: snap, dialogue: changed ? clone(DIALOGUE[action] || []) : [] };
  }
  function record(gate, action) {
    gate.events.push({ id: eventId(action), action: action, sequence: gate.events.length + 1 });
  }
  function already(gate, action) {
    return gate.events.some(function (entry) { return entry.id === eventId(action); });
  }

  function begin(state) {
    var gate = read(state);
    if (gate.completed) return result(state, true, false, true, null, "begin");
    if (gate.started) {
      if (pastFirstNight(state)) return result(state, false, false, false, "past_first_night", "begin");
      return result(state, true, false, true, null, "begin");
    }
    var blocked = prerequisiteFailure(state);
    if (blocked) return result(state, false, false, false, blocked, "begin");
    gate = ensure(state);
    gate.started = true;
    gate.annexIsolated = true;
    gate.phase = "arrival";
    record(gate, "begin");
    return result(state, true, true, false, null, "begin");
  }

  function reportEvidence() {
    return [
      { id: EVIDENCE_IDS[0], provenance: "direct_observation", source: "Mike’s field observations",
        text: "SEEN: ANNEX / SERVICE GATE. The annex stayed isolated. A separately powered gate recorded an exit while the worker was still inside; authorized manual release allowed her actual egress." },
      { id: EVIDENCE_IDS[1], provenance: "witness_account", source: "Unnamed shipping worker",
        text: "WITNESS: REPEATS AFTER MIDNIGHT. The worker reports earlier after-midnight faults and says both previous reports were closed. Her account does not establish motive or a citywide policy." },
      { id: EVIDENCE_IDS[2], provenance: "observed_event_source_unresolved", source: "Mike’s observation and Security desk response",
        text: "REMOTE RELEASE: SOURCE UNKNOWN. The passage opened while Mike was clear of its controls; the gate-dependent body dissolved. Security says the release did not come from this desk. The actor and cause remain unproven." }
    ];
  }
  function reportJournal() {
    return { id: IDS.journal, title: "Night Walker — service gate",
      text: "SEEN: ANNEX / SERVICE GATE\nWITNESS: REPEATS AFTER MIDNIGHT\nREMOTE RELEASE: SOURCE UNKNOWN",
      evidenceIds: EVIDENCE_IDS.slice(), status: "recorded" };
  }
  function writeReport(gate) {
    gate.evidence = reportEvidence();
    gate.journal[IDS.journal] = reportJournal();
  }

  function act(state, action, input) {
    var gate = read(state);
    if (typeof action !== "string" || !own(ACTION_PHASE, action)) return result(state, false, false, false, "unknown_action", action);
    if (already(gate, action)) return result(state, true, false, true, null, action);
    if (!gate.started) return result(state, false, false, false, "not_started", action);
    if (pastFirstNight(state)) return result(state, false, false, false, "past_first_night", action);
    if (gate.phase !== ACTION_PHASE[action]) return result(state, false, false, false, "out_of_order", action);
    input = input == null ? {} : input;
    if (!object(input)) return result(state, false, false, false, "invalid_input", action);

    if (action === "confirm_egress" && (!finitePosition(input.workerX) || input.workerX < LAYOUT.publicMinX || input.workerX > LAYOUT.egressX)) {
      return result(state, false, false, false, "worker_not_outside", action);
    }
    if (action === "try_passage" && (!workerAtPassage(input.workerX) ||
        !finitePosition(input.playerX) || Math.abs(input.playerX - LAYOUT.passageX) > 90)) {
      return result(state, false, false, false, "escort_not_at_passage", action);
    }
    if (action === "remote_release" && input.handsClear !== true) return result(state, false, false, false, "controls_not_clear", action);
    if (action === "confirm_handoff" && (!finitePosition(input.workerX) || input.workerX < LAYOUT.safeX)) {
      return result(state, false, false, false, "worker_not_safe", action);
    }

    switch (action) {
      case "inspect_reader": gate.readerInspected = true; gate.constructActive = true; gate.phase = "authorize"; break;
      case "authorize": gate.authorized = true; gate.phase = "release"; break;
      case "release": gate.manualReleased = true; gate.gateOpen = true; gate.phase = "egress"; break;
      case "confirm_egress":
        gate.egressVerified = true; gate.gateOpen = false;
        gate.checkpoints.egress = { workerX: input.workerX };
        gate.phase = "escort";
        break;
      case "try_passage":
        gate.passageTested = true; gate.violinHeard = true;
        gate.checkpoints.passage = { workerX: input.workerX, playerX: input.playerX };
        gate.phase = "await_remote";
        break;
      case "remote_release":
        // Commit the logical intervention as one transition, before any animation.
        gate.remoteReleaseCommitted = true; gate.passageOpened = true;
        gate.gatePowered = false; gate.constructActive = false;
        gate.phase = "escort_safe";
        break;
      case "confirm_handoff":
        gate.handoffVerified = true; gate.checkpoints.handoff = { workerX: input.workerX };
        gate.phase = "debrief";
        break;
      case "record_report":
        writeReport(gate); gate.reportRecorded = true; gate.completed = true;
        gate.phase = "complete";
        break;
    }
    record(gate, action);
    return result(state, true, true, false, null, action);
  }

  function isComplete(state) { return read(state).completed; }
  function objective(state) { return objectiveFor(read(state)); }
  // Day guidance uses the same validated encounter, without starting it or
  // closing unrelated tickets. A missing/corrupt receipt never promises dawn.
  function dayReturnGuidance(state) {
    var gate;
    try { gate = read(state); } catch (_) { gate = null; }
    var complete = !!(gate && gate.completed);
    return { id: "sector04Door", target: "sector04Door", stationId: null,
      label: complete ? "Continue to Tuesday morning" : gate && gate.started ? "Continue the service-gate rescue" : "Follow the service-gate reader",
      detail: complete ? "The worker is safe and the report is saved. Return through the Night Walker route." :
        gate ? objectiveFor(gate) : "The rescue and its evidence report are unfinished. Return to the perimeter path.",
      phase: complete ? "night_return" : "service_gate" };
  }

  return { VERSION: VERSION, ENCOUNTER_ID: ENCOUNTER_ID, IDS: IDS, LAYOUT: LAYOUT,
    PHASES: PHASES, EVIDENCE_IDS: EVIDENCE_IDS, DIALOGUE: DIALOGUE,
    ensure: ensure, snapshot: snapshot, begin: begin, act: act,
    isComplete: isComplete, objective: objective, dayReturnGuidance: dayReturnGuidance, workerAtPassage: workerAtPassage };
});
