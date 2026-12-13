/* Read-only Day dispatch. Route and repair authority stays at the destination. */
(function(root){
  'use strict';
  const doc=root.document;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const own=(object,key)=>Object.prototype.hasOwnProperty.call(object,key);
  function linkedSummary(s){
    const model=root.TechOpsDayWorkplaceModel;
    if(!model||typeof model.validate!=='function'||typeof model.summary!=='function'||typeof model.westState!=='function'){
      return {issue:'Workplace progress is unverified while its diagnostic model is unavailable.'};
    }
    try{
      // A fresh or legacy save is projected only. Opening the board cannot
      // install defaults, repair a record or grant incident completion.
      const record=s.meta&&own(s.meta,'workplace')?s.meta.workplace:model.create(s.day);
      model.validate(record);
      return {release:model.summary(record,{day:s.day,clock:s.clock}).release,
        west:model.westState(own(record,'west')?record.west:[])};
    }catch(_){return {issue:'Saved workplace progress needs review. Verification is unavailable; the record is unchanged.'};}
  }
  // Small pixel illustrations at the same scale as the floor tiles.
  function badge(id){
    const parts={
      shipping_cannot_print:
        '<path fill="#93aebb" d="M8 4h15v8h5v12h-4v3H7v-3H4V12h4z"/><path fill="#d7f0f0" d="M10 2h11v10H10zM8 14h16v2H8z"/><path fill="#45627b" d="M12 5h7v1h-7zM5 17h22v6H5z"/><path fill="#0a1b2c" d="M8 20h16v3H8z"/><path fill="#ffcb7c" d="M10 21h12v9H10z"/><path stroke="#5a422b" stroke-dasharray="1 1 2 1" stroke-width="4" d="M12 26h8"/><path fill="#74ffe4" d="M24 13h2v2h-2z"/>',
      plating_workstation_down:
        '<path fill="#798fa3" d="M3 5h26v18H18v3h6v2H8v-2h6v-3H3z"/><path fill="#bfd5e6" d="M3 4h26v2H3zM3 6h2v15H3z"/><path fill="#0a2638" d="M6 7h20v13H6z"/><path stroke="#86f5ea" fill="none" stroke-width="2" d="M7 14h4v-4h4v7h4v-4h6"/><path fill="#ffc367" d="M22 16h8v9h-8z"/><path fill="#62391b" d="M25 17h2v4h-2zM25 22h2v2h-2z"/>',
      impossible_access_event:
        '<path fill="#8ba6bb" d="M5 6h22v23H5z"/><path fill="#c8deeb" d="M5 6h20v21H5z"/><path fill="#34485d" d="M11 8h10v2H11zM8 12h9v10H8zM19 13h4v2h-4zM19 17h4v2h-4zM8 24h15v1H8z"/><path fill="#73d7de" d="M11 13h3v4h-3zM10 18h5v3h-5z"/><path fill="#ffc56e" d="M14 1h4v8h-4z"/>'
    };
    return '<svg class="dispatch-mark" viewBox="0 0 32 32" aria-hidden="true" shape-rendering="crispEdges">'+(parts[id]||'')+'</svg>';
  }
  function open(s,campaign,valid){
    const api=root.TechOpsDayExperience, w=root.TechOpsDayWorld;
    const modal=doc.getElementById('dialogue'),box=doc.getElementById('dlg-text');
    const cards=root.TechOpsCampaignNativeAct1.dayQueue(campaign);
    const objective=w.nextObjective(),unlocked=campaign.flags.day_work_unlocked;
    const clock=[Math.floor(s.clock/60),s.clock%60].map(v=>String(v).padStart(2,'0')).join(':');
    const linked=linkedSummary(s),incident=linked.release;
    const verified=incident?Number(incident.qualityVerified)+Number(incident.assemblyVerified):null;
    const events=linked.west?.events||[],westCount=linked.west?.verified;
    const west='<button class="dispatch-linked west-page" data-panel="west"><span><small>West Wing &nbsp; / &nbsp; INC-307</small><b>'+
      (linked.issue?'West Wing progress unverified':linked.west.complete?'West Wing back online':events.includes('test')?'Link up · callbacks due':linked.west.fixed?'Verify the West Wing link':events.includes('link')?'Check the patch rack':events.includes('receive')?'Three teams waiting':'Scans stuck at Receiving')+
      '</b><span>'+(linked.issue?'Open the incident to review the existing record.':linked.west.complete?'All three workflows verified.':events.includes('receive')?'Receiving, labels and Cedar room.':'“It beeps. Nothing lands on the order.”')+'</span></span><strong>'+(linked.issue?'Unverified':events.length?westCount+' / 3':'New')+' →</strong></button>';
    const calls=w.stations().filter(st=>st.caseId&&st.available);
    const boardCSS='day-workplace-theme';
    if(!doc.getElementById(boardCSS)){
      const link=doc.createElement('link');
      link.id=boardCSS;link.rel='stylesheet';link.href='runtime_day_workplace.css?v=20261212-day-unified-r1';
      link.onerror=()=>link.remove();doc.head.appendChild(link);
    }
    modal.classList.add('day-board-mode');
    modal.setAttribute('aria-labelledby','dispatch-title');
    box.onclick=null;
    function route(id,label,name){
      return '<button data-go="'+esc(id)+'" aria-label="'+esc(name)+'">'+esc(label)+'<span aria-hidden="true"> →</span></button>';
    }
    function job(item){
      const current=item.target&&item.target===objective?.target;
      const label=current?objective.label:item.nextAction;
      return '<article data-tone="'+esc(item.tone)+'" data-current="'+!!current+'">'+
        '<div class="dispatch-line">'+badge(item.id)+'<div><small>'+esc(item.status)+'</small><h3>'+esc(item.title)+'</h3></div></div>'+
        '<p>'+esc(item.impact)+'</p><div class="dispatch-owner">'+esc(item.owner)+' · '+esc(item.verification)+'</div>'+
        (item.target?route(item.target,label,'Show route · '+(current?label:item.title)):'')+'</article>';
    }
    function list(){
      return '<div class="dispatch-list">'+calls.map(st=>{
        let def=null,status='Unverified';
        try{
          const cases=root.TechOpsDayCases;
          def=cases.definition(st.caseId);
          const records=s.meta?.dayCases;
          const rec=records&&own(records,st.caseId)?records[st.caseId]:cases.create(st.caseId);
          if(rec.caseId!==st.caseId)throw new Error('This record belongs to another service call.');
          const view=cases.summary(rec);
          status=view.complete?'Verified':view.phase==='requester'?'Awaiting requester':view.phase==='technical'?'Retest due':view.evidenceCount?'In progress':'Open';
        }catch(_){}
        return '<div><div><small>'+status+'</small><h3>'+esc(st.label)+'</h3><p>'+esc(def?.symptom||'Visit the equipment to inspect this request.')+'</p></div>'+route(st.id,'Show route',st.label+(status==='Verified'?' · verified':''))+'</div>';
      }).join('')+'</div>';
    }
    function paint(other){
      const additional=objective&&!cards.some(c=>c.target===objective.target);
      box.innerHTML='<section class="dispatch"><header><div><small>AeroTech · Day '+esc(s.day)+' · '+clock+'</small>'+
        '<h2 tabindex="-1" id="dispatch-title">'+(other?'Other service calls':'Field service board')+'</h2></div><button data-panel="exit">Back to floor</button></header>'+
        '<main>'+(other?'<button data-panel="queue">← Back to shift queue</button>'+list():
          (additional?route(objective.target,objective.label,'Show route · '+objective.label):'')+
          '<div class="day-field-queue">'+cards.map(job).join('')+'</div>'+
          (unlocked?(linked.issue?'<p class="dispatch-owner" role="status">'+esc(linked.issue)+'</p>':'')+'<div class="dispatch-pair">'+west+'<button class="dispatch-linked" data-panel="release"><span><small>Linked reports &nbsp; / &nbsp; DT-214</small><b>Quality + Assembly</b><span>'+(linked.issue?'Drawing progress could not be verified.':'Both teams need the current drawing.')+'</span></span><strong>'+(linked.issue?'Unverified':verified+' / 2 verified')+' &nbsp; →</strong></button></div>'+
          '<div class="dispatch-tools"><button data-panel="calls">Other service calls</button><button data-panel="work">Workplace operations · rooms, inventory &amp; remote</button></div>':''))+
        '</main></section>';
      const view=box.firstElementChild;
      view.querySelectorAll('button').forEach(b=>b.onclick=()=>{
        if(!valid()||!b.isConnected||view!==box.firstElementChild)return;
        root.TechOpsDayAudio?.emit('inspect');
        if(b.dataset.go)return api.routeTo(b.dataset.go);
        switch(b.dataset.panel){
          case 'exit':return api.exit();
          case 'work':return api.openWorkplace();
          case 'west':return api.openWorkplace('west');
          case 'release':return api.openWorkplace('release');
          case 'calls':return paint(true);
          case 'queue':return paint(false);
        }
      });
      view.querySelector('h2').focus({preventScroll:true});
    }
    paint(false);
  }
  root.TechOpsDayBoard={open};
})(globalThis);
