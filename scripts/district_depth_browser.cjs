const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve('artifacts/world-depth');
(async()=>{
 const browser=await chromium.launch({headless:true}),page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[],report=[];
 page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto('http://127.0.0.1:4196/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.__productionBootstrapReady&&window.TechOpsWorldDepth);
  await page.locator('#btn-nightcrawler').click();
  for(let i=0;i<80;i++){
   const skip=page.getByRole('button',{name:'SKIP',exact:true});if(await skip.count()===1&&await skip.isVisible())await skip.click();
   const dispatch=page.locator('#dlg-options button').first();if(await dispatch.isVisible())await dispatch.click();
   if(await page.evaluate(()=>window.NM&&!NM._v736&&window.S?.nightMode&&!S.inDialog))break;
   await page.waitForTimeout(200);
  }
  await page.waitForFunction(()=>window.NM&&!NM._v736&&S.nightMode&&!S.inDialog);
  // Direct district fixtures use the original district loader; no progression claim.
  for(const district of ['downtown','longwharf','industrial','wooster','airport','suburbs','home']){
   await page.evaluate(id=>nmLoadDistrict(id),district);await page.waitForTimeout(250);
   const before=await page.evaluate(()=>TechOpsWorldDepth.status());
   await page.keyboard.down('ArrowRight');await page.waitForTimeout(300);await page.keyboard.up('ArrowRight');
   const after=await page.evaluate(()=>TechOpsWorldDepth.status());assert.ok(after.backDraws>before.backDraws);assert.ok(after.time>before.time);
   await page.screenshot({path:path.join(out,'district-'+district+'.png')});report.push({district,...after});
  }
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>TechOpsWorldDepth.clock()),0);
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,'district-report.json'),JSON.stringify({report,errors},null,2));console.log('Seven night districts render and animate: PASS');
 }catch(e){await page.screenshot({path:path.join(out,'district-failure.png')});console.log((await page.locator('body').innerText()).slice(-3000));throw e;}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
