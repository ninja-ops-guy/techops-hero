/* Canonical input adapter for ordinary Night Crawler only.
 * v55's existing frame bridge calls runStep; its existing draw calls sync.
 * This module owns input/controls, not a simulation timer, damage or a renderer.
 */
(function(root){
  'use strict';
  if(root.TechOpsNightInput)return;
  let frameInput=null,jumpKey=false,jumpQueued=null,lastRuntime=null;
  let keyboardHorizontal=0,stickHorizontal=0,lastTap=null,shiftHeld=false,assistControls=false;
  const jumpPointers=new Set(),bound=new WeakSet();
  const directionTaps=[],directionHeld=new Set();
  const directionCodes={KeyA:-1,ArrowLeft:-1,KeyD:1,ArrowRight:1};
  const keyMap={KeyE:'punch',Enter:'punch',KeyJ:'kick',KeyG:'grab',KeyH:'special1',KeyY:'special2',Space:'jump',ShiftLeft:'dash',ShiftRight:'dash'};
  function runtime(){const s=game();return s&&s.nightMode&&typeof s.nightMode==='object'?s.nightMode:typeof NM!=='undefined'?NM:root.NM;}
  function game(){return typeof S!=='undefined'?S:root.S;}
  function keyboard(){return typeof keys!=='undefined'?keys:(root.keys||{});}
  function joystick(){return typeof joy!=='undefined'?joy:(root.joy||{});}
  function owns(){const n=runtime(),s=game();return !!(s&&s.nightMode&&root.TechOpsNightCombat&&root.TechOpsNightCombat.active(n));}
  function ready(){
    const n=runtime(),s=game(),lifecycle=root.TechOpsNightRuntime;
    return owns()&&!s.inDialog&&!s.inBattle&&!s.paused&&!s.gameOver&&!n.drive&&n.hp>0&&
      !(root.document&&root.document.hidden)&&!(lifecycle&&lifecycle.blocked());
  }
  // E/Punch remains an interaction at the established home/Charger boundaries.
  // Delegate to the existing owner rather than creating a second navigation path.
  function contextAction(){
    if(!ready())return null;
    const n=runtime(),lifecycle=root.TechOpsNightRuntime;
    if(n._livingWorld||n._combatLab)return null; // No Charger or home routes in these modes.
    if(lifecycle&&lifecycle.atHome())return 'home';
    const car=typeof NM_CAR_X==='number'?NM_CAR_X:26;
    if(n.x<car+150&&!(n.enemies||[]).some(e=>e.alive&&Math.abs(e.x-n.x)<90))return 'charger';
    return null;
  }
  function snapshot(k){return frameInput||root.TechOpsNightCombat.normalizeInput(k||keyboard(),joystick());}
  function inputTime(){return root.performance&&root.performance.now?root.performance.now():Date.now();}
  function reset(){if(runtime())delete runtime()._fieldFeel;jumpKey=false;jumpQueued=null;jumpPointers.clear();directionTaps.length=0;directionHeld.clear();keyboardHorizontal=0;stickHorizontal=0;lastTap=null;shiftHeld=false;const c=runtime()?._nightCombat;if(c)c.dash=null;}
  function dispatch(action,k){
    if(!ready())return false;
    if(runtime()!==lastRuntime){reset();lastRuntime=runtime();}
    if(root.TechOpsLivingWorldRuntime&&root.TechOpsLivingWorldRuntime.input(action))return true;
    if(action==='punch'&&contextAction()&&typeof root.interact==='function'){root.interact();return true;}
    if(action==='special1'||action==='special2')return root.TechOpsNightCombat.special(runtime(),action==='special1'?1:2,snapshot(k));
    const n=runtime(),combat=root.TechOpsNightCombat;
    if(action==='jump'){
      const c=combat.state(n);
      if(c.slide&&!combat.cancelSlide(n))return false;
      if(c.gravity)c.gravity=null;
      // Bind an early press to this exact launcher. Replacing the attack,
      // missing or resetting the encounter must never release a delayed hop.
      const launch=n.onGround&&c.attack?.launch&&!c.attack.finished?c.attack:null;
      if(!jumpQueued||jumpQueued.launch!==launch)jumpQueued={launch,next:null};
      return true;
    }
    if(jumpQueued?.launch&&jumpQueued.launch===n._nightCombat?.attack&&(action==='punch'||action==='kick')){
      if(jumpQueued.next)return false;
      jumpQueued.next={action,aim:snapshot(k)};
      return true;
    }
    if(action==='dash'){const aim=snapshot(k);return aim.s||aim.arrowdown?(runtime().onGround?root.TechOpsNightCombat.slide(runtime(),runtime().face||1):root.TechOpsNightCombat.gravityCancel(runtime())):root.TechOpsNightCombat.dash(runtime(),runtime().face||1);}
    return root.TechOpsNightCombat.attack(runtime(),snapshot(k),action);
  }
  function consumeJump(n){
    if(!jumpQueued||n.hitStop>0)return null;
    const jump=jumpQueued,a=jump.launch;
    if(a&&a===n._nightCombat?.attack&&!a.hit&&!a.finished&&n.onGround)return null;
    jumpQueued=null;
    if(a&&(a!==n._nightCombat?.attack||!root.TechOpsNightCombat.jumpCancel(n,frameInput)))return null;
    n.jHeld=false;
    if(n._fieldFeel)n._fieldFeel.held=false;
    return jump;
  }
  function movementGesture(n,k,j){
    if(!ready()){keyboardHorizontal=0;stickHorizontal=0;lastTap=null;shiftHeld=false;return;}
    const combat=root.TechOpsNightCombat;
    function tap(dir,source,at){
      if(lastTap&&lastTap.dir===dir&&lastTap.source===source&&at>=lastTap.at&&at-lastTap.at<=combat.RULES.doubleTap){combat.dash(n,dir);lastTap=null;}
      else lastTap={dir,at,source};
    }
    // Preserve keyboard presses that begin and end between two render frames.
    const queued=directionTaps.splice(0);
    for(const press of queued)if(press.opposed)lastTap=null;else tap(press.dir,'keyboard',press.at);
    // A neutral release separates taps. Analog sticks use hysteresis so small
    // threshold jitter cannot count as a second deliberate flick.
    const left=!!(k.a||k.arrowleft),right=!!(k.d||k.arrowright),digital=left||right;
    const kd=left===right?0:left?-1:1,v=Number(j&&j.x)||0;
    const sd=Math.abs(v)>=.65?Math.sign(v):Math.abs(v)<=.2?0:stickHorizontal;
    const source=digital?'keyboard':'stick',dir=digital?kd:sd;
    const edge=digital?kd!==keyboardHorizontal:sd!==stickHorizontal;
    keyboardHorizontal=kd;stickHorizontal=sd;
    const opposed=left&&right||digital&&v*kd<-.3;
    if(opposed)lastTap=null;
    else if(dir&&edge&&!(digital&&queued.length))tap(dir,source,inputTime());
    const fieldBindings=root.TechOpsFieldcraftRuntime&&root.TechOpsFieldcraftRuntime.bindings();
    if(k.shift&&!shiftHeld&&(!fieldBindings||fieldBindings.dash==='ShiftLeft')){const aim=combat.normalizeInput(k,j||{});if(aim.s||aim.arrowdown){if(n.onGround)combat.slide(n,n.face||1);else combat.gravityCancel(n);}else combat.dash(n,n.face||1);}
    shiftHeld=!!k.shift;
  }
  function runStep(step,dt,k,j){
    if(!owns()){reset();lastRuntime=null;return step(dt);}
    const n=runtime();if(n!==lastRuntime){reset();lastRuntime=n;}
    if(!ready())reset();
    movementGesture(n,k,j||{});
    const saved=['a','d','w','arrowleft','arrowright','arrowup','shift'].map(key=>({key,owned:Object.prototype.hasOwnProperty.call(k,key),value:k[key]}));
    const previous=frameInput;
    frameInput=root.TechOpsNightCombat.normalizeInput(k,j||{});
    try{
      k.a=frameInput.a;k.d=frameInput.d;k.arrowleft=frameInput.arrowleft;k.arrowright=frameInput.arrowright;k.w=false;k.shift=false;
      // Up is aim here. Jump has its own edge, so held aim never double-jumps.
      const jump=consumeJump(n);
      k.arrowup=!!(jump||n.jHeld&&(jumpKey||jumpPointers.size));
      const result=step(dt);
      // The physics owner must actually leave the ground before choosing an
      // air move. Only play the single attack explicitly pressed after Jump.
      if(jump?.next&&!n.onGround&&n.jumps===1&&n===runtime()&&ready()){
        frameInput=jump.next.aim;
        root.TechOpsNightCombat.attack(n,frameInput,jump.next.action);
      }
      return result;
    }finally{
      for(const rec of saved)if(rec.owned)k[rec.key]=rec.value;else delete k[rec.key];
      frameInput=previous;
    }
  }
  function editable(el){return !!(el&&el.closest&&el.closest('input,textarea,select,[contenteditable="true"],[role="textbox"]'));}
  function stop(e){e.preventDefault();e.stopImmediatePropagation();}
  function actionFor(code){if(code==='KeyH')return 'special1';if(code==='KeyY')return 'special2';const b=root.TechOpsFieldcraftRuntime&&root.TechOpsFieldcraftRuntime.bindings();if(b){const action=Object.keys(b).find(k=>b[k]===code||(code==='ShiftRight'&&b[k]==='ShiftLeft'));return action||null;}return keyMap[code];}
  function keyDown(e){
    if(directionCodes[e.code]&&ready()&&!editable(e.target)&&!e.repeat){
      if(runtime()!==lastRuntime){reset();lastRuntime=runtime();}
      const dir=directionCodes[e.code],k=keyboard(),j=joystick();
      // A/Left and D/Right are aliases of one logical direction. Pressing an
      // alias while its partner is held is not a release-and-press gesture.
      const held=Array.from(directionHeld).some(code=>directionCodes[code]===dir);
      const opposed=Array.from(directionHeld).some(code=>directionCodes[code]===-dir)||(dir<0?!!(k.d||k.arrowright||j.x>.3):!!(k.a||k.arrowleft||j.x<-.3));
      directionHeld.add(e.code);
      if(!held)directionTaps.push({dir,at:inputTime(),opposed});
      if(directionTaps.length>8)directionTaps.shift();
    }
    const action=actionFor(e.code);if(!ready()||editable(e.target))return;if(!action){if(runtime()._livingWorld&&keyMap[e.code])stop(e);return;}
    stop(e);if(e.repeat)return;
    dispatch(action);
    if(action==='jump')jumpKey=true;
  }
  function keyUp(e){directionHeld.delete(e.code);if(actionFor(e.code)==='jump')jumpKey=false;if(actionFor(e.code)&&ready()&&!editable(e.target))stop(e);}
  function bindButton(button,action,legacy=false){
    if(!button||bound.has(button))return;bound.add(button);
    const press=e=>{
      if(!ready())return;
      if(e.type==='pointerdown'&&e.button>0)return;
      stop(e);
      // Pointer Events own physical presses. Suppress compatibility duplicates.
      if((e.type==='touchstart'||e.type==='mousedown')&&root.PointerEvent)return;
      if(e.type==='click'&&e.detail!==0)return;
      dispatch(action);
      if(action==='jump'&&e.type!=='click'){
        jumpPointers.add(e.pointerId===undefined?'fallback':e.pointerId);
        if(e.pointerId!==undefined&&button.setPointerCapture)try{button.setPointerCapture(e.pointerId);}catch(_){}
      }
    };
    const release=e=>{
      jumpPointers.delete(e.pointerId===undefined?'fallback':e.pointerId);
      if(action==='jump'&&(e.type==='pointercancel'||e.type==='touchcancel')&&!jumpPointers.size)jumpQueued=null;
      if(ready())e.preventDefault();
    };
    button.addEventListener('pointerdown',press,{capture:true});
    button.addEventListener('touchstart',press,{capture:true,passive:false});
    button.addEventListener('mousedown',press,{capture:true});
    button.addEventListener('click',press,{capture:true});
    for(const type of ['pointerup','pointercancel','lostpointercapture','touchend','touchcancel','mouseup'])button.addEventListener(type,release,{passive:false});
    if(legacy)button.dataset.nightCombatPunch='true';
  }
  let previousNightOwner=false;
  function sync(){
    const doc=root.document;if(!doc)return;
    const box=doc.getElementById('v55-nmbtns');if(!box)return;
    if(!doc.getElementById('night-combat-input-style')){
      const style=doc.createElement('style');style.id='night-combat-input-style';
      style.textContent='#v55-nmbtns[data-night-combat-input="active"]{position:fixed!important;display:grid!important;grid-template-columns:repeat(2,56px);gap:8px;right:max(10px,env(safe-area-inset-right))!important;bottom:max(164px,calc(env(safe-area-inset-bottom) + 164px))!important;pointer-events:none}#v55-nmbtns[data-night-combat-input="active"]>.v55-nbtn{pointer-events:auto}@media(max-height:480px) and (min-width:650px){#v55-nmbtns[data-night-combat-input="active"]{grid-template-columns:repeat(3,56px)}}#v55-nmbtns[data-night-combat-input="paused"]{display:none!important}#v55-nmbtns .v55-nbtn[hidden]{display:none!important}#v55-nmbtns .night-input-action{min-width:56px;min-height:44px;cursor:pointer}';
      style.textContent+='body.combat-lab-active #see-world-linked-button,body.combat-lab-active #see-world-night-objective{display:none!important}';
      // Reduced motion sets a tiny nonzero transition duration globally. With
      // the default "all", the first frame can inherit the old tray position.
      // Keep feedback colors, but snap control geometry to its owner immediately.
      style.textContent+='html body #game-wrap #v55-nmbtns,html body #game-wrap #v55-nmbtns>.v55-nbtn{transition-property:background-color,border-color,color,filter!important}';
      // Reserve a second row for signatures. Do not displace MORE, movement
      // or the two fixed touch buttons when the extra controls appear.
      style.textContent+=`@media(orientation:landscape) and (max-height:500px) and (min-width:560px){
        html body #game-wrap #v55-nmbtns[data-night-combat-input="active"]>[id^="night-input-special"]{
          position:absolute!important;bottom:50px!important;width:64px!important;padding:1px!important;
          height:44px!important;right:-24px!important;font-size:10px!important;
        }
        html body #game-wrap #v55-nmbtns[data-night-combat-input="active"]>#night-input-special2{right:-92px!important}
      }`;
      (doc.head||doc.documentElement).appendChild(style);
    }
    const active=owns(),enabled=ready(),felicia=active&&root.TechOpsNightCombat.actor(runtime())==='felicia';
    if(active!==previousNightOwner){
      previousNightOwner=active;
      if(root.innerWidth>root.innerHeight&&root.innerHeight<=500)root.resize?.();
    }
    doc.body?.classList?.toggle('combat-lab-active',active&&!!runtime()._combatLab);
    for(const b of doc.querySelectorAll?doc.querySelectorAll('#dpad .d-left, #dpad .d-right'):[]){
      if(bound.has(b))continue;bound.add(b);
      b.addEventListener('dblclick',e=>{if(!ready())return;stop(e);root.TechOpsNightCombat.dash(runtime(),Number(b.dataset.dx)<0?-1:1);});
    }
    if(active)box.dataset.nightCombatInput=enabled?'active':'paused';else delete box.dataset.nightCombatInput;
    for(const action of ['grab','kick','jump','special1','special2']){
      const id='night-input-'+action;let b=doc.getElementById(id);
      if(!b){b=doc.createElement('button');b.id=id;b.type='button';b.className='v55-nbtn night-input-action';b.textContent=action.startsWith('special')?'SPECIAL '+action.slice(-1):action.toUpperCase();b.setAttribute('aria-label',action.startsWith('special')?'Character special '+action.slice(-1):action==='grab'?'Grab or throw enemy':action==='kick'?'Directional kick':'Jump');box.appendChild(b);bindButton(b,action);}
      if(action==='kick'){b.textContent=felicia?'HEAVY':'KICK';b.setAttribute('aria-label',felicia?'Violin rig heavy attack; side hooks, up launches, down fires incendiary crossbow':'Directional kick');b.title=felicia?'J / controller Y · neutral burst, side hook, up rising shot, down incendiary recoil':'J / controller Y · directional kick';}
      if(action.startsWith('special')){b.style.setProperty('min-height','44px','important');b.style.setProperty('min-width','56px','important');}
      b.hidden=!active||((action==='grab'||action.startsWith('special'))&&!assistControls);b.disabled=!enabled;
    }
    const dash=Array.from(box.children).find(b=>/DASH/.test(b.textContent||'')&&!b.id);
    if(dash){bindButton(dash,'dash');dash.hidden=active&&!assistControls;}
    let more=doc.getElementById('night-input-assists');
    if(!more){more=doc.createElement('button');more.id='night-input-assists';more.type='button';more.className='v55-nbtn night-input-action';more.textContent='MORE';more.setAttribute('aria-label','Show dash, grab and character special buttons');more.addEventListener('click',()=>{assistControls=!assistControls;sync();});box.appendChild(more);}
    more.hidden=!active;more.disabled=!enabled;more.setAttribute('aria-expanded',String(assistControls));
    const punch=doc.getElementById('tb-interact');bindButton(punch,'punch',true);
    if(active&&punch){
      const context=contextAction();punch.textContent=context?'A':'PUNCH';
      punch.setAttribute('aria-label',context==='home'?"Enter Mike's house":context==='charger'?'Open Charger routes':'Directional punch');
      punch.title=context?'E / A interacts':'E punches, J kicks and Space jumps. Press Up + E or J, then tap Jump during the windup to follow a hit. Tap Punch or Kick after Jump to queue one air attack. In the air, Down + J dives on contact, Down + E strikes below and Iona can use Up + J for a bicycle kick. Double-tap left or right to dash. Down + Dash slides or cancels gravity in the air. Jump or attack after slide startup to cancel. Attack after a dash to grab, or use Grab near a launched enemy. Aim throws with a direction. Open the Run menu for the combo guide or More for dash and grab buttons.';
      if(felicia&&!context)punch.title='E punches; J uses the violin rig. Side + J fires the grappling hook; Up + J launches; Down + J fires an angled incendiary shot and recoils. Dash then E or J performs a cartwheel kick. G / Grab remains an intentional grab; aim a direction to throw. Hook release can link to Punch, Grab or Heavy. Space jumps. More shows dash, grab and the existing character specials.';
    }
    else if(punch&&punch.dataset.nightCombatPunch==='true'){punch.removeAttribute('aria-label');punch.removeAttribute('title');}
    if(!enabled)reset();
  }
  root.TechOpsNightInput={VERSION:4,owns,ready,contextAction,snapshot,dispatch,runStep,sync,reset};
  if(root.addEventListener){
    root.addEventListener('keydown',keyDown,true);root.addEventListener('keyup',keyUp,true);
    root.addEventListener('blur',reset);
  }
  if(root.document){root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden)reset();});sync();}
})(typeof globalThis!=='undefined'?globalThis:this);
