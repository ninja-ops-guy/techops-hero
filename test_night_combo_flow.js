'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const combatSource=fs.readFileSync('night_combat.js','utf8');
const inputSource=fs.readFileSync('night_combat_input.js','utf8');
const hooks=fs.readFileSync('night_hooks.js','utf8');
const stepSource=hooks.slice(hooks.indexOf('function stepNM(dt)'),hooks.indexOf('// ---------- night rendering'));
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function fixture(actor='mike',frameSeconds=null){
  let wall=1000;
  const listeners={},r={console,performance:{now:()=>wall},S:{meta:{},inDialog:false},keys:{},joy:{x:0,y:0},
    sfx(){},nmCheckClear(){},addEventListener(type,fn){listeners[type]=fn;},
    NM_W:1800,NM_FLOOR:430,NM_GRAV:.48,cv:{width:960,height:540},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
    TechOpsCombatLab:{ROSTER:{mike:{},k:{},iona:{},felicia:{}}}};
  r.globalThis=r;r.window=r;
  const e={x:150,y:396,w:24,h:34,hp:1000,maxHp:1000,alive:true,kind:'thug',spd:0,dmg:0,cd:999,windup:0,kb:0,cash:[0,0]};
  const n={district:'industrial',x:100,y:396,w:22,h:34,hp:100,face:1,onGround:true,vx:0,vy:0,enemies:[e],platforms:[],
    kills:0,cash:0,dashT:0,dashCD:0,ifr:0,hitStop:0,jumps:0,jHeld:false,flip:0,clear:false,_combatLab:{mode:'training',actor}};
  r.NM=n;r.S.nightMode=n;
  vm.runInNewContext(combatSource+'\n'+inputSource+(frameSeconds?'\n'+stepSource:''),r);
  const f={r,n,e,listeners,api:r.TechOpsNightCombat,input:r.TechOpsNightInput,
    advance(ms){for(let left=ms;left>0;){const step=Math.min(left,10);wall+=step;r.TechOpsNightCombat.tick(n,step/1000,r.keys);left-=step;}},
    wallAdvance(ms){wall+=ms;},
    frame(){wall+=frameSeconds*1000;r.TechOpsNightInput.runStep(r.stepNM,frameSeconds,r.keys,r.joy);},
    until(pred,label){for(let i=0;i<500&&!pred();i++)f.frame();assert.ok(pred(),label+' at '+frameSeconds+'s/frame');}};
  if(frameSeconds)f.frame();
  return f;
}
function current(f){return f.api.state(f.n);}
function damageEvents(f){return Array.from(current(f).events).filter(e=>Number.isFinite(e.damage));}
function press(f,code='KeyE',repeat=false){f.listeners.keydown({code,repeat,preventDefault(){},stopImmediatePropagation(){}});}
function release(f,code='KeyE'){f.listeners.keyup({code,preventDefault(){},stopImmediatePropagation(){}});}
function startAndQueue(f,keys={},action='punch'){
  assert(f.input.dispatch('punch'));f.advance(180);
  assert.equal(f.input.dispatch(action,keys),false,'the current attack retains recovery');
  assert(current(f).attack.buffer);
}

test('all four fighters deliberately link jab, cross and launcher with unchanged contact timing and base damage',()=>{
  for(const actor of ['mike','k','iona','felicia']){
    const f=fixture(actor);assert(f.input.dispatch('punch'));
    f.advance(60);assert.equal(f.e.hp,1000,'anticipation cannot deal damage');
    f.advance(10);assert.equal(f.e.hp,986);
    f.advance(40);f.input.dispatch('punch');
    f.advance(119);assert.equal(current(f).attack.kind,'jab','buffer does not shorten recovery');
    f.advance(1);assert.equal(current(f).attack.kind,'cross');assert.equal(current(f).attack.beat,false);
    f.advance(69);assert.equal(f.e.hp,986);f.advance(1);assert.equal(f.e.hp,968);
    f.advance(40);f.input.dispatch('punch');f.advance(120);assert.equal(current(f).attack.kind,'launcher');
    f.advance(69);assert.equal(f.e.hp,968);f.advance(1);assert.equal(f.e.hp,944);assert.equal(f.e._nightCombat.air,true);
    assert.deepEqual(damageEvents(f).map(e=>[e.type,e.damage,e.time]),[['jab',14,70],['cross',18,300],['launcher',24,530]]);
    assert.equal(f.api.focus(f.n),24,'linked inputs do not receive on-beat Focus');
    assert.equal(current(f).lastInput,340,'rhythm tracks actual press time, not playback time');
    f.advance(500);assert.equal(current(f).attack,null);assert.equal(damageEvents(f).length,3);
  }
});

test('one queued press ends after its requested second move; repeated presses cannot build an automatic third',()=>{
  const f=fixture();startAndQueue(f);
  for(let i=0;i<8;i++)f.input.dispatch(i%2?'kick':'punch',{w:true});
  assert.equal(current(f).attack.buffer.action,'punch');
  f.advance(600);
  assert.deepEqual(damageEvents(f).map(e=>e.type),['jab','cross']);assert.equal(f.e._nightCombat.air,false);
  assert.equal(current(f).attack,null);
});

test('confirmed-hit presses before 110ms are dropped; the 110ms boundary is inclusive',()=>{
  for(const at of [0,60,80,109]){
    const f=fixture();f.input.dispatch('punch');f.advance(at);f.input.dispatch('punch');
    assert.equal(current(f).attack.buffer,undefined);f.advance(500);
    assert.deepEqual(damageEvents(f).map(e=>e.type),['jab']);
  }
  const f=fixture();f.input.dispatch('punch');f.advance(110);f.input.dispatch('punch');f.advance(120);
  assert.equal(current(f).attack.kind,'cross');assert.equal(current(f).attack.beat,false);
});

test('the expanded link window excludes whiffs, guards, legacy, direction, other actions and changed source state',()=>{
  for(const mode of ['whiff','guard','legacy','up','down','left','right','kick','grab','air','gravity','actor','turned']){
    const f=fixture();if(mode==='whiff')f.e.x=1000;if(mode==='guard')f.e.blocks=true;
    if(mode==='legacy')f.api.attack(f.n,{});else f.input.dispatch('punch');
    f.advance(110);
    if(mode==='air')f.n.onGround=false;
    if(mode==='gravity')current(f).gravity={until:1000};
    if(mode==='actor')f.n._combatLab.actor='iona';
    if(mode==='turned')f.n.face=-1;
    const keys={};if(['up','down','left','right'].includes(mode))keys['arrow'+mode]=true;
    if(mode==='legacy')f.api.attack(f.n,{});else f.input.dispatch(['kick','grab'].includes(mode)?mode:'punch',keys);
    assert.equal(current(f).attack.buffer,undefined,mode+' must retain the original 65ms buffer');
  }
});

test('an early link-only buffer is discarded if posture changes before activation',()=>{
  const f=fixture();f.input.dispatch('punch');f.advance(110);f.input.dispatch('punch');
  assert(current(f).attack.buffer);f.n.onGround=false;f.advance(120);
  assert.equal(current(f).attack,null);assert.deepEqual(damageEvents(f).map(e=>e.type),['jab']);
});

test('actual input listeners ignore held key repeats and require a fresh press for the buffer',()=>{
  const held=fixture();press(held);held.advance(110);
  for(let i=0;i<4;i++)press(held,'KeyE',true);
  assert.equal(current(held).attack.buffer,undefined);held.advance(500);
  assert.deepEqual(damageEvents(held).map(e=>e.type),['jab']);
  const tapped=fixture();press(tapped);release(tapped);tapped.advance(110);press(tapped);
  for(let i=0;i<4;i++)press(tapped,'KeyE',true);
  tapped.advance(600);assert.deepEqual(damageEvents(tapped).map(e=>e.type),['jab','cross']);
});

test('whiffs and guarded jabs cannot earn the connected cross',()=>{
  for(const guarded of [false,true]){
    const f=fixture();if(guarded)f.e.blocks=true;else f.e.x=1000;
    startAndQueue(f);if(!guarded)f.e.x=150;
    f.advance(50);assert.equal(current(f).attack.kind,'jab');assert.equal(current(f).attack.linked,false);
    assert.equal(current(f).attack.beat,false);
  }
});

test('a missed cross breaks the chain before a fresh late press can select launcher',()=>{
  const f=fixture();startAndQueue(f);f.advance(50);assert.equal(current(f).attack.kind,'cross');
  f.e.x=1000;f.advance(180);f.input.dispatch('punch');f.e.x=150;f.advance(50);
  assert.equal(current(f).attack.kind,'jab');assert.equal(current(f).attack.linked,false);f.advance(70);
  assert.equal(f.e.hp,972);assert.equal(f.e._nightCombat.air,false);assert.equal(f.n.combo,1);
});

test('queued directional punches, kicks and grabs retain their distinct actions',()=>{
  for(const [keys,action,kind,face] of [[{w:true},'punch','uppercut',1],[{s:true},'punch','low',1],
    [{a:true},'punch','jab',-1],[{d:true},'punch','jab',1],[{w:true},'kick','rising-kick',1],[{},'kick','kick',1]]){
    const f=fixture();startAndQueue(f,keys,action);f.advance(50);
    assert.equal(current(f).attack.kind,kind);assert.equal(current(f).attack.face,face);assert.equal(current(f).attack.linked,false);
  }
  const f=fixture();startAndQueue(f,{},'grab');f.advance(50);assert.equal(current(f).grab.enemy,f.e);assert.equal(current(f).attack,null);
});

test('buffer captures facing and a copy of directional intent at press time',()=>{
  const f=fixture();startAndQueue(f);f.n.face=-1;f.r.joy.x=-1;f.advance(50);
  assert.equal(current(f).attack.kind,'cross');assert.equal(current(f).attack.face,1);f.advance(70);assert.equal(f.e.hp,968);
  const g=fixture(),keys={w:true,d:true};startAndQueue(g,keys,'kick');keys.w=false;keys.d=false;keys.s=true;keys.a=true;
  g.n.face=-1;g.advance(50);assert.equal(current(g).attack.kind,'rising-kick');assert.equal(current(g).attack.face,1);
});

test('a neutral press after turning starts a new jab in the requested facing',()=>{
  const f=fixture();f.input.dispatch('punch');f.advance(180);f.n.face=-1;f.input.dispatch('punch');f.advance(50);
  assert.equal(current(f).attack.kind,'jab');assert.equal(current(f).attack.face,-1);assert.equal(current(f).attack.linked,false);
});

test('pause freezes the queued action and its rhythm clock until simulation resumes',()=>{
  const f=fixture();startAndQueue(f);const before=current(f).time,queued=current(f).attack.buffer;
  f.r.S.paused=true;f.advance(3000);f.wallAdvance(1000000);
  assert.equal(current(f).time,before);assert.equal(current(f).attack.buffer,queued);assert.equal(f.input.dispatch('kick'),false);
  assert.equal(f.e.hp,986);f.r.S.paused=false;f.advance(50);
  assert.equal(current(f).attack.kind,'cross');assert.equal(current(f).attack.beat,false);assert.equal(current(f).lastInput,180);
});

test('hurt and combat cancellation discard queued attacks and reset the connected chain',()=>{
  for(const method of ['hurt','cancel']){
    const f=fixture();startAndQueue(f);f.api[method](f.n);f.advance(600);
    assert.equal(current(f).attack,null);assert.equal(damageEvents(f).length,1);assert.equal(f.n.combo,0);
    assert(f.input.dispatch('punch'));assert.equal(current(f).attack.kind,'jab');assert.equal(current(f).attack.beat,false);
  }
});

test('actor changes invalidate queued intent even when the old actor returns before recovery ends',()=>{
  const f=fixture();startAndQueue(f);f.n._combatLab.actor='iona';f.advance(10);f.n._combatLab.actor='mike';f.advance(500);
  assert.equal(current(f).attack,null);assert.equal(damageEvents(f).length,1);assert.equal(f.n.combo,0);
  const g=fixture();g.input.dispatch('punch');g.n._combatLab.actor='k';g.advance(180);
  assert.equal(g.e.hp,1000,'old actor cannot deliver a pending contact');
  g.input.dispatch('punch');g.advance(100);assert.equal(current(g).attack,null);
});

test('posture, block, death and stun are rechecked before a queued action starts',()=>{
  for(const mode of ['air','block','dead','stun']){
    const f=fixture();startAndQueue(f);
    if(mode==='air')f.n.onGround=false;
    if(mode==='block')f.n.block=true;
    if(mode==='dead')f.n.hp=0;
    if(mode==='stun')current(f).stunUntil=current(f).time+500;
    f.advance(50);
    if(mode==='air'){assert.equal(current(f).attack.kind,'air');assert.equal(current(f).attack.linked,false);}
    else assert.equal(current(f).attack,null);
  }
});

test('buffered specials retain neutral facing only after their original eligibility checks pass',()=>{
  for(const eligible of [false,true]){
    const f=fixture();
    for(const file of ['night_combat_lab.js','night_progression.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),f.r);
    current(f).focus=100;f.input.dispatch('punch');f.advance(180);f.api.special(f.n,1);
    f.n.face=-1;if(!eligible)f.n.onGround=false;f.advance(50);
    if(eligible){assert.equal(current(f).attack.kind,'mike-breaker');assert.equal(current(f).attack.face,1);assert.equal(f.api.focus(f.n),70);}
    else{assert.equal(current(f).attack,null);assert.equal(f.n.face,-1);assert.equal(f.api.focus(f.n),100);}
  }
});

test('invalid or stalled frame deltas cannot consume the queue or skip its new contact windup',()=>{
  const f=fixture();startAndQueue(f);
  for(const dt of [NaN,Infinity,-1,0])f.api.tick(f.n,dt,{});
  assert.equal(current(f).time,180);assert.equal(current(f).attack.kind,'jab');
  f.api.tick(f.n,1,{});assert.equal(current(f).time,230);assert.equal(current(f).attack.kind,'cross');assert.equal(f.e.hp,986);
  f.api.tick(f.n,1,{});assert.equal(f.e.hp,986);f.advance(20);assert.equal(f.e.hp,968);
});

test('original paced punches retain their separate rhythm damage and Focus bonuses',()=>{
  const f=fixture();f.input.dispatch('punch');f.advance(310);f.input.dispatch('punch');f.advance(70);
  assert.equal(current(f).attack.kind,'cross');assert.equal(current(f).attack.beat,true);assert.equal(current(f).attack.linked,false);
  assert.equal(f.e.hp,965);assert.equal(f.api.focus(f.n),20);assert.equal(current(f).lastInput,310);
});

test('legacy early buffers retain the existing jab and do not inherit the explicit-punch link',()=>{
  const f=fixture();f.api.attack(f.n,{});f.advance(180);f.api.attack(f.n,{});f.advance(120);
  assert.deepEqual(damageEvents(f).map(e=>[e.type,e.damage]),[['jab',14],['jab',14]]);assert.equal(current(f).stage,0);
});

test('real Night physics keeps linked ground hits reachable and permits the existing deliberate jump follow-up',()=>{
  for(const dt of [1/120,1/60,1/30,.1]){
    const f=fixture('mike',dt);assert(f.input.dispatch('punch'));
    for(const expected of ['cross','launcher']){
      f.until(()=>current(f).attack&&current(f).time-current(f).attack.at>=current(f).attack.duration-f.api.RULES.linkBuffer,'confirmed punch window');
      f.input.dispatch('punch');f.until(()=>current(f).attack?.kind===expected,expected+' starts after recovery');
    }
    f.until(()=>f.e._nightCombat?.air,'launcher contact');
    assert.deepEqual(damageEvents(f).map(e=>e.type),['jab','cross','launcher']);
    assert(f.input.dispatch('jump'));f.until(()=>!f.n.onGround,'player-requested jump');
    for(let hit=1;hit<=3;hit++){
      f.until(()=>!current(f).attack,'air recovery');f.input.dispatch(hit===2?'kick':'punch');
      f.until(()=>f.e._nightCombat.airHits>=hit,'air contact '+hit);
    }
    assert.equal(f.e._nightCombat.locked,true);assert.equal(f.e._nightCombat.airHits,3);
  }
});

console.log(JSON.stringify({suite:'night-combo-flow',passed,failed:0}));
