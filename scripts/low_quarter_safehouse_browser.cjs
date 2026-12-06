/* Actual keyboard/pointer entry and exit, with accelerated browser time.
 * Only the opening page's existing ending selection seeds campaign context. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const base=process.env.LOW_QUARTER_BASE_URL||'http://127.0.0.1:4208/';
const out=process.env.CYLINDER_ARTIFACT_DIR||'artifacts/cylinder';fs.mkdirSync(out,{recursive:true});
const profiles=[['shutdown',1280,900],['control',1280,900],['open_network',1280,900],['shutdown',390,844],['shutdown',320,740],['shutdown',844,390]].filter(p=>!process.env.CYLINDER_PROFILE_WIDTH||p[1]===Number(process.env.CYLINDER_PROFILE_WIDTH));
(async()=>{const results=[];
for(const [ending,width,height] of profiles){
 const browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_EXECUTABLE?{executablePath:process.env.PLAYWRIGHT_EXECUTABLE}:{})});
 try{
 const touch=width!==1280;
 const context=await browser.newContext({viewport:{width,height},hasTouch:width!==1280,reducedMotion:width===320?'reduce':'no-preference'}),page=await context.newPage(),errors=[];
 const advance=async milliseconds=>{
   // Let Chromium present canvas frames between accelerated periods of play.
   while(milliseconds>0){const step=Math.min(milliseconds,500);await page.clock.runFor(step);await new Promise(resolve=>setTimeout(resolve,10));milliseconds-=step;}
 };
 const click=async selector=>{
   const locator=typeof selector==='string'?page.locator(selector):selector;
   if(touch)await locator.tap();else await locator.click();
 };
 const shop=page.locator('#safehouse-arms-dialog'),itemButton=name=>shop.getByRole('button',{name,exact:false});
 const shelf=()=>page.evaluate(()=>{
   const shopper=TechOpsLowQuarterOperationRuntime.snapshot().lowQuarterOperation.shopper;
   const arms=TechOpsSafehouseArms;
   return {visit:arms.visit(shopper),budget:shopper.budget,items:arms.offers(shopper,'cylinder'),owned:arms.owned(shopper),equipped:arms.equipped(shopper)};
 });
 page.on('pageerror',e=>errors.push(e.message));await page.clock.install();await page.goto(new URL('low-quarter-review.html',base).href);
 await page.evaluate(()=>localStorage.setItem('techops_hero_campaign_v1_2','ordinary-save-sentinel'));
 await page.selectOption('#ending',ending);await click('#launch');
 await click('[data-route="services"]');await advance(20500);
 assert.equal(await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.snapshot().lowQuarterOperation.room),'services');
 if(width===1280){await page.keyboard.down('KeyD');await advance(3375);await page.keyboard.up('KeyD');}
 else{
   const right=page.locator('[data-hold="right"]');await right.scrollIntoViewIfNeeded();
   const b=await right.boundingBox(),cdp=await context.newCDPSession(page),point={x:b.x+b.width/2,y:b.y+b.height/2};
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
   await advance(3375);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await cdp.detach();
 }
 assert(await page.evaluate(()=>TechOpsLowQuarterSafehouse.canEnter(TechOpsLowQuarterOperationRuntime.snapshot())));
 await page.clock.runFor(150);
 if(width===1280){await page.locator('#world').focus();await page.keyboard.press('KeyE');}else await click('[data-interaction="cylinder"]');
 assert(await page.locator('#cylinder').isVisible());assert(await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.paused()));
 const before=await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.snapshot());
 await page.keyboard.down('KeyD');await page.keyboard.press('KeyJ');await advance(15000);await page.keyboard.up('KeyD');
 assert.deepEqual(await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.snapshot()),before,'Shop pauses every simulation field and receipt');
 await click('#cylinder-talk');assert((await page.locator('#cylinder-dialogue').textContent()).includes('Dr Mortise'));
 await click('#cylinder-stock');assert((await page.locator('#cylinder-dialogue').textContent()).includes('Cylinders, hinges'));
 await click('#cylinder-door');assert((await page.locator('#cylinder-dialogue').textContent()).includes('closer overhead'));
 for(let i=0;i<6;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>!!document.activeElement.closest('#cylinder')),'Modal retains keyboard focus');}
 assert(await page.evaluate(()=>document.querySelector('#cylinder').scrollWidth<=document.querySelector('#cylinder').clientWidth),'No horizontal modal overflow');
 const door=await page.locator('#cylinder-exit').boundingBox();assert(door.width>=44&&door.height>=44,'Exit is a usable touch target');
 if(height<520){const room=await page.locator('.cylinder-room').boundingBox();assert(room.y>=0&&room.y+room.height<=height,'Whole room and exit fit short landscape without scrolling');}
 await page.locator('#cylinder-talk').focus();await page.locator('#cylinder').evaluate(el=>el.scrollTop=0);
 await page.screenshot({path:path.join(out,ending+'-'+width+'.png'),fullPage:true});
 const first=await shelf();assert.equal(first.visit.site,'cylinder');assert.equal(first.items.length,6);assert.equal(first.budget,250);
 assert.equal(new Set(first.items.map(item=>item.family)).size,6);
 await click('#cylinder-arms');assert(await shop.isVisible());assert((await shop.textContent()).includes('Visit '+first.visit.number));
 for(const item of first.items)assert((await itemButton(item.name).innerText()).includes(item.rarity+' · $'+item.price));
 assert(await shop.evaluate(el=>el.scrollWidth<=el.clientWidth),'Weapons fit without horizontal scrolling');
 await page.screenshot({path:path.join(out,ending+'-'+width+'-stock.png')});
 let status=first;
 for(const item of [...first.items].sort((a,b)=>b.price-a.price)){
   await click(itemButton(item.name));const body=await shop.textContent();
   assert(body.includes(item.familyLabel)&&body.includes(item.rarity)&&body.includes(item.damage+' HP')&&
     body.includes((item.cooldown/1000).toFixed(2)+' s')&&body.includes(item.reach+' units'),'Detail shows the offered model’s stats');
   if(status.budget<item.price){
     assert(body.includes('more needed'));assert.equal(await itemButton('Buy and equip').count(),0);break;
   }
   await click(itemButton('Buy and equip'));
   assert((await shop.textContent()).includes('Equipped'));
   const updated=await shelf();assert.equal(updated.budget,status.budget-item.price);assert.equal(updated.equipped.id,item.id);
   assert.deepEqual(updated.items,first.items);status=updated;
   await click(itemButton('Back to this visit'));
 }
 assert(status.owned.length>0 && status.owned.length<6);
 await page.reload();await click('#resume');
 assert(await page.locator('#cylinder').isVisible());assert(await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.paused()));
 const resumed=await shelf();assert.deepEqual(resumed,status,'Reload keeps the same visit, stock, wallet, inventory and equipment');
 await click('#cylinder-arms');await click(itemButton('Carried weapons'));await click(itemButton(resumed.equipped.name));
 assert((await shop.textContent()).includes('Equipped'));
 await click(itemButton('Back to carried weapons'));await click(itemButton('Back to this visit'));await click(itemButton('Back to safehouse'));
 if(width===1280)await page.keyboard.press('Escape');else await click('#cylinder-exit');
 assert(!await page.locator('#cylinder').isVisible());await page.clock.runFor(1000);
 const after=await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.snapshot());assert.equal(after.lowQuarterOperation.room,before.lowQuarterOperation.room);assert.equal(after.lowQuarterOperation.x,before.lowQuarterOperation.x,'No held-key leakage');assert(after.lowQuarterOperation.tick>before.lowQuarterOperation.tick,'Exit resumes siege');assert.deepEqual(after.lowQuarter.events,before.lowQuarter.events);
 assert.equal((await shelf()).visit,null);
 await click('[data-interaction="cylinder"]');const revisit=await shelf();
 assert.equal(revisit.visit.number,first.visit.number+1);assert(revisit.items.every((item,i)=>item.id!==first.items[i].id));
 assert.deepEqual(revisit.owned,status.owned);assert.equal(revisit.budget,status.budget);
 await click('#cylinder-exit');await page.clock.runFor(250);
 assert.equal(await page.evaluate(()=>localStorage.getItem('techops_hero_campaign_v1_2')),'ordinary-save-sentinel');
 // Failed writes leave both the physical visit and the previous inventory intact.
 const street=await shelf();
 await page.evaluate(()=>{Storage.prototype.setItem=function(){throw Error('Storage unavailable for test');};});
 await click('[data-interaction="cylinder"]');assert(!await page.locator('#cylinder').isVisible());assert(await page.evaluate(()=>TechOpsLowQuarterOperationRuntime.paused()));assert((await page.locator('#save-error').textContent()).includes('Storage unavailable'));
 assert.deepEqual(await shelf(),street);
 assert.deepEqual(errors,[]);results.push({ending,width,height,passed:true,scope:'Opening setup plus real controls with virtual time; not physical device acceptance'});await context.close();console.log('PASS Cylinder '+ending+' '+width+'x'+height);
 }finally{await browser.close();}
}
fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
