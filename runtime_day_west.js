/* West Wing service call. This view reads accepted decisions only. The
   workplace model and its save transaction own all service outcomes. */
(function(root){
  'use strict';
  const services=[
    ['receive','Receiving','scan','6 held','6 received','<path fill="#6996ae" d="M6 6h32v14H6zM9 21h8v12H9z"/><path fill="#c3e6ef" d="M5 4h30v4H5zM4 8h5v11H4z"/><path fill="#223e51" d="M13 9h26v9H13zM12 22h4v9h-4z"/><path fill="currentColor" d="M16 12h20v3H16zM25 23h1v9h-1zM28 23h3v9h-3zM33 23h1v9h-1zM36 23h2v9h-2z"/>'],
    ['labels','Label desk','print','No jobs','6 printed','<path fill="#83a7ba" d="M4 11h36v18H4z"/><path fill="#d5edf4" d="M9 3h26v9H9zM4 12h36v3H4z"/><path fill="#173142" d="M8 21h28v7H8zM13 6h14v2H13z"/><path fill="currentColor" d="M32 17h4v2h-4zM12 24h20v10H12z"/><path fill="#152e40" d="M15 27h2v5h-2zM19 27h1v5h-1zM22 27h3v5h-3zM27 27h2v5h-2z"/>'],
    ['call','Cedar room','meeting','Call lost','Connected','<path fill="#91b6cb" d="M2 6h40v22H2zM19 28h6v4h-6zM10 32h24v2H10z"/><path fill="#173245" d="M5 9h34v16H5zM17 2h10v5H17z"/><path fill="currentColor" d="M21 3h2v2h-2zM10 13h14v8H10zM26 15h3v-2h3v8h-3v-2h-3z"/>']
  ];
  function overview(a,bridge){
    const has=id=>a.includes(id), up=has('test');
    const devices=services.map(([id,title,check,down,ok,art],index)=>{
      const live=has(check),known=id==='receive'||has('receive');
      let state=live?ok:!known?'—':!has(id)?'Calling…':!up?down:'Check due';
      if(bridge&&!up&&id==='call')state='Using East cart';
      if(up&&!live&&id==='receive')state=has('reconcile')?'6 receipts':has('sync')?'1 overlap':'6 queued';
      if(up&&!live&&id==='labels')state=has('scan')?'6 queued':'On hold';
      return '<div data-tone="'+(live?'good':known?'wait':'')+'"><svg viewBox="0 0 44 36" shape-rendering="crispEdges" aria-hidden="true">'+art+'</svg><strong>'+(known?title:'Line '+(index+1))+'</strong><span>'+state+'</span></div>';
    }).join('');
    return '<div class="west-map" data-known="'+has('compare')+'" data-up="'+up+'">'+
      '<div class="west-core"><i></i>'+(up?'SW-2 · LINK VERIFIED':has('seat')?'SW-2 · CARRIER UP':has('compare')?'SW-2 · 07 DOWN':'WEST WING')+'</div>'+
      '<div class="west-bus" aria-hidden="true"><i></i></div><div class="west-ends">'+devices+'</div></div>';
  }
  function cartons(has){
    return '<div class="west-cartons" aria-label="Receiving batch">'+[616,617,618,619,620,621].map((n,i)=>{
      const matched=has('reconcile')||i===0;
      return '<div data-match="'+matched+'"><i></i><b>'+n+'</b><small>'+(has('print')?'LABEL':i===0?'EXISTS':matched?'FILED':'HELD')+'</small></div>';
    }).join('')+'</div>';
  }
  function slip(){
    return '<aside class="west-slip"><b>FACILITIES &nbsp; / &nbsp; WO 4412</b><span>Rack check signed off <strong>07:14</strong></span><span>Contractor pass issued <strong>07:36</strong></span><em>Mike’s note &nbsp; “Check whether both clocks agree.”</em></aside>';
  }
  function summary(events,button){
    if(!events?.length)return '';
    const state=root.TechOpsDayWorkplaceModel.westState(events);
    return '<div class="release-summary"><div><small>West Wing · INC-307</small><h3>'+state.verified+'/3 workflows verified</h3>'+
      (state.inspected?'<span>Check the timestamps on WO 4412. The sign-off predates the visitor pass.</span>':'')+'</div>'+button('Review West Wing','tab','west')+'</div>';
  }
  function html(state,ctx,owner,button,esc){
    const a=state.events, has=id=>a.includes(id), steps=root.TechOpsDayWorkplaceModel.WEST;
    const btn=id=>has(id)?'':button(steps[id].label+' · '+steps[id].minutes+' min','west_'+id);
    const rack=ctx.atRack&&has('link')&&!has('test');
    const complete=state.complete;
    let visual=rack?root.TechOpsPatchBay.html(state):overview(a,owner.probe?.bridge);
    let prompt='',intro='',actions='';
    if(!has('receive')){
      prompt='“Did I just receive these twice?”';
      intro='I scanned six cartons. The scanner beeped every time, but the order still says zero. Should I try again?';
      actions=btn('receive');
    }else if(!has('compare')){
      if(has('call')&&has('labels')){
        prompt='Where do the failures overlap?';
        intro='Compare the service monitor with the network log before asking anyone to retry.';
        actions=btn('compare');
      }else{
        prompt='Two more calls from the same wing';
        intro='The label desk is idle. A meeting ended mid-sentence. Find out what still works.';
        actions=btn('labels')+btn('call');
      }
    }else if(!has('link')){
      prompt='Which fault explains all three calls?';
      actions=btn('app')+btn('link')+btn('power');
    }else if(!state.fixed){
      if(!rack){
        prompt='Take the call to the floor';
        intro='Find the rack in the service aisle outside the data center. Inspect it with E or the A button. New lower-priority remote calls will wait for the link check.';
        actions=button('Show route to patch rack','route','west_rack');
      }else if(!state.inspected){
        prompt=state.traced?'Check the switch end':'Trace the West Wing lead';
        intro=state.traced?'Follow the lead to its numbered switch port. Inspect it before asking for a change window.':'The wiring register lists W-07. Start with the top row and follow the cable. Leave the live circuits in place.';
      }else if(!state.authorized){
        prompt='Who owns the change?';
        actions=btn('authorize');
      }else{
        prompt='Reseat the approved lead';
        intro='Only the connector in the close-up is cleared for service. Use the control below the rack.';
      }
    }else if(!has('test')){
      prompt='Does traffic actually pass?';actions=btn('test');
    }else if(complete){
      prompt='The pallet is moving again';
      intro='Six cartons received once. Six matching labels. Cedar is back on the call.';
      actions=button('View shift handoff','tab','report');
    }else{
      prompt=has('sync')&&!has('reconcile')?'Which scans should be sent?':'Check the work with each team';
      if(!has('scan'))intro='The label desk needs a confirmed order.'+(has('meeting')?'':' Cedar can rejoin independently.');
      if(has('print'))intro='The cartons are on their way. Cedar still needs to verify the call from their room.';
      actions=btn('meeting')+(!has('sync')?btn('sync'):!has('reconcile')?btn('reconcile')+btn('resend'):!has('scan')?btn('scan'):btn('print'));
    }
    if(has('call')&&!has('test')&&owner.probe?.done&&!owner.probe.bridge){
      actions+=button('Move Cedar to the East cart · 1 min','probe_bridge');
    }
    const progress=complete?'Resolved':has('test')?'Callbacks':has('seat')?'Link up':has('link')?'Field repair':has('receive')?'Investigating':'Incoming call';
    const latest=a[a.length-1], feedback=owner.notice||steps[latest]?.message;
    const warn=owner.error||steps[latest]?.sound==='reject';
    const log=a.slice().reverse().filter(id=>id!==latest).map(id=>'<li>'+esc(steps[id].message)+'</li>').join('');
    const inspectNote=state.inspected?slip():'';
    const left=visual+(has('sync')?cartons(has):'')+
      (has('compare')&&!has('link')?'<div class="west-log"><span>East &nbsp; / &nbsp; Both services reachable</span><span>West &nbsp; / &nbsp; Local power and ports up</span><span>SW-2 &nbsp; / &nbsp; 07 lost carrier</span></div>':'');
    return '<section class="west" data-rack="'+rack+'" data-complete="'+complete+'">'+
      '<header class="release-heading"><div><small>INC-307 &nbsp; / &nbsp; '+progress+'</small><h2 data-workplace-heading tabindex="-1">West Wing</h2></div><b>'+state.verified+' / 3 verified</b></header>'+
      '<div class="west-layout"><div class="west-visual">'+left+'</div><div class="west-work">'+
      (feedback?'<p role="status" class="workplace-feedback" data-error="'+!!warn+'">'+esc(feedback)+'</p>':'')+
      '<h3>'+prompt+'</h3>'+(intro?'<p>'+intro+'</p>':'')+
      '<div class="west-actions">'+actions+'</div>'+inspectNote+
      (log?'<details><summary>Service notes · '+(a.length-1)+'</summary><ol>'+log+'</ol></details>':'')+
      '</div></div></section>';
  }
  function focus(box,pane,owner){
    const state=owner.west;
    const bay=box.querySelector('.pb');
    let el=box.querySelector('[data-workplace-heading]');
    if(bay&&!state.fixed&&!owner.error&&(!state.inspected||state.authorized)){
      const selector=state.authorized?'[data-patch-seat]':state.traced?'[data-patch-inspect]':'[data-patch-trace]';
      el=box.querySelector(selector)||el;
    }else if(owner.notice){
      el=box.querySelector('.west-work h3')||el;
    }
    if(!el)return;
    if(el.tagName==='H3')el.tabIndex=-1;
    el.focus({preventScroll:true});
    if(!pane||!el.getBoundingClientRect)return;
    const bottom=el.getBoundingClientRect().bottom;
    const rect=pane.getBoundingClientRect();
    const plug=bay&&box.querySelector('.pb-close');
    if(plug&&!state.authorized&&bottom+70>rect.bottom){
      // Preserve the side view above the authorization prompt on narrow screens.
      pane.scrollTop=Math.max(0,plug.getBoundingClientRect().top-rect.top-4);
    }else if(bottom+70>rect.bottom){
      const target=el.tagName==='H3'?box.querySelector('.west-work'):el;
      pane.scrollTop=Math.max(0,target.getBoundingClientRect().top-rect.top-(el.tagName==='H3'?8:rect.height*.55));
    }
  }
  root.TechOpsWestView={html,focus,summary};
})(globalThis);
