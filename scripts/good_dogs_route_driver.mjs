/* Shared browser driver for the canonical Good Dogs M1 -> M2 route.
 *
 * This helper deliberately uses real keyboard/button input for the two playable
 * missions. It may observe runtime state to choose an input direction, but it
 * never mutates campaign, enemy, objective, save, or media state.
 */

export const GOOD_DOGS_CONTRACT_VERSION=16;
export const GOOD_DOGS_LAUNCH_RE=/(118\/1984|BREAKOUT|GOOD\s*(?:BOYS|DOGS))/i;

export async function clickGoodDogsLaunch(page){
  const buttons=page.locator('button'),count=await buttons.count();
  for(let i=0;i<count;i++){
    const button=buttons.nth(i),text=(await button.innerText().catch(()=>'' )).trim();
    if(GOOD_DOGS_LAUNCH_RE.test(text)){
      await button.click();
      return text;
    }
  }
  return null;
}

export async function domClick(page,selector){
  return page.evaluate(sel=>{const el=document.querySelector(sel);if(!el)return false;el.click();return true;},selector).catch(()=>false);
}

export async function routeState(page){
  return page.evaluate(()=>{
    const n=window.NM||null,c=n&&n._v736||null,s=window.S||null,m=s&&s.meta&&s.meta._v736||null;
    const alive=(n&&n.enemies||[]).filter(e=>e&&e.alive!==false&&Number(e.hp)>0);
    const target=alive.slice().sort((a,b)=>Math.abs(Number(a.x||0)-Number(n&&n.x||0))-Math.abs(Number(b.x||0)-Number(n&&n.x||0)))[0]||null;
    const overlay=document.querySelector('#good-dogs-cutscene-overlay.active'),video=overlay&&overlay.querySelector('video'),play=overlay&&overlay.querySelector('.gd-film-play');
    return{
      mission:Number(c&&c.m||0),metaMission:Number(m&&m.m||0),x:Number(n&&n.x||0),partnerX:Number(c&&c.partner&&c.partner.x||0),
      pair:!!(c&&c.chars&&c.chars.katrin&&c.chars.manchez&&c.partner),activeDog:c&&c.active||null,inDialog:!!(s&&s.inDialog),
      trailStep:Number(n&&n._gbWaldoTrailStep||0),trailComplete:!!(n&&n._gbWaldoTrailComplete),hiddenBayEntered:!!(n&&n._gbHiddenBayEntered),
      wave:Number(c&&c.wave||0),living:alive.length,pending:!!(c&&(c.pendingSpawn||c.wavePending||Number(c.spawnT)>0)),shipRevealed:!!(n&&n._gbShipRevealed),
      target:target?{kind:target.kind||null,x:Number(target.x||0),hp:Number(target.hp||0)}:null,
      hp:Number(n&&n.hp||0),partnerDown:!!(c&&c.chars&&Object.values(c.chars).some(ch=>ch&&ch.downed)),resolving:!!(c&&c.resolving),
      hard:window.__goodBoysHardButtonLaunch||null,openingPhase:window.__goodBoysOpeningPhase||null,openingError:window.__goodBoysOpeningErrorDetail||null,
      cutscene:{id:overlay&&overlay.dataset.activeCutscene||null,src:video&&(video.currentSrc||video.getAttribute('src'))||null,currentTime:Number(video&&video.currentTime||0),readyState:Number(video&&video.readyState||0),playButton:!!(play&&play.classList.contains('active')),exit:window.__goodDogsCutsceneExit||null},
      dependencies:window.TechOpsGoodBoysButtonHardFix?.dependencySnapshot()||null,boardAttempt:window.__goodBoysBoardShipAttempt||null,boardError:window.__goodBoysBoardShipError||window.__goodBoysM2BoardingError||null,
      boardVisible:!!document.getElementById('good-boys-board-ship'),deckVisible:!!document.getElementById('good-boys-deck-supplied')
    };
  });
}

async function tapDirection(page,direction,ms){
  const key=direction<0?'ArrowLeft':'ArrowRight';
  await page.keyboard.down(key);
  try{await page.waitForTimeout(ms);}finally{await page.keyboard.up(key).catch(()=>{});}
}

// A wall-clock key hold does not guarantee that gameplay frames ran. Observe
// actual movement, fail early on cross-player movement, and always release the
// one trusted key edge. This is an input contract, not a performance benchmark.
export async function assertIndependentCoopMove(page,player,before=null){
  if(player!==1&&player!==2)throw new RangeError('Expected co-op player 1 or 2');
  const key=player===2?'KeyD':'ArrowRight',otherLimit=player===2?5:10;
  if(!before)before=await page.evaluate(()=>({a:NM.x,b:NM._v736.partner.x}));
  const started=Date.now();let observed=null,cause=null;
  try{
    await page.keyboard.down(key);
    const handle=await page.waitForFunction(({before,player,otherLimit})=>{
      const n=window.NM,p=n?._v736?.partner;
      if(!n||!p||!Number.isFinite(n.x)||!Number.isFinite(p.x))return false;
      const movement=player===2?p.x-before.b:n.x-before.a;
      const otherMovement=Math.abs(player===2?n.x-before.a:p.x-before.b);
      return movement>=25||otherMovement>otherLimit?{a:n.x,b:p.x,movement,otherMovement}:false;
    },{before,player,otherLimit},{timeout:2000});
    observed=await handle.jsonValue();await handle.dispose();
  }catch(error){cause=error;}
  finally{await page.keyboard.up(key);}
  // Retain the existing post-release observation for P2 inertia during P1 input.
  if(player===1)await page.waitForTimeout(150);
  const after=await page.evaluate(()=>({a:NM.x,b:NM._v736.partner.x}));
  const movement=player===2?after.b-before.b:after.a-before.a;
  const otherMovement=Math.abs(player===2?after.a-before.a:after.b-before.b);
  const evidence={player,key,before,observed,after,movement,otherMovement,minMovement:25,otherLimit,timeoutMs:2000,elapsedMs:Date.now()-started};
  if(cause||![before.a,before.b,after.a,after.b,movement,otherMovement].every(Number.isFinite)||movement<25||otherMovement>otherLimit||observed?.otherMovement>otherLimit){
    const message=player===2?'P2 input moved P1 or failed to move P2':'P1 input moved P2 or failed to move P1';
    const error=new Error(message+': '+JSON.stringify(evidence),cause?{cause}:undefined);
    error.inputEvidence=evidence;throw error;
  }
  return evidence;
}

export async function mountFreshProperty(page,{onEvent=()=>{},onHomeShot=async()=>{}}={}){
  await page.locator('#gd-mode-solo').click();
  await page.locator('#gd-home-next').waitFor({state:'visible',timeout:12000});
  for(let shot=0;shot<3;shot++){
    await page.waitForFunction(i=>window.__goodDogsHomeScene?.shot===i,shot+1);
    onEvent('home-shot-'+(shot+1),await page.evaluate(()=>window.__goodDogsHomeScene));
    await onHomeShot(shot+1);
    await page.locator('#gd-home-next').click();
  }
  await page.waitForFunction(()=>window.NM&&window.NM._v736&&Number(window.NM._v736.m)===1,null,{timeout:9000});
  const state=await routeState(page);onEvent('m1-mounted',state);
  if(state.cutscene.id||state.cutscene.exit?.id==='GD_CUT_01')throw new Error('Ship movie played before the property investigation');
  if(state.metaMission!==1||!state.pair)throw new Error('Fresh Good Dogs launch did not mount the canonical M1 pair: '+JSON.stringify(state));
  if(state.openingError)throw new Error('Good Dogs opening error: '+JSON.stringify(state.openingError));
  if(state.hard?.openingAuthority!=='TechOpsGoodBoysButtonHardFix'||Number(state.hard?.version||0)<GOOD_DOGS_CONTRACT_VERSION)throw new Error('Good Dogs v16 title authority is not active: '+JSON.stringify(state.hard));
  return state;
}

export async function resolveOpeningSignal(page,{onEvent=()=>{},requireDecoded=true}={}){
  await page.waitForFunction(()=>{
    const c=window.NM&&window.NM._v736,o=document.querySelector('#good-dogs-cutscene-overlay.active'),e=window.__goodDogsCutsceneExit;
    return !!(o&&o.dataset.activeCutscene==='GD_CUT_01'||e&&e.id==='GD_CUT_01');
  },null,{timeout:12000});

  let state=await routeState(page);
  if(state.mission!==2||state.metaMission!==2||!state.shipRevealed)throw new Error('Ship movie preceded hangar clearance');
  onEvent('gd-cut-01-start',state);
  if(state.cutscene.id==='GD_CUT_01'){
    await page.waitForFunction(()=>{
      const o=document.querySelector('#good-dogs-cutscene-overlay.active'),v=o&&o.querySelector('video'),e=window.__goodDogsCutsceneExit;
      return !!(v&&Number(v.readyState)>=2&&Number(v.currentTime)>.08||e&&e.id==='GD_CUT_01'&&Number(e.currentTime)>.08);
    },null,{timeout:9000}).catch(()=>{});
    state=await routeState(page);onEvent('gd-cut-01-decoded',state);
    const exit=state.cutscene.exit,decoded=state.cutscene.readyState>=2&&state.cutscene.currentTime>.08||exit&&exit.id==='GD_CUT_01'&&Number(exit.currentTime)>.08;
    if(state.cutscene.playButton)throw new Error('GD_CUT_01 required a manual PLAY gesture');
    if(requireDecoded&&!decoded)throw new Error('GD_CUT_01 produced no decoded playback evidence: '+JSON.stringify(state.cutscene));
    if(state.cutscene.id==='GD_CUT_01'&&!await domClick(page,'#good-dogs-cutscene-overlay.active .gd-film-skip'))throw new Error('GD_CUT_01 SKIP control unavailable');
  }
  return state;
}

export async function moveDogTo(page,target,{player=1,tolerance=15,timeout=15000}={}){
  const left=player===2?'KeyA':'ArrowLeft',right=player===2?'KeyD':'ArrowRight';
  const end=Date.now()+timeout;
  while(Date.now()<end){
    const x=await page.evaluate(p=>p===2?window.NM._v736.partner.x:window.NM.x,player);
    if(Math.abs(x-target)<=tolerance)return;
    const key=x<target?right:left;await page.keyboard.down(key);
    try{await page.waitForTimeout(Math.min(100,Math.max(20,Math.abs(x-target)*3)) );}finally{await page.keyboard.up(key);}
  }
  throw Error('Dog '+player+' did not reach '+target);
}
export async function solvePairPuzzleSolo(page,mission,{onEvent=()=>{}}={}){
  const d=await page.evaluate(m=>window.TechOpsLevelRegistry.goodDogsMission(m).pairPuzzle,mission);
  await moveDogTo(page,d.a-11);
  await page.waitForFunction(()=>window.NM.onGround&&Math.abs(window.NM.y+window.NM.h-430)<20,null,{timeout:4000});
  if(!await page.evaluate(()=>window.TechOpsGoodDogsCoop.aiHolding()))await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.TechOpsGoodDogsCoop.aiHolding(),null,{timeout:2000});
  await moveDogTo(page,d.b-11);
  // The dual-pad latch releases the partner as soon as it records completion.
  await page.waitForFunction(({mission,firstPad})=>window.TechOpsGoodDogsCoop.complete(mission)||
    Math.abs(window.NM._v736.partner.x+11-firstPad)<40,{mission,firstPad:d.a},{timeout:6000});
  if(d.kind==='power-console'&&!await page.evaluate(m=>window.TechOpsGoodDogsCoop.complete(m),mission))await page.keyboard.press('KeyE');
  await page.waitForFunction(m=>window.TechOpsGoodDogsCoop.complete(m),mission,{timeout:5000});
  onEvent('pair-puzzle-complete',await page.evaluate(()=>({mission:window.NM._v736.m,mode:window.TechOpsGoodDogsCoop.mode(),puzzles:window.S.meta._v736.pairPuzzles})));
}

export async function driveMissionOne(page,{onEvent=()=>{}}={}){
  await solvePairPuzzleSolo(page,1,{onEvent});
  await page.keyboard.down('ArrowRight');
  try{
    await page.waitForFunction(()=>window.NM&&Number(window.NM.x)>=1430&&window.NM._gbWaldoTrailComplete===true,null,{timeout:14000});
  }finally{await page.keyboard.up('ArrowRight').catch(()=>{});}
  await page.waitForFunction(()=>{
    const n=window.NM,c=n&&n._v736;return !!(c&&c.partner&&Math.abs(Number(c.partner.x||0)-Number(n.x||0))<175);
  },null,{timeout:5000});
  let state=await routeState(page);onEvent('m1-hidden-bay-ready',state);
  if(state.trailStep<4||!state.trailComplete)throw new Error('M1 trail did not complete');
  await page.keyboard.press('KeyE');
  await page.waitForFunction(()=>window.S&&window.S.meta&&window.S.meta._v736&&Number(window.S.meta._v736.m)===2,null,{timeout:5000});
  await page.waitForFunction(()=>!!document.getElementById('good-boys-campaign-intro')||window.NM&&window.NM._v736&&!window.NM._v736.ending&&!window.NM._gbHiddenBayEntered&&Number(window.NM._v736.m)===2,null,{timeout:9000});
  const intro=page.locator('#good-boys-campaign-intro button').first();
  if(await intro.count()&&await intro.isVisible().catch(()=>false))await intro.evaluate(el=>el.click());
  await page.waitForFunction(()=>window.NM&&window.NM._v736&&Number(window.NM._v736.m)===2&&!window.NM._v736.ending&&!window.NM._gbHiddenBayEntered&&!(window.S&&window.S.inDialog),null,{timeout:9000});
  state=await routeState(page);onEvent('m2-mounted',state);
  if(state.metaMission!==2||state.hiddenBayEntered)throw new Error('M1 -> M2 handoff diverged: '+JSON.stringify(state));
  return state;
}

export async function clearMissionTwoWithInput(page,{onEvent=()=>{},timeoutMs=45000,requireDecoded=true,board=true}={}){
  await page.waitForFunction(()=>window.NM&&window.NM._v736&&Number(window.NM._v736.m)===2,null,{timeout:9000});
  await tapDirection(page,1,260);
  const deadline=Date.now()+timeoutMs;
  let lastWave=-1,lastLiving=-1;
  while(Date.now()<deadline){
    const state=await routeState(page);
    if(state.openingError)throw new Error('Good Dogs runtime error during M2: '+JSON.stringify(state.openingError));
    if(state.mission!==2||state.metaMission!==2)throw new Error('M2 lost campaign ownership: '+JSON.stringify(state));
    if(state.resolving)throw new Error('M2 entered mission failure resolution: '+JSON.stringify(state));
    if(state.wave!==lastWave||state.living!==lastLiving){onEvent('m2-combat',state);lastWave=state.wave;lastLiving=state.living;}
    if(state.shipRevealed&&state.living===0)break;
    if(state.inDialog){
      const keep=page.getByRole('button',{name:/Keep fighting/i});
      if(await keep.count()&&await keep.isVisible().catch(()=>false)){await keep.click();continue;}
      throw new Error('Unexpected blocking dialog during M2: '+JSON.stringify(state));
    }
    if(!state.target){await page.waitForTimeout(120);continue;}
    const dx=state.target.x-state.x;
    if(Math.abs(dx)>210)await tapDirection(page,Math.sign(dx)||1,90);
    else if(Math.abs(dx)<68)await tapDirection(page,-(Math.sign(dx)||1),105);
    await tapDirection(page,Math.sign(dx)||1,26);
    await page.keyboard.press('KeyE');
    await page.waitForTimeout(72);
  }
  let state=await routeState(page);
  if(!state.shipRevealed||state.living!==0)throw new Error('M2 hangar did not clear through real input: '+JSON.stringify(state));
  await solvePairPuzzleSolo(page,2,{onEvent});
  state=await routeState(page);
  if(state.x<1210){
    await page.keyboard.down('ArrowRight');
    try{await page.waitForFunction(()=>window.NM&&Number(window.NM.x)>=1210,null,{timeout:9000});}
    finally{await page.keyboard.up('ArrowRight').catch(()=>{});}
  }
  await page.waitForSelector('#good-boys-board-ship',{state:'visible',timeout:5000});
  state=await routeState(page);onEvent('m2-board-ready',state);
  if(!board)return state;
  if(!await domClick(page,'#good-boys-board-ship'))throw new Error('BOARD THE SHIP action unavailable');
  await resolveOpeningSignal(page,{onEvent,requireDecoded});
  await page.waitForSelector('#good-boys-deck-supplied',{state:'visible',timeout:12000});
  state=await routeState(page);onEvent('m2-cockpit-mounted',state);
  return state;
}

export async function driveFreshRouteToCockpit(page,options={}){
  await mountFreshProperty(page,options);
  await driveMissionOne(page,options);
  return clearMissionTwoWithInput(page,options);
}
