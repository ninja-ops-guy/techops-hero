'use strict';
/* Real local-browser qualification of the standalone review shell.
 * Requires existing Playwright and Chromium. Never downloads or starts a server.
 * Normal scenarios use DOM keyboard/mouse/touch input and read-only observations.
 * The Arena retry scenario explicitly labels its public finish(false) fixture.
 * This is desktop Chromium emulation, not physical-device or release clearance.
 */
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const demo=path.resolve(process.env.WALDO_DEMO||path.join(__dirname,'../../docs/production/waldo-offline-r1/Waldo-Combat-Lab-Offline.html'));
const resultPath=path.resolve(process.env.WALDO_BROWSER_RESULT||path.join(fs.mkdtempSync(path.join(os.tmpdir(),'waldo-browser-')),'result.json'));
const artifacts=path.join(path.dirname(resultPath),'browser-artifacts');
const timeout=Math.min(30000,Math.max(1000,Number(process.env.WALDO_BROWSER_TIMEOUT)||5000));
fs.mkdirSync(artifacts,{recursive:true});
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const result={scope:'Real local Chromium and DOM input; emulated viewports and touch; no physical-device, final-art, production, merge, or deployment clearance',started:new Date().toISOString(),demo,resultPath,timeout,profiles:[],cases:[]};
const persist=()=>fs.writeFileSync(resultPath,JSON.stringify(result,null,2)+'\n');
const profiles=[
 {name:'desktop',width:1280,height:900,touch:false},
 {name:'portrait-touch',width:390,height:844,touch:true},
 {name:'landscape-touch',width:844,height:390,touch:true},
 {name:'small-landscape-touch',width:568,height:320,touch:true}
];
const slug=s=>s.replace(/[^a-z0-9]+/gi,'-').toLowerCase();
(async()=>{
 if(!fs.existsSync(demo))throw new Error('Standalone HTML was not found. Set WALDO_DEMO to the local candidate HTML path: '+demo);
 result.demoSHA256=hash(demo);result.harnessSHA256=hash(__filename);
 const executablePath=process.env.WALDO_BROWSER_EXECUTABLE;
 if(executablePath){result.browserExecutable=path.resolve(executablePath);result.browserExecutableSHA256=hash(executablePath);}
 const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-gpu']});
 result.browserVersion=await browser.version();
 try{
  for(const profile of profiles){
   const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:profile.touch,offline:true,reducedMotion:'reduce'});
   const page=await context.newPage();page.setDefaultTimeout(timeout);page.setDefaultNavigationTimeout(timeout*2);
   const cdp=await context.newCDPSession(page),errors=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:|^wss?:/.test(r.url()))external.push(r.url());});
   const snap=()=>page.evaluate(()=>WaldoOfflineReview.snapshot());
   const pressed=key=>page.evaluate(k=>!!(keys[k]||(k==='a'&&keys.arrowleft)||(k==='d'&&keys.arrowright)),key);
   const button=name=>page.getByRole('button',{name,exact:true});
   const activate=async name=>{const b=button(name);if(profile.touch)await b.tap();else await b.click();};
   async function fresh(special='dogs',mode='training'){
    await page.goto(pathToFileURL(demo).href);await page.emulateMedia({reducedMotion:'reduce'});
    const initial=await snap();
    if(profile.touch)await page.locator('#'+special).tap();else await page.locator('#'+special).click();
    if(mode!=='training')await page.locator('#mode').selectOption(mode);
    await activate('Enter Combat Lab');await page.waitForFunction(()=>!!WaldoOfflineReview.snapshot().world._nightCombat);
    return initial;
   }
   async function ready(){await page.waitForFunction(()=>!WaldoOfflineReview.snapshot().world._nightCombat.attack);}
   async function summon(){
    await activate('Fill Focus');await activate('Special 1 · H');
    await page.waitForFunction(()=>{const c=WaldoOfflineReview.snapshot().world._nightCombat;return !!c.waldoDogs&&!c.attack;});
    const s=await snap();assert.equal(s.world._nightCombat.focus,0,'summon consumes exactly one full bar');return s;
   }
   async function point(name,id){const b=button(name);await b.scrollIntoViewIfNeeded();const r=await b.boundingBox();assert(r,'touch target has geometry');return {x:r.x+r.width/2,y:r.y+r.height/2,id};}
   const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   async function traceInput(){await page.evaluate(()=>{window.__waldoBrowserInput=[];for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture','touchstart','touchend','touchcancel','click'])document.addEventListener(type,e=>__waldoBrowserInput.push({type,target:e.target.textContent.trim().slice(0,70),pointerId:e.pointerId,touches:e.touches?.length,isTrusted:e.isTrusted}),true);});}
   async function check(name,fn,{fixture=null,skip=false}={}){
    const entry={profile:profile.name,name,fixture,input:fixture?'DOM input plus explicitly labelled public result fixture':'DOM input only; read-only simulation observations'};
    if(skip){entry.status='not-applicable';result.cases.push(entry);persist();return;}
    const errorStart=errors.length,requestStart=external.length;
    try{
     entry.evidence=await fn();
     assert.deepEqual(errors.slice(errorStart),[],'no page errors');assert.deepEqual(external.slice(requestStart),[],'no external requests, including blocked attempts');
     entry.status='pass';
    }catch(error){
     entry.status='fail';entry.error={name:error.name,message:error.message,stack:error.stack};
     if(error.actual!==undefined)entry.error.actual=error.actual;if(error.expected!==undefined)entry.error.expected=error.expected;
     try{entry.snapshot=await snap();entry.inputEvents=await page.evaluate(()=>window.__waldoBrowserInput||[]);}catch(e){entry.snapshotError=e.message;}
     const shot=path.join(artifacts,slug(profile.name+'-'+name)+'.png');
     try{await page.screenshot({path:shot,fullPage:true,timeout});entry.screenshot=shot;}catch(e){entry.screenshotError=e.message;}
    }
    entry.pageErrors=errors.slice(errorStart);entry.externalRequests=external.slice(requestStart);result.cases.push(entry);persist();
   }
   try{
    await check('playfield and controls fit the compact viewport',async()=>{
     await fresh();
     const geometry=await page.evaluate(()=>{
      const box=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
      return {viewport:{width:innerWidth,height:innerHeight},canvas:box('canvas'),controls:box('.controls'),stage:box('.stage'),overflow:document.documentElement.scrollWidth>innerWidth,targets:[...document.querySelectorAll('[data-key],[data-action]')].map(b=>({label:b.textContent.trim(),width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height}))};
     });
     assert.equal(geometry.overflow,false,'no horizontal page overflow');
     for(const t of geometry.targets){assert(t.width>=43.99&&t.height>=43.99,'44 px control target: '+t.label);}
     if(profile.width<=850){for(const key of ['canvas','controls']){assert(geometry[key].y>=-1,key+' starts inside the viewport');assert(geometry[key].bottom<=profile.height+1,key+' ends inside the viewport');}}
     const shot=path.join(artifacts,slug(profile.name+'-playfield-fit')+'.png');await page.screenshot({path:shot,fullPage:false});
     return {...geometry,screenshot:shot};
    });

    await check('native buttons preserve Enter and Space; pause freezes authoritative state',async()=>{
     await fresh();await summon();await page.locator('#pause').focus();await page.keyboard.press('Enter');
     assert.equal((await snap()).paused,true,'Enter activates the focused Pause button');
     const paused=await snap();await page.waitForTimeout(220);assert.deepEqual(await snap(),paused,'pause freezes the complete world, timers, and economy fixture');
     await page.keyboard.press('Space');assert.equal((await snap()).paused,false,'Space activates the focused Resume button');
     await button('Guard · K').focus();await page.keyboard.down('Space');assert.equal(await pressed('k'),true,'focused Guard holds through Space');
     await page.waitForTimeout(50);const guard=await snap();assert.equal(guard.world.onGround,true,'focused Guard does not trigger jump');assert.equal(guard.world._nightCombat.attack,null);
     await page.keyboard.up('Space');assert.equal(await pressed('k'),false,'Space release clears focused Guard');
     await button('Aim down').focus();await page.keyboard.down('Enter');assert.equal(await pressed('s'),true,'focused Aim down holds through Enter');
     await page.waitForTimeout(50);const aimed=await snap();assert.equal(aimed.world._nightCombat.attack,null,'focused Aim down does not trigger grab');
     await page.keyboard.up('Enter');assert.equal(await pressed('s'),false,'Enter release clears focused Aim down');
     await page.locator('#leave').focus();await page.keyboard.press('Space');
     assert.equal((await snap()).world._combatLab,undefined,'Space activates the focused Leave button');
     return {pausedTime:paused.world._nightCombat.time,dogsUntil:paused.world._nightCombat.waldoUntil,nativeActivations:['Pause: Enter','Resume: Space','Guard: Space hold/release','Aim down: Enter hold/release','Leave: Space']};
    });

    await check('gameplay Space release survives focus moving to a native button',async()=>{
     await fresh();await page.locator('canvas').click();
     assert.equal(await page.evaluate(()=>document.activeElement.tagName),'BODY','jump begins with gameplay focus');
     await page.keyboard.down('Space');await page.waitForFunction(()=>!WaldoOfflineReview.snapshot().world.onGround);
     await page.locator('#fill').focus();
     const releaseTarget=await page.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id}));
     assert.deepEqual(releaseTarget,{tag:'BUTTON',id:'fill'});await page.keyboard.up('Space');
     await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world.onGround);
     const s=await snap();assert.equal(s.world.jHeld,false,'gameplay keyup clears the inherited jump hold even after focus changes');
     assert.equal(s.world._nightCombat.focus||0,0,'unmatched native Space release does not activate Fill Focus');
     return {releaseTarget,onGround:s.world.onGround,jHeld:s.world.jHeld,effectiveFocus:s.world._nightCombat.focus||0};
    });

    await check('Good Dogs requires ready summon and confirms a directional heavy assist',async()=>{
     await fresh();const active=await summon();
     assert.equal(await page.locator('#guns').isDisabled(),true);assert.equal(await page.locator('#dogs').isDisabled(),true);
     assert.equal(active.world._combatLab.preselectedSpecial,'waldoGoodDogs');assert.equal(await page.locator('#special2').isDisabled(),true);
     await page.keyboard.down('s');try{await activate('Heavy · J');}finally{await page.keyboard.up('s');}
     await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.events.some(e=>e.type==='waldo-assist'));
     const s=await snap(),events=s.world._nightCombat.events;
     assert(events.some(e=>e.type==='sweep'),'down aim produces the directional sweep');
     assert.equal(events.filter(e=>e.type==='waldo-assist').length,1,'one confirmed heavy produces one coordinated assist');
     return {input:profile.touch?'keyboard S plus touch Heavy; true simultaneous touch is a separate case':'keyboard S plus mouse Heavy',events:events.map(e=>({type:e.type,time:e.time,damage:e.damage})),selected:s.world._combatLab.preselectedSpecial};
    });

    await check('G & J has three contacts, one debit, and complete recovery',async()=>{
     await fresh('guns');await activate('Fill Focus');await activate('Special 1 · H');
     assert.equal((await snap()).world._nightCombat.focus,0);
     await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.events.filter(e=>e.type==='waldo-g-and-j').length===3);
     await ready();const s=await snap(),c=s.world._nightCombat;
     assert.equal(s.world.enemies[0].hp,99964);assert.equal(c.focus,0);assert.equal(c.waldoDogs,undefined);
     assert.equal(s.world._combatLab.preselectedSpecial,'waldoGJ');assert.equal(await page.locator('#dogs').isDisabled(),true);
     return {targetHP:s.world.enemies[0].hp,focus:c.focus,contacts:c.events.filter(e=>e.type==='waldo-g-and-j'),attack:c.attack,selected:s.world._combatLab.preselectedSpecial};
    });

    await check('keyboard aliases preserve independent hold ownership',async()=>{
     await fresh();await page.keyboard.down('a');await page.keyboard.down('ArrowLeft');await page.waitForTimeout(60);
     assert.equal(await pressed('a'),true);await page.keyboard.up('ArrowLeft');
     assert.equal(await pressed('a'),true,'A remains held after only ArrowLeft is released');
     const first=await snap();await page.waitForTimeout(100);const second=await snap();
     assert(second.world.x<first.world.x,'the surviving key continues left movement');
     await page.keyboard.up('a');assert.equal(await pressed('a'),false);
     await page.keyboard.down('ArrowLeft');await page.keyboard.down('a');await page.keyboard.up('a');
     assert.equal(await pressed('a'),true,'ArrowLeft remains held after only A is released');await page.keyboard.up('ArrowLeft');assert.equal(await pressed('a'),false);
     return {xBefore:first.world.x,xAfter:second.world.x,finalKeys:await page.evaluate(()=>({...keys}))};
    });

    await check('simultaneous touch aim and Heavy dispatch exactly once',async()=>{
     await fresh();await summon();await traceInput();
     await button('Aim down').scrollIntoViewIfNeeded();await button('Heavy · J').scrollIntoViewIfNeeded();
     const p1=await point('Aim down',11),p2=await point('Heavy · J',12);
     await touch('touchStart',[p1]);assert.equal(await pressed('s'),true);
     await touch('touchStart',[p1,p2]);
     // Chromium CDP ends the listed point; the remaining down pointer stays held.
     await touch('touchEnd',[p2]);assert.equal(await pressed('s'),true,'secondary Heavy release preserves the primary aim hold');
     await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.events.some(e=>e.type==='waldo-assist'));
     await touch('touchEnd',[]);assert.equal(await pressed('s'),false);
     const s=await snap(),events=s.world._nightCombat.events,inputEvents=await page.evaluate(()=>__waldoBrowserInput);
     assert(events.some(e=>e.type==='sweep'));assert.equal(events.filter(e=>e.type==='waldo-assist').length,1);
     assert.equal(events.filter(e=>e.type==='windup').length,1,'pointer and compatibility events do not double-dispatch');
     assert(inputEvents.some(e=>e.type==='pointerdown'&&e.target==='Heavy · J'&&e.isTrusted),'the second touch was delivered to Heavy');
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,'no horizontal page overflow');
     const shot=path.join(artifacts,slug(profile.name+'-touch-controls')+'.png');await page.screenshot({path:shot,fullPage:false});
     return {inputEvents,events:events.map(e=>({type:e.type,time:e.time,damage:e.damage})),screenshot:shot};
    },{skip:!profile.touch});

    await check('pointer cancellation, pause cleanup, and mixed ownership release',async()=>{
     await fresh();await traceInput();const p=await point('Aim down',21);
     await touch('touchStart',[p]);assert.equal(await pressed('s'),true);await touch('touchCancel',[]);assert.equal(await pressed('s'),false,'pointercancel clears held aim');
     const p2=await point('Aim down',22);await touch('touchStart',[p2]);assert.equal(await pressed('s'),true);
     await page.locator('#pause').focus();await page.keyboard.press('Enter');assert.equal((await snap()).paused,true);assert.equal(await pressed('s'),false,'pause clears a still-pressed pointer');
     await touch('touchEnd',[]);await page.keyboard.press('Space');assert.equal((await snap()).paused,false);assert.equal(await pressed('s'),false);
     const p3=await point('Move and aim left',23);await page.keyboard.down('a');await touch('touchStart',[p3]);
     await touch('touchEnd',[]);assert.equal(await pressed('a'),true,'touch release preserves a physically held keyboard alias');
     await page.keyboard.up('a');assert.equal(await pressed('a'),false);
     return {finalKeys:await page.evaluate(()=>({...keys})),inputEvents:await page.evaluate(()=>__waldoBrowserInput)};
    },{skip:!profile.touch});

    await check('reset, leave, and reload retain one-special session boundaries',async()=>{
     const initial=await fresh();await summon();await activate('Reset target');
     await page.waitForFunction(()=>{const c=WaldoOfflineReview.snapshot().world._nightCombat;return c&&!c.waldoDogs;});
     const reset=await snap();assert.equal(reset.world._combatLab.preselectedSpecial,'waldoGoodDogs');assert.equal(reset.world._nightCombat.focus||0,0);assert.equal(await page.locator('#focus').innerText(),'0 / 100');assert.equal(reset.world.enemies[0].hp,100000);
     assert.equal(await page.locator('#guns').isDisabled(),true);assert.equal(await page.locator('#special2').isDisabled(),true);
     await activate('Leave session');const left=await snap();assert.deepEqual(left.world,initial.world,'leave restores the full original street fixture');assert.deepEqual(left.meta,initial.meta);
     assert.equal(await page.locator('#guns').isEnabled(),true);
     await page.reload();assert.equal(await page.locator('#start').isDisabled(),true);assert.equal(await page.locator('#dogs').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('#guns').getAttribute('aria-pressed'),'false');
     assert.equal((await snap()).world._combatLab,undefined,'reload creates a fresh offline selection');
     return {afterReset:{selected:reset.world._combatLab.preselectedSpecial,effectiveFocus:reset.world._nightCombat.focus||0,targetHP:reset.world.enemies[0].hp},restoredCash:left.world.cash,reloadedWithNoSelection:true};
    });

    await check('Arena retry resets readout and preserves the preselected special',async()=>{
     await fresh('dogs','arena');await page.keyboard.press('j');await ready();
     await page.waitForFunction(()=>document.getElementById('events').textContent.includes('windup'));
     const before=await page.locator('#events').innerText();
     await page.evaluate(()=>TechOpsCombatLab.finish(false));
     await button('Fight again').focus();await page.keyboard.press('Enter');
     await page.waitForFunction(()=>document.getElementById('events').textContent==='Confirmed actions will appear here.');
     await page.waitForFunction(()=>!!WaldoOfflineReview.snapshot().world._nightCombat);
     const retried=await snap();assert.equal(retried.world._combatLab.preselectedSpecial,'waldoGoodDogs');assert.equal(retried.dialog,false);assert.equal(retried.world._nightCombat.focus||0,0);assert.equal(await page.locator('#focus').innerText(),'0 / 100');
     await page.keyboard.press('j');await page.waitForFunction(()=>document.getElementById('events').textContent.includes('windup'));
     return {fixture:'Public TechOpsCombatLab.finish(false) sets a result boundary; no claim of organically completing Arena',before,newReadout:await page.locator('#events').innerText(),selected:retried.world._combatLab.preselectedSpecial};
    },{fixture:'TechOpsCombatLab.finish(false), solely to reach the existing Arena result boundary'});

    await check('reduced motion changes presentation without changing paused combat',async()=>{
     await fresh('guns');await activate('Fill Focus');await page.keyboard.press('h');
     await page.waitForFunction(()=>{const c=WaldoOfflineReview.snapshot().world._nightCombat;return c.attack&&c.time-c.attack.at>=80;});
     await page.locator('#pause').focus();await page.keyboard.press('Enter');assert.equal((await snap()).paused,true);
     const before=await snap();assert(before.world._nightCombat.attack,'capture an active pose before the complete recovery');
     const reduced=await page.evaluate(()=>({matches:matchMedia('(prefers-reduced-motion: reduce)').matches,motion:TechOpsNightMoves.motion(NM)}));
     assert.equal(reduced.matches,true);for(const key of ['x','y','lean','turn'])assert.equal(reduced.motion[key],0,'reduced '+key);for(const key of ['scaleX','scaleY'])assert.equal(reduced.motion[key],1,'reduced '+key);
     await page.emulateMedia({reducedMotion:'no-preference'});const normal=await page.evaluate(()=>{WaldoOfflineReview.render();return TechOpsNightMoves.motion(NM);});
     assert(['x','y','lean','turn'].some(k=>Math.abs(normal[k])>1e-6),'normal pose retains visible weight transfer');assert.deepEqual(await snap(),before,'render/media preference never changes combat');
     await page.emulateMedia({reducedMotion:'reduce'});
     return {pausedTime:before.world._nightCombat.time,reduced:reduced.motion,normal,qualification:'Checks proxy root weight transfer and authoritative state; final art and physical display motion remain unqualified'};
    });
   }finally{
    result.profiles.push({...profile,pageErrors:errors,externalRequests:external});await context.close();persist();
   }
  }
 }finally{await browser.close();}
 result.finished=new Date().toISOString();result.passed=result.cases.filter(x=>x.status==='pass').length;result.failed=result.cases.filter(x=>x.status==='fail').length;result.notApplicable=result.cases.filter(x=>x.status==='not-applicable').length;
 result.demoSHA256After=hash(demo);result.sourceStable=result.demoSHA256After===result.demoSHA256;persist();
 assert.equal(result.sourceStable,true,'the qualified HTML source must remain byte-identical throughout the complete browser run');
 console.log(JSON.stringify({resultPath,demoSHA256:result.demoSHA256,browserVersion:result.browserVersion,passed:result.passed,failed:result.failed,notApplicable:result.notApplicable,failures:result.cases.filter(x=>x.status==='fail').map(x=>({profile:x.profile,name:x.name,error:x.error.message,screenshot:x.screenshot}))},null,2));
 if(result.failed)process.exitCode=1;
})().catch(error=>{result.fatal={name:error.name,message:error.message,stack:error.stack};persist();console.error(error);console.error('Evidence: '+resultPath);process.exitCode=1;});
