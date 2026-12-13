"use strict";
const assert = require("assert");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync("index.html", "utf8");
const scripts = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map(m => m[1]);
const local = scripts.filter(s => !/^https?:\/\//.test(s));
const duplicates = local.filter((s, i) => local.indexOf(s) !== i);
assert.deepStrictEqual(duplicates, [], "duplicate local script tags increase startup work");

// Browser cache-version query/hash components are not part of the filesystem path.
// Keep the versioned URL in the startup contract while normalizing only for local
// existence/stat checks.
const localFiles = local.map(s => s.split(/[?#]/, 1)[0]);
const missing = local.filter((s, i) => !fs.existsSync(localFiles[i]));
assert.deepStrictEqual(missing, [], "every startup script must exist");

const indexBytes = fs.statSync("index.html").size;
const styleBytes = fs.statSync("style.css").size;
assert.ok(indexBytes < 250 * 1024, `index.html exceeds 250 KiB structural budget: ${indexBytes}`);
assert.ok(styleBytes < 160 * 1024, `style.css exceeds 160 KiB structural budget: ${styleBytes}`);
// Day field experience adds four bounded concern modules to the prior 265.
// See docs/DAY_FIELD_EXPERIENCE_2026-09-28.md. West Annex adds two bounded
// Nightwalker concern modules. The state-machine registry adds one bounded,
// dependency-free parser module. These structural allowances are not measured
// startup certification; the exact-head performance gate still applies.
// The service-gate continuation has exactly two bounded concern modules.
// Preserve the existing baseline ceiling and bound this addition explicitly;
// do not grant unrelated scripts room inside the feature allowance.
const serviceGateModules = ['campaign_service_gate.js','campaign_service_gate_runtime.js'];
for (const file of serviceGateModules) assert.strictEqual(localFiles.filter(f=>f===file).length,1,`${file} must load once`);
assert.ok(localFiles.filter(f=>!serviceGateModules.includes(f)).length <= 274, 'startup baseline exceeds reviewed state-registry ceiling 274');
assert.ok(local.length <= 276, `startup script count ${local.length} exceeds service-gate candidate ceiling 276`);
assert.ok(serviceGateModules.reduce((total,file)=>total+fs.statSync(file).size,0) < 48*1024, 'service-gate layers exceed the 48 KiB combined candidate budget');
assert.ok(fs.statSync('runtime_state_machines.js').size < 48*1024, 'state-machine registry exceeds the reviewed 48 KiB budget');
const nightwalkerModules = ['campaign_nightwalker.js','campaign_nightwalker_runtime.js'];
for (const file of nightwalkerModules) assert.strictEqual(localFiles.filter(f=>f===file).length,1,`${file} must load once`);
assert.ok(nightwalkerModules.reduce((total,file)=>total+fs.statSync(file).size,0) < 64*1024, 'Nightwalker mission layers exceed the reviewed 64 KiB combined budget');
const deadAirModules = ['campaign_dead_air.js','campaign_dead_air_runtime.js'];
for (const file of deadAirModules) assert.strictEqual(localFiles.filter(f=>f===file).length,1,`${file} must load once`);
assert.ok(deadAirModules.reduce((total,file)=>total+fs.statSync(file).size,0) < 64*1024, 'Dead Air mission layers exceed the reviewed 64 KiB combined budget');
const dayModules = ['runtime_day_cases.js','runtime_day_world.js','runtime_day_audio.js','runtime_day.js'];
for (const file of dayModules) assert.strictEqual(localFiles.filter(f=>f===file).length,1,`${file} must load once`);
// The shift HUD, field board and phase-aware routing add presentation to the
// same four Day startup modules. The independent measured gate still applies.
assert.ok(dayModules.reduce((total,file)=>total+fs.statSync(file).size,0) < 128*1024, 'Day concern layers exceed the 128 KiB combined budget');
assert.ok(fs.statSync('runtime_day.css').size < 20*1024, 'Day CSS exceeds the reviewed 20 KiB budget');
for(const required of ["good_dogs_cutscenes_v2_2.js","good_dogs_cutscene_bridge.js"]){
  assert.strictEqual(localFiles.filter(f=>f===required).length,1,`${required} must be present exactly once in startup budget`);
  assert.ok(fs.statSync(required).size < 32 * 1024,`${required} exceeds 32 KiB cutscene concern-module budget`);
}
assert.strictEqual(localFiles.filter(f=>f==="good_boys_ship_approach.js").length,0,"retired duplicate ship approach must not consume startup budget");
assert.strictEqual(localFiles.filter(f=>f==="good_boys_intro_repair.js").length,0,"retired direct-to-M2 intro must not consume startup budget");
assert.strictEqual(localFiles.filter(f=>f==="runtime_arcade.js").length,1,"runtime_arcade.js must be present exactly once in startup budget");
assert.ok(fs.statSync("runtime_arcade.js").size < 32 * 1024,"runtime_arcade.js exceeds 32 KiB workstation-arcade concern-module budget");

let startupBytes = 0;
let largest = { file: "", bytes: 0 };
for (let i = 0; i < local.length; i++) {
  const url = local[i];
  const file = localFiles[i];
  const bytes = fs.statSync(file).size;
  startupBytes += bytes;
  if (bytes > largest.bytes) largest = { file: url, bytes };
  assert.ok(bytes < 3 * 1024 * 1024, `${url} exceeds 3 MiB single-script decode/parse guard`);
}
assert.ok(startupBytes < 40 * 1024 * 1024, `local startup JS exceeds 40 MiB structural ceiling: ${startupBytes}`);

// Production modules should remain small concern layers; large payloads belong in assets.
for (const file of [
  "campaign_act1.js","campaign_act2.js","campaign_native_act1.js","campaign_native_act2.js",
  "campaign_world_visuals.js","good_dogs_production_runtime.js","good_boys_reference_mechanics.js",
  "cinematic_systems.js","good_boys_canon_runtime.js","good_boys_gameplay_loop.js","good_dogs_cutscenes_v2_2.js","good_boys_ship_flight.js","good_dogs_cutscene_bridge.js",
  "runtime_arcade.js"
]) {
  assert.ok(fs.existsSync(file), `${file} missing`);
  assert.ok(fs.statSync(file).size < 180 * 1024, `${file} exceeds 180 KiB concern-module budget`);
}


const profilerPath = "scripts/performance_profile_browser.mjs";
assert.ok(fs.existsSync(profilerPath), "R1 desktop performance evidence collector must remain available");
const profiler = fs.readFileSync(profilerPath, "utf8");
for (const token of [
  "performance_budget",
  "desktop-chromium",
  "cold_first_playable_ms",
  "core_input_p95_ms",
  "measurement_artifact",
  "physical_device:false"
]) {
  assert.ok(profiler.includes(token), `performance collector lost required R1 evidence field: ${token}`);
}
assert.ok(profiler.includes("Desktop Chromium evidence only; not physical mobile evidence."), "desktop profiler must not imply phone certification");
const perfWorkflow = fs.readFileSync(".github/workflows/performance-evidence.yml", "utf8");
assert.ok(perfWorkflow.includes("github.event.pull_request.head.sha || github.sha"), "performance evidence workflow must checkout the exact PR head instead of a synthetic merge commit");
assert.ok(perfWorkflow.includes("persist-credentials: false"), "performance evidence workflow checkout must remain read-only");

const report = {
  localStartupScripts: local.length,
  indexKiB: +(indexBytes / 1024).toFixed(1),
  styleKiB: +(styleBytes / 1024).toFixed(1),
  startupJsMiB: +(startupBytes / 1024 / 1024).toFixed(2),
  largestScript: largest.file,
  largestScriptKiB: +(largest.bytes / 1024).toFixed(1)
};
console.log("Production static performance budget: PASS", JSON.stringify(report));
