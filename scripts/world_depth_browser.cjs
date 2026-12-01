// Direct mission fixtures inspect each presentation; not a campaign playthrough.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve('artifacts/world-depth');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:1280,height:800}}});
 const page=await context.newPage(),errors=[],report=[];page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto('http://127.0.0.1:4196/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__productionBootstrapReady&&window.TechOpsWorldDepth);
  await page.locator('#btn-v736').click();await page.locator('#gd-mode-local').click();
  for(let i=1;i<=3;i++){await page.waitForFunction(i=>window.__goodDogsHomeScene?.shot===i,i);await page.locator('#gd-home-next').click();}
  await page.waitForFunction(()=>window.NM?._v736?.m===1&&!S.inDialog);
  const missions=process.env.DEPTH_MISSIONS?process.env.DEPTH_MISSIONS.split(',').map(Number):[1,2,3,4,5,6];
  for(const m of missions){
   if(m!==1){
    await page.evaluate(m=>v736.start({mission:m,campaign:{m,k:m>=5,waldo:m>=7,evidence:[],done:false,playMode:'local'},directGameplay:true}),m);
    for(let i=0;i<80;i++){
     for(const name of ['SKIP','CONTINUE','TAKE CONTROL']){const b=page.getByRole('button',{name,exact:true});if(await b.count()===1&&await b.isVisible())await b.click();}
     if(i>8&&await page.evaluate(m=>NM?._v736?.m===m&&!S.inDialog&&!TechOpsGoodDogsCoop.blocked()&&!document.querySelector('#gb-prison-next'),m))break;
     await page.waitForTimeout(200);
    }
   }
   await page.waitForFunction(m=>NM?._v736?.m===m&&!S.inDialog&&!TechOpsGoodDogsCoop.blocked(),m,{timeout:20000});
   if(m===5){await page.waitForFunction(()=>TechOpsGoodDogs3D.status().active,null,{timeout:60000});}
   await page.keyboard.down(m===5?'KeyW':'ArrowRight');await page.waitForTimeout(450);await page.keyboard.up(m===5?'KeyW':'ArrowRight');
   await page.waitForTimeout(350);
   const state=await page.evaluate(()=>({mission:NM._v736.m,depth:TechOpsWorldDepth.status(),threeD:TechOpsGoodDogs3D.status(),x:NM.x}));
   assert.ok(state.depth.time>0);if(m!==5)assert.ok(state.depth.backDraws>0);
   await page.screenshot({path:path.join(out,'mission-'+m+'.png')});report.push(state);console.log(JSON.stringify(state));
  }
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(300);await page.screenshot({path:path.join(out,'short-landscape.png')});
  await page.emulateMedia({reducedMotion:'reduce'});assert.equal(await page.evaluate(()=>TechOpsWorldDepth.clock()),0);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,process.env.DEPTH_MISSIONS?'focused-browser-report.json':'browser-report.json'),JSON.stringify({report,errors,scope:'Direct mission fixtures with real movement; not full progression'},null,2));
 }catch(e){await page.screenshot({path:path.join(out,'failure.png')});console.log((await page.locator('body').innerText()).slice(-5000));throw e;}finally{await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
