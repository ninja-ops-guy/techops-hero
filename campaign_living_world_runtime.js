/* Lazy browser bridge. Uses the one production Night simulation/compositor;
 * no private animation loop, duplicate input owner, or original-story grants. */
(function(root){
  'use strict';
  const A=root.TechOpsLivingWorld,D=A.Data,FLOOR=430;
  let origin=null,saveAge=0,lastHP=100,ui=null,images={},saveError=null;
  let counterSession=null;
  const fieldLampPrice=60;
  const safehouseCounters={
    [A.G_EPISODE]:{room:'shop',x:A.G_COUNTER_X},
    moving_safehouse:{room:'shelter',x:710}
  };
  function safehouseSite(s){
    const a=s.active;
    return a && safehouseCounters[a.id]?.room===a.room?a.id:null;
  }
  const gAtlas='assets/chorus-g/g-fair-haven.png';
  const gPortrait='assets/chorus-g/g-dialogue.png';
  const fairHavenRooms={
    street:{asset:'street',worldX:650,focusX:.51,floor:.75,figureHeight:.24,landmark:'lit service bay',accent:'#e7b877'},
    shop:{asset:'workshop',worldX:A.G_COUNTER_X+66,focusX:.55,floor:.75,figureHeight:.265,landmark:'counter',accent:'#e4b57a'},
    yard:{asset:'yard',worldX:950,focusX:.63,floor:.77,figureHeight:.305,landmark:'blue gate',accent:'#9dbbc6'}
  };
  function fairHavenSource(room,portrait){
    return 'assets/chorus-g/g-'+room.asset+(portrait?'-portrait':'')+'-v2.webp';
  }
  function portraitCanvas(){return root.cv?root.cv.width/root.cv.height<.82:root.innerWidth/root.innerHeight<.82;}
  const game=()=>typeof S!=='undefined'?S:root.S;
  const world=()=>game()&&game().nightMode;
  const active=n=>!!(n&&n===world()&&n._livingWorld&&n._livingWorld.active);
  function viewpoint(n){if(!active(n))return null;const s=state();if(!s||!s.active)return null;const e=A.episode(s.active.id);return e&&(!e.requiresVisit||s.flags.waldo_invited&&s.flags.waldo_visit_received)&&!e.vehicle?s.active.actor:null;}
  const state=()=>game().meta.livingWorld;
  const now=()=>root.performance?root.performance.now():Date.now();
  const html=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clone=A.clone;
  function close(){counterSession=null;if(root.TechOpsCampaignVisuals)root.TechOpsCampaignVisuals.hide();if(root.closeDlg)root.closeDlg();}
  function dialog(title,body,options){
    counterSession=null;
    if(!root.dlg)return false;
    if(title==='G'||title==='G’s Weapon Supply'){
      const expression=title==='G'?'right':'left';
      body='<div class="g-fair-haven-dialogue"><span aria-hidden="true" class="g-portrait" style="background-image:url('+gPortrait+');background-position:'+expression+' center"></span><div>'+body+'</div></div>';
    }
    root.dlg(title,body,options);
    const el=root.document&&root.document.getElementById('dialogue');
    if(el){el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','dlg-name');const first=el.querySelector('button');if(first)first.focus();}
    return true;
  }
  function native(){try{const n=A.facts(root.TechOpsCampaign.load(root.localStorage));n.day=Math.max(n.day,Number(game().day)||0);return n;}catch(_){return {facts:{},day:0};}}
  function ensure(){const s=game();s.meta=s.meta||{};const scope=s.meta._standaloneMode==='nightcrawler'?'standalone':'campaign';if(!s.meta.livingWorld)s.meta.livingWorld=A.initial(scope);A.validate(s.meta.livingWorld);if(s.meta.livingWorld.scope!==scope)throw new Error('This expedition belongs to a different playthrough.');return s.meta.livingWorld;}
  function persist(){
    try{A.validate(state());const ok=typeof save==='function'?save():root.save&&root.save();if(!ok)throw new Error(root.__techopsSaveError||'Save did not complete');saveError=null;return true;}catch(e){saveError=String(e.message||e);return false;}
  }
  // Room changes and rotating stock share one save. Browsing and checkpoint
  // restoration both keep the same visit number when the room is unchanged.
  function persistVisit(){
    const arms=root.TechOpsSafehouseArms;
    if(!arms)return persist();
    const site=safehouseSite(state()),current=arms.visit(game())?.site;
    if(site && site!==current)return arms.beginVisit(game(),site,persist);
    if(!site && current && Object.hasOwn(safehouseCounters,current))return arms.endVisit(game(),current,persist);
    return persist();
  }
  function failed(){dialog('PROGRESS NOT SAVED','This action could not be saved. Its completion has been rolled back. Your supplies remain unchanged.<br><br>'+html(saveError||'Storage is unavailable.'),[{t:'Keep playing and retry the action',f:close},{t:'Open field journal',f:openJournal}]);}
  function commit(fn){
    const before=clone(state()),journal=(game().journal||[]).slice();let result;
    try{
      result=fn(state());const a=state().active;
      if(a&&a.finished&&!before.done.includes(a.id)){
        const e=A.episode(a.id);
        if(!e.privateCompletion&&(e.actor==='mike'||e.actors&&e.actors.includes('mike')))game().journal=journal.concat({day:game().day,title:'Field report — '+e.title,body:e.ending});
      }
      if(!persistVisit()){game().meta.livingWorld=before;game().journal=journal;failed();return null;}
      return result;
    }catch(e){game().meta.livingWorld=before;game().journal=journal;dialog('ROUTE NOT AVAILABLE',html(e.message),[{t:'Back',f:close}]);return null;}
  }
  function snapshotNight(n){return JSON.parse(JSON.stringify(n,(k,v)=>['_nightCombat','_livingWorld'].includes(k)?undefined:v));}
  function resumable(s,id){return !!(s.active&&s.active.id===id&&!s.active.finished||s.runs[id]&&!s.runs[id].finished);}
  function checkpointNight(){if(!origin||!active(world()))return null;const n=world(),restored=clone(origin);restored.hp=Math.max(1,n.hp);restored.cash=n.cash;restored.kills=n.kills;return restored;}
  function openBoard(){
    let s;try{s=ensure();}catch(e){return dialog('EXPEDITION SAVE NEEDS ATTENTION',html(e.message)+' No progress has been reset.',[{t:'Back to Night Walker',f:close}]);}
    if(active(world()))return openJournal();
    const ns=s.scope==='campaign'?native():{},options=[];
    if (A.canVisitGSafehouse(s) && A.gate(s,A.G_EPISODE,ns).open) {
      options.push({t:'Return to G’s safehouse', f:()=>enter(A.G_EPISODE,true)});
    }
    for(const e of D.episodes){const g=A.gate(s,e.id,ns);if(!g.open)continue;options.push({t:(resumable(s,e.id)?'Resume — ':s.done.includes(e.id)?'Revisit — ':'Begin — ')+e.title,f:()=>brief(e.id)});}
    const next=D.episodes.find(e=>!s.done.includes(e.id)),reason=next&&!A.gate(s,next.id,ns).open?A.gate(s,next.id,ns).reason:'';
    options.push({t:'Back to Night Walker',f:close});
    return dialog('LIVING WORLD / EXPEDITIONS','<b>'+s.done.length+' / '+D.episodes.length+' chapters completed</b><br>Explore → fight → preserve a route → rescue → return.<br><br>'+(s.scope==='standalone'?'A chronological companion campaign with its own character knowledge and consequences. It includes later-comic spoilers as you advance. Main Day-story milestones remain separate.':'Expeditions open alongside your main campaign. Day evidence and authored milestones determine access. Expedition reports remain in this playthrough.')+(reason?'<br><br><b>Next:</b> '+html(reason):''),options);
  }
  function brief(id){if(id===A.G_EPISODE&&root.Image)image(fairHavenSource(fairHavenRooms.street,portraitCanvas()));const e=A.episode(id),s=state(),resume=resumable(s,id);return dialog(e.title.toUpperCase(),'<b>'+html(e.chapter)+'</b><br><br>'+html(e.bridge||'')+(e.bridge?'<br><br>':'')+html(e.premise)+'<br><br>Move with arrows / stick. Jump with Space. Use E or INTERACT beside a marked point. Open C for routes, supplies, and the field journal.'+(e.vehicle?'<br><br>You control the '+(e.vehicle==='cradle'?'supported transport':e.vehicle==='service_car'?'service car':'service carrier')+' from '+html(e.actor)+'’s viewpoint. Use wide routes; this is a grounded transport segment.':''),[{t:resume?'Resume this chapter':'Enter this chapter',f:()=>enter(id)},{t:'Back to expeditions',f:openBoard}]);}
  function enter(id,safehouse=false){
    const n=world();if(!n||n._v736||n._sector04||n._nightwalker)return false;
    ensure();if(!origin)origin=snapshotNight(n);
    // Set the transient marker before saving, so the Night checkpoint owner
    // writes a validated street return plus the expedition state atomically.
    n._livingWorld={active:true};
    const result=commit(s=>{
      const facts=s.scope==='campaign'?native():{};
      return safehouse?A.visitGSafehouse(s,facts):A.start(s,id,facts,s.done.includes(id)&&!resumable(s,id));
    });
    if(!result){delete n._livingWorld;origin=null;return false;}
    loadRoom();close();ensureUI();return true;
  }
  function platforms(e,a){
    const r=e.rooms.find(r=>r.id===a.room),make=rows=>rows.map(([x,y,w])=>({x,y,w,h:14}));
    if(e.vehicle||e.id===A.G_EPISODE||['home','studio','garage','shelter'].includes(r.theme))return [];
    if(r.theme==='roof')return make([[420,350,180],[650,305,120],[810,280,210],[1080,350,190]]);
    if(r.theme==='pier')return make([[420,365,240],[830,330,250],[1320,370,180]]);
    if(r.theme==='prison')return make([[400,360,180],[700,320,190],[1040,345,280]]);
    if(r.theme.startsWith('quarter'))return make([[390,370,180],[860,350,250],[1260,375,170]]);
    if(r.theme==='fracture')return make([[400,355,230],[760,325,210],[1040,325,270],[1370,365,130]]);
    if(r.theme==='darkfactory')return make([[450,360,210],[820,330,480],[1350,365,170]]);
    if(r.theme==='hangar')return make([[470,350,300],[980,330,330]]);
    return make([[420,350,180],[810,320,210],[1080,350,190]]);
  }
  function loadRoom(){
    const n=world(),a=state().active,e=A.episode(a.id);
    if(a.id===A.G_EPISODE&&root.Image){
      const portrait=portraitCanvas();
      image(fairHavenSource(fairHavenRooms[a.room],portrait));
      image(fairHavenSource(fairHavenRooms[a.room==='shop'?'yard':'shop'],portrait));
    }
    n._livingWorld={active:true};n.district='industrial';n.street=1;n.drive=null;n.x=a.x;n.y=a.y;n.vx=0;n.vy=0;n.w=e.vehicle==='cradle'?76:e.vehicle?68:22;n.h=34;n.cam=0;n.face=1;n.clear=false;n.platforms=platforms(e,a);n.enemies=[];delete n._nightCombat;n.hitStop=0;n.jHeld=false;n.onGround=true;n.dashCD=0;n.dashT=0;lastHP=n.hp;spawn(n);resetInput();announce();
  }
  function resetInput(){if(root.TechOpsNightInput)root.TechOpsNightInput.reset();try{for(const k of Object.keys(keys))keys[k]=false;}catch(_){} }
  function spawn(n){
    const s=state(),a=s.active,e=A.episode(a.id),g=A.current(s);if(!g||!e.danger||a.finished||g.room!==a.room||a.step===0||e.vehicle)return;
    // Chorus hosts are never farmable humanoid targets. Only unoccupied
    // machines use the fighter damage model; occupied frames are hazards.
    if(e.mode==='horror'||e.mode==='rescue')return;
    const key=a.room+'_'+a.step;if(a.encounters[key]&&a.encounters[key].cleared)return;
    const enemy={name:'Local security construct',kind:'guard',x:Math.max(550,g.x-190+a.variant*90),y:FLOOR-38,w:30,h:38,hp:36,maxHp:36,spd:.65,dmg:4,tint:'#bfa0ff',cash:[0,0],vx:0,windup:0,hitT:0,kb:0,launch:0,down:0,alive:true,cd:0,_livingEncounter:key};
    if(a.encounters[key]&&Number.isFinite(a.encounters[key].hp))enemy.hp=Math.max(1,a.encounters[key].hp);
    n.enemies=[enemy];
  }
  function availablePartCases(s){
    const a=s.active;
    if(a?.id!==A.G_EPISODE||!s.flags.g_fair_haven_met)return [];
    const cases=[];
    for(const recipe of A.G_RECIPES){
      const progress=A.gBuildStatus(s,recipe.id);
      if(progress.owned)continue;
      for(const slot of A.G_PART_SLOTS){
        const part=recipe.parts[slot.id];
        if(part.room===a.room&&!progress.collected.includes(slot.id)){
          cases.push({type:'part',id:recipe.id+'/'+slot.id,recipe,slot,x:part.x,y:413,
            label:'Collect '+recipe.name+' '+slot.label});
        }
      }
    }
    return cases;
  }
  function nearby(){
    if(!active(world()))return [];const n=world(),s=state(),a=s.active,g=A.current(s),c=[];
    if(g&&g.room===a.room)c.push({type:'goal',x:g.x,y:g.y,label:g.label});
    if(a.id===A.G_EPISODE && a.room==='shop' && s.flags.g_fair_haven_met) {
      c.push({type:'trade',x:A.G_COUNTER_X,y:413,label:'Trade with G'});
    }
    if(safehouseSite(s)==='moving_safehouse'){
      c.push({type:'armory',x:safehouseCounters.moving_safehouse.x,y:413,label:'Browse standard weapons'});
    }
    c.push(...availablePartCases(s));
    for(const q of D.sidequests){if(A.sideLocation(s,q).episode===a.id&&A.sideLocation(s,q).room===a.room&&(s.side[q.id]||0)<q.steps.length)c.push({type:'side',id:q.id,x:sideX(q,s),y:413,label:q.title});}
    if(n.x<180||n.x>1490)c.push({type:'exit',x:n.x+11,y:n.y+17,label:'Choose a physical route'});
    return c.map(p=>Object.assign(p,{distance:Math.hypot(n.x+n.w/2-p.x,n.y+n.h/2-p.y)})).filter(p=>p.distance<=96).sort((a,b)=>a.distance-b.distance);
  }
  function nearest(){return nearby()[0]||null;}
  function sideX(q,s){return A.sideLocation(s,q).x;}
  function interact(selection){
    if(!active(world())||game().inDialog)return false;
    const points=nearby(),selected=selection&&['goal','side','exit','trade','part','armory'].includes(selection.type);
    const chosen=selected?points.find(p=>p.type===selection.type&&p.id===selection.id):null;
    if(selected&&!chosen)return false;
    if(!chosen&&points.filter(p=>p.type!=='exit').length>1){
      dialog('AT THIS LOCATION','Choose the person or task you want to spend time with.',points.filter(p=>p.type!=='exit').map(p=>({t:p.label,f:()=>{close();interact(p);}})).concat({t:'Step back',f:close}));return true;
    }
    const p=chosen||points[0];if(!p)return false;
    const s=state(),g=A.current(s);s.active.x=Math.max(0,Math.min(1760,world().x));s.active.y=world().y;
    if(p.type==='exit'){openRoutes();return true;}
    if(p.type==='trade')return openGCounter();
    if(p.type==='armory')return openStandardArms();
    if(p.type==='part'){
      if(commit(st=>A.collectGPart(st,p.recipe.id,p.slot.id))){
        const found=A.gBuildStatus(state(),p.recipe.id).collected.length;
        const count=found+'/'+A.G_PART_SLOTS.length+' parts';
        const next=found===A.G_PART_SLOTS.length?'Return to G’s workbench.':'';
        dialog('Part collected',html(p.recipe.name+' '+p.slot.label)+'<br>'+count+(next?'<br><br>'+next:''),[{t:'Continue',f:close}]);
      }
      return true;
    }
    if(p.type==='side'){const q=D.sidequests.find(q=>q.id===p.id),step=s.side[q.id]||0;dialog(q.title,html(q.steps[step][1]),[{t:q.steps[step][0],f:()=>{const r=commit(st=>A.sidequest(st,q.id,sideX(q,st)));if(r){const next=A.sideLocation(state(),q);const follow=q.stages&&!r.complete?'<br><br>Next: '+html(A.episode(next.episode).title)+' — '+html(A.episode(next.episode).rooms.find(room=>room.id===next.room).name):'';dialog(q.title,html(r.text)+follow,[{t:r.complete||q.stages?'Keep this moment':'Continue in the room',f:close}]);announce();}}},{t:'Another time',f:close}]);return true;}
    if(g.kind==='scene'){showScene();return true;}
    if(g.kind==='dispatch'){dialog(g.label,html(g.text),g.tasks.filter(t=>!(s.active.tasks||[]).includes(t.id)).map(t=>({t:t.label,f:()=>action(t.id)})).concat({t:'Step back',f:close}));return true;}
    const choices=g.options?g.options.map(o=>({t:o[1],f:()=>action(o[0])})):[{t:g.kind==='hold'?'Begin working at the station':g.label,f:()=>action()}];choices.push({t:'Step back',f:close});dialog(g.label,html(g.kind==='consequence'?A.consequences(s):g.text),choices);return true;
  }
  // The counter and carried supplies share one profile save. Stock is local to
  // G's shop; returning, buying elsewhere or replaying the encounter cannot refill it.
  function counterOption(session,label,action){
    return {t:label,f:()=>{
      if(counterSession!==session||game()!==session.player||!session.player.inDialog||
          world()?._livingWorld!==session.visit||!nearby().some(p=>p.type==='trade'))return;
      counterSession=null;
      action();
    }};
  }
  function openGCounter(notice='') {
    if (!nearby().some(p=>p.type==='trade')) return false;
    const player=game(), visit=world()._livingWorld, shop=A.gShop(state());
    const goods=STORE_STOCK.filter(item=>Object.hasOwn(A.G_OPENING_STOCK,item.id));
    const session={player,visit}, options=[], rows=[];
    function offer(label, item, selling=false) {
      options.push(counterOption(session,label,()=>tradeAtCounter(item,selling)));
    }
    for (const item of goods) {
      const held=supplyCount(item.id), stock=shop.stock[item.id], salePrice=Math.floor(item.cost/2);
      rows.push(html(item.name)+' · '+stock+' in stock · '+held+' carried');
      if (stock>0) offer('Buy '+item.name+' — $'+item.cost,item);
      if (held>0) offer('Sell '+item.name+' — $'+salePrice,item,true);
    }
    rows.push(shop.fieldLamp?'Field Lamp installed':'Field Lamp · widens Mike’s view in dark expeditions');
    if (!shop.fieldLamp) offer('Upgrade Field Lamp — $'+fieldLampPrice,null);
    if(root.TechOpsSafehouseArmsShop)options.push(counterOption(session,'Browse standard weapons',openStandardArms));
    options.push(counterOption(session,'Open G’s workbench',openGWorkbench));
    options.push({t:'Leave the counter',f:()=>{if(counterSession===session)close();}});
    const shown=dialog('G’s Weapon Supply','Budget $'+player.budget+'<br><br>'+rows.join('<br>')+
      (notice?'<br><br>'+html(notice):''),options);
    if (shown) counterSession=session;
    return shown;
  }
  function openStandardArms(){
    const shop=root.TechOpsSafehouseArmsShop,arms=root.TechOpsSafehouseArms;
    const player=game(),entry=world()?._livingWorld,site=safehouseSite(state());
    const point=site===A.G_EPISODE?'trade':'armory';
    const available=()=>game()===player && world()?._livingWorld===entry &&
      safehouseSite(state())===site && nearby().some(p=>p.type===point);
    if(!shop||!arms||!site||!available())return false;
    // Materialize stock once for saves created before safehouses had an armory.
    if(arms.visit(player)?.site!==site && !commit(()=>true))return false;
    return shop.open({player,site,available,show:dialog,persist,onSaveFailure:failed,
      back:site===A.G_EPISODE?openGCounter:close});
  }
  function openGWorkbench(){
    if(!nearby().some(p=>p.type==='trade'))return false;
    const s=state(),session={player:game(),visit:world()._livingWorld},options=[];
    const recipes=A.G_RECIPES.map(recipe=>{
      const progress=A.gBuildStatus(s,recipe.id),total=A.G_PART_SLOTS.length;
      const parts=A.G_PART_SLOTS.map(slot=>{
        const found=progress.collected.includes(slot.id);
        const status=progress.owned?'Installed':found?'Found':'Missing';
        const hint=!progress.owned&&!found?'<small>'+html(recipe.parts[slot.id].hint)+'</small>':'';
        return '<li><strong>'+html(slot.label)+'</strong><span>'+status+'</span>'+hint+'</li>';
      });
      if(!progress.owned&&progress.collected.length===total){
        options.push(counterOption(session,'Build '+recipe.name,()=>{
          const n=world();
          const built=commit(expedition=>{
            expedition.active.x=n.x;expedition.active.y=n.y;
            return A.buildGWeapon(expedition,recipe.id);
          });
          if(built)openGWorkbench();
        }));
      }
      const status=progress.owned?'Owned':progress.collected.length+'/'+total+' parts';
      return '<section><b>'+html(recipe.name)+' · '+status+'</b><ul class="g-workbench-parts">'+parts.join('')+'</ul></section>';
    });
    options.push(counterOption(session,'Back to the counter',openGCounter));
    const shown=dialog('G’s workbench',recipes.join(''),options);
    if(shown)counterSession=session;
    return shown;
  }
  function tradeAtCounter(item,selling) {
    const player=game(), s=state(), stock=clone(A.gShop(s));
    const price=item?(selling?Math.floor(item.cost/2):item.cost):fieldLampPrice;
    if (!selling && player.budget<price) return openGCounter('Insufficient budget.');
    const balance=player.budget+(selling?price:-price);
    if (!Number.isSafeInteger(balance)) return openGCounter('The budget cannot record that trade.');
    let supplies=player.supplies, message;
    if (item) {
      const delta=selling?-1:1, held=supplyCount(item.id)+delta;
      const left=stock.stock[item.id]-delta;
      if (![held,left].every(n=>Number.isSafeInteger(n)&&n>=0)) return openGCounter('That quantity is unavailable.');
      supplies={...supplies,[item.id]:held};
      stock.stock[item.id]=left;
      message=(selling?'Sold ':'Bought ')+item.name+'.';
    } else {
      if (stock.fieldLamp) return openGCounter('The Field Lamp is already installed.');
      stock.fieldLamp=true;
      message='Field Lamp installed.';
    }
    const oldBudget=player.budget, oldSupplies=player.supplies;
    const saved=commit(expedition=>{
      expedition.gShop=stock;
      if (item) player.supplies=supplies;
      player.budget=balance;
      return true;
    });
    if (!saved) {
      player.budget=oldBudget;
      if (oldSupplies===undefined) delete player.supplies;
      else player.supplies=oldSupplies;
      return false;
    }
    const visit=world()._livingWorld;
    visit.counterPoseUntil=(visit.shopAnimationTime||0)+1.5;
    return openGCounter(message);
  }
  function showScene(){const line=A.sceneLine(state()),g=A.current(state());if(!line)return;dialog(line[0],html(line[1]),[{t:(state().active.sceneIndex||0)+1===g.lines.length?'Finish the conversation':'Continue',f:()=>action()},{t:'Pause the conversation',f:close}]);}
  function action(choice){const r=commit(s=>A.interact(s,choice));if(!r)return;if(!r.ok){dialog('CHECK THE OBSERVATION',html(r.text),[{t:'Try again',f:()=>{close();interact();}},{t:'Return to the room',f:close}]);return;}if(r.scene){showScene();return;}close();if(r.finished)completion();else if(r.advanced){world().enemies=[];spawn(world());announce();}}
  function completion(){resetInput();dialog('CHAPTER COMPLETE',html(A.episode(state().active.id).ending)+'<br><br><b>Saved.</b> You can explore the quiet aftermath or return to the expedition board.',[{t:'Stay for the aftermath',f:close},{t:'Return to expeditions',f:()=>leave(true)}]);}
  function openRoutes(){
    const s=state(),a=s.active,e=A.episode(a.id),rs=A.routes(s),atExit=world().x<210||world().x>1470;
    const text='<b>'+html(e.rooms.find(r=>r.id===a.room).name)+'</b><br>'+rs.map(r=>html(e.rooms.find(x=>x.id===r.to).name)+' — '+html(r.open?r.status:r.reason)).join('<br>')+'<br><br>Routes depend on physical access, group width, local power, and what has actually been checked.';
    const options=rs.filter(r=>r.open&&atExit).map(r=>({t:(e.remoteRooms?'Viewpoint — ':'Travel — ')+e.rooms.find(x=>x.id===r.to).name,f:()=>{const result=commit(s=>{s.active.x=Math.min(1760,world().x);return A.travel(s,r.to);});if(result){loadRoom();close();}}}));
    if(!atExit)options.push({t:'Return to a marked room exit',f:close});else options.push({t:'Stay here',f:close});return dialog('ROUTES / VERIFIED AND REPORTED',text,options);
  }
  function openJournal(){
    if(!active(world()))return openBoard();const s=state(),a=s.active,e=A.episode(a.id),g=A.current(s);
    const options=[{t:'Resume — '+(g?g.label:'quiet aftermath'),f:close},{t:'Routes and current conditions',f:openRoutes}];
    if(e.actors)options.push({t:'Switch operator — '+e.actors.find(x=>x!==a.actor),f:()=>{const r=commit(s=>A.switchActor(s));if(r){delete world()._nightCombat;if(e.remoteRooms)loadRoom();resetInput();announce();close();}}});
    if(root.openNightSupplies)options.push({t:'Supplies and store',f:()=>root.openNightSupplies()});
    options.push({t:'Save chapter and return to the street',f:()=>leave(false)});
    const knowledge=(s.knowledge[a.actor]||[]).slice(-4).map(html).join('<br><br>');
    return dialog(e.title.toUpperCase(),'<b>'+html(a.actor.toUpperCase())+' / '+html(e.chapter)+'</b><br><br>'+html(g?g.label:'Complete — the aftermath is quiet.')+'<br><br><b>This viewpoint’s record</b><br>'+knowledge,options);
  }
  function leave(board){const n=world(),restored=checkpointNight();if(!restored)return false;const r=commit(s=>A.leave(s));if(!r)return false;close();Object.keys(n).forEach(k=>delete n[k]);Object.assign(n,restored);origin=null;hideUI();resetInput();if(board)openBoard();return true;}
  function beforeStep(n){if(!active(n))return;const e=A.episode(state().active.id);n.clear=false;if(e.vehicle){n.vy=0;n.dashT=0;n.vx=Math.max(-2.6,Math.min(2.6,n.vx));} }
  function afterStep(n,dt){
    if(!active(n)||game().inDialog||game().paused||root.document.hidden)return;
    const s=state(),a=s.active,e=A.episode(a.id),hurt=n.hp<lastHP,before=clone(s);
    if(a.id===A.G_EPISODE&&a.room==='shop'){
      const visit=n._livingWorld;
      visit.shopAnimationTime=(visit.shopAnimationTime||0)+Math.max(0,Math.min(.05,dt||0));
      if(visit.approachStarted===undefined&&Math.abs(n.x+n.w/2-A.G_COUNTER_X)<265){
        visit.approachStarted=visit.shopAnimationTime;
        if(Math.abs(n.x+n.w/2-A.G_COUNTER_X)<96)visit.approachStarted-=1.2;
      }
    }
    if(e.vehicle){n.y=FLOOR-n.h;n.vy=0;n.vx=Math.max(-2.6,Math.min(2.6,n.vx));}
    const result=A.tick(s,dt,{x:n.x,y:n.y,vx:n.vx,hurt,paused:false});
    for(const enemy of n.enemies){if(enemy._livingEncounter)a.encounters[enemy._livingEncounter]={hp:Math.max(0,enemy.hp),cleared:!enemy.alive};}
    // Authored machine work cycles, not omniscient pursuit. Quiet windows and
    // raised service platforms remain available, with no random named deaths.
    if(!a.finished&&e.danger&&['horror','rescue','stealth'].includes(e.mode)){
      const h=A.cycle(s);if(h.on&&Math.abs(n.x-h.x)<50&&n.y+n.h>390&&n.ifr<=0){n.hp=Math.max(1,n.hp-6);n.ifr=55;n.vx=-4; a.holding=false;if(n.hp<=1){onDefeat();return;}}
    }
    if(before.active.holding&&!a.holding&&!result.advanced){
      n.msg='WORK PAUSED — wait for space, then interact to resume';n.msgT=now()+3500;
      if(ui)ui.querySelector('[role=status]').textContent=n.msg;
      result.changed=true;
    }
    lastHP=n.hp;saveAge+=Math.min(.05,dt||0);
    if(result.changed||saveAge>=4){saveAge=0;if(!persist()){game().meta.livingWorld=before;failed();return;}}
    if(result.advanced){n.enemies=[];spawn(n);announce();if(result.finished)completion();}
    if(ui){ui.hidden=false;const p=nearest();ui.querySelector('button').disabled=!p;ui.querySelector('button').textContent=p?'INTERACT · '+p.label:'Move to a marked point';}
  }
  function onDefeat(){if(!active(world()))return false;world().hp=Math.max(1,world().hp);resetInput();dialog('FALL BACK TO THE CHECKPOINT','The route attempt failed. Objectives and consumed supplies stay recorded. Recover at this room’s entry with emergency support.',[{t:'Recover at the room entry',f:()=>{const oldHP=world().hp;world().hp=40;const r=commit(s=>A.retry(s));if(r){loadRoom();close();}else world().hp=oldHP;}},{t:'Save and leave the expedition',f:()=>leave(false)}]);return true;}
  function input(action){if(!active(world()))return false;if(action==='punch'&&nearest()){interact();return true;}return !!A.episode(state().active.id).vehicle;}
  function ensureUI(){
    if(ui)return;
    const style=root.document.createElement('style');style.textContent='.living-world-active #see-world-linked-button{display:none!important}#living-world-controls[hidden]{display:none!important}#living-world-interact{position:absolute;left:50%;transform:translateX(-50%);bottom:150px;pointer-events:auto;min-height:44px;max-width:310px;padding:10px 15px;border:1px solid #7edbcc;border-radius:6px;background:#071b23f2;color:#e5f7f2;font:12px/1.4 monospace}#living-world-objective{position:absolute;left:12px;right:12px;max-width:520px;box-sizing:border-box;padding:9px 12px;border-left:2px solid #75cbbb;background:#071119ed;color:#e0eeeb;font:12px/1.45 monospace}#living-world-progress{height:3px;background:#75cbbb;margin-top:6px;max-width:100%}@media(max-width:559px){#living-world-interact{left:12px;transform:none;bottom:202px;width:185px;max-width:48vw}}@media(max-height:500px){#living-world-interact{bottom:70px;max-width:280px}#living-world-objective{max-width:390px;font-size:11px;padding:6px 10px}}';style.textContent+=`
      .g-fair-haven-dialogue{display:flex;align-items:flex-start;gap:14px}
      .g-fair-haven-dialogue .g-portrait{flex:0 0 84px;aspect-ratio:96/114;background-color:#252522;background-size:200% 100%;background-repeat:no-repeat;image-rendering:pixelated;box-shadow:inset 0 0 0 1px #cba57260;border-radius:2px}
      .g-workbench-parts{list-style:none;margin:6px 0 0;padding:0}
      .g-workbench-parts li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:1px 12px;padding:5px 0;border-top:1px solid #56657566}
      .g-workbench-parts span{color:#edd39b}
      .g-workbench-parts small{grid-column:1/-1;color:#c4d1d8}
      @media(max-height:500px){.g-fair-haven-dialogue .g-portrait{flex-basis:52px}}
      .fair-haven #living-world-objective{width:max-content;max-width:calc(100vw - 24px);border-color:#e7b877;background:#121923ec}
      .fair-haven #living-world-interact{border-color:#c59e62;background:#16202af5;color:#fff0d7}
      .fair-haven #living-world-interact:disabled{visibility:hidden}
      @media(min-width:560px){.fair-haven #living-world-interact{bottom:max(12px,env(safe-area-inset-bottom))}}
      @media(orientation:landscape) and (max-height:500px){
        .fair-haven #living-world-interact{left:calc(50% - 65px);transform:translateX(-50%);bottom:max(6px,env(safe-area-inset-bottom));max-width:min(28vw,calc(100vw - 558px - env(safe-area-inset-left) - env(safe-area-inset-right)));padding:4px 8px;font-size:11px}
      }
      @media(orientation:landscape) and (max-height:500px) and (max-width:729px){
        .fair-haven #living-world-interact{left:max(8px,env(safe-area-inset-left));transform:none;bottom:calc(60px + env(safe-area-inset-bottom));width:auto;max-width:42vw}
      }
    `;root.document.head.append(style);
    ui=root.document.createElement('div');ui.id='living-world-controls';ui.style.cssText='position:fixed;inset:0;z-index:35;pointer-events:none';
    const button=root.document.createElement('button');button.id='living-world-interact';button.textContent='INTERACT';button.onclick=interact;ui.append(button);
    const card=root.document.createElement('div');card.id='living-world-objective';card.innerHTML='<b></b><div class="living-world-location"></div><div id="living-world-progress"></div>';ui.append(card);
    const status=root.document.createElement('div');status.id='living-world-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.style.cssText='position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)';ui.append(status);root.document.body.append(ui);
  }
  function announce(){ensureUI();const g=A.current(state()),a=state().active;const text=a.actor.toUpperCase()+' — '+(g?g.label:'Chapter complete');ui.querySelector('[role=status]').textContent=text;world().msg=text;world().msgT=now()+2800;}
  function image(src){if(!src)return null;if(!images[src]){const im=new root.Image();im.src=src;images[src]=im;}return images[src].complete&&images[src].naturalWidth?images[src]:null;}
  function actor(ctx,n,t){
    const a=state().active,e=A.episode(a.id),x=n.x-n.cam,y=n.y,cx=x+n.w/2,feet=y+n.h;
    if(e.vehicle){ctx.fillStyle='#071219';ctx.fillRect(x-8,407,n.w+16,14);ctx.fillStyle=e.vehicle==='cradle'?'#c3d6cc':'#525d65';ctx.fillRect(x,384,n.w,24);ctx.strokeStyle='#7edde0';ctx.strokeRect(x,384,n.w,24);if(e.vehicle==='cradle'){ctx.fillStyle='#719c93';ctx.fillRect(x+12,374,45,12);ctx.fillStyle='#afe6bf';ctx.fillRect(x+50,382,4,19);}else{ctx.fillStyle='#1c303f';ctx.fillRect(x+10,373,42,13);}for(const xx of [x+10,x+n.w-13]){ctx.fillStyle='#080c13';ctx.fillRect(xx,416,12,12);ctx.fillStyle='#768494';ctx.fillRect(xx+4,420,4,4);}return;}
    if(a.actor==='iona'&&root.TechOpsIonaNightwalker&&root.TechOpsIonaNightwalker.draw(ctx,n,x,y,t,75))return;
    if(a.actor==='mike'&&root.drawNightPlayerAtlas&&root.drawNightPlayerAtlas(ctx,n,x,y,t))return;
    if(['katrin','manchez'].includes(a.actor)&&root.TechOpsArtHandoff&&root.TechOpsArtHandoff.drawActor(ctx,a.actor==='katrin'?'kat':'man',n,cx,feet,65,t))return;
    if(a.actor==='k'){const atlas=root.K_ACTION,im=atlas&&image(atlas.src);if(im){const frame=atlas.frames[Math.abs(n.vx)>.2?'action'+Math.floor(t/120)%4:'action28'],w=68*atlas.cell/atlas.cellH;ctx.save();ctx.translate(cx,feet);if(n.face<0)ctx.scale(-1,1);ctx.drawImage(im,frame[0]*atlas.cell,frame[1]*atlas.cellH,atlas.cell,atlas.cellH,-w/2,-68,w,68);ctx.restore();return;}}
    if(a.actor==='felicia'){let src;try{src=typeof TO_FELICIA!=='undefined'?TO_FELICIA:null;}catch(_){}const im=image(src);if(im){ctx.save();if(n.face<0){ctx.translate(cx,0);ctx.scale(-1,1);}ctx.drawImage(im,128,0,128,128,n.face<0?-37:cx-37,feet-74,74,74);ctx.restore();return;}}
    // Keep identity explicit if an existing atlas has not decoded. This is a
    // loading marker, never a different cast member substituted as the actor.
    ctx.fillStyle='#98e3d6';ctx.fillRect(cx-5,feet-20,10,20);ctx.font='11px monospace';ctx.textAlign='center';ctx.fillText(a.actor.toUpperCase(),cx,feet-30);
  }
  function backdrop(ctx,n,W,H,t){
    const a=state().active,e=A.episode(a.id),r=e.rooms.find(r=>r.id===a.room),quiet=['home','studio','shelter'].includes(r.theme),quarter=r.theme.startsWith('quarter'),accent=quiet?'#dfb577':quarter?'#a4c39b':r.theme==='prison'?'#b88695':'#64c7cd';
    ctx.fillStyle=quiet?'#142124':'#071019';ctx.fillRect(0,0,W,H);ctx.imageSmoothingEnabled=false;
    const src=quiet?'assets/visual-combat/home.webp':r.theme==='pier'?'assets/visual-combat/longwharf.webp':r.theme==='garage'?'assets/visual-combat/waldo.webp':!quarter&&r.theme!=='prison'?'assets/visual-combat/industrial.webp':null;
    const im=image(src);if(im){ctx.save();ctx.globalAlpha=.25;ctx.drawImage(im,-n.cam*.12,70,Math.max(W+220,im.naturalWidth*.5),420);ctx.restore();}
    for(let i=0;i<14;i++){const x=i*155-n.cam*.45;ctx.fillStyle=quiet?'#263a38':'#15222b';ctx.fillRect(x,140+(i%3)*18,130,290);ctx.strokeStyle=accent+'44';ctx.strokeRect(x+10,174,106,160);for(let j=0;j<4;j++){ctx.fillStyle=(i+j)%3?'#263b43':accent+'66';ctx.fillRect(x+20+(j%2)*42,190+Math.floor(j/2)*45,26,22);}}
    ctx.fillStyle=quiet?'#644e3b':'#25343a';ctx.fillRect(0,FLOOR,W,H-FLOOR);ctx.fillStyle=accent;ctx.fillRect(0,FLOOR,W,3);
    for(let x=-n.cam%100;x<W;x+=100){ctx.fillStyle='#0b131c';ctx.fillRect(x,FLOOR+30,60,3);}
    if(['factory','service','darkfactory','annex','hangar','dock','prison'].includes(r.theme)){for(let i=0;i<8;i++){const x=i*235-n.cam;ctx.fillStyle='#263d46';ctx.fillRect(x,115,10,315);ctx.fillStyle='#62727a';ctx.fillRect(x+2,115,2,315);ctx.fillStyle='#c89e5e';ctx.fillRect(x,132,150,5);}ctx.strokeStyle='#688d92';ctx.lineWidth=6;ctx.beginPath();ctx.moveTo(-n.cam,220);ctx.lineTo(1800-n.cam,220);ctx.stroke();}
    if(r.theme==='pier'){ctx.fillStyle='#0c303d';ctx.fillRect(0,300,W,115);for(let i=0;i<12;i++){ctx.fillStyle='#285b67';ctx.fillRect((i*110+t*.005)%W,330+(i%3)*20,50,2);}const x=900-n.cam;ctx.fillStyle='#bd8d4d';ctx.fillRect(x,150,20,280);ctx.fillRect(x-120,150,250,13);ctx.strokeStyle='#aeaa8a';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+120,160);ctx.lineTo(x+120,350);ctx.stroke();}
    if(r.theme==='roof'){
      ctx.fillStyle='#0a172a';ctx.fillRect(0,145,W,285);
      for(let i=0;i<30;i++){ctx.fillStyle=i%3?'#63778c':'#adcbd1';ctx.fillRect((i*97+31)%W,155+(i*29)%100,2,2);}
      for(let i=0;i<16;i++){const x=i*130-n.cam*.25,h=70+(i*37)%90;ctx.fillStyle='#192b3e';ctx.fillRect(x,430-h,100,h);ctx.fillStyle='#61796c';ctx.fillRect(x+25,447-h,5,6);}
      const x=900-n.cam;ctx.strokeStyle='#98bec5';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,280);ctx.lineTo(x,180);ctx.moveTo(x-30,200);ctx.lineTo(x+30,200);ctx.moveTo(x-20,215);ctx.lineTo(x+20,215);ctx.stroke();ctx.fillStyle='#d9bd75';ctx.fillRect(x-3,176,6,6);
    }
    if(r.theme==='prison'){
      ctx.fillStyle='#282330';ctx.fillRect(0,165,W,265);
      for(let i=0;i<8;i++){const x=i*240-n.cam;ctx.fillStyle='#0b111a';ctx.fillRect(x,235,120,195);ctx.strokeStyle='#66616e';ctx.lineWidth=5;for(let j=0;j<5;j++){ctx.beginPath();ctx.moveTo(x+12+j*24,235);ctx.lineTo(x+12+j*24,430);ctx.stroke();}ctx.fillStyle='#997586';ctx.fillRect(x,215,120,8);}
      ctx.fillStyle='#cec1ca';ctx.font='bold 20px monospace';ctx.fillText(r.id==='cell118'?'118':r.id==='cell1984'?'1984':'VENT JUNCTION',780-n.cam,200);
    }
    if(r.theme==='darkfactory'){
      for(let i=0;i<7;i++){const x=i*255+40-n.cam;ctx.fillStyle='#111b28';ctx.fillRect(x,240,130,185);ctx.strokeStyle='#547076';ctx.strokeRect(x,240,130,185);for(let j=0;j<5;j++){ctx.fillStyle='#293c49';ctx.fillRect(x+10,250+j*30,110,22);ctx.fillStyle=e.id==='factory_return'&&j%2?'#bd795e':'#8eac80';ctx.fillRect(x+100,257+j*30,8,6);}if(e.id==='factory_return'){ctx.strokeStyle='#aa8b66';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+120,240);ctx.lineTo(x+145,375);ctx.lineTo(x+200,420);ctx.stroke();}}
    }
    if(r.theme==='dock'){
      ctx.fillStyle='#344e51';ctx.fillRect(250-n.cam,200,260,215);ctx.fillStyle='#12242e';ctx.fillRect(275-n.cam,230,210,185);ctx.fillStyle='#91c7a7';ctx.fillRect(290-n.cam,211,180,7);
      for(let i=0;i<8;i++){const x=i*210+50-n.cam;ctx.fillStyle='#7caa98';ctx.beginPath();ctx.moveTo(x,449);ctx.lineTo(x+38,449);ctx.lineTo(x+38,442);ctx.lineTo(x+56,455);ctx.lineTo(x+38,468);ctx.lineTo(x+38,461);ctx.lineTo(x,461);ctx.fill();}
    }
    if(r.theme==='garage'||r.theme==='hangar'){
      for(const x of [640-n.cam,1140-n.cam]){ctx.fillStyle='#8c7959';ctx.fillRect(x,352,180,12);ctx.fillStyle='#344c51';ctx.fillRect(x+12,364,8,66);ctx.fillRect(x+158,364,8,66);ctx.fillStyle='#151f29';ctx.fillRect(x+60,312,65,40);ctx.fillStyle='#80b9a5';ctx.fillRect(x+67,319,51,24);ctx.fillStyle='#b2bec1';ctx.fillRect(x+16,344,30,6);}
    }
    if(quarter){for(let i=0;i<5;i++){const x=i*390-n.cam;ctx.fillStyle=r.theme==='quarter_ruin'?'#363a33':'#70513d';ctx.fillRect(x,250,280,180);ctx.fillStyle='#122525';ctx.fillRect(x+115,320,55,110);ctx.fillStyle=accent;ctx.fillRect(x+105,300,75,8);if(r.theme==='quarter_ruin'){ctx.fillStyle='#77716a';ctx.fillRect(x+30,405,65,25);ctx.fillRect(x+170,393,80,37);}}}
    if(quiet){const x=550-n.cam;ctx.fillStyle='#746d54';ctx.fillRect(x,355,230,60);ctx.fillStyle='#a8a285';ctx.fillRect(x+12,350,205,20);ctx.fillStyle='#ad8863';ctx.fillRect(x+320,385,95,9);ctx.fillRect(x+330,394,5,36);ctx.fillRect(x+400,394,5,36);if(e.id==='home'&&state().flags.two_cups){ctx.fillStyle='#bbddd2';ctx.fillRect(x+341,369,11,16);ctx.fillRect(x+368,369,11,16);}}
    if(e.id==='home'&&r.id==='porch'&&state().flags.separate_record){ctx.fillStyle='#dab87e';ctx.fillRect(490-n.cam,245,80,40);ctx.fillStyle='#1c2a27';ctx.font='bold 20px monospace';ctx.fillText('K',520-n.cam,273);}
    if(e.id==='home'&&r.id==='garage'&&state().flags.soundcheck){for(let i=0;i<4;i++){ctx.fillStyle=Math.floor(t/500)%4===i?'#e4c886':'#466466';ctx.fillRect(920+i*22-n.cam,280,14,14);}}
    if(e.id==='service_ring'&&r.id==='bay'&&state().flags.ordinary_delivery){ctx.fillStyle='#b9d9b2';ctx.font='13px monospace';ctx.fillText('RECEIVER: IN USE',650-n.cam,290);}
    if(e.id==='fracture'&&r.id==='shelter'&&state().flags.shelter_contact){ctx.fillStyle='#b9d9b2';ctx.font='12px monospace';ctx.fillText('FAMILIAR CALLBACK / VERIFY THE PERSON HERE',430-n.cam,285);}
    for(const p of n.platforms){ctx.fillStyle='#294751';ctx.fillRect(p.x-n.cam,p.y,p.w,14);ctx.fillStyle=accent;ctx.fillRect(p.x-n.cam,p.y,p.w,2);ctx.fillStyle='#263940';ctx.fillRect(p.x+8-n.cam,p.y+14,7,FLOOR-p.y-14);}
    ctx.textAlign='left';ctx.fillStyle=accent;ctx.font='bold 15px monospace';ctx.fillText(r.detail,220-n.cam,140);
    for(const x of [70,1640]){ctx.fillStyle='#16322d';ctx.fillRect(x-n.cam,332,65,98);ctx.strokeStyle='#76b59b';ctx.strokeRect(x-n.cam,332,65,98);ctx.font='11px monospace';ctx.fillStyle='#b3e1cb';ctx.fillText('ROUTES',x-n.cam+8,355);}
    return accent;
  }
  function marker(ctx,x,y,label,color,kind){ctx.save();ctx.fillStyle='#07151bef';ctx.fillRect(x-22,y-38,44,38);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.strokeRect(x-22,y-38,44,38);ctx.fillStyle=color;ctx.font='bold 17px monospace';ctx.textAlign='center';ctx.fillText(kind==='side'?'◇':'!',x,y-13);ctx.font='11px monospace';ctx.fillText(label,x,y-52);ctx.restore();}
  function contactShadow(ctx,x,radius){
    ctx.fillStyle='#090b1870';
    ctx.beginPath();ctx.ellipse(x,FLOOR+1,radius,radius*.19,0,0,2*Math.PI);ctx.fill();
    ctx.fillStyle='#08091560';
    ctx.beginPath();ctx.ellipse(x,FLOOR,radius*.6,radius*.1,0,0,2*Math.PI);ctx.fill();
  }
  function drawPartCase(ctx,point,cam,figureScale){
    const x=Math.round(point.x-cam),scale=Math.min(2,figureScale);
    contactShadow(ctx,x,24*scale);
    ctx.save();ctx.translate(x,FLOOR);ctx.scale(scale,scale);
    ctx.fillStyle='#141a21';ctx.fillRect(-21,-21,42,21);
    ctx.fillStyle='#4a626b';ctx.fillRect(-20,-20,40,5);
    ctx.fillStyle='#96aaa2';ctx.fillRect(-18,-20,36,1);
    ctx.fillStyle='#30404b';ctx.fillRect(-20,-13,40,11);
    for(const end of [-18,16]){
      ctx.fillStyle='#87938c';ctx.fillRect(end,-19,2,16);
      ctx.fillStyle='#e8ba72';ctx.fillRect(end-1,-15,4,4);
    }
    // Stencilled G on the brass tag, with a stamped inventory strip beside it.
    ctx.fillStyle='#dfbf85';ctx.fillRect(-12,-12,24,9);
    ctx.fillStyle='#27262b';ctx.fillRect(-10,-11,6,1);ctx.fillRect(-10,-10,1,5);
    ctx.fillRect(-10,-5,6,1);ctx.fillRect(-5,-8,1,3);ctx.fillRect(-7,-8,3,1);
    ctx.fillRect(-1,-10,10,1);ctx.fillRect(-1,-7,6,1);ctx.restore();
  }
  function drawGCounter(ctx,n,figureScale){
    const visit=n._livingWorld,clock=visit.shopAnimationTime||0;
    const reduced=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const elapsed=visit.approachStarted===undefined?0:Math.max(0,clock-visit.approachStarted);
    const working=!!counterSession||clock<(visit.counterPoseUntil||0);
    const progress=reduced||working?1:Math.min(1,elapsed/1.2);
    const counterX=fairHavenRooms.shop.worldX-n.cam;
    const clerkX=counterX-70*(1-progress);
    const sheet=image(gAtlas);
    if(!sheet)return;
    const scale=.75*figureScale;
    // The separate till and staffed pose share this foot pivot, including during the approach.
    function cell(index,x){
      ctx.drawImage(sheet,index*160,0,160,112,Math.round(x-42*scale),Math.round(FLOOR-110*scale),160*scale,112*scale);
    }
    contactShadow(ctx,counterX+64*scale,44*scale);
    contactShadow(ctx,clerkX,17*figureScale);
    if(working)cell(5,counterX);
    else{
      cell(6,counterX);
      const frame=progress>0&&progress<1?[1,2,3,2][Math.floor(elapsed/.14)%4]:0;
      cell(frame,clerkX);
    }
  }
  function drawFairHaven(ctx,n,W,H,t,room){
    const art=fairHavenRooms[room],portrait=W/H<.82;
    const plate=image(fairHavenSource(art,portrait));
    const ground=Math.round(H*(portrait?.665:.77)),floor=portrait?.665:art.floor;
    const focus=portrait?(room==='yard'?.61:.5):art.focusX;
    const overscan=portrait?1.04:W/H>1.9?1.08:1.24;
    // Project the near walk line to the actors' feet. A uniform scale keeps doors,
    // figures and work surfaces in proportion while the camera pans within the plate.
    const artScale=plate?Math.max(W*overscan/plate.naturalWidth,ground/(floor*plate.naturalHeight),
      (H-ground)/((1-floor)*plate.naturalHeight)):0;
    const paintedHeight=plate?plate.naturalHeight*artScale:H;
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle='#131b26';ctx.fillRect(0,0,W,H);
    const width=plate?plate.naturalWidth*artScale:W;
    // Frame the walk-up and the painted landmark in the same coordinate system.
    // The extra lead at the shop leaves room on the right for the separate till.
    const focalScreen=Math.max(W-width+width*focus,Math.min(width*focus,W*(portrait&&room==='shop'?.44:.49)));
    const lead=room==='shop'?66:0;
    const camera=Math.max(0,Math.min(Math.max(0,1800-W),n.x+n.w/2+lead-focalScreen));
    if(plate){
      const left=Math.max(W-width,Math.min(0,art.worldX-camera-width*focus));
      ctx.drawImage(plate,Math.floor(left),Math.floor(ground-paintedHeight*floor),Math.ceil(width)+1,Math.ceil(paintedHeight)+1);
    }
    ctx.translate(n.cam-camera,ground-FLOOR);
    const figureHeight=paintedHeight*(portrait?.205:art.figureHeight);
    const figureScale=figureHeight/75;
    for(const point of availablePartCases(state()))drawPartCase(ctx,point,n.cam,figureScale);
    if(room==='shop')drawGCounter(ctx,n,figureScale);
    const x=n.x+n.w/2-n.cam;
    // A jumping actor keeps a grounded shadow; the silhouette still follows Night physics.
    contactShadow(ctx,x,19*figureScale*Math.max(.45,1-(FLOOR-n.y-n.h)/260));
    ctx.save();
    ctx.translate(x,n.y+n.h);ctx.scale(figureScale,figureScale);ctx.translate(-x,-n.y-n.h);
    actor(ctx,n,t);
    ctx.restore();
    if(root.TechOpsNightCombat)root.TechOpsNightCombat.draw(ctx,n);
    ctx.restore();
    return art.accent;
  }
  function drawWorld(ctx,n,W,H,t,s,a,e,g){
    const accent=backdrop(ctx,n,W,H,t);
    if(['horror','rescue','stealth'].includes(e.mode)&&!a.finished){
      const lamp=a.actor==='mike'&&!e.vehicle&&s.gShop?.fieldLamp;
      const light=ctx.createRadialGradient(n.x-n.cam+n.w/2,n.y+10,lamp?135:80,n.x-n.cam+n.w/2,n.y+10,lamp?445:360);
      light.addColorStop(0,'#02071100');light.addColorStop(1,'#02071199');ctx.fillStyle=light;ctx.fillRect(0,145,W,H-145);
    }
    if(safehouseSite(s)==='moving_safehouse'){
      marker(ctx,safehouseCounters.moving_safehouse.x-n.cam,FLOOR,'Standard weapons','#dfbd83','side');
    }
    if(g&&g.room===a.room)marker(ctx,g.x-n.cam,g.y+17,g.label,accent,'goal');
    for(const q of D.sidequests)if(A.sideLocation(s,q).episode===a.id&&A.sideLocation(s,q).room===a.room&&(s.side[q.id]||0)<q.steps.length)marker(ctx,sideX(q,s)-n.cam,FLOOR,q.title,'#dfbd83','side');
    if(a.escort&&a.escort.room===a.room){const x=a.escort.x-n.cam;ctx.fillStyle='#98b7ac';ctx.fillRect(x,386,20,44);ctx.fillStyle='#f0d49e';ctx.fillRect(x+3,374,14,15);ctx.fillStyle='#dbf2e7';ctx.font='11px monospace';ctx.textAlign='center';ctx.fillText(a.escort.name,x+10,365);}
    if(!a.finished&&e.danger&&['horror','rescue','stealth'].includes(e.mode)){const h=A.cycle(s),x=h.x-n.cam;ctx.fillStyle=h.on?'#dba16a':'#435657';ctx.fillRect(x-30,355,60,68);ctx.fillStyle='#172731';ctx.fillRect(x-14,369,28,30);ctx.strokeStyle=h.on||h.warning?'#ffbb72':'#8caaa7';ctx.strokeRect(x-30,355,60,68);ctx.font='11px monospace';ctx.textAlign='center';ctx.fillStyle='#ebd7bd';ctx.fillText(h.on?'WORK CYCLE / KEEP CLEAR':h.warning?'WORK CYCLE / STARTING':'WORK CYCLE / PAUSED',x,340);}
    for(const enemy of n.enemies||[]){if(!enemy.alive)continue;if(root.drawNightEnemyAtlas)root.drawNightEnemyAtlas(ctx,enemy,enemy.x-n.cam,t);ctx.fillStyle='#8b69aa';ctx.fillRect(enemy.x-n.cam,enemy.y-9,30*enemy.hp/enemy.maxHp,4);if(enemy.windup>8){ctx.fillStyle='#ffd596';ctx.font='bold 20px monospace';ctx.fillText('!',enemy.x-n.cam,enemy.y-18);}}
    actor(ctx,n,t);if(root.TechOpsNightCombat)root.TechOpsNightCombat.draw(ctx,n);
    return accent;
  }
  function drawScene(ctx,n,W,H,t){
    if(!active(n))return false;
    const s=state(),a=s.active,e=A.episode(a.id),g=A.current(s),inFairHaven=a.id===A.G_EPISODE;
    const accent=inFairHaven?drawFairHaven(ctx,n,W,H,t,a.room):drawWorld(ctx,n,W,H,t,s,a,e,g);
    const hud=root.TechOpsRuntimeHud;if(hud)hud.drawNight(ctx,n,{district:{name:e.title,streets:1,accent,danger:e.danger},safehouseBudget:inFairHaven?(Number(game().budget)||0):undefined,clock:a.actor.toUpperCase(),status:a.finished?'QUIET AFTERMATH':e.mode.toUpperCase(),now:t});
    if(ui){
      ui.hidden=!!game().inDialog||!!game().paused;ui.classList.toggle('fair-haven',inFairHaven);root.document.body.classList.add('living-world-active');
      const p=nearest(),button=ui.querySelector('button');button.disabled=!p;button.textContent=p?'INTERACT · '+p.label:'Move to a marked point';
      const card=ui.querySelector('#living-world-objective'),receipt=root.__techOpsNightHudEvidence;
      card.style.top=((receipt&&receipt.bottom||100)+8)+'px';
      card.querySelector('b').textContent=Math.min(a.step+1,e.goals.length)+' / '+e.goals.length+' · '+(g?g.label:'Quiet aftermath');
      const location=card.querySelector('.living-world-location');
      const target=g&&e.rooms.find(r=>r.id===g.room);
      location.hidden=false;
      if(inFairHaven&&g){
        const direction=n.x+n.w/2<g.x?'right':'left';
        location.hidden=a.room===g.room&&Math.abs(n.x+n.w/2-g.x)<90;
        location.textContent=a.room===g.room?'Walk '+direction+' to the '+fairHavenRooms[g.room].landmark+'.':'Walk to either end for a route to '+target.name+'.';
      }else if(inFairHaven){
        location.textContent='Trade at the counter. Walk to either end for routes.';
      }else{
        location.textContent=a.escort&&Math.abs(a.escort.x-n.x)>240?a.escort.name+' is waiting behind. Return and stay close.':g?'Next: '+target.name:'Optional moments remain. C opens the field journal.';
      }
      const progress=card.querySelector('#living-world-progress');progress.hidden=!(a.holding&&g);progress.style.width=a.holding&&g?Math.min(100,a.hold/A.holdSeconds(s,g)*100)+'%':'0%';
    }
    return true;
  }
  function hideUI(){if(ui)ui.hidden=true;if(root.document)root.document.body.classList.remove('living-world-active');}
  root.TechOpsLivingWorldRuntime={VERSION:2,active,viewpoint,openBoard,openJournal,openRoutes,enter,interact,nearest,input,beforeStep,afterStep,drawScene,checkpointNight,onDefeat,hideUI,leave,health:()=>({active:active(world()),saveError,chapter:game()&&game().meta.livingWorld.active.id})};
})(typeof globalThis!=='undefined'?globalThis:this);
