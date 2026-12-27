"use strict";
// Regression for AAA-R1 Lane C #67: late deferred cinematic pad after skip/replacement.
// This loads the checked-out production file, not an in-memory source rewrite.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { test } = require('node:test');
const source = fs.readFileSync(path.resolve(__dirname, '..', 'v723_hooks.js'), 'utf8');
function harness(src) {
 let now=0,seq=0,started=0,ended=0,rendered=0;const timers=new Map(),rafs=new Map(),nodes=[],events=new Map(),callbacks=[];
 const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},cancelScheduledValues(){}};
 // No WebAudio implementation, no playback, no music material. Only lifecycle call counters.
 function dummySource(){return {frequency:{...param},gain:null,connect(){},start(){started++},stop(){ended++}}}
 function DummyAudio(){return {state:'running',sampleRate:1,get currentTime(){return now/1000},destination:{},createBuffer(){return {getChannelData(){return {length:0}}}},createBufferSource:dummySource,createOscillator:dummySource,createBiquadFilter(){return {frequency:{},connect(){}}},createGain(){return {gain:{...param},connect(){}}},resume(){}}}
 const grad={addColorStop(){}},ctx=new Proxy({}, {get(t,p){if(p==='createLinearGradient'||p==='createRadialGradient')return ()=>grad;if(p==='measureText')return ()=>({width:100});if(p==='canvas')return {width:1280,height:720};return p in t?t[p]:(()=>{});},set(t,p,v){t[p]=v;return true;}});
 function elem(tag){return {tag,style:{},children:[],appendChild(n){this.children.push(n)},addEventListener(){},remove(){this.removed=true},getContext(){return ctx}}}
 const doc={createElement:elem,body:{appendChild(n){nodes.push(n)}}};
 const g={document:doc,performance:{now:()=>now},innerWidth:1280,innerHeight:720,devicePixelRatio:1,console:{log(){}},AudioContext:DummyAudio,S:{inDialog:false,inBattle:false,nightMode:false},sevBanner(title,sub){callbacks.push([title,sub])},setTimeout(fn,delay){const id=++seq;timers.set(id,{fn,delay});return id},clearTimeout(id){timers.delete(id)},requestAnimationFrame(fn){const id=++seq;rafs.set(id,fn);return id},cancelAnimationFrame(id){rafs.delete(id)},addEventListener(t,fn){events.set(t,fn)},removeEventListener(t){events.delete(t)}};
 g.window=g;vm.runInNewContext(src,g,{filename:'v723_hooks.js'});assert(g.v723);
 const nextFrame=t=>{now=t;const item=[...rafs][0];assert(item,'no pending frame');rafs.delete(item[0]);item[1]();rendered++};
 const fireTimers=delay=>{const due=[...timers].filter(([i,x])=>x.delay===delay);for(const [i,t] of due){timers.delete(i);t.fn()}return due.length;};
 function enter(title='incident'){g.sevBanner(title,'demo');assert(g.v723.active());assert(g.S.inDialog);}
 function skip(){g.v723.skip();assert(!g.v723.active());assert(!g.S.inDialog);}
 return {g,enter,skip,nextFrame,fireTimers,timers,rafs,callbacks,events,counts:()=>({started,ended,rendered})};
}
function cases(src){
 const result={};
 // Actual ordinary public wrapper + explicit skip, after authored shot at 9.6s schedules 900ms deferred cue.
 let h=harness(src);h.enter();h.nextFrame(0);h.nextFrame(9600);
 const old=[...h.timers].find(([i,v])=>v.delay===900);assert(old,'deferred pad timer not reached');
 const before=h.counts().started;h.skip();h.g.v723.skip();const fired=h.fireTimers(900);const after=h.counts().started;
 assert.deepEqual(h.callbacks,[['incident','demo']]);assert.equal(h.g.v723.stats().skips,1);assert(!h.events.has('keydown'));
 result.skip={startedBeforeSkip:before,startedAfterSkipAndTimer:after,postSkipStarts:after-before,pendingTimerActuallyFired:fired,ownerCallbackCount:h.callbacks.length,pass:after===before};
 // Simulate queued stale timer dispatch even if clearTimeout succeeded; callback owner guard must also protect replacement.
 h=harness(src);h.enter('first');h.nextFrame(0);h.nextFrame(9600);const stale=[...h.timers].find(([i,v])=>v.delay===900)[1].fn;h.skip();h.enter('second');h.nextFrame(9600);const n=h.counts().started;stale();const m=h.counts().started;
 assert(h.g.v723.active());h.skip();assert.equal(h.callbacks.length,2);
 result.replacement={startsBeforeStaleCallback:n,startsAfterStaleCallback:m,staleStarts:m-n,ownerCallbackCount:h.callbacks.length,pass:m===n};
 h=harness(src);h.enter();h.nextFrame(0);h.nextFrame(9600);const b=h.counts().started;const legit=h.fireTimers(900);const a=h.counts().started;assert(h.g.v723.active());h.nextFrame(11500);assert(!h.g.v723.active());assert.equal(h.callbacks.length,1);assert.equal(h.g.v723.stats().completes,1);
 result.normal={scheduledTimerCount:legit,legitimateStarts:a-b,ownerCallbackCount:h.callbacks.length,pass:legit===1&&a-b===2};
 return result;
}

const result = cases(source);
test('public skip cancels the authored 900 ms deferred cue and calls owner once', () => {
  assert.equal(result.skip.postSkipStarts, 0, 'deferred audio started after skip');
  assert.equal(result.skip.pendingTimerActuallyFired, 0, 'skipped overlay retained its deferred timer');
  assert.equal(result.skip.ownerCallbackCount, 1);
});
test('a queued callback from a previous overlay cannot start audio under its replacement', () => {
  assert.equal(result.replacement.staleStarts, 0, 'stale owner callback started audio');
  assert.equal(result.replacement.ownerCallbackCount, 2);
});
test('normal completion retains the legitimate deferred cue and one owner callback', () => {
  assert.equal(result.normal.scheduledTimerCount, 1);
  assert.equal(result.normal.legitimateStarts, 2);
  assert.equal(result.normal.ownerCallbackCount, 1);
});
