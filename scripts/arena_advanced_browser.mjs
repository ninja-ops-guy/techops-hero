// Local qualification for the private signature combat ruleset.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const require=createRequire(import.meta.url),pw=require('playwright');
const core=require('../arena/advanced-simulation.js'),{cases,replay}=require('../arena/advanced-replay.cjs');
const out=path.resolve(process.env.ARENA_ADVANCED_EVIDENCE||'/tmp/arena-advanced-evidence');fs.mkdirSync(out,{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const sourceNames=['arena/advanced-input.js','arena/advanced-moves.js','arena/advanced-simulation.js','arena/advanced-transport.cjs','arena/server.cjs','arena/private-transport.cjs','arena/advanced-client.js','arena/advanced.html','arena/arena-view.js','arena/k-fighter.js','assets/visual-combat/mike-moves.png','assets/visual-combat/longwharf.webp','assets/iona-nightwalker/iona-band-v1.webp',...Array.from({length:12},(_,i)=>'felicia_p'+(i+1)+'.js'),'arena/advanced-replay.cjs','scripts/arena_advanced_browser.mjs'];
const hashes=Object.fromEntries(sourceNames.map(n=>[n,hash(fs.readFileSync(path.join(root,n)))]));
const scenarios=cases(),nodeRuns=scenarios.map(scenario=>({scenario,trace:replay({scenario,simulation:core})}));
const summary={sourceHashes:hashes,node:process.version,playwright:require('playwright/package.json').version,nodeReplay:{cases:nodeRuns.length,steps:nodeRuns.reduce((n,r)=>n+r.trace.length,0),hashes:nodeRuns.map(r=>({name:r.scenario.name,sha256:hash(JSON.stringify(r.trace))}))},browsers:{},environment:{webkitExecutableOverride:!!process.env.ARENA_WEBKIT_EXECUTABLE},limits:['Local HTTP only; no internet impairment, physical-device or balance qualification.','Declared initial combat positions/postures are used only for replay fixtures. Browser matches use normal lobby and controls.','Portrait taps are browser automation, not physical iPhone acceptance.']};
const {start}=require('../arena/server.cjs');const server=start({port:0,advancedCombat:true});await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});
const origin=`http://127.0.0.1:${server.address().port}`;
try{
 for(const name of ['chromium','webkit']){
  let browser;const result=summary.browsers[name]={status:'running',flows:[]};
  try{
   browser=await pw[name].launch({headless:true,...(name==='webkit'&&process.env.ARENA_WEBKIT_EXECUTABLE?{executablePath:process.env.ARENA_WEBKIT_EXECUTABLE}:{})});result.version=browser.version();const page=await browser.newPage();await page.goto(origin);await page.addScriptTag({url:origin+'/advanced-simulation.js'});
   for(const n of ['advanced-input.js','advanced-moves.js','advanced-simulation.js']){const response=await page.request.get(origin+'/'+n);assert.equal(hash(await response.body()),hashes['arena/'+n]);}
   for(const r of nodeRuns){const trace=await page.evaluate(replay,{scenario:r.scenario});assert.equal(hash(JSON.stringify(trace)),hash(JSON.stringify(r.trace)),`${name}/${r.scenario.name} diverged`);}
   result.replay={cases:nodeRuns.length,steps:summary.nodeReplay.steps,status:'passed'};await page.close();
   for(const portrait of [false,true]){
    const flow={profile:portrait?'portrait':'desktop'};result.flows.push(flow);
    const options=portrait?{viewport:{width:390,height:844},hasTouch:true,isMobile:true}:{viewport:{width:1280,height:900}};
    const contexts=await Promise.all([browser.newContext(options),browser.newContext(options)]),pages=await Promise.all(contexts.map(c=>c.newPage()));
    const errors=[],states=[null,null],seenMoves=new Set();
    for(let i=0;i<2;i++){
     pages[i].on('pageerror',e=>errors.push(String(e)));
     pages[i].on('response',async r=>{if(r.url()===origin+'/api'){try{const b=await r.json();if(b.state){states[i]=b.state;for(const p of b.state.players)if(p.attack)seenMoves.add(p.attack.moveId);}}catch{}}});
     await pages[i].goto(origin);await pages[i].evaluate(()=>{localStorage.setItem('techops_hero_campaign_v1_2','{"sentinel":"unchanged","level":999}');sessionStorage.setItem('arena-sentinel','unchanged');});
    }
    if(portrait)await pages[1].setViewportSize({width:568,height:320});
    await pages[1].locator('#character').selectOption('k');
    await pages[0].locator('#create').click();await pages[0].waitForFunction(()=>/Room [A-F0-9]{8}/.test(document.querySelector('#status').textContent));
    const code=(await pages[0].locator('#status').textContent()).match(/Room ([A-F0-9]{8})/)[1];await pages[1].locator('#code').fill(code);await pages[1].locator('#join').click();
    const until=async(check,ms=12000)=>{const end=Date.now()+ms;while(!check()){if(Date.now()>end)throw Error('Browser condition timeout '+check+' '+JSON.stringify(states.map(s=>s?.players.map(p=>[p.x,p.y,p.hp,p.face,p.attack?.moveId]))));await new Promise(r=>setTimeout(r,15));}};
    await until(()=>states.every(s=>s?.phase==='fight'));
    if(portrait){
      // A scrolled lobby used to leave the top pad row clipped on direct landscape join.
      const entry=await pages[1].evaluate(()=>({top:scrollY,reachable:[...document.querySelectorAll('[data-key]')].filter(el=>{
        const r=el.getBoundingClientRect();
        return r.top>=0&&r.bottom<=innerHeight&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }).length}));
      assert.deepEqual(entry,{top:0,reachable:12});
      flow.landscapeJoin=entry;
      await pages[1].setViewportSize(options.viewport);
    }
    // Walk in guard for the approach. At full sprint the total travel during
    // one browser/snapshot cycle can exceed the entire jab reach on slow WebKit.
    await Promise.all(pages.map(page=>page.keyboard.down('q')));
    await Promise.all([pages[0].keyboard.down('d'),pages[1].keyboard.down('a')]);// Release P2 early so two pending keyups cannot carry the fighters past each other.
    const gap=()=>states[0].players[1].x-states[0].players[0].x;
    await until(()=>gap()<205);await pages[1].keyboard.up('a');
    await until(()=>gap()<72);await pages[0].keyboard.up('d');
    await until(()=>states[0].players.every(p=>!p.vx));
    await Promise.all(pages.map(page=>page.keyboard.up('q')));
    await until(()=>states[0].players.every(p=>!p.blocking&&!p.vx));
    assert.ok(gap()>=0&&gap()<=76,'approach ended outside contact range: '+gap());
    if(portrait){await pages[0].locator('[data-key="light"]').tap();await until(()=>states[0].players[1].hp===86);assert.ok(seenMoves.has('jab'));}
    else{await pages[0].keyboard.down('w');await pages[0].keyboard.press('e');await pages[0].keyboard.up('w');await until(()=>states[0].players[1].hp===80);assert.ok(seenMoves.has('uppercut'));}
    flow.confirmedHp=states[0].players[1].hp;flow.sameHpOnBothClients=false;
    await until(()=>states[1].players[1].hp===flow.confirmedHp);flow.sameHpOnBothClients=true;
    // Clear recovery, then a genuine UI jump followed by an aerial light.
    await new Promise(r=>setTimeout(r,450));
    // Queue both real taps without waiting on an HTTP reply and another
    // actionability check between them. The airborne window is under 800 ms.
    if(portrait){
      const points=await pages[0].evaluate(()=>['jump','light'].map(key=>{
        const button=document.querySelector('[data-key="'+key+'"]'),r=button.getBoundingClientRect();
        const x=r.x+r.width/2,y=r.y+r.height/2;
        if(!button.contains(document.elementFromPoint(x,y)))throw Error('Unreachable '+key);
        return {x,y};
      }));
      for(const {x,y} of points)await pages[0].touchscreen.tap(x,y);
    }else{
      await pages[0].keyboard.press('Space');
      await pages[0].keyboard.press('e');
    }
    await until(()=>states[0].players[0].y<350);
    await until(()=>seenMoves.has('air'));flow.aerialMove=true;
    for(const p of pages){assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('techops_hero_campaign_v1_2'),sessionStorage.getItem('arena-sentinel')]),['{"sentinel":"unchanged","level":999}','unchanged']);}
    flow.storageUnchanged=true;assert.deepEqual(errors,[]);flow.pageErrors=0;
    assert.ok(await pages[0].evaluate(()=>window.ArenaView&&document.documentElement.scrollWidth<=innerWidth));
    // Rejoin through the real UI. Round state, HP and identity must survive.
    // Contact happens after startup. Capture a settled checkpoint on both peers.
    await until(()=>states.every(s=>!s.players[0].attack&&s.players[0].y===360)&&
      states[0].players[1].hp===states[1].players[1].hp);
    const before=states[0].players.map(p=>p.hp);
    await pages[0].reload();
    await pages[0].locator('#resume').click({timeout:5000});
    await pages[0].waitForFunction(code=>document.querySelector('#status').textContent.includes('Room '+code+' · You are player 1 · Fight!'),code,{timeout:5000});
    assert.deepEqual(states[0].players.map(p=>p.hp),before);
    assert.equal(states[0].round,1);assert.deepEqual(errors,[]);flow.reloadResume=true;
    assert.equal(await pages[0].evaluate(()=>localStorage.getItem('techops_hero_campaign_v1_2')),'{"sentinel":"unchanged","level":999}');
    if(portrait){
      // Measure before tapping. Locator.tap() alone can hide off-screen controls by scrolling.
      flow.rotation=[];
      for(const [width,height] of [[568,320],[480,320],[844,390],[320,568],[390,844]]){
        await pages[0].setViewportSize({width,height});
        await pages[0].waitForFunction(([w,h])=>innerWidth===w&&innerHeight===h,[width,height],{timeout:4000});
        const layout=await pages[0].evaluate(async()=>{
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const visible=el=>{
            const r=el.getBoundingClientRect();
            return r.left>=0&&r.top>=0&&r.right<=innerWidth+0.5&&r.bottom<=innerHeight+0.5&&
              r.width>=44&&r.height>=44&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
          };
          const controls=[...document.querySelectorAll('#controls button[data-key]')];
          return {width:innerWidth,height:innerHeight,reachable:controls.filter(visible).length,
            hidden:controls.filter(el=>!visible(el)).map(el=>el.dataset.key),
            field:visible(document.querySelector('#arena')),board:visible(document.querySelector('#board'))};
        });
        flow.rotation.push(layout);
        assert.ok(layout.field&&layout.board&&layout.reachable===12&&!layout.hidden.length,JSON.stringify(layout));
        if(width===568){
          await pages[0].screenshot({path:path.join(out,`${name}-landscape-568.png`)});
          await pages[0].locator('[data-key="jump"]').tap();
          await until(()=>states[0].players[0].y<350);
          await until(()=>states[0].players[0].y===360);
        }
      }
      assert.deepEqual(errors,[]);
      assert.ok(states.every(s=>s.phase==='fight'&&s.round===1));
    }
    await pages[0].screenshot({path:path.join(out,`${name}-${flow.profile}.png`)});
    await pages[0].locator('#leave').click();await until(()=>states[1]?.phase==='disconnected');flow.leave=true;flow.status='passed';
    await Promise.all(contexts.map(c=>c.close()));
   }
   result.status='passed';
  }catch(e){result.status='failed';result.error=String(e.stack||e);}
  finally{if(browser)await browser.close();}
 }
 for(const n of sourceNames)assert.equal(hash(fs.readFileSync(path.join(root,n))),hashes[n]);
 summary.status=Object.values(summary.browsers).every(r=>r.status==='passed')?'passed':'failed';
}finally{server.closeAllConnections();await new Promise(r=>server.close(r));fs.writeFileSync(path.join(out,'browser-summary.json'),JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary,null,2));}
if(summary.status!=='passed')process.exitCode=1;
