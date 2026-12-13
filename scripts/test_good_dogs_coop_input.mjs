// Focused real-browser regression for the co-op input assertion. Faults affect
// browser scheduling or input delivery only; no positions, ticks, clocks, saves,
// mission flags or runtime functions are written or replaced.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {chromium,webkit} from 'playwright';
import {clickGoodDogsLaunch,assertIndependentCoopMove} from './good_dogs_route_driver.mjs';

const root=process.cwd(),port=4217;
const base=process.env.COOP_INPUT_BASE_URL||`http://127.0.0.1:${port}/`;
const out=process.env.COOP_INPUT_OUT_DIR||'runtime-bot-artifacts/coop-input';
const names=new Set((process.env.COOP_INPUT_BROWSERS||'chromium,webkit').split(','));
fs.mkdirSync(out,{recursive:true});
const source={head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),tree:execFileSync('git',['rev-parse','HEAD^{tree}'],{encoding:'utf8'}).trim(),files:Object.fromEntries(['scripts/good_dogs_route_driver.mjs','scripts/good_dogs_coop_bot.mjs','scripts/test_good_dogs_coop_input.mjs','.github/workflows/runtime-bot.yml','good_dogs_coop.js'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]))};
const results=[],report={source,requestedBrowsers:[...names],fixtures:{entry:'Real title, local selector and three home-scene buttons',stall:'One 500 ms busy browser task after trusted keydown',droppedInput:'Capture listener consumes only the selected keydown',crossPlayerInput:'A second real keyboard key is deliberately held',gameStateWrites:false},results};
let server=null;
async function ready(){
  for(let i=0;i<50;i++){
    if(await fetch(base).then(r=>r.ok).catch(()=>false))return;
    await new Promise(r=>setTimeout(r,100));
  }
  throw new Error('Co-op input test server did not start');
}
async function runCase(browser,browserName,kind){
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  const page=await context.newPage(),errors=[];
  page.setDefaultTimeout(15000);page.on('pageerror',e=>errors.push(String(e)));
  await page.addInitScript(()=>{
    const q=window.__coopInputRegression={events:[],stalls:[],dropKey:null,stallKey:null};
    for(const type of ['keydown','keyup'])window.addEventListener(type,e=>{
      q.events.push({type:e.type,key:e.code,trusted:e.isTrusted,time:performance.now(),steps:window.__productionStableStepCount||0});
      if(e.type==='keydown'&&q.dropKey===e.code){e.stopImmediatePropagation();return;}
      if(e.type==='keydown'&&q.stallKey===e.code){
        q.stallKey=null;
        setTimeout(()=>{const start=performance.now();while(performance.now()-start<500){}q.stalls.push({start,end:performance.now()});},0);
      }
    },true);
  });
  const result={browser:browserName,browserVersion:browser.version(),case:kind,status:'failed'};
  let heldOther=null;
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.TechOpsGoodBoysButtonHardFix?.depsReady());
    await clickGoodDogsLaunch(page);await page.locator('#gd-mode-local').click();
    for(let shot=1;shot<=3;shot++){
      await page.waitForFunction(i=>window.__goodDogsHomeScene?.shot===i,shot);
      await page.locator('#gd-home-next').click();
    }
    await page.waitForFunction(()=>window.NM?._v736?.m===1&&!window.S.inDialog);
    const movement=[];
    if(kind==='normal'||kind==='stall'){
      let before=null;
      for(const player of [2,1]){
        if(kind==='stall')await page.evaluate(key=>{window.__coopInputRegression.stallKey=key;},player===2?'KeyD':'ArrowRight');
        const evidence=await assertIndependentCoopMove(page,player,before);
        movement.push(evidence);before=evidence.after;
      }
      result.outcome='both independent moves accepted';result.movement=movement;
    }else{
      const player=kind.endsWith('p2')?2:1,key=player===2?'KeyD':'ArrowRight';
      const before=await page.evaluate(()=>({a:NM.x,b:NM._v736.partner.x}));
      if(kind.startsWith('drop'))await page.evaluate(k=>{window.__coopInputRegression.dropKey=k;},key);
      else{heldOther=player===2?'ArrowRight':'KeyD';await page.keyboard.down(heldOther);}
      let caught=null;
      try{await assertIndependentCoopMove(page,player,before);}catch(error){caught=error;}
      finally{if(heldOther){await page.keyboard.up(heldOther);heldOther=null;}}
      assert.ok(caught?.inputEvidence,'Fault must reject with actual input evidence');
      if(kind.startsWith('drop')){
        assert.equal(caught.cause?.name,'TimeoutError');
        assert.ok(caught.inputEvidence.movement<25);
        assert.equal(caught.inputEvidence.timeoutMs,2000);
      }else{
        assert.equal(caught.cause,undefined,'Isolation must fail before a timeout');
        assert.ok(caught.inputEvidence.observed.otherMovement>caught.inputEvidence.otherLimit);
      }
      result.outcome='expected rejection';result.rejection=caught.message;result.movement=[caught.inputEvidence];
    }
    const input=await page.evaluate(()=>window.__coopInputRegression);
    for(const evidence of result.movement){
      const events=input.events.filter(e=>e.key===evidence.key);
      assert.deepEqual(events.map(e=>e.type),['keydown','keyup'],'Every attempt must release its single key edge');
      assert.ok(events.every(e=>e.trusted),'Input must remain trusted browser input');
      assert.equal(evidence.minMovement,25);assert.equal(evidence.otherLimit,evidence.player===2?5:10);
    }
    if(kind==='stall')assert.equal(input.stalls.length,2);
    assert.deepEqual(errors,[]);
    result.input=input;
    await page.screenshot({path:path.join(out,`${browserName}-${kind}.png`)});
    result.status='passed';
  }catch(error){result.error=String(error.stack||error);result.errors=errors;}
  finally{
    if(heldOther)await page.keyboard.up(heldOther).catch(()=>{});
    result.input||=await page.evaluate(()=>window.__coopInputRegression).catch(()=>null);
    results.push(result);console.log(JSON.stringify({browser:browserName,case:kind,status:result.status,outcome:result.outcome,error:result.error}));
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    await context.close();
  }
}
try{
  if(!process.env.COOP_INPUT_BASE_URL)server=spawn('python3',['scripts/media_http_server.py','--port',String(port),'--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});
  await ready();
  for(const [name,type]of [['chromium',chromium],['webkit',webkit]]){
    if(!names.has(name))continue;
    const browser=await type.launch({headless:true});
    try{
      for(const kind of name==='chromium'?['normal','stall','drop-p2','drop-p1','isolation-p2','isolation-p1']:['normal','stall'])await runCase(browser,name,kind);
    }finally{await browser.close();}
  }
  if(!results.length||results.some(r=>r.status!=='passed'))process.exitCode=1;
}finally{if(server)server.kill();}
