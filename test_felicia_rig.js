'use strict';
// Exercise the actual input bridge and Night physics, not a second combat model.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const hooks=fs.readFileSync('night_hooks.js','utf8');
const step=hooks.slice(hooks.indexOf('function stepNM(dt)'),hooks.indexOf('// ---------- night rendering'));
const source=['night_combat.js','night_combat_input.js','night_progression.js','night_combat_lab.js'].map(file=>fs.readFileSync(file,'utf8')).join('\n')+'\n'+step;
let passed=0,routes=0;
function test(name,run){run();passed++;console.log('PASS '+name);}
function fixture(dt=1/60,face=1,actor='felicia'){
  const n={district:'industrial',x:650,y:396,w:22,h:34,hp:100,cash:0,kills:0,enemies:[],platforms:[]};
  const r={S:{nightMode:n,meta:{}},NM:n,keys:{},joy:{x:0,y:0},sfx(){},nmCheckClear(){},
    dlg(title,body,options){r.dialog={title,body,options};r.S.inDialog=true;},closeDlg(){r.S.inDialog=false;},
    performance:{now:()=>1000},NM_W:1800,NM_FLOOR:430,NM_GRAV:.48,cv:{width:960,height:540},clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
  r.globalThis=r;r.window=r;vm.runInNewContext(source,r);
  const api=r.TechOpsNightCombat,input=r.TechOpsNightInput,lab=r.TechOpsCombatLab;
  assert(lab.start('training',actor));
  const e=n.enemies[0];n.face=face;e.hp=e.maxHp=1000;
  e.x=n.x+n.w/2+face*220-e.w/2;
  const frame=()=>{input.runStep(r.stepNM,dt,r.keys,r.joy);lab.afterStep(n);};
  const until=(done,label)=>{for(let i=0;i<450&&!done();i++)frame();assert(done(),label+' '+JSON.stringify(n._nightCombat?.events));};
  const aim=()=>face<0?{a:true}:{d:true};
  const events=type=>(n._nightCombat?.events||[]).filter(e=>e.type===type);
  frame();return {n,e,r,api,input,lab,frame,until,aim,events,dt,face};
}
function recover(f){f.until(()=>!f.n._nightCombat.attack,'attack recovery');}
function pull(f){
  const initial=f.e.x;assert(f.input.dispatch('kick',f.aim()));
  f.until(()=>f.events('hook-catch').length,'hook catch');
  f.until(()=>f.events('hook-release').length,'hook release');
  assert(Math.abs(f.e.x-f.n.x)<Math.abs(initial-f.n.x),'pull closes distance');
  recover(f);
}
test('Felicia heavy mappings are actor-scoped and keep the existing specials',()=>{
  for(const [aim,kind] of [[{},'felicia-heavy'],[{d:true},'felicia-hook'],[{w:true},'felicia-rise'],[{s:true},'felicia-cinder']]){
    const f=fixture();assert(f.input.dispatch('kick',aim));assert.equal(f.n._nightCombat.attack.kind,kind);
  }
  for(const actor of ['mike','k','iona']){
    const f=fixture(1/60,1,actor);assert(f.input.dispatch('kick',{}));assert.equal(f.n._nightCombat.attack.kind,'kick');
  }
  const f=fixture();
  for(const kind of ['felicia-notes','felicia-missile','felicia-sweep','felicia-precision'])assert(f.api.MOVES[kind].focus>0);
});
test('mirrored real-input pull, light and cinder routes connect at several frame rates',()=>{
  for(const dt of [1/120,1/60,1/30,.05,.2])for(const face of [-1,1]){
    const f=fixture(dt,face),{n,e,input,until,events,api}=f,initial=e.x;
    pull(f);
    assert(Math.abs(e.x-initial)>120);assert.equal(e._nightCombat.hooked,false);
    assert(Math.abs((e.x+e.w/2-n.x-n.w/2)*face-42)<1);
    const targetId=e._nightCombat.id;
    assert(events('hook-catch').some(e=>e.targetId===targetId));
    assert(events('hook-release').some(e=>e.targetId===targetId&&e.reason==='release'));
    assert(input.dispatch('punch',{}));until(()=>events('jab').length,'light connects');recover(f);
    const before=n.x,hp=e.hp;assert(input.dispatch('kick',{s:true}));
    until(()=>events('felicia-cinder').length,'incendiary hit');recover(f);
    assert(e.hp<hp);assert((n.x-before)*face<-20,'shot physically pushes Felicia backward');
    assert.equal(events('rig-recoil').length,1);assert.equal(events('cinder-impact').length,1);
    assert.equal(events('felicia-cinder').filter(e=>e.targetId===targetId).length,1);
    assert(!api.rig(n).recoil);assert.equal(n.cash,0);assert.equal(n.kills,0);routes++;
  }
});
test('near-target hooks never push a target away and do not overlap the bodies',()=>{
  for(const face of [-1,1]){
    const f=fixture(1/60,face),{n,e,input,until,events}=f;
    e.x=n.x+n.w/2+face*31-e.w/2;const before=Math.abs(e.x+e.w/2-n.x-n.w/2);
    assert(input.dispatch('kick',f.aim()));until(()=>events('hook-release').length,'near hook release');
    const after=Math.abs(e.x+e.w/2-n.x-n.w/2);
    assert(after<=before+.01);assert(after>=(n.w+e.w)/2);
  }
});
test('neutral rig shots travel into targets and up throws connect to the rising rig attack',()=>{
  for(const face of [-1,1]){
    const f=fixture(1/120,face),{n,e,input,until,events}=f;
    e.x=n.x+n.w/2+face*160-e.w/2;
    assert(input.dispatch('kick',{}));until(()=>events('rig-fire').length,'neutral shot fires');
    assert.equal(e.hp,1000,'a remote target is not damaged at muzzle release');
    until(()=>events('felicia-heavy').length,'traveling shot hits');assert(e.hp<1000);
    const g=fixture(1/120,face);g.e.x=g.n.x+g.n.w/2+face*36-g.e.w/2;
    assert(g.input.dispatch('grab'));g.until(()=>g.n._nightCombat.time-g.n._nightCombat.grab.at>=130,'throw ready');
    assert(g.input.dispatch('grab',{w:true}));recover(g);
    assert(g.e._nightCombat.air);assert(g.input.dispatch('kick',{w:true}));
    g.until(()=>g.events('felicia-rise').length,'up heavy catches thrown target');
    assert.equal(g.e._nightCombat.airHits,1);
  }
});
test('hook misses, cover and ineligible targets leave no target tether or free follow-up',()=>{
  for(const reason of ['range','cover','ungrabbable','hover']){
    const f=fixture(),{n,e,input,until,api,events}=f;
    if(reason==='range')e.x=1300;
    if(reason==='cover')n.platforms=[{x:760,y:340,w:18,h:90}];
    if(reason==='ungrabbable')e.grabbable=false;
    if(reason==='hover')e.hover=true;
    const hp=e.hp,x=e.x;assert(input.dispatch('kick',f.aim()));
    until(()=>!n._nightCombat.attack&&!api.rig(n).hook,'failed hook settles');
    assert.equal(e.hp,hp,reason);assert.equal(e.x,x,reason);assert.equal(events('hook-catch').length,0,reason);
  }
});
test('the angled shot recoils on a miss, mirrors and does not pass through cover',()=>{
  for(const face of [-1,1]){
    const f=fixture(1/120,face),{n,e,input,until,api,events}=f;
    e.x=face>0?1500:50;const x=n.x;
    assert(input.dispatch('kick',{s:true}));until(()=>api.rig(n).projectiles.length,'projectile in flight');
    const shot=api.rig(n).projectiles[0];assert(shot.vy>0);assert.equal(Math.sign(shot.vx),face);
    recover(f);assert((n.x-x)*face<-20);assert.equal(events('felicia-cinder').length,0);
  }
  const f=fixture(),{n,e,input,until,events}=f;
  n.platforms=[{x:695,y:340,w:16,h:90}];e.x=714;
  assert(input.dispatch('kick',{s:true}));until(()=>events('cinder-impact').length,'impact at cover');recover(f);
  assert.equal(e.hp,1000,'blast cannot cross the wall');
});
test('recoil respects both world edges and a barrier behind the fighter',()=>{
  for(const [face,x] of [[1,3],[-1,1775]]){
    const f=fixture(1/60,face);f.n.x=x;f.e.x=900;f.input.dispatch('kick',{s:true});recover(f);
    assert(f.n.x>=0&&f.n.x+f.n.w<=1800);
  }
  const f=fixture();f.n.platforms=[{x:610,y:340,w:30,h:90}];f.input.dispatch('kick',{s:true});recover(f);
  assert(f.n.x>=640,'recoil stops on the near side of the obstacle');
});
test('dash attack is a cartwheel while the explicit grab still captures',()=>{
  for(const action of ['punch','kick'])for(const face of [-1,1]){
    const f=fixture(1/60,face),{n,e,api,input,until,events}=f;
    e.x=n.x+n.w/2+face*72-e.w/2;const x=n.x;
    assert(input.dispatch('dash'));assert(input.dispatch(action));
    assert.equal(n._nightCombat.attack.kind,'felicia-cartwheel');assert(!n._nightCombat.grab);
    until(()=>events('felicia-cartwheel').length,'cartwheel contact');recover(f);
    assert((n.x-x)*face>0);assert.equal(events('felicia-cartwheel').length,1);assert(!api.rig(n).cartwheel);
  }
  const f=fixture();f.e.x=f.n.x+32;assert(f.input.dispatch('dash'));assert(f.input.dispatch('grab'));
  assert.equal(f.n._nightCombat.grab.enemy,f.e);assert(!f.n._nightCombat.attack);
});
test('hook allowance survives an immediate retry and a throw, then resets after actual recovery',()=>{
  const f=fixture(),{n,e,api,input,until,events}=f;pull(f);
  const hp=e.hp;assert(input.dispatch('kick',f.aim()));
  until(()=>events('hook-blocked').length,'second hook blocked');
  assert.equal(e.hp,hp);assert.equal(events('hook-catch').length,1);
  until(()=>!e._nightCombat.rigPullUsed,'target regains control');recover(f);
  const catches=events('hook-catch').length;assert(input.dispatch('kick',f.aim()));
  until(()=>events('hook-catch').length>catches,'hook allowed after recovery');
  until(()=>n._nightCombat.rigHook?.phase!=='reeling','release');recover(f);
  assert(input.dispatch('grab'));until(()=>n._nightCombat.time-n._nightCombat.grab.at>=130,'grab ready');
  input.dispatch('grab',{w:true});assert(e._nightCombat.air);assert(e._nightCombat.rigPullUsed);
  assert(e._nightCombat.rigThrowUsed);until(()=>!e._nightCombat.air,'throw lands');
  assert(e._nightCombat.rigPullUsed);assert(e._nightCombat.rigThrowUsed);
  until(()=>!e._nightCombat.rigPullUsed,'post-landing recovery');assert(!e._nightCombat.rigThrowUsed);
});
test('airborne hook contacts honor the existing cap and do not reset it',()=>{
  for(const used of [2,3]){
    const f=fixture(1/120),{n,e,api,input,until,events}=f;
    n.y=e.y=240;n.onGround=false;n.vy=0;n.jumps=1;e.x=n.x+58;
    api.stepEnemy(n,e,0);Object.assign(e._nightCombat,{air:true,airHits:used,locked:used===3,vy:0,vx:0});
    const hp=e.hp;assert(input.dispatch('kick',f.aim()));
    until(()=>events('hook-catch').length||events('hook-blocked').length,'air hook outcome');
    assert.equal(e._nightCombat.airHits,3);assert(e._nightCombat.locked);
    assert(!e._nightCombat.hooked);assert(e._nightCombat.vy>0);
    assert.equal(e.hp,used===2?hp-6:hp);
  }
});
test('aerial recoil does not refresh jumps or supply repeated upward boosts',()=>{
  const f=fixture(1/120),{n,e,input,until,events}=f;
  n.y=40;n.onGround=false;n.vy=0;n.jumps=1;e.x=1500;
  assert(input.dispatch('kick',{s:true}));until(()=>events('rig-recoil').length===1,'first air shot');
  assert(n.vy<0);assert.equal(n.jumps,1);recover(f);assert(!n.onGround);
  assert(input.dispatch('kick',{s:true}));until(()=>events('rig-recoil').length===2,'second air shot');
  assert(n.vy>0,'second shot does not arrest the fall');assert.equal(n.jumps,1);
});
test('interruption, target loss, actor change and reset release rig state',()=>{
  for(const reason of ['hurt','removed','actor','KO','reset']){
    const f=fixture(),{n,e,api,input,until,lab}=f;
    input.dispatch('kick',f.aim());until(()=>n._nightCombat.rigHook?.phase==='reeling','active reel');
    if(reason==='hurt')api.hurt(n);
    if(reason==='removed')n.enemies=[];
    if(reason==='actor')n._combatLab.actor='mike';
    if(reason==='KO')n.hp=0;
    if(reason==='reset')lab.resetTraining();
    until(()=>!e._nightCombat.hooked,'released after '+reason);
    if(reason!=='removed')assert(!n._nightCombat?.rigHook?.enemy,reason);
  }
});
test('dialog and hit-stop freeze rig simulation and rendering snapshots are detached',()=>{
  const f=fixture(),{n,r,input,until,api}=f;
  input.dispatch('kick',f.aim());until(()=>api.rig(n).hook,'hook fired');
  const before=JSON.stringify(api.rig(n)),time=n._nightCombat.time;
  r.S.inDialog=true;for(let i=0;i<20;i++)f.frame();
  assert.equal(n._nightCombat.time,time);assert.equal(JSON.stringify(api.rig(n)),before);
  r.S.inDialog=false;const snapshot=api.rig(n);snapshot.hook.x=9000;
  assert.notEqual(api.rig(n).hook.x,9000);
  n.hitStop=2;f.frame();assert.equal(n._nightCombat.time,time);
});
test('interrupting a fired shot clears its pending damage and recoil',()=>{
  const f=fixture(1/120),{n,e,input,until,api,events}=f;e.x=1500;
  input.dispatch('kick',{s:true});until(()=>api.rig(n).projectiles.length,'cinder in flight');
  api.hurt(n);const hp=e.hp;
  assert.equal(api.rig(n).projectiles.length,0);assert.equal(api.rig(n).recoil,null);
  for(let i=0;i<150;i++)f.frame();assert.equal(e.hp,hp);assert.equal(events('cinder-impact').length,0);
});
console.log(JSON.stringify({suite:'felicia-rig',passed,routes,failed:0}));
