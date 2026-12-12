'use strict';
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const { make } = require('./runtime_day_foley.js');
const src = readFileSync('runtime_day_foley.js','utf8');
const steps = ['shoe','boot','carpet'];
const tools = ['key','latch','printer','scanner','phone','hangup','jack','switch','paper','ready','linked','error','probe','reverb','faint'];
const list = steps.flatMap(n=>[0,1,2].map(v=>[n,v])).concat(tools.map(n=>[n,0]));
const sha = a=>createHash('sha256').update(a).digest('hex');
function rms(a,from=0,to=a.length) {
  let sum=0;
  for(let i=from;i<to;i++) sum+=a[i]*a[i];
  return Math.sqrt(sum/(to-from));
}
function energy(a,start,end) { return rms(a, Math.round(start*48000),Math.round(end*48000)); }
function brightness(a) {
  let sum=0;
  for(let i=1;i<a.length;i++) sum+=(a[i]-a[i-1])**2;
  return Math.sqrt(sum/a.length)/rms(a);
}
assert.equal(globalThis.TechOpsDayFoley.make,make);
assert.doesNotMatch(src,/Math\.random|AudioContext|setInterval|setTimeout|localStorage/);
for(const bad of ['undefined','__proto__','toString','constructor','',null,{},['key']]) assert.equal(make(bad,48000),null);
for(const rate of [Infinity,NaN,0,-1,'48000',7999,192001,1e12]) assert.equal(make('key',rate),null);

// A clean realm without the game or a device. Verify startup cost and cache
// eviction using observed allocations, with no instrumentation in production.
let blocks=0, live=0, max=0;
class Samples extends Float32Array { constructor(n){ super(n); blocks++; } }
class Meter extends Map {
  set(k,v) { live+=v.byteLength; max=Math.max(max,live); return super.set(k,v); }
  delete(k) { live-=this.get(k).byteLength; return super.delete(k); }
}
const realm = { Float32Array:Samples, Map:Meter, Math:Object.create(Math,{random:{value:()=>assert.fail('game RNG')}}) };
vm.runInNewContext(src,realm);
const fresh=realm.TechOpsDayFoley.make;
assert.equal(blocks,0);
const hashes=new Set();
for(const [id,v] of [...list].reverse()) {
  const a=make(id,48000,v);
  assert.equal(sha(a),sha(fresh(id,48000,v)),id+' changes with load order');
  hashes.add(sha(a));
}
assert.equal(hashes.size,24);
assert.equal(blocks,24);
const bytes48=live;
assert(bytes48<2*1024*1024);
for(const [id,v] of list) {
  assert.equal(fresh(id,48000,v),fresh(id,48000,v+3));
}
assert.equal(blocks,24,'a warm bank must reuse PCM blocks');
for(const rate of [8000,44100,48000,96000,192000]) {
  for(const [id,v] of list) {
    const a=make(id,rate,v);
    assert(a instanceof Float32Array);
    assert(a.length<=rate*1.05+1 && a.length>=rate*.1);
    assert(a[0]===0 && a[a.length-1]===0);
    let peak=0;
    for(let i=0;i<a.length;i++) peak=Math.max(peak,Math.abs(a[i]));
    assert(id==='faint' ? Math.abs(peak-.12)<1e-5 : peak>=.4 && peak<=.65,id+' peak at '+rate);
    assert(rms(a)>.01);
  }
}
// Flush the small bank with several distinct high-rate requests. Keep the
// timer-independent budget assertion separate from the waveform checks.
for (const id of ['phone','printer','probe','reverb','faint']) fresh(id,192000);
assert(max<=3*1024*1024,'PCM retention grew across output rates');
assert.equal(sha(make('shoe',48000,0)),sha(fresh('shoe',48000,0)));
for(const v of [0,1,2]) {
  for(const id of steps) {
    const a=make(id,48000,v);
    assert(energy(a,.010,.043)>.04 && energy(a,.057,.118)>.025,'heel and toe contacts');
    assert(energy(a,.17,.215)<.013,'footstep should settle before next tile');
  }
  assert(brightness(make('carpet',48000,v))<.7*brightness(make('shoe',48000,v)));
}
const phone=make('phone',48000), printer=make('printer',48000);
assert(energy(phone,.01,.24)>.09 && energy(phone,.48,.7)>.09);
assert(energy(phone,.36,.44)<.02);
assert(energy(printer,.11,.42)>.045 && energy(printer,.62,.74)>.04);
assert(energy(printer,.56,.6)<.02,'motor should halt before the tear');
const dry=make('probe',48000), wet=make('reverb',48000), faint=make('faint',48000);
assert.deepEqual(dry.slice(0,17300),wet.slice(0,17300));
assert(energy(wet,.4,.67)>.07 && energy(dry,.4,.67)<.0001);
assert(energy(dry,.16,.197)<.005,'test tones should remain distinct');
assert(rms(faint)<rms(dry)*.25 && brightness(faint)<brightness(dry)*.94);
console.log('Day foley passed · 18 cues · 24 waveforms · 5 rates · '+bytes48+' bytes at 48 kHz · peak cache '+max+' bytes');
