import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {combatTestServer} from './combat_test_server.mjs';

// Use the production title, menus, training target, input handlers and game loop.
// Pause only the browser clock during input chords. No actor or AI state is seeded.
async function practice(browser,base,viewport,touch){
  const context=await browser.newContext({viewport,hasTouch:touch,isMobile:touch});
  const page=await context.newPage(),errors=[];
  try{
    page.setDefaultTimeout(25000);
    page.on('pageerror',error=>errors.push(error.message));
    page.on('websocket',socket=>errors.push(socket.url()));
    page.on('response',response=>{
      if(response.status()>=400)errors.push(response.status()+' '+response.url());
    });
    page.on('request',request=>{
      if(/^\/(?:arena|api)(?:\/|$)/.test(new URL(request.url()).pathname))errors.push(request.url());
    });
    await context.route(url=>!url.href.startsWith(base),route=>route.abort());
    const press=locator=>touch?locator.tap():locator.click();
    const choose=text=>press(page.locator('#dlg-options button').filter({hasText:text}).first());
    await page.clock.install({time:new Date()});
    await page.goto(base);
    await page.waitForFunction(()=>window.__productionTitleReadiness?.ready&&!document.querySelector('#btn-start')?.disabled);
    await press(page.locator('#btn-nightcrawler'));
    await choose(/Standard/);
    await choose(/Take the Charger/);
    await page.locator('#v722-cine').waitFor({state:'visible'});
    if(touch)await page.locator('#v722-cine').tap();
    else await page.keyboard.press('Escape');
    await page.waitForFunction(()=>window.S?.nightMode&&!S.inDialog&&!window.__productionDesiredMode);
    await press(page.locator('#night-campaign'));
    await choose(/Combat Lab/);
    await choose(/Training —/);
    await choose(/^Mike$/);
    await page.waitForFunction(()=>NM._combatLab?.actor==='mike'&&NM._combatLab.mode==='training'&&
      TechOpsNightInput.ready()&&TechOpsNightMoves.warm());
    const pauseForInput=async()=>{
      const now=await page.evaluate(()=>Date.now());
      await page.clock.pauseAt(new Date(now+60000));
      await page.clock.runFor(64);
    };
    await pauseForInput();

    // A swallowed exception in the reference renderer otherwise leaves a fallback
    // player on screen even as damage and the practice counter look correct.
    await page.evaluate(()=>{
      const moves=TechOpsNightMoves,draw=moves.draw,atlas=moves.warm();
      const game=document.getElementById('game').getContext('2d'),blit=game.drawImage;
      window.framesSeen=[];
      game.drawImage=function(image,...args){
        const result=blit.call(this,image,...args);
        if(image===atlas&&framesSeen.length){
          const frame=framesSeen.at(-1);
          frame.sprites++;
          frame.cell=args[0]+','+args[1];
          frame.inverted=this.getTransform().d<0;
        }
        return result;
      };
      moves.draw=function(ctx,n,...rest){
        const frame={w:n.w,h:n.h,at:performance.now(),kind:n._nightCombat.attack?.kind,
          motion:TechOpsNightCombat.motion(n)?.kind,y:n.y,hit:n._nightCombat.attack?.connected,
          flipping:n.flip>0&&!n.onGround,sprites:0};
        framesSeen.push(frame);
        frame.drawn=draw.call(this,ctx,n,...rest);
        return frame.drawn;
      };
    });
    const cdp=touch?await context.newCDPSession(page):null;
    const point=async (selector,id)=>{
      const box=await page.locator(selector).boundingBox();
      assert.ok(box,'missing touch control '+selector);
      return {id,x:box.x+box.width/2,y:box.y+box.height/2};
    };
    const kick=async up=>{
      if(touch){
        const aim=await point(up?'#dpad .d-up':'#dpad .d-down',1);
        const button=await point('#night-input-kick',2);
        const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
        try{
          await send('touchStart',[aim]);
          await send('touchStart',[aim,button]);
        }finally{await send('touchEnd',[]);}
      }else{
        const key=up?'w':'s';
        await page.keyboard.down(key);
        await page.keyboard.press('j');
        await page.keyboard.up(key);
      }
    };
    const input=async (selector,key)=>{
      if(!touch)return page.keyboard.press(key);
      const {x,y}=await point(selector,1);
      await page.touchscreen.tap(x,y);
    };
    const divingCombo=async()=>{
      await kick(true);
      await page.clock.runFor(48);
      await input('#night-input-jump','Space');
      await page.clock.runFor(32);
      await input('#tb-interact','e');
      assert.equal(await page.evaluate(()=>NM.onGround&&NM._nightCombat.attack?.kind==='rising-kick'&&NM._combatLab.damage===0),true);
      // Wait for the two confirmed hits and the punch recovery, including hit stop.
      for(let step=0;step<18;step++){
        await page.clock.runFor(32);
        if(await page.evaluate(()=>!NM._nightCombat.attack&&NM._combatLab.hits===2))break;
      }
      assert.ok(await page.evaluate(()=>!NM.onGround&&NM._combatLab.hits===2&&!NM._combatLab.coach?.complete),
        'the airborne punch must connect before the diving finish');
      await kick(false);
      await page.clock.runFor(800);
      const combo=await page.evaluate(()=>({
        contacts:NM._nightCombat.events.filter(e=>e.damage>0).map(e=>e.type),
        hits:NM._combatLab.hits,damage:NM._combatLab.damage,
        grounded:NM.onGround&&!NM._nightCombat.attack&&!TechOpsNightCombat.motion(NM)
      }));
      assert.deepEqual(combo.contacts,['rising-kick','air','air-slam','slam']);
      assert.equal(combo.hits,4);
      assert.ok(combo.grounded,'complete the landing and recover before continuing');
      return combo;
    };

    const combo=await divingCombo();
    await input('#night-input-jump','Space');
    await page.clock.runFor(160);
    await input('#night-input-jump','Space');
    await page.clock.runFor(1120);
    const {frames,hitsAfterFlip,ground,total}=await page.evaluate(()=>({
      frames:framesSeen,hitsAfterFlip:NM._combatLab.hits,
      ground:NM.onGround&&!NM._nightCombat.attack&&!TechOpsNightCombat.motion(NM),
      total:NM._nightCombat.events.reduce((sum,e)=>sum+(e.damage||0),0)
    }));
    assert.ok(ground);
    assert.equal(hitsAfterFlip,combo.hits,'the separate flip must not attack');
    assert.equal(total,combo.damage);
    assert.ok(frames.every(f=>f.w===22&&f.h===34),'hidden pass must not draw a second fighter');
    assert.equal(new Set(frames.map(f=>f.at)).size,frames.length,'render the fighter once per frame');
    const visible=f=>f.drawn&&f.sprites===1;
    assert.ok(frames.filter(f=>f.kind).every(visible),'attack fallback or duplicate sprite');
    for(const kind of ['rising-kick','air','air-slam']){
      assert.ok(frames.some(f=>f.kind===kind&&f.hit&&visible(f)),'missing '+kind+' contact');
    }
    for(const kind of ['pursuit','dive','landing']){
      assert.ok(frames.some(f=>f.motion===kind&&visible(f)),'missing '+kind+' pose');
    }
    assert.ok(frames.some(f=>f.motion==='pursuit'&&f.y<frames[0].y),'pursuit must take off');
    assert.ok(frames.some(f=>f.motion==='landing'&&f.y===frames[0].y),'return to the practice floor');
    const flip=frames.filter(f=>f.flipping);
    assert.ok(flip.every(visible)&&flip.some(f=>f.inverted),'double jump turns through an inverted pose');
    assert.ok(new Set(flip.map(f=>f.cell)).size>=3,'double jump folds and opens with distinct poses');

    // Re-enter from the actual menu to prove earlier free-play hits cannot
    // complete the lesson. The same button sequence must earn a fresh result.
    await page.clock.resume();
    await press(page.locator('#night-campaign'));
    await choose(/^Guided combat drills$/);
    await choose(/^7\. Land a diving combo$/);
    assert.match(await page.locator('#dlg-name').innerText(),/DRILL 7 \/ 7/);
    await choose(/^Begin drill$/);
    await page.waitForFunction(()=>TechOpsNightInput.ready()&&NM._combatLab.coach?.index===6);
    await pauseForInput();
    assert.ok(await page.evaluate(()=>!NM._combatLab.coach.complete&&NM._combatLab.hits===0));
    assert.deepEqual(await divingCombo(),combo);
    assert.ok(await page.evaluate(()=>S.inDialog&&NM._combatLab.coach.complete));
    assert.match(await page.locator('#dlg-name').innerText(),/DRILL COMPLETE · Land a diving combo/);
    assert.equal(await page.locator('#dlg-options button').filter({hasText:/^Next drill$/}).count(),0);
    await page.clock.resume();
    await choose(/^Return to free practice$/);
    await page.waitForFunction(()=>TechOpsNightInput.ready()&&!NM._combatLab.coach);
    const runtimeErrors=await page.evaluate(()=>[window.__nightRuntimeRenderError,window.__nightRuntimeStepError,
      window.__nightRuntimeSafetyError,window.__lastUnhandledRejection].filter(Boolean));
    assert.deepEqual([...errors,...runtimeErrors],[]);
    console.log(viewport.width+'×'+viewport.height,(touch?'touch':'keyboard'),
      combo.hits+' contacts, '+combo.damage+' damage, dive, double jump, recovery and drill 7 passed');
  }finally{await context.close();}
}

const {server,base}=await combatTestServer({manifestOnly:true});
let browser;
try{
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE});
  await practice(browser,base,{width:1280,height:800},false);
  await practice(browser,base,{width:844,height:390},true);
  await practice(browser,base,{width:390,height:844},true);
}finally{
  server.kill();
  await browser?.close();
}
