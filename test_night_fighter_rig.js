'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
function setup(){
  const r={console,performance:{now:()=>0},TechOpsCombatLab:{ROSTER:{k:{},felicia:{},iona:{},mike:{}}}};
  r.globalThis=r;r.S={};
  r.Image=class{set src(value){this.source=value;this.complete=true;this.naturalWidth=value.includes('bicycle')?1254:value.includes('iona')?1536:704;this.naturalHeight=value.includes('bicycle')?1254:1024;}};
  for(const f of ['night_combat.js','night_move_atlas.js','night_move_visuals.js','night_k_fighter.js','iona_nightwalker.js','night_reference_visuals.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),r);
  const n={x:600,y:396,w:22,h:34,district:'industrial',hp:100,face:1,onGround:true,enemies:[],_combatLab:{actor:'k'},_nightCombat:{time:0}};
  r.S.nightMode=n;return {r,n,rig:r.TechOpsKFighter};
}
const json=value=>JSON.stringify(value);
test('K articulated bones retain their lengths at every punch, kick and recovery sample',()=>{
  const {r,n,rig}=setup();
  for(const kind of ['jab','cross','uppercut','low','kick','rising-kick','sweep','air','air-kick','air-slam','k-rise','k-descent']){
    const move=r.TechOpsNightCombat.MOVES[kind];
    n._nightCombat={time:0,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face:1}};
    for(let t=0;t<=move.recovery;t+=8){
      n._nightCombat.time=t;const pose=r.TechOpsNightMoves.sample(n,t),p=rig.sample(n,pose,t);
      for(const value of Object.values(p).flat())assert(Number.isFinite(value),kind+' finite pose');
      const hip=p.hipY+p.bodyY;
      for(const [start,end,a,b,bend] of [[[-5,hip],p.backFoot,20,22,-1],[[4,hip],p.frontFoot,20,22,-1],[[5,-54],p.frontHand,21,23,1],[[-11,-54],p.backHand,18,20,1]]){
        const result=rig.joint(start,end,a,b,bend);
        assert(Math.abs(Math.hypot(result.middle[0]-start[0],result.middle[1]-start[1])-a)<1e-7);
        assert(Math.abs(Math.hypot(result.end[0]-result.middle[0],result.end[1]-result.middle[1])-b)<1e-7);
      }
    }
  }
});
test('K windup articulates continuously into the exact contact pose',()=>{
  const {r,n,rig}=setup();
  n._nightCombat.attack={kind:'jab',at:0,windup:70,duration:230,face:1};
  let previous=null;const hands=[];
  for(let time=0;time<=70;time++){
    n._nightCombat.time=time;const p=rig.sample(n,r.TechOpsNightMoves.sample(n),0);hands.push(p.frontHand[0]);
    if(previous)assert(Math.hypot(p.frontHand[0]-previous.frontHand[0],p.frontHand[1]-previous.frontHand[1])<1.6,'no contact-frame teleport');
    previous=p;
  }
  assert(hands[70]>hands[10]+15,'visible reach develops through anticipation');
});
test('K rendering freezes on the combat clock, repeats deterministically and never writes game state',()=>{
  const {r,n,rig}=setup();n._nightCombat.attack={kind:'rising-kick',at:0,windup:110,duration:320,face:-1};n._nightCombat.time=120;
  const before=json(n),pose=r.TechOpsNightMoves.sample(n,1000),first=json(rig.sample(n,pose,1000));
  assert.equal(json(rig.sample(n,pose,999999)),first);assert.equal(json(n),before);
  const calls=[],ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,600,396,999999));
  assert.equal(json(n),before);
  const patches=calls.filter(([name,text])=>name==='fillText'&&text==='K');assert.equal(patches.length,1,'one readable identity patch');
  assert(calls.some(([name,x])=>name==='scale'&&x===-1),'strike facing stays locked');
});
test('K replacement clocks and retries discard the old down pose',()=>{
  const {r,n,rig}=setup();n.hp=0;n._nightCombat.time=2000;
  rig.sample(n,r.TechOpsNightMoves.sample(n),2000);
  n.hp=100;n._nightCombat={time:0};
  const recovered=rig.sample(n,r.TechOpsNightMoves.sample(n),4000);
  assert.equal(recovered.roll,0);assert.equal(recovered.bodyY,0);
});
test('K fall and recovery rotate continuously across legacy cel boundaries',()=>{
  const {r,n,rig}=setup();n.hp=0;
  let prior=rig.sample(n,r.TechOpsNightMoves.sample(n),0).roll;
  for(let time=1;time<=260;time++){
    n._nightCombat.time=time;const roll=rig.sample(n,r.TechOpsNightMoves.sample(n),time).roll;
    assert(Math.abs(roll-prior)<.02,'continuous fall at '+time);prior=roll;
  }
  n.hp=100;
  for(let time=260;time<=519;time++){
    n._nightCombat.time=time;const roll=rig.sample(n,r.TechOpsNightMoves.sample(n),time).roll;
    assert(Math.abs(roll-prior)<.03,'continuous recovery at '+time);prior=roll;
  }
});
test('K full-down boots stay above the ground and the fall pivot starts continuously',()=>{
  const {r,n,rig}=setup();n.hp=0;rig.sample(n,r.TechOpsNightMoves.sample(n),0);
  n._nightCombat.time=260;const p=rig.sample(n,r.TechOpsNightMoves.sample(n),260),s=Math.sin(p.roll),c=Math.cos(p.roll);
  for(const [start,toe] of [[[-5,p.hipY+p.bodyY],p.backFoot],[[4,p.hipY+p.bodyY],p.frontFoot]]){
    const end=rig.joint(start,toe,20,22,-1).end;
    const bottom=-24*p.roll/1.53+s*(end[0]+3)+c*end[1]+Math.hypot(s*10,c*6);
    assert(bottom<=.5,'fallen boot cannot go through the floor');
  }
  const calls=[],ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  const beginning=rig.targetRig('down',0,{reactionProgress:1/260},1);
  rig(ctx,'down',0,1,1,beginning);
  const offset=calls.find(([method])=>method==='translate');assert(Math.abs(offset[2])<.01,'no first-frame vertical pivot jump');
});
test('K downward attacks recover to guard without rewinding the overhead windup',()=>{
  const {r,n,rig}=setup();n.onGround=false;
  for(const kind of ['air-slam','air-down']){
    const move=r.TechOpsNightCombat.MOVES[kind];n._nightCombat={time:0,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face:1}};
    let prior=null;
    for(let time=0;time<move.recovery;time++){
      n._nightCombat.time=time;const pose=rig.sample(n,r.TechOpsNightMoves.sample(n),time);
      if(prior){
        const delta=Math.hypot(pose.frontHand[0]-prior.frontHand[0],pose.frontHand[1]-prior.frontHand[1]);
        assert(delta<4,'bounded fast downward windup');
        if(time===move.windup)assert(delta<.5,'contact cannot teleport the arm');
      }
      prior=pose;
    }
    assert(Math.hypot(prior.frontHand[0]-21,prior.frontHand[1]+54)<1,'returns to guard');
  }
});
test('Iona bicycle returns to a chamber before accelerated recovery ends',()=>{
  const {r,n}=setup();n._combatLab.actor='iona';n.onGround=false;
  n._nightCombat.attack={kind:'bicycle-kick',at:0,windup:75,duration:260,face:1};
  for(const [time,cell] of [[75,1],[145,2],[215,3],[259,0]]){
    n._nightCombat.time=time;assert.equal(r.TechOpsIonaNightwalker.sample(n,time).cell,cell);
  }
});
test('Felicia uses her own violin cel only for her music special',()=>{
  const {r,n}=setup();n._combatLab.actor='felicia';vm.runInNewContext('const TO_FELICIA="data:image/png;base64,original-felicia-fixture";',r);
  const calls=[],ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  for(const [kind,cell] of [['felicia-notes',3],['felicia-precision',1]]){
    const move=r.TechOpsNightCombat.MOVES[kind];n._nightCombat={time:move.windup,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face:1}};calls.length=0;
    r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,600,396,0);
    const draws=calls.filter(([name])=>name==='drawImage');assert.equal(draws.length,1);
    assert.equal(draws[0][1].source,'data:image/png;base64,original-felicia-fixture');assert.equal(draws[0][2],cell*128);
  }
});
console.log(JSON.stringify({suite:'night-fighter-rig',passed,failed:0}));
