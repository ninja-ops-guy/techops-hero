'use strict';
/* Browser qualification script, prepared but NOT EXECUTED in this session:
 * the local Chromium wrapper lacks its binary. This is separate from the
 * passing Node service and in-process shell evidence.
 * Requires an already installed Playwright/browser. No download or server.
 */
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const target=pathToFileURL(path.resolve(process.env.WALDO_DEMO||path.join(__dirname,'../Waldo-Combat-Lab-Offline.html'))).href;
(async()=>{
  const executablePath=process.env.WALDO_BROWSER_EXECUTABLE;
  const browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{}),args:['--disable-gpu']});
  const results=[];
  try{
    for(const profile of [{name:'desktop',width:1280,height:900},{name:'portrait-touch',width:390,height:844,touch:true},{name:'landscape-touch',width:844,height:390,touch:true}]){
      const context=await browser.newContext({viewport:{width:profile.width,height:profile.height},hasTouch:!!profile.touch,offline:true,reducedMotion:'reduce'});
      const page=await context.newPage(),errors=[],external=[];
      page.on('pageerror',e=>errors.push(e.message));
      page.on('request',req=>{if(/^https?:|^wss?:/.test(req.url()))external.push(req.url());});
      await page.goto(target);
      const click=async name=>{const el=page.getByRole('button',{name,exact:true});if(profile.touch)await el.tap();else await el.click();};
      await page.getByRole('button',{name:/Good Dogs/}).click();await click('Enter Combat Lab');await click('Fill Focus');await click('Special 1 · H');
      await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.waldoDogs);
      assert.equal(await page.getByRole('button',{name:/G & J/}).isEnabled(),false);
      await click('Pause');const paused=await page.evaluate(()=>WaldoOfflineReview.snapshot());await page.waitForTimeout(200);
      assert.deepEqual(await page.evaluate(()=>WaldoOfflineReview.snapshot()),paused);
      await click('Resume');await page.keyboard.down('s');await click('Heavy · J');await page.keyboard.up('s');
      await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.events.some(e=>e.type==='waldo-assist'));
      await click('Leave session');await page.getByRole('button',{name:/G & J/}).click();await click('Enter Combat Lab');await click('Fill Focus');await click('Special 1 · H');
      await page.waitForFunction(()=>WaldoOfflineReview.snapshot().world._nightCombat.events.filter(e=>e.type==='waldo-g-and-j').length===3);
      await page.waitForFunction(()=>!WaldoOfflineReview.snapshot().world._nightCombat.attack);
      const state=await page.evaluate(()=>WaldoOfflineReview.snapshot());assert.equal(state.world.enemies[0].hp,99964);assert.equal(state.world._nightCombat.focus,0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal page overflow');
      await click('Leave session');assert.equal(await page.evaluate(()=>WaldoOfflineReview.snapshot().world._combatLab),undefined);
      assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
      results.push({profile:profile.name,result:'pass',errors,externalRequests:external.length});await context.close();
    }
  }finally{await browser.close();}
  const result={scope:'Real headless browser, local single-file review; not physical-device or production qualification',results};
  if(process.env.WALDO_BROWSER_RESULT)fs.writeFileSync(process.env.WALDO_BROWSER_RESULT,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
