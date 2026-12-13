#!/usr/bin/env node
// From the game root, run node scripts/charger_roam_browser.mjs.
// ROAM_BASE_URL may point to a server or to an offline file:///... build.
// ROAM_PROFILES selects desktop,phone,compact,landscape (comma-separated).
// Every profile has fresh storage. The single marker in the Day slot is the
// isolation check. All travel, clock, Night saves and unlocks use real input.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const supplied = process.env.ROAM_BASE_URL || process.env.CHARGER_BASE_URL || process.env.BASE_URL;
const port = Number(process.env.ROAM_PORT || 4663);
const base = new URL(supplied || 'http://127.0.0.1:' + port + '/');
const offline = base.protocol === 'file:';
const out = resolve(process.env.ROAM_OUT_DIR || '/tmp/techops-roam');
const selection = process.env.ROAM_PROFILES?.split(',');
const profiles = [
  ['desktop',1280,720], ['phone',390,844], ['compact',320,568], ['landscape',844,390]
].filter(([name])=>!selection || selection.includes(name));
const hash = async()=>createHash('sha256').update(await readFile(base)).digest('hex');
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
const report = {status:'running',mode:offline?'offline':'server',profiles:[]};
const flush = ()=>writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
const marker = JSON.stringify({day:7,clock:710,meta:{marker:'do-not-replace-day'}});

async function run(browser,[name,width,height]){
  const touch=name!=='desktop', full=name==='desktop'||name==='phone';
  const result={name,width,height,touch,phase:'load',errors:[],blocked:[],stations:[],images:[]};
  report.profiles.push(result);
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,deviceScaleFactor:1});
  context.setDefaultTimeout(15000);
  context.setDefaultNavigationTimeout(60000);
  await context.route('**/*',r=>{
    const url=new URL(r.request().url());
    if(['data:','blob:'].includes(url.protocol)||(offline?url.href===base.href:url.origin===base.origin)) return r.continue();
    result.blocked.push(url.href.slice(0,180));
    return r.abort();
  });
  const page=await context.newPage();
  page.on('pageerror',e=>result.errors.push(e.message.slice(0,300)));
  page.on('crash',()=>result.errors.push('Chromium renderer crashed at '+result.phase));
  const touchDriver=touch?await context.newCDPSession(page):null;
  const shot=async label=>{
    const file=name+'-'+label+'.png';
    await page.screenshot({path:resolve(out,file)});
    result.images.push(file);
  };
  const wait=(predicate,arg,timeout=15000)=>page.waitForFunction(predicate,arg,{timeout});
  const title=()=>wait(()=>window.TechOpsProductionTitleExperience?.state().ready,null,45000);
  const option=hasText=>page.locator('#dlg-options button').filter({hasText});
  const click=async target=>{
    const item=typeof target==='string'?page.locator(target):target;
    await item.waitFor({state:'visible'});
    if(await item.evaluate(el=>!!el.closest('#dialogue'))){
      await wait(()=>document.querySelector('#dialogue').getAnimations().every(a=>a.playState!=='running'));
    }
    if(touch)await item.tap();
    else await item.click();
  };
  const read=()=>page.evaluate(()=>{
    const n=S.nightMode;
    return {district:n.district,clock:S.clock,hp:n.hp,cash:n.cash,kills:n.kills,done:n.done,
      to:n.drive?.to,roam:n.drive?.roam,ride:n.drive?.ride};
  });
  const radio=()=>page.evaluate(()=>TechOpsRideRadio.diagnostics());
  const isolated=async()=>assert.equal(await page.evaluate(()=>localStorage.getItem('techops_save')),marker);
  const bounds=async selector=>{
    const rect=await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
      return {x,y,w:r.width,h:r.height,visible:el.contains(document.elementFromPoint(x,y))&&
        r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1};
    });
    assert(rect.visible&&rect.w>=43.9&&rect.h>=43.9,'Clipped, undersized or covered '+selector+' '+JSON.stringify(rect));
    return rect;
  };
  const change=async station=>{
    const previous=await radio();
    if(touch)await click('#ride-radio');
    else await page.keyboard.press('r');
    await wait(s=>TechOpsRideRadio.settings().station===s,station);
    await wait(s=>TechOpsRideRadio.diagnostics().active===(s!=='off'),station);
    if(['soul','pulse','blue'].includes(station)){
      await wait(count=>TechOpsRideRadio.diagnostics().scheduled>count,previous.scheduled);
    }
    if(station==='dispatch'){
      await page.locator('#ride-signal').waitFor({state:'visible'});
      await wait(count=>TechOpsRideRadio.diagnostics().signals>count,previous.signals);
      result.bulletin=await page.locator('#ride-signal').innerText();
      assert(result.bulletin.length>0);
      await shot('dispatch');
    }
    const sound=await radio();
    assert.equal(sound.failures,0);
    assert.equal(sound.station,station);
    result.stations.push({station,scheduled:sound.scheduled,signals:sound.signals,active:sound.active});
  };
  const freeze=async selector=>{
    await page.locator(selector).waitFor({state:'visible'});
    const before=await read();
    await delay(320);
    assert.deepEqual(await read(),before,'Opening '+selector+' must freeze the road, city clock and progression');
    const audio=await radio();
    assert.equal(audio.active,false);
    assert.equal(audio.voices,0);
    return before;
  };
  const atlas=async()=>{
    if(touch)await click('#ride-map');else await page.keyboard.press('m');
    const before=await freeze('#ride-atlas');
    assert.equal(await page.locator('#ride-atlas [data-map-stop]').count(),8);
    const industrial='[data-map-stop="industrial"]';
    await click(industrial);
    assert.equal(await page.locator(industrial).getAttribute('aria-pressed'),'true');
    assert(await page.locator('[data-map-route]').isEnabled());
    assert.match(await page.locator('#ride-atlas [role="status"]').innerText(),/industrial district/i);
    assert.deepEqual(await read(),before,'Previewing a district should not change an existing trip');
    if(!touch){
      await page.keyboard.press('Tab');
      assert(await page.evaluate(()=>document.getElementById('ride-atlas').contains(document.activeElement)),
        'Tab should stay inside the map');
    }
    return before;
  };
  const resumeTrip=async()=>{
    await click('#ride-pause');
    const before=await freeze('#ride-resume');
    if(!touch){
      await page.keyboard.press('Shift+Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.id),'ride-volume');
      await page.keyboard.press('ArrowRight');
      assert.equal((await radio()).volume,.75);
      assert.deepEqual(await read(),before,'Adjusting radio volume must not turn the car');
    }
    await shot('pause');
    await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),click('#ride-save')]);
    await title();
    await isolated();
    const saved=await page.evaluate(()=>{
      const snapshot=TechOpsNightRuntime.checkpointStatus();
      return {status:snapshot.status,drive:snapshot.state?.nightMode.drive};
    });
    assert.equal(saved.status,'ready');
    assert.deepEqual(saved.drive.roam,before.roam);
    assert.deepEqual(saved.drive.ride,before.ride);
    assert.equal(saved.drive.to,before.to);
    assert.match(await page.locator('#btn-nightcrawler').innerText(),/RESUME NIGHT/i);
    await click('#btn-nightcrawler');
    await page.locator('#night-ride').waitFor({state:'visible'});
    const restored=await read();
    assert.equal(restored.to,before.to);
    for(const field of ['from','next','goal','park','legs','visited'])assert.deepEqual(restored.roam[field],before.roam[field]);
    assert(restored.ride.meters>=before.ride.meters&&restored.ride.meters<before.ride.meters+35);
    assert.equal(await page.evaluate(()=>TechOpsRideRadio.settings().station),'soul');
    assert.equal((await radio()).volume,touch ? .7 : .75);
    if(await page.locator('#ride-resume').isVisible())await click('#ride-resume');
    await wait(()=>TechOpsRideRadio.diagnostics().active);
    result.checkpoint={exact:true,meters:before.ride.meters,resumedAt:restored.ride.meters};
  };
  // Leave the slower first car behind, then move back over before the next one.
  // Distances are observations, never fixture writes to the simulation clock.
  const driveLeg=async destination=>{
    const leg=await read();
    assert.equal(leg.to,destination);
    const steer=async dir=>{
      if(touch)await click('[data-wheel="'+dir+'"]');
      else await page.keyboard.press(dir==='left'?'ArrowLeft':'ArrowRight');
    };
    if(leg.ride.lane===0)await steer('right');
    const gas=async down=>{
      if(!touch)return down?page.keyboard.down('ArrowUp'):page.keyboard.up('ArrowUp');
      if(!down)return touchDriver.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      const {x,y}=await bounds('[data-wheel="gas"]');
      await touchDriver.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    };
    await gas(true);
    try{
      await wait(()=>S.nightMode.drive?.ride?.meters>=115,null,40000);
    }finally{await gas(false);}
    if((await read()).ride.lane>0)await steer('left');
    await gas(true);
    try{
      await wait(stop=>S.nightMode.drive?.to!==stop,destination,65000);
    }finally{await gas(false);}
  };

  try{
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    await title();
    await page.evaluate(value=>localStorage.setItem('techops_save',value),marker);
    result.phase='launch';
    await click('#btn-nightcrawler');
    await click(option(/Intern/));
    await wait(()=>window.__productionNightLaunchPhase==='dispatch');
    await click(option(/Take the Charger/));
    await page.locator('#v722-cine').waitFor({state:'visible'});
    if(touch)await click('#v722-cine');else await page.keyboard.press('Escape');
    await wait(()=>window.S?.nightMode&&!S.inDialog&&!window.v722?.active()&&!window.__productionDesiredMode&&TechOpsNightInput.ready());
    result.start=await read();
    assert.equal(result.start.district,'downtown');
    result.phase='district selector';
    await wait(()=>window.TechOpsRide&&window.TechOpsRideArt&&window.TechOpsRideRadio&&window.TechOpsRideMap&&window.TechOpsRideRoam);
    if(touch)await click('#tb-interact');else await page.keyboard.press('e');
    assert.equal(await page.locator('[data-travel="fast"]').getAttribute('aria-pressed'),'true');
    await click('[data-travel="roam"]');
    assert.equal(await page.locator('[data-travel="roam"]').getAttribute('aria-pressed'),'true');
    assert(!await option(/INDUSTRIAL DISTRICT/i).isVisible(),'Industrial is not adjacent to Downtown');
    assert(await option(/LONG WHARF/i).isVisible());
    await shot('selector');
    const wharf='#ride-preview .ride-print button[aria-label="Travel to Long Wharf"]';
    if(touch){
      await click('#ride-glance');
      assert(await page.locator('#ride-preview .ride-print button[aria-label="Travel to Industrial District"]').isDisabled());
      await click(wharf);
      assert.equal((await read()).to,undefined);
      await shot('preview');
      if(name==='phone'){
        await click('#ride-preview>button');
      }else{
        await click('#ride-glance');
        await click(option(/LONG WHARF/i));
      }
    }else{
      await option(/LONG WHARF/i).hover();
      await shot('preview');
      await click(wharf);
    }
    await page.locator('#night-ride').waitFor({state:'visible'});
    await wait(()=>S.nightMode.drive?.ride?.meters>1);
    result.phase='wheel and radio';
    result.initial=await read();
    assert.equal(result.initial.to,'longwharf');
    assert.equal(result.initial.roam.from,'downtown');
    assert.equal(result.initial.roam.park,false);
    assert.equal(result.initial.roam.legs,0);
    assert.deepEqual(result.initial.roam.visited,['downtown']);
    for(const selector of ['#ride-pause','#ride-radio','#ride-map','#ride-turn','#ride-park',
      '[data-wheel="left"]','[data-wheel="right"]','[data-wheel="gas"]','[data-wheel="brake"]'])await bounds(selector);
    assert.equal((await radio()).station,'off');
    await change('soul');
    if(name==='desktop'){
      for(const station of ['pulse','blue','dispatch','off','soul'])await change(station);
    }
    await click('#ride-park');
    assert.equal((await read()).roam.park,true);
    await click('#ride-park');
    assert.equal((await read()).roam.park,false);
    await click('#ride-turn');
    result.turn=await read();
    assert.notEqual(result.turn.roam.next,result.initial.roam.next);
    assert.equal(result.turn.district,'downtown');
    await shot('driving');

    result.phase='GPS';
    const current=await atlas();
    await shot('atlas');
    if(name==='desktop'){
      await click('[data-map-route]');
      await page.locator('#ride-atlas').waitFor({state:'hidden'});
      await wait(()=>S.nightMode.drive?.roam?.goal==='industrial');
    }else{
      await click('[data-map-close]');
      await page.locator('#ride-atlas').waitFor({state:'hidden'});
      const closed=await read();
      assert.equal(closed.roam.goal,current.roam.goal);
      assert.equal(closed.roam.next,current.roam.next);
      if(full){
        // The touch player chooses each junction without GPS assistance.
        for(let count=0;count<5&&(await read()).roam.next!=='industrial';count++)await click('#ride-turn');
        assert.equal((await read()).roam.next,'industrial');
      }
    }
    await wait(()=>TechOpsRideRadio.diagnostics().active);

    if(full){
      result.phase='save and resume';
      await resumeTrip();
      result.phase='first junction';
      await driveLeg('longwharf');
      result.junction=await read();
      const n=result.junction;
      assert.equal(n.district,'downtown','Passing a district must not load its street');
      assert.equal(n.roam.legs,1);
      assert.equal(n.roam.from,'longwharf');
      assert.deepEqual(n.roam.visited,['downtown','longwharf']);
      assert.equal(n.to,'industrial');
      assert.deepEqual(n.done,result.start.done);
      if(touch)await click('#ride-park');
      assert.equal((await read()).roam.park,true);
      await shot('junction');
      result.phase='parking';
      await driveLeg('industrial');
    }else{
      result.phase='finish by fast travel';
      await click('#ride-pause');
      await freeze('#ride-resume');
      await click('#ride-fast');
      // Fast travel releases the wheel before the street transition finishes.
      await wait(()=>S.nightMode.district==='longwharf');
    }
    const stop=full?'industrial':'longwharf';
    await page.locator('#night-ride').waitFor({state:'hidden'});
    result.arrival=await read();
    assert.equal(result.arrival.district,stop);
    assert.equal(result.arrival.to,undefined);
    result.receipt=await page.evaluate(()=>S.nightMode.lastRide??null);
    if(full){
      assert.equal(result.receipt.to,stop);
      assert.equal(result.receipt.legs,2);
      assert.deepEqual(result.receipt.visited,['downtown','longwharf','industrial']);
      assert(result.receipt.meters>result.junction.roam.meters);
    }else assert.equal(result.receipt,null,'Fast travel must not claim a full drive');
    for(const field of ['cash','kills','done'])assert.deepEqual(result.arrival[field],result.start[field]);
    await wait(destination=>TechOpsNightRuntime.checkpointStatus().state?.nightMode.district===destination,stop);
    await wait(destination=>TechOpsNightAmbience.diagnostics().zone===destination,stop);
    result.exitRadio=await radio();
    assert.equal(result.exitRadio.active,false);
    assert.equal(result.exitRadio.voices,0);
    assert.equal(result.exitRadio.failures,0);
    await isolated();
    await wait(stop=>{
      const chapter=document.querySelector('#night-chapter[data-place="true"]');
      return chapter?.querySelector('strong')?.textContent===TechOpsRideRoam.places[stop].street&&
        chapter.querySelector('svg path')&&chapter.getBoundingClientRect().top>=window.__techOpsNightHudEvidence.bottom;
    },stop);
    await shot('parked');
    assert.deepEqual(result.errors,[]);
    if(offline)assert.deepEqual(result.blocked,[]);
    result.phase='passed';
    console.log(name,stop,'passed');
  }catch(error){
    result.error=error.message.slice(0,640);
    result.last=await read().catch(()=>null);
    result.radio=await radio().catch(()=>null);
    await shot('failure').catch(()=>{});
    throw error;
  }finally{
    await flush();
    await context.close();
  }
}

await mkdir(out,{recursive:true});
let server,browser;
try{
  assert(profiles.length,'No ROAM_PROFILES matched');
  if(offline)report.sha256=await hash();
  if(!supplied){
    server=spawn('python3',['scripts/media_http_server.py','--bind','127.0.0.1','--port',String(port)],{stdio:'ignore'});
    const deadline=Date.now()+15000;
    for(;;){
      if(server.exitCode!==null||Date.now()>=deadline)throw Error('Roam test server unavailable');
      try{if((await fetch(base,{method:'HEAD'})).ok)break;}catch{}
      await delay(100);
    }
  }
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
  report.browser=browser.version();
  for(const profile of profiles)await run(browser,profile);
  if(offline)assert.equal(await hash(),report.sha256,'Build changed during evaluation');
  report.status='passed';
}catch(error){
  report.status='failed';
  throw error;
}finally{
  await flush();
  await browser?.close();
  server?.kill();
}
