'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const core = require('./advanced-simulation.js');
const { BUTTONS:B } = require('./advanced-input.js');
const { MOVES, SIGNATURES } = require('./advanced-moves.js');
const transport = require('./advanced-transport.cjs');
function fight(actor='mike') {
  const m = core.createMatch({matchId:'lab',characters:[actor,'k'],schemaVersion:3,rulesetId:core.RULESET_ID});
  for(let i=0;i<180;i++) tick(m);
  m.state.players[0].x=400;m.state.players[1].x=440;
  return m;
}
function tick(m,a=0,b=0) {
  return core.stepMatch(m,[a,b].map(buttons=>({tick:m.state.tick+1,round:m.state.round,buttons})));
}
function run(m,count,a=0,b=0) {
  return Array.from({length:count},()=>tick(m,a,b)).flat();
}
for(const [actor,slots] of Object.entries(SIGNATURES)) slots.forEach((id,i)=>{
  test(actor+' slot '+(i+1)+' validates posture, charges once and cannot refund itself',()=>{
    const m=fight(actor), key=i?B.special2:B.special1, move=MOVES[id];
    m.state.players[0].focus=move.cost-1;
    tick(m,key);assert.equal(m.state.players[0].attack,null);
    tick(m);const p=m.state.players[0];p.focus=move.cost;
    if(move.ground){p.y=330;p.jumps=1;}
    if(move.air||move.ground){
      tick(m,key);assert.equal(m.state.players[0].attack,null);
      assert.equal(m.state.players[0].focus,move.cost);
      tick(m);Object.assign(m.state.players[0],{y:move.air?330:360,vy:0,jumps:move.air?1:0});
    }
    const events=run(m,move.durationTicks+2,key);
    assert.deepEqual(events.filter(e=>e.type==='attack').map(e=>e.moveId),[id]);
    assert.equal(events.filter(e=>e.type==='contact').length,1);
    assert.equal(m.state.players[0].focus,0);
    assert.equal(m.state.players[1].hp,100-move.damage);
  });
});
test('slide startup commits six frames then permits a jump or strike, sharing dash cooldown',()=>{
  for(const button of [B.jump,B.light]){
    const m=fight();tick(m,B.dash|B.down);tick(m,button);run(m,4);
    assert.equal(m.state.players[0].x,451);assert.equal(m.state.players[0].attack,null);
    tick(m,button);const p=m.state.players[0];
    assert.equal(p.slideUntil,0);assert.ok(p.dashReady>m.state.tick);
    if(button===B.jump)assert.ok(p.y<360);else assert.equal(p.attack.moveId,'jab');
  }
});
test('one gravity cancel per airtime, normal attack becomes grounded and incoming damage ends suspension',()=>{
  const m=fight();tick(m,B.jump);run(m,3);tick(m,B.down|B.dash);
  const y=m.state.players[0].y;
  tick(m,B.light);assert.equal(m.state.players[0].attack.moveId,'jab');
  assert.equal(m.state.players[0].y,y);
  run(m,15);tick(m,B.jump);run(m,20);assert.ok(m.state.players[0].y<360);
  assert.ok(!tick(m,B.down|B.dash).some(e=>e.type==='gravity-cancel'));
  const hit=fight();tick(hit,B.jump,B.light);tick(hit,B.down|B.dash);run(hit,3);
  assert.equal(hit.state.players[0].floatUntil,0);assert.equal(hit.state.players[0].hp,86);
});
test('air whiff cannot cancel into suspension, confirmed contact can',()=>{
  for(const miss of [false,true]){
    const m=fight();if(miss)m.state.players[1].x=820;
    tick(m,B.jump);run(m,5,B.light);
    assert.equal(tick(m,B.down|B.dash).some(e=>e.type==='gravity-cancel'),!miss);
  }
});
test('close throws beat guard and resolve direction without changing grab facing',()=>{
  for(const [key,name] of [[0,'throw'],[B.left,'back-throw'],[B.up,'up-throw'],[B.down,'down-throw']]){
    const m=fight();const e=run(m,6,B.grab|key,B.block).find(e=>e.type==='contact');
    assert.equal(e.moveId,name);assert.equal(e.blocked,false);
    assert.equal(Math.sign(m.state.players[1].vx),key===B.left?-1:1);
  }
  const m=fight();m.state.players[1].x=520;run(m,10,B.grab);assert.equal(m.state.players[1].hp,100);
});
test('an aerial throw ends the juggle and cannot hit a grounded target',()=>{
  for(const both of [false,true]){
    const m=fight();tick(m,B.jump,both?B.jump:0);run(m,6,B.grab);
    assert.equal(m.state.players[1].airLocked,both);
    assert.equal(m.state.players[1].hp,both?83:100);
  }
});
test('stale input must release all three new commands before rearming',()=>{
  for(const buttons of [B.grab,B.special1,B.special2]){
    const ch=transport.create();
    const send=(seq,time,transitions)=>transport.accept(ch,{seq,round:1,protocol:2,rulesetId:core.RULESET_ID,buttons,transitions},1,time);
    assert.equal(send(0,0,[buttons]),null);transport.consume(ch,1,1,0,250);
    assert.equal(send(1,300,[buttons]),null);assert.equal(transport.consume(ch,2,1,300,250).buttons,0);
    assert.equal(send(2,320,[0,buttons]),null);transport.consume(ch,3,1,320,250);
    assert.equal(transport.consume(ch,4,1,340,250).buttons,buttons);
  }
});
test('old checkpoints and wrong-character signatures fail closed',()=>{
  const m=fight();m.state.players[0].focus=100;tick(m,B.special1);
  for(const mutate of [v=>v.schemaVersion=2,v=>v.rulesetId='arena-directional-v2',v=>v.state.players[0].attack.moveId='k-rise',v=>v.state.players[0].floatUntil=v.state.tick+2]){
    const copy=core.snapshot(m);mutate(copy);assert.throws(()=>core.restore(copy),/Invalid/);
  }
});
