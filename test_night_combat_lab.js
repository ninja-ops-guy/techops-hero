'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function fixture(){
 let current=null;const s={meta:{},clock:1100,inDialog:false};const r={S:s,performance:{now:()=>100},dlg:(title,body,options)=>{current={title,body,options};s.inDialog=true;},closeDlg:()=>{s.inDialog=false;},TechOpsNightInput:{reset(){},snapshot(k){return k;}}};r.globalThis=r;
 vm.runInNewContext(fs.readFileSync('night_combat_lab.js','utf8'),r);vm.runInNewContext(fs.readFileSync('night_progression.js','utf8'),r);
 const n={district:'downtown',street:1,x:600,y:396,w:22,h:34,hp:63,cash:25,kills:4,enemies:[],platforms:[],done:{}};s.nightMode=n;
 return {r,s,n,lab:r.TechOpsCombatLab,dialog:()=>current};
}
let count=0;function test(name,fn){fn();count++;console.log('PASS '+name);}
test('entry requires a safe street, no pending attack, and valid mode',()=>{const {n,lab}=fixture();n.enemies=[{x:700,alive:true}];assert.equal(lab.start('arena'),false);assert(!n._combatLab);n.enemies=[];n._nightCombat={attack:{}};assert.equal(lab.start('arena'),false);delete n._nightCombat;assert.equal(lab.start('invalid'),false);});
test('training uses baseline modifiers and cannot earn combat or clear rewards',()=>{const {n,r,lab}=fixture();assert(lab.start('training'));assert.equal(n._combatLab.mode,'training');assert.equal(n.enemies[0]._labDummy,true);assert.equal(r.TechOpsNightProgression.eligible(n),false);assert.equal(r.TechOpsNightProgression.defeat(n,n.enemies[0]),false);assert.equal(r.TechOpsNightProgression.clear(n),false);assert.equal(r.TechOpsNightProgression.modifiers(n).damage,1);});
test('checkpoint and exit restore street without practice health, kills or cash',()=>{const {n,lab}=fixture();assert(lab.start('arena'));n.hp=2;n.cash=500;n.kills=90;const checkpoint=lab.checkpointNight();assert.equal(checkpoint.hp,63);assert.equal(checkpoint.cash,25);assert.equal(checkpoint.kills,4);assert.equal(checkpoint._combatLab,undefined);assert(lab.leave());assert.equal(n.hp,63);assert.equal(n.cash,25);assert.equal(n.kills,4);assert.equal(n._combatLab,undefined);assert.equal(lab.leave(),false);});
test('arena finish is once-only and retry produces a fresh opponent',()=>{const {n,lab,dialog}=fixture();lab.start('arena');lab.finish(false);assert.match(dialog().title,/DEFEAT/);assert.equal(lab.finish(false),false);dialog().options.find(o=>o.t==='Fight again').f();assert.equal(n._combatLab.done,false);assert.equal(n.enemies[0].hp,90);assert(lab.leave());});
test('roster uses bounded distinct practice attributes and rejects invented actors',()=>{const {n,lab,r}=fixture();assert.equal(lab.start('arena','unknown'),false);assert(lab.start('arena','felicia'));assert.equal(r.TechOpsNightProgression.modifiers(n).speed,1.12);assert.equal(r.TechOpsNightProgression.modifiers(n).damage,1);assert(lab.leave());assert(lab.start('training','iona'));assert.equal(r.TechOpsNightProgression.modifiers(n).damage,1.08);assert(lab.leave());});
test('combat identity unlocks only Iona bicycle and selected arena opponent persists on retry',()=>{const {r,n,lab,dialog}=fixture();vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);lab.start('arena','iona','hunter');assert.equal(r.TechOpsNightCombat.actor(n),'iona');n.onGround=false;assert(r.TechOpsNightCombat.attack(n,{w:true},'kick'));assert.equal(n._nightCombat.attack.kind,'bicycle-kick');assert.equal(n.enemies[0].lunges,true);lab.finish(false);dialog().options.find(o=>o.t==='Fight again').f();assert.equal(n._combatLab.opponent,'hunter');assert.equal(n._combatLab.actor,'iona');lab.leave();});
test('entry refuses special modes without altering them',()=>{for(const marker of ['_sector04','_nightwalker','_livingWorld','_v736','drive']){const {n,lab}=fixture();n[marker]={};assert.equal(lab.start('arena'),false);assert(n[marker]);}});
test('street Focus, enemy timers and follow-up survive practice and independent checkpoint reads',()=>{
 for(const native of [false,true]){
  const {n,lab,r}=fixture();
  if(native)r.structuredClone=structuredClone;
  const foe={alive:true,x:1000,_nightCombat:{recoverUntil:1400,air:true}};
  n.enemies.push(foe);
  n._nightCombat={focus:58,time:900,follow:{enemy:foe}};
  assert(lab.start('training'));
  assert.equal(n._nightCombat,undefined);
  const saved=lab.checkpointNight();
  assert.equal(saved._nightCombat.focus,58);
  assert.equal(saved._nightCombat.follow.enemy,saved.enemies[0]);
  saved.enemies[0]._nightCombat.recoverUntil=0;
  saved._nightCombat.focus=0;
  n._nightCombat={focus:100};
  assert.equal(lab.checkpointNight()._nightCombat.focus,58);
  assert(lab.leave());
  assert.equal(n._nightCombat.focus,58);
  assert.equal(n.enemies[0]._nightCombat.recoverUntil,1400);
  assert.equal(n._nightCombat.follow.enemy,n.enemies[0]);
  assert.equal(lab.checkpointNight(),null);
 }
});
test('retries retain the chosen special, clear transient state and ignore stale result buttons',()=>{
 const {n,r,lab,dialog}=fixture();
 vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);
 assert(lab.start('arena','felicia','hunter'));
 n._combatLab.equipped={'felicia:1':'feliciaNotes'};
 n.hp=0;n._nightCombat={focus:95};n.jabAnim=30;n.flip=8;n.combo=4;
 lab.finish(false);
 const [leave,retry]=dialog().options.map(o=>o.f);
 assert(retry());
 assert.equal(r.TechOpsNightProgression.selected(n,1)[0],'feliciaNotes');
 assert.equal(r.TechOpsNightCombat.focus(n),0);
 assert.deepEqual([n.hp,n.jabAnim,n.flip,n.combo,n.enemies[0].hp],[100,0,0,0,120]);
 n.hp=32;
 assert.equal(retry(),false);
 assert.equal(leave(),false);
 assert.equal(n.hp,32);
 assert.equal(lab.checkpointNight().hp,63);
 lab.finish(true);
 r.closeDlg();
 lab.afterStep(n);
 assert.match(dialog().title,/VICTORY/);
 assert(lab.leave());
 assert.equal(n.hp,63);
 assert.equal(n._combatLab,undefined);
});
test('replacing the current world cannot expose or restore a different street',()=>{
 const {s,lab,dialog}=fixture();
 lab.start('arena');lab.finish(false);
 const retry=dialog().options[1].f;
 s.nightMode={district:'industrial',hp:8,_combatLab:{mode:'arena'}};
 assert.equal(lab.checkpointNight(),null);
 assert.equal(lab.leave(),false);
 assert.equal(retry(),false);
 assert.equal(s.nightMode.hp,8);
});
test('reset clears motion and stale actions and puts a stationary dummy in jab range',()=>{
 const {n,r,lab}=fixture();
 vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);
 assert(lab.start('training'));
 Object.assign(n,{x:5,y:199,vy:-4,jumps:2,dashT:2,face:-1,block:true,onGround:false});
 n._nightCombat={focus:90,attack:{kind:'air'}};
 assert(lab.resetTraining());
 assert.deepEqual([n.y,n.vy,n.jumps,n.dashT,n.onGround,n.block],[396,0,0,0,true,false]);
 const c=r.TechOpsNightCombat;
 assert(c.attack(n,{},'punch'));
 for(let i=0;i<8;i++)c.tick(n,.01,{});
 lab.afterStep(n);
 assert.equal(n._combatLab.damage,14);
 assert.equal(lab.finish(false),false);
});
test('campaign equipment and reward hooks stay outside practice, even on a KO',()=>{
 const {n,r,lab}=fixture();
 vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);
 r.v733={equipped(){throw Error('campaign equipment read');}};
 r.nmCheckClear=()=>assert.fail('campaign clearance during practice');
 r.TechOpsNightProgression.defeat=()=>assert.fail('campaign reward during practice');
 lab.start('arena','mike','hunter');
 n.x=660;n.enemies[0].hp=1;n.enemies[0].cash=[200,200];
 const c=r.TechOpsNightCombat;
 assert(c.attack(n,{},'kick'));
 for(let i=0;i<11;i++)c.tick(n,.01,{});
 assert.equal(n.enemies[0].alive,false);
 assert.equal(n.kills,4);assert.equal(n.cash,25);
 lab.afterStep(n);assert.equal(n._combatLab.won,true);
});
test('the left edge keeps punch available instead of opening Charger travel',()=>{
 const {n,r,lab}=fixture();
 delete r.TechOpsNightInput;
 for(const file of ['night_combat.js','night_combat_input.js'])vm.runInNewContext(fs.readFileSync(file,'utf8'),r);
 n.x=15;
 assert.equal(r.TechOpsNightInput.contextAction(),'charger');
 lab.start('training');n.x=15;
 assert.equal(r.TechOpsNightInput.contextAction(),null);
 assert(r.TechOpsNightInput.dispatch('punch'));
 assert(lab.leave());
 assert.equal(r.TechOpsNightInput.contextAction(),'charger');
});
test('a wall impact and landing in the same frame count as two contacts',()=>{
 const {r,n,lab}=fixture();
 vm.runInNewContext(fs.readFileSync('night_combat.js','utf8'),r);
 assert(lab.start('training'));
 const combat=r.TechOpsNightCombat,enemy=n.enemies[0];
 combat.stepEnemy(n,enemy,0);
 Object.assign(enemy,{x:0,y:396});
 Object.assign(enemy._nightCombat,{air:true,locked:true,vx:-2,vy:5});
 combat.stepEnemy(n,enemy,.016);
 lab.afterStep(n);
 assert.deepEqual([n._combatLab.hits,n._combatLab.damage],[2,16]);
});
test('a finished run, knockout or social scene cannot enter the lab',()=>{
 for(const invalid of [{district:'waldo'},{hp:0},{_nightSettled:true}]){
  const {n,lab}=fixture();
  Object.assign(n,invalid);
  assert.equal(lab.start('training'),false);
  assert.equal(lab.checkpointNight(),null);
  assert.equal(n._combatLab,undefined);
 }
});
console.log(JSON.stringify({suite:'night-combat-lab',checks:count}));
