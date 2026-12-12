'use strict';
const assert = require('node:assert/strict');
const model = require('./runtime_day_workplace_model.js');
const clone = value => JSON.parse(JSON.stringify(value));
const faults = [
  ['duplicate','probe','reverb'],
  ['input','probe','faint'],
  ['output','faint','probe']
];

function shift(day=1) {
  const s = { record:model.create(day), ctx:{day,clock:510,budget:80,atCart:true,atRack:false}, xp:0, rep:0 };
  s.view = () => model.probeState(s.record,s.ctx.day);
  s.act = (action,payload={}) => {
    const result = model.apply(s.record,action,{expectedRevision:s.record.revision,...payload},s.ctx);
    s.ctx.clock += result.minutes;
    s.ctx.budget -= result.cost;
    s.xp += result.xp;
    s.rep += result.rep;
    // Exercise a persisted checkpoint after every decision.
    s.record = model.validate(clone(s.record));
    return result;
  };
  s.reject = (action,payload={},reason) => {
    const before = clone(s);
    assert.throws(()=>s.act(action,payload),reason);
    assert.deepEqual(clone(s),before,action+' rejected without changing the shift');
  };
  s.once = (action,payload,minutes,sound,xp=0) => {
    const rev=s.record.revision;
    const r=s.act(action,payload);
    assert.deepEqual([r.changed,r.minutes,r.sound,r.xp,r.cost,r.rep],[true,minutes,sound,xp,0,0]);
    assert.equal(s.record.revision,rev+1);
    assert.equal(s.record.ledger.at(-1).action,action);
    assert.equal(s.record.ledger.at(-1).message,r.message);
    const saved=clone(s);
    const again=s.act(action,payload);
    assert.deepEqual([again.changed,again.minutes,again.xp,again.rep,again.cost],[false,0,0,0,0]);
    assert.deepEqual(clone(s),saved,action+' billed twice');
    return r;
  };
  s.west = (...events) => events.forEach(id=>s.act('west_'+id));
  return s;
}
assert(Object.isFrozen(model.PROBE.choices) && model.PROBE.faults.every(Object.isFrozen));
assert.deepEqual(model.PROBE.faults.map(f=>[f.id,f.localCue,f.farCue]),faults);

let routes=0;
for (const [i,[id,local,remote]] of faults.entries()) {
  const [a,b]=Object.keys(model.PROBE.choices).filter(x=>x!==id);
  for (const order of [['local','return'],['return','local']]) {
    for (const wrong of [[],[a],[b],[a,b],[b,a]]) {
      const s=shift(i+1), initial=clone(s.record);
      assert.equal(s.view().fault.id,id);
      assert.equal(Object.hasOwn(s.record,'soundcheck'),false);
      s.view().events.push('confirm');
      assert.deepEqual(s.record,initial,'opening the cart wrote evidence');
      for (const side of order) {
        s.reject('probe_fix',{choice:id});
        const r=s.once('probe_'+side,{},2,side==='local'?local:remote);
        assert.equal(r.message,side==='local'?s.view().fault.local:s.view().fault.remote);
      }
      assert(s.view().tested && !s.view().fixed);
      for (const choice of wrong) {
        const r=s.once('probe_fix',{choice},2,'error');
        assert.match(r.message,/No change made/);
        assert(!s.view().fixed);
        s.reject('probe_retest');
      }
      assert.equal(s.once('probe_fix',{choice:id},3,'switch').message,s.view().fault.fix);
      assert(s.view().fixed && !s.view().retested);
      if (!wrong.length) s.reject('probe_fix',{choice:a});
      s.reject('probe_confirm');
      s.once('probe_retest',{},2,'probe');
      assert(s.view().retested && !s.view().done);
      assert.equal(s.xp,0);
      s.once('probe_confirm',{},2,'ready',15);
      assert(s.view().done && !s.view().bridge);
      assert.deepEqual(s.view().events,[...order,...wrong,id,'retest','confirm']);
      const events=clone(s.record.soundcheck.events);
      s.view().events.length=0;
      assert.deepEqual(s.view().events,events);
      assert.deepEqual([s.ctx.clock,s.ctx.budget,s.xp,s.rep],[521+2*wrong.length,80,15,0]);
      for(const key of ['rooms','roomAssets','assets','release','remote','stats','fieldAwards']) {
        assert.deepEqual(s.record[key],initial[key],'cart changed '+key);
      }
      routes++;
    }
  }
}

// The installation stays independent of the cart, even when callers use it.
function verifyCart(s) {
  s.act('probe_local');
  s.act('probe_return');
  s.act('probe_fix',{choice:s.view().fault.id});
  s.act('probe_retest');
  s.act('probe_confirm');
}
{
  const s=shift();
  s.west('receive','call');
  s.reject('probe_bridge');
  verifyCart(s);
  s.ctx.atCart=false;
  const outage=clone(s.record.west);
  s.once('probe_bridge',{},1,'phone');
  assert(s.view().bridge);
  assert.deepEqual(s.record.west,outage);
  assert.equal(model.westState(s.record.west).verified,0);
  assert.equal(s.xp,15);
  s.reject('west_meeting');
  s.ctx.atRack=true;
  s.west('labels','compare','link','trace','inspect','authorize','seat','test','meeting');
  assert.equal(model.westState(s.record.west).verified,1);
  assert(!model.westState(s.record.west).complete);
  assert(s.view().done && s.view().bridge);
  s.west('sync','reconcile','scan','print');
  assert.equal(s.xp,45);
}
{
  const s=shift();
  verifyCart(s);
  s.reject('probe_bridge');
  s.west('receive');
  s.reject('probe_bridge');
  s.ctx.atRack=true;
  s.west('labels','call','compare','link','trace','inspect','authorize','seat','test');
  s.reject('probe_bridge');
}

// A shift boundary clears both partial and completed work without rewriting
// the last checkpoint just because someone looked at the cart.
{
  const s=shift();
  s.act('probe_local');
  for (let day=2;day<=7;day++) {
    s.ctx.day=day;
    s.ctx.clock=510;
    const last=clone(s.record);
    assert.equal(s.view().fault.id,faults[(day-1)%3][0]);
    assert.deepEqual(s.view().events,[]);
    assert(!s.view().tested && !s.view().done && !s.view().bridge);
    assert.deepEqual(s.record,last);
    s.reject('probe_confirm');
    verifyCart(s);
    assert.equal(s.record.soundcheck.day,day);
    assert.equal(s.xp,(day-1)*15);
  }
}

// Physical presence, revision, clock and command validation are independent.
{
  const s=shift();
  for (const [action,payload] of [['probe_local',{}],['probe_return',{}],['probe_fix',{choice:'duplicate'}],['probe_retest',{}],['probe_confirm',{}]]) {
    for (const away of [false,'true',1,undefined]) {
      s.ctx.atCart=away;
      s.reject(action,{...payload,atCart:true},/cart/);
    }
    s.ctx.atCart=true;
    s.reject(action,{...payload,expectedRevision:s.record.revision+1},/stale/);
    s.ctx.clock=959;
    s.reject(action,payload,/enough shift time/);
    s.ctx.clock=540;
    if (action==='probe_fix') {
      for (const choice of [null,undefined,0,'local','bridge','constructor','outputX','__proto__','retest','confirm',['duplicate']]) {
        s.reject('probe_fix',{choice});
      }
      for (const id of Object.keys(model.PROBE.choices)) s.reject('probe_'+id);
    }
    s.reject('probe_fix',{choice:action.slice(6)});
    s.act(action,payload);
  }
  s.reject('probe_close');
  s.reject('probe___proto__');
  s.reject('probe_constructor');
  s.reject('probe_toString');
}

{
  const history=['local','return','duplicate','retest','confirm'];
  const badEvents=[[],['unknown'],['local','local'],['duplicate'],['local','return','input','retest'],
    ['local','return','duplicate','output'],['confirm'],['local','return','duplicate','confirm'],
    [...history,'confirm'],[...history,'bridge'],[...history,'local','return','confirm','bridge'],[false],['__proto__']];
  for (const soundcheck of [null,{},[],{day:1,events:'local'},...badEvents.map(events=>({day:1,events})),
    ...[0,-1,2,1.1,'1'].map(day=>({day,events:['local']}))]) {
    const s=shift();
    s.record.soundcheck=soundcheck;
    assert.throws(()=>model.validate(s.record));
    s.reject('probe_return');
  }
}
console.log('Day sound check passed · '+routes+' call paths, rotating faults, Cedar fallback, guards and saved histories');
