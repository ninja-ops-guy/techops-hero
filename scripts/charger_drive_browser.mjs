#!/usr/bin/env node
// From game/: node scripts/charger_drive_browser.mjs
// Uses a fresh context for each profile. Only storage fixture is a marker in
// the Day slot. All Night gameplay, saving, travel and arrival use the real UI.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const external = process.env.CHARGER_BASE_URL || process.env.BASE_URL;
const port = Number(process.env.CHARGER_PORT || 4657);
const base = new URL(external || 'http://127.0.0.1:' + port + '/');
const offline = base.protocol === 'file:';
const out = resolve(process.env.CHARGER_OUT_DIR || '/tmp/techops-charger');
const profiles = [
  ['desktop',1280,720,false], ['phone',390,844,true],
  ['compact',320,568,true], ['landscape',844,390,true]
].filter(([name]) => !process.env.CHARGER_PROFILES || process.env.CHARGER_PROFILES.split(',').includes(name));

const report = {status:'running', mode:offline ? 'offline' : 'server', profiles:[]};
if (offline) report.sha256 = createHash('sha256').update(await readFile(base)).digest('hex');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const flush = () => writeFile(resolve(out,'report.json'), JSON.stringify(report,null,2));
const marker = JSON.stringify({day:7,clock:700,meta:{marker:'separate-day-slot'}});
let server, browser;

async function run([name,width,height,touch]) {
  const record = {name,width,height,touch,phase:'load',screenshots:[],taps:0,errors:[],blocked:[]};
  report.profiles.push(record);
  const context = await browser.newContext({viewport:{width,height},deviceScaleFactor:1,hasTouch:touch});
  context.setDefaultTimeout(15000);
  context.setDefaultNavigationTimeout(60000);
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (['data:', 'blob:'].includes(url.protocol) || (offline ? url.href===base.href : url.origin===base.origin)) return route.continue();
    record.blocked.push(url.href.slice(0,220));
    return route.abort();
  });
  const page = await context.newPage();
  const cdp = touch ? await context.newCDPSession(page) : null;
  page.on('pageerror',error=>record.errors.push(error.message.slice(0,400)));
  page.on('crash',()=>record.errors.push('Browser renderer crashed during '+record.phase));
  const option = text=>page.locator('#dlg-options button').filter({hasText:text});
  const title = async()=>page.waitForFunction(()=>window.TechOpsProductionTitleExperience?.state()?.ready,null,{timeout:45000});
  const shot = async label=>{
    const file=name+'-'+label+'.png';
    await page.screenshot({path:resolve(out,file)});
    record.screenshots.push(file);
  };
  const control = async target=>{
    const item=typeof target==='string'?page.locator(target):target;
    await item.waitFor({state:'visible'});
    await item.scrollIntoViewIfNeeded();
    // Dispatch replaces the difficulty prompt in the same element. Wait for
    // the new panel to finish its entrance before sending a physical press.
    if(await item.evaluate(el=>!!el.closest('#dialogue'))) {
      await page.waitForFunction(()=>document.querySelector('#dialogue').getAnimations().every(a=>a.playState!=='running'));
    }
    if(touch) await item.tap();else await item.click();
    record.taps++;
  };
  const sample = ()=>page.evaluate(()=>{
    const n=S.nightMode,ride=n.drive?.ride;
    return {district:n.district,to:n.drive?.to,meters:ride?.meters,lane:ride?.lane,
      speed:ride?.speed,clock:S.clock,cash:n.cash,kills:n.kills,hp:n.hp};
  });
  const checkpoint = ()=>page.evaluate(()=> {
    const saved=TechOpsNightRuntime.checkpointStatus();
    return {status:saved.status, savedAt:saved.savedAt, to:saved.state?.nightMode.drive?.to,
      meters:saved.state?.nightMode.drive?.ride?.meters, lane:saved.state?.nightMode.drive?.ride?.lane};
  });
  const isolated = async()=>{
    const current=await page.evaluate(()=>localStorage.getItem('techops_save'));
    assert.equal(current,marker,'Night must leave the Day slot alone');
  };
  const hitTarget = async selector=>{
    const result=await page.locator(selector).evaluate(el=>{
      const r=el.getBoundingClientRect(), x=r.left+r.width/2,y=r.top+r.height/2;
      return {ok:el.contains(document.elementFromPoint(x,y))&&r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1,
        x,y,width:r.width,height:r.height};
    });
    assert(result.ok&&result.width>=43.9&&result.height>=43.9,selector+' clipped, too small or covered '+JSON.stringify(result));
    return result;
  };
  const held = async (action,key,work)=>{
    if(touch){
      const {x,y}=await hitTarget('[data-wheel="'+action+'"]');
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      record.taps++;
      try {await work();}finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
    } else {
      await page.keyboard.down(key);
      try {await work();}finally{await page.keyboard.up(key);}
    }
  };
  const pause = async()=>{
    await control('#ride-pause');
    await page.locator('#ride-resume').waitFor({state:'visible'});
    const snapshot=await sample();
    await delay(450);
    assert.deepEqual(await sample(),snapshot,'Pause must suspend movement, clock, traffic effects and progression');
    return snapshot;
  };
  const arrived = async()=>{
    const status=await sample();
    assert.equal(status.district,'longwharf');
    assert.equal(status.to,undefined);
    assert.equal(status.kills,record.start.kills);
    assert.equal(status.cash,record.start.cash);
    await page.locator('#night-ride').waitFor({state:'hidden'});
    await page.waitForFunction(()=>TechOpsNightRuntime.checkpointStatus().state?.nightMode.district==='longwharf');
    await page.waitForFunction(()=>TechOpsNightAmbience.diagnostics().zone==='longwharf');
    record.arrivalSound=await page.evaluate(()=>TechOpsNightAmbience.diagnostics());
    assert.equal(record.arrivalSound.failures,0);
    const receipt=await page.evaluate(()=>S.nightMode.lastRide??null);
    if(name==='desktop'){
      assert.equal(receipt?.to,'longwharf');
      assert(receipt.seconds>0&&receipt.passes>=1,'At least one slower vehicle was passed');
      record.receipt=receipt;
    }else assert.equal(receipt,null,'Finishing by fast travel does not claim a natural arrival');
    await isolated();
    return status;
  };

  try {
    await page.goto(base.href,{waitUntil:'domcontentloaded'});
    await title();
    await page.evaluate(value=>localStorage.setItem('techops_save',value),marker);
    record.phase='fresh launch';
    await control('#btn-nightcrawler');
    await control(option(/Intern/));
    await page.waitForFunction(()=>window.__productionNightLaunchPhase==='dispatch');
    await control(option(/Take the Charger/));
    await page.locator('#v722-cine').waitFor({state:'visible'});
    if(touch) await control('#v722-cine');else await page.keyboard.press('Escape');
    await page.waitForFunction(()=>window.S?.nightMode&&!S.inDialog&&!window.v722?.active()&&
      !window.__productionDesiredMode&&TechOpsNightInput.ready());
    record.start=await sample();
    assert.equal(record.start.district,'downtown');
    record.phase='charger selector';
    await page.waitForFunction(()=>window.TechOpsRide&&window.TechOpsRideArt&&window.TechOpsNightAmbience);
    if(touch) await control('#tb-interact');else await page.keyboard.press('e');
    await page.locator('[data-travel="drive"]').waitFor({state:'visible'});
    assert.equal(await page.locator('[data-travel="fast"]').getAttribute('aria-pressed'),'true');
    await control('[data-travel="drive"]');
    assert.equal(await page.locator('[data-travel="drive"]').getAttribute('aria-pressed'),'true');
    await shot('routes');
    await control(option(/LONG WHARF/i));
    await page.locator('#night-ride').waitFor({state:'visible'});
    record.phase='drive';
    if(!touch){
      // GPS and parking are exclusive to Free roam, including shortcuts.
      for(const key of ['f','t','m'])await page.keyboard.press(key);
      assert(!await page.locator('#ride-atlas').isVisible());
      assert(await page.evaluate(()=>S.nightMode.drive?.to==='longwharf'&&!S.nightMode.drive.roam));
      await page.keyboard.press('Tab');
      assert(await page.evaluate(()=>document.activeElement?.closest('#night-ride')!==null),'Tab must stay in the drive overlay');
      assert(!await page.locator('#ride-resume').isVisible(),'Moving focus within the drive must not pause it');
    }
    await page.waitForFunction(()=>S.nightMode.drive?.ride?.meters>=5);
    record.initial=await sample();
    record.sound=await page.evaluate(()=>TechOpsNightAmbience.diagnostics());
    assert.equal(record.sound.zone,'travel');
    assert.equal(record.sound.failures,0);
    assert.equal(record.initial.to,'longwharf');
    if(touch) for (const action of ['left','right','gas','brake']) await hitTarget('[data-wheel="'+action+'"]');
    await hitTarget('#ride-pause');
    await held('left','ArrowLeft',()=>page.waitForFunction(initial=>S.nightMode.drive.ride.lane<initial-.15,record.initial.lane));
    await held('gas','ArrowUp',()=>page.waitForFunction(()=>S.nightMode.drive.ride.speed>58));
    record.moving=await sample();
    assert(record.moving.meters>record.initial.meters);
    await shot('road');
    await held('brake','ArrowDown',async()=>{
      const speed=(await sample()).speed;
      await page.waitForFunction(start=>S.nightMode.drive.ride.speed<start-2,speed);
    });
    record.phase='pause';
    record.paused=await pause();
    assert.equal(await page.evaluate(()=>TechOpsNightAmbience.diagnostics().active),false,'Pause releases Night ambience');
    await shot('paused');
    await control('#ride-resume');
    await page.waitForFunction(start=>S.nightMode.drive.ride.meters>start+2,record.paused.meters);
    if(name==='desktop'||name==='phone'){
      record.phase='save and resume';
      record.beforeSave=await pause();
      await Promise.all([page.waitForNavigation({waitUntil:'domcontentloaded'}),control('#ride-save')]);
      await title();
      await isolated();
      record.checkpoint=await checkpoint();
      assert.equal(record.checkpoint.status,'ready');
      assert.equal(record.checkpoint.to,'longwharf');
      assert.equal(record.checkpoint.meters,record.beforeSave.meters);
      assert.equal(record.checkpoint.lane,record.beforeSave.lane);
      assert.match(await page.locator('#btn-nightcrawler').innerText(),/RESUME NIGHT/i);
      await control('#btn-nightcrawler');
      await page.locator('#night-ride').waitFor({state:'visible'});
      record.restored=await sample();
      assert.equal(record.restored.to,'longwharf');
      assert(record.restored.meters>=record.beforeSave.meters&&record.restored.meters<record.beforeSave.meters+30);
      if(await page.locator('#ride-resume').isVisible())await control('#ride-resume');
    }
    if(name==='desktop'){
      record.phase='drive to destination';
      await held('gas','ArrowUp',async()=>{
        // Pass slower traffic with ordinary lane changes. Use travelled
        // distance so this route works at different rendering speeds.
        for(const [meters,key] of [[101,'ArrowRight'],[210,'ArrowRight'],[306,'ArrowLeft'],
          [326,'ArrowLeft'],[384,'ArrowRight'],[406,'ArrowRight']]){
          await page.waitForFunction(distance=>S.nightMode.drive?.ride?.meters>=distance,meters,{timeout:35000});
          await page.keyboard.press(key);
        }
        await page.waitForFunction(()=>S.nightMode?.district==='longwharf',null,{timeout:35000});
      });
    } else {
      record.phase='switch to fast travel';
      await pause();
      await control('#ride-fast');
      await page.waitForFunction(()=>S.nightMode?.district==='longwharf');
    }
    record.arrival=await arrived();
    await shot('arrival');
    assert.deepEqual(record.errors,[]);
    if(offline) assert.deepEqual(record.blocked,[]);
    record.phase='passed';
    console.log(name,'passed',record.arrival.district,record.taps,'presses');
  } catch(error) {
    report.status='failed';
    record.error=String(error.message).slice(0,1000);
    record.last=await sample().catch(()=>null);
    record.diagnostics=await page.evaluate(()=>({
      phase:window.__productionNightLaunchPhase,rideFailure:window.__rideError,
      missingAssets:window.__rideUnavailable,checkpointFailure:window.__nightCheckpointError,
      paused:!!window.TechOpsRide?.paused(window.S?.nightMode),
      status:window.TechOpsNightAmbience?.diagnostics()
    })).catch(()=>null);
    await shot('failure').catch(()=>{});
    throw error;
  } finally {
    await flush();
    await context.close();
  }
}

await mkdir(out,{recursive:true});
try {
  assert(profiles.length,'No matching CHARGER_PROFILES');
  if(!external){
    server=spawn('python3',['scripts/media_http_server.py','--bind','127.0.0.1','--port',String(port)],{stdio:'ignore'});
    const deadline=Date.now()+15000;
    while(true){
      if(server.exitCode!==null||Date.now()>=deadline)throw Error('Charger test server did not start');
      try {if((await fetch(base,{method:'HEAD'})).ok)break;}catch{}
      await delay(100);
    }
  }
  browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
  report.browser=browser.version();
  for(const profile of profiles) await run(profile);
  if(offline) assert.equal(createHash('sha256').update(await readFile(base)).digest('hex'),report.sha256,'The build changed during testing');
  report.status='passed';
} finally {
  await flush();
  await browser?.close();
  server?.kill();
}
