import test from 'node:test';
import assert from 'node:assert/strict';
import {within,collectFrameIntervals,frameMetrics,acceptedDifficultyLaunch} from './scripts/lib/presentation_deadlines.mjs';

test('host bounds a browser RPC that never settles and rejects exhausted budgets',async()=>{
 await assert.rejects(within('evaluate',20,()=>new Promise(()=>{})),/host deadline/);
 let called=false;await assert.rejects(within('expired',0,()=>{called=true}),/deadline exhausted/);assert.equal(called,false);
 assert.equal(await within('success',100,()=>42),42);
 await assert.rejects(within('original',100,()=>{throw Error('original')}),/original/);
});

test('sampling preserves all 120 intervals and historical percentile indices',async()=>{
 const prev={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,document:globalThis.document};
 let now=performance.now(),cancelled=0;
 try{
  globalThis.document={visibilityState:'visible'};
  globalThis.requestAnimationFrame=cb=>setImmediate(()=>{now+=16;cb(now)});
  globalThis.cancelAnimationFrame=id=>{cancelled++;clearImmediate(id)};
  const sample=await collectFrameIntervals({count:120,budgetMs:1000});
  assert.equal(sample.status,'complete');assert.equal(sample.deltas.length,120);assert.equal(cancelled,1);
  assert.deepEqual(frameMetrics({status:'complete',visibility:'visible',deltas:Array.from({length:120},(_,i)=>i)}),{median:60,p95:114,over50:69});
 }finally{Object.assign(globalThis,prev)}
});

test('suspended RAF returns incomplete sample, cancels callback and cannot pass',async()=>{
 const prev={requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame,document:globalThis.document};
 let cancelled=0;
 try{
  globalThis.document={visibilityState:'visible'};globalThis.requestAnimationFrame=()=>17;globalThis.cancelAnimationFrame=id=>{assert.equal(id,17);cancelled++};
  const sample=await collectFrameIntervals({count:120,budgetMs:15});
  assert.equal(sample.status,'deadline');assert.equal(sample.deltas.length,0);assert.equal(cancelled,1);assert.throws(()=>frameMetrics(sample),/Incomplete/);
 }finally{Object.assign(globalThis,prev)}
});

test('partial, hidden, nonfinite and negative measurements fail closed',()=>{
 const good={status:'complete',visibility:'visible',deltas:Array(120).fill(16)};
 for(const sample of [{...good,deltas:[16]},{...good,visibility:'hidden'},{...good,deltas:[NaN,...good.deltas.slice(1)]},{...good,deltas:[-1,...good.deltas.slice(1)]},{...good,status:'deadline'}])assert.throws(()=>frameMetrics(sample),/Incomplete/);
});

const events=['intent.capture','launch.begin','startRun.request','startRun.state-created','startRun.awaiting-difficulty'];
const snapshot={ready:true,inDialog:true,standardVisible:true,nightMode:false,assets:{failureCount:0},nightTrace:events.map((event,i)=>({event,seq:i+1,desired:'nightcrawler'}))};
const timeout=Object.assign(Error('click timed out'),{name:'TimeoutError'});
test('only a new complete launch trace and visible difficulty can justify diagnostic continuation',()=>{
 assert.equal(acceptedDifficultyLaunch(timeout,snapshot),true);
 for(const state of [{...snapshot,standardVisible:false},{...snapshot,inDialog:false},{...snapshot,ready:false},{...snapshot,assets:{failureCount:1}},{...snapshot,nightTrace:snapshot.nightTrace.slice(0,-1)},{...snapshot,nightTrace:[...snapshot.nightTrace].reverse()},{...snapshot,nightTrace:snapshot.nightTrace.map(e=>({...e,desired:'day'}))}])assert.equal(acceptedDifficultyLaunch(timeout,state),false);
 assert.equal(acceptedDifficultyLaunch(timeout,snapshot,5),false);
 assert.equal(acceptedDifficultyLaunch(Error('page closed'),snapshot),false);
});
