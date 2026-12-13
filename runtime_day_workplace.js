/* Workplace expansion UI and checkpoint transactions. Loaded only on demand.
 * The Day dialogue, floor routes, field cases and game save retain ownership.
 * This module never resolves an authored campaign ticket or starts a timer. */
(function(root){
  'use strict';
  var current=null,serial=0,loading=null,returnFocus=null;
  var ASSET_ACTIONS=['checkout','return','inspect','reconcile','retire','replace','order','receive','mark_repair','repair_asset'];
  function gs(){try{return typeof S!=='undefined'?S:root.S;}catch(_){return null;}}
  function model(){return root.TechOpsDayWorkplaceModel;}
  function field(){return root.TechOpsDayExperience;}
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function copy(value){return JSON.parse(JSON.stringify(value));}
  function time(clock){return String(Math.floor(clock/60)).padStart(2,'0')+':'+String(clock%60).padStart(2,'0');}
  function record(){var s=gs();return s.meta.workplace||model().create(s.day);}
  function day(){var s=gs();return !!(s&&s.map&&!s.nightMode&&!s.inBattle&&!s.gameOver&&!(s.meta&&s.meta._standaloneMode)&&(!s.room||field().sideDeskNearby()));}
  function unlocked(){return day()&&root.TechOpsCampaign.load(root.localStorage).flags.day_work_unlocked;}
  function context(){
    var s=gs(),campaign=root.TechOpsCampaign.load(root.localStorage),priority=Infinity;
    ['shipping_cannot_print','plating_workstation_down'].forEach(function(id){if(!campaign.tickets[id])priority=Math.min(priority,2);});
    (s.tickets||[]).forEach(function(ticket){if(!ticket.done&&!ticket.ambient&&ticket.critical)priority=1;});
    var room=null;
    Object.keys(model().ROOMS).forEach(function(id){if(!s.room&&root.TechOpsDayWorld.at(model().ROOMS[id].stationId))room=id;});
    return {day:s.day,clock:s.clock,budget:s.budget,fieldCases:s.meta.dayCases||{},urgentLocalPriority:priority,atDesk:field().desktopNearby(),atRack:!s.room&&root.TechOpsDayWorld.at("west_rack"),atRoom:room};
  }
  function loadScript(file,symbol){
    if(root[symbol])return Promise.resolve(root[symbol]);
    return new Promise(function(resolve,reject){
      var script=root.document.createElement('script');script.src=file+'?v=20261212-day-unified-r1';
      script.onload=function(){if(root[symbol])resolve(root[symbol]);else fail();};
      function fail(){script.remove();reject(new Error('Workplace tools could not load. Retry the board.'));}
      script.onerror=fail;root.document.head.appendChild(script);
    });
  }
  function load(){
    if(loading)return loading;
    loading=Promise.all([loadScript('runtime_day_workplace_cases.js','TechOpsDayWorkplaceCases'),loadScript('runtime_day_workplace_model.js','TechOpsDayWorkplaceModel'),loadScript('runtime_day_incidents.js','TechOpsDayIncidents'),
      loadScript('runtime_day_west.js','TechOpsWestView'),loadScript('runtime_day_patchbay.js','TechOpsPatchBay')]).then(function(){
      root.TechOpsDayCases.register(root.TechOpsDayWorkplaceCases.CASES);
      root.TechOpsDayWorld.registerStations(root.TechOpsDayWorkplaceCases.STATIONS);
      return root.TechOpsDayWorkplace;
    }).catch(function(error){loading=null;throw error;});
    return loading;
  }
  function theme(){
    var doc=root.document;
    if(!doc.getElementById('day-patchbay-theme')){
      var sheet=doc.createElement('link');sheet.id='day-patchbay-theme';sheet.rel='stylesheet';sheet.href='runtime_day_patchbay.css?v=20261212-day-unified-r1';
      sheet.onerror=()=>sheet.remove();doc.head.appendChild(sheet);
    }
    if(doc.getElementById('day-workplace-theme'))return;
    var link=doc.createElement('link');link.id='day-workplace-theme';link.rel='stylesheet';link.href='runtime_day_workplace.css?v=20261212-day-unified-r1';
    link.onerror=function(){link.remove();};doc.head.appendChild(link);
  }
  function valid(owner){var s=gs();return !!(owner&&current===owner&&owner.token===serial&&s===owner.state&&s.day===owner.day&&s.map===owner.map&&s.inDialog&&unlocked());}
  function release(){
    if(current&&root.document)root.document.getElementById('dialogue').removeAttribute('aria-label');
    serial++;current=null;
    if(root.document){root.document.getElementById('dialogue').classList.remove('day-workplace-mode');root.document.body.classList.remove('day-workplace-open');}
  }
  function close(){var focus=returnFocus;release();root.closeDlg();if(focus&&focus.isConnected&&focus.focus)focus.focus();returnFocus=null;}
  function open(tab,selected){
    if(!unlocked()||!model()||!root.TechOpsDayWorkplaceCases)return false;
    theme();root.TechOpsDayWorld.ensureWorld();
    var previous=returnFocus||root.document.activeElement;
    root.dlg('WORKPLACE OPERATIONS','',[]);
    returnFocus=previous;
    var s=gs();current={token:++serial,state:s,day:s.day,map:s.map,tab:tab||'overview',selected:selected||null,notice:'',error:false};
    root.document.getElementById('dialogue').classList.add('day-workplace-mode');root.document.getElementById('dialogue').setAttribute('aria-label','Workplace operations');root.document.body.classList.add('day-workplace-open');
    s.dayInteraction='workplace';render();return true;
  }
  function button(label,action,value,attrs){return '<button type="button" data-workplace-action="'+action+'"'+(value?' data-value="'+esc(value)+'"':'')+(attrs||'')+'>'+esc(label)+'</button>';}
  function metric(label,value){return '<div><strong>'+esc(value)+'</strong><span>'+esc(label)+'</span></div>';}
  function route(label,id){return button(label,'route',id);}
  function header(title,description){return '<header class="workplace-section-heading"><h2 tabindex="-1" data-workplace-heading>'+esc(title)+'</h2><p>'+esc(description)+'</p></header>';}
  function stockSummary(summary){return Object.keys(summary.stock).map(function(id){return model().CATALOG[id].label+': '+summary.stock[id];}).join(' · ');}
  function releaseSummary(r){
    var states={inspect:'Compare both reports',diagnose:'Choose a cause',authorize:'Awaiting release owner',repair:'Approved · resume at Mike’s desk',technical:'Check published copy',requester:'Check both workflows',complete:'Both teams verified'};
    var count=Number(r.qualityVerified)+Number(r.assemblyVerified);
    return '<div class="release-summary"><div><small>DT-214 &nbsp; / &nbsp; Quality + Assembly</small><h3>'+esc(r.definition.title)+'</h3><span>'+esc(states[r.phase])+' · '+count+'/2 verified</span></div>'+button(r.phase==='complete'?'Review incident':'Open linked reports','tab','release')+'</div>';
  }
  // The diagram exposes only readings already collected in this work order.
  function publicationPath(r){
    var seen=id=>r.evidence.includes(id);
    function node(kind,name,value,tone){
      return '<div class="chain-node" data-state="'+tone+'"><i class="chain-'+kind+'" aria-hidden="true"></i><span>'+name+'</span><b>'+value+'</b></div>';
    }
    var vault=seen('source'),queue=seen('queue'),mirror=seen('mirror');
    return '<div class="release-map" aria-label="Drawing distribution">'+
      '<div class="release-path">'+
      node('vault','Vault',vault?'C · approved':'Unchecked',vault?'ok':'')+
      node('queue','Publisher',r.fixApplied?'418 · sent':queue?'Paused':'Unchecked',r.fixApplied?'ok':queue?'wait':'')+
      node('vault','Mirror',r.technicalVerified?'C · match':r.fixApplied?'Retest':mirror?'B · served':'Unchecked',r.technicalVerified?'ok':mirror?'wait':'')+'</div>'+
      '<div class="release-branch" data-linked="'+seen('network')+'">'+
      node('screen','Quality',r.qualityVerified?'C · signed':r.technicalVerified?'Ask user':'B · reported',r.qualityVerified?'ok':'wait')+
      node('screen','Assembly',r.assemblyVerified?'C · usable':r.refreshed?'Reopened':r.assemblyStale?'B · open':r.technicalVerified?'Ask user':'B · reported',r.assemblyVerified?'ok':'wait')+'</div></div>';
  }
  function releaseView(r,ctx){
    var def=r.definition,stage=r.phase,steps=def.steps;
    function task(action,value,label,disabled){
      var step=steps[action];
      return button((label||step.label)+' · '+step.minutes+' min',action,value,disabled?' disabled':'');
    }
    function report(who,text,verified){
      return '<div class="release-caller" data-done="'+verified+'"><b>'+who+(verified?' · verified':'')+'</b>'+esc(text)+'</div>';
    }
    var notes=def.evidence.filter(e=>r.evidence.includes(e.id)).map(e=>'<li><b>'+esc(e.label)+'</b> '+esc(e.text)+'</li>').join('');
    var decisions=def.hypotheses.filter(h=>r.ruledOut.includes(h.id)||r.hypothesis===h.id).map(h=>'<li><b>'+esc(h.label)+'</b> '+esc(h.reason)+'</li>').join('');
    var actions='',title='';
    if(stage==='inspect'){
      title='Trace the drawing';
      actions=def.evidence.filter(e=>!r.evidence.includes(e.id)).map(e=>task('release_observe',e.id,e.label)).join('');
    }else if(stage==='diagnose'){
      title='What explains both reports?';
      actions=def.hypotheses.map(h=>task('release_hypothesis',h.id,h.label,r.ruledOut.includes(h.id))).join('');
    }else if(stage==='authorize'){
      title='Confirm the change window';
      actions=task('release_authorize');
    }else if(stage==='repair'){
      title='Change approved';
      actions=ctx.atDesk?task('release_repair'):'<p>Use Mike’s workstation. In Workplace operations, open Linked reports.</p>'+route('Show route · Mike’s workstation','mike_desk');
    }else if(stage==='technical'){
      title='Verify the published revision';
      actions=task('release_technical');
    }else if(stage==='requester'){
      title='Check the work with each team';
      if(!r.qualityVerified)actions+=task('release_quality');
      if(!r.assemblyVerified)actions+=task(r.assemblyStale?'release_refresh':'release_assembly');
    }else{
      title='Both teams verified revision C';
      actions='<p>Quality signed off the drawing. Assembly kept its notes and can use the updated traveler.</p>'+button('Review shift report','tab','report');
    }
    var latest=r.authorized&&!r.technicalVerified?steps[r.fixApplied?'release_repair':'release_authorize'].text:'';
    var update=current.notice||latest;
    var result=update?'<p class="workplace-feedback" data-error="'+current.error+'" role="status">'+esc(update)+'</p>':'';
    return '<section class="release-case" data-phase="'+stage+'"><div class="release-heading"><div><small>DT-214 &nbsp; / &nbsp; Linked reports</small><h2 tabindex="-1" data-workplace-heading>'+esc(def.title)+'</h2></div><b>'+(Number(r.qualityVerified)+Number(r.assemblyVerified))+' / 2 verified</b></div>'+
      '<div class="release-layout"><div class="release-context">'+publicationPath(r)+
      report('Quality',r.qualityVerified?steps.release_quality.text.replace(/^[^·]+· /,''):def.quality,r.qualityVerified)+
      report('Assembly',r.assemblyVerified?steps.release_assembly.text.replace(/^[^·]+· /,''):r.assemblyStale?steps.release_assembly.stale.replace(/^[^·]+· /,''):r.refreshed?'Notes saved. The traveler is open again.':def.assembly,r.assemblyVerified)+'</div>'+
      '<div class="release-work"><div class="release-actions">'+result+'<h3>'+esc(title)+'</h3>'+actions+'</div>'+
      '<section class="release-findings"><small>'+(stage==='inspect'||stage==='diagnose'?'Observations':'Before the change')+' &nbsp; / &nbsp; '+r.evidence.length+' of '+def.evidence.length+'</small>'+
      (notes?'<ol>'+notes+decisions+'</ol>':'<p>Read what each team sees, then compare it with the release notice.</p>')+'</section></div></div></section>';
  }
  function overview(data,ctx){
    var done=Object.keys(ctx.fieldCases).filter(function(id){return tracksField(id)&&ctx.fieldCases[id].phase==='complete';}).length;
    return '<p class="workplace-note workplace-priority" data-workplace-priority="'+(Number.isFinite(ctx.urgentLocalPriority)?ctx.urgentLocalPriority:'clear')+'"><strong>Current office priority</strong> '+esc(ctx.urgentLocalPriority===1?'A critical office incident is open.':ctx.urgentLocalPriority===2?'The main Shipping or Plating work is still open at priority 2.':'No higher-priority office incident is waiting.')+'</p>'+releaseSummary(data.release)+
      '<div class="workplace-metrics">'+metric('rooms ready today',data.rooms.filter(function(r){return r.ready;}).length+' / 2')+metric('field jobs verified',done+' / 9')+metric('remote fixes verified',data.remoteResolved+' / 2')+metric('available assets',data.assets.filter(function(a){return a.status==='available';}).length)+'</div>'+
      '<div class="workplace-grid"><article><h3>Conference and shared spaces</h3><p>Inspect room devices, repair the supported fault, then check a call with another office.</p>'+button('Open room readiness','tab','rooms')+button('Open field service calls','tab','field')+'</article><article><h3>Hardware operations</h3><p>Issue a spare, receive a delivery, verify a tag, or retire a failed device. Available stock comes from the asset register.</p>'+button('Open asset register','tab','inventory')+'</article><article><h3>Remote teammates</h3><p>Review impact and SLA, ask for consent, diagnose and verify. Higher-priority work takes precedence wherever the teammate is.</p>'+button('Open remote support','tab','remote')+'</article><article><h3>Shift handoff</h3><p>Keep unresolved work, receiving owners and verified results visible for the next shift.</p>'+button('Review shift report','tab','report')+'</article></div>';
  }
  function impactView(ctx){
    var impact=root.TechOpsDayIncidents.summarize(model(),record(),ctx,root.TechOpsCampaign.load(root.localStorage));
    var statuses={verified:'Service verified',blocked:'Blocked',requester_due:'Requester check due',verification_due:'Shift checks due',technical_due:'Technical check due',reported_recovery:'Reported recovery · recheck due',limited_service:'Limited service · repair due',handoff_recorded:'Handoff · restoration unverified',handed_off:'Handed off · restoration unverified',limited_service_pending:'Workaround check due',evidence_needed:'Evidence needed',investigating:'Investigation open',open:'Open',deferred:'Deferred',escalated:'Escalated',repair_due:'Approved change due',authorization_due:'Owner approval due',field_due:'Physical inspection due'};
    var states={available:'Available',verified:'Verified',recorded:'Recorded',pending:'Not recorded',requester_due:'Requester due',blocked:'Blocked',open:'Open',unverified:'Unverified'};
    function label(value){return states[value]||value.replace(/_/g,' ');}
    function groups(card){
      if(card.dependencyGroups)return card.dependencyGroups;
      if(card.kind==='room')return [{label:'Equipment',ids:['kit']},{label:'Field services',ids:card.dependencies.filter(function(item){return ['kit','local_checks','cross_office'].indexOf(item.id)<0;}).map(function(item){return item.id;})},{label:'Meeting acceptance',ids:['local_checks','cross_office']}];
      if(card.kind==='remote')return [{label:'Support admission',ids:['admission','priority','time']},{label:'Scoped session',ids:['consent','evidence']},{label:'Requester outcome',ids:['task']}];
      return [{label:'Independent observations',ids:card.dependencies.map(function(item){return item.id;})}];
    }
    function dependencyMap(card){
      return '<div class="workplace-service-map" aria-label="Service dependencies">'+groups(card).map(function(group){
        return '<section><h4>'+esc(group.label)+'</h4><ul>'+group.ids.map(function(id){
          var item=card.dependencies.find(function(dep){return dep.id===id;});
          return item?'<li data-dependency-state="'+esc(item.state)+'"><span>'+esc(item.label)+'</span><b>'+esc(label(item.state))+'</b></li>':'';
        }).join('')+'</ul></section>';
      }).join('')+'</div>';
    }
    return header('Service impact','Trace what each service depends on, compare observed facts, and return to the owning work order for the next action.')+
      '<p class="workplace-note">'+esc(impact.printComparison)+'</p><div class="workplace-grid workplace-service-grid">'+impact.cards.map(function(card){
        var links=card.routes.map(function(link){return link.target?route(link.label,link.target):link.tab==='request'?button(link.label,'request',link.selected):button(link.label,'tab',link.tab);}).join('');
        var tone=card.status==='verified'?'verified':['blocked','limited_service','limited_service_pending','field_due','repair_due','authorization_due'].indexOf(card.status)>=0?'attention':['reported_recovery','handed_off','handoff_recorded','deferred','escalated'].indexOf(card.status)>=0?'qualified':'pending';
        return '<article data-service-card="'+esc(card.id)+'" data-service-status="'+esc(card.status)+'" data-service-tone="'+tone+'"><small class="workplace-service-status">'+esc(statuses[card.status]||card.status.replace(/_/g,' '))+'</small><h3>'+esc(card.label)+'</h3><p>'+esc(card.detail)+'</p>'+dependencyMap(card)+
          '<details class="workplace-dependencies"><summary>Dependencies and observed facts</summary><ul class="workplace-list">'+card.dependencies.map(function(item){
            return '<li data-dependency-state="'+esc(item.state)+'"><strong>'+esc(item.label)+'</strong> · '+esc(label(item.state))+(item.detail==='Observation not yet collected.'?'':'<p>'+esc(item.detail)+'</p>')+'</li>';
          }).join('')+'</ul></details><div class="workplace-actions">'+links+'</div></article>';
      }).join('')+'</div>';
  }
  function fieldView(ctx){
    var ids=Object.keys(root.TechOpsDayWorkplaceCases.CASES).concat(['laptop_dock_link','printer_queue_blocked']);
    return header('Field service calls','Walk to the equipment to collect physical evidence. Confirm the fix with the person who reported it.')+
      '<div class="workplace-grid">'+ids.map(function(id){var def=root.TechOpsDayCases.definition(id),rec=ctx.fieldCases[id];return '<article><small>'+esc(rec?root.TechOpsDayCases.summary(rec).status:'OPEN')+'</small><h3>'+esc(def.deviceLabel)+'</h3><p>'+esc(def.symptom)+'</p>'+route('Show route · '+def.deviceLabel,id)+'</article>';}).join('')+'</div>';
  }
  function roomsView(data,ctx){
    return header('Room readiness','Readiness lasts for this shift. Check the actual room and confirm the call from both offices.')+'<div class="workplace-grid">'+data.rooms.map(function(room){
      var def=model().ROOMS[room.id],here=ctx.atRoom===room.id,kit=data.assets.find(function(a){return a.id===record().roomAssets[room.id];});
      var replacements=data.assets.filter(function(a){return a.kind===def.assetKind&&a.status==='assigned'&&a.assignee===def.assignee&&a.id!==kit.id;});
      return '<article><small>'+esc(room.ready?'READY / VERIFIED TODAY':'CHECKS '+room.checks.length+' / '+room.total)+'</small><h3>'+esc(room.label)+'</h3><p>Test partner: '+esc(def.partner)+'</p>'+route('Show route · '+room.label,def.stationId)+
        '<p>Commissioned kit: <b>'+esc(kit.id)+'</b> · '+esc(kit.status.replace(/_/g,' '))+'</p>'+button('View room kit record','asset',kit.id)+
        '<p class="workplace-note">For a replacement, check out a matching kit to “'+esc(def.assignee)+'” at Mike’s workstation, then commission it here. Return or retire the old kit first.</p>'+
        replacements.map(function(a){return button('Commission '+a.id+' · 5 min','commission_room',room.id+'/'+a.id,!here||kit.status==='assigned'?' disabled':'');}).join('')+
        '<ol class="workplace-checklist">'+def.checks.map(function(check){var checked=room.checks.includes(check.id),blocked=check.blockedBy.filter(function(id){return !ctx.fieldCases[id]||ctx.fieldCases[id].phase!=='complete';});
          return '<li><strong>'+esc((checked?'✓ ':'')+check.label)+'</strong><p>'+esc(check.detail)+'</p>'+(blocked.length?'<small>Repair and verify: '+esc(blocked.map(function(id){return root.TechOpsDayCases.definition(id).deviceLabel;}).join(', '))+'</small>':'')+
            (!checked?button('Check '+check.label,'room_check',room.id+'/'+check.id,(!here||blocked.length?' disabled':'')+(here?'':' title="Walk to this room first"')):'')+'</li>';
        }).join('')+'</ol>'+(!here?'<p class="workplace-note">Stand beside the room kit to run its checklist.</p>':'')+'</article>';
    }).join('')+'</div>';
  }
  function inventoryView(data){
    var here=field().desktopNearby();
    return header('IT and AV asset register','Asset tags and serial numbers follow each item through issue, return, inspection and replacement.')+
      (!here?'<p class="workplace-note">Use Mike’s workstation to change stock or receive equipment.</p>'+route('Show route · Mike’s workstation','mike_desk'):'')+
      '<p class="workplace-stock">'+esc(stockSummary(data))+'</p><div class="workplace-grid">'+data.assets.map(function(asset){return '<article><small>'+esc(asset.id+' · '+asset.status.replace(/_/g,' '))+'</small><h3>'+esc(asset.model)+'</h3><p>'+esc(asset.assignee||'Unassigned')+' · '+esc(asset.location)+'</p><p class="workplace-mono">'+esc(asset.serial)+'</p>'+button('Inspect record · '+asset.id,'asset',asset.id)+'</article>';}).join('')+'</div>'+button('Procurement and deliveries','tab','procurement');
  }
  function assetView(data){
    var asset=data.assets.find(function(a){return a.id===current.selected;});if(!asset)return inventoryView(data);
    var can=field().desktopNearby(),disabled=can?'':' disabled';
    var html=header(asset.id+' · '+asset.model,'Keep the physical item, its assigned teammate and its recorded location together.')+
      '<dl class="workplace-details"><div><dt>Serial</dt><dd class="workplace-mono">'+esc(asset.serial)+'</dd></div><div><dt>Status</dt><dd>'+esc(asset.status)+'</dd></div><div><dt>Assigned to</dt><dd>'+esc(asset.assignee||'Available stock')+'</dd></div><div><dt>Location</dt><dd>'+esc(asset.location)+'</dd></div><div><dt>Warranty</dt><dd>Through shift day '+esc(asset.warrantyUntilDay)+'</dd></div><div><dt>Last reconciled</dt><dd>'+esc(asset.lastVerifiedDay?'Day '+asset.lastVerifiedDay:'Not yet scanned')+'</dd></div></dl>';
    if(!can)html+='<p class="workplace-note">Stock changes require Mike’s workstation.</p>'+route('Show route · Mike’s workstation','mike_desk');
    if(asset.status==='available')html+='<label>Assigned teammate or room<input data-workplace-input="assignee" maxlength="100" autocomplete="off" placeholder="Name the recipient"'+disabled+'></label><label>Destination<input data-workplace-input="location" maxlength="100" autocomplete="off" placeholder="Desk or room"'+disabled+'></label>'+button('Check out asset','checkout',asset.id,disabled);
    if(asset.status==='assigned')html+=button('Return for inspection','return',asset.id,disabled)+button('Record hardware fault','mark_repair',asset.id,disabled);
    if(asset.status==='inspection')html+=button('Verify condition and return to stock','inspect',asset.id,disabled)+button('Record hardware fault','mark_repair',asset.id,disabled);
    if(asset.status==='needs_repair'){
      var spares=data.assets.filter(function(a){return a.kind===asset.kind&&a.status==='available';});
      html+='<h3>Repair or replace</h3><p>Keep faulty equipment out of available stock. Replacement transfers the assignment and retires this tag in one transaction.</p>'+
        '<label>Available replacement<select data-workplace-input="spareId"'+disabled+'>'+spares.map(function(a){return '<option value="'+esc(a.id)+'">'+esc(a.id+' · '+a.model)+'</option>';}).join('')+'</select></label>'+button('Replace with selected spare','replace',asset.id,disabled+(spares.length?'':' disabled'))+button('Bench repair · $'+model().REPAIR.cost+' / '+model().REPAIR.minutes+' min','repair_asset',asset.id,disabled+(gs().budget<model().REPAIR.cost?' disabled':''))+button('Retire failed asset','retire',asset.id,disabled);
    }
    if(asset.status!=='retired')html+='<h3>Physical reconciliation</h3><p>Compare the item’s serial label with its record.</p><label>Observed serial<input data-workplace-input="serial" maxlength="60" autocomplete="off" placeholder="Read the serial on the item"'+disabled+'></label>'+button('Reconcile asset','reconcile',asset.id,disabled);
    html+=button('Back to asset register','tab','inventory');
    return html;
  }
  function procurementView(data){
    var here=field().desktopNearby();
    return header('Procurement and deliveries','New orders arrive next shift. Inspect each delivery before checkout.')+
      (!here?route('Show route · Mike’s workstation','mike_desk'):'')+'<div class="workplace-grid">'+Object.keys(model().CATALOG).map(function(id){var item=model().CATALOG[id],ordered=data.orders.filter(function(o){return o.catalogId===id;}).length;return '<article><h3>'+esc(item.label)+'</h3><p>$'+item.price+' · '+(item.limit-ordered)+' orders left in this allocation</p>'+button('Order '+item.label+' · $'+item.price,'order',id,(!here||ordered>=item.limit||gs().budget<item.price?' disabled':''))+'</article>';}).join('')+'</div><h3>Delivery register</h3>'+(data.orders.length?'<ul class="workplace-list">'+data.orders.map(function(order){return '<li><b>'+esc(order.id+' · '+model().CATALOG[order.catalogId].label)+'</b><p>'+esc(order.status==='received'?'Received as '+order.assetId:'Due day '+order.dueDay)+'</p>'+(order.status==='ordered'?button('Receive '+order.id,'receive',order.id,!here||gs().day<order.dueDay?' disabled':''):'')+'</li>';}).join('')+'</ul>':'<p>No purchase orders.</p>');
  }
  function remoteView(data){
    return header('Support remote teammates','Consent, evidence, bounded changes and requester confirmation apply to every location. SLA aging raises priority.')+
      '<div class="workplace-grid">'+data.remote.map(function(request){return '<article><small>P'+request.priority+' · '+esc(request.status.replace(/_/g,' '))+'</small><h3>'+esc(request.definition.title)+'</h3><p>'+esc(request.definition.requester+' · '+request.definition.office)+'</p><p>'+esc(request.definition.impact)+'</p><small>SLA '+request.definition.slaMinutes+' min · about '+request.remainingMinutes+' min remaining</small><p>'+esc(request.admission.reason)+'</p>'+button('Open request · '+request.definition.requester,'request',request.id)+'</article>';}).join('')+'</div>';
  }
  function requestView(data){
    var req=data.remote.find(function(r){return r.id===current.selected;});if(!req)return remoteView(data);
    var def=req.definition,blocked=!req.admission.allowed,disabled=blocked?' disabled':'';
    var html=header(def.title,def.impact)+'<p><strong>'+esc(def.requester)+'</strong> · '+esc(def.office)+' · P'+req.priority+'</p><p class="workplace-note">'+esc(req.admission.reason)+'</p>';
    if(req.status==='complete')return html+'<article class="workplace-success"><h3>Requester verified</h3><p>'+esc(def.requesterCheck)+'</p></article>'+button('Back to remote queue','tab','remote');
    if(req.disposition)html+='<article><h3>'+esc(req.status.replace(/_/g,' '))+'</h3><p>'+esc(req.disposition.reason)+'</p><p>Receiving owner: '+esc(req.disposition.owner)+'</p><small>This is a handoff record; it does not claim restored service.</small></article>';
    if(req.status==='handed_off')return html+button('Back to remote queue','tab','remote');
    if(req.status!=='open')html+=button('Resume request','remote_resume',req.id,disabled);
    else if(req.phase==='queued')html+='<p>'+esc(def.consent)+'</p>'+button('Ask for scoped session consent','remote_consent',req.id,disabled);
    else{
      html+='<ol class="workplace-checklist">'+def.evidence.map(function(e){var seen=req.evidence.includes(e.id);return '<li><strong>'+esc((seen?'✓ ':'')+e.label)+'</strong>'+(seen?'<p>'+esc(e.text)+'</p>':button(e.label,'remote_observe',req.id+'/'+e.id,disabled))+'</li>';}).join('')+'</ol>';
      if(req.phase==='inspect')html+='<h3>Supported cause</h3><div class="workplace-actions">'+def.hypotheses.map(function(h){return button(h.label,'remote_hypothesis',req.id+'/'+h.id,disabled+(req.evidence.length<3?' disabled':''));}).join('')+'</div>';
      if(req.phase==='authorize'&&def.remoteAllowed)html+='<p>'+esc(def.authorization)+'</p>'+button('Agree on the bounded change','remote_authorize',req.id,disabled);
      if(req.phase==='authorize'&&!def.remoteAllowed)html+='<p class="workplace-note">'+esc(def.remediation)+'</p>';
      if(req.phase==='repair')html+='<p>'+esc(def.remediation)+'</p>'+button('Apply approved remote change','remote_repair',req.id,disabled);
      if(req.phase==='technical')html+='<p>'+esc(def.technicalCheck)+'</p>'+button('Verify the technical path','remote_technical',req.id,disabled);
      if(req.phase==='requester')html+='<p>'+esc(def.requesterCheck)+'</p>'+button('Witness the requester’s task','remote_requester',req.id,disabled);
    }
    html+='<section class="workplace-handoff"><h3>Defer or hand off</h3><label>Reason and next step<textarea data-workplace-input="reason" maxlength="220" rows="3" placeholder="Record the evidence, remaining need and next action"></textarea></label><label>Receiving owner<input data-workplace-input="owner" value="'+esc(def.owner)+'" maxlength="100" autocomplete="off"></label><div class="workplace-actions">'+button('Defer with owner','remote_defer',req.id)+button('Escalate with evidence','remote_escalate',req.id)+button('Record service handoff','remote_handoff',req.id)+'</div></section>'+button('Back to remote queue','tab','remote');return html;
  }
  function reportView(data,ctx){
    var pending=data.remote.filter(function(r){return r.status!=='complete';});
    return header('Shift report and handoff','')+root.TechOpsWestView.summary(record().west,button)+releaseSummary(data.release)+
      '<div class="workplace-metrics">'+metric('remote restored',data.remoteResolved)+metric('handed off',data.remoteHandedOff)+metric('room checks',data.stats.roomChecks)+metric('procurement spent','$'+data.stats.spent)+'</div>'+
      '<h3>Room coverage today</h3><ul>'+data.rooms.map(function(r){return '<li>'+esc(r.label+' · '+(r.ready?'verified with remote office':r.checks.length+'/'+r.total+' checks'))+'</li>';}).join('')+'</ul>'+
      '<h3>Remaining remote work</h3>'+(pending.length?'<ul>'+pending.map(function(r){return '<li><b>'+esc(r.definition.requester)+'</b> — '+esc(r.status)+'<br>'+esc(r.disposition?r.disposition.owner+': '+r.disposition.reason:'Owner: Mike. Next step: '+r.phase+'.')+'</li>';}).join('')+'</ul>':'<p>Every remote requester has confirmed their task.</p>')+
      '<h3>Work log</h3><ol class="workplace-list">'+record().ledger.slice(-16).reverse().map(function(event){return '<li><small>DAY '+event.day+'</small><p>'+esc(event.message)+'</p></li>';}).join('')+'</ol>';
  }
  function revealCurrentSection(box){
    var rail=box.querySelector('.workplace-tabs'),selected=rail&&rail.querySelector('[aria-current="page"]');
    if(!selected||!rail.getBoundingClientRect||!selected.getBoundingClientRect)return;
    var bounds=rail.getBoundingClientRect(),active=selected.getBoundingClientRect();
    if(active.left<bounds.left+6)rail.scrollLeft-=bounds.left+6-active.left;
    else if(active.right>bounds.right-6)rail.scrollLeft+=active.right-bounds.right+6;
  }
  function render(){
    var owner=current;if(!valid(owner)){release();return false;}
    var box=root.document.getElementById('dlg-text'),oldFocus=root.document.activeElement,oldAction=oldFocus&&oldFocus.dataset&&oldFocus.dataset.workplaceAction,oldValue=oldFocus&&oldFocus.dataset&&oldFocus.dataset.value;
    var scroll=box.querySelector('.workplace-content'),scrollTop=scroll?scroll.scrollTop:0;
    var content='',data,ctx;
    try{
      ctx=context();data=model().summary(record(),ctx);owner.revision=data.revision;
      if(owner.tab==='west'){
        owner.west=model().westState(record().west||[]);
        content=root.TechOpsWestView.html(owner.west,ctx,owner,button,esc);
      }else if(owner.tab==='release')content=releaseView(data.release,ctx);
      else if(owner.tab==='inventory')content=inventoryView(data);
      else if(owner.tab==='asset')content=assetView(data);
      else if(owner.tab==='procurement')content=procurementView(data);
      else if(owner.tab==='rooms')content=roomsView(data,ctx);
      else if(owner.tab==='remote')content=remoteView(data);
      else if(owner.tab==='request')content=requestView(data);
      else if(owner.tab==='field')content=fieldView(ctx);
      else if(owner.tab==='impact')content=impactView(ctx);
      else if(owner.tab==='report')content=reportView(data,ctx);
      else content=overview(data,ctx);
    }catch(error){content=header('Saved workplace record needs attention',error.message)+'<p>The existing save has been preserved.</p>';}
    var tabs=[['overview','Overview'],['impact','Service impact'],['west','West Wing'],['release','Drawings'],['field','Field calls'],['rooms','Rooms'],['inventory','Assets'],['remote','Remote'],['report','Handoff']];
    var section=owner.tab==='asset'||owner.tab==='procurement'?'inventory':owner.tab==='request'?'remote':owner.tab;
    box.onclick=null;
    box.innerHTML='<section class="workplace-shell" data-section="'+esc(owner.tab)+'" aria-label="Workplace operations"><header class="workplace-top"><div><small>DAY '+esc(gs().day)+' · '+time(gs().clock)+' · $'+esc(gs().budget)+'</small><strong>WORKPLACE OPERATIONS</strong></div>'+button('Return to floor','close')+'</header><nav class="workplace-tabs" aria-label="Workplace sections">'+tabs.map(function(tab){return button(tab[1],'tab',tab[0],' aria-current="'+(section===tab[0]?'page':'false')+'"');}).join('')+'</nav><main class="workplace-content">'+(owner.notice&&owner.tab!=='release'&&owner.tab!=='west'?'<p class="workplace-feedback" role="status" data-error="'+owner.error+'">'+esc(owner.notice)+'</p>':'')+content+'</main></section>';
    var view=owner.view=(owner.view||0)+1;
    box.querySelectorAll('[data-workplace-action]').forEach(function(el){el.onclick=function(){if(!valid(owner)||owner.view!==view||el.isConnected===false||el.disabled)return false;return handle(el.dataset.workplaceAction,el.dataset.value,owner);};});
    revealCurrentSection(box);
    var pane=box.querySelector('.workplace-content');if(pane)pane.scrollTop=owner.tab==='release'||owner.tab==='west'?0:scrollTop;
    if(owner.tab==='west'&&owner.west){
      root.TechOpsPatchBay.bind(box,owner.west,function(action){
        if(valid(owner)&&view===owner.view)return handle('west_'+action,null,owner);
      });
      root.TechOpsWestView.focus(box,pane,owner);
      return true;
    }
    var buttons=Array.from(box.querySelectorAll('[data-workplace-action]'));
    var same=buttons.find(function(b){return !b.disabled&&b.dataset.workplaceAction===oldAction&&b.dataset.value===oldValue;});
    var focus=same||box.querySelector('[data-workplace-heading]');if(focus)focus.focus({preventScroll:true});
    if(owner.tab==='release'&&owner.notice&&pane){
      var actions=box.querySelector('.release-actions');
      if(actions&&actions.getBoundingClientRect&&actions.getBoundingClientRect().bottom>pane.getBoundingClientRect().bottom)
        pane.scrollTop=Math.max(0,actions.getBoundingClientRect().top-pane.getBoundingClientRect().top-12);
    }
    return true;
  }
  function input(name){var el=root.document.querySelector('[data-workplace-input="'+name+'"]');return el?el.value.trim():'';}
  function handle(action,value,owner){
    if(!valid(owner))return false;
    if(action==='close'){close();return true;}
    if(action==='tab')return open(value);
    if(action==='asset')return open('asset',value);
    if(action==='request')return open('request',value);
    if(action==='route'){return field().routeTo(value);}
    var payload={expectedRevision:owner.revision};
    if(action==='release_observe')payload.evidenceId=value;
    if(action==='release_hypothesis')payload.hypothesisId=value;
    if(ASSET_ACTIONS.includes(action))payload.assetId=value;
    if(action==='checkout'){payload.assignee=input('assignee');payload.location=input('location');}
    if(action==='reconcile')payload.serial=input('serial');
    if(action==='replace')payload.spareId=input('spareId');
    if(action==='order')payload.catalogId=value;
    if(action==='receive')payload.orderId=value;
    if(action==='room_check'){var pair=value.split('/');payload.roomId=pair[0];payload.checkId=pair[1];}
    if(action==='commission_room'){var kit=value.split('/');payload.roomId=kit[0];payload.assetId=kit[1];}
    if(action.indexOf('remote_')===0){var parts=value.split('/');payload.requestId=parts[0];if(action==='remote_observe')payload.evidenceId=parts[1];if(action==='remote_hypothesis')payload.hypothesisId=parts[1];if(['remote_defer','remote_escalate','remote_handoff'].includes(action)){payload.reason=input('reason');payload.owner=input('owner');}}
    return transact(action,payload,owner);
  }
  function saveGame(){var ok=typeof save==='function'?save():typeof root.save==='function'?root.save():false;if(ok===false)throw new Error('The checkpoint could not be saved. Nothing was charged; retry this action.');}
  function checkpoint(next,result,caseId,nextCase){
    var s=gs(),previous={workplace:s.meta.workplace,clock:s.clock,budget:s.budget,xp:s.xp,rep:s.rep,pendingPromo:s.pendingPromo,caseRecord:caseId&&(s.meta.dayCases||{})[caseId]};
    var tickets=(s.tickets||[]).filter(function(t){return !t.done&&!t.ambient;}).map(function(t){return {ticket:t,had:Object.prototype.hasOwnProperty.call(t,'age'),age:t.age};});
    var rankReader=typeof rank==='function'?rank:root.rank;
    var beforeRank=typeof rankReader==='function'?rankReader().name:null;
    s.meta.workplace=next;s.clock+=result.minutes||0;s.budget-=result.cost||0;s.xp+=result.xp||0;s.rep=Object.assign({},s.rep);
    if(result.rep)s.rep.Engineering=Math.min(5,Math.max(0,(s.rep.Engineering||0)+result.rep));
    tickets.forEach(function(item){item.ticket.age=(item.age||0)+(result.minutes||0);});
    if(caseId){s.meta.dayCases=s.meta.dayCases||{};s.meta.dayCases[caseId]=nextCase;}
    if(beforeRank&&rankReader().name!==beforeRank)s.pendingPromo=rankReader().name;
    try{saveGame();}catch(error){
      if(previous.workplace)s.meta.workplace=previous.workplace;else delete s.meta.workplace;
      s.clock=previous.clock;s.budget=previous.budget;s.xp=previous.xp;s.rep=previous.rep;s.pendingPromo=previous.pendingPromo;
      tickets.forEach(function(item){if(item.had)item.ticket.age=item.age;else delete item.ticket.age;});
      if(caseId){if(previous.caseRecord)s.meta.dayCases[caseId]=previous.caseRecord;else delete s.meta.dayCases[caseId];}
      throw error;
    }
    if(typeof root.updateHUD==='function')root.updateHUD();
  }
  function transact(action,payload,owner){
    owner=owner||current;if(!valid(owner))return false;
    try{
      if(ASSET_ACTIONS.includes(action)&&!field().desktopNearby())throw new Error('Use Mike’s workstation to change stock, inspect returns or receive equipment.');
      if(action.startsWith('west_')&&owner.tab!=='west')throw new Error('Reopen the West Wing incident first.');
      var next=copy(record()),result=model().apply(next,action,payload,context());
      if(result.changed)checkpoint(next,result);
      owner.notice=result.message||'This step is already recorded.';owner.error=false;
      if(root.TechOpsDayAudio){
        var sound=result.changed?'verify':'inspect';
        if(action==='release_hypothesis'&&!next.release.hypothesis)sound='reject';
        if(action==='release_observe')sound='clue';
        if(action==='release_repair')sound='repair';
        if(action==='release_assembly'&&next.release.assemblyStale)sound='inspect';
        root.TechOpsDayAudio.emit(result.sound||sound);
      }
      render();return true;
    }catch(error){owner.notice=error.message;owner.error=true;if(root.TechOpsDayAudio)root.TechOpsDayAudio.emit('reject');render();return false;}
  }
  function tracksField(id){return !!(model()&&root.TechOpsDayWorkplaceCases&&(Object.prototype.hasOwnProperty.call(root.TechOpsDayWorkplaceCases.CASES,id)||id==='laptop_dock_link'||id==='printer_queue_blocked'));}
  function commitField(id,action,prior,nextCase){
    var s=gs(),active=field().active(),api=root.TechOpsDayCases,station=active&&root.TechOpsDayWorld.stations().find(function(item){return item.id===active.stationId;});
    if(!tracksField(id)||!unlocked()||!s.inDialog||s.room||!station||station.caseId!==id||!root.TechOpsDayWorld.at(station.id))throw new Error('Return to this device’s active work order before changing it.');
    var actual=(s.meta.dayCases||{})[id]||api.create(id),next=copy(record());
    model().validate(next);api.summary(prior);api.summary(nextCase);
    if(prior.caseId!==id||nextCase.caseId!==id||JSON.stringify(actual)!==JSON.stringify(prior))throw new Error('The field record changed. Reopen this device’s work order.');
    var minutes={observe:2,hypothesis:2,authorize:1,repair:5,technical:3,requester:3}[action];
    if(!minutes)throw new Error('Unknown workplace field action.');
    if(JSON.stringify(prior)===JSON.stringify(nextCase))return true;
    var expected=copy(prior),def=api.definition(id);
    if(action==='observe')api.observe(expected,nextCase.evidence.find(function(e){return !prior.evidence.includes(e);}),active.surface);
    if(action==='hypothesis')api.hypothesize(expected,nextCase.hypothesis||nextCase.ruledOut.find(function(h){return !prior.ruledOut.includes(h);}));
    if(action==='authorize')api.authorize(expected);
    if(action==='repair'){if(active.surface!==(def.repairSurface||'screen'))throw new Error('Use the correct device surface for this repair.');api.remediate(expected);}
    if(action==='technical'){if(active.surface!=='screen')throw new Error('Open the diagnostic screen before verifying.');api.verifyTechnical(expected);}
    if(action==='requester')api.verifyRequester(expected);
    if(JSON.stringify(expected)!==JSON.stringify(nextCase))throw new Error('The field action does not match the current evidence.');
    var ctx=context();
    if(ctx.clock+minutes>960)throw new Error('The shift is ending. Keep the field work in the handoff for the next shift.');
    var result={changed:true,minutes:minutes,cost:0,xp:0,rep:0};
    if(nextCase.phase==='complete'){
      ctx.fieldCases=Object.assign({},ctx.fieldCases);ctx.fieldCases[id]=nextCase;
      result=model().apply(next,'field_complete',{caseId:id,expectedRevision:next.revision},ctx);result.minutes=minutes;
    }
    checkpoint(next,result,id,nextCase);return true;
  }
  function reportHTML(){
    var s=gs();if(!s||!s.meta.workplace)return '';
    if(!model())return '<br><br><b>Workplace operations</b><br><small>Workplace progress is saved. Reopen the workplace board for the detailed handoff.</small>';
    try{var data=model().summary(s.meta.workplace,context());return '<br><br><b>Workplace operations</b><br><small>'+(s.meta.workplace.west?'West Wing · '+model().westState(s.meta.workplace.west).verified+'/3 workflows verified<br>':'')+'Rooms ready today: '+data.rooms.filter(function(r){return r.ready;}).length+'/2 · Field jobs verified: '+data.fieldCompleted+' · Remote restored: '+data.remoteResolved+' · Remote open: '+data.remoteOpen+' · Handed off: '+data.remoteHandedOff+'<br>Assets available: '+data.assets.filter(function(a){return a.status==='available';}).length+' · Pending deliveries: '+data.orders.filter(function(o){return o.status==='ordered';}).length+'</small>';}catch(_){return '<br><small>Workplace report unavailable; the saved record has been preserved.</small>';}
  }
  root.TechOpsDayWorkplace={VERSION:1,load:load,open:open,release:release,close:close,active:function(){return current;},render:render,transact:transact,tracksField:tracksField,commitField:commitField,reportHTML:reportHTML};
})(typeof globalThis!=='undefined'?globalThis:this);
