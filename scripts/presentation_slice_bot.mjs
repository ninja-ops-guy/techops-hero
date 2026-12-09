// Isolated presentation fixtures. These do not certify campaign progression.
import fs from 'node:fs';
import path from 'node:path';
import {chromium,webkit,devices} from 'playwright';
import {within,collectFrameIntervals,frameMetrics,acceptedDifficultyLaunch} from './lib/presentation_deadlines.mjs';
const base=process.env.BOT_BASE_URL||'http://127.0.0.1:4173/',out=process.env.BOT_OUT_DIR||'runtime-bot-artifacts';
fs.mkdirSync(out,{recursive:true});
const enabled=new Set((process.env.BOT_BROWSERS||'chromium,webkit').split(','));
const profiles=[['chromium',chromium,{viewport:{width:1280,height:800}}],['webkit',webkit,{...devices['iPhone 13']}]];
const scenes=['gooddogs.m3','sector04','night.industrial'];
const reports=profiles.filter(([name])=>enabled.has(name)).flatMap(([browser])=>scenes.map(scene=>({browser,scene,fixture:true,pass:false,error:'Fixture not completed',phase:'pending',source:{sha:process.env.GITHUB_SHA||null,run:process.env.GITHUB_RUN_ID||null,attempt:process.env.GITHUB_RUN_ATTEMPT||null},events:[],errors:[],requests:[],cleanupErrors:[],traceErrors:[]})));
if(!reports.length||[...enabled].some(name=>!profiles.some(p=>p[0]===name)))throw Error('Invalid BOT_BROWSERS');
const reportPath=path.join(out,'presentation-slices.json');
function persist(){fs.writeFileSync(reportPath+'.tmp',JSON.stringify(reports,null,2));fs.renameSync(reportPath+'.tmp',reportPath);}
for(const {browser,scene} of reports)for(const suffix of ['.png','-error.png','-pre-frame-trace.zip','-trace.zip','-runtime.json'])fs.rmSync(path.join(out,`slice-${browser}-${scene}${suffix}`),{force:true});
persist();
for(const record of reports){
 const {browser:name,scene,errors,requests}=record;
 const [,type,options]=profiles.find(p=>p[0]===name);
 const prefix=`slice-${name}-${scene}`;
 let browser,context,page,tracing=false,chunk=false,closing=false;
 const started=performance.now(),deadline=started+75000;
 const event=(kind,extra={})=>{record.events.push({kind,elapsedMs:Math.round(performance.now()-started),...extra});persist();};
 const phase=async(label,operation,ms=15000)=>{
  record.phase=label;event('begin',{label});
  try{const value=await within(label,Math.min(ms,deadline-performance.now()),operation);event('end',{label});return value;}
  catch(error){event('error',{label,error:String(error)});throw error;}
 };
 const evaluate=(label,fn,arg,ms)=>phase(label,()=>page.evaluate(fn,arg),ms);
 const cleanup=async(label,operation,list=record.cleanupErrors)=>{
  try{return await within(label,5000,operation);}catch(error){list.push(`${label}: ${String(error)}`);persist();}
 };
 const snapshot=()=>page.evaluate(()=>({ready:window.TechOpsProductionBootstrap?.ready(),bootstrapError:window.__productionBootstrapError,assets:window.TechOpsProductionAssets?.status(),nightTrace:window.__productionNightLaunchTrace,inDialog:window.S?.inDialog,nightMode:window.S?.nightMode,standardVisible:[...document.querySelectorAll('button')].some(b=>/Standard/i.test(b.getAttribute('aria-label')||b.textContent||'')&&b.getClientRects().length>0&&getComputedStyle(b).visibility==='visible'),visibility:document.visibilityState}));
 try{
  // Fresh process per fixture: a stalled/crashed renderer cannot poison the next scene.
  browser=await phase('browser.launch',()=>type.launch({headless:true,timeout:10000,...(name==='chromium'&&process.env.BOT_CHROMIUM_CHANNEL?{channel:process.env.BOT_CHROMIUM_CHANNEL}:{})}));
  record.browserVersion=browser.version();
  browser.on('disconnected',()=>event('browser.disconnected',{expected:closing}));
  context=await phase('context.create',()=>browser.newContext(options));
  page=await phase('page.create',()=>context.newPage());
  page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(15000);
  page.on('crash',()=>event('page.crash'));
  page.on('close',()=>event('page.close',{expected:closing}));
  page.on('pageerror',e=>errors.push(String(e.stack||e)));
  page.on('requestfailed',r=>requests.push({url:r.url(),type:r.resourceType(),error:r.failure()?.errorText}));
  page.on('response',r=>{if(r.status()>=400)requests.push({url:r.url(),status:r.status()});});
  await phase('trace.start',()=>context.tracing.start({screenshots:true,snapshots:true,sources:true}));tracing=true;chunk=true;
  await phase('navigation',()=>page.goto(base,{waitUntil:'domcontentloaded'}));
  await phase('bootstrap.ready',()=>page.waitForFunction(()=>window.TechOpsProductionBootstrap?.ready()&&window.TechOpsProductionModeRouter&&window.TechOpsNightReferenceVisuals&&window.__techopsWrapperGuardInstalled,null,{timeout:15000}));
  if(errors.length)throw Error('Page startup failed:\n'+errors.join('\n'));
  await evaluate('bootstrap.panels',()=>{
   if(typeof TO_P2A==='undefined'||typeof TO_PANELS==='undefined')throw Error('Required parser-loaded cinematic panels are missing');
   if(window.__productionBootstrapError)throw Error('Bootstrap asset failed: '+window.__productionBootstrapError);
  });
  const before=await evaluate('launch.baseline',()=>Math.max(0,...(window.__productionNightLaunchTrace||[]).map(e=>e.seq||0)));
  const title=page.getByRole('button',{name:/NIGHT\s*CRAWLER/i}).and(page.locator('#btn-nightcrawler'));
  try{await phase('launch.click',()=>title.click({timeout:10000}),11000);}
  catch(error){
   // Never send a second input. Continue only for evidence after an accepted click;
   // the original command anomaly remains a failed qualification.
   record.launchError=String(error.stack||error);persist();
   record.startup=await phase('launch.snapshot',snapshot,5000);
   if(!acceptedDifficultyLaunch(error,record.startup,before))throw error;
   event('launch.accepted-but-command-timed-out');
  }
  const until=Math.min(deadline,performance.now()+20000);
  while(performance.now()<until){
   if(await evaluate('launch.state',()=>!!(window.NM&&window.S?.nightMode&&!window.S.inDialog&&!window.v722?.active?.()&&!window.__productionDesiredMode)))break;
   for(const label of [/Standard/i,/Take the Charger/i,/BEGIN THE INCIDENT/i]){
    const button=page.getByRole('button',{name:label}).first();
    if(await phase('launch.option.visible',()=>button.isVisible(),2000))await phase('launch.option.click',()=>button.click({timeout:Math.max(1,Math.min(5000,until-performance.now()))}),Math.min(5500,until-performance.now()));
   }
   await evaluate('launch.skip',()=>{if(window.v722?.active?.())window.v722.skip();});
   await phase('launch.poll',()=>page.waitForTimeout(120),500);
  }
  await phase('launch.ready',()=>page.waitForFunction(()=>window.NM&&window.S?.nightMode&&!window.S.inDialog&&!window.v722?.active?.()&&!window.__productionDesiredMode,null,{timeout:1000}));
  await evaluate('fixture.enter',id=>{
   if(id==='gooddogs.m3')window.v736.start({mission:3,directGameplay:true});
   else if(id==='sector04'){const api=window.TechOpsCampaign,c=api.createInitialState();
     api.assignTicket(c,'shipping_cannot_print','mike');api.assignTicket(c,'plating_workstation_down','amit');api.assignTicket(c,'impossible_access_event','mike');api.completeStandup(c);api.completeWorkstation(c,{redInTheMirrorHeard:true,feliciaVideoSeen:true});api.save(c,localStorage);window.TechOpsSector04Runtime.enterBrowser();}
   else window.nmLoadDistrict('industrial');
  },scene);
  if(scene==='gooddogs.m3'){
   await phase('m3.dialog.visible',()=>page.locator('#gb-prison-next').waitFor({state:'visible',timeout:5000}));
   for(let i=0;i<3;i++)await phase('m3.dialog.next',()=>page.locator('#gb-prison-next').click());
  }
  await phase('fixture.dialog.closed',()=>page.waitForFunction(()=>!window.S.inDialog,null,{timeout:5000}));
  if(scene==='sector04'){await phase('sector.interact',()=>page.keyboard.press('KeyE'));if(await evaluate('sector.isolation',()=>window.S.inDialog))throw Error('Sector 04 opened the Earth travel hub');}
  await phase('fixture.layer',()=>page.waitForFunction(id=>window.__techOpsLayerEvidence?.level===id,scene,{timeout:10000}));
  await phase('actor.key.down',()=>page.keyboard.down('ArrowRight'));
  try{
   await phase('actor.run',()=>page.waitForFunction(id=>{
    const actor=id==='gooddogs.m3'?window.TechOpsGoodDogsRetro?.status().actors[NM._v736.active]:window.__techOpsArtLastActor;
    return actor?.state==='run'&&window.TechOpsArtHandoff.health().atlases.some(a=>a.id==='prison'&&a.status==='ready');
   },scene,{timeout:5000}));
   await phase('screenshot',()=>page.screenshot({path:path.join(out,prefix+'.png'),timeout:5000}));
  }finally{await cleanup('actor.key.up',()=>page.keyboard.up('ArrowRight'));}
  // Flush the launch/render trace before the potentially stalled frame measurement.
  await phase('trace.checkpoint',()=>context.tracing.stopChunk({path:path.join(out,prefix+'-pre-frame-trace.zip')}));chunk=false;
  await phase('trace.sample.start',()=>context.tracing.startChunk());chunk=true;
  const sample=await evaluate('frame.sample',collectFrameIntervals,{count:120,budgetMs:12000},15000);
  record.frameSample={status:sample.status,count:sample.deltas.length,visibility:sample.visibility,deltas:sample.deltas};persist();
  const frameMs=frameMetrics(sample);
  const evidence=await evaluate('frame.evidence',id=>({layer:window.__techOpsLayerEvidence,actor:id==='gooddogs.m3'?window.TechOpsGoodDogsRetro?.status().actors[NM._v736.active]:window.__techOpsArtLastActor,art:window.TechOpsArtHandoff.health(),m3:window.TechOpsM3CinematicAsset.health(),memory:performance.memory?{usedJSHeapSize:performance.memory.usedJSHeapSize}:null}),scene);
  record.evidence={...evidence,frameMs};persist();
  if(errors.length)throw Error(errors.join('\n'));
  if(scene==='gooddogs.m3'&&!evidence.m3.ready)throw Error('Authored M3 asset did not decode');
  if(record.launchError)throw Error('Title launch command timed out after accepted intent; visual evidence retained');
  record.pass=true;delete record.error;
 }catch(error){
  record.pass=false;record.error=String(error.stack||error);record.failedPhase=record.phase;persist();
  if(page&&!page.isClosed()){
   const startup=await cleanup('failure.snapshot',snapshot);
   if(startup)record.startup=startup;
   await cleanup('failure.screenshot',()=>page.screenshot({path:path.join(out,prefix+'-error.png'),timeout:4000}));
  }
 }finally{
  // Cleanup must not replace the primary failure or prevent subsequent fixtures.
  closing=true;
  if(tracing){
   if(chunk)await cleanup('trace.final',()=>context.tracing.stopChunk({path:path.join(out,prefix+'-trace.zip')}),record.traceErrors);
   await cleanup('trace.stop',()=>context.tracing.stop(),record.traceErrors);
  }
  if(context)await cleanup('context.close',()=>context.close());
  if(browser)await cleanup('browser.close',()=>browser.close());
  for(const suffix of ['-pre-frame-trace.zip','-trace.zip']){
   const file=path.join(out,prefix+suffix);
   if(record.pass&&(!fs.existsSync(file)||fs.statSync(file).size===0))record.traceErrors.push(`Missing ${prefix+suffix}`);
  }
  if(errors.length||record.cleanupErrors.length||record.traceErrors.length||record.events.some(e=>e.kind==='page.crash'||(['page.close','browser.disconnected'].includes(e.kind)&&!e.expected))){
   record.pass=false;record.error??='Unexpected lifecycle, evidence or cleanup failure';
  }
  record.phase='complete';
  if(!record.pass)record.state={failedPhase:record.failedPhase,launchError:record.launchError,startup:record.startup,frameSample:record.frameSample,cleanupErrors:record.cleanupErrors,traceErrors:record.traceErrors,events:record.events};
  fs.writeFileSync(path.join(out,prefix+'-runtime.json'),JSON.stringify(record,null,2));
  persist();console.log(JSON.stringify(record));
 }
}
if(reports.some(r=>!r.pass))process.exitCode=1;
