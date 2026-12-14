'use strict';
// Exercise the actual input bridge, Practice presets, street physics and clock.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const hooks=fs.readFileSync('night_hooks.js','utf8');
const step=hooks.slice(hooks.indexOf('function stepNM(dt)'),hooks.indexOf('// ---------- night rendering'));
const source=['night_combat.js','night_combat_input.js','night_progression.js','night_combat_lab.js']
  .map(file=>fs.readFileSync(file,'utf8')).join('\n')+'\n'+step;
let passed=0,routes=0;
function test(name,run){run();passed++;console.log('PASS '+name);}
function fixture(dt=1/60,actor='mike',face=1,mode='training'){
  const n={district:'industrial',x:650,y:396,w:22,h:34,hp:100,cash:0,kills:0,enemies:[],platforms:[]};
  const listeners={},r={S:{nightMode:n,meta:{}},NM:n,keys:{},joy:{x:0,y:0},sfx(){},nmCheckClear(){},
    dlg(title,body,options){r.dialog={title,body,options};r.S.inDialog=true;},closeDlg(){r.S.inDialog=false;},
    addEventListener(type,listener){listeners[type]=listener;},performance:{now:()=>1000},
    NM_W:1800,NM_FLOOR:430,NM_GRAV:.48,cv:{width:960,height:540},clamp:(v,a,b)=>Math.max(a,Math.min(b,v))};
  r.window=r;r.globalThis=r;vm.runInNewContext(source,r);
  const api=r.TechOpsNightCombat,input=r.TechOpsNightInput,lab=r.TechOpsCombatLab;
  assert(lab.start(mode,actor));
  const e=n.enemies[0];n.face=face;
  if(face<0)e.x=n.x+n.w-e.w-(e.x-n.x);
  const frame=()=>{input.runStep(r.stepNM,dt,r.keys,r.joy);lab.afterStep(n);};
  function until(done,label){
    for(let i=0;i<250&&!done();i++)frame();
    assert(done(),actor+' '+face+' dt='+dt+' '+label+' '+JSON.stringify(n._nightCombat?.events));
  }
  function key(type,code){listeners[type]({code,preventDefault(){},stopImmediatePropagation(){}});}
  frame();
  return {n,e,r,api,input,lab,frame,until,key,events:()=>n._nightCombat.events.filter(e=>e.damage).map(e=>e.type)};
}
test('early Jump and a single directional follow-up survive windup and hit-stop',()=>{
  // Felicia's J direction now selects the violin rig. Her equivalent early
  // jump / air-follow coverage is exercised separately below.
  for(const dt of [1/120,1/60,1/30,.05,.2])for(const actor of ['mike','k','iona'])for(const face of [-1,1]){
    const {n,e,r,api,input,frame,until,events}=fixture(dt,actor,face);
    const launch=face<0?'punch':'kick';
    r.joy.y=-1;assert(input.dispatch(launch));r.joy.y=0;
    assert(input.dispatch('jump'));
    assert(input.dispatch('punch'));assert(!input.dispatch('kick'),'only one follow-up');
    until(()=>e._nightCombat?.air,'launcher');
    assert(n.onGround);assert(n.hitStop>0);assert(!api.motion(n));
    const x=n.x;
    until(()=>!n.onGround,'jump');
    assert.equal(n.jumps,1);assert.equal(n._nightCombat.attack.kind,'air');
    assert.equal(api.motion(n).kind,'pursuit');assert.equal(api.motion(n).face,face);
    assert(Math.abs(n.x-x)<=3.4*60*Math.min(.05,dt)+1e-6,'takeoff stays inside drift limit');
    until(()=>!n._nightCombat.attack,'air recovery');
    assert.equal(e._nightCombat.airHits,1);
    assert(Math.abs(e.x+e.w/2-n.x-n.w/2)<66,'stay within reach');
    assert(Math.abs(e.y+e.h-n.y-n.h)<22,'align the arcs');
    r.joy.y=1;assert(input.dispatch('kick'));r.joy.y=0;
    until(()=>api.motion(n)?.kind==='dive','down kick');
    assert(e._nightCombat.locked);assert.equal(e._nightCombat.airHits,2);
    assert(n.vy>0&&n.vy<=13.5);assert.equal(n.ifr,0);
    const age=api.motion(n).age;frame();assert.equal(api.motion(n).age,age,'hit-stop freezes motion');
    until(()=>n.onGround&&!e._nightCombat.air,'landing');
    assert.equal(n.y,396);assert.equal(n.jumps,0);assert.equal(api.motion(n).kind,'landing');
    assert.deepEqual([...events()],[face<0?'uppercut':'rising-kick','air','air-slam','slam']);
    assert.equal(e._nightCombat.airHits,0);assert(e._nightCombat.recoverUntil>n._nightCombat.time);
    until(()=>!api.motion(n),'landing recovery');
    assert.equal(n._combatLab.hits,4);routes++;
  }
});
test('Felicia keeps early Jump and one air follow-up before her rig recoil finish',()=>{
  for(const dt of [1/120,1/60,1/30,.05,.2])for(const face of [-1,1]){
    const {n,e,r,api,input,until,events}=fixture(dt,'felicia',face);
    r.joy.y=-1;assert(input.dispatch(face<0?'punch':'kick'));r.joy.y=0;
    assert(input.dispatch('jump'));assert(input.dispatch('punch'));assert(!input.dispatch('kick'));
    until(()=>e._nightCombat?.air,'Felicia launcher');
    assert(n.onGround);assert(n.hitStop>0);
    until(()=>!n.onGround,'Felicia jump');
    assert.equal(n.jumps,1);assert.equal(n._nightCombat.attack.kind,'air');
    assert.equal(api.motion(n).kind,'pursuit');assert.equal(api.motion(n).face,face);
    until(()=>!n._nightCombat.attack,'Felicia air recovery');
    assert.equal(e._nightCombat.airHits,1);
    assert(input.dispatch('kick',{s:true}));
    until(()=>n._nightCombat.events.some(e=>e.type==='rig-fire'&&e.kind==='felicia-cinder'),'aerial rig fire');
    assert(n._nightCombat.events.some(e=>e.type==='rig-recoil'));
    assert.notEqual(api.motion(n)?.kind,'dive','rig recoil does not inherit a diving kick');
    assert.equal(n.jumps,1,'firing does not refill jumps');
    until(()=>n.onGround&&!e._nightCombat.air,'Felicia landing');
    assert.equal(n.jumps,0);assert(!events().includes('air-slam'));
    assert.deepEqual([...events().slice(0,2)],[face<0?'uppercut':'felicia-rise','air']);
    assert(e._nightCombat.airHits<=api.RULES.maxAirHits);
    routes++;
  }
});
test('a held Space fires once and never supplies a free attack or a second jump',()=>{
  const {n,e,api,key,frame,until,input,events}=fixture();
  assert(input.dispatch('kick',{w:true}));key('keydown','Space');
  until(()=>e._nightCombat?.air,'launch');assert(n.onGround);
  until(()=>!n.onGround,'jump');assert.equal(api.motion(n).kind,'pursuit');
  until(()=>n.onGround,'landing');
  for(let i=0;i<20;i++)frame();
  assert(n.onGround);assert.equal(n.jumps,0);assert.deepEqual([...events()],['rising-kick']);
  key('keyup','Space');key('keydown','Space');frame();assert.equal(n.jumps,1);
});
test('an Arena approach flows into a launch and dive without assistance or campaign rewards',()=>{
  const {n,e,r,input,until,events,api,lab}=fixture(1/60,'mike',1,'arena');
  assert(!e._labDummy);
  r.keys.d=true;until(()=>e.x-n.x<70,'close on guard');r.keys.d=false;
  assert(input.dispatch('punch',{w:true}));assert(input.dispatch('jump'));
  until(()=>!n.onGround,'pursuit');
  assert(input.dispatch('kick',{s:true}));
  until(()=>api.motion(n)?.kind==='dive','dive on guard');
  until(()=>n.onGround&&!e._nightCombat.air,'floor contact');
  assert.deepEqual([...events()],['uppercut','air-slam','slam']);
  assert.equal(e.hp,e.maxHp-20-22-8);
  assert(lab.leave());assert.equal(n.cash,0);assert.equal(n.kills,0);
  assert(!api.motion(n));assert(!r.S.meta.nightTraining);
});
test('miss, lost target, interruption, pause and reset invalidate queued actions',()=>{
  for(const reason of ['whiff','removed','hurt','pause','reset','KO']){
    const {n,e,r,api,input,key,frame,lab,until}=fixture();
    if(reason==='whiff')e.x+=500;
    if(reason==='KO')e.hp=1;
    assert(input.dispatch('punch',{w:true}));key('keydown','Space');input.dispatch('kick',{s:true});
    if(reason==='removed'){until(()=>e._nightCombat?.air,'launch');n.enemies=[];}
    if(reason==='hurt')api.hurt(n);
    if(reason==='pause'){r.S.inDialog=true;frame();r.S.inDialog=false;}
    if(reason==='reset')lab.resetTraining();
    for(let i=0;i<60;i++){frame();assert(n.onGround,reason);assert(!api.motion(n),reason);}
    assert(!n._nightCombat.events.some(e=>e.type==='air-slam'),reason);
  }
});
test('without Jump the launcher completes recovery on the floor',()=>{
  const {n,input,until,api}=fixture();
  assert(input.dispatch('kick'));until(()=>!n._nightCombat.attack,'kick recovery');
  assert(n.onGround);assert(!n._nightCombat.follow.engaged);assert(!api.motion(n));
});
test('manual steering wins on takeoff',()=>{
  const {r,n,e,input,until}=fixture();
  input.dispatch('kick',{w:true});until(()=>e._nightCombat?.air,'launch');
  assert(input.dispatch('jump'));r.keys.a=true;
  until(()=>!n.onGround,'takeoff');assert(n.vx<0);assert.equal(n.face,-1);
});
test('direction is sampled at press during freeze and gravity cancel ends the dive',()=>{
  const {r,n,e,input,until,api}=fixture();
  input.dispatch('kick',{w:true});until(()=>e._nightCombat?.air,'launch');
  assert(input.dispatch('jump'));r.keys.s=true;assert(input.dispatch('kick'));r.keys.s=false;
  until(()=>!n.onGround,'takeoff');
  assert.equal(n._nightCombat.attack.kind,'air-slam');
  until(()=>api.motion(n)?.kind==='dive','captured down kick');
  assert(api.gravityCancel(n));assert(!api.motion(n));assert.equal(n.vy,0);assert.equal(n.jumps,1);
});
test('special launchers use the same input path and Falling star spends its authored focus',()=>{
  for(const actor of ['mike','k']){
    const {n,e,input,api,until}=fixture(1/60,actor);
    api.state(n).focus=100;assert(input.dispatch('special1'));assert(input.dispatch('jump'));
    until(()=>!n.onGround,'special jump');assert.equal(api.focus(n),70);
    assert(e._nightCombat.air);assert.equal(api.motion(n).kind,'pursuit');
    if(actor==='k'){
      assert(input.dispatch('special2'));until(()=>api.motion(n)?.kind==='dive','Falling star');
      assert.equal(api.focus(n),30);assert(e._nightCombat.locked);
      api.hurt(n);assert(!api.motion(n));
    }
  }
});
test('a missed down kick cannot dive, and an actual platform landing accepts a fresh jump',()=>{
  for(const hit of [false,true]){
    const {n,e,api,input,until,frame}=fixture();
    Object.assign(n,{onGround:false,y:290,jumps:1});e.y=305;
    if(!hit)e.x+=300;
    n.platforms=[{x:600,y:365,w:200,h:12}];
    assert(input.dispatch('kick',{s:true}));until(()=>n._nightCombat.attack.hit,'down kick');
    assert.equal(api.motion(n)?.kind==='dive',hit);
    until(()=>n.onGround,'platform');assert.equal(n.y+n.h,365);assert.equal(api.motion(n).kind,'landing');
    assert(input.dispatch('jump'));frame();assert(!n.onGround);assert.equal(n.jumps,1);assert(!api.motion(n));
  }
});
function guided(dt,actor){
  const f=fixture(dt,actor);
  assert(f.lab.beginDrill(6));
  assert.equal(f.r.dialog.title,'DRILL 7 / 7 · '+f.lab.drillFor(f.n,6).title);
  f.r.dialog.options.find(o=>o.t==='Begin drill').f();
  return {...f,e:f.n.enemies[0]};
}
function launchAndPunch({n,r,frame,input,until}){
  r.keys.w=true;assert(input.dispatch('kick'));frame();
  assert(input.dispatch('jump'));r.keys.w=false;
  assert(input.dispatch('punch'));
  until(()=>n._nightCombat.attack?.kind==='air'&&n._nightCombat.attack.connected,'confirmed air punch');
}
test('the guided diving combo waits for a confirmed launch, air punch, dive, slam and landing recovery',()=>{
  for(const actor of ['mike','k','iona'])for(const dt of [1/120,1/60,.05,.2]){
    const f=guided(dt,actor),{n,e,r,api,input,until,events}=f;
    launchAndPunch(f);
    assert.equal(n._combatLab.coach.route.last,'air');
    until(()=>n._nightCombat.time-n._nightCombat.attack.at>=180,'late punch recovery');
    input.dispatch('kick',{s:true}); // Buffered direction must survive release.
    until(()=>api.motion(n)?.kind==='dive','dive');
    assert(!n._combatLab.coach.complete);
    until(()=>n.onGround&&!e._nightCombat.air,'both landed');
    assert.equal(api.motion(n).kind,'landing');assert(!r.S.inDialog);
    assert(!n._combatLab.coach.complete);
    until(()=>r.S.inDialog,'result after recovery');
    assert(!api.motion(n));assert(n._combatLab.coach.complete);
    assert.match(r.dialog.title,/DRILL COMPLETE · Land a diving combo/);
    assert.deepEqual([...events()],['rising-kick','air','air-slam','slam']);
    r.dialog.options.find(o=>o.t==='Repeat this drill').f();
    assert(!n._combatLab.coach.complete);assert(!n._combatLab.coach.route);
    assert.equal(n._combatLab.hits,0);assert.equal(n._combatLab.damage,0);
    assert(!r.S.meta.nightTraining);
  }
});
function pullAndStrike(f){
  const {n,e,input,until}=f;
  const initial=e.x;
  assert(input.dispatch('kick',{d:true}));
  until(()=>n._combatLab.coach.route?.last==='release','hook reels and releases');
  assert(e.x<initial-1,'the drill requires actual target movement');
  until(()=>!n._nightCombat.attack,'hook recovery');
  assert(input.dispatch('punch'));
  until(()=>n._combatLab.coach.route?.last==='light','same-target light contact');
}
test('Felicia final drill requires a real pull, light, incendiary hit and recovered recoil',()=>{
  for(const dt of [1/120,1/60,.05,.2]){
    const f=guided(dt,'felicia'),{n,e,r,input,until,events,api}=f;
    assert.match(r.dialog.title,/Pull, strike and recoil/);
    assert(e.x-n.x>150,'start outside ordinary light range');
    pullAndStrike(f);
    until(()=>n._nightCombat.time-n._nightCombat.attack.at>=n._nightCombat.attack.duration-api.RULES.buffer,'light buffer window');
    input.dispatch('kick',{s:true});
    until(()=>n._combatLab.coach.route?.last==='finish','incendiary hit');
    assert(!n._combatLab.coach.complete,'hit alone does not finish before recoil recovery');
    until(()=>r.S.inDialog,'rig recovery result');
    assert(n._combatLab.coach.complete);assert(!n._nightCombat.attack);
    const route=n._combatLab.coach.route;
    assert((n.x-route.fireX)*route.face<-1,'the player actually recoils');
    assert.deepEqual([...events()],['felicia-hook','jab','felicia-cinder']);
    assert.match(r.dialog.title,/DRILL COMPLETE · Pull, strike and recoil/);
    r.dialog.options.find(o=>o.t==='Repeat this drill').f();
    assert(!n._combatLab.coach.complete);assert(!n._combatLab.coach.route);
    assert.equal(n._combatLab.hits,0);assert.equal(n._combatLab.damage,0);
  }
});
test('Felicia rig drill rejects a missing light, missed shot, interruption, lost target and stale attempts',()=>{
  for(const reason of ['skip','whiff','hurt','retry','removed','expiry']){
    const f=guided(1/60,'felicia'),{n,e,r,input,api,lab,frame,until}=f;
    if(reason==='skip'){
      input.dispatch('kick',{d:true});until(()=>n._combatLab.coach.route?.last==='release','pull without light');
      until(()=>!n._nightCombat.attack,'hook recovery');input.dispatch('kick',{s:true});
      until(()=>n._nightCombat.events.some(e=>e.type==='rig-fire'),'shot without light');
    }else{
      pullAndStrike(f);
      if(reason==='whiff'){
        until(()=>!n._nightCombat.attack,'light recovery');e.x+=500;
        input.dispatch('kick',{s:true});until(()=>!n._nightCombat.attack,'missed shot recovery');
      }
      if(reason==='hurt')api.hurt(n);
      if(reason==='retry'){
        const stale=[...n._nightCombat.events];assert(lab.beginDrill(6));r.closeDlg();
        for(const event of stale)lab.onCombatEvent(n,event);
        assert.equal(n._combatLab.hits,0,'old events cannot complete or score a new drill');
      }
      if(reason==='removed')n.enemies=[];
      if(reason==='expiry')n._nightCombat.time+=api.RULES.chainLife+1;
    }
    for(let i=0;i<90;i++)frame();
    assert(!n._combatLab.coach.route,reason);assert(!n._combatLab.coach.complete,reason);assert(!r.S.inDialog,reason);
  }
});
test('the guided combo rejects a missing punch, whiff, early landing, interruption and stale attempts',()=>{
  for(const reason of ['skip','whiff','landing','hurt','retry','expiry','separate']){
    const f=guided(),{n,e,r,input,api,lab,frame,until}=f;
    if(reason==='skip'){
      input.dispatch('kick',{w:true});input.dispatch('jump');input.dispatch('kick',{s:true});
      until(()=>api.motion(n)?.kind==='dive','dive without punch');
    }else{
      launchAndPunch(f);
      if(reason==='whiff'){
        until(()=>!n._nightCombat.attack,'air recovery');
        e.x+=400;input.dispatch('kick',{s:true});
        until(()=>n._nightCombat.events.some(x=>x.type==='whiff'),'missed dive');
      }
      if(reason==='landing'){
        until(()=>n.vy>1,'descent');
        n.platforms=[{x:n.x+2,y:n.y+n.h+.5,w:18}];
        until(()=>n.onGround,'land before finishing');
        assert(e._nightCombat.air);
      }
      if(reason==='hurt')api.hurt(n);
      if(reason==='retry'){
        const stale=n._nightCombat.events;
        assert(lab.beginDrill(6));r.closeDlg();
        for(const event of stale)lab.onCombatEvent(n,event);
        assert.equal(n._combatLab.hits,0);
      }
      if(reason==='expiry'){n._nightCombat.time+=api.RULES.chainLife+1;frame();}
      if(reason==='separate'){
        until(()=>n.onGround&&!e._nightCombat.air&&n._nightCombat.time>=e._nightCombat.recoverUntil,'first chain ends');
        input.dispatch('kick');input.dispatch('jump');input.dispatch('punch');
        until(()=>n._nightCombat.attack?.kind==='air'&&n._nightCombat.attack.connected,'unrelated air punch');
        until(()=>!n._nightCombat.attack,'second chain recovery');
        input.dispatch('kick',{s:true});until(()=>api.motion(n)?.kind==='dive','unrelated dive');
      }
    }
    assert(!n._combatLab.coach.route,reason);
    for(let i=0;i<85;i++)frame();
    assert(!n._combatLab.coach.complete,reason);assert(!r.S.inDialog,reason);
  }
});
console.log(JSON.stringify({suite:'night-choreography',passed,routes,failed:0}));
