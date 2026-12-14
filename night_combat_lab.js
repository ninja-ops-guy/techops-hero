/* Offline practice on the production Night Walker simulation. No campaign rewards. */
(function(root){
'use strict';
// A checkpoint belongs to the Night world that entered the lab. Replacing
// the world (e.g. loading a save) must never resurrect another run's street.
const streets=new WeakMap();
const sessions=new WeakMap();
const DRILLS=[
 {id:'contact',title:'Land a light attack',help:'Walk close to the target and face it. Press E / PUNCH. A swing that misses does not count.'},
 {id:'rhythm',title:'Connect a timed combo',help:'Land a light attack, then press PUNCH again after roughly a third of a second. Follow the gold timing bar rather than mashing.'},
 {id:'launcher',title:'Launch the target',help:'Hold UP and press PUNCH or KICK while grounded. You can then jump and follow with an aerial attack.'},
 {id:'throw',title:'Grab and throw',help:'Get close. Press G / MORE → GRAB, release direction, then aim LEFT, RIGHT, UP or DOWN to throw. The throw must connect.'},
 {id:'slide',title:'Cancel a slide',help:'On the ground, hold DOWN and press DASH (Shift). After the slide starts, press JUMP or PUNCH to cancel it. An immediate press is too early.'},
 {id:'special',title:'Land a character special',help:'Practice focus is filled for this drill. Press H / SPECIAL 1 near the target. Use Character skills and moves to read or change your equipped move. A cast alone does not count.'}
];
function lessons(){if(!active(world())||world()._combatLab.mode!=='training'||world()._combatLab.actor==='waldo')return false;return dialog('GUIDED COMBAT PRACTICE','Choose a drill or start with contact. These exercises use real combat and do not grant XP or unlocks.',DRILLS.map((d,i)=>({t:(i+1)+'. '+d.title,f:()=>beginDrill(i)})).concat({t:'Back',f:sessionMenu}));}
function beginDrill(index){if(!active(world())||world()._combatLab.mode!=='training'||world()._combatLab.actor==='waldo'||!Number.isInteger(index)||!DRILLS[index])return false;resetTraining();const n=world();n._combatLab.coach={index,complete:false,feedback:''};root.TechOpsNightCombat.state(n).focus=index===5?100:0;dialog('DRILL '+(index+1)+' / '+DRILLS.length+' · '+DRILLS[index].title,DRILLS[index].help+'<br><br>The target and your position are reset for this exercise.',[{t:'Begin drill',f:close},{t:'Choose another drill',f:lessons}]);return true;}
function stopDrill(){if(!active(world()))return false;delete world()._combatLab.coach;close();return true;}
function onCombatEvent(n,e){if(!active(n)||n._combatLab.mode!=='training'||game().inDialog||game().paused||root.document?.hidden)return;
 const lab=n._combatLab;
 // A thrown target can hit a wall and land on the same simulation step.
 // Count each confirmed hit even if only one frame was rendered.
 if(e.damage>0)lab.hits++;
 const coach=lab.coach;if(!coach||coach.complete)return;const c=n._nightCombat,hit=e.damage>0&&!e.guarded;const success=[hit&&['jab','cross'].includes(e.type),hit&&!!c.attack?.beat,hit&&['uppercut','launcher','rising-kick','kick'].includes(e.type),hit&&e.type==='throw',e.type==='slide-cancel',hit&&!!root.TechOpsNightCombat.MOVES[e.type]?.focus][coach.index];if(success)coach.complete=true;else if(['whiff','grab-miss'].includes(e.type))coach.feedback='Missed · move closer and face the target.';}
function coachStep(n){const coach=n._combatLab.coach;if(!coach)return;const d=DRILLS[coach.index];if(coach.complete){const options=[];if(coach.index+1<DRILLS.length)options.push({t:'Next drill',f:()=>beginDrill(coach.index+1)});options.push({t:'Repeat this drill',f:()=>beginDrill(coach.index)},{t:'Choose a drill',f:lessons},{t:'Return to free practice',f:stopDrill});dialog('DRILL COMPLETE · '+d.title,'Confirmed through actual combat. '+(coach.index===5?'Try your other equipped special or return to the drill menu.':'Continue when you are ready.'),options);}else{n.msg='DRILL '+(coach.index+1)+'/'+DRILLS.length+' · '+d.title+(coach.feedback?' · '+coach.feedback:' · C for help');n.msgT=(root.performance?.now()||0)+1000;}}

const ROSTER=Object.freeze({mike:{name:'Mike',speed:1,damage:1},k:{name:'K',speed:1,damage:1},iona:{name:'Iona',speed:1,damage:1.08},felicia:{name:'Felicia',speed:1.12,damage:1}});
// The four-fighter production contract is unchanged. Waldo is visible only in
// the explicit offline prototype; loading this file alone cannot enable him.
const WALDO_PROFILE=Object.freeze({name:'Waldo',speed:.95,damage:1});
const WALDO_SPECIALS=Object.freeze(['waldoGoodDogs','waldoGJ']);
let extendedRoster=null,extendedProfile=null;
function roster(){
 const w=root.TechOpsWaldoPrototype;
 if(w?.enabled!==true)return ROSTER;
 const profile=w.PROFILE||WALDO_PROFILE;
 if(!extendedRoster||extendedProfile!==profile){extendedProfile=profile;extendedRoster=Object.freeze({...ROSTER,waldo:Object.freeze({...WALDO_PROFILE,...profile})});}
 return extendedRoster;
}
function validWaldoSpecial(id){return root.TechOpsWaldoPrototype?.enabled===true&&WALDO_SPECIALS.includes(id);}
function clearWaldo(n){if(n?._combatLab?.actor==='waldo')root.TechOpsWaldoPrototype?.cleanup?.(n);}
function bindWaldo(n,id){try{return root.TechOpsWaldoPrototype?.bind(n,id)===true;}catch(_){return false;}}
const OPPONENTS=Object.freeze({guard:{name:'Guard',hp:90,spd:1,dmg:8,tint:'#ffb347',blocks:true},skimmer:{name:'Skimmer',hp:70,spd:1.55,dmg:9,tint:'#67e8f9',dashes:true},hunter:{name:'Hunter',hp:120,spd:1.2,dmg:12,tint:'#ff6b81',lunges:true}});
const game=()=>typeof S!=='undefined'?S:root.S;
const world=()=>game()?.nightMode;
const active=n=>!!(n&&n===world()&&n._combatLab);
// Binding a prototype requires the real Lab entry's preserved street, not a
// copied or fabricated marker on an arbitrary current Night world.
const owns=n=>active(n)&&streets.has(n)&&sessions.get(n)===n._combatLab;
function clone(n){
 // Preserve Focus, enemy reactions and timers. A live follow-up points into
 // the enemy array, so re-link it on engines without structuredClone.
 if(root.structuredClone)return root.structuredClone(n);
 const copy=JSON.parse(JSON.stringify(n));
 if(n._nightCombat?.follow){
  const slot=n.enemies.indexOf(n._nightCombat.follow.enemy);
  copy._nightCombat.follow=slot<0?null:{...copy._nightCombat.follow,enemy:copy.enemies[slot]};
 }
 return copy;
}
function checkpointNight(){
 const n=world(),saved=active(n)&&streets.get(n);
 return saved?clone(saved):null;
}
function close(){if(root.closeDlg)root.closeDlg();}
function dialog(title,body,options){
 const n=world(),lab=n?._combatLab;
 // A delayed click from the previous result must not replace a new match.
 return root.dlg(title,body,options.map(({t,f})=>({t,f:()=>world()===n&&n?._combatLab===lab&&f()})));
}
function menu(back){
 if(active(world()))return sessionMenu();
 return dialog('COMBAT LAB · OFFLINE','Learn a combo in Training or face an AI opponent in Arena. Your street is paused. Practice awards no cash or XP.',[
  {t:'Training — stationary target',f:()=>chooseActor('training')},{t:'Arena — fight an AI opponent',f:()=>chooseActor('arena')},{t:'Back',f:typeof back==='function'?back:close}]);
}
function chooseActor(mode){
 if(!['training','arena'].includes(mode))return false;
 const text=root.TechOpsWaldoPrototype?.enabled===true?
  'Mike, K, Iona and Felicia retain two equipped specials and their passive. Waldo chooses one full-bar special before the session. H / Special 1 activates it; Special 2 is unused.':
  'Each fighter has two equipped specials and a passive skill. Press H or Y, or tap MORE → SPECIAL 1 or 2. In Training, you can refill Focus from the menu. In Arena, earn Focus by landing hits.';
 return dialog('CHOOSE A FIGHTER',text,Object.keys(roster()).map(id=>({t:roster()[id].name,f:()=>id==='waldo'?chooseSpecial(mode):mode==='arena'?chooseOpponent(id):start(mode,id)})).concat({t:'Back',f:()=>menu()}));
}
function chooseSpecial(mode){
 if(!['training','arena'].includes(mode)||root.TechOpsWaldoPrototype?.enabled!==true)return false;
 return dialog('WALDO · CHOOSE ONE SPECIAL','Choose before entering practice. The choice stays locked through target resets and Arena retries. Both options cost one full Focus bar. Use H / Special 1; Special 2 is unused.',[
  {t:'Good Dogs — 30 seconds of coordinated heavy-hit follow-ups',f:()=>mode==='arena'?chooseOpponent('waldo','waldoGoodDogs'):start('training','waldo','guard','waldoGoodDogs')},
  {t:'G & J — choreographed dual-pistol finisher',f:()=>mode==='arena'?chooseOpponent('waldo','waldoGJ'):start('training','waldo','guard','waldoGJ')},
  {t:'Back',f:()=>chooseActor(mode)}]);
}
function chooseOpponent(actor,preselectedSpecial){
 if(!Object.hasOwn(roster(),actor)||actor==='waldo'&&!validWaldoSpecial(preselectedSpecial))return false;
 return dialog('CHOOSE AN OPPONENT','Guard can block your attacks. Skimmer dashes. Hunter lunges. Choose an opponent to start the fight.',Object.keys(OPPONENTS).map(id=>({t:OPPONENTS[id].name,f:()=>start('arena',actor,id,preselectedSpecial)})).concat({t:'Back',f:()=>actor==='waldo'?chooseSpecial('arena'):chooseActor('arena')}));
}
function modifiers(n){const p=roster()[n?._combatLab?.actor]||ROSTER.mike;return {damage:p.damage,speed:p.speed,jumps:2,recovery:1,combo:0,dash:1,air:1};}
function makeEnemy(kind,opponent='guard'){const p=kind==='training'?{name:'Practice target',hp:100000,spd:0,dmg:0,tint:'#7edbcc'}:OPPONENTS[opponent];if(!p)throw Error('Unknown opponent');return {name:p.name,kind:kind==='training'?'guard':opponent,x:720,y:396,w:26,h:34,hp:p.hp,maxHp:p.hp,spd:p.spd,dmg:p.dmg,tint:p.tint,blocks:!!p.blocks,dashes:!!p.dashes,lunges:!!p.lunges,cash:[0,0],vx:0,windup:0,hitT:0,kb:0,launch:0,down:0,alive:true,cd:0,_labDummy:kind==='training'};}
function canVisit(n){
 return !!n && n===world() && n.district!=='waldo' && !n._nightSettled && n.hp>0 &&
   !n.drive && !n._v736 && !n._sector04 && !n._nightwalker && !n._livingWorld && !n._combatLab;
}
function start(mode,actor='mike',opponent='guard',preselectedSpecial){
 const n=world();if(!canVisit(n)||!['training','arena'].includes(mode)||!Object.hasOwn(roster(),actor)||!Object.hasOwn(OPPONENTS,opponent)||actor==='waldo'&&!validWaldoSpecial(preselectedSpecial))return false;
 if((n.enemies||[]).some(e=>e.alive&&Math.abs(e.x-n.x)<260)||n._nightCombat?.attack||n._nightCombat?.grab){dialog('FIND A SAFE PLACE','Move away from nearby enemies and finish your current action before entering practice.',[{t:'Back',f:()=>menu()}]);return false;}
 try{streets.set(n,clone(n));}catch(_){dialog('PRACTICE UNAVAILABLE','The street could not be preserved. Nothing has changed.',[{t:'Back',f:()=>menu()}]);return false;}
 return setup(n,mode,actor,opponent,undefined,preselectedSpecial);
}
function resetFighter(n,x){
 clearWaldo(n);
 delete n._fieldFeel;
 delete n._nightCombat;
 Object.assign(n,{x,y:396,vx:0,vy:0,w:22,h:34,face:1,onGround:true,jumps:0,
  hp:100,ifr:0,hitStop:0,dashT:0,dashCD:0,jHeld:false,block:false,flip:0,
  combo:0,comboT:0,lastJab:0,jabAnim:0,jabStage:0,perfectT:0});
 root.TechOpsNightInput?.reset();
}
function setup(n,mode,actor,opponent,equipped,preselectedSpecial){
 const target=makeEnemy(mode,opponent);
 n._combatLab={mode,actor,opponent,done:false,damage:0,hits:0,targetHP:target.hp};
 sessions.set(n,n._combatLab);
 if(actor==='waldo')Object.defineProperty(n._combatLab,'preselectedSpecial',{value:preselectedSpecial,enumerable:true});
 if(equipped)n._combatLab.equipped={...equipped};
 Object.assign(n,{district:'industrial',street:1,cam:0,clear:false,platforms:[],enemies:[target]});
 resetFighter(n,mode==='training'?650:500);
 if(actor==='waldo'&&!bindWaldo(n,preselectedSpecial)){leave();return false;}
 n.msg=roster()[actor].name.toUpperCase()+' · '+(mode==='training'?'TRAINING · Practice combos':'ARENA · Defeat the '+OPPONENTS[opponent].name)+' · Menu [C]';
 n.msgT=(root.performance?.now()||0)+5000;
 close();
 return true;
}
function leave(){
 const n=world(),saved=active(n)&&streets.get(n);
 if(!saved)return false;
 clearWaldo(n);
 root.TechOpsNightInput?.reset();
 streets.delete(n);
 sessions.delete(n);
 Object.keys(n).forEach(k=>delete n[k]);
 Object.assign(n,saved);
 close();
 return true;
}
function resetTraining(){
 const n=world();
 if(!active(n)||n._combatLab.mode!=='training')return false;
 resetFighter(n,650);
 if(n._combatLab.actor==='waldo'&&!bindWaldo(n,n._combatLab.preselectedSpecial)){leave();return false;}
 n.enemies=[makeEnemy('training')];
 Object.assign(n._combatLab,{damage:0,hits:0,targetHP:n.enemies[0].hp});
 delete n._combatLab.coach;
 n.msg='TRAINING · Positions and health reset';
 n.msgT=(root.performance?.now()||0)+3000;
 close();
 return true;
}
function sessionMenu(){if(!active(world()))return false;const lab=world()._combatLab;if(lab.done)return results(lab);const options=[{t:'Resume practice',f:close}];if(lab.mode==='training'&&lab.actor!=='waldo')options.push({t:'Guided combat drills',f:lessons});if(lab.coach)options.push({t:'Current drill instructions',f:()=>dialog(DRILLS[lab.coach.index].title,DRILLS[lab.coach.index].help,[{t:'Resume drill',f:close},{t:'Restart drill',f:()=>beginDrill(lab.coach.index)},{t:'Stop guided drill',f:stopDrill}])});if(lab.mode==='training')options.push({t:'Reset target and health',f:resetTraining});if(root.TechOpsNightProgression)options.push({t:'Character skills and moves',f:()=>root.TechOpsNightProgression.characterMoves(lab.actor,sessionMenu)});if(lab.mode==='training')options.push({t:'Refill practice focus',f:()=>{root.TechOpsNightCombat.state(world()).focus=100;close();}});options.push({t:'Return to the street',f:leave});return dialog('COMBAT LAB · '+lab.mode.toUpperCase(),roster()[lab.actor].name+' · '+(lab.mode==='training'?lab.damage+' damage · '+lab.hits+' contacts.<br><br>':'')+'Practice is offline. Tap the menu or press C for options. Your street health, position and rewards will be restored when you leave.',options);}
function results(lab){
 return dialog(lab.won?'ARENA · VICTORY':'ARENA · DEFEAT',
  roster()[lab.actor].name+' vs. '+OPPONENTS[lab.opponent].name+'. Your street progress is unchanged.',[
   {t:'Return to the street',f:leave},
   // Keep the original checkpoint and practice loadout through each retry.
   {t:'Fight again',f:()=>setup(world(),'arena',lab.actor,lab.opponent,lab.equipped,lab.preselectedSpecial)}
  ]);
}
function finish(won){
 const n=world();
 if(!active(n)||n._combatLab.mode!=='arena'||n._combatLab.done)return false;
 const lab=n._combatLab;
 clearWaldo(n);
 lab.done=true;
 lab.won=!!won;
 n.hp=Math.max(1,n.hp);
 return results(lab);
}
function afterStep(n){
 if(!active(n)||game().inDialog||game().paused||root.document?.hidden)return;
 const lab=n._combatLab;
 if(lab.mode==='arena'){
  if(lab.done)return results(lab);
  if(n.enemies.every(e=>!e.alive))return finish(true);
 }else if(lab.mode==='training'){
  const e=n.enemies[0];
  if(e&&e.hp<lab.targetHP){
   lab.damage+=lab.targetHP-e.hp;
   lab.targetHP=e.hp;
   n.msg=lab.damage+' damage · '+lab.hits+(lab.hits===1?' contact':' contacts')+' · Menu [C]';
   n.msgT=(root.performance?.now()||0)+5000;
  }
  coachStep(n);
 }
}
root.TechOpsCombatLab={DRILLS,lessons,beginDrill,stopDrill,onCombatEvent,ROSTER,roster,OPPONENTS,active,owns,canVisit,checkpointNight,menu,chooseActor,chooseSpecial,chooseOpponent,modifiers,start,leave,sessionMenu,resetTraining,finish,afterStep,makeEnemy};
if(typeof module==='object')module.exports=root.TechOpsCombatLab;
})(typeof globalThis!=='undefined'?globalThis:this);
