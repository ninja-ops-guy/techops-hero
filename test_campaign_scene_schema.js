"use strict";
const assert = require("assert");
const schema = require("./campaign_scene_schema.js");

const result = schema.validateScenes(schema.OPENING_SCENES);
assert.strictEqual(result.valid, true);
assert.ok(result.scenes >= 10, "canonical opening scene manifest should cover the full Day 1 -> Tuesday spine");

function clone(value) { return JSON.parse(JSON.stringify(value)); }
function expectFailure(mutator, pattern) {
  const scenes = clone(schema.OPENING_SCENES);
  mutator(scenes);
  assert.throws(() => schema.validateScenes(scenes), pattern);
}

expectFailure(scenes => scenes.push(clone(scenes[0])), /Duplicate scene id/);
expectFailure(scenes => { scenes[0].speaker = "UNKNOWN PERSON"; }, /Unknown speaker/);
expectFailure(scenes => { scenes[0].lines = ["X".repeat(schema.MAX_LINE_CHARS + 1)]; }, /Scene line overflow/);
expectFailure(scenes => { scenes[0].writes = []; }, /Missing state writes/);
expectFailure(scenes => { scenes[1].branches[0].to = "missing_scene"; }, /Unknown branch target/);
expectFailure(scenes => { delete scenes[2].next; delete scenes[2].branches; }, /Dead-end scene/);
expectFailure(scenes => { scenes[scenes.length - 1].next = "day1_standup"; }, /Terminal scene cannot branch/);

const ids = new Set(schema.OPENING_SCENES.map(scene => scene.id));
assert.ok(ids.has("day1_standup"));
assert.ok(ids.has("day1_workstation"));
assert.ok(ids.has("day1_felicia_video"));
assert.ok(ids.has("day1_impossible_access"));
assert.ok(ids.has("sector04_terminal"));
assert.ok(ids.has("service_gate_arrival"));
assert.ok(ids.has("service_gate_report"));
assert.ok(ids.has("tuesday_morning"));

// The human rescue and report are authored progression, not optional terminal
// flavour. Every edge between the annex and Tuesday must preserve this order.
const nightContinuation = [
  "sector04_terminal", "service_gate_arrival", "service_gate_reader",
  "service_gate_authorization", "service_gate_manual_release", "service_gate_egress",
  "service_gate_locked_passage", "service_gate_remote_release", "service_gate_handoff",
  "service_gate_report", "tuesday_morning"
];
for (let index = 0; index < nightContinuation.length - 1; index++) {
  const scene = schema.OPENING_SCENES.find(item => item.id === nightContinuation[index]);
  assert.ok(scene, "Missing service-gate scene: " + nightContinuation[index]);
  assert.equal(scene.next, nightContinuation[index + 1], "No shortcut from " + scene.id);
  assert.ok(!scene.writes.includes("tuesday_morning_reached"), "Only the final boundary can author Tuesday");
  assert.ok(!scene.branches, "The rescue chain cannot include a bypass branch at " + scene.id);
}
const report = schema.OPENING_SCENES.find(scene => scene.id === "service_gate_report");
assert.ok(report.writes.includes("encounters.serviceGate.reportRecorded"));
const handoff = schema.OPENING_SCENES.find(scene => scene.id === "service_gate_handoff");
assert.ok(handoff.writes.includes("encounters.serviceGate.handoffVerified"));

const video = schema.OPENING_SCENES.find(scene => scene.id === "day1_felicia_video");
assert.ok(video.writes.includes("felicia_video_watched"));
assert.deepStrictEqual(video.branches.map(branch => branch.label), ["Finish video", "Skip video"]);
const clockIn = schema.OPENING_SCENES.find(scene => scene.id === "day1_clock_in");
assert.ok(clockIn.writes.includes("day_work_unlocked"));
const red = schema.OPENING_SCENES.find(scene => scene.id === "day1_music");
assert.ok(!red.writes.some(write => /orpheus/i.test(write)), "Red in the Mirror must not create ORPHEUS investigation state");

console.log("Campaign scene schema / Story Bible v1.2: PASS");
