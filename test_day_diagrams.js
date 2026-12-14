'use strict';
const assert = require('node:assert/strict');
const field = require('./runtime_day_cases.js');
const workplace = require('./runtime_day_workplace_cases.js');
require('./runtime_day_diagrams.js');
const {render} = globalThis.TechOpsDayDiagrams;

// Use the authored clues. Drawing a station must never collect one.
for (const c of Object.values({...field.CASES, ...workplace.CASES})) {
  const pins = Object.freeze(c.evidence.filter(e=>e.surface==='physical').map(e=>e.id));
  const sketch = fixed=>render(c.deviceKind, fixed, c.id, pins);
  const markup = sketch(false);
  assert.match(markup, /^<svg viewBox="0 0 600 300" role="img" aria-label="/);
  assert.doesNotMatch(markup, /NaN|undefined|<script|<image|foreignObject|<animate/i);
  assert.equal(markup, sketch(false), c.id + ' stays still when the console redraws');
  assert.ok(!markup.includes(c.correctHypothesis), c.id + ' does not reveal a diagnosis');
  if (c.repairSurface === 'physical') {
    assert.notEqual(markup, sketch(true), c.id + ' reflects the physical repair');
  }
}

const label = render('printer', false, 'shipping_printer', []);
const batch = render('printer', false, 'printer_queue_blocked', []);
assert.notEqual(label, batch);
for (const id of ['shipping_printer','printer_queue_blocked']) {
  const emptyTray = render('printer', false, id, []);
  const saved = render('printer', false, id, ['printer_self_test']);
  const fresh = render('printer', false, id, ['printer_self_test'], true);
  assert.equal(emptyTray, render('printer', false, id, [], true), 'the feed cannot create a result');
  assert.doesNotMatch(emptyTray, /day-paper/);
  assert.match(saved, /<g class="day-paper" data-feed="false">/);
  assert.equal(fresh, saved.replace('data-feed="false"', 'data-feed="true"'));
  assert.equal(emptyTray, render('printer', true, id, ['queue_trace']), 'a queue fix does not imply a self-test');
}
const panel = (...evidence)=>render('desktop', false, 'shared_display_input', evidence);
assert.doesNotMatch(panel(), /HDMI/);
assert.match(panel('display_port_label'), /HDMI 1/);
assert.doesNotMatch(panel('display_port_label'), /HDMI 2/);
assert.match(panel('display_input'), /HDMI 2/);
assert.doesNotMatch(panel('display_input'), /HDMI 1/);
assert.doesNotMatch(render('meeting_room', false, 'meet_room_camera', []), /CART-CAM/);
assert.match(render('meeting_room', false, 'meet_room_camera', ['camera_identity']), /CART-CAM/);
assert.doesNotMatch(render('"><script>', false), /<script>/);
console.log('Day equipment diagrams passed');
