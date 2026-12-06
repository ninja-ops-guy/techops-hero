'use strict';
const assert = require('node:assert/strict');
const {attach} = require('./chorus_survival_audio.js');
let instances = 0, oscillators = 0, closed = 0, firstGain;
function parameter() {
  return {
    value: 0,
    setValueAtTime(v) { this.value = v; },
    setTargetAtTime(v) { this.value = v; },
    exponentialRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {}
  };
}
class FakeContext {
  constructor() { instances++; this.currentTime = 4; this.destination = {}; }
  createGain() {
    const node = {gain: parameter(), connect() {}, disconnect() {}};
    if (!firstGain) firstGain = node.gain;
    return node;
  }
  createOscillator() {
    oscillators++;
    return { frequency: parameter(), connect() {}, disconnect() {}, stop() {}, start() {} };
  }
  resume() { return Promise.resolve(); }
  close() { closed++; return Promise.resolve(); }
}
function surface() {
  const listeners = new Map();
  return {
    addEventListener: (name, fn) => listeners.set(name, fn),
    removeEventListener: name => listeners.delete(name),
    trigger: name => listeners.get(name)?.()
  };
}
const win = Object.assign(surface(), {AudioContext: FakeContext});
const doc = Object.assign(surface(), {defaultView: win, hidden: false});
const button = Object.assign(surface(), {ownerDocument: doc, setAttribute(key, val) { this[key] = val; }});
const audio = attach(button);
const state = {phase:'safehouse', enemies:[], ally:{state:'following'},player:{x:4,y:4,health:100}};
audio.update(state,false);
assert.equal(instances,0);
assert.equal(button['aria-pressed'],'false');
button.trigger('click');
audio.update(state,false);
assert.equal(instances,1);
assert.equal(button['aria-pressed'],'true');
assert(firstGain.value>0);
state.phase='round'; audio.update(state,false);
assert.equal(oscillators,3,'one low hum and two chime partials');
state.enemies=[{x:5,y:4,health:60}]; audio.update(state,false);
assert.equal(oscillators,4);
state.player.health-=7; audio.update(state,false);
assert.equal(oscillators,5);
audio.update(state,true); assert.equal(firstGain.value,0);
state.player.health-=7; audio.update(state,true); assert.equal(oscillators,5);
audio.update(state,false); assert(firstGain.value>0);
doc.hidden=true; doc.trigger('visibilitychange'); assert.equal(firstGain.value,0);
state.player.health-=7; audio.update(state,false); assert.equal(oscillators,5);
button.trigger('click'); assert.equal(button['aria-pressed'],'false'); assert.equal(closed,1);
doc.hidden=false; audio.update(state,false); assert.equal(instances,1);
audio.dispose();
console.log('PASS · default mute, explicit sound activation, original cues, pause, hidden page and mute');
