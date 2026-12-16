'use strict';
// Independent outcome review: actual input bridge + street physics + practice
// reset. These checks do not replace the author's move-level tests or visual QA.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const hooks=read('night_hooks.js');
const first=hooks.indexOf('function stepNM(dt)'),last=hooks.indexOf('// ---------- night rendering',first);
assert(first>=0&&last>first,'real street update extraction anchors');
const source=['night_combat.js','night_combat_input.js','night_progression.js','night_combat_lab.js'].map(read).join('\n')+'\n'+hooks.slice(first,last);
const results=[];
function test(name,run){
  try{run();results.push({name,pass:true});console.log('PASS '+name);}
  catch(error){results.push({name,pass:false,error:error.message});console.error('FAIL '+name+'\n'+error.stack);}
}
function fixture({face=1,dt=1/60,distance=220,actor='felicia',mode='training'}={}){
  let clock=1000;
  const journal=[],listeners={};
  const n={district:'industrial',x:650,y:396,w:22,h:34,hp:100,cash:0,kills:0,enemies:[],platforms:[]};
  const r={S:{nightMode:n,meta:{}},NM:n,keys:{},joy:{x:0,y:0},sfx(){},nmCheckClear(){},
    dlg(title,body,options){r.dialog={title,body,options};r.S.inDialog=true;},closeDlg(){r.S.inDialog=false;},
    addEventListener(type,callback){listeners[type]=callback;},performance:{now:()=>clock},
    NM_W:1800,NM_FLOOR:430,NM_GRAV:.48,cv:{width:960,height:540},clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
  r.window=r;r.globalThis=r;vm.runInNewContext(source,r);
  const api=r.TechOpsNightCombat,input=r.TechOpsNightInput,lab=r.TechOpsCombatLab;
  assert(lab.start(mode,actor));
  const original=lab.onCombatEvent;
  lab.onCombatEvent=(world,event)=>{journal.push({...event});original(world,event);};
  n.face=face;
  const e=n.enemies[0];
  e.x=n.x+n.w/2+face*distance-e.w/2;
  function frame(){clock+=dt*1000;input.runStep(r.stepNM,dt,r.keys,r.joy);lab.afterStep(n);}
  function until(done,label,limit=300){
    for(let i=0;i<limit&&!done();i++)frame();
    assert(done(),label+'; '+JSON.stringify({player:[n.x,n.y],enemy:[e.x,e.y],action:n._nightCombat?.attack?.kind,events:journal.slice(-10).map(e=>e.type)}));
  }
  function frames(count){for(let i=0;i<count;i++)frame();}
  frame();
  return {r,n,e,api,input,lab,journal,frame,frames,until,dt,face,
    aim:face<0?{a:true}:{d:true},contacts:kind=>journal.filter(e=>e.damage>0&&(!kind||e.type===kind)),
    ready:()=>until(()=>!n._nightCombat.attack&&!(n.hitStop>0),'action recovery'),
    key(code){listeners.keydown({code,preventDefault(){},stopImmediatePropagation(){}});}};
}
const cx=body=>body.x+body.w/2;
const seen=(f,type)=>f.journal.some(e=>e.type===type);

test('hook reels the same enemy over real physics steps in both facings and yields a reachable finish',()=>{
  for(const face of [-1,1])for(const dt of [1/120,1/30]){
    const f=fixture({face,dt}),{n,e,input,api,until,frame}=f;
    assert(input.dispatch('kick',f.aim));until(()=>seen(f,'hook-catch'),'hook contact');
    const identity=e._nightCombat.id,positions=[e.x];
    until(()=>{
      positions.push(e.x);
      const cable=api.rig(n).hook;
      if(cable?.phase==='reeling')assert.equal(cable.targetId,identity);
      return seen(f,'hook-release');
    },'visible reel and release');
    const changed=positions.filter((x,i)=>i&&Math.abs(x-positions[i-1])>.01);
    assert(changed.length>=2,'target movement spans multiple frames');
    for(let i=1;i<positions.length;i++)assert((positions[i]-positions[i-1])*face<=.01,'a pull approaches its owner');
    assert((cx(e)-cx(n))*face>=(n.w+e.w)/2,'no body overlap');
    assert(Math.abs(cx(e)-cx(n))<api.RULES.grabReach,'release is within an existing follow-up reach');
    f.ready();assert(input.dispatch('punch'));until(()=>f.contacts().some(e=>e.type==='jab'||e.type==='cross'),'light conversion');
    assert(f.contacts().every(e=>e.targetId===identity));frame();
  }
});

test('hook never pushes an already separated close target farther away',()=>{
  for(const face of [-1,1]){
    const f=fixture({face,distance:28}),{n,e,input,until}=f;
    const before=Math.abs(cx(e)-cx(n));
    assert(before>(n.w+e.w)/2,'fixture begins with a visible gap');
    assert(input.dispatch('kick',f.aim));until(()=>seen(f,'hook-release')||seen(f,'hook-blocked'),'close hook resolves');
    assert(Math.abs(cx(e)-cx(n))<=before+.01,'a pulling attack must not push the target away');
    assert((cx(e)-cx(n))*face>=(n.w+e.w)/2,'close catch retains separate bodies');
  }
});

test('hook respects an existing obstruction and releases if an obstruction enters its reel path',()=>{
  for(const afterCatch of [false,true]){
    const f=fixture(),{n,e,input,until}=f;
    const initial=e.x,hp=e.hp;
    const wall={x:n.x+90,y:380,w:16,h:50};
    if(!afterCatch)n.platforms=[wall];
    assert(input.dispatch('kick',f.aim));
    if(afterCatch){until(()=>seen(f,'hook-catch'),'catch before obstruction');n.platforms=[wall];}
    until(()=>seen(f,afterCatch?'hook-release':'hook-blocked'),'obstructed hook resolves');
    assert(e.x>=wall.x+wall.w-.01,'target does not pass through the wall');
    if(!afterCatch){assert.equal(e.x,initial);assert.equal(e.hp,hp);}
    else assert(f.journal.some(e=>e.type==='hook-release'&&e.reason==='obstructed'));
  }
});

test('a removed hook target cannot transfer control or damage to its replacement',()=>{
  const f=fixture(),{n,e,api,input,until,frames}=f;
  assert(input.dispatch('kick',f.aim));until(()=>seen(f,'hook-catch'),'catch');
  const replacement=api.active(n)&&f.lab.makeEnemy('training');
  replacement.x=e.x;const hp=replacement.hp;n.enemies=[replacement];
  until(()=>!api.rig(n).hook,'lost target release');frames(30);
  assert(!e._nightCombat.hooked);assert.equal(replacement.hp,hp);
  assert(!replacement._nightCombat.held&&!replacement._nightCombat.hooked);
});

test('angled incendiary flight and recoil mirror on hits and misses without repeated flame damage',()=>{
  for(const face of [-1,1])for(const hit of [false,true]){
    const f=fixture({face,distance:hit?75:440}),{n,e,api,input,until,frame,frames}=f;
    const start=n.x,hp=e.hp;
    assert(input.dispatch('kick',{s:true}));until(()=>api.rig(n).projectiles.length>0,'incendiary projectile exists');
    const a=api.rig(n).projectiles[0];frame();const b=api.rig(n).projectiles[0];
    assert(b,'a visible firing lane exists before impact');
    assert((b.x-a.x)*face>0&&b.y>a.y,'flight goes forward and down in either facing');
    until(()=>!n._nightCombat.attack&&!api.rig(n).recoil&&!api.rig(n).projectiles.length,'shot and recoil recover');
    assert((n.x-start)*face<-1,'misses and hits both move Felicia backward');
    assert.equal(f.contacts('felicia-cinder').length,hit?1:0);
    assert.equal(e.hp<hp,hit);
    const after=e.hp;frames(40);assert.equal(e.hp,after,'burn presentation does not restart damage or stun');
  }
});

test('recoil stops at the world boundary and cannot cross a standing obstacle',()=>{
  for(const face of [-1,1])for(const wall of [false,true]){
    const f=fixture({face,distance:440}),{n,input,until}=f;
    if(wall)n.platforms=[{x:face>0?n.x-20:n.x+n.w+4,y:380,w:16,h:50}];
    else n.x=face>0?0:1800-n.w;
    const before=n.x;
    assert(input.dispatch('kick',{s:true}));until(()=>!n._nightCombat.attack,'bounded recoil');
    assert(n.x>=0&&n.x+n.w<=1800);
    if(wall){const b=n.platforms[0];assert(face>0?n.x>=b.x+b.w:n.x+n.w<=b.x);}
    else assert.equal(n.x,before,'the boundary absorbs the backward travel');
    assert(seen(f,'rig-fire'),'collision does not cancel firing');
  }
});

test('dash attack travels and contacts once, while explicit dash grab produces capture',()=>{
  for(const face of [-1,1])for(const action of ['punch','kick']){
    const f=fixture({face,distance:90}),{n,input,until}=f;
    const start=n.x;
    assert(input.dispatch('dash'));assert(input.dispatch(action));
    until(()=>!n._nightCombat.attack,'cartwheel recovers');
    assert((n.x-start)*face>1,'cartwheel advances through the real update');
    assert.equal(f.contacts('felicia-cartwheel').length,1);
    assert(!n._nightCombat.grab&&!seen(f,'grab'),'attack never implicitly captures');
  }
  for(const face of [-1,1]){
    const f=fixture({face,distance:35}),{n,e,input}=f;
    assert(input.dispatch('dash'));assert(input.dispatch('grab'));
    assert.equal(n._nightCombat.grab.enemy,e);assert(e._nightCombat.held);
    assert(!f.contacts('felicia-cartwheel').length);
  }
});

test('a second pull is blocked during the same control sequence and returns after real recovery',()=>{
  const f=fixture(),{n,e,input,until,api}=f;
  assert(input.dispatch('kick',f.aim));until(()=>seen(f,'hook-release'),'first release');f.ready();
  assert(input.dispatch('kick',f.aim));until(()=>seen(f,'hook-blocked'),'repeat pull rejected');
  assert.equal(f.contacts('felicia-hook').length,1);
  assert(e._nightCombat.rigPullUsed,'the rejection itself does not refresh the allowance');
  f.ready();until(()=>!e._nightCombat.rigPullUsed,'target actually recovers');
  assert(input.dispatch('kick',f.aim));until(()=>f.contacts('felicia-hook').length===2,'new exchange admits pull');
  assert(e._nightCombat.airHits<=api.RULES.maxAirHits);assert(n.hp>0);
});

test('throw protection survives floor contact and permits capture only after recovery',()=>{
  const f=fixture({distance:35}),{n,e,input,until}=f;
  assert(input.dispatch('grab'));until(()=>n._nightCombat.time-n._nightCombat.grab.at>=120,'grab armed');
  assert(input.dispatch('grab',{s:true}));until(()=>!e._nightCombat.air,'throw floor contact');
  assert(e._nightCombat.rigThrowUsed,'landing does not clear throw protection');
  f.ready();assert(!input.dispatch('grab'),'cannot regrab the recovering target');
  assert(!n._nightCombat.grab);
  until(()=>!e._nightCombat.rigThrowUsed,'throw recovery');
  assert(input.dispatch('grab'));assert.equal(n._nightCombat.grab.enemy,e);
});

test('hook contacts cannot reset or extend the shared third airborne hit',()=>{
  for(const airHits of [2,3]){
    const f=fixture({distance:150}),{n,e,api,input,until}=f;
    // The thrown target descends into the horizontal hook lane during flight;
    // a target falling below an old projectile's lane is correctly a miss.
    Object.assign(n,{y:230,onGround:false,jumps:1,vy:0});e.y=190;
    Object.assign(e._nightCombat,{air:true,airHits,locked:airHits>=3,vy:0,vx:0});
    assert(input.dispatch('kick',f.aim));
    until(()=>seen(f,airHits===2?'hook-release':'hook-blocked'),'capped hook resolves');
    assert.equal(f.contacts('felicia-hook').length,airHits===2?1:0);
    assert.equal(e._nightCombat.airHits,api.RULES.maxAirHits);assert(e._nightCombat.locked);
    assert.notEqual(api.rig(n).hook?.phase,'reeling','the cap does not buy an extra reel');
    assert(Math.abs(cx(e)-cx(n))>80,'a capped hook does not pull the victim to hand range');
    if(airHits===2){
      until(()=>!e._nightCombat.air,'capped target lands');
      assert(e._nightCombat.rigPullUsed,'landing preserves the used pull allowance');
      assert(e._nightCombat.recoverUntil>n._nightCombat.time);
    }
  }
});

test('pause freezes live cable/projectile state; reset and interruption remove ownership',()=>{
  for(const phase of ['outbound','reeling','projectile']){
    const f=fixture({distance:phase==='projectile'?440:220}),{r,n,e,api,input,until,frames,lab}=f;
    assert(input.dispatch('kick',phase==='projectile'?{s:true}:f.aim));
    until(()=>phase==='projectile'?api.rig(n).projectiles.length:api.rig(n).hook?.phase===phase,'live '+phase);
    const snapshot=()=>JSON.stringify({time:n._nightCombat.time,x:n.x,y:n.y,enemyX:e.x,enemyY:e.y,hp:e.hp,rig:api.rig(n)});
    const before=snapshot();r.S.inDialog=true;frames(24);assert.equal(snapshot(),before);assert(!input.dispatch('kick'));
    r.S.inDialog=false;const clock=n._nightCombat.time;until(()=>n._nightCombat.time>clock,'resume combat clock');
    assert(lab.resetTraining());assert.equal(api.rig(n).hook,null);assert.equal(api.rig(n).projectiles.length,0);
    assert(!e._nightCombat?.hooked&&!e._nightCombat?.held,'reset releases the detached old target too');
    const fresh=n.enemies[0],hp=fresh.hp;frames(40);assert.equal(fresh.hp,hp);assert(!n._nightCombat.grab);
  }
  for(const reason of ['hurt','actor']){
    const f=fixture(),{n,e,api,input,until,frame}=f;
    input.dispatch('kick',f.aim);until(()=>api.rig(n).hook?.phase==='reeling','attached cable');
    if(reason==='hurt')api.hurt(n);else{n._combatLab.actor='mike';n.hitStop=0;frame();}
    assert(!e._nightCombat.hooked,'interruption releases enemy control');
    assert(!n._nightCombat.rigHook);assert.equal(n._nightCombat.rigProjectiles.length,0);
  }
});

test('leaving practice and opening arena results release a live tether before state replacement or pause',()=>{
  for(const exit of ['leave','finish']){
    const f=fixture({mode:exit==='finish'?'arena':'training'}),{r,n,e,input,api,lab,until,frames}=f;
    e._labDummy=true;e.blocks=false;
    assert(input.dispatch('kick',f.aim));until(()=>api.rig(n).hook?.phase==='reeling','live tether before '+exit);
    assert(e._nightCombat.hooked);
    if(exit==='leave')assert(lab.leave());else{n.hp=0;lab.finish(false);assert(r.S.inDialog);}
    assert(!e._nightCombat.hooked&&!e._nightCombat.held);
    assert(!n._nightCombat?.rigHook);
    const position=e.x,hp=e.hp;frames(20);assert.equal(e.x,position);assert.equal(e.hp,hp);
    if(exit==='leave')assert(!n._combatLab&&n.enemies.length===0,'original street snapshot is restored');
    else assert(n._combatLab.done,'arena result retains only completed match state');
  }
});

const failed=results.filter(r=>!r.pass);
console.log(JSON.stringify({suite:'felicia-rig-independent-review',passed:results.length-failed.length,failed:failed.length,failures:failed}));
if(failed.length)process.exitCode=1;
