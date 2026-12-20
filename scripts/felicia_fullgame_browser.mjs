import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {combatTestServer} from './combat_test_server.mjs';
import {collectReleaseRuntimePaths} from './release_asset_manifest.mjs';

// Full production entry and real menu/keyboard actions. Only time is controlled;
// no actors, health, positions, hit counters, input handlers or combat results
// are seeded. Renderer wrappers below only record actual draw calls.
const require=createRequire(import.meta.url);
let playwright;
try{playwright=require('playwright');}
catch(error){
  if(!process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES)throw error;
  playwright=require(path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright'));
}
const {chromium}=playwright;
const root=fileURLToPath(new URL('..',import.meta.url));
const out=path.resolve(process.env.FELICIA_FULLGAME_OUTPUT||path.join(root,'artifacts/felicia-rig/fullgame-review'));
fs.mkdirSync(out,{recursive:true});
const digest=file=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
const rendererSource=fs.readFileSync(path.join(root,'night_felicia_rig_visuals.js'),'utf8');
const rigPaths=[...new Set([...rendererSource.matchAll(/['"](assets\/felicia-rig\/[^'"]+\.png)['"]/g)].map(m=>m[1]))];
const releasePaths=collectReleaseRuntimePaths(root);
for(const asset of rigPaths)assert(releasePaths.includes(asset),'release inventory must stage '+asset);
const sourceFiles=['night_combat.js','night_combat_input.js','night_combat_lab.js','night_felicia_rig_visuals.js',
  'night_reference_visuals.js','night_hooks.js','v737_hooks.js','production_runtime_safety.js','runtime_hud.js','night_mobile_visual_cohesion.js','production_asset_registry.js','production_bootstrap.js',...rigPaths];
const report={suite:'felicia-fullgame-browser',head:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),
  candidate:true,sourceHashes:Object.fromEntries(sourceFiles.map(file=>[file,digest(file)])),
  route:['Title','Nightcrawler','Standard','Take the Charger','Skip cinematic','Combat Lab','Training','Felicia'],
  viewport:{width:1280,height:800},controls:'Real keyboard input; Playwright controls browser time only',
  screenshots:[],errors:[],httpErrors:[],requestFailures:[],externalRequests:[],status:'RUNNING'};
let server,browser,context,page;
async function capture(name){
  const file=path.join(out,name+'.png');await page.screenshot({path:file});report.screenshots.push(file);return file;
}
async function advanceUntil(predicate,label,maxMs=6000,arg=undefined){
  for(let elapsed=0;elapsed<=maxMs;elapsed+=16){
    if(await page.evaluate(predicate,arg))return;
    await page.clock.runFor(16);
  }
  throw Error('Timed out in simulation: '+label+'; '+JSON.stringify(await state()));
}
async function state(){
  return page.evaluate(()=>{
    if(!window.NM||!window.TechOpsNightCombat)return {ready:false,title:document.title};
    const c=NM._nightCombat,e=NM.enemies?.[0];
    return {actor:TechOpsNightCombat.actor(NM),player:{x:NM.x,y:NM.y,hp:NM.hp,face:NM.face,onGround:NM.onGround},
      target:e?{x:e.x,y:e.y,hp:e.hp,air:e._nightCombat?.air,airHits:e._nightCombat?.airHits,held:e._nightCombat?.held,hooked:e._nightCombat?.hooked}:null,
      attack:c?.attack?{kind:c.attack.kind,age:c.time-c.attack.at,duration:c.attack.duration,connected:c.attack.connected}:null,
      rig:TechOpsNightCombat.rig?.(NM),practice:NM._combatLab?{hits:NM._combatLab.hits,damage:NM._combatLab.damage,
        drill:NM._combatLab.coach?.index,complete:NM._combatLab.coach?.complete,phase:NM._combatLab.coach?.route?.last}:null,
      dialog:!!S.inDialog,events:c?.events?.slice(-12).map(e=>({type:e.type,damage:e.damage,kind:e.kind,reason:e.reason}))};
  });
}
try{
  ({server,base:report.base}=await combatTestServer({manifestOnly:true}));
  const launch={headless:true};
  if(process.env.CHROMIUM_EXECUTABLE)launch.executablePath=process.env.CHROMIUM_EXECUTABLE;
  if(process.env.CHROMIUM_NO_SANDBOX==='1')launch.args=['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'];
  browser=await chromium.launch(launch);
  context=await browser.newContext({viewport:report.viewport});
  page=await context.newPage();page.setDefaultTimeout(30000);
  page.on('pageerror',error=>report.errors.push(error.message));
  page.on('response',response=>{if(response.url().startsWith(report.base)&&response.status()>=400)report.httpErrors.push({status:response.status(),url:response.url()});});
  page.on('requestfailed',request=>{if(request.url().startsWith(report.base))report.requestFailures.push({url:request.url(),error:request.failure()?.errorText});});
  page.on('websocket',socket=>report.errors.push('Unexpected websocket '+socket.url()));
  await context.route(url=>!url.href.startsWith(report.base),route=>{report.externalRequests.push(route.request().url());return route.abort();});
  await page.clock.install({time:new Date()});
  await page.goto(report.base);
  await page.waitForFunction(()=>window.__productionTitleReadiness?.ready&&!document.querySelector('#btn-start')?.disabled);
  await capture('01-production-title');
  const choose=text=>page.locator('#dlg-options button').filter({hasText:text}).first().click();
  await page.locator('#btn-nightcrawler').click();
  await choose(/Standard/);await choose(/Take the Charger/);
  await page.locator('#v722-cine').waitFor({state:'visible'});await page.keyboard.press('Escape');
  await page.waitForFunction(()=>window.S?.nightMode&&!S.inDialog&&!window.__productionDesiredMode);
  await page.locator('#night-campaign').click();await choose(/Combat Lab/);await choose(/Training —/);await choose(/^Felicia$/);
  await page.waitForFunction(()=>window.NM?._combatLab?.actor==='felicia'&&TechOpsNightInput.ready()&&TechOpsFeliciaRigVisuals.warm());
  report.selected=await state();await capture('02-felicia-training');

  // Observe the real sprite path, including exceptions otherwise swallowed by
  // compatibility renderers. The observer never changes the returned result.
  await page.evaluate(()=>{
    const visual=TechOpsFeliciaRigVisuals,draw=visual.draw,labEvent=TechOpsCombatLab.onCombatEvent;
    window.__feliciaReview={frames:[],events:[],drawErrors:[],contacts:[]};
    const targetPresentation=visual.targetPresentation;
    let alpha=null;
    visual.targetPresentation=function(n,e,rect,...args){
      const pose=targetPresentation.call(this,n,e,rect,...args);
      if(pose){
        const item={...pose,at:performance.now(),time:n._nightCombat.time,enemy:e.kind,rect:{...rect}};
        if(pose.phase==='held'&&pose.weight===1){
          const f=pose,img=nmGlitchImg();
          if(!alpha&&img){const cv=document.createElement('canvas');cv.width=img.naturalWidth;cv.height=img.naturalHeight;const ctx=cv.getContext('2d');ctx.drawImage(img,0,0);alpha=ctx.getImageData(0,0,cv.width,cv.height);}
          const i=nmEnemySpriteIndex(e),points=f.nativeGuard?(f.plan?.palms||[]):f.index===2?[[241,153],[269,110]]:[[236,f.set==='supportAir'?153:154],[257,115]];
          item.index=f.index;item.set=f.set;
          item.palms=points.map(([x,y])=>{
            const screenX=f.anchor.x+f.face*(x-200)*84/231,screenY=f.anchor.y+(y-270)*84/231;
            const sx=Math.floor((screenX-rect.x-pose.dx)*112/rect.size),sy=Math.floor((screenY-rect.y-pose.dy)*112/rect.size);
            return alpha&&sx>=0&&sx<112&&sy>=0&&sy<112?alpha.data[((Math.floor(i/3)*112+sy)*alpha.width+i%3*112+sx)*4+3]:0;
          });
        }
        __feliciaReview.contacts.push(item);
      }
      return pose;
    };
    visual.draw=function(ctx,n,...args){
      if(!visual.owns(n))return draw.call(this,ctx,n,...args);
      const stack=new Error().stack||'';
      const item={...visual.frame(n),at:performance.now(),sprites:0,x:n.x,y:n.y,
        owner:stack.includes('safeDraw')?'recovery':'authoritative-or-wrapper',stack},blit=ctx.drawImage;
      ctx.drawImage=function(image,...args){
        const value=blit.call(this,image,...args);
        const composed=visual.sourceForBlit?.(image);
        if(String(image?.src||composed?.asset||'').includes('/assets/felicia-rig/')){
          item.sprites++;item.asset=image.src||composed.asset;item.cell=composed?.sourceCell||[args[0],args[1],args[2],args[3]];
          if(composed){item.nativeGrip=true;item.planKey=composed.planKey;item.outputCell=args.slice(0,4);}
        }
        return value;
      };
      try{return item.drawn=draw.call(this,ctx,n,...args);}
      catch(error){__feliciaReview.drawErrors.push(String(error.stack||error));throw error;}
      finally{ctx.drawImage=blit;__feliciaReview.frames.push(item);}
    };
    TechOpsCombatLab.onCombatEvent=function(n,event){
      __feliciaReview.events.push({...event,playerX:n.x,playerY:n.y,targetX:n.enemies?.[0]?.x});
      return labEvent.call(this,n,event);
    };
  });

  await page.locator('#night-campaign').click();await choose(/^Guided combat drills$/);await choose(/^7\. Pull, strike and recoil$/);
  assert.match(await page.locator('#dlg-name').innerText(),/DRILL 7 \/ 7 · Pull, strike and recoil/);
  await capture('03-rig-drill-instructions');await choose(/^Begin drill$/);
  await page.waitForFunction(()=>TechOpsNightInput.ready()&&NM._combatLab.coach?.index===6);
  const now=await page.evaluate(()=>Date.now());await page.clock.pauseAt(new Date(now+60000));await page.clock.runFor(64);
  report.drillBefore=await state();
  const initialTargetX=report.drillBefore.target.x;
  await page.keyboard.down('d');await page.keyboard.press('j');await page.keyboard.up('d');
  await advanceUntil(()=>TechOpsNightCombat.rig(NM).hook?.phase==='reeling','hook catch');
  await advanceUntil(()=>__feliciaReview.events.some(e=>e.type==='hook-catch')&&NM.enemies[0].x<__feliciaReview.events.find(e=>e.type==='hook-catch').targetX-3,'real target reel');
  report.reeling=await state();assert(report.reeling.target.x<initialTargetX);await capture('04-hook-pulling-target');
  await advanceUntil(()=>NM._combatLab.coach?.route?.last==='release'&&!NM._nightCombat.attack,'hook release and recovery');
  await page.keyboard.press('e');await advanceUntil(()=>NM._combatLab.coach?.route?.last==='light','light follow-up contact');
  await advanceUntil(()=>NM._nightCombat.attack&&NM._nightCombat.time-NM._nightCombat.attack.at>=NM._nightCombat.attack.duration-TechOpsNightCombat.RULES.buffer,'light recovery buffer');
  await page.keyboard.down('s');await page.keyboard.press('j');await page.keyboard.up('s');
  await advanceUntil(()=>TechOpsNightCombat.rig(NM).projectiles.some(p=>p.kind==='felicia-cinder'),'angled incendiary projectile');
  report.cinderInFlight=await state();await capture('05-incendiary-shot-and-recoil');
  await advanceUntil(()=>NM._combatLab.coach?.complete&&S.inDialog,'earned rig drill result');
  report.drillResult=await state();
  // Let the real dialog transition finish before collecting its visible proof.
  // Combat remains paused by S.inDialog while the browser clock resumes.
  await page.clock.resume();
  await page.waitForFunction(()=>document.getElementById('dlg-text')?.textContent.includes('Continue when you are ready.'));
  await capture('06-rig-drill-complete');
  assert.deepEqual(await page.evaluate(()=>NM._nightCombat.events.filter(e=>e.damage>0).map(e=>e.type)),['felicia-hook','jab','felicia-cinder']);
  assert(report.drillResult.player.x<report.drillBefore.player.x-1,'real backward movement');
  assert.equal(report.drillResult.practice.hits,3);assert.equal(report.drillResult.practice.complete,true);
  assert.match(await page.locator('#dlg-name').innerText(),/DRILL COMPLETE · Pull, strike and recoil/);

  await choose(/^Return to free practice$/);
  const reset=async()=>{
    await page.clock.resume();
    await page.waitForFunction(()=>TechOpsNightInput.ready());
    await page.locator('#night-campaign').click();await choose(/^Reset target and health$/);
    await page.waitForFunction(()=>TechOpsNightInput.ready());
    const now=await page.evaluate(()=>Date.now());await page.clock.pauseAt(new Date(now+60000));await page.clock.runFor(64);
  };
  await reset();
  await page.keyboard.press('Shift');await page.keyboard.press('e');
  await advanceUntil(()=>NM._nightCombat.attack?.kind==='felicia-cartwheel'&&NM._nightCombat.attack.connected,'cartwheel contact');
  report.cartwheel=await state();await capture('07-cartwheel-kick');
  assert.equal(report.cartwheel.attack.kind,'felicia-cartwheel');assert.equal(report.cartwheel.target.held,false);
  await advanceUntil(()=>!NM._nightCombat.attack&&!(NM.hitStop>0),'cartwheel recovery');
  assert.equal(await page.evaluate(()=>NM._nightCombat.events.filter(e=>e.type==='felicia-cartwheel'&&e.damage>0).length),1);

  await reset();await page.keyboard.down('d');
  await advanceUntil(()=>Math.abs(NM.enemies[0].x+NM.enemies[0].w/2-NM.x-NM.w/2)<45,'walk into grab reach');
  await page.keyboard.up('d');await page.keyboard.press('g');
  assert.equal(await page.evaluate(()=>!!NM._nightCombat.grab),true);await page.clock.runFor(80);
  await advanceUntil(()=>NM._nightCombat.grab&&NM._nightCombat.time-NM._nightCombat.grab.at>=80,'fully attached grip G0');
  report.grab=await state();await capture('08-grab-capture');
  await advanceUntil(()=>NM._nightCombat.time-NM._nightCombat.grab.at>=130,'armed grab');
  await page.keyboard.down('w');await page.keyboard.press('g');await page.keyboard.up('w');
  await advanceUntil(()=>NM.enemies[0].y<NM.y-30,'thrown target visibly rises after hit-stop');
  report.throw=await state();await capture('09-up-throw');
  assert.equal(report.throw.attack.kind,'throw-up');assert.equal(report.throw.target.air,true);assert.equal(report.throw.target.held,false);
  assert(report.throw.target.y<report.throw.player.y-30,'the throw actually elevates the target');
  await advanceUntil(()=>!NM._nightCombat.attack&&!NM.enemies[0]._nightCombat.air,'throw landing');
  await reset();await page.keyboard.down('w');await page.keyboard.press('j');await page.keyboard.up('w');
  await advanceUntil(()=>NM._nightCombat.attack?.kind==='felicia-rise'&&NM._nightCombat.attack.connected,'up-heavy rig contact');
  report.rise=await state();await capture('10-up-heavy-rig-pulse');
  await advanceUntil(()=>!NM._nightCombat.attack,'rise recovery');
  report.directional=[];
  for(const [key,kind,first] of [['d','throw',4],['s','throw-down',10]]){
    await reset();await page.keyboard.down('d');
    await advanceUntil(()=>Math.abs(NM.enemies[0].x+NM.enemies[0].w/2-NM.x-NM.w/2)<45,'walk into '+kind+' reach');
    await page.keyboard.up('d');await page.keyboard.press('g');
    await advanceUntil(()=>NM._nightCombat.grab&&NM._nightCombat.time-NM._nightCombat.grab.at>=130,'held grip '+kind);
    await capture('11-grip-'+kind);
    await page.keyboard.down(key);await page.keyboard.press('g');await page.keyboard.up(key);
    await advanceUntil(expectedKind=>NM._nightCombat.attack?.kind===expectedKind&&!NM._nightCombat.grab,'actual '+kind+' release',6000,kind);
    await page.clock.runFor(32);
    const result=await state();assert.equal(result.target.held,false);
    await capture('12-release-'+kind);
    await advanceUntil(()=>!NM._nightCombat.attack,'recovery '+kind);
    report.directional.push({kind,first,result});
  }


  const observed=await page.evaluate(()=>({frames:__feliciaReview.frames,events:__feliciaReview.events,drawErrors:__feliciaReview.drawErrors,contacts:__feliciaReview.contacts,
    runtimeErrors:[window.__nightRuntimeRenderError,window.__nightRuntimeStepError,window.__nightRuntimeSafetyError,window.__lastUnhandledRejection].filter(Boolean),
    sources:TechOpsFeliciaRigVisuals.sources,warm:TechOpsFeliciaRigVisuals.warm(),
    loadedAssets:performance.getEntriesByType('resource').map(e=>e.name).filter(name=>name.includes('/assets/felicia-rig/'))}));
  report.observed=observed;
  for(const kind of ['felicia-hook','felicia-cinder','felicia-cartwheel','grab','throw-up','felicia-rise','throw','throw-down']){
    const frames=observed.frames.filter(f=>f.kind===kind);
    assert(frames.length,'missing actual rendered '+kind);
    assert(frames.every(f=>f.drawn&&f.sprites===1),'missing/fallback/duplicate sprite during '+kind);
  }
  assert(observed.frames.every(f=>f.drawn&&f.sprites===1),'all observed fighter draws exactly once, including idle');
  assert.equal(new Set(observed.frames.map(f=>f.at)).size,observed.frames.length,'fighter rendered once per animation frame');
  const contact=observed.contacts.filter(f=>f.phase==='held'&&f.weight===1);
  assert(contact.some(f=>f.index===2)&&contact.some(f=>f.index===3),'actual renderer must show G0 and G1 contact');
  assert(contact.every(f=>f.palms?.length===2&&f.palms.every(alpha=>alpha>=96)),'both palms intersect actual enemy atlas silhouette during contact');
  const native=contact.filter(f=>f.nativeGuard);
  assert(native.some(f=>f.index===2)&&native.some(f=>f.index===3),'R4 actual decoded guard, both grip exposures');
  assert(native.every(f=>f.dx===0&&f.dy===0&&f.plan?.palms?.length===2),'native guard rect and source-bound palms');
  for(const index of [2,3])assert(observed.frames.some(f=>f.kind==='grab'&&f.index===index&&f.nativeGrip&&f.outputCell?.join(',')==='0,0,384,280'),'actual composed guard cel '+index);
  assert(observed.contacts.some(f=>f.phase==='release'&&f.dx===0&&f.dy===0),'native release transition');
  assert(observed.contacts.some(f=>f.phase==='release'),'rendered release transition');
  report.contactSummary={frames:contact.length,minAlpha:Math.min(...contact.flatMap(f=>f.palms)),releaseFrames:observed.contacts.filter(f=>f.phase==='release').length,recoveryDraws:observed.frames.filter(f=>f.owner==='recovery').length};
  assert(observed.warm,'all live rig assets decoded');
  const routes={'grab':[0,1,2,3],'throw':[4,5,6,13,14],'throw-up':[7,8,9,13,14],'throw-down':[10,11,12,13,14],'felicia-rise':[0,1,2,3]};
  for(const [kind,indices] of Object.entries(routes)){
    const frames=observed.frames.filter(f=>f.kind===kind);
    assert(frames.every(f=>indices.includes(f.index)&&f.asset.includes(kind==='felicia-rise'?'felicia-rise-r1.png':'felicia-support-')&&f.cell[2]===384&&f.cell[3]===280),'new registered cels for '+kind);
    assert(new Set(frames.map(f=>f.index)).size>=2,'real transition for '+kind);
  }
  assert.deepEqual(observed.drawErrors,[]);assert.deepEqual(observed.runtimeErrors,[]);
  assert.deepEqual(report.errors,[]);assert.deepEqual(report.httpErrors,[]);
  // Navigation cancels can occur while skipping the cinematic. Missing assets
  // are judged through HTTP status and renderer readiness, not aborted media.
  report.status='PASS';
  fs.rmSync(path.join(out,'failure-state.png'),{force:true});
  console.log(JSON.stringify({status:report.status,head:report.head,contacts:report.drillResult.practice.hits,
    damage:report.drillResult.practice.damage,frames:observed.frames.length,screenshots:report.screenshots.length,out}));
}catch(error){
  report.status='FAIL';report.failure=String(error.stack||error);console.error(report.failure);
  if(page){try{report.failureState=await state();await capture('failure-state');}catch{}}
  process.exitCode=1;
}finally{
  fs.writeFileSync(path.join(out,'felicia-fullgame-review.json'),JSON.stringify(report,null,2)+'\n');
  await context?.close();await browser?.close();server?.kill();
}
