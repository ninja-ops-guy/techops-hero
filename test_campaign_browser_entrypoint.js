const assert = require("assert");
const fs = require("fs");

const html = fs.readFileSync("index.html", "utf8");

function scriptIndex(src) {
  const bare = src.split("?")[0];
  const marker = `src="${bare}`;
  const index = html.indexOf(marker);
  assert.notStrictEqual(index, -1, `${bare} must be loaded by index.html`);
  return index;
}

function requiredElement(id) {
  assert.ok(html.includes(`id="${id}"`), `index.html must include #${id}`);
}

assert.ok(
  html.includes('name="viewport"') &&
    html.includes("initial-scale=1.0") &&
    !html.includes("user-scalable=no") &&
    html.includes("viewport-fit=cover"),
  "index.html must keep the mobile viewport contract without blocking browser zoom"
);

requiredElement("game");
requiredElement("touch-ui");
requiredElement("dpad");
requiredElement("tb-interact");
requiredElement("tb-menu");
requiredElement("dialogue");

const lastHistoricalHook = scriptIndex("v737_hooks.js");
const campaignAct1 = scriptIndex("campaign_act1.js");
const campaignAssets = scriptIndex("campaign_assets.js");
const campaignRuntime = scriptIndex("campaign_runtime.js");
const sector04 = scriptIndex("campaign_sector04.js");
const sector04Runtime = scriptIndex("campaign_sector04_runtime.js");
const serviceGate = scriptIndex("campaign_service_gate.js");
const serviceGateRuntime = scriptIndex("campaign_service_gate_runtime.js");
const nativeAct1 = scriptIndex("campaign_native_act1.js");

assert.ok(lastHistoricalHook < campaignAct1, "canonical campaign authority must load after the historical version-hook stack");
assert.ok(campaignAct1 < campaignRuntime, "campaign runtime must load after campaign state contract");
assert.ok(campaignAct1 < serviceGate, "service-gate model must load after campaign state");
assert.ok(serviceGate < serviceGateRuntime, "service-gate runtime must see its model");
assert.ok(serviceGateRuntime < sector04Runtime, "Sector 04 must see its service-gate continuation");
assert.ok(campaignAssets < sector04Runtime, "Sector 04 runtime must load after campaign asset authority");
assert.ok(sector04 < sector04Runtime, "Sector 04 runtime must load after Sector 04 contract");
assert.ok(sector04Runtime < nativeAct1, "native Act I must see the Sector 04 browser runtime at install time");
assert.strictEqual(html.indexOf("_hooks.js", nativeAct1), -1, "no historical version hook may load after canonical native Act I authority");

const sectorRuntimeSource = fs.readFileSync("campaign_sector04_runtime.js", "utf8");
assert.ok(
  sectorRuntimeSource.includes("Return to daytime investigation"),
  "browser runtime must expose a player-visible recovery option"
);
assert.ok(
  sectorRuntimeSource.includes("retreatToDayInvestigation"),
  "browser runtime must wire the recovery action, not just the message"
);

console.log("Campaign browser entrypoint: PASS");
