/* Real production controls; declared target/airborne fixtures isolate each move. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {combatTestServer} from './combat_test_server.mjs';
import {chromium} from 'playwright';
const out='/tmp/night-character-skills';
fs.mkdirSync(out,{recursive:true});
const {server,base}=await combatTestServer();
const reports=[];
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const [profile,viewport,touch] of [['desktop',{width:1280,height:800},false],['portrait',{width:390,height:844},true],['landscape',{width:844,height:390},true]]){
 const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch}),page=await context.newPage(),report={profile,checks:[],errors:[],pass:false};reports.push(report);page.on('pageerror',e=>report.errors.push(e.message));page.setDefaultTimeout(20000);await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());const option=t=>page.locator('#dlg-options button').filter({hasText:t}).first(),press=async l=>{await l.scrollIntoViewIfNeeded();touch?await l.tap():await l.click();},check=s=>{report.checks.push(s);console.log(profile,s);};
 try{
 await page.goto(base);await page.waitForFunction(()=>window.__productionTitleReadiness?.ready&&!document.querySelector('#btn-start')?.disabled);await press(page.locator('#btn-nightcrawler'));await press(option(/Standard/));await press(option(/Take the Charger/));await page.locator('#v722-cine').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.waitForFunction(()=>window.S?.nightMode&&!S.inDialog&&!window.__productionDesiredMode);
 await page.evaluate(()=>{NM.enemies=[];NM.x=600;NM.hp=73;NM.cash=17;});const saved=await page.evaluate(()=>JSON.stringify(TechOpsNightProgression.record()));
 for(const actor of ['Mike','K','Iona','Felicia']){
 await press(page.locator('#night-campaign'));await press(option(/Combat Lab/));await press(option(/Training —/));await press(option(new RegExp('^'+actor+'$')));
 await press(page.locator('#night-campaign'));await press(option(/^Character skills and moves$/));assert.match(await page.locator('#dlg-text').innerText(),/complete preset/);assert.equal(await page.locator('#dlg-options button').count(),actor==='Felicia'?6:4);await press(option(/^Back$/));await press(option(/^Resume practice$/));
 for(const slot of [1,2]){
 await press(page.locator('#night-campaign'));await press(option(/^Refill practice focus$/));
 // Open and measure the real touch control before placing the airborne
 // fixture. K can otherwise land while Playwright waits for the menu.
 let button;
 if(touch){
  const more=page.locator('#night-input-assists');
  await more.waitFor({state:'visible'});
  if(await more.getAttribute('aria-expanded')!=='true')await press(more);
  const control=page.locator('#night-input-special'+slot);
  await control.waitFor({state:'visible'});
  await control.scrollIntoViewIfNeeded();
  button=await control.boundingBox();
  assert(button&&button.width>=44&&button.height>=44&&button.x>=0&&button.y>=0&&
    button.x+button.width<=viewport.width&&button.y+button.height<=viewport.height,
    'special control on-screen and touch-sized');
 }
 const before=await page.evaluate(({actor,slot})=>{TechOpsNightCombat.cancel(NM);NM.x=650;NM.y=actor==='K'&&slot===2?330:396;NM.onGround=!(actor==='K'&&slot===2);NM.vx=NM.vy=0;NM.dashT=0;NM.face=1;NM.enemies[0].x=700;NM.enemies[0].y=396;NM.enemies[0].hp=100000;NM.enemies[0].alive=true;delete NM.enemies[0]._nightCombat;const entry=TechOpsNightProgression.selected(NM,slot)[1];return {hp:NM.enemies[0].hp,move:entry.move,cost:TechOpsNightCombat.MOVES[entry.move].focus};},{actor,slot});
 if(touch)await page.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
 else await page.keyboard.press(slot===1?'h':'y');
 await page.waitForFunction(move=>NM._nightCombat?.events.some(e=>e.type===move),before.move);assert((await page.evaluate(()=>NM.enemies[0].hp))<before.hp);assert.equal(await page.evaluate(()=>TechOpsNightCombat.focus(NM)),100-before.cost);await page.waitForTimeout(650);check(actor+' special '+slot+' uses real '+(touch?'touch':'keyboard')+' input, hits and spends focus');
 }
 if(actor==='Iona'){await press(page.locator('#night-campaign'));await press(option(/^Character skills and moves$/));await page.waitForTimeout(700);await page.screenshot({path:`${out}/${profile}-iona-moves.png`});await press(option(/^Back$/));await press(option(/^Resume practice$/));}
 await press(page.locator('#night-campaign'));await press(option(/^Return to the street$/));assert.equal(await page.evaluate(()=>NM.hp),73);assert.equal(await page.evaluate(()=>NM.cash),17);
 }
 assert.equal(await page.evaluate(()=>JSON.stringify(TechOpsNightProgression.record())),saved);check('all character practice presets restore the street and leave XP and skills unchanged');
 // Declared earned-XP fixture; learning and reload use the actual menu/save path.
 await page.evaluate(()=>{const p=TechOpsNightProgression.record();for(let i=0;i<8;i++)TechOpsNightProgression.award(p,'fixture:'+i,200);TechOpsNightProgression.upgrade(p,'intelligence');TechOpsNightProgression.upgrade(p,'intelligence');save();});
 await press(page.locator('#night-campaign'));await press(option(/^Stats & skills$/));await press(option(/^Learn skills$/));await press(option(/^IONA —/));await press(option(/^Iona · Uzi burst/));await press(option(/^Learn —/));assert(await page.evaluate(()=>TechOpsNightProgression.record().skills.includes('ionaBurst')));await page.reload();await page.waitForFunction(()=>window.__productionTitleReadiness?.ready);await press(page.locator('#btn-nightcrawler'));await page.waitForFunction(()=>!!window.__nightCheckpointResumed&&!!S.nightMode&&!S.inDialog);assert(await page.evaluate(()=>TechOpsNightProgression.record().skills.includes('ionaBurst')));assert.equal(await page.evaluate(()=>TechOpsNightProgression.has(NM,'ionaBurst')),false);check('character unlock survives reload without giving Mike Iona’s move');
 assert.deepEqual(report.errors,[]);report.pass=true;
 }catch(e){report.failure=e.stack;throw e;}finally{fs.writeFileSync(`${out}/${profile}.json`,JSON.stringify(report,null,2));await context.close();}
 }
}finally{fs.writeFileSync(`${out}/summary.json`,JSON.stringify(reports,null,2));server.kill();await browser?.close();}
