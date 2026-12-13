'use strict';
const assert = require('node:assert/strict');
const model = require('./runtime_day_workplace_model.js');
const create = () => model.create(1);
const context = () => ({day:1,clock:510,budget:80,atRack:true,urgentLocalPriority:Infinity});
const diagnosis = ['receive','labels','call','compare','link'];
const repair = ['trace','inspect','authorize','seat','test'];
const batch = ['sync','reconcile','scan','print'];
const copy = x => JSON.parse(JSON.stringify(x));
const take = (record, step, ctx=context()) => model.apply(record,'west_'+step,{expectedRevision:record.revision},ctx);
function refused(record, step, ctx, reason) {
  const before = copy(record);
  assert.throws(() => take(record, step, ctx), reason);
  assert.deepEqual(record,before);
}

// The call can come back independently of order processing. Receipt 616
// already exists and the other five scans must clear before labels can print.
let routes = 0;
for (const first of [['labels','call'],['call','labels']]) {
  for (const detours of [[],['app'],['power'],['app','power'],['power','app']]) {
    for (const duplicate of [false,true]) {
      const tail = batch.slice();
      if (duplicate) tail.splice(1,0,'resend');
      for (let i=0;i<=tail.length;i++) {
        const plan = ['receive',...first,'compare',...detours,'link',...repair,...tail];
        plan.splice(plan.length-tail.length+i,0,'meeting');
        const ctx = context();
        let record = create();
        for (const [index,step] of plan.entries()) {
          const end = index === plan.length-1;
          const result = take(record,step,ctx);
          assert(result.changed);
          assert.equal(result.cost,0);
          assert.equal(result.xp,end ? 30 : 0);
          assert.equal(result.rep,end ? 1 : 0);
          assert.equal(result.sound,end ? 'restored' : model.WEST[step].sound);
          ctx.clock += result.minutes;
          const saved = copy(record);
          model.validate(saved);
          const state = model.westState(saved.west);
          assert.equal(state.complete,end);
          assert.equal(state.verified,plan.slice(0,index+1).filter(x=>['meeting','scan','print'].includes(x)).length);
          const replay = take(record,step,ctx);
          assert(!replay.changed && !replay.minutes && !replay.xp && !replay.rep);
          assert.deepEqual(record,saved);
          record = saved;
        }
        assert.equal(ctx.clock,510+27+2*(detours.length+Number(duplicate)));
        assert.deepEqual(record.west,plan);
        assert.equal(record.revision,plan.length);
        assert.deepEqual(record.release,create().release);
        assert.deepEqual(record.remote,create().remote);
        routes++;
      }
    }
  }
}
{
  const r = create(), ctx = context();
  assert(!Object.hasOwn(r,'west'));
  model.validate(r);
  for (const step of [...diagnosis,...repair,...batch,'meeting']) {
    const events = r.west || [];
    for (const [candidate,rule] of Object.entries(model.WEST)) {
      if (rule.requires.some(x=>!events.includes(x))) refused(r,candidate,ctx,/current work order/);
    }
    if (model.WEST[step].physical) refused(r,step,{...ctx,atRack:false},/patch rack/);
    if (events.includes('link')) for (const wrong of ['app','power']) refused(r,wrong,ctx,/current work order/);
    if (events.includes('reconcile')) refused(r,'resend',ctx,/current work order/);
    assert.throws(()=>model.apply(r,'west_'+step,{expectedRevision:r.revision-1},ctx),/stale/);
    refused(r,step,{...ctx,clock:960},/shift time/);
    take(r,step,ctx);
  }
  for (const step of ['constructor','__proto__','unplug']) refused(r,step,ctx,/Unknown West/);
  for (const west of [null,{},'receive',[7],['seat'],['receive','receive'],['__proto__'],[...r.west,'resend']]) {
    assert.throws(()=>model.validate({...r,west}),/Invalid West Wing/);
  }
}
{
  const r = create(), ctx = context();
  for (const step of diagnosis) take(r,step,ctx);
  refused(r,'trace',{...ctx,clock:960},/shift time/);
  for (const step of repair) take(r,step,{...ctx,day:2});
  assert.equal(r.day,2);
  assert.equal(model.westState(r.west).verified,0);
  assert.equal(take(r,'meeting',{...ctx,day:2,clock:958}).minutes,2);
}
{
  const r = create(), ctx = context();
  const current='remote_vpn_profile', queued='remote_software_session', local='remote_display_damage';
  const remote = (action, requestId, extra={}) => model.apply(r,'remote_'+action,{requestId,expectedRevision:r.revision,...extra},ctx);
  remote('consent',current);
  for (const step of diagnosis.slice(0,-1)) take(r,step,ctx);
  assert(model.admission(r,queued,ctx).allowed);
  take(r,'link',ctx);
  assert(model.admission(r,current,ctx).allowed);
  assert.throws(()=>remote('consent',queued),/West Wing/);
  assert(model.admission(r,local,{...ctx,clock:630}).allowed); // aged to priority 1
  assert(remote('handoff',local,{owner:'Berlin support',reason:'Local inspection'}).changed);
  for (const step of repair.slice(0,-1)) take(r,step,ctx);
  assert(!model.admission(r,queued,ctx).allowed);
  take(r,'test',ctx);
  assert(remote('consent',queued).changed);
}
console.log('West Wing passed '+routes+' incident paths plus save, proximity, shift and remote priority checks.');
