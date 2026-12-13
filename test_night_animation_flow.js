'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let passed=0;
function test(name,run){run();passed++;console.log('PASS '+name);}
function fixture(){
  let reduced=false;
  class ImageFixture{set src(value){this.srcValue=value;this.complete=true;this.naturalWidth=704;this.naturalHeight=2880;}}
  const r={console,Image:ImageFixture,performance:{now:()=>0},matchMedia:()=>({matches:reduced})};r.globalThis=r;
  for(const file of ['night_combat.js','night_move_atlas.js','night_move_visuals.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),r);
  const n={district:'industrial',hp:100,face:1,onGround:true,x:600,y:396,w:22,h:34,vx:0,vy:0,enemies:[]};
  r.S={nightMode:n};
  const api=r.TechOpsNightMoves,combat=r.TechOpsNightCombat,c=combat.state(n);
  return {r,n,c,api,combat,reduce:value=>{reduced=value;},at:time=>{c.time=time;return api.sample(n,999999);},
    attack(kind,at=0){const move=combat.MOVES[kind]||{recovery:270};c.attack={kind,at,windup:move.windup,duration:move.recovery,face:1};return c.attack;}};
}
const plain=value=>JSON.parse(JSON.stringify(value));
function context(){const calls=[];return new Proxy({calls},{get(target,key){if(key in target)return target[key];return (...args)=>calls.push([key,...args]);},set(target,key,value){target[key]=value;return true;}});}

test('actual jab damage and first contact pose share the simulation clock',()=>{
  const f=fixture(),e={x:645,y:396,w:24,h:34,hp:200,alive:true,cash:[0,0]};f.n.enemies=[e];
  assert.equal(f.combat.attack(f.n,{},'punch'),true);
  for(let i=0;i<69;i++)f.combat.tick(f.n,.001,{});
  assert.equal(e.hp,200);assert.equal(f.api.sample(f.n).frame,0);
  f.combat.tick(f.n,.001,{});
  const pose=f.api.sample(f.n);assert.equal(e.hp,186);assert.equal(pose.frame,1);assert.equal(pose.phase,'contact');assert.equal(pose.motion.extension,1);
});
test('every authored multi-hit gets a retract and its own exact contact pose',()=>{
  for(const [kind,move] of Object.entries(fixture().combat.MOVES).filter(([,m])=>m.contacts)){
    const f=fixture();f.attack(kind);
    move.contacts.forEach((time,index)=>{
      const p=f.at(time);assert.equal(p.frame,1,kind+' contact '+index);assert.equal(p.contactIndex,index);assert.equal(p.motion.extension,1);
      if(index<move.contacts.length-1){const between=f.at((time+move.contacts[index+1])/2);assert.ok(between.motion.extension<.3,kind+' visibly rechambers');}
    });
    const recovered=f.at(move.recovery-1);assert.equal(recovered.frame,3);assert.ok(recovered.motion.extension<.001);
  }
});
test('earned recovery reductions retain every contact and settle before legal attack end',()=>{
  const f=fixture();
  for(const [kind,move] of Object.entries(f.combat.MOVES))for(const multiplier of [.7,.8,.9,1]){
    const contacts=move.contacts||[move.windup],last=contacts[contacts.length-1];
    f.attack(kind);f.c.attack.duration=Math.max(last+45,move.recovery*multiplier);
    for(const time of contacts){const p=f.at(time);assert.equal(p.frame,1,kind+' contact at '+time);assert.equal(p.motion.extension,1);}
    const final=f.at(f.c.attack.duration-1);assert.equal(final.frame,3,kind+' recovery '+multiplier);assert.equal(final.phase,'recovery');
  }
  f.attack('bicycle-kick');f.c.attack.duration=260;
  assert.equal(f.at(215).frame,1);assert.equal(f.at(235).frame,2);assert.equal(f.at(259).frame,3);
});
test('anticipation and follow-through move continuously between fixed cel changes',()=>{
  const f=fixture();f.attack('kick');let previous=f.at(0),distinct=new Set();
  for(let time=1;time<300;time++){
    const p=f.at(time);distinct.add(p.motion.x.toFixed(3));
    for(const key of ['x','y','lean','extension'])assert.ok(Math.abs(p.motion[key]-previous.motion[key])<.3,key+' has no transform step at '+time);
    previous=p;
  }
  assert.ok(distinct.size>120,'the four cel poses receive continuous in-between weight transfer');
  assert.ok(Math.abs(previous.motion.x)<.001,'attack settles before its state is removed');
});
test('a repeated move restarts anticipation and does not reuse the old attack age',()=>{
  const f=fixture();f.attack('jab');f.at(70);f.at(90);f.attack('jab',110);
  const restarted=f.at(110);assert.equal(restarted.age,0);assert.equal(restarted.frame,0);assert.equal(restarted.motion.extension,0);
  assert.equal(f.at(180).frame,1);assert.equal(f.at(180).motion.extension,1);
});
test('interrupted chains carry root weight continuously but do not delay new contacts',()=>{
  const f=fixture();f.attack('jab');const old=f.at(100);f.attack('uppercut',100);
  const changed=f.at(100);assert.equal(changed.motion.x,old.motion.x);assert.equal(changed.motion.lean,old.motion.lean);
  const contact=f.at(180);assert.equal(contact.frame,1);assert.equal(contact.motion.extension,1);assert.ok(contact.motion.lift>.6);
});
test('same-time rendering and changed wall clock cannot advance a paused pose',()=>{
  const f=fixture();f.attack('bicycle-kick');f.at(161);const expected=plain(f.api.sample(f.n,0));
  for(const now of [1,100,50000,999999]){assert.deepEqual(plain(f.api.sample(f.n,now)),expected);assert.deepEqual(plain(f.api.motion(f.n,now)),expected.motion);}
  f.c.attack=null;f.n.vx=3;f.api.sample(f.n);const walk=plain(f.api.motion(f.n,0));
  assert.deepEqual(plain(f.api.motion(f.n,999999)),walk);
});
test('clock replacement, rollback and unseen long gaps discard stale transfer',()=>{
  for(const mode of ['replacement','rollback']){
    const f=fixture();f.attack('kick');f.at(100);f.at(120);
    if(mode==='replacement')f.n._nightCombat={time:0,attack:null};else{f.c.time=0;f.c.attack=null;}
    const m=f.api.motion(f.n,80000);assert.equal(m.x,0);assert.equal(m.lean,0);assert.equal(m.extension,0);
  }
  const f=fixture();f.attack('kick');f.at(100);f.c.time=5000;f.attack('jab',5000);
  assert.equal(f.api.sample(f.n).motion.x,0,'an unseen old strike cannot pull a fresh pose forward');
});
test('actor switches cannot inherit another fighter\'s root transfer on the same clock',()=>{
  const f=fixture();f.r.TechOpsCombatLab={ROSTER:{mike:{},iona:{}}};f.n._combatLab={actor:'mike'};
  f.attack('kick');f.at(100);f.n._combatLab.actor='iona';f.attack('jab',100);
  assert.equal(f.at(100).motion.x,0);assert.equal(f.at(100).motion.extension,0);
  f.c.attack.face=-1;assert.equal(f.at(170).face,-1);assert.equal(f.at(170).motion.extension,1);
  f.n.hp=0;f.at(180);f.n._combatLab.actor='mike';f.n.hp=100;f.c.attack=null;
  assert.equal(f.at(180),null,'switching fighters cannot inherit a get-up transition');
});
test('reduced motion retains directional contact poses and articulation',()=>{
  const f=fixture();f.attack('rising-kick');f.c.attack.face=-1;const regular=f.at(110);f.reduce(true);const p=f.at(110);
  assert.equal(p.face,-1);assert.equal(p.frame,regular.frame);assert.equal(p.motion.extension,regular.motion.extension);assert.equal(p.motion.lift,regular.motion.lift);
  for(const key of ['x','y','lean','turn'])assert.equal(p.motion[key],0,key);
  assert.equal(p.motion.scaleX,1);assert.equal(p.motion.scaleY,1);
});
test('immediate throws begin at release and settle without inventing a new hit',()=>{
  for(const kind of ['throw','throw-up','throw-down']){
    const f=fixture();f.attack(kind);const before=JSON.stringify(f.n),p=f.at(0);
    assert.equal(p.frame,2);assert.equal(p.phase,'contact');assert.equal(p.motion.extension,1);assert.equal(JSON.stringify(f.n),before);
    assert.equal(f.at(269).frame,3);assert.ok(f.at(269).motion.extension<.001);
  }
});
test('hurt and defeat override action posing and revival is bound to one clock',()=>{
  const f=fixture();f.attack('kick');f.at(100);f.c.stunUntil=280;
  assert.equal(f.at(100).kind,'hurt');assert.ok(f.at(100).motion.x<0);
  f.n.hp=0;assert.equal(f.at(100).kind,'down');f.c.attack=null;f.c.stunUntil=0;f.n.hp=100;
  assert.equal(f.at(110).kind,'get-up');assert.equal(f.at(371),null);
  f.n.hp=0;f.at(400);f.n.hp=100;f.n._nightCombat={time:0};assert.equal(f.api.sample(f.n),null);
});
test('all moves stay finite and bounded across both facings and incomplete timing',()=>{
  const f=fixture();
  for(const kind of [...Object.keys(f.combat.MOVES),'throw','throw-up','throw-down'])for(const face of [-1,1]){
    f.attack(kind);f.c.attack.face=face;
    for(let time=0;time<=f.c.attack.duration+20;time+=7){
      const p=f.at(time);assert.ok(p.source&&p.source.rect);assert.equal(p.face,face);
      for(const value of Object.values(p.motion))assert.ok(Number.isFinite(value),kind+' finite');
      assert.ok(Math.abs(p.motion.x)<=6&&Math.abs(p.motion.y)<=3&&Math.abs(p.motion.lean)<=.12,kind+' bounded root motion');
      for(const key of ['extension','crouch','lift'])assert.ok(p.motion[key]>=0&&p.motion[key]<=1,kind+' normalized '+key);
    }
  }
  f.c.attack={kind:'jab',at:undefined,windup:NaN,duration:NaN,face:1};
  for(const v of Object.values(f.api.sample(f.n).motion))assert.ok(Number.isFinite(v));
});
test('rendering preserves simulation bytes, anchored shadows and crisp single-cel drawing',()=>{
  const f=fixture();f.attack('cross');f.c.time=70;f.n.ifr=5;const before=JSON.stringify(f.n),ctx=context();
  assert.equal(f.api.draw(ctx,f.n,120,396,100000,75),true);assert.equal(JSON.stringify(f.n),before);
  assert.equal(ctx.imageSmoothingEnabled,false);assert.equal(ctx.calls.filter(([name])=>name==='drawImage').length,1,'no alpha ghost duplicate');
  const shadow=ctx.calls.findIndex(([name])=>name==='ellipse'),transfer=ctx.calls.findIndex(([name])=>name==='translate');assert.ok(shadow>=0&&shadow<transfer);
  const first=plain(ctx.calls),next=context();f.api.draw(next,f.n,120,396,200000,75);assert.deepEqual(plain(next.calls),first,'paused draw is stable');
});
test('unrelated modes and missing image use the existing renderer fallback',()=>{
  const f=fixture();f.attack('jab');
  for(const flag of ['_v736','_sector04']){f.n[flag]={};assert.equal(f.api.sample(f.n),null);assert.equal(f.api.motion(f.n).extension,0);delete f.n[flag];}
  f.api.warm().complete=false;assert.equal(f.api.draw(context(),f.n,0,0,0),false);
});
console.log(JSON.stringify({suite:'night-animation-flow',passed,failed:0}));
