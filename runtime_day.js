/* Day surfaces/proximity; campaign records retain story authority. Optional cases live in S.meta. */
(function(root){
  'use strict';
  var active=null,returnFocus=null,lastHud='',lastAnnouncement='',hud=null,routeStatus=null,targetMenuOwner=0;
  var CANON={shipping_cannot_print:{requester:'SHIPPING CLERK',need:'Print accurate customs labels before the outbound shipment leaves.',symptom:'The printer says Ready. The clerk’s labels disappear.',notification:'Your printer is ready. Your label has chosen a different career.'},plating_workstation_down:{requester:'PLATING OPERATOR / AMIT',need:'Restore the operator’s production session without disturbing the controlled process.',symptom:'The workstation is responsive. The production application cannot reconnect.',notification:'Restart complete. Your dependencies have elected to remain asleep.'}};
  function gs(){try{return typeof S!=='undefined'?S:root.S;}catch(_){return null;}}
  function world(){return root.TechOpsDayWorld;}
  function campaign(){return root.TechOpsCampaign.load(root.localStorage);}
  function escape(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function cue(name){if(root.TechOpsDayAudio)root.TechOpsDayAudio.emit(name);}
  function notify(s){if(typeof root.toast==='function')root.toast(s,3200);}
  function saveGame(){var ok=typeof save==='function'?save():typeof root.save==='function'?root.save():false;if(ok===false)throw new Error('The checkpoint could not be saved. Retry before leaving.');}
  function isDay(){var s=gs();return !!(s&&s.map&&!s.room&&!s.nightMode&&!(s.meta&&s.meta._standaloneMode));}
  function stationById(id){return world()&&world().stations().find(function(s){return s.id===id;});}
  function near(station){return !!(isDay()&&station&&world()&&world().at(station.id));}
  function sideDeskNearby(){var s=gs();return !!(s&&!s.nightMode&&!s.inBattle&&s.room&&s.room.id==='itdept'&&Math.abs(s.room.x-.82)<=.06);}
  function desktopNearby(){if(sideDeskNearby())return true;return !!(isDay()&&world()&&world().deskNearby());}
  function unlock(){if(root.TechOpsDayAudio)root.TechOpsDayAudio.unlock({userGesture:true});}
  function guard(station){
    if(gs()&&gs().inBattle)return false;
    if(!near(station)){notify('Walk to '+(station?station.label:'the equipment')+' before using it.');return false;}
    if(!campaign().flags.day_work_unlocked){notify('Finish the morning at Mike’s desk and clock in first.');return false;}
    return true;
  }
  function routeTo(id){var s=gs(),w=world();if(!s||!w)return false;s.meta=s.meta||{};s.meta.dayRouteTarget=id;exit();if(id==='mike_desk'&&s.room&&s.room.id==='itdept'){notify('Mike’s desk is on the right side of this room. Walk over and press E.');return true;}var route=w.route(id);if(s.room)notify('Route saved. Walk to the glowing room exit or press Q to return to the floor.');else if(!route.ok)notify(route.message);syncHud();return true;}
  function clearRouteMark(id){var s=gs();if(!s||!s.meta||s.meta.dayRouteTarget!==id)return;s.meta.dayRouteTarget=null;if(world())world().route(null);}
  function canonicalStation(ticketId,screen){return ticketId==='shipping_cannot_print'?(screen?'shipping_workstation':'shipping_printer'):'plating_workstation';}
  function requireDesk(){if(desktopNearby())return true;routeTo('mike_desk');return false;}
  function release(){
    workplaceLoadOwner++;
    if(root.TechOpsDayWorkplace)root.TechOpsDayWorkplace.release();
    if(standupTimer)root.clearTimeout(standupTimer);standupTimer=null;
    if(root.TechOpsDayDesktop)root.TechOpsDayDesktop.release();
    targetMenuOwner++;
    var d=root.document&&root.document.getElementById('dialogue');if(d){d.classList.remove('day-device-mode','day-workstation','day-board-mode');d.removeAttribute('aria-labelledby');}
    if(root.document)root.document.body.classList.remove('day-device-open');
    var s=gs();if(s)s.dayInteraction=null;
    if(active&&root.TechOpsDayAudio)root.TechOpsDayAudio.onContext('field');active=null;
  }
  function exit(){var focus=returnFocus;release();if(typeof root.closeDlg==='function')root.closeDlg();if(focus&&focus.isConnected&&focus.focus)focus.focus();returnFocus=null;}
  function snapshot(station){
    if(station.ticketId&&CANON[station.ticketId]){
      var state=campaign(),I=root.TechOpsCampaignInvestigations,def=I.definition(station.ticketId),rec=I.getRecord(state,station.ticketId)||{phase:'gather',evidence:[],ruledOut:[]};
      var extra=CANON[station.ticketId],evidence=def.evidence.map(function(e,i){return Object.assign({},e,{surface:station.ticketId==='shipping_cannot_print'&&i===0?'physical':'screen',hotspot:{x:[30,70,48][i],y:[50,42,70][i]}});});
      return {canonical:true,state:state,record:rec,complete:!!state.tickets[station.ticketId],def:{title:def.title,requester:extra.requester,humanNeed:extra.need,symptom:extra.symptom,evidence:evidence,hypotheses:Object.keys(def.hypotheses).map(function(id){return {id:id,label:id.replace(/_/g,' ')};}),remediation:def.remediation,technicalCheck:def.technicalCheck,requesterCheck:def.humanVerification,authorization:'The operator confirms the process is safely held. Amit owns the change; Mike assists with the service dependency only.',notifications:[extra.notification]}};
    }
    var s=gs(),api=root.TechOpsDayCases; s.meta=s.meta||{};s.meta.dayCases=s.meta.dayCases||{};
    var record=s.meta.dayCases[station.caseId]||api.create(station.caseId);
    return {canonical:false,record:record,complete:record.phase==='complete',def:api.definition(station.caseId)};
  }
  function transact(action,value,refresh=true){
    if(!active)return false;var station=stationById(active.stationId);if(!gs().inDialog||!guard(station)){exit();return false;}
    var data=snapshot(station),rec=data.record,def=data.def,feedback='',sound='inspect';
    if(data.complete)return false;
    try{
      if(['observe','hypothesis','authorize','repair','technical','requester','workaround'].indexOf(action)<0)throw new Error('This field-service action is unavailable.');
      if(action==='workaround'&&(station.id!=='shipping_workstation'||active.surface!=='screen'))throw new Error('Use the Shipping workstation to arrange the lead’s print.');
      if(action==='technical'&&active.surface!=='screen')throw new Error('Use the local diagnostic screen to verify the technical path.');
      if(action==='repair'&&active.surface!==(data.canonical?'screen':def.repairSurface||'screen'))throw new Error('Use the '+(data.canonical?'screen':def.repairSurface||'screen')+' view for this repair.');
      if(action==='observe'){
        var e=def.evidence.find(function(item){return item.id===value;});
        if(!e||e.surface!==active.surface)throw new Error('Use the correct physical or screen view to make that observation.');
        if(station.ticketId==='shipping_cannot_print'&&((e.surface==='physical'&&station.id!=='shipping_printer')||(e.surface==='screen'&&station.id!=='shipping_workstation')))throw new Error('This observation belongs to the other device. Follow its floor route.');
        if(rec.evidence.includes(value)){
          if(active.notice!==e.text||active.error){
            active.notice=e.text;active.error=false;cue('inspect');if(refresh)render();
          }
          return true;
        }
        feedback=e.text;sound='clue';
      }
      if(data.canonical){
        var I=root.TechOpsCampaignInvestigations;
        if(action==='observe')I.recordEvidence(data.state,station.ticketId,value);
        else if(action==='workaround'){I.applyWorkaround(data.state,station.ticketId);feedback='The lead printed the urgent batch. Take it to the clerk.';}
        else if(action==='hypothesis'){var result=I.chooseHypothesis(data.state,station.ticketId,value);feedback=result.reason;sound=result.correct?'clue':'reject';}
        else if(action==='authorize'){
          if(station.ticketId!=='plating_workstation_down'||rec.phase!=='remediate'||rec.hypothesis!==I.definition(station.ticketId).correctHypothesis)throw new Error('Support the service-dependency cause before coordinating the operator hold.');
          var s=gs(),priorHolds=s.meta.dayOperatorHolds;s.meta.dayOperatorHolds=Object.assign({},priorHolds||{});s.meta.dayOperatorHolds[station.ticketId]=true;
          try{saveGame();}catch(holdError){if(priorHolds)s.meta.dayOperatorHolds=priorHolds;else delete s.meta.dayOperatorHolds;throw holdError;}
          feedback='Operator hold confirmed for this service change. PLC logic and interlocks remain under controls engineering.';
        }
        else if(action==='repair'){
          if(active.surface!=='screen')throw new Error('Use the workstation screen for this change.');
          if(station.ticketId==='plating_workstation_down'&&!(gs().meta.dayOperatorHolds||{})[station.ticketId])throw new Error('Coordinate the operator hold before changing the service.');
          I.applyFix(data.state,station.ticketId);feedback=def.remediation;sound='repair';
        }else if(action==='technical'){I.runTechnicalCheck(data.state,station.ticketId);feedback=def.technicalCheck;sound='verify';}
        else if(action==='requester')throw new Error('Return to the requester to witness the actual task.');
        if(action!=='authorize'&&root.TechOpsCampaign.save(data.state,root.localStorage)===false)throw new Error('The case record could not be saved. Retry this step.');
      }else{
        var api=root.TechOpsDayCases,copy=JSON.parse(JSON.stringify(rec));
        if(action==='observe')api.observe(copy,value,active.surface);
        else if(action==='hypothesis'){var result2=api.hypothesize(copy,value);feedback=result2.reason;sound=result2.correct?'clue':'reject';}
        else if(action==='authorize'){api.authorize(copy);feedback=def.authorization;}
        else if(action==='repair'){api.remediate(copy);feedback=def.remediation;sound='repair';}
        else if(action==='technical'){api.verifyTechnical(copy);feedback=def.technicalCheck;sound='verify';}
        else if(action==='requester'){api.verifyRequester(copy);feedback=def.requesterCheck;sound='restored';}
        if(root.TechOpsDayWorkplace&&root.TechOpsDayWorkplace.tracksField(station.caseId))root.TechOpsDayWorkplace.commitField(station.caseId,action,rec,copy);
        else{
          var old=gs().meta.dayCases[station.caseId];gs().meta.dayCases[station.caseId]=copy;
          try{saveGame();}catch(err){if(old)gs().meta.dayCases[station.caseId]=old;else delete gs().meta.dayCases[station.caseId];throw err;}
        }
      }
      if(action==='hypothesis'&&pilot(station)&&root.TechOpsDayDoors)feedback=root.TechOpsDayDoors.reason(station,rec,value,data.canonical?result:result2);
      if(action==='observe'&&value==='printer_self_test')active.feed=true;
      active.notice=feedback||'Observation recorded.';active.error=false;cue(sound);if(refresh)render();return true;
    }catch(e){active.notice=e.message||String(e);active.error=true;cue('reject');if(refresh)render();return false;}
  }
  function button(label,action,value,extra){return '<button type="button" data-day-action="'+action+'"'+(value?' data-value="'+escape(value)+'"':'')+(extra||'')+'>'+label+'</button>';}
  var lazyScripts=Object.create(null),workplaceLoadOwner=0,linkModelRequested=false;
  function loadModule(file,symbol){
    if(root[symbol])return Promise.resolve(root[symbol]);
    if(lazyScripts[file])return lazyScripts[file];
    lazyScripts[file]=new Promise(function(resolve,reject){
      var script=root.document.createElement('script');script.src=file+'?v=20261212-day-unified-r1';
      script.onload=function(){if(root[symbol])resolve(root[symbol]);else failed();};
      function failed(){delete lazyScripts[file];script.remove();reject(new Error('Could not load '+file+'. Retry when the connection is available.'));}
      script.onerror=failed;root.document.head.appendChild(script);
    });
    return lazyScripts[file];
  }
  function loadWorkplace(){
    return loadModule('runtime_day_workplace.js','TechOpsDayWorkplace').then(function(api){return api.load();});
  }
  function openWorkplace(tab,station){
    var s=gs();if(!s||s.inBattle||s.gameOver||(!isDay()&&!sideDeskNearby())||!campaign().flags.day_work_unlocked)return false;
    root.dlg('WORKPLACE OPERATIONS','<p role="status">Opening the workplace service board…</p>',[{t:'Back to floor',f:exit}]);
    var owner=++workplaceLoadOwner,day=s.day,map=s.map;
    loadWorkplace().then(function(api){if(owner!==workplaceLoadOwner||gs()!==s||s.day!==day||s.map!==map||!s.inDialog||s.nightMode)return;world().ensureWorld();if(station)openDevice(station);else api.open(typeof tab==='string'?tab:'overview');}).catch(function(error){
      if(owner!==workplaceLoadOwner||gs()!==s||!s.inDialog)return;
      root.dlg('WORKPLACE OPERATIONS',escape(error.message),[{t:'Retry workplace board',f:function(){openWorkplace(tab,station);}},{t:'Back to floor',f:exit}]);
    });return true;
  }
  function diagram(kind,repaired,id,evidence){
    if(root.TechOpsDayDiagrams){var feed=active.feed;active.feed=false;return root.TechOpsDayDiagrams.render(kind,repaired,id,evidence,feed);}
    if(!root.document||!root.document.head)return '<p>Equipment inspection</p>';
    var owner=active;
    if(!owner.diagramLoading&&!owner.diagramFailed){
      owner.diagramLoading=true;
      loadModule('runtime_day_diagrams.js','TechOpsDayDiagrams').then(function(){if(active===owner&&gs().inDialog){owner.diagramLoading=false;render();}}).catch(function(){if(active===owner&&gs().inDialog){owner.diagramLoading=false;owner.diagramFailed=true;render();}});
    }
    return '<p role="status">'+(owner.diagramFailed?'Equipment drawing unavailable. The labeled inspection controls remain available.':'Loading equipment drawing…')+'</p>';
  }
  var doorsScript=null, doorsLoadFailed=false;
  function doorsScreen(station, data, notes){
    root.TechOpsDayDesktop.loadTheme();
    if(root.TechOpsDayDoors)return root.TechOpsDayDoors.view(station,data,active,notes);
    if(!doorsScript&&!doorsLoadFailed){
      doorsScript=root.document.createElement('script');
      doorsScript.src='runtime_day_doors.js?v=20261212-day-unified-r1';
      doorsScript.onload=doorsScript.onerror=function(){
        doorsLoadFailed=!root.TechOpsDayDoors;
        if(doorsLoadFailed){doorsScript.remove();doorsScript=null;}
        if(active&&gs().inDialog&&(active.surface==='screen'||pilot(stationById(active.stationId))))render();
      };
      root.document.head.appendChild(doorsScript);
    }
    return '<section class="day-console"><header class="day-console-header"><h2 id="day-device-title">Doors</h2>'+
      button('Return to floor','exit')+'</header><main class="day-main"><p role="status">'+
      (doorsLoadFailed?'The desktop could not start.':'Starting the local desktop…')+'</p>'+
      (doorsLoadFailed?button('Restart Doors','doors-retry'):'')+'</main></section>';
  }
  function pilot(st){return !!st&&(st.ticketId==='shipping_cannot_print'||st.caseId==='printer_queue_blocked');}
  function render(){
    if(!active)return;var st=stationById(active.stationId);if(!near(st)){exit();return;}
    if(st.id==='security_workstation')return display(st,doorsScreen(st,null,''),null,false);
    var data=snapshot(st),def=data.def,rec=data.record,surface=active.surface,done=data.complete;
    var all=def.evidence,items=all.filter(function(e){if(e.surface!==surface)return false;if(st.ticketId==='shipping_cannot_print')return st.id==='shipping_printer'?e.surface==='physical':e.surface==='screen';return true;});
    var title=st.label||def.title,kind=st.deviceType||def.deviceKind||'desktop';
    var physical=surface==='physical',canScreen=st.id!=='shipping_printer'&&st.surface!=='physical';
    var visual=physical?'<div class="day-device-stage" role="group" aria-label="PHYSICAL INSPECTION">'+diagram(kind,rec.fixApplied||done,st.id,rec.evidence)+items.map(function(e,i){return button(rec.evidence.includes(e.id)?'✓':String(i+1),'observe',e.id,' class="day-hotspot" aria-label="'+escape(e.label)+'" data-seen="'+rec.evidence.includes(e.id)+'" style="left:calc('+Math.max(8,Math.min(85,e.hotspot?e.hotspot.x:25+i*24))+'% - 22px);top:calc('+Math.max(15,Math.min(76,e.hotspot?e.hotspot.y:45))+'% - 22px)"');}).join('')+'</div><div class="day-hotspot-labels">'+items.map(function(e,i){return button('<b>'+(rec.evidence.includes(e.id)?'✓':i+1)+'</b>'+escape(e.label),'observe',e.id);}).join('')+'</div>':
      '';
    if(physical&&!items.length)visual+='<p class="day-empty">The enclosure is intact. Read the front-panel status, then use the local screen to investigate the software path.</p>';
    if(pilot(st)){
      if(!root.TechOpsDayDoors)return display(st,doorsScreen(st,data,''),data,canScreen);
      root.TechOpsDayDesktop.loadTheme();
      var panel=root.TechOpsDayDoors.pilotPanel(st,data,active,visual,canScreen);
      return display(st,physical?panel:doorsScreen(st,data,panel),data,canScreen);
    }
    var actions='';
    if(done){
      var ticket=data.canonical&&data.state.tickets[st.ticketId];
      var witnessed=!ticket||ticket.verification==='strong'&&ticket.humanOutcome==='restored';
      actions='<div class="day-observation'+(witnessed?' day-success':'')+'"><h3>'+(witnessed?'Service restored. Task verified.':'Handoff recorded')+'</h3><p>'+
        escape(witnessed?def.requesterCheck:'Recorded outcome: '+(ticket.humanOutcome||'unrecorded')+' · verification: '+(ticket.verification||'unrecorded'))+'</p></div>';
    }
    else if(data.canonical&&rec.phase==='workaround_verify'){
      actions='<p>The temporary workaround is ready. The requester must confirm the limited workflow before a partial handoff.</p>'+button('Return to requester to verify limited service','requester-route',st.ticketId);
    }else if(rec.technicalCheckPassed||rec.technicalVerified){
      actions='<p>Technical checks passed. The requester still needs to perform the real task.</p>'+(data.canonical?button('Return to requester for verification','requester-route',st.ticketId):button('Ask '+escape(def.requester)+' to perform the task here','requester'));
    }else if(rec.fixApplied){actions='<p>'+escape(def.technicalCheck)+'</p>'+button(surface==='screen'?'Open verification tool':canScreen?'Use the local screen for verification':'Walk to the workstation for verification',surface==='screen'?'doors-test-tool':canScreen?'screen':'route',canScreen?null:canonicalStation(st.ticketId,true),' class="day-primary"');}
    else if(rec.hypothesis){
      var needsHold=data.canonical?st.ticketId==='plating_workstation_down'&&!(gs().meta.dayOperatorHolds||{})[st.ticketId]:!rec.authorized;
      var repairView=data.canonical?'screen':def.repairSurface||'screen';
      actions='<p>'+escape(def.remediation)+'</p>'+(needsHold?button(escape(data.canonical?'Coordinate operator hold with Amit':'Confirm the agreed change window'),'authorize',null,' class="day-primary"'):surface!==repairView?button(repairView==='physical'?'Inspect the external connector to apply the repair':canScreen?'Use the local screen to apply the repair':'Walk to the workstation to apply the repair',repairView==='screen'&&!canScreen?'route':repairView,repairView==='screen'&&!canScreen?canonicalStation(st.ticketId,true):null):button(physical?'Apply the supported repair':'Open repair tool',physical?'repair':'doors-repair-tool',null,' class="day-primary"'));
    }else actions='<p>Which explanation accounts for the observations?</p>'+def.hypotheses.map(function(h){return button(escape(h.label),'hypothesis',h.id);}).join('');
    var count=rec.evidence.length,phases=[count>0,!!rec.hypothesis,!!rec.fixApplied,done];
    var request='<div class="day-request"><span class="day-eyebrow">'+escape(def.requester)+'</span><h3>'+escape(def.symptom)+'</h3><p>'+escape(def.humanNeed)+'</p></div>';
    var notes='<ol class="day-progress">'+['Observe','Diagnose','Repair','Verify'].map(function(p,i){return '<li data-done="'+phases[i]+'">'+p+'</li>';}).join('')+'</ol><h3>Evidence · '+count+' / '+all.length+'</h3>'+
      (count?rec.evidence.map(function(id){var e=all.find(function(x){return x.id===id;});return e?'<div class="day-evidence-item"><strong>'+escape(e.label)+'</strong>'+escape(e.text)+'</div>':'';}).join(''):'<p class="day-empty">Inspect the equipment or run a diagnostic to record an observation.</p>')+'<div class="day-actions">'+actions+'</div>';
    if(!physical)return display(st,doorsScreen(st,data,request+notes),data,canScreen);
    var html='<section class="day-console" aria-labelledby="day-device-title"><header class="day-console-header"><div><span class="day-eyebrow">DAY SHIFT / '+escape(st.roomName||st.roomId||st.zoneId||'FIELD SERVICE')+'</span><h2 id="day-device-title">'+escape(title)+'</h2></div>'+button('Return to floor','exit',null,' class="day-close"')+'</header>'+
      '<nav class="day-stage-nav" aria-label="Device views">'+button('01 · Inspect equipment','physical',null,' aria-pressed="true"')+(canScreen?button('02 · Open Doors','screen'):'')+'<span class="day-stage-note">'+escape(def.title)+'</span></nav>'+
      '<div class="day-workspace"><main class="day-main">'+request+visual+(active.notice?'<div class="day-observation" role="status"><strong>'+(active.error?'Review the evidence':'Field note')+'</strong><p>'+escape(active.notice)+'</p></div>':'')+'</main><aside class="day-evidence">'+notes+'</aside></div><footer class="day-console-footer"><span>Progress saves after each accepted action · Esc to leave</span></footer></section>';
    display(st,html,data,canScreen);
  }
  function display(st,html,data,canScreen){
    var owner=active,version=++owner.view,box=root.document.getElementById('dlg-text');
    var previous=root.document.activeElement,inside=box.contains&&box.contains(previous);
    var pane=inside&&box.querySelector('.doors-pane'),scroll=pane&&pane.scrollTop;
    var workspace=box.querySelector('.day-workspace'),evidence=box.querySelector('.day-evidence');
    var workspaceTop=workspace&&workspace.scrollTop,evidenceTop=evidence&&evidence.scrollTop;
    var previousWindow=pane&&pane.parentElement.getAttribute('aria-label');
    box.onclick=null;box.innerHTML=html;
    var notes=box.querySelector('details.day-case-notes');
    if(notes&&notes.tagName==='DETAILS'){
      notes.open=!!owner.notesOpen;
      notes.ontoggle=function(){if(owner.view===version)owner.notesOpen=notes.open;};
    }
    var buttons=Array.from(box.querySelectorAll('[data-day-action]'));
    buttons.forEach(function(b){b.onclick=function(){
      if(active!==owner||owner.view!==version||!gs().inDialog||!guard(st))return false;
      unlock();var a=b.dataset.dayAction,v=b.dataset.value;
      if(a==='case-source')return root.TechOpsDayDoors.openSource(box,v);
      if(a==='exit')return exit();
      if(a==='route')return routeTo(v);
      if(a==='requester-route')return goRequester(v);
      if(a==='physical'||a==='screen'){
        if(a===active.surface||(a==='screen'&&!canScreen))return;
        active.surface=a;active.notice='';active.error=false;active.doors=null;
        if(root.TechOpsDayAudio)root.TechOpsDayAudio.onContext(a==='screen'?'desktop':'inspection');
        cue('transition');render();return;
      }
      if(a==='doors-retry'){doorsLoadFailed=false;render();return;}
      if(a.startsWith('doors-')&&active.surface==='screen'&&root.TechOpsDayDoors){
        root.TechOpsDayDoors.handle(a,v,st,data,owner,function(type,id){return transact(type,id,false);},
          function(){root.TechOpsCampaignNativeAct1.recordAccessEvidence(true);});
        if(active===owner&&gs().inDialog)render();
        return;
      }
      transact(a,v);
    };});
    gs().dayInteraction=owner.surface==='screen'?'workstation':'inspect';
    if(workspace&&owner.surface==='physical'){
      box.querySelector('.day-workspace').scrollTop=workspaceTop;
      box.querySelector('.day-evidence').scrollTop=evidenceTop;
    }
    if(inside){
      var nextPane=box.querySelector('.doors-pane');
      if(nextPane&&previousWindow===nextPane.parentElement.getAttribute('aria-label'))nextPane.scrollTop=scroll;
      var visible=buttons.filter(b=>b.getClientRects().length);
      var same=visible.find(function(b){return b.dataset.dayAction===previous.dataset.dayAction&&b.dataset.value===previous.dataset.value&&b.classList.contains('day-hotspot')===previous.classList.contains('day-hotspot');});
      if(nextPane&&previousWindow!==nextPane.parentElement.getAttribute('aria-label'))same=null;
      var next=same||box.querySelector('[data-doors-heading]')||visible.find(b=>b.dataset.dayAction==='doors-task')||visible.find(b=>b.dataset.dayAction==='doors-open')||visible[0];
      if(next)next.focus({preventScroll:!!same});
    }
  }
  function openDevice(station){
    station=stationById(typeof station==='string'?station:station&&station.id);
    if(station&&station.id==='mike_desk'){if(!desktopNearby()||gs().inBattle)return false;var opened=root.TechOpsCampaignNativeAct1.openWorkstation();if(opened)clearRouteMark('mike_desk');return opened;}
    if(!guard(station))return false;
    if(station.id==='west_rack'){unlock();clearRouteMark(station.id);return openWorkplace('west');}
    if(station.caseId&&(!root.TechOpsDayCases.ids().includes(station.caseId)||(['laptop_dock_link','printer_queue_blocked'].includes(station.caseId)&&!(root.TechOpsDayWorkplace&&root.TechOpsDayWorkplace.tracksField(station.caseId)))))return openWorkplace('field',station.id);
    if(station.ticketId&&CANON[station.ticketId]){
      var state=campaign(),followup=state.flags.tuesday_morning_reached&&root.TechOpsCampaign.workdayHandoff(state).find(function(item){return item.ticketId===station.ticketId;});
      if(followup&&followup.kind!=='carryover'){clearRouteMark(station.id);return root.TechOpsCampaignNativeAct1.openWorkdayFollowup(station.ticketId);}
    }
    if(CANON[station.ticketId]&&!root.TechOpsCampaignInvestigations){notify('Diagnostic tools are still loading. Try again in a moment.');return false;}
    returnFocus=root.document.activeElement;unlock();root.dlg('FIELD SERVICE','',[]);
    active={stationId:station.id,surface:station.id==='security_workstation'?'screen':'physical',notice:'',error:false,view:0};var d=root.document.getElementById('dialogue');d.classList.add('day-device-mode');d.setAttribute('aria-labelledby','day-device-title');root.document.body.classList.add('day-device-open');
    if(root.TechOpsDayAudio)root.TechOpsDayAudio.onContext(active.surface==='screen'?'desktop':'inspection');cue('transition');render();d.querySelector('button').focus();clearRouteMark(station.id);return true;
  }
  function goRequester(ticketId){var s=gs(),key=ticketId==='shipping_cannot_print'?'shipping':'plating';s.meta.dayRouteTarget=key;if(world())world().route(key);exit();notify('Return to the '+(key==='shipping'?'Shipping clerk':'Plating operator')+' to verify the actual task.');syncHud();}
  function requesterNearby(ticketId){
    var s=gs(),key=ticketId==='shipping_cannot_print'?'shipping':'plating',p=s&&s.meta&&s.meta.campaignAct1Native&&s.meta.campaignAct1Native[key];
    return !!(CANON[ticketId]&&isDay()&&!s.inBattle&&p&&Math.abs(s.px-p.x)+Math.abs(s.py-p.y)<=1);
  }
  function talk(ticketId){
    if(!requesterNearby(ticketId))return false;
    var contactKey=ticketId==='shipping_cannot_print'?'shipping':'plating';
    var N=root.TechOpsCampaignNativeAct1,C=campaign(),data=CANON[ticketId];if(!data)return false;
    clearRouteMark(contactKey);
    if(!C.flags.day_work_unlocked){root.dlg(data.requester,'The shift is paused. Finish the morning at Mike’s desk before taking field work.',[{t:'Mark the route to Mike’s desk',f:function(){routeTo('mike_desk');}},{t:'Back',f:root.closeDlg}]);return true;}
    if(C.tickets[ticketId])return N.openTicketFollowUp(ticketId);
    var I=root.TechOpsCampaignInvestigations,rec=I&&I.getRecord(C,ticketId);
    if(rec&&(rec.phase==='workaround_verify'||rec.technicalCheckPassed)){
      var shown=I.fieldVerification(ticketId,data.requester,rec,function(){return owner===targetMenuOwner&&requesterNearby(ticketId)&&gs().inDialog;},function(){
        clearRouteMark(contactKey);cue(rec.technicalCheckPassed?'restored':'verify');
      });
      var owner=targetMenuOwner;return shown;
    }
    world().markBriefed(contactKey);
    var shipping=ticketId==='shipping_cannot_print';
    var request=shipping?'“The printer says Ready. My customs labels vanish when I send them. If I can’t label those cartons, they stay on the dock.”':'“I can sign in, but the production app won’t reconnect. I need my station back before I can run the next job.”';
    var reply=shipping?'“Show me the printer first. When it’s back, I want to see your label come out.”':'“Amit owns the change. I’ll check the workstation with him. We’ll get your go-ahead before we touch the service.”';
    var next=world().ticketObjective(ticketId,C);
    root.dlg(data.requester,request+'<br><br><b>Mike</b><br>'+reply,[{t:'Mark the route to the equipment',f:function(){routeTo(next?next.target:canonicalStation(ticketId,false));}},{t:'Back to floor',f:root.closeDlg}]);return true;
  }
  function nearbyTargets(){
    var s=gs(),w=world();if(!isDay()||!w)return [];var result=w.nearby().slice(),native=s.meta&&s.meta.campaignAct1Native||{};
    [{id:'standup',label:s.day>=2?'Shift handoff board':'Morning standup board'},{id:'shipping',label:'Shipping clerk',ticketId:'shipping_cannot_print'},{id:'plating',label:'Plating operator',ticketId:'plating_workstation_down'},{id:'access',label:'Security Ops'}].forEach(function(item){var p=native[item.id];if(p&&Math.abs(s.px-p.x)+Math.abs(s.py-p.y)<=1)result.push(Object.assign({},item,{kind:'contact',x:p.x,y:p.y}));});
    var coworkers=typeof COWORKERS!=='undefined'?COWORKERS:[];
    var people=(s.npcs||[]).map(function(n){return {npc:n,handler:n.ambient?'ambientTalk':'ticketFlow'};}).concat(coworkers.map(function(n){return {npc:n,handler:'coworkerTalk'};}));
    if(typeof MAYA!=='undefined')people.push({npc:MAYA,handler:'mktShop'});
    people.forEach(function(entry){var n=entry.npc;if(Math.abs(s.px-n.x)+Math.abs(s.py-n.y)>1||result.some(function(item){return item.kind==='contact'&&item.x===n.x&&item.y===n.y;}))return;result.push({id:'person:'+(n.id||n.name),kind:'person',label:n.name,npc:n,handler:entry.handler,x:n.x,y:n.y});});
    return result;
  }
  function targetResolution(){
    var options=nearbyTargets(),s=gs(),route=s&&s.meta&&s.meta.dayRouteTarget,target=options.some(function(item){return item.kind==='person';})?null:options.find(function(item){return item.id===route;});
    return {options:options,target:target||(options.length===1?options[0]:null),choose:options.length>1&&!target};
  }
  function targetLabel(item){return item.kind==='person'?'Talk to '+item.label:item.kind==='contact'?(item.id==='standup'?'Read '+item.label:'Talk to '+item.label):item.id==='mike_desk'?'Use Mike’s workstation':'Inspect '+item.label;}
  function actOnTarget(item){
    if(!nearbyTargets().some(function(current){return current.id===item.id&&current.kind===item.kind;}))return false;
    if(item.kind==='person'){var handler=root[item.handler];if(typeof handler!=='function')return false;handler(item.npc);return true;}
    if(item.kind!=='contact')return openDevice(item);
    if(item.ticketId)return talk(item.ticketId);
    var n=root.TechOpsCampaignNativeAct1;if(item.id==='standup'){clearRouteMark('standup');return gs().day>=2?n.openWorkdayHandoff():n.openStandup();}
    if(item.id==='access'){
      var c=campaign();clearRouteMark('access');
      if(!c.flags.day_work_unlocked){root.dlg('SECURITY OPS','“Catch me after you clock in. There’s a badge report I’d like you to look at.”',[{t:'Back to floor',f:root.closeDlg}]);return true;}
      world().markBriefed('access');
      var request=c.assignments.impossible_access_event==='security'?'“We took the access review. The badge system accepted the credential. We couldn’t corroborate a person on camera. I’ve left the report on our workstation.”':'“The badge system accepted the credential. The camera gives us no physical match. You’ve got the review. Both records are on our workstation.”';
      root.dlg('SECURITY OPS',request+'<br><br><b>Mike</b><br>“I’ll keep the badge result and the camera result separate in the record.”',[{t:'Walk to Security workstation',f:function(){return routeTo('security_workstation');}},{t:'Back to floor',f:root.closeDlg}]);return true;
    }return false;
  }
  function interact(){
    var s=gs();if(!isDay()||s.inDialog||s.inBattle)return false;
    if(world())world().ensureWorld();
    var resolution=targetResolution();if(!resolution.options.length)return false;
    if(resolution.target){actOnTarget(resolution.target);return true;}
    var owner,options=resolution.options.map(function(item){return {t:targetLabel(item),f:function(){if(owner!==targetMenuOwner||!gs().inDialog)return false;return actOnTarget(item);}};});
    options.push({t:'Back to floor',f:root.closeDlg});root.dlg('NEARBY / CHOOSE AN INTERACTION','You are beside more than one person or device. Choose what Mike should do.',options);owner=++targetMenuOwner;return true;
  }
  function workstationSkin(name){
    var d=root.document&&root.document.getElementById('dialogue');if(!d)return;
    if(desktopNearby()&&/WORKSTATION|COMPANY|PEOPLE BEHIND THE FLIGHT|MIKE \/\//.test(name)){d.classList.add('day-workstation');gs().dayInteraction='workstation';}
  }
  var standupTimer=null,entryState=null,wasInOffice=false;
  function standupScene(decision){
    var s=gs(),i=0;
    var shots=[['NICK','Morning. Shipping has a label problem, Plating has a workstation down, and Security has an access record that needs explaining.'],['AMIT','I’ll own Plating. We coordinate with the operator before touching the production session.'],['BRANDON','Shipping says the printer is ready, but the labels disappear. We need to follow the job, not assume the printer is broken.'],['DANIEL','Make the ownership clear before we scatter. Mike, do you want the access investigation, or should Security take that one?']];
    function finish(){if(gs()!==s||!s.inDialog)return;delete s.dayStandupSpeaker;if(root.document)root.document.body.classList.remove('day-standup-open');s.meta.dayStandupIntroSeen=s.day;if(typeof root.save==='function')root.save();decision();}
    function show(){
      if(gs()!==s||s.nightMode)return;var shot=shots[i];
      s.dayStandupSpeaker=shot[0];
      if(root.document)root.document.body.classList.add('day-standup-open');
      root.dlg('STANDUP SCENE // '+shot[0],'<small>08:55 · IT DEPARTMENT · '+(i+1)+' / '+shots.length+'</small><br><br><b>'+shot[0]+'</b><br><br>“'+shot[1]+'”',[
        {t:i===shots.length-1?'Decide the assignments':'Continue standup',f:function(){if(owner!==targetMenuOwner||!s.inDialog)return;if(i===shots.length-1)finish();else{i++;show();}}},
        {t:'Skip to assignments',f:function(){if(owner===targetMenuOwner)finish();}}
      ]);
      var owner=targetMenuOwner;
      if(i<shots.length-1)standupTimer=root.setTimeout(function(){if(gs()===s&&s.inDialog&&owner===targetMenuOwner){i++;show();}},5500);
    }
    show();return true;
  }
  function checkOfficeEntry(){
    var s=gs();if(!s||!s.map||s.nightMode||s.day!==1)return;
    var inside=s.room?s.room.id==='itdept':s.px>=28&&s.px<=41&&s.py>=10&&s.py<=17;
    if(entryState!==s){entryState=s;wasInOffice=false;}
    if(!inside){wasInOffice=false;return;}
    if(wasInOffice||s.inDialog||s.inBattle||s.gameOver||s.meta&&s.meta._standaloneMode)return;
    var title=root.document.getElementById('title-screen');if(title&&!title.classList.contains('hidden'))return;
    wasInOffice=true;var c=campaign();if(!c.flags.standup_completed&&root.TechOpsCampaignNativeAct1){clearRouteMark('standup');root.TechOpsCampaignNativeAct1.openStandup();}
  }
  function syncHud(){
    if(root.document)checkOfficeEntry();
    if(!root.document)return;if(active&&!isDay())release();var s=gs();
    var inRoom=!!(s&&s.room&&!s.nightMode);
    if(root.document.body.classList.contains('day-room-visible')!==inRoom)root.document.body.classList[inRoom?'add':'remove']('day-room-visible');
    var visible=isDay()&&!s.inDialog&&!s.inBattle;var title=root.document.getElementById('title-screen');if(title&&!title.classList.contains('hidden'))visible=false;
    if(!hud){hud=root.document.createElement('section');hud.id='day-route-hud';hud.setAttribute('aria-label','Day shift objective');root.document.body.appendChild(hud);
      routeStatus=root.document.createElement('div');routeStatus.id='day-floor-announcement';routeStatus.setAttribute('role','status');routeStatus.setAttribute('aria-live','polite');root.document.body.appendChild(routeStatus);
    }
    if(hud.hidden!==!visible)hud.hidden=!visible;
    if(root.document.body.classList.contains('day-route-visible')!==visible)root.document.body.classList[visible?'add':'remove']('day-route-visible');
    if(!visible){lastHud='';return;}
    var w=world();if(!w)return;w.ensureWorld();var objective=w.nextObjective()||{},resolution=targetResolution(),nearby=resolution.target;
    var target=s.meta.dayRouteTarget||objective.stationId||objective.target||objective.id||'mike_desk';
    var marked=s.meta.dayRouteTarget&&w.currentRoute();
    if(s.meta.dayRouteTarget&&(!marked||!marked.target||marked.target.id!==target))marked=w.route(target);
    var contactNames={shipping:'Shipping clerk',plating:'Plating operator',standup:s.day>=2?'Shift handoff board':'Morning standup board',access:'Security Ops',sector04Door:'Sector 04 entrance'};
    var tracked=marked&&(marked.target||stationById(target));
    var destination=marked&&(contactNames[target]||tracked&&tracked.label);
    var status=destination&&(marked.status==='arrived'?'At ':marked.ok?'Route to ':'Route blocked · ')+destination;
    var detour=destination&&target!==objective.target;
    var data={title:detour?'Destination · '+destination:objective.label||'Day shift',detail:detour?'':objective.detail||'',target:target,status:detour?(marked.status==='arrived'?'At destination':marked.ok?'Follow the floor guide':'Route blocked'):destination?status:'',phase:detour?'':objective.phase||'',interaction:resolution.choose?'Choose nearby interaction':nearby?targetLabel(nearby):''};
    var count=marked&&marked.ok?marked.steps:null;
    if(hud._steps!==count){
      hud._steps=count;
      var meter=hud.querySelector('.day-steps');
      if(meter)meter.textContent=count>0?count+' steps':'';
    }
    var key=JSON.stringify(data);if(key===lastHud)return;lastHud=key;
    var announcement=[data.title,data.status].filter(Boolean).join('. ');
    if(announcement!==lastAnnouncement){lastAnnouncement=announcement;routeStatus.textContent=announcement;}
    var focus=root.document.activeElement;
    var focusSelector=focus===hud.querySelector('[data-day-route]')?'[data-day-route]':focus===hud.querySelector('[data-day-jobs]')?'[data-day-jobs]':focus===hud.querySelector('[data-day-interact]')?'[data-day-interact]':null;
    hud.innerHTML='<div class="day-objective" data-phase="'+escape(data.phase)+'"><span class="day-step-head">Field service <b class="day-steps">'+(count>0?count+' steps':'')+'</b></span><strong>'+escape(data.title)+'</strong>'+(data.detail?'<small>'+escape(data.detail)+'</small>':'')+(data.status?'<span class="day-route-status">'+escape(data.status)+'</span>':'')+'</div>'+
      '<button type="button" data-day-route>Show floor route</button><button type="button" data-day-jobs>Field service board</button>'+
      (data.interaction?'<button type="button" class="day-nearby" data-day-interact><kbd>E / A</kbd> '+escape(data.interaction)+'</button>':'');
    hud.querySelector('[data-day-route]').onclick=function(){cue('inspect');routeTo(target);};hud.querySelector('[data-day-jobs]').onclick=openBoard;
    var nearbyButton=hud.querySelector('[data-day-interact]');if(nearbyButton)nearbyButton.onclick=interact;
    if(focusSelector){var restored=hud.querySelector(focusSelector)||hud.querySelector('[data-day-route]');restored.focus();}
  }
  function openBoard(){
    var s=gs();if(!isDay()||s.inDialog||s.inBattle)return;
    unlock();
    returnFocus=root.document.activeElement;
    root.dlg('FIELD SERVICE BOARD','<p role="status">Opening the shift queue…</p>',[{t:'Back to floor',f:exit}]);
    var owner=++workplaceLoadOwner;
    function valid(){return owner===workplaceLoadOwner&&gs()===s&&s.inDialog&&isDay()&&!s.inBattle;}
    Promise.all([
      loadModule('runtime_day_board.js','TechOpsDayBoard'),
      loadModule('runtime_day_workplace_model.js','TechOpsDayWorkplaceModel')
    ]).then(function(modules){
      if(!valid())return;
      s.dayInteraction='board';
      modules[0].open(s,campaign(),valid);
    }).catch(function(){
      if(valid())root.dlg('FIELD SERVICE BOARD','The queue could not open.',[{t:'Retry',f:function(){exit();openBoard();}},{t:'Back to floor',f:exit}]);
    });
  }
  function keydown(e){
    var desk=root.TechOpsDayDesktop&&root.TechOpsDayDesktop.active();
    var workplace=root.TechOpsDayWorkplace&&root.TechOpsDayWorkplace.active();
    if(!active&&!desk&&!workplace&&(!gs()||gs().dayInteraction!=='board'))return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit();return;}
    if(e.key==='Tab'){
      var list=Array.from(root.document.querySelectorAll('#dlg-text button:not(:disabled), #dlg-text input:not(:disabled), #dlg-text select:not(:disabled), #dlg-text textarea:not(:disabled), #dlg-text summary')).filter(b=>b.getClientRects().length);
      var first=list[0],last=list[list.length-1],focus=root.document.activeElement;
      if(!first)return;
      if(!list.includes(focus)||e.shiftKey&&focus===first){e.preventDefault();(e.shiftKey?last:first).focus();}
      else if(!e.shiftKey&&focus===last){e.preventDefault();first.focus();}
    }
    if(e.target.tagName==='INPUT'||/^(Arrow| |Enter$|[wasdemv]$)/i.test(e.key))e.stopPropagation();
  }
  if(root.document)root.document.addEventListener('keydown',keydown,true);
  root.TechOpsDayLink={status(s){
    if(!s?.meta||!Object.prototype.hasOwnProperty.call(s.meta,'workplace'))return 'idle';
    const model=root.TechOpsDayWorkplaceModel;
    if(!model&&!linkModelRequested&&root.document&&root.document.head){
      // Validate continued saves once; opening Jobs supplies the retry path.
      linkModelRequested=true;
      loadModule('runtime_day_workplace_model.js','TechOpsDayWorkplaceModel').catch(function(){});
    }
    if(!model||typeof model.validate!=='function'||typeof model.westState!=='function')return 'unverified';
    try{
      const record=s.meta.workplace;
      model.validate(record);
      const state=model.westState(Object.prototype.hasOwnProperty.call(record,'west')?record.west:[]);
      return !state.events.length?'idle':state.complete?'complete':state.events.includes('test')?'restored':state.fixed?'carrier':'reported';
    }catch(_){return 'unverified';}
  }};
  root.TechOpsDayExperience={VERSION:2,targetResolution:targetResolution,loadWorkplace:loadWorkplace,openWorkplace:openWorkplace,standupScene:standupScene,sideDeskNearby:sideDeskNearby,openDevice:openDevice,talk:talk,interact:interact,routeTo:routeTo,clearRoute:clearRouteMark,requireDesk:requireDesk,desktopNearby:desktopNearby,release:release,exit:exit,render:render,syncHud:syncHud,workstationSkin:workstationSkin,transact:transact,active:function(){return active;},openBoard:openBoard};
})(typeof globalThis!=='undefined'?globalThis:this);

/* Desktop presentation; native campaign callbacks retain state authority. */
(function(root){
  'use strict';
  var serial=0,timer=null,current=null;
  var apps=[['QUEUE','▤','Service queue'],['TEAMS','◉','Team messages'],['ALERTS','△','Event viewer'],['COMPANY','◈','Company intranet'],['MUSIC','♫','Music'],['PROMPT','›_','Command prompt']];
  function esc(x){return String(x||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function release(){serial++;if(timer)root.clearTimeout(timer);timer=null;current=null;var d=root.document&&root.document.getElementById('dialogue');if(d)d.classList.remove('day-os-mode','day-film-mode');if(root.document)root.document.body.classList.remove('day-os-open');if(root.TechOpsDayAudio)root.TechOpsDayAudio.resume('opening-film');}
  function loadTheme(){
    var doc=root.document;
    if(!doc||!doc.head||doc.getElementById('day-doors-theme'))return;
    var link=doc.createElement('link');link.id='day-doors-theme';link.rel='stylesheet';link.href='runtime_day_doors.css?v=20261212-day-unified-r1';
    link.onerror=function(){link.remove();};doc.head.appendChild(link);
  }
  function valid(token){return token===serial&&root.S&&root.S.inDialog&&!root.S.inBattle&&root.TechOpsDayExperience.desktopNearby();}
  function present(name,body,options){
    if(!root.document||!root.TechOpsDayExperience||!root.TechOpsDayExperience.desktopNearby())return false;
    if(!/WORKSTATION|COMPANY|PEOPLE BEHIND THE FLIGHT|MORNING LISTENING|09:00 \/\/ DAY SHIFT/.test(name))return false;
    release();var token=serial,d=root.document.getElementById('dialogue'),box=root.document.getElementById('dlg-text');if(!d||!box)return false;
    loadTheme();current={name:name};d.classList.add('day-os-mode');root.document.body.classList.add('day-os-open');root.S.dayInteraction='workstation';box.onclick=null;
    var home=name==='MIKE // WORKSTATION',film=name==='PEOPLE BEHIND THE FLIGHT'||name==='MORNING LISTENING'||name==='09:00 // DAY SHIFT';
    var native=root.TechOpsCampaignNativeAct1;
    var app=name.split(' // ').pop(),icons=apps.map(function(a){return '<button type="button" class="os-icon" data-os-app="'+a[0]+'" aria-label="'+a[0]+'"><span aria-hidden="true">'+a[1]+'</span><b>'+a[0]+'</b><small>'+a[2]+'</small></button>';}).join('');
    box.innerHTML='<section class="os-desktop" aria-label="Doors desktop at Mike’s workstation"><div class="os-wallpaper"><span>Doors</span><p>AEROTECH · NEW HAVEN</p></div><nav class="os-icons" '+(home?'hidden':'')+' aria-label="Desktop applications">'+icons+'</nav><section class="os-window '+(home?'os-welcome':'')+'" aria-label="'+esc(app)+'"><header class="os-titlebar"><span>◈ &nbsp; '+esc(home?'MIKE / WORKSPACE':app)+'</span><div><button type="button" data-os-min aria-label="Minimize window">—</button><button type="button" data-os-max aria-label="Maximize window">□</button><button type="button" data-os-close aria-label="Close application">×</button></div></header><div class="os-address">'+esc(home?'doors://mike/home':'doors://'+app.toLowerCase().replace(/ /g,'-'))+'</div><div class="os-content">'+(home?'<span class="os-kicker">DAY '+esc(root.S.day)+' / MORNING SHIFT</span><h1>Good morning, Mike.</h1><p>Doors Workstation Edition</p><div class="os-shortcuts">'+icons+'</div>': '<h1>'+esc(app)+'</h1>')+'<div class="os-copy">'+body+'</div></div><div class="os-actions"></div></section><footer class="os-taskbar"><button type="button" data-os-home aria-label="Show desktop"><i class="doors-mark" aria-hidden="true"></i> <span>Doors</span></button><button type="button" class="os-task-name" data-os-task aria-label="Minimize current application">'+esc(home?'Workspace':app)+'</button><span class="os-session">MIKE · LOCAL SESSION</span><button type="button" data-os-exit>Leave computer</button></footer></section>';
    function bind(selector,fn){box.querySelectorAll(selector).forEach(function(el){el.onclick=function(){if(!valid(token))return false;if(root.TechOpsDayAudio)root.TechOpsDayAudio.emit('inspect');return fn(el);};});}
    bind('[data-os-app]',function(el){return native.openWorkstationTab(el.dataset.osApp);});
    if(root.TechOpsCampaign.load(root.localStorage).flags.day_work_unlocked)options=(options||[]).concat([{t:'Workplace operations',f:function(){root.TechOpsDayExperience.openWorkplace();}}]);
    function minimize(value){
      var win=box.querySelector('.os-window'),task=box.querySelector('[data-os-task]');
      win.classList.toggle('os-minimized',value);box.querySelector('.os-desktop').classList.toggle('os-show-desktop',value);
      box.querySelector('.os-icons').hidden=home&&!value;
      task.setAttribute('aria-label',value?'Restore current application':'Minimize current application');
      (value?task:box.querySelector('[data-os-min]')).focus();
    }
    bind('[data-os-home]',function(){if(film)return native.openWorkstation();minimize(true);});
    bind('[data-os-close]',function(){if(home)minimize(true);else native.openWorkstation();});
    bind('[data-os-exit]',function(){root.closeDlg();});
    bind('[data-os-min]',function(){minimize(true);});
    bind('[data-os-task]',function(){minimize(!box.querySelector('.os-window').classList.contains('os-minimized'));});
    bind('[data-os-max]',function(){box.querySelector('.os-window').classList.toggle('os-maximized');});
    var actions=box.querySelector('.os-actions');
    (options||[]).forEach(function(option){
      if(home&&apps.some(function(a){return a[0]===option.t;}))return;
      var b=root.document.createElement('button');b.type='button';b.textContent=option.t==='Combat sound & captions'?'Sound & captions':option.t;
      b.onclick=function(){if(valid(token))return option.f();};
      var slot=option.slot&&Array.from(box.querySelectorAll('[data-os-action-slot]')).find(function(el){return el.dataset.osActionSlot===option.slot;});
      (slot||actions).appendChild(b);
    });
    if(app==='PROMPT'){startPrompt(box,token);return true;}
    if(film)startFilm(name,box,actions,token);
    var focus=box.querySelector(film?'.os-actions button:not(:disabled)':home?'.os-shortcuts button':'.os-actions button');if(focus)focus.focus();
    return true;
  }
  function startPrompt(box,token){
    var content=box.querySelector('.os-content');
    content.innerHTML='<section class="doors-terminal"><h1>Doors Command Prompt</h1><pre role="log" aria-label="Command output"></pre><form><label>D:&#92;Mike&gt; <input aria-label="Command" maxlength="96" autocomplete="off" autocapitalize="none" spellcheck="false"></label><button type="submit">Run</button></form></section>';
    var form=content.querySelector('form'),input=form.querySelector('input'),output=content.querySelector('pre');
    var names=apps.filter(a=>a[0]!=='PROMPT').map(a=>a[0].toLowerCase());
    var help='help   dir   hostname   whoami   ver   cls   exit\nopen <app>   Launch an installed application.';
    output.textContent='Doors Workstation Edition\n'+help;
    form.onsubmit=function(event){
      event.preventDefault();
      if(!valid(token))return;
      var line=input.value.trim(),parts=line.toLowerCase().split(/\s+/),name=parts[0],reply;
      input.value='';
      if(!line)return;
      if(name==='open'&&parts.length===2&&names.includes(parts[1]))return root.TechOpsCampaignNativeAct1.openWorkstationTab(parts[1].toUpperCase());
      if(line.toLowerCase()==='exit')return root.TechOpsCampaignNativeAct1.openWorkstation();
      if(line.toLowerCase()==='cls')output.textContent='';
      else {
        var commands={help:help,dir:names.join('   '),hostname:'MIKE-WS',whoami:'AEROTECH / Mike',ver:'Doors Workstation Edition'};
        reply=parts.length===1&&Object.hasOwn(commands,name)?commands[name]:name==='open'?'Installed apps: '+names.join(', '):'Unknown command. Type help for local commands.';
        var history=(output.textContent+'\n> '+line+'\n'+reply).split('\n');
        output.textContent=history.slice(-50).join('\n');
      }
      output.scrollTop=output.scrollHeight;input.focus();
    };
    input.focus();
  }
  function startFilm(name,box,actions,token){
    root.document.getElementById('dialogue').classList.add('day-film-mode');
    var profile=name==='PEOPLE BEHIND THE FLIGHT',listening=name==='MORNING LISTENING';
    var shots=profile?[
      ['FIELD SYSTEMS','Every flight begins with people on the ground.','assets/campaign/workstation.corporate_aircraft_panel.png','wide'],
      ['FELICIA / SECURITY RESEARCH','Aircraft systems. Antenna racks. A violin case beside the work.','assets/campaign/workstation.corporate_aircraft_panel.png','pan'],
      ['PEOPLE BEHIND THE FLIGHT','Felicia Cruz · Violin','assets/campaign/workstation.felicia.video_frame.png','portrait'],
      ['SIGNAL INTERRUPTION','ORPHEUS','assets/campaign/workstation.corporate_aircraft_panel.png','signal'],
      ['PROFILE ENDS','Felicia Cruz · Systems Integrations','assets/campaign/workstation.felicia.video_frame.png','portrait']
    ]:listening?[
      ['RED IN THE MIRROR','Now playing','assets/campaign/workstation.corporate_aircraft_panel.png','wide']
    ]:[['09:00 / NEW HAVEN','Outbound cartons are waiting on customs labels.','assets/campaign/shipping.dock_background.png','wide'],['DAY SHIFT','Plating is holding the next job.','assets/campaign/plating.line_background.png','pan']];
    var content=box.querySelector('.os-content'),i=0;
    if(profile&&root.TechOpsDayAudio)root.TechOpsDayAudio.duck('opening-film',.22);
    var finish=Array.from(actions.querySelectorAll('button')).find(function(b){return b.textContent==='Finish video';});if(finish)finish.disabled=true;
    function shot(){if(!valid(token))return;var s=shots[i];content.innerHTML='<div class="day-film-shot '+s[3]+'"><img src="'+s[2]+'" alt="'+esc(s[0])+'"><div class="day-film-shade"></div><div class="day-film-caption" aria-live="polite"><small>'+esc(s[0])+'</small><h2>'+esc(s[1])+'</h2></div><div class="day-film-progress">'+shots.map(function(_,n){return '<i class="'+(n<=i?'seen':'')+'"></i>';}).join('')+'</div></div>';if(i<shots.length-1)timer=root.setTimeout(function(){i++;shot();},s[3]==='signal'?650:4200);else{if(finish)finish.disabled=false;next.textContent='Replay scene';}}
    var next=root.document.createElement('button');next.type='button';next.textContent='Next shot';next.onclick=function(){if(!valid(token))return;root.clearTimeout(timer);i=i<shots.length-1?i+1:0;shot();};actions.appendChild(next);shot();
  }
  root.TechOpsDayDesktop={present:present,release:release,loadTheme:loadTheme,active:function(){return current;}};
})(typeof globalThis!=='undefined'?globalThis:this);
