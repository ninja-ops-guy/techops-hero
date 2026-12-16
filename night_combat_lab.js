/* Offline practice on the production Night Walker simulation. No campaign rewards. */
(function(root){
'use strict';
// A checkpoint belongs to the Night world that entered the lab. Replacing
// the world (e.g. loading a save) must never resurrect another run's street.
const streets=new WeakMap();
const DRILLS=[
 {id:'contact',title:'Land a light attack',help:'Walk close to the target and face it. Press E / PUNCH. A swing that misses does not count.'},
 {id:'rhythm',title:'Connect a timed combo',help:'Land a light attack, then press PUNCH again after roughly a third of a second. Follow the gold timing bar rather than mashing.'},
 {id:'launcher',title:'Launch the target',help:'Hold UP and press PUNCH or KICK on the ground. To follow, tap JUMP during the windup. Press PUNCH for an air hit, then DOWN + KICK for a diving finish.'},
 {id:'throw',title:'Grab and throw',help:'Get close. Press G / MORE → GRAB, release direction, then aim LEFT, RIGHT, UP or DOWN to throw. The throw must connect.'},
 {id:'slide',title:'Cancel a slide',help:'On the ground, hold DOWN and press DASH (Shift). After the slide starts, press JUMP or PUNCH to cancel it. An immediate press is too early.'},
 {id:'special',title:'Land a character special',help:'Practice focus is filled for this drill. Press H / SPECIAL 1 near the target. Use Character skills and moves to read or change your equipped move. A cast alone does not count.'},
 {id:'dive',title:'Land a diving combo',help:'Hold UP and press KICK (J). Tap JUMP (Space) as the kick winds up.<br><br>Release UP and tap PUNCH (E) once. As the punch recovers, hold DOWN and press KICK. Let both fighters land.<br><br>Keep all three hits in one combo. If you miss, get close and start again with UP + KICK.'}
];
const FELICIA_DRILLS={
 2:{id:'launcher',title:'Launch with the violin rig',help:'Hold UP and press HEAVY (J) to launch the target with the violin rig. You can also use UP + LIGHT (E). Tap JUMP during the windup to follow a confirmed launch, then release UP and press LIGHT for an air hit. Her DOWN + HEAVY fires the crossbow and recoils; it does not perform the other fighters\' diving kick.'},
 6:{id:'rig',title:'Pull, strike and recoil',help:'Face the distant target. Hold toward it and press HEAVY (J) to fire the violin hook, then release the direction.<br><br>Let the cable reel the target in and release it. Press LIGHT (E) once. As the light attack recovers, hold DOWN and press HEAVY for the incendiary shot.<br><br>The hook must move the target, the light and blast must hit that same target, and Felicia must finish her backward recoil. A missed shot or an interrupted sequence does not count.'}
};
function drillFor(n,index){return n?._combatLab?.actor==='felicia'&&FELICIA_DRILLS[index]||DRILLS[index];}
function lessons(){if(!active(world())||world()._combatLab.mode!=='training')return false;return dialog('GUIDED COMBAT PRACTICE','Choose a drill or start with contact. These exercises use real combat and do not grant XP or unlocks.',DRILLS.map((d,i)=>({t:(i+1)+'. '+drillFor(world(),i).title,f:()=>beginDrill(i)})).concat({t:'Back',f:sessionMenu}));}
function beginDrill(index){if(!active(world())||world()._combatLab.mode!=='training'||!Number.isInteger(index)||!DRILLS[index])return false;resetTraining();const n=world(),d=drillFor(n,index);n._combatLab.coach={index,complete:false,feedback:''};if(d.id==='rig')n.enemies[0].x=n.x+220;root.TechOpsNightCombat.state(n).focus=index===5?100:0;dialog('DRILL '+(index+1)+' / '+DRILLS.length+' · '+d.title,d.help+'<br><br>The target and your position are reset for this exercise.',[{t:'Begin drill',f:close},{t:'Choose another drill',f:lessons}]);return true;}
function stopDrill(){if(!active(world()))return false;delete world()._combatLab.coach;close();return true;}
function retryDive(coach){
 delete coach.route;
 coach.feedback='Get close and retry UP + KICK.';
}
// Damage events fire inside the strike, before that contact changes the
// target's air-hit count. Validate the incoming juggle and each real hit.
function diveEvent(n,coach,e){
 const c=n._nightCombat,target=n.enemies[0],ec=target?._nightCombat;
 const hit=e.damage>0&&!e.guarded;
 if(hit&&e.type==='rising-kick'&&c.attack?.kind===e.type&&n.onGround&&target?._labDummy&&ec&&!ec.air){
  coach.route={target:ec.id,last:e.type,hits:c.hits,at:c.time};
  coach.feedback='JUMP, release UP and tap PUNCH.';
  return;
 }
 const route=coach.route;
 if(!route){
  if(hit||e.type==='whiff'||e.type==='grab-miss')retryDive(coach);
  return;
 }
 if(ec?.id!==route.target||c.time-route.at>root.TechOpsNightCombat.RULES.chainLife)return retryDive(coach);
 if(route.last==='air-slam'){
  // The target's floor collision emits land, then the actual slam damage.
  if(e.type==='land')return;
  if(hit&&e.type==='slam'&&ec.locked&&!ec.air){route.last='slam';return;}
 }
 const expected=route.last==='rising-kick'?'air':route.last==='air'?'air-slam':null;
 if(e.type==='windup'&&e.kind===expected)return;
 if(!hit||e.type!==expected||c.attack?.kind!==expected||c.hits!==route.hits+1||
    n.onGround||n.jumps!==1||!c.follow?.engaged||c.follow.enemy!==target||
    !ec.air||ec.locked||ec.airHits!==(expected==='air'?0:1))return retryDive(coach);
 Object.assign(route,{last:e.type,hits:c.hits,at:c.time});
 coach.feedback=e.type==='air'?'DOWN + KICK as the punch recovers.':'Let both fighters land.';
}
function diveStep(n,coach){
 const route=coach.route;
 if(!route)return;
 const c=n._nightCombat,target=n.enemies[0],combat=root.TechOpsNightCombat;
 if(!target?.alive||target._nightCombat?.id!==route.target||c.time-route.at>combat.RULES.chainLife||n.jumps>1)
  return retryDive(coach);
 if(route.last==='rising-kick'||route.last==='air'){
  if(c.follow?.enemy!==target||!target._nightCombat.air)return retryDive(coach);
  const waitingForJump=route.last==='rising-kick'&&!c.follow.engaged&&c.attack?.kind==='rising-kick';
  if(n.onGround?!waitingForJump:!c.follow.engaged)retryDive(coach);
  return;
 }
 // Wait out the player's landing animation even if the dummy hit first.
 const motion=combat.motion(n);
 if(motion?.kind==='landing')route.landed=true;
 if(route.landed&&n.onGround){
  if(route.last==='slam'&&!motion&&!c.attack&&!(n.hitStop>0))coach.complete=true;
 }else if(motion?.kind!=='dive')retryDive(coach);
}
function retryRig(coach){
 delete coach.route;
 coach.feedback='Face the target and retry the hook, LIGHT, then DOWN + HEAVY.';
}
// This is an actor-specific exercise on the real rig events. A cast, a
// decorative cable, or a damage event from an earlier attempt cannot pass it.
function rigEvent(n,coach,e){
 const c=n._nightCombat,target=n.enemies[0],ec=target?._nightCombat;
 const hit=e.damage>0&&!e.guarded;
 if(e.type==='hook-catch'&&c.attack?.kind==='felicia-hook'&&target?._labDummy&&
    target.alive&&e.targetId===ec?.id){
  coach.route={target,identity:ec.id,last:'catch',at:c.time,startX:target.x,
   startDistance:Math.abs(target.x+target.w/2-n.x-n.w/2)};
  coach.feedback='Let the cable reel in and release the target.';
  return;
 }
 const route=coach.route;
 if(!route){if(hit||['hook-miss','hook-blocked','whiff','grab-miss','hurt'].includes(e.type))retryRig(coach);return;}
 if(target!==route.target||ec?.id!==route.identity||
    c.time-route.at>root.TechOpsNightCombat.RULES.chainLife)return retryRig(coach);
 if(['hook-miss','hook-blocked','whiff','grab-miss','hurt','escape'].includes(e.type))return retryRig(coach);
 if(e.type==='hook-release'){
  const distance=Math.abs(target.x+target.w/2-n.x-n.w/2);
  if(route.last!=='catch'||e.targetId!==route.identity||Math.abs(target.x-route.startX)<=1||
     distance>=route.startDistance-1)return retryRig(coach);
  route.last='release';route.at=c.time;coach.feedback='Press LIGHT, then DOWN + HEAVY as it recovers.';
  return;
 }
 if(e.type==='rig-fire'&&e.kind==='felicia-cinder'){
  if(route.last!=='light')return retryRig(coach);
  route.fireX=n.x;route.face=c.attack?.face||n.face||1;route.fired=true;route.at=c.time;
  return;
 }
 if(e.type==='rig-recoil'&&e.kind==='felicia-cinder'){
  if(!route.fired)return retryRig(coach);
  route.recoil=true;return;
 }
 if(!hit)return;
 if(e.targetId!==route.identity)return retryRig(coach);
 if(route.last==='release'&&['jab','cross'].includes(e.type)&&c.attack?.kind===e.type){
  route.last='light';route.at=c.time;coach.feedback='DOWN + HEAVY for the incendiary finish.';return;
 }
 if(route.last==='light'&&route.fired&&route.recoil&&e.type==='felicia-cinder'){
  route.last='finish';route.at=c.time;coach.feedback='Let the shot and backward recoil recover.';return;
 }
 retryRig(coach);
}
function rigStep(n,coach){
 const route=coach.route;
 if(!route)return;
 const c=n._nightCombat,target=n.enemies[0];
 if(target!==route.target||!target?.alive||target._nightCombat?.id!==route.identity||
    c.stunUntil>c.time||c.time-route.at>root.TechOpsNightCombat.RULES.chainLife)return retryRig(coach);
 if(route.last==='finish'&&!c.attack&&!(n.hitStop>0)&&n.onGround&&
    (n.x-route.fireX)*route.face<-1)coach.complete=true;
}
function onCombatEvent(n,e){if(!active(n)||n._combatLab.mode!=='training'||game().inDialog||game().paused||root.document?.hidden)return;
 const lab=n._combatLab,coach=lab.coach,c=n._nightCombat,id=drillFor(n,coach?.index)?.id,diving=id==='dive',rigging=id==='rig';
 if((diving||rigging)&&(c?.events?.at(-1)!==e||e.time!==c.time))return;
 // A thrown target can hit a wall and land on the same simulation step.
 // Count each confirmed hit even if only one frame was rendered.
 if(e.damage>0)lab.hits++;
 if(!coach||coach.complete)return;
 if(diving)return diveEvent(n,coach,e);
 if(rigging)return rigEvent(n,coach,e);
 const hit=e.damage>0&&!e.guarded;const success=[hit&&['jab','cross'].includes(e.type),hit&&!!c.attack?.beat,hit&&['uppercut','launcher','rising-kick','kick','felicia-rise'].includes(e.type),hit&&e.type==='throw',e.type==='slide-cancel',hit&&!!root.TechOpsNightCombat.MOVES[e.type]?.focus][coach.index];if(success)coach.complete=true;else if(['whiff','grab-miss'].includes(e.type))coach.feedback='Missed · move closer and face the target.';}
function coachStep(n){const coach=n._combatLab.coach;if(!coach)return;const d=drillFor(n,coach.index);if(coach.complete){const options=[];if(coach.index+1<DRILLS.length)options.push({t:'Next drill',f:()=>beginDrill(coach.index+1)});options.push({t:'Repeat this drill',f:()=>beginDrill(coach.index)},{t:'Choose a drill',f:lessons},{t:'Return to free practice',f:stopDrill});dialog('DRILL COMPLETE · '+d.title,'Confirmed through actual combat. '+(coach.index===5?'Try your other equipped special or return to the drill menu.':'Continue when you are ready.'),options);}else{n.msg='DRILL '+(coach.index+1)+'/'+DRILLS.length+' · '+d.title+(coach.feedback?' · '+coach.feedback:' · C for help');n.msgT=(root.performance?.now()||0)+1000;}}

const ROSTER=Object.freeze({mike:{name:'Mike',speed:1,damage:1},k:{name:'K',speed:1,damage:1},iona:{name:'Iona',speed:1,damage:1.08},felicia:{name:'Felicia',speed:1.12,damage:1}});
const OPPONENTS=Object.freeze({guard:{name:'Guard',hp:90,spd:1,dmg:8,tint:'#ffb347',blocks:true},skimmer:{name:'Skimmer',hp:70,spd:1.55,dmg:9,tint:'#67e8f9',dashes:true},hunter:{name:'Hunter',hp:120,spd:1.2,dmg:12,tint:'#ff6b81',lunges:true}});
const game=()=>typeof S!=='undefined'?S:root.S;
const world=()=>game()?.nightMode;
const active=n=>!!(n&&n===world()&&n._combatLab);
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
function chooseActor(mode){if(!['training','arena'].includes(mode))return false;return dialog('CHOOSE A FIGHTER','Each fighter has two equipped specials and a passive skill. Press H or Y, or tap MORE → SPECIAL 1 or 2. In Training, you can refill Focus from the menu. In Arena, earn Focus by landing hits.',Object.keys(ROSTER).map(id=>({t:ROSTER[id].name,f:()=>mode==='arena'?chooseOpponent(id):start(mode,id)})).concat({t:'Back',f:()=>menu()}));}
function chooseOpponent(actor){if(!Object.hasOwn(ROSTER,actor))return false;return dialog('CHOOSE AN OPPONENT','Guard can block your attacks. Skimmer dashes. Hunter lunges. Choose an opponent to start the fight.',Object.keys(OPPONENTS).map(id=>({t:OPPONENTS[id].name,f:()=>start('arena',actor,id)})).concat({t:'Back',f:()=>chooseActor('arena')}));}
function modifiers(n){const p=ROSTER[n?._combatLab?.actor]||ROSTER.mike;return {damage:p.damage,speed:p.speed,jumps:2,recovery:1,combo:0,dash:1,air:1};}
function makeEnemy(kind,opponent='guard'){const p=kind==='training'?{name:'Practice target',hp:100000,spd:0,dmg:0,tint:'#7edbcc'}:OPPONENTS[opponent];if(!p)throw Error('Unknown opponent');return {name:p.name,kind:kind==='training'?'guard':opponent,x:720,y:396,w:26,h:34,hp:p.hp,maxHp:p.hp,spd:p.spd,dmg:p.dmg,tint:p.tint,blocks:!!p.blocks,dashes:!!p.dashes,lunges:!!p.lunges,cash:[0,0],vx:0,windup:0,hitT:0,kb:0,launch:0,down:0,alive:true,cd:0,_labDummy:kind==='training'};}
function canVisit(n){
 return !!n && n===world() && n.district!=='waldo' && !n._nightSettled && n.hp>0 &&
   !n.drive && !n._v736 && !n._sector04 && !n._nightwalker && !n._livingWorld && !n._combatLab;
}
function start(mode,actor='mike',opponent='guard'){
 const n=world();if(!canVisit(n)||!['training','arena'].includes(mode)||!Object.hasOwn(ROSTER,actor)||!Object.hasOwn(OPPONENTS,opponent))return false;
 if((n.enemies||[]).some(e=>e.alive&&Math.abs(e.x-n.x)<260)||n._nightCombat?.attack||n._nightCombat?.grab){dialog('FIND A SAFE PLACE','Move away from nearby enemies and finish your current action before entering practice.',[{t:'Back',f:()=>menu()}]);return false;}
 try{streets.set(n,clone(n));}catch(_){dialog('PRACTICE UNAVAILABLE','The street could not be preserved. Nothing has changed.',[{t:'Back',f:()=>menu()}]);return false;}
 return setup(n,mode,actor,opponent);
}
function resetFighter(n,x){
 if(n._nightCombat)root.TechOpsNightCombat?.cancel(n);
 delete n._fieldFeel;
 delete n._nightCombat;
 Object.assign(n,{x,y:396,vx:0,vy:0,w:22,h:34,face:1,onGround:true,jumps:0,
  hp:100,ifr:0,hitStop:0,dashT:0,dashCD:0,jHeld:false,block:false,flip:0,
  combo:0,comboT:0,lastJab:0,jabAnim:0,jabStage:0,perfectT:0});
 root.TechOpsNightInput?.reset();
}
function setup(n,mode,actor,opponent,equipped){
 const target=makeEnemy(mode,opponent);
 n._combatLab={mode,actor,opponent,done:false,damage:0,hits:0,targetHP:target.hp};
 if(equipped)n._combatLab.equipped={...equipped};
 Object.assign(n,{district:'industrial',street:1,cam:0,clear:false,platforms:[],enemies:[target]});
 resetFighter(n,mode==='training'?650:500);
 n.msg=ROSTER[actor].name.toUpperCase()+' · '+(mode==='training'?'TRAINING · Practice combos':'ARENA · Defeat the '+OPPONENTS[opponent].name)+' · Menu [C]';
 n.msgT=(root.performance?.now()||0)+5000;
 close();
 return true;
}
function leave(){
 const n=world(),saved=active(n)&&streets.get(n);
 if(!saved)return false;
 root.TechOpsNightInput?.reset();
 root.TechOpsNightCombat?.cancel(n);
 streets.delete(n);
 Object.keys(n).forEach(k=>delete n[k]);
 Object.assign(n,saved);
 close();
 return true;
}
function resetTraining(){
 const n=world();
 if(!active(n)||n._combatLab.mode!=='training')return false;
 resetFighter(n,650);
 n.enemies=[makeEnemy('training')];
 Object.assign(n._combatLab,{damage:0,hits:0,targetHP:n.enemies[0].hp});
 delete n._combatLab.coach;
 n.msg='TRAINING · Positions and health reset';
 n.msgT=(root.performance?.now()||0)+3000;
 close();
 return true;
}
function sessionMenu(){if(!active(world()))return false;const lab=world()._combatLab;if(lab.done)return results(lab);const options=[{t:'Resume practice',f:close}];if(lab.mode==='training')options.push({t:'Guided combat drills',f:lessons});if(lab.coach)options.push({t:'Current drill instructions',f:()=>{const d=drillFor(world(),lab.coach.index);return dialog(d.title,d.help,[{t:'Resume drill',f:close},{t:'Restart drill',f:()=>beginDrill(lab.coach.index)},{t:'Stop guided drill',f:stopDrill}]);}});if(lab.mode==='training')options.push({t:'Reset target and health',f:resetTraining});if(root.TechOpsNightProgression)options.push({t:'Character skills and moves',f:()=>root.TechOpsNightProgression.characterMoves(lab.actor,sessionMenu)});if(lab.mode==='training')options.push({t:'Refill practice focus',f:()=>{root.TechOpsNightCombat.state(world()).focus=100;close();}});options.push({t:'Return to the street',f:leave});return dialog('COMBAT LAB · '+lab.mode.toUpperCase(),ROSTER[lab.actor].name+' · '+(lab.mode==='training'?lab.damage+' damage · '+lab.hits+' contacts.<br><br>':'')+'Practice is offline. Tap the menu or press C for options. Your street health, position and rewards will be restored when you leave.',options);}
function results(lab){
 return dialog(lab.won?'ARENA · VICTORY':'ARENA · DEFEAT',
  ROSTER[lab.actor].name+' vs. '+OPPONENTS[lab.opponent].name+'. Your street progress is unchanged.',[
   {t:'Return to the street',f:leave},
   // Keep the original checkpoint and practice loadout through each retry.
   {t:'Fight again',f:()=>setup(world(),'arena',lab.actor,lab.opponent,lab.equipped)}
  ]);
}
function finish(won){
 const n=world();
 if(!active(n)||n._combatLab.mode!=='arena'||n._combatLab.done)return false;
 const lab=n._combatLab;
 root.TechOpsNightCombat?.cancel(n);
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
  if(lab.coach){const id=drillFor(n,lab.coach.index).id;if(id==='dive')diveStep(n,lab.coach);else if(id==='rig')rigStep(n,lab.coach);}
  coachStep(n);
 }
}
root.TechOpsCombatLab={DRILLS,drillFor,lessons,beginDrill,stopDrill,onCombatEvent,ROSTER,OPPONENTS,active,canVisit,checkpointNight,menu,chooseActor,chooseOpponent,modifiers,start,leave,sessionMenu,resetTraining,finish,afterStep,makeEnemy};
if(typeof module==='object')module.exports=root.TechOpsCombatLab;
})(typeof globalThis!=='undefined'?globalThis:this);
