/* Standalone review shell. Uses the recovered stepNM, input, lab and combat
 * services. Geometric markers are diagnostic poses, not approved character art.
 * It never reads browser storage, loads a campaign, or opens a connection. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id),C=TechOpsNightCombat,L=TechOpsCombatLab,W=TechOpsWaldoPrototype;
  const canvas=$('arena'),ctx=canvas.getContext('2d');
  let selected=null,last=0,logSerial=0,rows=[],observedCombat=null;
  const heldPointers=new Map(),heldKeyboard=new Map(),heldButtonKeys=new Map();
  if(!W.enableOffline()){$('notice').textContent='Open the downloaded file locally, or serve it on localhost.';return;}
  function idleWorld(){return {district:'industrial',street:1,x:500,y:396,w:22,h:34,hp:100,face:1,onGround:true,
    vx:0,vy:0,enemies:[],platforms:[],cash:125,kills:2,cam:0,ifr:0,hitStop:0,dashT:0,dashCD:0,clear:false};}
  window.S={meta:{offlineReview:true},nightMode:idleWorld(),paused:false,inDialog:false,day:1,clock:1080};
  window.NM=S.nightMode;
  window.cv=canvas;
  window.dlg=function(title,body,options){
    S.inDialog=true;$('dialog-title').textContent=title;
    $('dialog-body').innerHTML=body;$('dialog-options').replaceChildren();
    for(const option of options){const b=document.createElement('button');b.textContent=option.t;b.onclick=()=>option.f();$('dialog-options').append(b);}
    $('dialog').hidden=false;clearHeld();
  };
  window.closeDlg=()=>{S.inDialog=false;$('dialog').hidden=true;};
  window.exitNight=won=>L.finish(won);
  window.nmCheckClear=()=>L.afterStep(NM);
  window.sfx=()=>{};
  window.save=()=>{throw Error('Offline review must not persist game data');};
  window.nmLoadDistrict=window.nmNextStage=()=>{throw Error('Offline review cannot enter a campaign district');};
  function chosenText(){return selected==='waldoGoodDogs'?'Good Dogs':selected==='waldoGJ'?'G & J':'Choose a special';}
  function setup(){
    if(!selected||L.active(NM))return;
    S.paused=false;rows=[];logSerial=0;
    const mode=$('mode').value;
    if(!L.start(mode,'waldo',$('opponent').value,selected))return;
    C.state(NM);clearHeld();updateControls();
    if(typeof innerWidth==='number'&&innerWidth<=850)canvas.closest('.stage')?.scrollIntoView({block:'start',behavior:'instant'});
    $('notice').textContent=mode==='training'?'Walk into reach. Light grabs; aim a direction after the hold. Fill Focus to try your special.':'Earn Focus with throws and heavy hits. Guard blocks forward heavies; a low heavy can open him up.';
  }
  function updateControls(){
    const running=L.active(NM),lab=NM._combatLab;
    $('start').disabled=running||!selected;
    for(const id of ['mode','opponent','dogs','guns'])$(id).disabled=running;
    $('fill').disabled=!running||lab.mode!=='training';$('reset').disabled=!running||lab.mode!=='training';
    $('leave').disabled=!running;$('pause').disabled=!running;
    for(const b of document.querySelectorAll('[data-action],[data-key]'))b.disabled=!running||!!lab?.done;
    $('special2').disabled=true;
    $('pause').textContent=S.paused?'Resume':'Pause';
    $('session').textContent=running?lab.mode.toUpperCase()+' · '+chosenText()+' locked':'PRACTICE SETUP';
    $('slot1').textContent='SPECIAL 1 · '+chosenText();
  }
  for(const [id,value] of [['dogs','waldoGoodDogs'],['guns','waldoGJ']])$(id).onclick=()=>{
    if(L.active(NM))return;selected=value;
    $('dogs').setAttribute('aria-pressed',String(value==='waldoGoodDogs'));
    $('guns').setAttribute('aria-pressed',String(value==='waldoGJ'));updateControls();
  };
  $('start').onclick=setup;
  $('fill').onclick=()=>{if(L.active(NM)&&NM._combatLab.mode==='training')C.state(NM).focus=100;};
  $('reset').onclick=()=>{if(L.resetTraining()){rows=[];logSerial=0;clearHeld();}};
  $('leave').onclick=()=>{L.leave();S.paused=false;clearHeld();updateControls();$('notice').textContent='Street fixture restored. Choose either special for a new session.';};
  $('pause').onclick=()=>{if(!L.active(NM))return;S.paused=!S.paused;clearHeld();updateControls();};
  function syncHeld(k){keys[k]=[...heldPointers.values(),...heldKeyboard.values(),...heldButtonKeys.values()].includes(k);}
  function clearHeld(){for(const k of Object.keys(keys))delete keys[k];joy.x=joy.y=0;heldPointers.clear();heldKeyboard.clear();heldButtonKeys.clear();TechOpsNightInput.reset();}
  const movement={KeyA:'a',ArrowLeft:'a',KeyD:'d',ArrowRight:'d',KeyW:'w',ArrowUp:'w',KeyS:'s',ArrowDown:'s',KeyK:'k'};
  addEventListener('keydown',e=>{const k=movement[e.code];if(k&&!e.target.closest('select,input,textarea')){heldKeyboard.set(e.code,k);syncHeld(k);e.preventDefault();}});
  addEventListener('keyup',e=>{const k=movement[e.code];if(k){heldKeyboard.delete(e.code);syncHeld(k);}});
  addEventListener('waldo-offline-button-key',e=>{const {code,key,down}=e.detail;if(down)heldButtonKeys.set(code,key);else heldButtonKeys.delete(code);syncHeld(key);});
  addEventListener('blur',clearHeld);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHeld();});
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{e.preventDefault();if(b.disabled||e.button>0)return;b.setPointerCapture(e.pointerId);heldPointers.set(e.pointerId,b.dataset.key);syncHeld(b.dataset.key);};
    const release=e=>{const k=heldPointers.get(e.pointerId);heldPointers.delete(e.pointerId);if(k)syncHeld(k);};
    b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release;
  }
  for(const b of document.querySelectorAll('[data-action]')){
    // A second touch does not synthesize click. Pointerdown owns physical
    // presses; native keyboard/assistive clicks have detail zero.
    b.onpointerdown=e=>{if(b.disabled||e.button>0)return;e.preventDefault();TechOpsNightInput.dispatch(b.dataset.action);};
    b.onclick=e=>{if(e&&e.detail!==0){e.preventDefault();return;}TechOpsNightInput.dispatch(b.dataset.action);};
  }
  function text(value,x,y,color='#dce7ec',size=12,align='center'){ctx.fillStyle=color;ctx.font='600 '+size+'px system-ui';ctx.textAlign=align;ctx.fillText(value,x,y);}
  function marker(n,color,label,isPlayer){
    const cx=n.x+n.w/2-NM.cam,feet=n.y+n.h,face=n.face||-Math.sign(n.x-NM.x)||1;
    const motion=isPlayer?TechOpsNightMoves.motion(n):{extension:0,crouch:0,lift:0,x:0,y:0,lean:0};
    ctx.save();ctx.translate(cx,feet);ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(0,2,25,5,0,0,7);ctx.fill();
    ctx.translate((motion.x||0)*face,motion.y||0);ctx.rotate((motion.lean||0)*face);
    ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=7;ctx.lineCap='round';
    const crouch=(motion.crouch||0)*10,ext=(motion.extension||0)*21,lift=(motion.lift||0)*14;
    ctx.beginPath();ctx.moveTo(-9,-2);ctx.lineTo(-7,-22+crouch);ctx.moveTo(10,-2);ctx.lineTo(7,-22+crouch);ctx.stroke();
    ctx.fillRect(-13,-49+crouch,26,28);ctx.beginPath();ctx.arc(0,-61+crouch,10,0,7);ctx.fill();
    ctx.beginPath();ctx.moveTo(face*10,-41+crouch);ctx.lineTo(face*(21+ext),-34-lift+crouch);ctx.moveTo(-face*10,-41+crouch);ctx.lineTo(-face*19,-29+crouch);ctx.stroke();
    text(label,0,-86,color,12);
    if(isPlayer){const a=W.animation(n);if(a?.weapons.length){text('G',face*(22+ext),-48,'#ffe1a1',15);text('J',-face*22,-35,'#ffe1a1',15);}}
    ctx.restore();
  }
  function render(){
    const w=canvas.width,h=canvas.height,c=NM._nightCombat||{},a=c.attack,animation=W.animation(NM);
    // Retry/reset replaces the combat state and restarts event IDs at one.
    // Presentation history follows that identity without mutating simulation.
    const identity=NM._nightCombat||null;
    if(identity!==observedCombat){observedCombat=identity;rows=[];logSerial=0;}
    ctx.clearRect(0,0,w,h);ctx.fillStyle='#0a121b';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#1b2d3a';ctx.lineWidth=1;
    for(let x=0;x<w;x+=48){ctx.beginPath();ctx.moveTo(x,140);ctx.lineTo(x,430);ctx.stroke();}
    for(let y=142;y<431;y+=48){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke();}
    ctx.fillStyle='#132633';ctx.fillRect(0,430,w,h-430);ctx.fillStyle='#f4b66a';ctx.fillRect(0,430,w,2);
    text('MOTION MARKERS · COMBAT LOGIC PREVIEW',20,35,'#8da9b9',12,'left');
    text(S.paused?'PAUSED':S.inDialog?'MENU · CLOCK PAUSED':L.active(NM)?'SIM '+((c.time||0)/1000).toFixed(2)+'s':'SELECT A LOADOUT TO BEGIN',w-20,35,'#8da9b9',12,'right');
    for(const p of NM.platforms){ctx.fillStyle='#4a5e6b';ctx.fillRect(p.x-NM.cam,p.y,p.w,p.h||12);}
    for(const e of NM.enemies){if(!e.alive)continue;marker(e,e.blocks?'#c290e7':'#7edbcc',e.name.toUpperCase(),false);
      if(e._nightCombat?.held)text('HELD',e.x+e.w/2-NM.cam,e.y-112,'#ffe1a1');
      text(Math.ceil(e.hp)+' HP',e.x+e.w/2-NM.cam,e.y-95,'#a9c4d9',11);
    }
    marker(NM,'#f4b66a','WALDO · PROXY',true);
    for(const d of animation?.dogs||[]){ctx.fillStyle=d.id==='manchez'?'#89cab2':'#91bcea';ctx.beginPath();ctx.arc(d.x-NM.cam,d.y-10,8,0,7);ctx.fill();text(d.id.toUpperCase(),d.x-NM.cam,d.y-29,ctx.fillStyle,10);}
    for(const e of c.fx||[]){if(!(e.damage>0)||(c.time-e.time)>550)continue;text(String(e.damage)+(e.type==='waldo-assist'?' · DOGS':''),e.x-NM.cam,e.y-90-(c.time-e.time)/25,'#ffe1a1',13);}
    const hp=Math.max(0,NM.hp),focus=Number(c.focus)||0;
    $('hp').textContent=Math.ceil(hp)+' / 100';$('hpbar').style.width=hp+'%';
    $('focus').textContent=Math.floor(focus)+' / 100';$('focusbar').style.width=focus+'%';
    $('phase').textContent=animation?.phase||'ready';
    $('timer').textContent=animation?.dogsRemaining?(animation.dogsRemaining/1000).toFixed(1)+' s':'—';
    if(a){const spec=C.moveSpec(NM,a.kind)||{},duration=a.duration||1,age=(c.time||0)-a.at;
      $('move').textContent=a.kind.replaceAll('-',' ')+' · '+Math.round(age)+' / '+duration+' ms';
      $('timeline').style.width=Math.min(100,age/duration*100)+'%';
      $('contacts').textContent='Contact '+(spec.contacts||[a.kind.startsWith('throw')?0:spec.windup||0]).join(' / ')+' ms';
    }else{$('move').textContent=c.grab?'GRAPPLE · aim left / right / up / down':'Ready';$('timeline').style.width='0%';$('contacts').textContent='Contact timing follows the combat simulation';}
    for(const e of c.events||[])if(e.id>logSerial){logSerial=e.id;if(['windup','special','waldo-summon','grab','grab-miss','throw','waldo-assist','waldo-g-and-j','kick','sweep','rising-kick','ko','hurt','whiff'].includes(e.type))rows.unshift((e.time/1000).toFixed(2)+'s · '+e.type+(e.damage?' · '+e.damage+' dmg':''));}
    $('events').textContent=rows.slice(0,7).join('\n')||'Confirmed actions will appear here.';
    updateControls();
  }
  function frame(now){
    const dt=last?Math.min(.05,Math.max(0,(now-last)/1000)):0;last=now;
    if(L.active(NM)&&!S.paused&&!S.inDialog&&!document.hidden){TechOpsNightInput.runStep(stepNM,dt,keys,joy);L.afterStep(NM);}
    render();requestAnimationFrame(frame);
  }
  updateControls();requestAnimationFrame(frame);
  // Read-only browser test access; controls still use actual DOM/input handlers.
  window.WaldoOfflineReview=Object.freeze({snapshot:()=>JSON.parse(JSON.stringify({world:NM,meta:S.meta,paused:S.paused,dialog:S.inDialog})),render});
})();
