"use strict";

const assert = require("node:assert/strict");

// Real authored actions, in order. Fixtures never manufacture a completed
// encounter, verification flag, witness statement, or journal record.
const SERVICE_GATE_ACTIONS = Object.freeze([
  ["inspect_reader", {}],
  ["authorize", {}],
  ["release", {}],
  ["confirm_egress", { workerX: 440 }],
  ["try_passage", { workerX: 1060, playerX: 1100 }],
  ["remote_release", { handsClear: true }],
  ["confirm_handoff", { workerX: 1520 }],
  ["record_report", {}]
].map(([action, input]) => Object.freeze([action, Object.freeze(input)])));

function completeServiceGate(state, options = {}) {
  const model = options.model || require("../campaign_service_gate.js");
  const sector = options.sector || require("../campaign_sector04.js");
  assert.equal(state.flags.sector04_completed, true, "the annex must actually be isolated first");
  assert.equal(state.night.accessGuard.dependencyIsolated, true, "fixture cannot bypass the annex dependency");
  if (!state.night.sector04 || !state.night.sector04.terminalViewed) sector.terminal(state);
  const begun = model.begin(state);
  assert.equal(begun.ok, true, "service-gate begin: " + (begun.reason || begun.phase));
  if (options.afterStep) options.afterStep("begin", state, begun);
  for (const [action, input] of SERVICE_GATE_ACTIONS) {
    const result = model.act(state, action, { ...input });
    assert.equal(result.ok, true, "service-gate " + action + ": " + (result.reason || result.phase));
    assert.equal(state.flags.tuesday_morning_reached, false, "rescue actions cannot author Tuesday");
    if (options.afterStep) options.afterStep(action, state, result);
  }
  assert.equal(model.isComplete(state), true, "the report and human handoff must both complete");
  return state;
}

module.exports = { SERVICE_GATE_ACTIONS, completeServiceGate };
