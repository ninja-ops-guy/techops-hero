'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
const sprites={
 'felicia-base.png':[1536,1024], 'felicia-core-r1.png':[1536,1024], 'felicia-grapple-candidate.png':[1254,1254],
 'felicia-rise-r1.png':[1536,280], 'felicia-support-ground-r3.png':[1536,1120], 'felicia-support-air-r3.png':[1536,1120]};
const expected={
 'felicia-rise-r1.png':'9ed25d1949f2c8fb1c08976ec9cb06581f1a6e61ae8a8b8e5be1742fb1d9fd91',
 'felicia-support-ground-r3.png':'ffc0dbec9700de7c493598945df14aee14257739d5937f561eb7412b4b440027',
 'felicia-support-air-r3.png':'c6b319a51757d84bc7c9f62f4455766a47d471c4d1de180434a9ec7ae55f6fc7'};
for(const [file,hash] of Object.entries(expected)){
 const b=fs.readFileSync('assets/felicia-rig/'+file);
 assert.equal(crypto.createHash('sha256').update(b).digest('hex'),hash);
 assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],sprites[file]);
}
const unavailable=new Set();
const r={console,Image:class {
 set src(src){this.srcValue=src;this.name=src.split('/').pop();[this.naturalWidth,this.naturalHeight]=sprites[this.name];}
 get complete(){return !unavailable.has(this.name);}
 },matchMedia:()=>({matches:false})};
r.globalThis=r;
for(const file of ['night_combat.js','night_felicia_rig_visuals.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),r);
const v=r.TechOpsFeliciaRigVisuals;
const n={district:'industrial',_combatLab:{actor:'felicia'},x:650,y:396,w:22,h:34,face:1,hp:100,onGround:true,enemies:[],_nightCombat:{time:1000}};
r.S={nightMode:n};r.TechOpsCombatLab={ROSTER:{mike:true,k:true,iona:true,felicia:true}};
const c=n._nightCombat;c.events=[];c.fx=[];
let draws=0;
function check(set,index,kind,face){
 const f=v.frame(n);assert.deepEqual([f.set,f.index,f.kind,f.face],[set,index,kind,face]);
 const calls=[],before=JSON.stringify(n);
 const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>k in o?o[k]:(...args)=>calls.push([k,...args]),set:(o,k,x)=>{o[k]=x;return true;}});
 assert(v.draw(ctx,n,n.x,n.y,0));
 assert.equal(JSON.stringify(n),before,'renderer changes combat state');
 const blits=calls.filter(x=>x[0]==='drawImage');assert.equal(blits.length,1,'one drawn cel');
 const [,im,sx,sy,sw,sh,dx,dy,dw,dh]=blits[0];
 if(set==='rise'||set.startsWith('support')){
  assert.deepEqual([sx,sy,sw,sh],[index%4*384,Math.floor(index/4)*280,384,280]);
  assert([dx,dy,dw,dh].every((v,i)=>Math.abs(v-[-200*84/231,-270*84/231,384*84/231,280*84/231][i])<1e-9));
 }
 assert(calls.some(([op,a,b])=>op==='scale'&&a===face&&b===1));
 assert(calls.flat().every(x=>typeof x!=='number'||Number.isFinite(x)));
 assert.equal(calls.filter(x=>x[0]==='save').length,calls.filter(x=>x[0]==='restore').length);
 draws++;
}
assert(v.warm());
for(const face of [-1,1]){
 n.face=face;n.onGround=true;
 for(const [age,index] of [[0,0],[54,0],[55,1],[109,1],[110,2],[208,2],[209,3],[329,3]]){
  c.attack={kind:'felicia-rise',at:1000,windup:110,duration:330,face};c.time=1000+age;check('rise',index,'felicia-rise',face);
 }
 delete c.attack;
 for(const air of [false,true]){
  n.onGround=!air;c.grab={at:1000,air,enemy:{alive:true}};
  for(const [age,index] of [[0,0],[39,0],[40,1],[79,1],[80,2],[119,2],[120,3],[839,3]]){
   c.time=1000+age;check(air?'supportAir':'supportGround',index,'grab',face);
  }
  delete c.grab;
  for(const [kind,first] of [['throw',4],['throw-up',7],['throw-down',10]]){
   c.attack={kind,at:1000,duration:270,face};
   for(const [age,index] of [[0,first],[44,first],[45,first+1],[104,first+1],[105,first+2],[179,first+2],[180,13],[224,13],[225,14],[269,14]]){
    c.time=1000+age;check(air?'supportAir':'supportGround',index,kind,face);
   }
  }
  delete c.attack;
 }
}
n.onGround=true;n.face=1;c.time=1100;c.grab={at:1000,air:false,enemy:{alive:true}};
unavailable.add('felicia-support-ground-r3.png');assert(!v.warm());
const fallback=[];const ctx=new Proxy({},{get:(o,k)=>k in o?o[k]:(...args)=>fallback.push([k,...args]),set:(o,k,x)=>{o[k]=x;return true;}});
assert(v.draw(ctx,n,n.x,n.y,0));assert.equal(fallback.find(a=>a[0]==='drawImage')[1].name,'felicia-grapple-candidate.png');
unavailable.clear();delete c.grab;
// Target presentation acts only on the actual held target and never mutates state.
function rect(e){const size=Math.max(58,Math.round(e.h*1.7));return {size,x:Math.round(e.x-(n.cam||0)+e.w/2-size/2),y:Math.round(e.y+e.h-size+6)};}
let contactChecks=0;
for(const [kind,w,h] of [['thug',24,30],['guard',27,33],['guard',26,34],['skimmer',22,28],['hunter',27,35],['hunter',26,34]]){
 for(const face of [-1,1])for(const air of [false,true]){
  n.face=face;n.onGround=!air;n.cam=204.25;
  const e={kind,w,h,x:n.x+(face>0?n.w+3:-w-3),y:n.y+n.h-h,alive:true,_nightCombat:{id:42,held:true,air}};
  const other={...e,_nightCombat:{id:43,held:false}};n.enemies=[e,other];c.grab={at:1000,air,enemy:e};c.events=[];delete c.attack;
  for(const age of [0,40,60,80,120,600]){
   c.time=1000+age;const before=JSON.stringify(n),pose=v.targetPresentation(n,e,rect(e));
   assert(pose&&pose.phase==='held');assert.equal(pose.weight,Math.min(1,Math.max(0,(age-40)/40)));
   assert(Math.abs(pose.dx)<=36&&Math.abs(pose.dy)<=30);
   assert.equal(v.targetPresentation(n,other,rect(other)),null);
   assert.equal(JSON.stringify(n),before);contactChecks++;
  }
  const held=v.targetPresentation(n,e,rect(e));delete c.grab;e._nightCombat.held=false;
  c.attack={kind:'throw-up',at:c.time,face};c.events=[{type:'throw',targetId:42,time:c.time}];
  const released=v.targetPresentation(n,e,rect(e));
  assert.equal(released.phase,'release');assert.equal(released.dx,held.dx);assert.equal(released.dy,held.dy);
  c.time+=32;assert.equal(v.targetPresentation(n,e,rect(e)).dy,held.dy*.5);
  c.time+=32;assert.equal(v.targetPresentation(n,e,rect(e)),null);
 }
}
delete c.grab;delete c.attack;
// Exercise the exact hidden-player condition from v737: actual dimensions
// are available only in the synchronous anchor scope; the actor stays hidden.
n.face=1;n.onGround=true;n.w=22;n.h=34;c.time=1120;
const target={kind:'guard',w:26,h:34,x:n.x+25,y:n.y,alive:true,_nightCombat:{id:50,held:true}};
c.grab={at:1000,air:false,enemy:target};n.enemies=[target];
const expectedPose=v.targetPresentation(n,target,rect(target));
v.withTargetAnchor(n,()=>{
 n.w=0;n.h=0;
 try{assert.equal(v.frame(n),null,'no duplicate player inside hidden pass');
  const pose=v.targetPresentation(n,target,rect(target));
  assert.equal(pose.dx,expectedPose.dx);assert.equal(pose.dy,expectedPose.dy);
  assert.equal(pose.anchor.x,expectedPose.anchor.x);assert.equal(pose.anchor.y,expectedPose.anchor.y);
 }finally{n.w=22;n.h=34;}
});
n.w=0;n.h=0;assert.equal(v.targetPresentation(n,target,rect(target)),null,'no stale scope outside wrapper');n.w=22;n.h=34;
assert.throws(()=>v.withTargetAnchor(n,()=>{throw Error('draw failure');}),/draw failure/);
n.w=0;n.h=0;assert.equal(v.targetPresentation(n,target,rect(target)),null,'throw clears scoped anchor');n.w=22;n.h=34;
delete c.grab;
for(const actor of ['mike','k','iona']){n._combatLab.actor=actor;assert.equal(v.frame(n),null);}
console.log(JSON.stringify({suite:'felicia-r3-canvas-contract',draws,contactChecks,checks:['asset hashes and dimensions','both facings','ground and airborne','all exposure boundaries','one draw','anchor and mirroring','read-only render','old atlas fallback','actor isolation','held-target presentation and release decay','v737 scoped hidden-player anchor'],status:'PASS'}));
