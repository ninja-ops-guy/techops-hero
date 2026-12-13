/* Night Walker lifecycle. One main-frame clock and compositor dispatch.
 * Campaign facts remain in campaign_*; Good Dogs retains its own runtime.
 * Replaces the competing TechOpsNightFlow/TechOpsNightSession implementations.
 */
(function(root){
  'use strict';
  if(!root||root.TechOpsNightRuntime)return;
  const MINUTE_SECONDS=5,HOME_X=1500,FLOOR=430;
  let installed=false,transition=null,observed=null,chapterAge=0,chapterKey='',ui=null,tokenSerial=0;
  const CHECKPOINT_KEY='techops_nightcrawler_session_v1',CHECKPOINT_VERSION=2,CHECKPOINT_LIMIT=2000000;
  // The bytes associated with a mounted run stay private to this page. Reading
  // the title status must never give an older tab ownership of a newer save.
  const checkpointOwners=new WeakMap(),pendingExit=new WeakSet();
  let checkpointAge=5,checkpointMark='',checkpointError=null;
  const state=()=>{try{return typeof S!=='undefined'?S:root.S;}catch(_){return root.S;}};
  const world=()=>{const s=state();return s&&s.nightMode||null;};
  const active=n=>!!(n&&typeof n==='object'&&typeof n.district==='string'&&!n._v736&&n.district!=='waldo'&&root.__productionDesiredMode!=='goodboys');
  const el=id=>root.document&&root.document.getElementById(id);
  const reduced=()=>!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const standalone=s=>!!(s&&s.meta&&s.meta._standaloneMode==='nightcrawler');
  const finite=(value,min,max)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
  const object=value=>!!value&&typeof value==='object'&&!Array.isArray(value);
  const count=(value,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
  function validCombatState(combat){
    // Queued player actions and feedback are retired by normalizedSnapshot, but
    // retained counters/timers must match night_combat.js's actual writer. A
    // missing combat object is pre-combat; a partial one is not an older schema.
    return object(combat)&&finite(combat.time,0,1000000000)&&Array.isArray(combat.events)&&Array.isArray(combat.fx)&&
      finite(combat.stunUntil,0,1000000000)&&['lastInput','lastHit'].every(key=>finite(combat[key],-10000,1000000000))&&
      count(combat.serial)&& (combat.relay===undefined||count(combat.relay));
  }
  function validEnemyCombat(combat){
    if(!object(combat)||!['held','air'].every(key=>typeof combat[key]==='boolean')||
      !['thrown','locked','wallHit'].every(key=>combat[key]===undefined||typeof combat[key]==='boolean'))return false;
    // Air reactions survive a reload. Their motion and collision history must
    // be usable by stepEnemy without NaN positions or repeated collision hits.
    return ['stunUntil','recoverUntil'].every(key=>finite(combat[key],0,1000000000))&&
      ['vx','vy'].every(key=>finite(combat[key],-1000,1000))&&count(combat.id,1)&&count(combat.airHits,0,3)&&
      Array.isArray(combat.flightHits)&&combat.flightHits.every(id=>count(id,1));
  }
  const districts=['downtown','longwharf','industrial','wooster','airport','suburbs','home'];
  const checkpointEligible=n=>!!(active(n)||n&&typeof n==='object'&&n.district==='waldo'&&!n._v736&&root.__productionDesiredMode!=='goodboys');
  function validWaldoState(w){
    if(!object(w)||!object(w.used)||Object.entries(w.used).some(([id,used])=>!['mow','grill','porch','dish','k734'].includes(id)||used!==true))return false;
    if(!finite(w.waldoX,700,1050)||![-1,1].includes(w.waldoDir)||!finite(w.waldoT,0,1000000000))return false;
    if(w.mow!==null&&(!object(w.mow)||!Array.isArray(w.mow.cells)||w.mow.cells.length!==24||
      w.mow.cells.some(cell=>!count(cell,0,2))||typeof w.mow.done!=='boolean'||
      w.mow.cutSfx!==undefined&&!finite(w.mow.cutSfx,0,1000000000)))return false;
    if(w.repair!==null&&(!object(w.repair)||!['engine','tires','brakes','battery','body'].includes(w.repair.part)||
      !finite(w.repair.marker,0,1)||![-1,1].includes(w.repair.dir)||!count(w.repair.rounds,1,3)||
      !count(w.repair.hits,0,3-w.repair.rounds)))return false;
    return true;
  }
  function validCheckpoint(s){
    const n=s&&s.nightMode;
    if(!standalone(s)||!n||n._v736||n._sector04||n._nightwalker||n._nightSettled||![...districts,'waldo'].includes(n.district)||!finite(n.street,1,['home','waldo'].includes(n.district)?1:2)||!Number.isInteger(n.street))return false;
    if(!finite(s.day,1,100000)||!finite(s.clock,1080,10000000)||![.7,1,1.3].includes(s.diff)||!Array.isArray(s.map)||!s.map.length||s.gameOver||s.inBattle)return false;
    if(!finite(n.x,-100,1900)||!finite(n.y,-2000,900)||!finite(n.w,1,200)||!finite(n.h,1,200)||!finite(n.hp,.001,10000)||!finite(n.cash,0,100000000)||!Number.isInteger(n.kills)||n.kills<0)return false;
    if(!finite(n.vx,-1000,1000)||!finite(n.vy,-1000,1000)||![-1,1].includes(n.face)||!finite(n.cam,-100,1900))return false;
    if(!n.done||typeof n.done!=='object'||Array.isArray(n.done)||Object.entries(n.done).some(([id,done])=>![...districts,'waldoSocial'].includes(id)||done!==true))return false;
    if((n.district==='waldo'||n.waldo!==undefined)&&!validWaldoState(n.waldo))return false;
    if(!Array.isArray(n.platforms)||n.platforms.length>100||n.platforms.some(p=>!p||!finite(p.x,-100,1900)||!finite(p.y,-2000,900)||!finite(p.w,1,1900)||!finite(p.h,1,200)))return false;
    if(!Array.isArray(n.enemies)||n.enemies.length>100||n.enemies.some(e=>!e||!finite(e.x,-300,2100)||!finite(e.y,-2000,900)||!finite(e.w,1,200)||!finite(e.h,1,200)||!finite(e.hp,-100000,100000)||!finite(e.maxHp,1,100000)||e.hp>e.maxHp||typeof e.alive!=='boolean'||e.alive!==(e.hp>0)||!finite(e.dmg,0,10000)||!finite(e.spd,0,100)||!Array.isArray(e.cash)||e.cash.length!==2||!e.cash.every(v=>finite(v,0,100000))))return false;
    if(n._nightCombat!==undefined&&!validCombatState(n._nightCombat))return false;
    if(n.enemies.some(e=>e._nightCombat!==undefined&&!validEnemyCombat(e._nightCombat)))return false;
    if(n._nightLifecycle&&(!finite(n._nightLifecycle.seconds,0,MINUTE_SECONDS)||n._nightLifecycle.exitCommitted))return false;
    if(n.drive&&(![...districts,'waldo'].includes(n.drive.to)||!finite(n.drive.t,0,10000)||!finite(n.drive.dur,1,10000)||n.drive.t>n.drive.dur))return false;
    return ['certs','inv','journal','ach','books','lab','staff','infra'].every(key=>Array.isArray(s[key]))&&['stats','soft','rep'].every(key=>s[key]&&typeof s[key]==='object');
  }
  function readCheckpoint(){
    try{
      const raw=root.localStorage&&root.localStorage.getItem(CHECKPOINT_KEY);
      if(!root.localStorage)return {status:'unavailable',message:'Storage is unavailable. This Night cannot survive a reload.'};
      if(!raw)return {status:'empty'};
      if(raw.length>CHECKPOINT_LIMIT)return {status:'invalid',message:'The saved Night is too large to restore safely.'};
      const record=JSON.parse(raw);
      if(record&&record.version===CHECKPOINT_VERSION&&record.mode==='nightcrawler'&&record.status==='complete')return {status:'empty'};
      if(!record||record.version!==CHECKPOINT_VERSION||record.mode!=='nightcrawler'||(record.status!==undefined&&record.status!=='active')||!finite(record.savedAt,1,Number.MAX_SAFE_INTEGER)||!validCheckpoint(record.state))return {status:'invalid',message:'The saved Night has no valid world checkpoint. Start a new Night explicitly to replace it.'};
      return {status:'ready',state:record.state,savedAt:record.savedAt,raw};
    }catch(e){return {status:'invalid',message:'The saved Night could not be read. Your other campaigns are unchanged.'};}
  }
  function checkpointStatus(){
    const {raw,...record}=readCheckpoint();
    return record;
  }
  function normalizedSnapshot(s){
    // Combat targets are object references. Persist the world once, clear queued
    // player actions, and retain enemy reaction timers/damage without replaying a hit.
    const snapshot=JSON.parse(JSON.stringify(s,(key,value)=>key==='_nightCombat'&&value&&Array.isArray(value.events)?Object.assign({},value,{attack:null,grab:null,dash:null,follow:null,events:[],fx:[],hits:0,stage:0,beat:false}):value));
    const n=snapshot.nightMode;
    snapshot.inDialog=false;snapshot.inBattle=false;snapshot.paused=false;snapshot.moving=false;
    n.block=false;n.jHeld=false;n._737sHeld=false;n.dashT=0;n.vx=0;n.jabAnim=0;n.combo=0;n.hitStop=0;
    n.msg='NIGHT RESUMED — your route and rewards are preserved';n.msgT=0;
    if(n._nightLifecycle)n._nightLifecycle.exitCommitted=false;
    for(const e of n.enemies){if(e._nightCombat)e._nightCombat.held=false;}
    return snapshot;
  }
  function checkpointFailure(reason,message){
    checkpointError=message||'Night progress is not saved. Check browser storage, keep this tab open and retry.';
    root.__nightCheckpointError=String(reason&&reason.message||reason);
    return false;
  }
  function writeCheckpoint(s,record){
    if(s!==state()||!standalone(s))return false;
    try{
      const raw=JSON.stringify(record);
      if(raw.length>CHECKPOINT_LIMIT)return checkpointFailure('oversize-night-world','Night progress is not saved. This run exceeds the checkpoint size limit.');
      const storage=root.localStorage,previous=storage.getItem(CHECKPOINT_KEY);
      let owner=checkpointOwners.get(s);
      if(!owner){owner={expected:previous};checkpointOwners.set(s,owner);}
      // A tab that already observed a different checkpoint (including a
      // completion marker) must not overwrite it on pagehide or during retry.
      if(previous!==owner.expected&&previous!==owner.pending)
        return checkpointFailure('night-slot-changed','The saved Night changed elsewhere. This tab has stopped saving to protect the newer run.');
      // Keep the attempted bytes for a retry if reading after setItem throws.
      // A successful return alone is insufficient in restricted WebViews.
      owner.pending=raw;
      storage.setItem(CHECKPOINT_KEY,raw);
      const stored=storage.getItem(CHECKPOINT_KEY);
      if(stored!==raw){
        // Web Storage is atomic. Also handle adapters that silently truncate
        // a write. Never replace an unrelated value with our prior snapshot.
        if(previous!==null&&stored!==previous&&typeof stored==='string'&&raw.startsWith(stored)&&storage.getItem(CHECKPOINT_KEY)===stored){
          storage.setItem(CHECKPOINT_KEY,previous);
          if(storage.getItem(CHECKPOINT_KEY)!==previous)throw new Error('night-rollback-unverified');
        }
        return checkpointFailure('night-write-unverified');
      }
      owner.expected=raw;delete owner.pending;
      checkpointError=null;root.__nightCheckpointError=null;
      return true;
    }catch(e){return checkpointFailure(e);}
  }
  function completeCheckpoint(s){return writeCheckpoint(s,{version:CHECKPOINT_VERSION,mode:'nightcrawler',status:'complete',savedAt:Date.now(),profile:{day:s.day,clock:s.clock,budget:s.budget,diff:s.diff}});}
  function saveCheckpoint(s){
    s=s||state();if(s!==state()||!standalone(s))return false;
    if(!s.nightMode){if(s.meta.nightVisit&&s.meta.nightVisit.active===false)return completeCheckpoint(s);return false;}
    // The after-hours menu can hold the street object after its checkpoint
    // has retired. A visibility event here must never revive the paid route.
    if(s.nightMode._nightLifecycle?.exitCommitted||pendingExit.has(s.nightMode))return false;
    try{
      if(!validCheckpoint(s))throw new Error('invalid-night-world');
      const snapshot=normalizedSnapshot(s);
      if(!validCheckpoint(snapshot))throw new Error('invalid-night-snapshot');
      return writeCheckpoint(s,{version:CHECKPOINT_VERSION,mode:'nightcrawler',status:'active',savedAt:Date.now(),state:snapshot});
    }catch(e){return checkpointFailure(e,'Night progress could not be checkpointed safely. Keep this tab open.');}
  }
  function resumeCheckpoint(){
    const record=readCheckpoint();if(record.status!=='ready'||!root.TechOpsRestoreNightState)return false;
    const restored=normalizedSnapshot(record.state),s=root.TechOpsRestoreNightState(restored);if(!s)return false;
    checkpointOwners.set(s,{expected:record.raw});
    const n=s.nightMode;try{if(typeof NM!=='undefined')NM=n;}catch(_){}try{root.NM=n;}catch(_){}
    if(root.TechOpsModeShell)root.TechOpsModeShell.enterNight(s);
    n.msgT=(root.performance?root.performance.now():0)+3600;observed=n;chapterKey='';checkpointAge=0;checkpointMark='';resetInput();
    if(root.TechOpsCameraDirector)root.TechOpsCameraDirector.reset('nightcrawler');
    root.__nightCheckpointResumed={savedAt:record.savedAt,district:n.district,street:n.street};return true;
  }
  function checkpointFrame(dt){
    const s=state(),n=world();if(!standalone(s)||!checkpointEligible(n)||n._sector04||n._nightwalker||blocked())return;
    checkpointAge+=Math.min(.1,Math.max(0,Number(dt)||0));
    const mark=[n.district,n.street,n.cash,n.kills,Object.keys(n.done||{}).join(','),n.drive&&n.drive.to||'',n.drive?.roam?.next,n.drive?.roam?.goal].join('|');
    if(checkpointAge>=5||mark!==checkpointMark){saveCheckpoint(s);checkpointAge=0;checkpointMark=mark;}
  }
  function returnToTitle(){
    // Closing a menu can unpause physics before the browser delivers
    // pagehide. Preserve the exact checkpoint the player just confirmed.
    const n=world();
    if(!n||typeof root.location?.reload!=='function')return false;
    pendingExit.add(n);
    if(root.closeDlg)root.closeDlg();clearNightSelection();root.__techopsAlternateStartMode=null;
    root.location.reload();return true;
  }
  function saveFailureDialog(title,options){
    const s=state(),n=world();
    let open=true;
    dialog(title,checkpointError,options.map(option=>({t:option.t,f:()=>{
      if(!open||state()!==s||world()!==n)return false;
      open=false;return option.f();
    }})));
    return false;
  }
  function saveAndReturn(){
    const s=state(),n=world();
    if(!standalone(s)||!n||pendingExit.has(n)||n._nightLifecycle?.exitCommitted)return false;
    if(!saveCheckpoint())return saveFailureDialog('NIGHT NOT SAVED',[
      {t:'Retry saving and return',f:saveAndReturn},{t:'Keep playing',f:root.closeDlg}
    ]);
    return returnToTitle();
  }
  function saveGame(){try{if(typeof save==='function')return save();if(root.save)return root.save();}catch(e){root.__nightSaveError=String(e);}return false;}
  function clockLabel(minutes){const m=((Math.floor(Number(minutes)||0)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');}
  function resetInput(){
    try{const k=typeof keys!=='undefined'?keys:root.keys;if(k)Object.keys(k).forEach(key=>k[key]=false);}catch(_){}
    try{const j=typeof joy!=='undefined'?joy:root.joy;if(j){j.x=0;j.y=0;}}catch(_){}
    if(root.TechOpsNightInput)root.TechOpsNightInput.reset();
  }
  function beforeEnter(s){
    if(!s||s.nightMode||root.__productionDesiredMode==='goodboys')return;
    prepareRoad();
    s.meta=s.meta||{};
    if(!s.meta.nightVisit||!s.meta.nightVisit.active||s.meta.nightVisit.day!==s.day)
      s.meta.nightVisit={active:true,day:s.day,returnClock:s.meta._char==='nightcrawler'?540:s.clock,clock:Math.max(1080,s.clock||0),weather:s.weather};
    s._modeEpoch=(s._modeEpoch||0)+1;
  }
  function onEntered(s,n){
    if(!s||!active(n))return;
    if(standalone(s)&&!checkpointOwners.has(s)){
      // A fresh, explicit title launch can replace the slot visible at entry.
      // A failed first read must not grant permission to replace unknown data.
      let expected=null;
      try{expected=root.localStorage.getItem(CHECKPOINT_KEY);}catch(e){checkpointFailure(e);}
      checkpointOwners.set(s,{expected});
    }
    const visit=s.meta&&s.meta.nightVisit;
    if(visit&&visit.active&&visit.day===s.day)s.clock=Math.max(s.clock||1080,Number(visit.clock)||1080);
    n._nightLifecycle={seconds:0,weather:'rain',exitCommitted:false};
    ['toast','chaos-banner'].forEach(id=>{const item=el(id);if(item)item.classList.add('hidden');});
    resetInput();observed=n;chapterKey='';
    if(root.dispatchEvent&&root.CustomEvent)root.dispatchEvent(new root.CustomEvent('techops:night-entered',{detail:{state:s,night:n}}));
  }
  function advance(minutes){
    const s=state(),n=world(),amount=Number(minutes);
    if(!s||!active(n)||!Number.isFinite(amount)||amount<=0)return false;
    s.clock=(Number(s.clock)||1080)+amount;
    if(s.meta&&s.meta.nightVisit)s.meta.nightVisit.clock=s.clock;
    return true;
  }
  function visible(id){const item=el(id);if(!item||item.hidden||item.classList.contains('hidden'))return false;const st=root.getComputedStyle?root.getComputedStyle(item):item.style;return !st||(st.display!=='none'&&st.visibility!=='hidden');}
  // Load the road and street mix only for ordinary Night travel. Keep
  // existing instant routes playable if any optional resource fails.
  let loadingRoad=false,roadReady=false;
  function prepareRoad(){
    if(loadingRoad||!root.document?.head?.appendChild||!root.document.createElement)return;
    loadingRoad=true;
    const essential=['runtime_ride.css','runtime_ride_art.js','runtime_ride.js'];
    const files=[...essential,'runtime_ride_roam.js','runtime_ride_map.js','runtime_ride_map.css','runtime_ride_radio.js','runtime_night_ambience.js'];
    let pending=essential.length+1,failed=false;
    function ready(){
      roadReady=true;
      if(failed||!root.TechOpsRide||!root.TechOpsRideArt)root.__rideUnavailable=true;
    }
    for(const file of files){
      const css=file.endsWith('.css');
      const tag=root.document.createElement(css?'link':'script');
      const url=file+'?v=20261212-harbor-grid';
      if(css){tag.rel='stylesheet';tag.href=url;}else tag.src=url;
      if(essential.includes(file)||file==='runtime_ride_roam.js'){
        tag.onload=()=>{if(!--pending)ready();};
        tag.onerror=()=>{if(essential.includes(file))failed=true;if(!--pending)ready();};
      }
      root.document.head.appendChild(tag);
    }
    if(root.setTimeout)root.setTimeout(()=>{if(!roadReady){failed=true;ready();}},8000);
  }
  function blocked(){
    const s=state();
    return !s||!!(root.TechOpsRide?.paused(s.nightMode)||s.inDialog||s.inBattle||s.paused||s.gameOver||transition||root.document&&root.document.hidden||['panel','eod','v67-settings'].some(visible)||root.TechOpsPresentationDirector&&root.TechOpsPresentationDirector.isBlocking());
  }
  function tick(dt){
    const s=state(),n=world();if(!s||!active(n)||blocked())return false;
    if(!n._nightLifecycle)onEntered(s,n);
    const raw=Number(dt),delta=Number.isFinite(raw)?Math.min(.1,Math.max(0,raw)):0,rt=n._nightLifecycle;
    rt.seconds+=delta;
    while(rt.seconds+1e-9>=MINUTE_SECONDS){rt.seconds=Math.max(0,rt.seconds-MINUTE_SECONDS);advance(1);if(Math.floor(s.clock)%12===0)saveGame();}
    return true;
  }
  function atHome(){const n=world();return !!(active(n)&&!n._sector04&&!n._nightwalker&&n.district==='home'&&!n.drive&&Math.abs(n.x+n.w/2-HOME_X)<=86&&Math.abs(n.y+n.h-FLOOR)<=22);}
  function clearNightSelection(){
    const s=state(),router=root.TechOpsProductionModeRouter;
    if(router&&router.setDesired)router.setDesired(null);
    root.__productionDesiredMode=null;root.__productionActiveMode='day';root.__v737NightStartIntent=false;
    try{if(root.localStorage&&root.localStorage.getItem('techops_char')==='nightcrawler')root.localStorage.removeItem('techops_char');}catch(_){}
    if(s&&s.meta&&s.meta._char==='nightcrawler')delete s.meta._char;
  }
  function restoreDayShell(){
    clearNightSelection();
    ['hud','dialogue','panel','battle','eod','quest-tracker'].forEach(id=>{const item=el(id);if(item){item.style.removeProperty('display');item.style.removeProperty('visibility');}});
    if(el('hud'))el('hud').classList.remove('hidden');
    if(el('v55-nmbtns'))el('v55-nmbtns').classList.remove('on');
    if(el('tb-interact')){el('tb-interact').textContent='A';el('tb-interact').dataset.v55='false';}
    if(ui)ui.host.hidden=true;
    resetInput();if(root.TechOpsNightInput)root.TechOpsNightInput.sync();
  }
  function endVisit(s){if(s&&s.meta&&s.meta.nightVisit)s.meta.nightVisit.active=false;if(s)s._modeEpoch=(s._modeEpoch||0)+1;restoreDayShell();observed=null;chapterKey='';}
  function detachNight(){
    const s=state(),n=world();if(!s||!active(n))return false;
    if(root.TechOpsNightCombat)root.TechOpsNightCombat.cancel(n);
    if(!n._nightSettled){s.budget=(s.budget||0)+(n.cash||0);n._nightSettled=true;}
    if(el('quest-tracker')&&!n._qtHidden)el('quest-tracker').classList.remove('hidden');
    s.nightMode=null;try{if(typeof NM!=='undefined')NM=null;}catch(_){}try{root.NM=null;}catch(_){}
    s.inDialog=false;endVisit(s);
    if(root.TechOpsModeShell&&root.TechOpsModeShell.exitNight)root.TechOpsModeShell.exitNight(s);
    return true;
  }
  function campaignState(){try{return root.TechOpsCampaign&&root.TechOpsCampaign.load(root.localStorage);}catch(e){root.__nightCampaignError=String(e);return null;}}
  function resumeDay(){
    const s=state(),n=world();if(!s||!active(n)||standalone(s))return false;
    const c=campaignState(),visit=s.meta&&s.meta.nightVisit;if(!c)return false;
    if(n._sector04&&root.TechOpsSector04Runtime){root.TechOpsSector04Runtime.retreatToDayInvestigation(c,n);root.TechOpsCampaign.save(c,root.localStorage);}
    const tuesday=!!c.flags.tuesday_morning_reached;
    return playTransition(tuesday?'night_sector_dawn':'night_return_investigation',()=>{
      detachNight();
      const targetDay=c.campaign&&c.campaign.day||visit&&visit.day||s.day,rebuild=s.day!==targetDay;
      s.day=targetDay;s.clock=tuesday?540:visit&&visit.returnClock<1020?visit.returnClock:540;
      if(rebuild&&root.setupDay)root.setupDay();
      if(!rebuild&&visit&&visit.weather)s.weather=visit.weather;
      if(root.TechOpsCampaignNativeAct1)root.TechOpsCampaignNativeAct1.ensureWorld();
      if(root.updateHUD)root.updateHUD();saveGame();
    });
  }
  function dialog(title,text,options){if(!root.dlg)return false;const box=el('dialogue');if(box){box.style.removeProperty('display');box.style.removeProperty('visibility');}root.dlg(title,text,options);return true;}
  function openCampaign(){
    if(!active(world())||transition)return false;
    if(world()._nightwalker){
      const runtime=world()._nightwalker.runtimeId==='deadAir'?root.TechOpsDeadAirRuntime:root.TechOpsNightwalkerRuntime;
      if(runtime)return runtime.openJournal();
    }
    if(standalone(state())){
      const options=[{t:'Save Night and return to title',f:saveAndReturn},{t:'Back to the street',f:root.closeDlg}];
      if(root.TechOpsNightwalkerRuntime)options.unshift({t:'NIGHTWALKER — West Annex field report',f:()=>{if(root.closeDlg)root.closeDlg();root.TechOpsNightwalkerRuntime.enterBrowser();}});
      if(root.TechOpsDeadAirRuntime)options.unshift({t:'NIGHTWALKER — Dead Air at Pier 7',f:()=>{if(root.closeDlg)root.closeDlg();root.TechOpsDeadAirRuntime.enterBrowser();}});
      return dialog('AFTER HOURS — STANDALONE RUN','Your Night route saves separately. Each field report has its own save; neither route can change Day-campaign story objectives.',options);
    }
    const c=campaignState();if(!c)return dialog('NIGHT WALKER // CAMPAIGN','Campaign data is unavailable. Your progress has not been changed.',[{t:'Back',f:root.closeDlg}]);
    const f=c.flags,options=[],evidence=c.evidence&&c.evidence.ghostIdentityEvidence;let text;
    if(f.tuesday_morning_reached){text='<b>AFTER HOURS — COMPLETE</b><br>The next campaign beat continues in the day shift. Your evidence and choices are preserved.';options.push({t:'Return to the day campaign',f:resumeDay});}
    else if(!f.day_work_unlocked){text='<b>CHAPTER I — AFTER HOURS</b><br>Complete the Day 1 standup and workstation opening to unlock Sector 04. Free roam is not the story campaign.';options.push({t:'Resume the daytime opening',f:resumeDay});}
    else{
      text='<b>CHAPTER I — AFTER HOURS // SECTOR 04</b><br>Observe → investigate → reveal the dependency → sever → verify.<br><br>'+(evidence&&evidence.status==='established'?'Identity evidence recorded. Trace the controller.':'Identity evidence missing. Investigate Impossible Access in Security Ops; damage alone cannot resolve this encounter.');
      if(root.TechOpsSector04Runtime)options.push({t:world()._sector04?'Continue Sector 04 investigation':'Enter Sector 04 — story campaign',f:()=>{if(root.closeDlg)root.closeDlg();root.TechOpsSector04Runtime.enterBrowser();}});
      options.push({t:'Return to daytime investigation',f:resumeDay});
    }
    options.push({t:'Back to Night Walker',f:root.closeDlg});return dialog('NIGHT WALKER // CAMPAIGN',text,options);
  }
  function openHome(){
    const n=world();if(!atHome()||transition||n._nightLifecycle&&n._nightLifecycle.exitCommitted)return false;
    const solo=standalone(state());
    return dialog("MIKE'S HOUSE",'The porch light is still on. The city can wait.<br><br>'+(solo?'Sleep finishes this standalone Night and returns to the title with your debrief. Your Day campaign stays separate.':'Sleep ends this night through the normal day review. Campaign progress is kept; sleeping does not complete story objectives.'),[
      {t:solo?'Sleep — finish this Night run':'Sleep — return to day mode',f:sleep},{t:solo?'Open the run menu':'Read the campaign journal',f:openCampaign},{t:'Stay out tonight',f:root.closeDlg}
    ]);
  }
  function sleep(){if(!atHome())return false;return playTransition('night_home_return',()=>root.exitNight(true));}
  function syncTransitionControls(token){
    if(!token||token!==transition||token.completed||!root.document)return;
    const overlay=el('v725-cine'),shared=overlay&&overlay.querySelector('.day-cine-touch');
    if(shared){
      const fallback=token.fallback;
      if(fallback){
        const hadFocus=root.document.activeElement===fallback;fallback.remove();token.fallback=null;
        const next=shared.querySelector('.day-cine-pause');if(hadFocus&&next&&!root.document.hidden)next.focus({preventScroll:true});
      }
      return;
    }
    if(token.fallback)return;
    const b=root.document.createElement('button');b.id='night-home-skip';b.type='button';b.textContent='Skip transition';
    b.onclick=()=>{
      if(token.completed||transition!==token||state()!==token.state||world()!==token.night||root.document.hidden||root.v725!==token.renderer)return;
      if(token.renderer&&typeof token.renderer.skip==='function')token.renderer.skip();
    };
    token.fallback=b;(overlay||root.document.body).appendChild(b);b.focus({preventScroll:true});
  }
  function playTransition(id,done){
    const s=state(),n=world();if(!active(n)||transition)return false;
    if(root.closeDlg)root.closeDlg();
    const director=root.TechOpsPresentationDirector,claim=director&&director.begin({id,owner:'runtime_night',mode:'nightcrawler',kind:'transition',blocking:true});
    if(director&&!claim)return false;
    const token={serial:++tokenSerial,state:s,night:n,claim,completed:false};transition=token;s.inDialog=true;resetInput();
    function finish(){
      if(token.completed)return;token.completed=true;
      if(director&&claim)director.end(claim,'completed');if(transition===token)transition=null;
      if(token.fallback){token.fallback.remove();token.fallback=null;}
      if(state()!==s||world()!==n)return;
      s.inDialog=false;resetInput();done();
    }
    token.finish=finish;
    try{
      if(root.v725&&root.v725.play&&registerScenes()&&root.v725.play(id,finish)){
        token.renderer=root.v725;syncTransitionControls(token);return true;
      }
    }catch(e){root.__nightCinematicError=String(e);}
    return dialog('HOME / MORNING','The night gives way to morning.',[{t:'Continue to day mode',f:()=>{if(root.closeDlg)root.closeDlg();finish();}}]);
  }
  function house(x,door,floor,scale,dawn){
    x.save();x.translate(door,floor);x.scale(scale,scale);
    x.fillStyle=dawn?'#32445a':'#111e32';x.fillRect(-130,-180,290,180);
    x.fillStyle=dawn?'#1e2b40':'#09121f';x.beginPath();x.moveTo(-155,-180);x.lineTo(10,-257);x.lineTo(180,-180);x.fill();
    x.fillStyle='#384453';for(let y=-168;y<-8;y+=20)x.fillRect(-125,y,280,2);
    x.fillStyle='#f5ce87';x.fillRect(-90,-133,46,55);x.fillRect(78,-133,46,55);
    x.fillStyle='#394352';x.fillRect(-69,-133,4,55);x.fillRect(99,-133,4,55);
    x.fillStyle='#283c4b';x.fillRect(-22,-100,48,100);x.strokeStyle='#a4bac5';x.strokeRect(-22,-100,48,100);
    x.fillStyle='#ffdb97';x.fillRect(16,-46,4,4);x.fillRect(-6,-116,16,9);
    x.fillStyle='rgba(255,215,143,.12)';x.beginPath();x.moveTo(2,-105);x.lineTo(-58,7);x.lineTo(64,7);x.fill();
    x.fillStyle='#9dacb7';x.fillRect(-32,-4,68,4);x.restore();
  }
  function drawHome(x,n){if(!x||!active(n)||n.district!=='home')return;const painted=root.TechOpsSceneArt&&root.TechOpsSceneArt.ready(n);if(!painted)house(x,HOME_X-(n.cam||0),FLOOR,1,false);x.save();x.textAlign='center';x.font='bold 13px monospace';x.fillStyle='#ffe6b7';if(!painted)x.fillText("MIKE'S HOUSE",HOME_X-(n.cam||0),FLOOR-272);if(atHome()){x.font='12px monospace';x.fillText('E / A — ENTER',HOME_X-(n.cam||0),FLOOR-135);}x.restore();}
  function registerScenes(){
    const cine=root.v725;if(!cine||!cine.register||!cine.h)return false;
    const h=cine.h,small=reduced(),duration=small?1100:2200;
    const exterior=(x,tm,local)=>{h.bg(x,'#090f1b');h.cityGlow(x,small?0:tm);house(x,845,570,1.7,false);h.mike(x,'right0',515+(small?0:Math.min(130,local/15)),575,138);if(root.nmCar)root.nmCar(x,285,570,270,small?0:tm);};
    const interior=x=>{h.bg(x,'#101827');h.panel(x,370,170,530,365,'#202c3d');x.fillStyle='#b38a5e';x.fillRect(465,450,375,14);x.fillStyle='#ebc98b';x.fillRect(710,280,85,65);x.fillStyle='#596378';x.fillRect(750,345,7,102);h.mike(x,'down0',575,470,155);};
    const dawn=x=>{const g=x.createLinearGradient(0,64,0,650);g.addColorStop(0,'#233c62');g.addColorStop(1,'#dda976');x.fillStyle=g;x.fillRect(0,64,1280,592);house(x,680,600,1.7,true);h.txt(x,'MORNING',220,185,28,'#fff0d5','center',true);h.txt(x,'A new shift. The same unfinished questions.',640,615,18,'#fff0d5','center',true);};
    const specs=[['night_home_return','HOME BEFORE MORNING','The key turns. The city stays outside.','Mike sets the night down, one piece at a time.'],['night_return_investigation','BACK TO THE INVESTIGATION','Some answers are not out here in the dark.','Return to the day shift. The evidence is still waiting.'],['night_sector_dawn','AFTER HOURS / TUESDAY','One violin note behind a locked door. Then silence.','YOU ARE FIXING THE SYMPTOMS.  Mike: Then show me the problem.']];
    specs.forEach(([id,title,first,second])=>cine.register(id,{title,cues:{0:'silence',1:'silence',2:'silence'},shots:[{dur:duration,cap:first,draw:exterior},{dur:duration,cap:second,draw:interior},{dur:duration,cap:'Morning comes. The queue is waiting.',draw:dawn}]}));return true;
  }
  function ensureUI(){
    if(ui||!root.document||!root.document.body)return ui;
    const style=root.document.createElement('style');style.id='night-lifecycle-style';style.textContent=`
#night-runtime-ui[hidden],#night-runtime-ui [hidden]{display:none!important}
#night-runtime-ui{position:absolute;inset:0;pointer-events:none;z-index:58;--night-hud-safe-top:env(safe-area-inset-top,0px);--night-hud-safe-right:env(safe-area-inset-right,0px);--night-hud-safe-bottom:env(safe-area-inset-bottom,0px);--night-hud-safe-left:env(safe-area-inset-left,0px)}
#night-hud-safe-area{position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;box-sizing:content-box;padding-top:var(--night-hud-safe-top,0px);padding-right:var(--night-hud-safe-right,0px);padding-bottom:var(--night-hud-safe-bottom,0px);padding-left:var(--night-hud-safe-left,0px)}
#night-campaign,#night-home-interact,#night-home-skip{pointer-events:auto;min-height:44px;border:1px solid #859ba8;border-radius:5px;background:#0b1525ed;color:#e2edf0;padding:10px 15px;font:12px monospace;cursor:pointer}
#night-campaign{position:absolute;right:max(12px,env(safe-area-inset-right));top:70px}
#night-runtime-ui #night-campaign[data-readable-hud="true"]{box-sizing:border-box;width:122px;min-width:122px;max-width:none!important;height:44px;min-height:44px!important;padding:6px!important;font:13px/1.15 monospace!important;white-space:nowrap;opacity:1!important}
#night-home-interact{position:absolute;bottom:max(165px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%)}
#night-home-skip{position:fixed;right:16px;top:max(62px,env(safe-area-inset-top));z-index:2147483647}
#night-checkpoint-status{position:absolute;left:12px;right:12px;bottom:max(112px,env(safe-area-inset-bottom));color:#ffe0a2;background:#251b15ed;padding:8px;font:12px/1.4 monospace;text-align:center}
#night-chapter{position:absolute;top:140px;left:50%;transform:translateX(-50%);width:min(70%,570px);text-align:center;background:linear-gradient(90deg,transparent,#081020de,transparent);color:#e9e9de;padding:14px;font:18px/1.5 monospace;letter-spacing:2px;transition:opacity .6s}
#night-runtime-ui #night-chapter[data-place="true"]{
  display:flex;align-items:center;gap:11px;box-sizing:border-box;width:max-content;max-width:calc(100% - 24px);
  padding:9px 18px 10px 10px;text-align:left;background:linear-gradient(105deg,#0a2232f7,#061525fa);
  border:1px solid #56788a;border-radius:10px;box-shadow:0 3px 0 #021022a6,0 8px 16px #0209175c;
  color:#f4fbff;letter-spacing:0;transition:opacity .32s;animation:night-location-in .27s ease-out
}
#night-chapter[data-place="true"] i{display:grid;place-items:center;flex:none;width:38px;height:38px;background:#081523;border:1px solid currentColor;border-radius:50%;color:var(--location,#79eee0)}
#night-chapter i svg{width:22px;height:22px}
#night-chapter[data-place="true"] span{min-width:0}
#night-chapter[data-place="true"] small{display:block;color:var(--location,#79eee0);font:700 11px/1.35 ui-monospace,monospace;letter-spacing:.09em;text-transform:uppercase}
#night-chapter[data-place="true"] strong{display:block;font:750 21px/1.17 system-ui,sans-serif;letter-spacing:-.02em}
@keyframes night-location-in{from{opacity:0;transform:translate(-50%,-5px)}}
@media(max-width:540px){
  #night-runtime-ui #night-chapter[data-place="true"]{padding:6px 12px 7px 7px;gap:8px}
  #night-chapter[data-place="true"] i{width:32px;height:32px}
  #night-chapter[data-place="true"] strong{font-size:17px}
}
@media(max-height:500px){
  #night-runtime-ui #night-chapter[data-place="true"]{padding:4px 11px;gap:8px;border-radius:6px}
  #night-chapter[data-place="true"] i{width:21px;height:21px;border:0;background:none}
  #night-chapter i svg{width:19px;height:19px}
  #night-chapter[data-place="true"] span{display:flex;align-items:center;gap:9px}
  #night-chapter[data-place="true"] strong{font-size:15px;border-left:1px solid #56788a;padding-left:9px}
}
/* The short landscape title must scroll rather than clip its mode buttons. */
#title-screen{overflow-y:auto;touch-action:pan-y;overscroll-behavior:contain;justify-content:flex-start;padding-top:max(20px,env(safe-area-inset-top));padding-bottom:max(24px,env(safe-area-inset-bottom))}
#title-screen>*{flex-shrink:0}
#title-screen>:first-child{margin-top:auto}#title-screen>:last-child{margin-bottom:auto}
@media(max-height:500px){#title-screen{gap:10px}#title-logo .t-line1{font-size:28px}#title-logo .t-line2{font-size:36px}#title-screen .big-btn{padding:10px 24px}}
@media(max-width:650px){#night-campaign{top:64px;font-size:11px;padding:8px}#night-chapter{font-size:13px}}
@media(prefers-reduced-motion:reduce){#night-chapter,#night-runtime-ui #night-chapter[data-place="true"]{transition:none;animation:none}}
`;
    root.document.head.appendChild(style);
    const host=root.document.createElement('div');host.id='night-runtime-ui';host.hidden=true;
    const safeArea=root.document.createElement('div');safeArea.id='night-hud-safe-area';safeArea.setAttribute('aria-hidden','true');
    const campaign=root.document.createElement('button');campaign.id='night-campaign';campaign.textContent='CAMPAIGN [C]';campaign.onclick=openCampaign;
    const home=root.document.createElement('button');home.id='night-home-interact';home.textContent="Enter Mike's house";home.onclick=openHome;
    const chapter=root.document.createElement('div');chapter.id='night-chapter';chapter.setAttribute('aria-live','polite');
    const checkpoint=root.document.createElement('div');checkpoint.id='night-checkpoint-status';checkpoint.setAttribute('role','status');checkpoint.hidden=true;
    host.append(safeArea,campaign,home,chapter,checkpoint);(el('game-wrap')||root.document.body).appendChild(host);ui={host,campaign,home,chapter,checkpoint};return ui;
  }
  // Once the Charger parks, echo the atlas pin and street. Never write
  // itinerary data into a save or make the street depend on optional art.
  function locationTitle(view,n,dt,shown,canvasTop){
    const title=view.chapter;
    if(n.drive||n._nightwalker){chapterKey='';title.style.display='none';return;}
    const key=n.district+':'+n.street,place=!n._sector04&&root.TechOpsRideRoam?.places?.[n.district];
    const icon=place&&root.TechOpsRideMap?.icon;
    if(key!==chapterKey||place!==view.place||icon!==view.icon){
      if(key!==chapterKey){chapterKey=key;chapterAge=0;}
      view.place=place;view.icon=icon;
      title.setAttribute('data-place',String(!!place));
      title.style.top='';
      if(place){
        const pin=root.document.createElement('i'),copy=root.document.createElement('span');
        const area=root.document.createElement('small'),street=root.document.createElement('strong');
        pin.innerHTML=icon?.(n.district)||'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2"/></svg>';
        area.textContent=place.area||place.district;
        street.textContent=n.district==='home'?'Mike’s house':place.street;
        title.style.setProperty('--location',place.accent);
        copy.append(area,street);title.replaceChildren(pin,copy);
      }else{
        const d=root.TechOpsNightDistricts?.[n.district];
        title.textContent=n._sector04?'CHAPTER I — AFTER HOURS / SECTOR 04':n.district==='home'?"HOME STREET / MIKE'S HOUSE":(d?.name||n.district.toUpperCase())+' / STREET '+n.street;
      }
    }
    if(shown)chapterAge+=Math.min(.1,Math.max(0,Number(dt)||0));
    let visible=chapterAge<2.6;
    if(visible&&place){
      const hud=root.__techOpsNightHudEvidence;
      if(hud?.mode==='night'&&!hud.driving&&!hud.blocked&&Number.isFinite(hud.bottom)&&hud.viewport?.height){
        const height=hud.viewport.height,top=hud.bottom+(height<=500?6:10);
        // Captions and combat prompts take priority in the play area.
        if(top+(height<=500?32:62)>height*.55)visible=false;
        const y=top+canvasTop+'px';
        if(title.style.top!==y)title.style.top=y;
      }
    }
    title.style.display='';title.style.opacity=visible?'1':'0';
  }
  function presentation(dt){
    const n=world(),view=ensureUI();if(!view)return;
    const shown=active(n)&&!blocked();view.host.hidden=!shown;view.home.hidden=!atHome();
    const campaignLabel=standalone(state())?'RUN MENU [C]':'CAMPAIGN [C]';
    // Preserve the native pointer target between down/up on different frames.
    if(view.campaign.textContent!==campaignLabel)view.campaign.textContent=campaignLabel;
    // The canvas HUD reserves this DOM control's exact CSS rectangle. Compute
    // directly from the shared passive layout so startup/rotation cannot use a
    // stale prior-frame receipt, and retain the original campaign click owner.
    const hud=root.TechOpsRuntimeHud,canvas=typeof cv!=='undefined'?cv:root.cv||el('game');
    let canvasTop=0;
    if(hud&&canvas&&hud.handles(n)){
      const menu=hud.layout(hud.viewport(canvas)).menu,rect=canvas.getBoundingClientRect&&canvas.getBoundingClientRect(),host=view.host.getBoundingClientRect&&view.host.getBoundingClientRect();
      if(view.campaign.getAttribute('data-readable-hud')!=='true')view.campaign.setAttribute('data-readable-hud','true');
      canvasTop=rect&&host?rect.top-host.top:0;
      const left=(menu.x+(rect&&host?rect.left-host.left:0))+'px',top=(menu.y+canvasTop)+'px';
      if(view.campaign.style.left!==left)view.campaign.style.left=left;
      if(view.campaign.style.top!==top)view.campaign.style.top=top;
      if(view.campaign.style.right!=='auto')view.campaign.style.right='auto';
    }else{
      if(view.campaign.getAttribute('data-readable-hud')!=='false')view.campaign.setAttribute('data-readable-hud','false');
      ['left','top','right'].forEach(key=>{if(view.campaign.style[key])view.campaign.style.removeProperty(key);});
    }
    view.checkpoint.hidden=!checkpointError||!standalone(state())||!!(world()&&world()._nightwalker);view.checkpoint.textContent=world()&&world()._nightwalker?'':checkpointError||'';
    if(!active(n))return;
    locationTitle(view,n,dt,shown,canvasTop);
    if(el('v55-nmbtns'))el('v55-nmbtns').classList.toggle('on',shown);
    if(root.TechOpsNightInput)root.TechOpsNightInput.sync();
    else if(el('tb-interact'))el('tb-interact').textContent=atHome()?'A':'👊';
  }
  function frame(dt){
    const s=state(),n=world();
    if(root.__productionDesiredMode==='nightcrawler'||(active(n)&&!n._nightwalker&&!n._sector04))prepareRoad();
    if((n?.drive?.ride||n?.drive?.roam!==undefined)&&active(n)){
      if(loadingRoad&&!roadReady)return true;
      if(root.__rideUnavailable||!root.TechOpsRide?.valid(n.drive)){
        // Broken free-roam data may point through a cleared district.
        // Retain the street we actually entered instead of reopening it.
        if(n.drive.roam!==undefined){
          n.drive=null;resetInput();
          root.toast?.('Drive unavailable. Returned to your parked Charger.',4300);
        }else n.drive={to:n.drive.to,t:0,dur:1500};
      }
    }
    if(!n?.drive?.ride||s.inDialog||!active(n))root.TechOpsRide?.release();
    if(transition&&(transition.state!==s||transition.night!==n))transition.finish();
    if(transition&&transition.renderer)syncTransitionControls(transition);
    if(!s||!active(n)){if(standalone(s)&&checkpointEligible(n))checkpointFrame(dt);if(ui)ui.host.hidden=true;if(s&&s.meta&&s.meta.nightVisit&&visible('eod')){if(root.draw)root.draw();return true;}return false;}
    if(observed!==n){if(!n._nightLifecycle)onEntered(s,n);observed=n;}
    // Repair only a flag with no visible modal/claim before deciding to pause.
    // The older dispatch paused before the guard could perform this repair.
    const guard=root.TechOpsProductionWrapperGuard;if(guard&&guard.repairStaleDialog)guard.repairStaleDialog();
    if(tick(dt)&&root.stepNM)root.stepNM(dt);
    if(active(world())){
      ensureUI(); // Resolve safe-area padding before the first canvas HUD draw.
      const driving=world()?.drive?.ride&&!s.inDialog&&root.TechOpsRide?.present(s,world());
      if(!driving&&root.drawNM)root.drawNM();
      checkpointFrame(dt);
      if(driving){chapterKey='';if(ui)ui.host.hidden=true;}
      else presentation(dt);
      // The recovery compositor may step only when this authoritative frame
      // heartbeat is stale. Stamp after a successful Night render.
      root.__nightRuntimeLastOk=Date.now?Date.now():0;
    }else{if(ui)ui.host.hidden=true;if(root.draw)root.draw();}
    return true;
  }
  function install(){
    if(installed)return;installed=true;
    const oldClock=root.advanceClock;if(oldClock)root.advanceClock=function(minutes){if(active(world()))return advance(minutes);return oldClock.apply(this,arguments);};
    if(root.fmtClock)root.fmtClock=clockLabel;
    const oldInteract=root.interact;if(oldInteract)root.interact=function(){if(atHome()&&!blocked())return openHome();return oldInteract.apply(this,arguments);};
    const oldExit=root.exitNight;if(oldExit)root.exitNight=function(){
      const n=world();if(!active(n))return n?oldExit.apply(this,arguments):false;
      n._nightLifecycle=n._nightLifecycle||{};if(n._nightLifecycle.exitCommitted)return false;
      // Retire the recovery snapshot before reward settlement. If storage fails,
      // no completed-run claim is made and a reload cannot pay the same run twice.
      const s=state();
      if(standalone(s)){
        if(pendingExit.has(n))return false;
        pendingExit.add(n);
        if(!completeCheckpoint(s)){
          const homeSafe=arguments[0];
          return saveFailureDialog('NIGHT RESULT NOT SAVED',[
            {t:'Retry saving this result',f:()=>{
              pendingExit.delete(n);
              if(root.closeDlg)root.closeDlg();
              return root.exitNight(homeSafe);
            }},
            {t:'Return to title without this result',f:returnToTitle}
          ]);
        }
        pendingExit.delete(n);
      }
      n._nightLifecycle.exitCommitted=true;clearNightSelection();return oldExit.apply(this,arguments);
    };
    const oldCar=root.nmCarMenu;if(oldCar)root.nmCarMenu=function(){const result=oldCar.apply(this,arguments),options=el('dlg-options');if(active(world())&&!world()._sector04&&!world()._nightwalker&&options&&!el('night-campaign-route')){const b=root.document.createElement('button');b.id='night-campaign-route';b.textContent=standalone(state())?'Run menu · Save or view reports':'CAMPAIGN — After Hours / Sector 04';b.onclick=openCampaign;options.prepend(b);}return result;};
    if(root.document)root.document.addEventListener('keydown',e=>{if(!active(world()))return;if(transition&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(root.v725)root.v725.skip();return;}if(blocked())return;if(e.key.toLowerCase()==='c'){e.preventDefault();e.stopImmediatePropagation();openCampaign();}else if(atHome()&&e.key.toLowerCase()==='e'){e.preventDefault();e.stopImmediatePropagation();openHome();}},true);
    if(root.addEventListener)root.addEventListener('pagehide',()=>{if(standalone(state())&&checkpointEligible(world()))saveCheckpoint();});
    if(root.document)root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden&&standalone(state())&&checkpointEligible(world()))saveCheckpoint();});
    registerScenes();ensureUI();
  }
  root.TechOpsNightRuntime={VERSION:3,MINUTE_SECONDS,HOME_X,CHECKPOINT_KEY,CHECKPOINT_VERSION,checkpointStatus,saveCheckpoint,resumeCheckpoint,saveAndReturn,active,state,world,beforeEnter,onEntered,advance,clockLabel,tick,frame,blocked,atHome,openHome,sleep,openCampaign,resumeDay,restoreDayShell,endVisit,drawHome,registerScenes,install,health:()=>({active:active(world()),transitioning:!!transition,clock:state()&&state().clock,returnDay:state()&&state().meta&&state().meta.nightVisit&&state().meta.nightVisit.day,checkpointError})};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.TechOpsNightRuntime;
  if(root.document&&root.document.readyState==='loading')root.document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(typeof globalThis!=='undefined'?globalThis:this);
