'use strict';
// Canvas traces exercise the same actor dispatch and combat clock as Practice.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
let calm=false;
const r={
  TO_FELICIA:'felicia-profile',
  Image:class {
    set src(src){this.source=src;this.complete=true;this.naturalWidth=768;}
  },
  matchMedia:()=>({get matches(){return calm;}})
};
for(const file of ['night_combat.js','night_move_atlas.js','night_move_visuals.js','night_k_fighter.js','night_reference_visuals.js']){
  vm.runInNewContext(fs.readFileSync(file,'utf8'),r);
}
function actor(id){
  return {district:'industrial',_combatLab:{actor:id},enemies:[],w:22,h:34,
    face:1,hp:100,onGround:true,_nightCombat:{time:0}};
}
function render(n,time,now=999){
  n._nightCombat.time=time;
  const before=JSON.stringify(n),calls=[];
  const ctx=new Proxy({globalAlpha:1},{
    get:(obj,key)=>key in obj?obj[key]:(...args)=>calls.push([key,...args]),
    set:(obj,key,v)=>{obj[key]=v;calls.push([key,v]);return true;}
  });
  assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,200,300,now));
  assert.equal(JSON.stringify(n),before,'render must leave combat and movement unchanged');
  assert(calls.flat().every(x=>typeof x!=='number'||Number.isFinite(x)));
  assert.equal(calls.filter(x=>x[0]==='save').length,calls.filter(x=>x[0]==='restore').length);
  const base=calls.findIndex(([op,x,y])=>op==='translate'&&x===211&&y===334);
  assert(base>=0,'anchor at the actual feet');
  return calls.slice(base);
}
// Isolate hands and feet so ambient motion or a painted trail cannot make
// two identical limbs appear to be different poses.
const joints=calls=>calls.filter(([op,x,y,w,h])=>op==='ellipse'&&h===6&&(w===6||w===10));
const spin=calls=>calls.some(([op,a])=>op==='rotate'&&Math.abs(a)>3);
let attacks=0;
for(const id of ['k','felicia']){
  const n=actor(id),c=n._nightCombat,idle=render(n,0);
  if(id==='k'){
    assert(idle.some(([op,v])=>op==='fillText'&&v==='K'));
    assert.equal(idle.filter(([op,v])=>op==='fillStyle'&&v==='#efdfc6').length,2,'both clear lenses');
  }else{
    assert(idle.some(([op,im,x,y,w,h])=>op==='drawImage'&&im.source===r.TO_FELICIA&&w<128&&h<128),
      'only Felicia’s own profile is taken from the old static cell');
  }
  n.vx=4;
  assert.notDeepEqual(joints(render(n,0)),joints(render(n,116)));
  n.vx=0;n.onGround=false;n.vy=-8;
  const up=joints(render(n,120));n.vy=8;
  assert.notDeepEqual(up,joints(render(n,240)));
  n.flip=8;
  assert(spin(render(n,250)));
  calm=true;
  assert(!spin(render(n,250)),'reduced motion suppresses full rotations');
  calm=false;
  n.onGround=true;n.flip=0;n.vy=0;
  r.TechOpsNightCombat.landed(n,9);
  assert.notDeepEqual(joints(render(n,320)),joints(idle),'compress on landing');
  n.hp=0;render(n,650);
  const down=render(n,900);n.hp=100;
  assert.deepEqual(render(n,900),down,'rise starts from the down pose');
  assert.notDeepEqual(render(n,1050),down);
  c.grab={at:1150};
  const grip=joints(render(n,1300));c.grab=null;
  for(const kind of ['throw','throw-up','throw-down']){
    c.attack={kind,at:1300,duration:270,face:-1};
    assert.notDeepEqual(joints(render(n,1300)),grip,'immediate '+kind+' release');
    assert.deepEqual(joints(render(n,1570)),joints(render(actor(id),1570)),'throw recovery');
  }
  for(const [kind,move] of Object.entries(r.TechOpsNightCombat.MOVES)){
    if(move.actor&&move.actor!==id)continue;
    const p=actor(id);p.onGround=!kind.startsWith('air')&&!move.playerAirOnly;
    p._nightCombat.attack={kind,at:0,face:-1,windup:move.windup,duration:move.recovery};
    const load=render(p,move.windup/2),hit=render(p,move.windup);
    assert(hit.some(([op,x])=>op==='scale'&&x===-1),'locked facing for '+kind);
    assert.deepEqual(render(p,move.windup,98765),hit,'frozen combat clock for '+kind);
    assert.notDeepEqual(joints(load),joints(hit),kind+' contact');
    assert.notDeepEqual(joints(render(p,move.recovery-1)),joints(hit),kind+' recovery');
    const feet=joints(hit).filter(x=>x[3]===10);
    if(p.onGround)assert(feet.some(x=>x[2]===-6),'support foot at '+kind);
    if(kind==='rising-kick'||kind==='felicia-precision')assert(feet.some(x=>x[2]<-65),'high extension');
    if(kind==='uppercut'||kind==='k-rise')assert(joints(hit).some(x=>x[3]===6&&x[2]<-85),'lift through contact');
    if(kind==='felicia-notes'){
      const [a,b,d]=move.contacts.map(t=>joints(render(p,t)));
      assert.notDeepEqual(a,b,'draw the bow in the opposite direction');
      assert.deepEqual(a,d,'return stroke on the final release');
    }
    attacks++;
  }
}
console.log(JSON.stringify({suite:'lab-poses',actors:2,attacks,failed:0}));
