// Real game entry and physical mission inputs. Only the PRE-MISSION completed
// epilogue is seeded; no mission ledger, positions, health or receipts injected.
// Playwright's virtual clock accelerates time; this is not physical-device QA.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const base=process.env.LOW_QUARTER_BASE_URL||'http://127.0.0.1:4208/';
const output=process.env.LOW_QUARTER_ARTIFACTS||'artifacts/low-quarter-play';fs.mkdirSync(output,{recursive:true});
const reports=[];
// Separate browser processes preserve real focus/visibility semantics between
// independent ending/layout profiles; one failing profile does not erase others.
const outcomes=await Promise.allSettled([['shutdown',false],['control',false],['open_network',false],['shutdown',true],['shutdown',true,'compact'],['shutdown',true,'landscape']].map(async([ending,touch,layout])=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE||undefined});
 try{
  const name=ending+(layout?'-'+layout:touch?'-touch':'-desktop'),context=await browser.newContext({viewport:layout==='compact'?{width:320,height:568}:layout==='landscape'?{width:844,height:390}:touch?{width:390,height:844}:{width:1280,height:800},hasTouch:touch,isMobile:touch,reducedMotion:touch?'reduce':'no-preference'}),page=await context.newPage(),errors=[];
  let startup;
  page.on('pageerror',e=>errors.push(e.message));
  try{
  await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.TechOpsProductionTitleExperience?.state().ready,null,{timeout:30000});
  await page.locator('#btn-start').click();await page.locator('#dlg-options button').filter({hasText:'Standard'}).click();await page.locator('#dlg-options button').filter({hasText:'Clock in'}).click();
  await page.waitForFunction(()=>window.TechOpsLateGameBootstrap?.ready()&&window.TechOpsLowQuarterPlay,null,{timeout:30000});
  await page.evaluate(ending=>{
    if(S.inDialog)closeDlg();
    const s=TechOpsCampaign.createInitialState();
    const writer=window.TechOpsLinkedSaveCore;
    if(!writer || !writer.selectedRun())throw Error('The native campaign writer must own the run before seeding the epilogue.');
    s.seeWorldLink={...writer.currentId()};
    s.story={ending,facts:{campaign_complete:true}};
    s.lateGame={chapters:{ending}};
    TechOpsCampaign.save(s,localStorage);
    TechOpsLowQuarterRuntime.install();
    TechOpsLowQuarterRuntime.open();
  },ending);
  await page.clock.install();
  await page.getByRole('button',{name:'Enter Hold the Way Home',exact:true}).click();
  const snapshot=()=>page.evaluate(()=>TechOpsLowQuarterPlay.snapshot());
  const objects=()=>page.evaluate(()=>TechOpsLowQuarterMission.objects({lowQuarterMission:TechOpsLowQuarterPlay.snapshot()}));
  async function run(ms){for(let left=ms;left>0;left-=250)await page.clock.fastForward(Math.min(250,left));const error=await page.evaluate(()=>TechOpsLowQuarterPlay.error());assert.equal(error,null);}
  async function held(key,ms){if(touch&&['ArrowLeft','ArrowRight','KeyE'].includes(key)){const b=await page.locator('[data-control="'+key+'"]').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await run(ms);await page.mouse.up();}else{await page.keyboard.down(key);await run(ms);await page.keyboard.up(key);}}
  async function walk(x){for(let n=0;n<8;n++){const s=await snapshot(),dx=x-s.player.x;if(Math.abs(dx)<12)return;await held(dx>0?'ArrowRight':'ArrowLeft',Math.max(100,Math.abs(dx)/110*1000));}throw Error('Walking did not reach '+x);}
  async function use(id){const o=(await objects()).find(v=>v.id===id);assert(o,'object exists '+id);await walk(o.x);
   const near=await page.evaluate(()=>TechOpsLowQuarterMission.nearest({lowQuarterMission:TechOpsLowQuarterPlay.snapshot()})?.id);assert.equal(near,id,'actual nearest interaction');
   let pointer=false;
   if(touch){const b=await page.locator('[data-control="KeyE"]').boundingBox();await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();pointer=true;}else await page.keyboard.down('KeyE');
   let completed=false;
   try{for(let n=0;n<200;n++){await run(250);if((await snapshot()).dialog||!(await objects()).some(v=>v.id===id)){completed=true;break;}}}finally{if(pointer)await page.mouse.up();else await page.keyboard.up('KeyE');}
   assert(completed,'World interaction completed under held input: '+id+' · '+(await snapshot()).message);
  }
  async function wait(predicate,limit=1500){for(let n=0;n<limit;n++){if(predicate(await snapshot()))return;await run(1000);}throw Error('World observation timed out: '+(await snapshot()).message);}
  async function go(to){if((await snapshot()).player.sector===to)return;if(!(await objects()).some(o=>o.id==='exit_'+to))await go('services');await use('exit_'+to);await wait(s=>!s.travel);}
  const expectedWidth = touch && layout !== 'landscape' ? 540 : 960;
  for (let waits = 0; ; waits++) {
   const sample = await page.evaluate(() => {
    const play = window.TechOpsLowQuarterPlay;
    return { active: play.active(), snapshot: play.snapshot(), presentation: play.presentation(), error: play.error() };
   });
   startup = { waits, ...sample };
   assert.deepEqual(errors, [], 'page error during mission startup');
   assert.equal(sample.error, null, 'mission error during startup');
   assert(sample.active && sample.snapshot, 'mission must be active before sampling motion');
   if (sample.presentation !== null) {
    assert(Number.isFinite(sample.presentation.x), 'first presented x must be finite');
    assert.equal(sample.presentation.width, expectedWidth, 'first presented width');
    break;
   }
   assert(waits < 10, 'renderer did not publish its first presentation within 160 ms');
   await page.clock.runFor(16);
  }
  // Observe the real renderer between fixed simulation ticks under actual input.
  await page.evaluate(()=>{window.__motionFrames=[];function observe(){const p=TechOpsLowQuarterPlay.presentation(),s=TechOpsLowQuarterPlay.snapshot();window.__motionFrames.push({x:p.x,elapsed:s.elapsed,sim:s.player.x,width:p.width});if(window.__motionFrames.length<32)requestAnimationFrame(observe);}requestAnimationFrame(observe);});
  await page.keyboard.down('ArrowRight');await page.clock.runFor(540);await page.keyboard.up('ArrowRight');
  const motion=await page.evaluate(()=>window.__motionFrames);
  assert(motion.some((v,i)=>i>0&&v.elapsed===motion[i-1].elapsed&&v.x!==motion[i-1].x),'renderer moves between unchanged fixed simulation ticks');
  assert(motion.every(v=>v.x<=v.sim+.01&&v.x>=v.sim-12),'rendered actor never extrapolates beyond gameplay position');
  assert.equal(motion[0].width,expectedWidth,'portrait recomposes without changing mission geography');
  fs.writeFileSync(output+'/'+name+'-motion.json',JSON.stringify(motion,null,2));
  for(let i=0;i<4;i++)await use('access_'+i);console.log(name+': access crossing complete');await use('threat');
  for(const sector of ['approaches','services','shelters','departure']){
   await go(sector);await walk(1100);await page.screenshot({path:output+'/'+name+'-'+sector+'-environment.png'});for(const prefix of ['survey','warn','repair','staff','route'])await use(prefix+'_'+sector);
   const residents=(await objects()).filter(o=>o.action==='resident');for(const r of residents){await use(r.id);await page.getByRole('button',{name:'Offer supported shelter',exact:true}).click();}console.log(name+': prepared '+sector);
  }
  await go('approaches');
  for(;;){const s=await snapshot(),o=(await objects()).find(o=>o.id.startsWith('command_'));if(!o)break;
   if(ending==='control'&&s.branch.step===4){await use('stop');await wait(s=>s.branch.crossing===1);}await use(o.id);
  }
  await use('deploy');await wait(s=>s.units.length>=9&&s.units.every(u=>u.ready));await use('launch');
  await page.keyboard.down('KeyJ');await page.keyboard.down('KeyK');await walk(350);await wait(s=>s.waves.arrival_1?.arrived!=null);await use('picket');
  await page.screenshot({path:output+'/'+name+'-first-assault.png'});
  // Real pause and reload before a fight is resolved. Save/return resumes the
  // same mission through its player-facing board entry, never a test fixture.
  await page.locator('#low-quarter-play').getByRole('button',{name:'Pause',exact:true}).click();const paused=await snapshot();await run(2000);assert.deepEqual(await snapshot(),paused);const frozen=await page.evaluate(()=>TechOpsLowQuarterPlay.presentation());await run(2000);assert.deepEqual(await page.evaluate(()=>TechOpsLowQuarterPlay.presentation()),frozen,'pause freezes render pose and position');await page.locator('#low-quarter-play').getByRole('button',{name:'Resume',exact:true}).click();
  await page.locator('#low-quarter-play').getByRole('button',{name:'Save & return',exact:true}).click();const before=await page.evaluate(()=>TechOpsCampaign.load(localStorage).lowQuarterMission);
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.TechOpsLateGameBootstrap?.ready()&&window.TechOpsProductionTitleExperience?.state().ready,null,{timeout:30000});
  if(await page.locator('#btn-continue').isVisible())await page.locator('#btn-continue').click();
  assert.deepEqual(await page.evaluate(()=>TechOpsCampaign.load(localStorage).lowQuarterMission),before);await page.evaluate(()=>TechOpsLowQuarterRuntime.open());await page.getByRole('button',{name:'Resume Hold the Way Home',exact:true}).click();await page.keyboard.down('KeyJ');await page.keyboard.down('KeyK');
  for(const [i,sector] of ['approaches','services','shelters','departure'].entries()){
   await go(sector);await wait(s=>s.waves['arrival_'+(i+1)]?.arrived!=null);await walk(100);await run(45000);
   for(let n=0;n<30&&!(await snapshot()).waves['arrival_'+(i+1)].sealed;n++){await use('ramp_'+sector);await run(1000);}
   await wait(s=>s.waves['arrival_'+(i+1)].resolved);if(!(await snapshot()).services[sector])await use('repair_'+sector);await walk(1100);await use('sweep_'+sector);console.log(name+': front resolved and swept '+sector);
  }
  await go('approaches');await wait(s=>s.clock>=1082);for(const sector of ['approaches','services','shelters','departure'])if(!(await snapshot()).services[sector]){await go(sector);await use('repair_'+sector);}await go('approaches');await use('account');await use('closeout');await page.getByRole('button',{name:'Confirm permanent closeout',exact:true}).click();
  await page.waitForURL('**/chorus-survival.html');
  await page.waitForFunction(()=>!!window.ChorusCampaignEntry && !!window.ChorusCampaignEntry.read());
  const result=await page.evaluate(()=>{const s=TechOpsCampaign.load(localStorage);return {outcome:s.lowQuarter.result.outcome,safe:s.lowQuarter.result.safe.length,ending:s.story.ending,phase:s.lowQuarter.phase,picket:s.lowQuarterMission.picket,arrivals:TechOpsChorusSiege.status(s).resolvedWaves.length};});
  assert.deepEqual(result,{outcome:'district_saved',safe:48,ending,phase:'closed',picket:'safe',arrivals:4});
  const readEnding = () => page.evaluate(() => ({
    entry: ChorusCampaignEntry.read(),
    rescue: TechOpsCampaign.load(localStorage).lowQuarter.result
  }));
  const closedSiege = await readEnding();
  async function checkSurvivalPhase(phase) {
    await page.locator('#hud').waitFor({state:'visible'});
    assert.equal(await page.locator('#mode').textContent(), 'Post-siege');
    await page.waitForFunction(expected => document.querySelector('#phase')?.textContent === expected, 'The Cylinder • ' + phase);
    assert.equal(await page.locator('#phase').isVisible(), true);
    assert.equal(await page.locator('#overlay').isHidden(), true);
  }
  await checkSurvivalPhase('Safehouse');
  await page.screenshot({path:output+'/'+name+'-aftermath.png'});
  if (touch) await page.getByRole('button',{name:'Use',exact:true}).tap();
  else await page.keyboard.press('KeyE');
  await page.clock.runFor(100);
  await checkSurvivalPhase('Round 1');
  const ammo = page.locator('#ammo');
  const startingAmmo = Number(await ammo.textContent());
  if (touch) await page.getByRole('button',{name:'Fire',exact:true}).tap();
  else await page.keyboard.press('KeyF');
  await page.clock.runFor(100);
  const remainingAmmo = Number(await ammo.textContent());
  assert(remainingAmmo > 0 && remainingAmmo < startingAmmo, 'the player spent ammo in round one');
  await page.reload({waitUntil:'domcontentloaded'});
  await checkSurvivalPhase('Round 1');
  assert.equal(Number(await ammo.textContent()), remainingAmmo, 'FPS reload restores the spent ammo');
  assert.deepEqual(await readEnding(), closedSiege, 'FPS reload preserves the campaign identity and rescue result');
  assert.deepEqual(errors,[]);
  await page.screenshot({path:output+'/'+name+'-round-one-reload.png'});
  reports.push({name,result,errors,survival:{mode:'Post-siege',enteredRound:1,resumedRound:1,startingAmmo,remainingAmmo},
    qualification:'Starts at a completed-epilogue fixture. Real siege and FPS controls with virtual time. Mobile profiles use emulation.'});
  fs.writeFileSync(output+'/playthroughs.json',JSON.stringify(reports,null,2)+'\n');console.log(name+': all 48 shelter handoffs, four arrivals, closeout and post-siege round-one reload PASS');
  }catch(error){let saved;try{saved=await page.evaluate(()=>window.TechOpsLowQuarterPlay?.snapshot());}catch{}fs.writeFileSync(output+'/'+name+'-failure.json',JSON.stringify({error:String(error),snapshot:saved,startup,errors},null,2)+'\n');await page.screenshot({path:output+'/'+name+'-failure.png'}).catch(()=>{});throw error;}finally{await context.close();}
 }finally{await browser.close();}
}));
const failures=outcomes.filter(v=>v.status==='rejected');
if(failures.length)throw new AggregateError(failures.map(v=>v.reason),'One or more independent siege profiles failed');
assert.equal(reports.length,6);
