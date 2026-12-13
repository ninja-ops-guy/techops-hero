import assert from 'node:assert/strict';
import {combatTestServer} from './combat_test_server.mjs';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright';
const out=process.env.COMBAT_LAB_OUTPUT||tmpdir();
const profiles=[['desktop',{width:1280,height:800},false],['portrait',{width:390,height:844},true],['landscape',{width:844,height:390},true]];
const requestedProfile=process.env.COMBAT_LAB_PROFILE;
assert(!requestedProfile||profiles.some(([name])=>name===requestedProfile),'COMBAT_LAB_PROFILE must name desktop, portrait or landscape');
mkdirSync(out,{recursive:true});
const {server,base}=await combatTestServer({manifestOnly:true});
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
 for(const [profile,viewport,touch] of profiles.filter(([name])=>!requestedProfile||name===requestedProfile)){
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch}),page=await context.newPage(),errors=[];
  const multiplayer=[];
  const watch=url=>{if(/^\/(?:arena|api)(?:\/|$)/.test(new URL(url).pathname)||/^wss?:/.test(url))multiplayer.push(url)};
  page.on('request',r=>watch(r.url()));
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(r.status()+' '+r.url())});
  page.on('websocket',socket=>watch(socket.url()));
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000);
  await context.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  const option=t=>page.locator('#dlg-options button').filter({hasText:t}).first(),press=async l=>{await l.scrollIntoViewIfNeeded();touch?await l.tap():await l.click();};
  const capture=actor=>page.screenshot({path:join(out,`combat-lab-${profile}-${actor}.png`)});
  const punch=()=>touch?press(page.locator('#tb-interact')):page.keyboard.press('e');
  const titleReady=()=>page.waitForFunction(()=>window.__productionTitleReadiness?.ready&&!document.querySelector('#btn-start')?.disabled);
  await page.goto(base);
  await titleReady();
  await press(page.locator('#btn-nightcrawler'));
  await press(option(/Standard/));
  await press(option(/Take the Charger/));
  await page.locator('#v722-cine').waitFor({state:'visible'});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>window.S?.nightMode&&!S.inDialog&&!window.__productionDesiredMode);
  // A declared safe-street fixture prevents real enemies from interrupting menu access.
  await page.evaluate(()=>{NM.enemies=[];NM.x=600;NM.hp=73;NM.cash=17;NM.kills=2;NM.vx=NM.vy=0;NM.onGround=true;TechOpsNightCombat.state(NM).focus=61;});
  const before=await page.evaluate(()=>({xp:TechOpsNightProgression.record().xp,clock:S.clock}));
  await press(page.locator('#night-campaign'));
  await press(option(/Combat Lab/));
  await press(option(/Training —/));
  await press(option(/^K$/));
  await page.waitForFunction(()=>document.body.classList.contains('combat-lab-active'));
  assert.equal(await page.locator('#see-world-linked-button').isVisible(),false);
  assert.equal(await page.evaluate(()=>TechOpsNightCombat.focus(NM)),0);
  await page.waitForTimeout(700);
  await capture('k');
  assert.equal(await page.locator('#night-chapter').isVisible(),false,'hide street banner during training');
  assert.equal(await page.evaluate(()=>TechOpsNightCombat.actor(NM)),'k');
  assert.equal(await page.evaluate(()=>typeof window.TechOpsKFighter),'function');
  await page.waitForFunction(()=>TechOpsKFighter.ready()&&TechOpsKFighter.status()==='ready');
  assert.equal(await page.evaluate(()=>TechOpsKFighter.ASSETS.action.src),'assets/v736/k_action_atlas.png');
  assert.equal(await page.evaluate(()=>TechOpsKFighter.ASSETS.studio.src),'assets/v736/k_studio_atlas.png');
  const alpha=await page.evaluate(()=>{
    const surface=document.createElement('canvas');surface.width=288;surface.height=184;
    const ctx=surface.getContext('2d');ctx.translate(144,183);ctx.scale(1.72,1.72);
    if(!TechOpsKFighter(ctx,'idle',0,1,0,{key:'ready'}))throw Error('K transparency probe did not render');
    return {gap:Array.from(ctx.getImageData(140,165,1,1).data),boot:Array.from(ctx.getImageData(100,176,1,1).data),sheets:TechOpsKFighter.alphaStatus()};
  });
  assert.deepEqual(alpha.gap,[0,0,0,0],'the original white pocket between K legs is fully transparent in the real browser renderer');
  assert.deepEqual(alpha.boot,[30,33,57,255],'original boot pixels remain intact beside the cleared background');
  for(const sheet of Object.values(alpha.sheets)){assert(sheet.prepared&&!sheet.failed);assert.equal(sheet.preparations,1);assert(sheet.removedPixels>0);}
  console.log(profile+' K transparency '+JSON.stringify(alpha));
  assert.equal(await page.evaluate(()=>NM._combatLab.mode),'training');
  if(!touch){
   await page.keyboard.down('s');
   await page.keyboard.down('Shift');
   await page.waitForFunction(()=>NM._nightCombat?.events.some(e=>e.type==='slide'));
   await page.keyboard.up('Shift');
   await page.keyboard.up('s');
   await page.waitForFunction(()=>NM._nightCombat?.slide&&NM._nightCombat.time-NM._nightCombat.slide.at>=110);
   await page.keyboard.press('Space');
   await page.waitForFunction(()=>NM._nightCombat?.events.some(e=>e.type==='slide-cancel'));
   await page.waitForTimeout(800);
   assert.equal(await page.evaluate(()=>NM.hp),100);
   // Declared airborne fixture tests real down + dash input and a ground jab in air.
   await page.evaluate(()=>{NM.y=240;NM.vy=0;NM.onGround=false;NM.dashCD=0;});
   await page.keyboard.down('s');
   await page.keyboard.down('Shift');
   await page.waitForFunction(()=>NM._nightCombat?.events.some(e=>e.type==='gravity-cancel'));
   await page.keyboard.up('Shift');
   await page.keyboard.up('s');
   await page.keyboard.press('e');
   await page.waitForFunction(()=>NM._nightCombat?.attack?.kind==='jab');
   await page.waitForTimeout(900);
   // Declared airborne fixture; the actual grab and directional finish use keyboard inputs.
   await page.evaluate(()=>{NM.x=650;NM.y=280;NM.vy=0;NM.onGround=false;NM.ifr=0;const e=NM.enemies[0];e.x=680;e.y=280;TechOpsNightCombat.target(NM,{},false,TechOpsNightCombat.MOVES.air);Object.assign(e._nightCombat,{air:true,airHits:1,locked:false,vy:0,vx:0});});
   await page.keyboard.press('g');
   await page.waitForFunction(()=>NM._nightCombat?.grab?.air===true);
   await page.waitForFunction(()=>NM._nightCombat.time-NM._nightCombat.grab.at>=130);
   await page.keyboard.down('s');
   await page.waitForFunction(()=>NM.enemies[0]._nightCombat?.locked===true);
   await page.keyboard.up('s');
  }else{
   await press(page.locator('#night-campaign'));
   await press(option(/Refill practice focus/));
   const more=page.locator('#night-input-assists');
   if(await more.getAttribute('aria-expanded')!=='true')await press(more);
   await press(page.locator('#night-input-special1'));
   await page.waitForFunction(()=>NM._combatLab.damage>0&&TechOpsNightCombat.focus(NM)<100);
   await press(more);
  }
  await press(page.locator('#night-campaign'));
  await press(option(/Reset target and health/));
  await punch();
  await page.waitForFunction(()=>NM._combatLab.damage>0);
  assert((await page.evaluate(()=>NM.enemies[0].hp))<100000,'real attack hits practice target');
  assert((await page.evaluate(()=>NM._combatLab.damage))>0);
  assert((await page.evaluate(()=>NM._combatLab.hits))>=1);
  // Approach with a held keyboard direction in every profile; attack input
  // remains the profile's real keyboard press or touch tap. No combat state,
  // positions, clocks or event dispatchers are injected for this chain.
  await press(page.locator('#night-campaign'));
  await press(option(/Reset target and health/));
  await page.keyboard.down('d');
  try{await page.waitForFunction(()=>NM.x>=675);}finally{await page.keyboard.up('d');}
  await page.waitForFunction(()=>NM.onGround&&Math.abs(NM.vx)<.15);
  assert(await page.evaluate(()=>{const dx=NM.enemies[0].x+NM.enemies[0].w/2-NM.x-NM.w/2;return dx>0&&dx<50;}),'approach leaves room for genuine hit knockback');
  await punch();
  for(const [previous,next] of [['jab','cross'],['cross','launcher']]){
   const ready=await page.waitForFunction(kind=>{const c=NM._nightCombat,a=c?.attack,age=a&&c.time-a.at,buffer=TechOpsNightCombat.RULES.linkBuffer;return a?.kind===kind&&a.connected&&age>=a.duration-buffer&&age<a.duration?{kind,age,time:c.time,duration:a.duration,buffer}:false;},previous);
   await punch();
   try{await page.waitForFunction(kind=>NM._nightCombat?.attack?.kind===kind&&NM._nightCombat.attack.linked===true,next);}
   catch(error){throw new Error(profile+' '+previous+' → '+next+' failed after trusted '+(touch?'touch':'keyboard')+' input: '+JSON.stringify({ready:await ready.jsonValue(),observed:await page.evaluate(()=>{const c=NM._nightCombat,a=c?.attack;return {time:c?.time,kind:a?.kind,linked:a?.linked,events:c?.events};})}),{cause:error});}
   finally{await ready.dispose();}
  }
  const settledAt=await page.evaluate(()=>NM._nightCombat.attack.at+NM._nightCombat.attack.duration+300);
  try{await page.waitForFunction(at=>NM._nightCombat.time>=at&&!NM._nightCombat.attack,settledAt);}
  catch(error){throw new Error(profile+' linked combo did not settle: '+JSON.stringify({settledAt,errors,observed:await page.evaluate(()=>{const c=NM._nightCombat,a=c?.attack;return {time:c?.time,attack:a&&{kind:a.kind,at:a.at,duration:a.duration},hp:NM.hp,hitStop:NM.hitStop,hidden:document.hidden,paused:S.paused,inDialog:S.inDialog,inBattle:S.inBattle,gameOver:S.gameOver,dialog:document.querySelector('#dlg-name')?.textContent};})}),{cause:error});}
  const combo=await page.evaluate(()=>({hits:NM._nightCombat.events.filter(e=>e.damage>0).map(e=>({kind:e.type,damage:e.damage,time:e.time})),starts:NM._nightCombat.events.filter(e=>e.type==='windup').map(e=>e.kind),contacts:NM._combatLab.hits}));
  assert.deepEqual(combo.hits.map(e=>e.kind),['jab','cross','launcher'],'three requested moves make three actual contacts');
  assert.deepEqual(combo.starts,['jab','cross','launcher'],'one queued action never starts an automatic fourth attack');
  assert.equal(combo.contacts,3);
  console.log(profile+' trusted linked combo '+JSON.stringify(combo.hits));
  assert.equal(await page.evaluate(()=>TechOpsNightProgression.record().xp),before.xp);
  assert.equal(await page.evaluate(()=>S.clock),before.clock);
  assert(await page.evaluate(()=>TechOpsNightRuntime.saveCheckpoint()));
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(TechOpsNightRuntime.CHECKPOINT_KEY)).state.nightMode);
  assert.equal(saved.hp,73);
  assert.equal(saved.cash,17);
  assert.equal(saved._combatLab,undefined);
  assert.equal(saved._nightCombat.focus,61);
  assert.equal(saved.x,600);
  await press(page.locator('#night-campaign'));
  await press(option(/Reset target and health/));
  assert.equal(await page.evaluate(()=>NM._combatLab.damage),0);
  assert.equal(await page.evaluate(()=>NM.enemies[0].hp),100000);
  await press(page.locator('#night-campaign'));
  await press(option(/Return to the street/));
  assert.equal(await page.evaluate(()=>NM.hp),73);
  assert.equal(await page.evaluate(()=>NM.cash),17);
  assert.equal(await page.evaluate(()=>NM.kills),2);
  await press(page.locator('#night-campaign'));
  await press(option(/Combat Lab/));
  await press(option(/Arena —/));
  await press(option(/^Iona$/));
  await press(option(/^Skimmer$/));
  assert.equal(await page.evaluate(()=>TechOpsNightCombat.actor(NM)),'iona');
  await page.waitForTimeout(400);
  await capture('iona');
  assert.equal(await page.locator('#night-chapter').isVisible(),false,'hide street banner in Arena');
  // A close, low-health target shortens the win fixture. Attack still uses real input.
  await page.evaluate(()=>{NM.x=650;NM.enemies[0].x=700;NM.enemies[0].hp=1;NM.face=1;});
  await punch();
  await option(/Return to the street/).waitFor();
  assert.match(await page.locator('#dlg-name').innerText(),/VICTORY/);
  await press(option(/Fight again/));
  assert.equal(await page.evaluate(()=>NM._combatLab.mode),'arena');
  assert.equal(await page.evaluate(()=>NM._combatLab.actor),'iona');
  assert.equal(await page.evaluate(()=>NM._combatLab.opponent),'skimmer');
  await page.evaluate(()=>{NM.x=690;NM.hp=1;NM.ifr=0;NM.enemies[0].x=700;NM.enemies[0].windup=26;});
  await page.waitForFunction(()=>document.querySelector('#dlg-name')?.textContent.includes('DEFEAT'));
  await press(option(/Return to the street/));
  assert.equal(await page.evaluate(()=>NM.hp),73);
  assert.equal(await page.evaluate(()=>NM.cash),17);
  assert.equal(await page.evaluate(()=>NM.kills),2);
  assert.equal(await page.evaluate(()=>TechOpsNightProgression.record().xp),before.xp);
  await press(page.locator('#night-campaign'));
  await press(option(/Combat Lab/));
  await press(option(/Training —/));
  await press(option(/^Felicia$/));
  assert.equal(await page.evaluate(()=>TechOpsNightCombat.actor(NM)),'felicia');
  assert.equal(await page.evaluate(()=>TechOpsNightProgression.modifiers(NM).speed),1.12);
  await page.waitForTimeout(400);
  await capture('felicia');
  // Reload from an active lab. The title must resume the street, never
  // reconstruct the practice fighter, target or practice Focus.
  assert(await page.evaluate(()=>TechOpsNightRuntime.saveCheckpoint()));
  await page.reload();
  await titleReady();
  await press(page.locator('#btn-nightcrawler'));
  await page.waitForFunction(()=>window.__nightCheckpointResumed&&S.nightMode&&!S.inDialog);
  assert.deepEqual(await page.evaluate(()=>[
   !!NM._combatLab, NM.hp, NM.x, NM.cash, NM.kills, TechOpsNightCombat.focus(NM),
   document.body.classList.contains('combat-lab-active')
  ]),[false,73,600,17,2,61,false]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(multiplayer,[],'Offline play must not contact Arena services');
  console.log(profile+' roster, training, '+(touch?'touch':'keyboard')+' combat, checkpoint, victory, retry, defeat, restoration and reload passed');
  await context.close();
 }
}finally{
 server.kill();
 await browser?.close();
}
