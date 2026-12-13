'use strict';
const assert=require('node:assert/strict');
const {start,advance,steer,cars,lengths,valid}=require('./runtime_ride');
function begin(to='longwharf'){
  const drive={to,t:0,dur:1500};
  assert(start(drive));assert(valid(drive));assert(!start(drive));
  return {drive,district:'downtown',cash:0,done:{}};
}
for(const to of Object.keys(lengths)){
  const n=begin(to);
  for(let i=0;i<2300&&n.drive.t<n.drive.dur;i++){
    const prior=n.drive.t;advance(n,.05);assert(n.drive.t>=prior);assert(valid(n.drive));
  }
  assert.equal(n.drive.t,9000);assert.equal(n.lastRide.to,to);
  assert.equal(n.cash,0);assert.deepEqual(n.done,{});assert.equal(n.district,'downtown');
}
assert(!start({to:'sector04'}));assert(!start({to:'constructor'}));
const left=begin(),r=left.drive.ride;
const steady=JSON.stringify(left);
for(const t of [0,NaN,-5,Infinity])advance(left,t);
assert.equal(JSON.stringify(left),steady);
assert(steer(r,-1));assert(steer(r,-1));assert.equal(r.target,-1);
const gas=new Set(['gas']),brake=new Set(['brake']);
for(let i=0;i<90;i++)advance(left,.05,gas);
assert.equal(r.lane,-1);assert(r.passes>=1);assert(r.speed>80);
const reload=JSON.parse(JSON.stringify(left));assert(valid(reload.drive));
for(let i=0;i<60;i++){advance(left,.05,brake);advance(reload,.05,brake);}
assert.deepEqual(reload,left);assert.equal(r.speed,0);
const stopped=r.meters;advance(left,.05,brake);assert.equal(r.meters,stopped);
const inLane=begin(),follow=inLane.drive.ride;
for(let i=0;i<230;i++)advance(inLane,.05,gas);
assert(follow.slow);assert(follow.speed<32);
assert(cars(follow).find(c=>c.i===0).distance>=6);
const blocked=begin().drive.ride;blocked.meters=91;
assert(!steer(blocked,-1));assert.equal(blocked.target,0);
for(const patch of [{speed:NaN},{meters:999},{target:'0'},{lane:-2},{time:-1},{passes:'bad'},{version:2}]){
  const n=begin();Object.assign(n.drive.ride,patch);
  assert(!valid(n.drive));advance(n,.05);
  assert.deepEqual(n.drive,{to:'longwharf',t:0,dur:1500});
}
console.log('PASS eight Night destinations, cruise, following gap, braking, lane changes, overtaking, restore and fallback');
