'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
// Independent byte identities of the production K sheets. A renderer change
// must not quietly replace the approved source art with a new interpretation.
const APPROVED={
  action:{src:'assets/v736/k_action_atlas.png',width:2016,height:920,cell:288,cellH:184,columns:7,count:30,sha256:'6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb'},
  studio:{src:'assets/v736/k_studio_atlas.png',width:1632,height:1024,cell:272,cellH:256,columns:6,count:24,sha256:'6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667'}
};
const json=value=>JSON.stringify(value);
const plain=value=>JSON.parse(json(value));
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
function setup({pendingK=false,dimensions={}}={}){
  const images=[],r={console,performance:{now:()=>0},TechOpsCombatLab:{ROSTER:{k:{},felicia:{},iona:{},mike:{}}}};
  r.globalThis=r;r.S={};
  r.Image=class{
    constructor(){this.complete=false;this.naturalWidth=0;this.naturalHeight=0;images.push(this);}
    set src(value){
      this.source=value;
      const asset=Object.values(APPROVED).find(a=>a.src===value);
      this.expected=asset?[asset.width,asset.height]:value.includes('bicycle')?[1254,1254]:value.includes('iona')?[1536,1024]:[704,1024];
      if(!asset||!pendingK)this.load();
    }
    get src(){return this.source;}
    load(){this.complete=true;[this.naturalWidth,this.naturalHeight]=dimensions[this.source]||this.expected;if(this.onload)this.onload();}
    fail(){this.complete=true;this.naturalWidth=0;this.naturalHeight=0;if(this.onerror)this.onerror(new Error('fixture image unavailable'));}
  };
  for(const f of ['night_combat.js','night_move_atlas.js','night_move_visuals.js','night_k_fighter.js','iona_nightwalker.js','night_reference_visuals.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),r);
  const n={x:600,y:396,w:22,h:34,district:'industrial',hp:100,face:1,onGround:true,enemies:[],_combatLab:{actor:'k'},_nightCombat:{time:0}};
  r.S.nightMode=n;return {r,n,rig:r.TechOpsKFighter,images};
}
function recording({rasterOnly=false}={}){
  const calls=[],draws=[],stack=[];let mirror=1;
  const allowed=new Set(['save','restore','translate','scale','rotate','drawImage']);
  const ctx=new Proxy({}, {
    get:(_,name)=>(...args)=>{
      if(rasterOnly)assert(allowed.has(name),'approved K renderer cannot draw a replacement design with '+String(name));
      calls.push([name,...args]);
      if(name==='save')stack.push(mirror);
      else if(name==='restore')mirror=stack.pop()??1;
      else if(name==='scale')mirror*=Math.sign(args[0]);
      else if(name==='drawImage')draws.push({image:args[0],source:args.slice(1,5),destination:args.slice(5),mirror});
      for(const value of args)if(typeof value==='number')assert(Number.isFinite(value),'finite canvas '+String(name));
    },set:()=>true
  });
  return {ctx,calls,draws};
}
function attack(r,n,kind,time,face=1){
  const move=r.TechOpsNightCombat.MOVES[kind];
  n._nightCombat={time,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face}};
  return r.TechOpsNightMoves.sample(n,999999);
}
function validSample(rig,sample){
  const frame=rig.FRAMES[sample.key],asset=rig.ASSETS[sample.atlas];
  assert(frame&&asset,'sample selects an approved semantic frame');
  assert.equal(sample.atlas,frame.atlas);assert.equal(sample.sourceFace,frame.sourceFace);
  assert.deepEqual(plain(sample.source),plain(frame.source));assert.deepEqual(plain(sample.pivot),plain(frame.pivot));
  assert(Number.isFinite(sample.clock));assert(Number.isFinite(sample.scale)&&sample.scale>0);
  assert(Object.isFrozen(sample));assert(Object.isFrozen(sample.source));assert(Object.isFrozen(sample.pivot));
}

test('K binds only the unchanged approved production PNGs with exact decoded dimensions',()=>{
  const {rig,images}=setup();assert.equal(rig.VERSION,2);assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
  assert.deepEqual(Object.keys(rig.ASSETS).sort(),['action','studio']);assert(Object.isFrozen(rig.ASSETS));
  for(const [key,expected] of Object.entries(APPROVED)){
    const asset=rig.ASSETS[key],bytes=fs.readFileSync(expected.src);assert(Object.isFrozen(asset));
    for(const [field,value] of Object.entries(expected))assert.equal(asset[field],value,key+' '+field);
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),expected.width);assert.equal(bytes.readUInt32BE(20),expected.height);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),expected.sha256);
    assert(Number.isFinite(asset.referenceHeight)&&asset.referenceHeight>0&&asset.referenceHeight<=asset.height);
  }
  assert.deepEqual(images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).map(im=>im.src).sort(),Object.values(APPROVED).map(a=>a.src).sort(),'both sheets are warmed once');
});
test('Every K semantic rectangle belongs to the approved atlas and uses frozen metadata',()=>{
  const {rig}=setup();assert(Object.isFrozen(rig.FRAMES));
  for(const key of ['ready','run0','run1','run2','dash','slide','crouch','punch','kick','rise','slam','hurt','down','guard','orb','reach'])assert(rig.FRAMES[key],'missing K pose '+key);
  for(const [key,frame] of Object.entries(rig.FRAMES)){
    const asset=rig.ASSETS[frame.atlas];assert(asset,'known atlas for '+key);assert(Object.isFrozen(frame));
    assert(Number.isInteger(frame.index)&&frame.index>=0&&frame.index<asset.count,key+' valid source cell');
    assert(Object.isFrozen(frame.source));assert(Object.isFrozen(frame.pivot));
    assert.equal(frame.source.length,4);assert.equal(frame.pivot.length,2);
    const [x,y,w,h]=frame.source;assert([x,y,w,h,...frame.pivot].every(Number.isFinite),key+' finite geometry');
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=asset.width&&y+h<=asset.height,key+' rectangle within source PNG');
    assert([-1,1].includes(frame.sourceFace),key+' explicit source facing');
  }
  assert.equal(rig.FRAMES.kick.sourceFace,1,'the approved back-kick cel strikes right with its raised boot, despite the leftward head pose');
});
test('K selects authored contact poses using the shared paused combat timeline',()=>{
  const {r,n,rig}=setup();
  for(const [kind,key] of [['jab','punch'],['cross','punch'],['kick','kick'],['k-rise','rise'],['k-descent','slam']]){
    n.onGround=kind!=='k-descent';const move=r.TechOpsNightCombat.MOVES[kind];
    const pose=attack(r,n,kind,move.windup),selected=rig.sample(n,pose,999999);validSample(rig,selected);
    assert.equal(selected.key,key,kind+' authored contact pose');assert.equal(selected.clock,move.windup);
  }
  n.onGround=true;
  const windup=rig.sample(n,attack(r,n,'jab',0),999999);
  const contact=rig.sample(n,attack(r,n,'jab',70),999999);
  const recovery=rig.sample(n,attack(r,n,'jab',229),999999);
  assert.notEqual(windup.key,contact.key,'anticipation does not show the strike early');
  assert.notEqual(recovery.key,contact.key,'recovery returns from the strike pose');
});
test('A real slide uses approved action cel 4 while a deliberate sweep retains the kick cel when paused',()=>{
  const {r,n,rig}=setup(),combat=r.TechOpsNightCombat;delete n._nightCombat;
  assert(combat.slide(n,1));
  for(const dt of [.05,.05,.02])combat.tick(n,dt,{});
  const slidePose=r.TechOpsNightMoves.sample(n,1000),slide=rig.sample(n,slidePose,1000);validSample(rig,slide);
  assert.equal(slidePose.kind,'sweep','shared timeline represents the movement slide as sweep');
  assert.equal(slidePose.phase,'hold');assert.equal(slide.key,'slide');assert.equal(slide.atlas,'action');
  assert.equal(rig.FRAMES[slide.key].index,4);
  r.S.paused=true;const frozenSlide=json(n);combat.tick(n,.05,{});
  assert.equal(json(n),frozenSlide);assert.equal(json(rig.sample(n,r.TechOpsNightMoves.sample(n,999999),999999)),json(slide));
  r.S.paused=false;assert(combat.kick(n,{s:true}),'down + kick deliberately cancels the mature slide into a sweep');
  assert.equal(n._nightCombat.slide,null);assert.equal(n._nightCombat.attack.kind,'sweep');
  for(const dt of [.05,.04])combat.tick(n,dt,{});
  const sweep=rig.sample(n,r.TechOpsNightMoves.sample(n,1000),1000);validSample(rig,sweep);
  assert.equal(sweep.key,'kick','an actual sweep attack still uses the approved striking cel');
  r.S.paused=true;const frozenSweep=json(n);combat.tick(n,.05,{});
  assert.equal(json(n),frozenSweep);assert.equal(json(rig.sample(n,r.TechOpsNightMoves.sample(n,999999),999999)),json(sweep));
});
test('K sampling and raster drawing are immutable, clock-bound and free of procedural likeness drawing',()=>{
  const {r,n,rig}=setup(),pose=attack(r,n,'kick',120,-1);freeze(n);freeze(pose);
  const before=json(n),poseBefore=json(pose),sample=rig.sample(n,pose,1000);validSample(rig,sample);
  assert.equal(json(rig.sample(n,pose,999999)),json(sample),'wall clock cannot animate a paused fight');
  assert.throws(()=>{sample.source[0]=-1;},TypeError);
  const {ctx,draws}=recording({rasterOnly:true});
  assert.equal(rig(ctx,pose.kind,pose.frame,pose.face,999999,sample),true);
  assert.equal(draws.length,1,'one authored raster cel, with no ghosted replacement');
  assert.equal(draws[0].image.src,rig.ASSETS[sample.atlas].src);
  assert.deepEqual(draws[0].source,plain(sample.source));assert.equal(draws[0].destination.length,4);
  assert(draws[0].destination[2]>0&&draws[0].destination[3]>0);
  assert.equal(json(n),before);assert.equal(json(pose),poseBefore);
});
test('K back-kick boot follows the locked strike direction in either direction',()=>{
  for(const face of [-1,1]){
    const {r,n,rig}=setup();n.face=-face;const pose=attack(r,n,'kick',110,face),sample=rig.sample(n,pose,0);
    const before=json(n),{ctx,draws}=recording();
    assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,600,396,999999));
    assert.equal(draws.length,1);assert.equal(draws[0].image.src,rig.ASSETS[sample.atlas].src);
    assert.equal(draws[0].mirror,face,'the raised striking boot follows attack facing, not head gaze or a later turn');
    assert.equal(json(n),before);
  }
});
test('All K combat, locomotion and recovery samples draw finite approved source geometry',()=>{
  const {r,n,rig}=setup();
  for(const kind of ['jab','cross','launcher','uppercut','low','kick','rising-kick','sweep','air','air-kick','air-slam','air-down','k-rise','k-descent']){
    const move=r.TechOpsNightCombat.MOVES[kind];n.onGround=!kind.startsWith('air')&&kind!=='k-descent';
    for(const time of [0,Math.max(0,move.windup-1),move.windup,move.recovery-1]){
      const pose=attack(r,n,kind,time),sample=rig.sample(n,pose,time);validSample(rig,sample);
      const {ctx,draws}=recording({rasterOnly:true});assert(rig(ctx,kind,pose.frame,pose.face,time,sample));
      assert.equal(draws.length,1);assert.equal(draws[0].image.src,rig.ASSETS[sample.atlas].src);
    }
  }
  // Grab/throw are separate core state transitions, not MOVES entries.
  for(const kind of ['idle','walk','run','jump','dash','block','hurt','down','get-up','grab','throw','throw-up','throw-down']){
    const pose=freeze({kind,frame:2,face:1,age:120,phase:kind.startsWith('throw')?'contact':'recovery',progress:.5,motion:{}});
    const sample=rig.sample(n,pose,1000);validSample(rig,sample);
    const {ctx,draws}=recording({rasterOnly:true});assert(rig(ctx,kind,2,1,1000,sample));assert.equal(draws.length,1);
  }
});
test('K clock replacement and retry cannot retain a previous down or attack sample',()=>{
  const {r,n,rig}=setup();n.hp=0;n._nightCombat.time=2000;
  const down=rig.sample(n,r.TechOpsNightMoves.sample(n),2000);assert.equal(down.key,'down');
  n.hp=100;n._nightCombat={time:0};n.face=-1;
  const recovered=rig.sample(n,r.TechOpsNightMoves.sample(n),4000);validSample(rig,recovered);
  const fresh=setup();fresh.n.face=-1;
  assert.equal(json(recovered),json(fresh.rig.sample(fresh.n,fresh.r.TechOpsNightMoves.sample(fresh.n),4000)));
  assert.equal(recovered.clock,0);assert.notEqual(recovered.key,'down');
});
test('Selecting K warms both sheets, waits for exact-size decoding and reports an explicit unavailable state on error',()=>{
  const {rig,images,n}=setup({pendingK:true}),pending=recording({rasterOnly:true});
  assert.equal(rig(pending.ctx,'idle',0,1,0,rig.sample(n,null,0)),false);assert.equal(pending.draws.length,0);
  const sheets=images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src));assert.equal(sheets.length,2,'initial K draw warms both sheets before an attack');
  assert.equal(rig.ready(),false);assert.equal(rig.status(),'loading');
  sheets[0].load();assert.equal(rig.ready(),false,'one loaded sheet is not complete readiness');
  sheets[1].load();assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
  const broken=setup({pendingK:true});broken.rig.ready();
  broken.images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).forEach(im=>im.fail());
  assert.equal(broken.rig.ready(),false);assert.equal(broken.rig.status(),'unavailable');
});
test('Missing K art remains owned by K and cannot fall through to Mike or a drawn replacement',()=>{
  const {r,n,rig,images}=setup({pendingK:true}),pose=attack(r,n,'jab',70),sample=rig.sample(n,pose,0);
  rig.ready();images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).forEach(im=>im.fail());
  const direct=recording({rasterOnly:true});assert.equal(rig(direct.ctx,'jab',1,1,70,sample),false);assert.equal(direct.draws.length,0);
  const bound=recording();assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(bound.ctx,n,600,396,70));
  assert.equal(bound.draws.length,0,'neither Mike nor another character can stand in for K');
  assert(bound.calls.some(([name,text])=>name==='fillText'&&/K.*(?:unavailable|loading)/i.test(text)),'visible K asset status');
});
test('A decoded K image with different dimensions is rejected before drawing',()=>{
  const {r,n,rig}=setup({dimensions:{[APPROVED.action.src]:[2015,920],[APPROVED.studio.src]:[1632,1023]}});
  assert.equal(rig.ready(),false);assert.equal(rig.status(),'unavailable');
  const pose=attack(r,n,'kick',110),sample=rig.sample(n,pose,0),{ctx,draws}=recording({rasterOnly:true});
  assert.equal(rig(ctx,'kick',1,1,110,sample),false);assert.equal(draws.length,0);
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
