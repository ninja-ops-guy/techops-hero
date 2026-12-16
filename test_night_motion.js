'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const media={matches:false};
const root={
  matchMedia:()=>media,
  Image:class {set src(value){this.source=value;this.complete=true;this.naturalWidth=704;}}
};
for(const file of ['night_combat.js','night_move_atlas.js','night_move_visuals.js','night_reference_visuals.js'])
  vm.runInNewContext(fs.readFileSync(file,'utf8'),root);
const moves=root.TechOpsNightMoves,combat=root.TechOpsNightCombat;
function fighter(){
  return {x:650,y:396,w:22,h:34,hp:100,dashT:0,onGround:true,face:1,district:'industrial',enemies:[],
    _nightCombat:{time:0,stunUntil:0,fx:[],events:[]}};
}
function attack(n,kind){
  const move=combat.MOVES[kind];
  return n._nightCombat.attack={kind,at:0,face:-1,windup:move.windup,duration:move.recovery};
}
function render(n,wallTime=500){
  const ops=[],ctx={globalAlpha:1};
  for(const name of ['save','restore','scale','translate','rotate','beginPath','ellipse','moveTo','quadraticCurveTo','fill','drawImage'])
    ctx[name]=(...args)=>ops.push([name,...args]);
  const before=JSON.stringify(n);
  assert.equal(root.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,80,110,wallTime),true);
  assert.equal(JSON.stringify(n),before,'choreography never writes physics or saves');
  assert.equal(ops.filter(op=>op[0]==='save').length,ops.filter(op=>op[0]==='restore').length);
  for(const op of ops)for(const x of op)if(typeof x==='number')assert(Number.isFinite(x));
  return ops;
}
{
  const n=fighter(),c=n._nightCombat;
  const a=attack(n,'rising-kick');
  c.time=55;assert(moves.motion(n).load>.99);assert.equal(moves.motion(n).face,-1);
  const wind=render(n);
  c.time=110;assert.equal(moves.motion(n).strike,1);
  assert.equal(moves.motion(n).impact,0,'no contact feedback on a miss');
  a.connected=true;assert.equal(moves.motion(n).impact,1);
  const hit=render(n);assert.notDeepEqual(hit,wind);
  assert.deepEqual(hit,render(n,91000),'repaint while paused preserves the contact frame');
  assert(hit.some(op=>op[0]==='quadraticCurveTo'));
  assert.equal(hit.filter(op=>op[0]==='drawImage').length,1);
  assert.deepEqual(render({...n,w:0,h:0}),[],'skip the hidden v737 actor pass');
  c.time=319;assert(moves.motion(n).recover>.99);assert.equal(moves.motion(n).strike,0);
}
{
  const n=fighter(),c=n._nightCombat;
  const a=attack(n,'bicycle-kick');n.onGround=false;
  for(const [i,t] of combat.MOVES[a.kind].contacts.entries()){
    c.time=t;a.contactIndex=i+1;
    assert.equal(moves.motion(n).strike,1);assert.equal(moves.motion(n).contact,i);
  }
  a.finished=true;a.contactIndex=1;
  assert.equal(moves.motion(n).strike,0,'no phantom kick after an early cap');
  assert.equal(moves.motion(n).contact,0);
  assert(!render(n).some(op=>op[0]==='quadraticCurveTo'));
}
{
  const n=fighter();n.onGround=false;n.vy=-5;
  const silhouettes=new Set();
  for(const flip of [15,9,4,1]){
    n.flip=flip;
    const frame=render(n),cell=frame.find(op=>op[0]==='drawImage');
    assert(frame.some(op=>op[0]==='rotate'));
    silhouettes.add(cell.slice(2,4).join(','));
  }
  assert.equal(silhouettes.size,4,'takeoff, tuck, extension, unroll');
  media.matches=true;
  assert(!render(n).some(op=>['rotate','quadraticCurveTo'].includes(op[0])));
  media.matches=false;
  attack(n,'air');assert.equal(moves.motion(n).spin,0,'strike takes over a flip');
  n.onGround=true;n.flip=0;delete n._nightCombat.attack;
  combat.landed(n,6);n._nightCombat.time+=70;
  assert(moves.motion(n).landing>.99);assert(render(n).some(op=>op[0]==='drawImage'));
  n._nightCombat=fighter()._nightCombat;assert.equal(moves.motion(n).landing,0);
}
for(const flags of [{_sector04:true},{_v736:true},{district:'waldo'},{drive:true}]){
  assert.equal(moves.motion({...fighter(),...flags}),null);
}
console.log('Night motion timing, recovery, visible passes, flip silhouettes and accessibility: PASS');
