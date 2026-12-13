#!/usr/bin/env node
// Focused reconciliation acceptance: actual Chromium rendering and native
// click/tap/keyboard delivery. Only morning, budget and proximity are fixtures;
// observations, hypotheses, repairs and outcomes use the rendered game controls.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,existsSync} from 'node:fs';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,relative} from 'node:path';
import {chromium} from 'playwright';

const root=process.cwd(),port=Number(process.env.DAY_INTEGRATION_PORT||4207);
const base=process.env.DAY_INTEGRATION_BASE_URL||`http://127.0.0.1:${port}/`,origin=new URL(base).origin;
const out=resolve(process.env.DAY_INTEGRATION_OUT_DIR||'/tmp/techops-day-integration');
const FINANCE='printer_queue_blocked',SHIPPING='shipping_cannot_print';
const WORKPLACE_SECTIONS=['overview','impact','west','release','field','rooms','inventory','remote','report'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
function sourceIdentity(){
  // There is deliberately no Git requirement: a proposal snapshot is not a
  // commit. Hash the served runtime and assets, plus this exact test harness.
  const paths=[];
  function visit(directory){for(const item of readdirSync(directory,{withFileTypes:true})){
    const full=resolve(directory,item.name);if(item.isDirectory())visit(full);else if(item.isFile())paths.push(full);
  }}
  for(const item of readdirSync(root,{withFileTypes:true})){
    if(item.isFile()&&!item.name.startsWith('test_')&&/\.(js|css|html|json)$/.test(item.name))paths.push(resolve(root,item.name));
  }
  if(existsSync(resolve(root,'assets')))visit(resolve(root,'assets'));
  paths.push(resolve(root,'scripts/day_integration_browser.mjs'));
  const files=paths.sort().map(path=>({path:relative(root,path),bytes:lstatSync(path).size,sha256:hash(readFileSync(path))}));
  return {kind:'isolated-source-snapshot',scope:'Root runtime JS/CSS/HTML/JSON excluding test files, all assets, and this browser harness. No candidate commit is claimed.',files,fingerprint:hash(JSON.stringify(files))};
}
const report={status:'running',startedAt:new Date().toISOString(),browser:'chromium',fontconfigPath:process.env.FONTCONFIG_PATH||null,fixtureAssisted:true,
  scope:'Focused reconciliation of workplace transactions with Finance/Shipping evidence presentation, read-only linked service impact, and nine-section navigation at desktop, 390 px, 320 px and short landscape viewports. Production startup and real rendered controls; desktop keyboard and native touch delivery. Not an unassisted campaign, full graphical review or physical-device Safari certification.',
  fixtures:['Production New Day / Standard / Clock in controls run first. Guarded campaign APIs then establish the declared completed morning and skip the company video; no service evidence or outcome is seeded.',
    'Budget is set to 1000 for the inspection fixture; the production clock is preserved. Procedural critical flags are cleared for deterministic initial presentation.',
    'Player placement uses each generated station approach and public modal entry in the same frame to avoid an incidental side-room transition. Service decisions and evidence always use native rendered controls.',
    'The real save API supplies the checkpoint before an actual page reload and title Continue control. Keyboard tests focus real controls and compare native focus movement without writing gameplay state.',
    'Navigation probes resize the existing modal to declared viewport dimensions. Each section is opened with a real click or tap; no navigation, dependency disclosure or viewport change may alter owned gameplay state.'],
  source:sourceIdentity(),checks:0,profiles:[{id:'desktop',width:1280,height:800,touch:false},{id:'touch',width:390,height:844,touch:true}].map(profile=>({...profile,status:'not_run',stages:[],fixtures:[],screenshots:[],layouts:[],pageErrors:[],clicks:0,taps:0}))};
let browser,server,page,result;
await mkdir(out,{recursive:true});
async function waitForServer(){for(let i=0;i<100;i++){try{const response=await fetch(base);await response.arrayBuffer();if(response.ok)return;}catch{}await new Promise(resolve=>setTimeout(resolve,100));}throw Error('Local integration server unavailable');}
async function press(locator){await locator.waitFor({state:'visible',timeout:15000});if(result.touch){await locator.tap({timeout:15000});result.taps++;}else{await locator.click({timeout:15000});result.clicks++;}}
const dayControl=(action,value)=>page.locator(`[data-day-action="${action}"]${value?`[data-value="${value}"]`:''}`).first();
const workControl=(action,value)=>page.locator(`[data-workplace-action="${action}"]${value?`[data-value="${value}"]`:''}`).first();
const day=(action,value)=>press(dayControl(action,value));
const work=(action,value)=>press(workControl(action,value));
async function stage(name,run){result.currentStage=name;console.log(`[${result.id}] ${name}`);const detail=await run();result.stages.push({name,status:'pass',detail:detail??null});report.checks++;}
async function shot(name,locator){const path=`${out}/${result.id}-${name}.png`;if(locator)await locator.screenshot({path});else await page.screenshot({path,fullPage:true});result.screenshots.push({name,path,sha256:hash(readFileSync(path))});}
async function state(){return page.evaluate(()=>({clock:S.clock,budget:S.budget,xp:S.xp,rep:structuredClone(S.rep),pendingPromo:S.pendingPromo??null,
  workplace:S.meta.workplace?structuredClone(S.meta.workplace):null,dayCases:S.meta.dayCases?structuredClone(S.meta.dayCases):null,
  tickets:S.tickets.map(ticket=>({id:ticket.id,done:ticket.done??null,age:ticket.age??null})),ticketsDone:S.ticketsDone,ticketsTotal:S.ticketsTotal,
  canonical:localStorage.getItem(TechOpsCampaign.SAVE_KEY||'techops_hero_campaign_v1')}));}
async function layout(name){
  const details=await page.locator('#dialogue').evaluate(element=>{const bounds=element.getBoundingClientRect();return {bounds:bounds.toJSON(),width:innerWidth,height:innerHeight,bodyWidth:document.body.scrollWidth,
    regions:[...element.querySelectorAll('.workplace-content,.workplace-grid,.workplace-service-map,.release-layout,.west-layout,.doors-field,.doors-pane,.day-workspace,.day-evidence')].map(node=>({name:node.className,width:node.clientWidth,scrollWidth:node.scrollWidth}))};});
  assert(details.bounds.left>=-1&&details.bounds.top>=-1&&details.bounds.right<=details.width+1&&details.bounds.bottom<=details.height+1,name+': modal must fit');
  assert(details.bodyWidth<=details.width+1,name+': page horizontal overflow');for(const region of details.regions)assert(region.scrollWidth<=region.width+1,name+': region overflow '+region.name);
  result.layouts.push({name,...details});return details;
}
async function atStation(id,device=false,tab=null){
  const fixture=await page.evaluate(({id,device,tab})=>{
    if(S.inDialog)closeDlg();if(S.room)v69ExitRoom();TechOpsDayWorld.ensureWorld();
    const station=TechOpsDayWorld.stations().find(station=>station.id===id);if(!station?.available||!station.approach)throw Error('No station approach: '+id);
    S.px=station.approach.x;S.py=station.approach.y;if(!TechOpsDayWorld.at(id))throw Error('Placement failed');
    if(device&&!TechOpsDayExperience.openDevice(id))throw Error('Device refused');
    if(tab&&!TechOpsDayExperience.openWorkplace(tab))throw Error('Workplace refused');
    TechOpsDayExperience.syncHud();return {station:id,approach:station.approach,modal:device?'public openDevice':tab?'public openWorkplace':null,tab};
  },{id,device,tab});result.fixtures.push(fixture);
  await page.locator(tab?'.workplace-shell':'.day-console').waitFor({state:'visible',timeout:15000});
}
async function surface(name){if(await page.evaluate(()=>TechOpsDayExperience.active()?.surface)!==name)await day(name);if(name==='screen')await page.locator('.doors-field').waitFor();}
async function app(id){await surface('screen');await day('doors-home');await day('doors-open',id);}
async function startup(){
  await page.goto(base,{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.TechOpsProductionTitleExperience?.state().ready,null,{timeout:45000});
  await press(page.locator('#btn-start'));await press(page.locator('#dlg-options button').filter({hasText:'Standard'}));await press(page.locator('#dlg-options button').filter({hasText:'Clock in'}));
  await page.waitForFunction(()=>window.S?.map&&window.TechOpsDayExperience&&window.TechOpsCampaignNativeAct1);
  const fixture=await page.evaluate(()=>{
    if(S.inDialog)closeDlg();if(S.room)v69ExitRoom();const clock=S.clock,campaign=TechOpsCampaign.load(localStorage);
    if(!campaign.flags.standup_completed){for(const [id,owner]of Object.entries({shipping_cannot_print:'mike',plating_workstation_down:'amit',impossible_access_event:'mike'}))if(!campaign.assignments[id])TechOpsCampaign.assignTicket(campaign,id,owner);TechOpsCampaign.completeStandup(campaign);}
    if(!campaign.flags.day_work_unlocked)TechOpsCampaign.completeWorkstation(campaign,{feliciaVideoSkipped:true});if(TechOpsCampaign.save(campaign,localStorage)===false)throw Error('Morning fixture save failed');
    S.meta.dayStandupIntroSeen=S.day;S.meta.dayWorkUnlocked=true;S.meta.ticketTimersActive=true;S.budget=1000;
    const critical=S.tickets.map(ticket=>({id:ticket.id,critical:!!ticket.critical}));S.tickets.forEach(ticket=>ticket.critical=false);
    TechOpsCampaignNativeAct1.ensureWorld();TechOpsDayWorld.ensureWorld();TechOpsDayExperience.syncHud();return {kind:'morning-and-budget',clock,afterClock:S.clock,budget:S.budget,originalCritical:critical};
  });result.fixtures.push(fixture);assert.equal(fixture.afterClock,fixture.clock);
  await press(page.locator('[data-day-jobs]'));await press(page.locator('.dispatch [data-panel="work"]'));
  await page.locator('.workplace-shell').waitFor();await layout('overview');await shot('overview');return fixture;
}
async function navigationLayout(section){
  const geometry=await page.locator('.workplace-tabs').evaluate(rail=>{
    const bounds=rail.getBoundingClientRect(),current=rail.querySelector('[aria-current="page"]');
    const controls=[...rail.querySelectorAll('button')].map(button=>{
      const box=button.getBoundingClientRect();
      return {section:button.dataset.value,label:button.textContent.trim(),renderedLabel:button.innerText.trim(),bounds:box.toJSON(),width:box.width,height:box.height,
        clientWidth:button.clientWidth,scrollWidth:button.scrollWidth,clientHeight:button.clientHeight,scrollHeight:button.scrollHeight,
        current:button.getAttribute('aria-current')==='page',disabled:button.disabled};
    });
    const active=current?.getBoundingClientRect(),hit=active&&document.elementFromPoint(active.left+active.width/2,active.top+active.height/2);
    return {rail:bounds.toJSON(),controls,scrollLeft:rail.scrollLeft,scrollWidth:rail.scrollWidth,clientWidth:rail.clientWidth,
      currentCount:rail.querySelectorAll('[aria-current="page"]').length,activeHit:!!current&&(hit===current||current.contains(hit)),
      width:innerWidth,height:innerHeight};
  });
  assert.deepEqual(geometry.controls.map(control=>control.section),WORKPLACE_SECTIONS,'All nine sections remain reachable');
  assert.equal(geometry.currentCount,1,'Exactly one navigation section is current');
  for(const control of geometry.controls){
    assert.equal(control.renderedLabel,control.label,section+': navigation label must render: '+control.section);
    assert(control.width>=43.9&&control.height>=43.9,section+': navigation target below 44 px: '+control.section);
    assert(control.scrollWidth<=control.clientWidth+1&&control.scrollHeight<=control.clientHeight+1,section+': clipped navigation text: '+control.section);
    assert.equal(control.disabled,false,'Navigation must remain available: '+control.section);
  }
  const active=geometry.controls.find(control=>control.current);assert.equal(active.section,section);
  assert(active.bounds.left>=geometry.rail.left-1&&active.bounds.right<=geometry.rail.right+1,section+': current tab must be revealed without test scrolling');
  assert(active.bounds.top>=geometry.rail.top-1&&active.bounds.bottom<=geometry.rail.bottom+1,section+': current tab is clipped vertically');
  assert(active.bounds.left>=-1&&active.bounds.right<=geometry.width+1&&active.bounds.top>=-1&&active.bounds.bottom<=geometry.height+1,section+': current tab must stay in the viewport');
  assert(geometry.activeHit,section+': current navigation target is obscured');
  return geometry;
}
async function workplaceNavigation(){
  const before=await state(),original={width:result.width,height:result.height};
  const viewports=result.touch?[original,{width:320,height:568},{width:844,height:390}]:[original];
  const checks=[];
  for(const viewport of viewports){
    await page.setViewportSize(viewport);
    const name=viewport.width+'x'+viewport.height;
    for(const section of WORKPLACE_SECTIONS){
      // Playwright delivers a native click/tap to the tab. The resulting view
      // must reveal its current item itself; no test scroll precedes the audit.
      await press(page.locator('.workplace-tabs [data-workplace-action="tab"][data-value="'+section+'"]'));
      await page.locator('.workplace-shell[data-section="'+section+'"]').waitFor();
      const geometry=await navigationLayout(section);await layout('navigation-'+name+'-'+section);
      assert.deepEqual(await state(),before,'Navigation must not change gameplay at '+name+' / '+section);
      checks.push({viewport,section,...geometry});
    }
    await shot('navigation-'+name);
  }
  await page.setViewportSize(original);await work('tab','overview');await navigationLayout('overview');
  assert.deepEqual(await state(),before,'Viewport restoration and overview must remain read-only');
  return {readOnly:true,viewports,sections:WORKPLACE_SECTIONS,checks};
}
async function impactBeforeEvidence(){
  const before=await state();await work('tab','impact');await page.getByRole('heading',{name:'Service impact',exact:true}).waitFor();
  const shipping=await page.locator('[data-service-card="shipping_cannot_print"]').textContent(),finance=await page.locator('[data-service-card="printer_queue_blocked"]').textContent();
  assert.doesNotMatch(shipping,/removed at authorization|stopped at authorization/);assert.doesNotMatch(finance,/malformed batch|passed authorization/);
  assert.match(await page.locator('.workplace-content').textContent(),/Similar print symptoms/);assert.deepEqual(await state(),before,'Opening impact must not write any owned record');
  assert.equal(await page.locator('[data-service-card]').count(),9,'Service impact includes both linked incidents');
  for(const id of ['drawing_release','west_inc307']){
    const card=page.locator('[data-service-card="'+id+'"]');assert.equal(await card.getAttribute('data-service-status'),'evidence_needed');
    assert.equal(await card.locator(':scope > .workplace-service-map').count(),1,'Dependency hierarchy is available outside the facts disclosure');
    assert.doesNotMatch(await card.textContent(),/418|08:05|still paused|SW-2|W-07|port 7|616|unsaved notes/,'Uncollected linked-service findings stay hidden');
    await press(card.locator('summary'));
    assert.doesNotMatch(await card.innerText(),/418|08:05|still paused|SW-2|W-07|port 7|616|unsaved notes/,'Disclosure cannot manufacture observations');
    assert.deepEqual(await state(),before,'Opening linked dependencies must not change work');
  }
  await press(page.locator('[data-service-card="drawing_release"]').getByRole('button',{name:'Review Drawings',exact:true}));
  await page.locator('.release-case[data-phase="inspect"]').waitFor();assert.deepEqual(await state(),before,'Reviewing Drawings must not install or advance its record');
  await work('tab','impact');await press(page.locator('[data-service-card="west_inc307"]').getByRole('button',{name:'Review West Wing',exact:true}));
  await page.locator('.west').waitFor();assert.deepEqual(await state(),before,'Reviewing West Wing must not install or advance its record');
  await work('tab','impact');
  await press(page.locator('[data-service-card="shipping_cannot_print"] summary'));assert.deepEqual(await state(),before,'Opening dependencies must not change work');
  await layout('impact-before-evidence');await shot('impact-before-evidence');return {readOnly:true,shippingCauseRevealed:false,financeCauseRevealed:false,linkedCausesRevealed:false,linkedRoutesReadOnly:true,serviceCards:9};
}
let financeInitial,financeCanonical;
async function financeInconclusive(){
  await atStation(FINANCE,true);financeInitial=await state();financeCanonical=financeInitial.canonical;
  await press(page.locator('.day-hotspot-labels [data-day-action="observe"][data-value="printer_self_test"]'));await app('device');await day('observe','queue_head');await app('order');
  const before=await state();await day('hypothesis','permissions');assert.deepEqual(await state(),before,'Unsupported access theory cannot cost time, rule out a cause or save progress');
  const notice=await page.evaluate(()=>TechOpsDayExperience.active().notice);assert.doesNotMatch(notice,/passed authorization|has (?:approved )?print access/i);
  assert(await dayControl('hypothesis','permissions').isVisible());await day('hypothesis','blocked_job');assert.deepEqual(await state(),before,'Plausible repair still requires authorization evidence');
  await press(page.locator('details.day-case-notes > summary'));assert.deepEqual(await page.locator('[data-evidence-id]').evaluateAll(nodes=>nodes.map(node=>node.dataset.evidenceId)),['printer_self_test','queue_head']);
  await layout('finance-inconclusive');await shot('finance-inconclusive');return {clock:before.clock,evidence:before.dayCases[FINANCE].evidence,notice,noCharge:true};
}
async function financeComplete(){
  await app('device');await day('observe','requester_access');await app('order');await day('hypothesis','blocked_job');await day('authorize');await day('doors-repair-tool');await day('repair');await day('technical');
  let current=await state();assert.equal(current.clock,financeInitial.clock+17);assert.equal(current.xp,financeInitial.xp);assert.equal(current.dayCases[FINANCE].phase,'requester');assert.equal(current.canonical,financeCanonical);
  await app('order');await day('requester');current=await state();assert.equal(current.clock,financeInitial.clock+20);assert.equal(current.xp,financeInitial.xp+15);assert.equal(current.budget,financeInitial.budget);
  assert.equal(current.dayCases[FINANCE].requesterVerified,true);assert.equal(current.workplace.fieldAwards[FINANCE],1);assert.equal(current.canonical,financeCanonical);
  assert.equal(current.ticketsDone,financeInitial.ticketsDone);assert.equal(current.ticketsTotal,financeInitial.ticketsTotal);
  assert.equal(await dayControl('requester').count(),0,'Completed work order cannot offer another award');await layout('finance-complete');await shot('finance-complete');
  return {minutes:20,xp:15,phase:current.dayCases[FINANCE].phase,award:current.workplace.fieldAwards[FINANCE],canonicalUnchanged:true};
}
async function continueSaved(){
  const saved=await page.evaluate(()=>{if(save()===false)throw Error('Save failed');return {clock:S.clock,budget:S.budget,xp:S.xp,rep:structuredClone(S.rep),workplace:structuredClone(S.meta.workplace),cases:structuredClone(S.meta.dayCases)};});
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.TechOpsProductionTitleExperience?.state().ready,null,{timeout:45000});await press(page.locator('#btn-continue'));
  await page.waitForFunction(()=>window.S?.map&&window.TechOpsDayExperience);
  const resumed=await page.evaluate(()=>({clock:S.clock,budget:S.budget,xp:S.xp,rep:S.rep,workplace:S.meta.workplace,cases:S.meta.dayCases}));assert.deepEqual(resumed,saved,'Continue restores exact owned workplace/case/accounting state');
  await atStation(FINANCE,true);await app('order');assert.equal(await dayControl('requester').count(),0);
  assert.equal(await page.evaluate(()=>S.meta.workplace.fieldAwards.printer_queue_blocked),1);assert.equal((await state()).canonical,financeCanonical);
  await shot('continued-finance');return {exactSavedState:true,awardRetained:1,clock:saved.clock,xp:saved.xp};
}
async function expectedPrevious(locator,label){
  await locator.focus();const expected=await page.evaluate(()=>{
    const list=[...document.querySelectorAll('#dlg-text button:not(:disabled), #dlg-text input:not(:disabled), #dlg-text select:not(:disabled), #dlg-text textarea:not(:disabled), #dlg-text summary')].filter(node=>node.getClientRects().length);
    const index=list.indexOf(document.activeElement);if(index<0)throw Error('Focused control absent from expected ring');window.__integrationFocusExpected=list[(index-1+list.length)%list.length];
    return {from:document.activeElement.tagName,to:window.__integrationFocusExpected.tagName,index};
  });await page.keyboard.press('Shift+Tab');assert.equal(await page.evaluate(()=>document.activeElement===window.__integrationFocusExpected),true,label+' follows native previous focus');return expected;
}
async function keyboardAndWorkplace(){
  const before=await state(),checks=[];
  if(!result.touch)checks.push(await expectedPrevious(page.locator('details.day-case-notes > summary'),'Finance Case notes'));
  await atStation('mike_desk',false,'inventory');await work('asset','OPS-MAC-001');
  if(!result.touch)checks.push(await expectedPrevious(page.locator('[data-workplace-input="spareId"]'),'Asset replacement selector'));
  await work('tab','remote');await work('request','remote_display_damage');
  if(!result.touch){checks.push(await expectedPrevious(page.locator('[data-workplace-input="reason"]'),'Handoff textarea'));checks.push(await expectedPrevious(page.locator('[data-workplace-input="owner"]'),'Handoff owner input'));}
  await layout('workplace-handoff');await shot('workplace-handoff');
  assert.deepEqual(await state(),before,'Reviewing asset and handoff controls cannot change owned state');
  if(!result.touch){await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>S.inDialog),false);}
  return {readOnly:true,keyboardChecks:checks,touchUsesNativeTaps:result.touch};
}
async function printingContrast(){
  const financeBefore=(await state()).dayCases[FINANCE];await atStation('shipping_workstation',true);await app('print');await day('doors-print');
  const shipping=await page.evaluate(()=>TechOpsCampaignInvestigations.getRecord(TechOpsCampaign.load(localStorage),'shipping_cannot_print'));
  assert.deepEqual(shipping.evidence,['queue_trace']);assert.equal(shipping.fixApplied,false);
  await atStation('mike_desk',false,'overview');const before=await state();await work('tab','impact');
  assert.deepEqual(await state(),before,'Impact comparison cannot manufacture completion');assert.deepEqual(before.dayCases[FINANCE],financeBefore);
  const card=page.locator('[data-service-card="shipping_cannot_print"]');await press(card.locator('summary'));
  const text=await page.locator('.workplace-content').textContent();assert.match(text,/Shipping stopped at authorization; Finance passed authorization/);
  assert.match(await card.textContent(),/removed at authorization/);assert.doesNotMatch(await card.textContent(),/same label printed for the approved lead/);
  assert.equal(await page.evaluate(()=>!!TechOpsCampaign.load(localStorage).tickets.shipping_cannot_print),false,'An observation does not close canonical Shipping');
  await layout('evidence-backed-print-comparison');await shot('print-comparison');await shot('shipping-evidence-card',card);
  return {shippingEvidence:shipping.evidence,financeUnchanged:true,canonicalShippingComplete:false,comparisonSupportedByCollectedEvidence:true};
}

try{
  const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;report.browserExecutable=executablePath||chromium.executablePath();
  browser=await chromium.launch({headless:true,...(executablePath?{executablePath}:{})});report.browserVersion=browser.version();
  if(!process.env.DAY_INTEGRATION_BASE_URL)server=spawn('python3',['scripts/media_http_server.py','--port',String(port),'--bind','127.0.0.1'],{stdio:'ignore'});await waitForServer();
  for(result of report.profiles){
    result.status='running';const context=await browser.newContext({viewport:{width:result.width,height:result.height},hasTouch:result.touch,isMobile:result.touch,deviceScaleFactor:1,reducedMotion:'reduce'});
    await context.route('**/*',route=>{const url=route.request().url();return url.startsWith(origin+'/')||/^(data|blob):/.test(url)?route.continue():route.abort();});
    page=await context.newPage();page.setDefaultTimeout(15000);page.on('pageerror',error=>result.pageErrors.push(String(error.stack||error)));
    await stage('production-start-and-workplace',startup);await stage('nine-section-navigation-layout-and-state',workplaceNavigation);await stage('impact-before-any-evidence-is-read-only',impactBeforeEvidence);
    await stage('finance-inconclusive-evidence-does-not-charge',financeInconclusive);await stage('finance-repair-checkpoint-and-canonical-isolation',financeComplete);
    await stage('save-reload-and-continue',continueSaved);await stage('workplace-read-only-review-and-keyboard-union',keyboardAndWorkplace);
    await stage('printing-comparison-uses-collected-evidence',printingContrast);
    assert.deepEqual(result.pageErrors,[],'Runtime page errors');if(result.touch)assert(result.taps>0&&result.clicks===0,'Touch profile uses native taps');
    result.status='pass';delete result.currentStage;await context.close();page=null;
  }
  report.sourceAtCompletion=sourceIdentity();assert.equal(report.sourceAtCompletion.fingerprint,report.source.fingerprint,'Served runtime changed during validation');report.status='pass';
}catch(error){report.error=String(error.stack||error);report.status='fail';if(result)result.status='fail';if(page){try{await shot('failure');}catch{}try{report.failureDOM=await page.locator('#dialogue').innerText();report.failurePresentation=await page.evaluate(()=>({
    fonts:document.fonts.status,bodyClass:document.body.className,dialogueState:window.S?.inDialog,
    nodes:[...document.querySelectorAll('#dialogue,#dlg-text,.workplace-shell,.workplace-top,.workplace-top strong,.workplace-tabs,.workplace-content,[data-workplace-heading],.workplace-tabs [aria-current="page"]')].map(node=>{
      const css=getComputedStyle(node);return {tag:node.tagName,id:node.id,class:node.className,hidden:node.hidden,style:node.getAttribute('style'),text:node.textContent?.slice(0,200),innerText:node.innerText?.slice(0,200),bounds:node.getBoundingClientRect().toJSON(),
        display:css.display,visibility:css.visibility,opacity:css.opacity,fontSize:css.fontSize,fontFamily:css.fontFamily,lineHeight:css.lineHeight,color:css.color,contentVisibility:css.contentVisibility,textFill:css.webkitTextFillColor,
        outerHTML:node.outerHTML.slice(0,1000),children:[...node.childNodes].slice(0,5).map(child=>({type:child.nodeType,name:child.nodeName,text:child.textContent?.slice(0,100),html:child.outerHTML?.slice(0,500)}))};
    })}));}catch{}}process.exitCode=1;
}finally{report.finishedAt=new Date().toISOString();if(browser)await browser.close();if(server)server.kill();await writeFile(`${out}/report.json`,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({status:report.status,checks:report.checks,report:`${out}/report.json`,sourceFingerprint:report.source.fingerprint,profiles:report.profiles.map(item=>({id:item.id,status:item.status,stages:item.stages.length,clicks:item.clicks,taps:item.taps,pageErrors:item.pageErrors.length})),error:report.error?.split('\n')[0]},null,2));}
