import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const require=createRequire(import.meta.url),{chromium}=require('playwright');
const output=process.env.FELICIA_PREVIEW_OUTPUT||path.resolve('artifacts/felicia-rig');
const executablePath=process.env.CHROMIUM_EXECUTABLE;
if(!executablePath)throw Error('Set CHROMIUM_EXECUTABLE to the installed Chromium binary');
fs.mkdirSync(output,{recursive:true});
const browser=await chromium.launch({headless:true,executablePath,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const errors=[],failures=[],routes=[];
const context=await browser.newContext({viewport:{width:1280,height:950}}),page=await context.newPage();
async function open(p){
  p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>failures.push({url:r.url(),failure:r.failure()}));
  await p.goto('file://'+path.join(output,'Felicia-Combat-Preview.html'));
  await p.waitForFunction(()=>window.FeliciaPreview&&TechOpsFeliciaRigVisuals.warm());
  // Stop the presentation scheduler; each explicit advance still runs the exact
  // game input bridge, street physics, combat tick, lab update and renderer.
  await p.evaluate(()=>window.requestAnimationFrame=()=>0);await p.waitForTimeout(40);
}
await open(page);
for(const face of [1,-1])for(const name of ['hook','cartwheel','throw','miss']){
  const r=await page.evaluate(({face,name})=>{
    FeliciaPreview.setFacing(face);FeliciaPreview.startDemo(name);const start=NM.x,startTarget=NM.enemies[0].x;
    for(let f=0;f<400&&FeliciaPreview.demo;f++)FeliciaPreview.advance(1);
    return {name,face,start,startTarget,end:NM.x,endTarget:NM.enemies[0].x,hits:NM._combatLab.hits,damage:NM._combatLab.damage,finished:!FeliciaPreview.demo,events:NM._nightCombat.events.map(e=>({...e})),timeouts:FeliciaPreview.evidence.filter(e=>e.type==='sequence-timeout')};
  },{face,name});
  assert.equal(r.finished,true);assert.equal(r.timeouts.length,0);assert.equal(r.damage,{hook:44,cartwheel:18,throw:42,miss:0}[name]);
  if(name==='hook'){assert(r.events.some(e=>e.type==='hook-catch'));assert(r.events.some(e=>e.type==='hook-release'));assert((r.startTarget-r.endTarget)*face>100);}
  if(name==='miss'||name==='hook')assert(Math.abs((r.start-r.end)*face-42)<.01);
  routes.push(r);
}
await page.evaluate(()=>{FeliciaPreview.setFacing(1);FeliciaPreview.startDemo('hook');FeliciaPreview.advance(26);});
const beforePause=await page.evaluate(()=>({time:NM._nightCombat.time,x:NM.x,targetX:NM.enemies[0].x}));
await page.locator('#pause').click();await page.evaluate(()=>FeliciaPreview.advance(30));
assert.deepEqual(await page.evaluate(()=>({time:NM._nightCombat.time,x:NM.x,targetX:NM.enemies[0].x})),beforePause);
await page.locator('#pause').click();await page.evaluate(()=>FeliciaPreview.advance(30));
assert((await page.evaluate(()=>NM._nightCombat.time))>beforePause.time);
await page.evaluate(()=>FeliciaPreview.reset('far'));
await page.keyboard.down('d');await page.keyboard.press('j');await page.keyboard.up('d');
await page.evaluate(()=>FeliciaPreview.advance(80));
assert(await page.evaluate(()=>NM._nightCombat.events.some(e=>e.type==='hook-release')),'Real keyboard dispatch must pull');
await page.evaluate(()=>FeliciaPreview.reset('near'));
await page.keyboard.press('g');await page.evaluate(()=>FeliciaPreview.advance(12));
assert(await page.evaluate(()=>!!NM._nightCombat.grab),'Real keyboard grab must hold');
await page.keyboard.down('w');await page.keyboard.press('g');await page.keyboard.up('w');await page.evaluate(()=>FeliciaPreview.advance(12));
assert(await page.evaluate(()=>NM._nightCombat.events.some(e=>e.type==='throw')),'Real keyboard up throw must release');
await page.evaluate(()=>{FeliciaPreview.reset('near');FeliciaPreview.startDemo('hook');FeliciaPreview.advance(30);});
await page.screenshot({path:path.join(output,'Felicia-Combat-Desktop.png'),fullPage:true});
const snapshots=[['Hook-Pull','hook',30],['Cinder-Recoil','hook',71],['Cartwheel','cartwheel',12],['Up-Throw','throw',20]];
for(const [file,name,frames]of snapshots){
  const data=await page.evaluate(({name,frames})=>{FeliciaPreview.startDemo(name);FeliciaPreview.advance(frames);return cv.toDataURL('image/png');},{name,frames});
  fs.writeFileSync(path.join(output,'Felicia-'+file+'.png'),Buffer.from(data.split(',')[1],'base64'));
}
const mobileContext=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true}),mobile=await mobileContext.newPage();
await open(mobile);await mobile.locator('#mirror').tap();await mobile.locator('[data-move="hook"]').tap();await mobile.evaluate(()=>FeliciaPreview.advance(80));
assert(await mobile.evaluate(()=>NM.face===-1&&NM._nightCombat.events.some(e=>e.type==='hook-release')),'Touch hook must use mirrored facing');
assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile must not overflow horizontally');
await mobile.locator('#watch').tap();await mobile.evaluate(()=>FeliciaPreview.advance(30));
await mobile.screenshot({path:path.join(output,'Felicia-Combat-Mobile.png'),fullPage:true});
await mobileContext.close();
const video=path.join(output,'Felicia-Combat-Preview.mp4');
const encoder=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-vcodec','png','-framerate','30','-i','pipe:0','-an','-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',video],{stdio:['pipe','ignore','pipe']});
let encoderError='';encoder.stderr.on('data',x=>encoderError+=x);const done=once(encoder,'close');let frames=0;
async function writeFrame(buffer,count=1){for(let i=0;i<count;i++){if(!encoder.stdin.write(buffer))await once(encoder.stdin,'drain');frames++;}}
async function capture(step=0){const data=await page.evaluate(step=>{if(step)FeliciaPreview.advance(step);else FeliciaPreview.draw();return cv.toDataURL('image/png');},step);return Buffer.from(data.split(',')[1],'base64');}
for(const [name,face,count]of [['hook',1,65],['cartwheel',1,40],['throw',1,55],['miss',1,40],['hook',-1,65]]){
  await page.evaluate(({name,face})=>{FeliciaPreview.setFacing(face);FeliciaPreview.startDemo(name);},{name,face});
  await writeFrame(await capture(),20);
  for(let f=0;f<count;f++)await writeFrame(await capture(2));
  await writeFrame(await capture(),25);
}
encoder.stdin.end();const [code]=await done;assert.equal(code,0,encoderError);
assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
const receipt={status:'PASS',browser:await browser.version(),source:'Verbatim game modules and street physics embedded by build_felicia_preview.mjs',routes,checks:['8 mirrored real-combat demo routes','keyboard hook / grab / up-throw','pause freezes combat and target movement','touch hook in left facing','390×844 mobile layout without horizontal overflow','no page errors or failed assets'],errors,failedRequests:failures,video:{path:video,fps:30,frames,seconds:frames/30,kind:'Deterministic capture of the actual canvas renderer; combat and physics advance at 60 Hz'}};
fs.writeFileSync(path.join(output,'Felicia-Preview-Verification.json'),JSON.stringify(receipt,null,2)+'\n');
await browser.close();console.log(JSON.stringify({status:'PASS',routes:routes.length,checks:receipt.checks,video:receipt.video},null,2));
