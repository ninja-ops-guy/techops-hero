import test from 'node:test';
import assert from 'node:assert/strict';
import {createNightLifecycleObserver} from './scripts/night_lifecycle_observer.mjs';

function setup(){
 const record={status:'running',browserEvents:[]};let tick=0;
 return {record,observer:createNightLifecycleObserver(record,{now:()=>`observation-${++tick}`})};
}

test('HOME STREET crash retains the failed wait, actual phase and first crash through cleanup',()=>{
 const {record,observer}=setup();
 observer.phase('initial Night startup');observer.phase('HOME STREET drive completion');
 observer.event('page-crash');
 const timeout=new Error('page.waitForFunction: Timeout 15000ms exceeded');timeout.name='TimeoutError';
 observer.failure(timeout);
 const crash={...record.pageCrash};
 observer.phase('failure diagnostics');observer.phase('test cleanup');
 observer.event('page-close');observer.event('browser-disconnected');
 assert.equal(record.status,'failed');
 assert.equal(record.failureKind,'renderer-crash-observed');
 assert.equal(record.failurePhase,'HOME STREET drive completion');
 assert.match(record.failure,/Timeout 15000ms exceeded/);
 assert.deepEqual(record.pageCrash,crash);
 assert.equal(record.pageCrash.phase,'HOME STREET drive completion');
 assert.equal(record.browserEvents.at(-1).phase,'test cleanup');
 assert.equal(record.phaseHistory[1].phase,'HOME STREET drive completion');
});

test('event bounds cannot discard the first renderer crash or relabel it during cleanup',()=>{
 const {record,observer}=setup();observer.phase('HOME STREET drive completion');
 for(let i=0;i<25;i++)observer.event('page-close');
 observer.event('page-crash');observer.failure(new Error('Target crashed'));
 const first={...record.pageCrash};observer.phase('test cleanup');observer.event('page-crash');
 assert.equal(record.browserEvents.length,20);assert.deepEqual(record.pageCrash,first);
 assert.equal(record.failureKind,'renderer-crash-observed');
 assert.equal(record.failurePhase,'HOME STREET drive completion');
});

test('timeout or assertion without a page crash does not invent a native failure',()=>{
 for(const [error,kind]of [[Object.assign(new Error('Timeout 15000ms exceeded'),{name:'TimeoutError'}),'automation-timeout'],[new assert.AssertionError({message:'wrong district'}),'test-assertion']]){
  const {record,observer}=setup();observer.phase('HOME STREET drive completion');
  observer.failure(error);observer.phase('test cleanup');observer.event('browser-disconnected');
  assert.equal(record.failureKind,kind);assert.equal(record.pageCrash,undefined);
  assert.equal(record.failurePhase,'HOME STREET drive completion');
  assert.equal(record.failure,String(error.stack));
 }
});

test('ordinary successful cleanup does not change a pass into a failure',()=>{
 const {record,observer}=setup();observer.phase('Sector 04 evidence-preserving resume');
 record.status='passed';observer.phase('test cleanup');observer.event('page-close');observer.event('browser-disconnected');
 assert.equal(record.status,'passed');assert.equal(record.failureKind,undefined);
 assert.equal(record.failurePhase,undefined);assert.equal(record.pageCrash,undefined);
});

test('a renderer crash observed during failure diagnostics preserves the original failure phase',()=>{
 const {record,observer}=setup();observer.phase('HOME STREET drive completion');
 observer.failure(Object.assign(new Error('Timeout 15000ms exceeded'),{name:'TimeoutError'}));
 observer.phase('failure diagnostics');observer.event('page-crash');observer.phase('test cleanup');
 assert.equal(record.failurePhase,'HOME STREET drive completion');
 assert.equal(record.pageCrash.phase,'failure diagnostics');
 assert.equal(record.failureKind,'renderer-crash-observed');
 assert.match(record.failure,/Timeout 15000ms exceeded/);
});
