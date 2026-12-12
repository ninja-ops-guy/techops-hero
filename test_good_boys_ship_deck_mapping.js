"use strict";

const assert = require("assert");
const fs = require("fs");

function jpegDimensions(bytes) {
  assert.strictEqual(bytes[0], 0xff, "deck image must begin with a JPEG marker");
  assert.strictEqual(bytes[1], 0xd8, "deck image must have a valid JPEG SOI");
  let i = 2;
  while (i + 8 < bytes.length) {
    if (bytes[i] !== 0xff) { i++; continue; }
    while (bytes[i] === 0xff) i++;
    const marker = bytes[i++];
    if (marker === 0xd8 || marker === 0xd9) continue;
    const length = bytes.readUInt16BE(i);
    const sof = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (sof) return { height: bytes.readUInt16BE(i + 3), width: bytes.readUInt16BE(i + 5) };
    i += length;
  }
  throw new Error("deck image has no JPEG size frame");
}

delete global.GOOD_BOYS_SHIP_DECK_USER_ASSET;
require("./good_boys_ship_deck_user_asset.js");
const asset = global.GOOD_BOYS_SHIP_DECK_USER_ASSET;
assert.ok(asset, "deck asset contract must load");
assert.strictEqual(asset.VERSION, 2, "fixed deck mapping must remain authoritative");
assert.strictEqual(asset.width, 620);
assert.strictEqual(asset.height, 170);
assert.strictEqual(asset.fit, "contain");
assert.ok(!asset.src.startsWith("data:"), "deck art must not regress to the invalid inline payload");

const imagePath = asset.src.split("?")[0];
const bytes = fs.readFileSync(imagePath);
assert.ok(bytes.length > 40000, "full bridge crop is unexpectedly small or truncated");
assert.deepStrictEqual(jpegDimensions(bytes), { width: 620, height: 170 });
assert.strictEqual(bytes[bytes.length - 2], 0xff, "deck image must have a valid JPEG EOI");
assert.strictEqual(bytes[bytes.length - 1], 0xd9, "deck image must have a valid JPEG EOI");

const scene = fs.readFileSync("good_boys_ship_deck_scene.js", "utf8");
assert.ok(scene.includes("VERSION=7"), "deck fix must preserve the interactive v7 pilot approach scene");
assert.ok(scene.includes("drawContain(ctx,inlineImg,0,70,960,330)"), "deck must map natural image bounds without stretching");
assert.ok(scene.includes("pilotX=480"), "pilot interaction target must stay centered on the visible pilot");
assert.ok(scene.includes("<=88"), "pilot interaction should be local to the pilot, not the right console");
assert.ok(scene.includes("cockpit_pilot.jpg?v=20260903-deck-center-r1"), "pilot/deck image must bypass the off-center cached crop");
assert.ok(!scene.includes("ctx.drawImage(env,0,0,asset.width"), "legacy guessed source rectangle must stay removed");
assert.ok(!scene.includes("ctx.drawImage(inlineImg,0,0,inlineImg.naturalWidth,inlineImg.naturalHeight,0,70,960,330)"), "interactive scene must not stretch the bridge crop");

const atlas = fs.readFileSync("katrin_manchez.atlas.js", "utf8");
const opening = fs.readFileSync("good_boys_opening_sequence_v4.js", "utf8");
const flight = fs.readFileSync("good_boys_ship_flight.js", "utf8");
const entry = fs.readFileSync("index.html", "utf8");
for (const source of [atlas, opening]) {
  assert.ok(source.includes("20260903-deck-center-r1"), "every live deck renderer must request the corrected cockpit crop");
  assert.ok(!source.includes("20260902-deck-map-r2"), "live deck renderers must not request the stale cockpit cache key");
}
assert.ok(entry.includes("katrin_manchez.atlas.js?v=20260912-local-coop-r3"), "entrypoint must bypass stale board-action and animation metadata");
assert.ok(flight.includes("20260903-good-ship-gameplay-assets-r2"), "canonical flight authority must pull the corrected gameplay atlas cache chain");
assert.ok(entry.includes("campaign_story.js?v=20261212-day-integration-r1"), "entrypoint must bypass the stale campaign story bootstrap");
assert.ok(entry.includes("good_dogs_cutscenes_v2_2.js?v=20260920-quality-r1"), "entrypoint must pull the picked pilot/crash cache chain");

console.log("Good Boys ship-deck mapping contract: PASS");
