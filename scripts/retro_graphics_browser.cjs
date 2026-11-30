// Real title/input smoke test plus an explicit late-mission visual fixture.
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const out=path.resolve('artifacts/retro-graphics');fs.mkdirSync(out,{recursive:true});
(async()=>{
 const http=require('node:http'),root=process.cwd();
 const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.json':'application/json','.mp4':'video/mp4'};
 const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname),file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  fs.stat(file,(err,st)=>{if(err||!st.isFile()){res.writeHead(404).end();return;}res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Content-Length':st.size});fs.createReadStream(file).pipe(res);});
 });
 await new Promise(resolve=>server.listen(4195,'127.0.0.1',resolve));console.log('Preview server ready');
 const browser=await chromium.launch({headless:true});
 const context=await browser.newContext({viewport:{width:1280,height:800},recordVideo:{dir:out,size:{width:1280,height:800}}});
 const page=await context.newPage(),errors=[];
 await page.addInitScript(()=>{
  window.__retroDraws={};const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(im,...args){if(im?.src?.includes('/good-dogs-retro/')){const key=im.src.split('/').pop();window.__retroDraws[key]=(window.__retroDraws[key]||0)+1;}return draw.call(this,im,...args);};
 });
 page.on('pageerror',e=>errors.push(String(e)));
 try{
  await page.goto(process.env.BOT_BASE_URL||'http://127.0.0.1:4195/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__productionBootstrapReady&&window.TechOpsGoodDogsRetro?.status().ready,null,{timeout:45000});
  await page.locator('#btn-v736').click();await page.locator('#gd-mode-local').click();
  for(let i=1;i<=3;i++){await page.waitForFunction(i=>window.__goodDogsHomeScene?.shot===i,i);await page.locator('#gd-home-next').click();}
  await page.waitForFunction(()=>window.NM?._v736?.m===1&&!window.S.inDialog);
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(600);await page.keyboard.up('ArrowRight');
  const moved=await page.evaluate(()=>TechOpsGoodDogsRetro.status());
  assert.ok(moved.totals.dust>0,'running input emits dust');
  await page.screenshot({path:path.join(out,'01-property.png')});
  console.log(JSON.stringify({stage:'property',retro:moved,errors}));
  // Test-only fixture: start canonical M7 directly, not a claimed campaign playthrough.
  await page.evaluate(()=>v736.start({mission:7,campaign:{m:7,k:true,waldo:true,evidence:[],done:false,playMode:'local'},directGameplay:true}));
  await page.getByRole('button',{name:'SKIP',exact:true}).waitFor();await page.getByRole('button',{name:'SKIP',exact:true}).click();
  await page.getByRole('button',{name:'TAKE CONTROL',exact:true}).waitFor();await page.getByRole('button',{name:'TAKE CONTROL',exact:true}).click();
  await page.waitForFunction(()=>NM?._v736?.m===7&&!S.inDialog&&!TechOpsGoodDogsCoop.blocked(),null,{timeout:15000});
  // Place the live actors near the boss for the visual fixture, retaining real physics/combat.
  await page.evaluate(()=>{NM.x=680;NM._v736.partner.x=570;NM.enemies.find(e=>e.kind==='warden1984').x=810;});
  await page.waitForTimeout(350);
  await page.screenshot({path:path.join(out,'02-arena.png')});
  const landingBefore=await page.evaluate(()=>TechOpsGoodDogsRetro.status().totals.landing);
  await page.keyboard.press('Space');await page.waitForTimeout(1200);
  await page.keyboard.press('KeyW');await page.waitForTimeout(1200);
  const afterJump=await page.evaluate(()=>TechOpsGoodDogsRetro.status());
  assert.ok(afterJump.totals.landing>landingBefore,'real jump produces a landing effect');
  await page.keyboard.down('ArrowRight');await page.keyboard.down('KeyD');await page.waitForTimeout(300);await page.keyboard.up('ArrowRight');await page.keyboard.up('KeyD');
  await page.keyboard.press('KeyE');await page.keyboard.press('KeyF');await page.waitForTimeout(100);
  await page.screenshot({path:path.join(out,'03-action.png')});
  await page.setViewportSize({width:844,height:390});await page.waitForTimeout(350);
  await page.screenshot({path:path.join(out,'04-short-landscape.png')});
  const mobile=await page.evaluate(()=>({canvas:{width:cv.width,height:cv.height},retro:TechOpsGoodDogsRetro.status(),draws:window.__retroDraws}));
  for(const name of ['katrin.png','manchez.png','warden.png','arena.png','effects.png'])assert.ok(mobile.draws[name]>0,name+' actually rendered');
  await page.emulateMedia({reducedMotion:'reduce'});await page.waitForTimeout(500);
  assert.equal(await page.evaluate(()=>TechOpsGoodDogsRetro.status().reducedMotion),true);
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(out,'browser-report.json'),JSON.stringify({errors,moved,afterJump,mobile,fixture:'M7 directly mounted for visual/input checks; not an end-to-end campaign claim'},null,2));
  console.log(JSON.stringify({result:'PASS',afterJump,mobile,errors}));
 }finally{await context.close();await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
