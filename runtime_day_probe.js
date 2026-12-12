/* East training bay. The waveform and accessible readout describe the same
   simulated signal. No recorder, live call, or device permission is required. */
(function(root){
  'use strict';
  const traces=new Map();
  const legend={probe:'Clear pair',reverb:'Echo · +368 ms',faint:'Low level'};
  function scope(cue) {
    if(!cue)return '<div class="av-idle">Awaiting test</div>';
    if(traces.has(cue))return traces.get(cue);
    const pcm=root.TechOpsDayFoley?.make(cue,16000);
    if(!pcm)return '<div class="av-idle">'+legend[cue]+'</div>';
    let d='';
    for(let i=0;i<144;i++){
      let peak=0;
      for(let j=Math.floor(i*pcm.length/144);j<(i+1)*pcm.length/144;j++)peak=Math.max(peak,Math.abs(pcm[j]));
      const h=Math.max(.65,Math.round(86*peak));
      d+='M'+(2+4*i)+' '+(50-h)+'v'+(2*h);
    }
    const svg='<svg aria-hidden="true" viewBox="0 0 576 100" preserveAspectRatio="none"><path stroke="currentColor" stroke-width="2.6" d="'+d+'"/></svg>';
    traces.set(cue,svg);return svg;
  }
  function signal(state,id){
    if(!state.events.includes(id))return null;
    return state.retested?'probe':id==='local'?state.fault.localCue:state.fault.farCue;
  }
  function line(state,id,button,here,last){
    const local=id==='local', cue=signal(state,id);
    const label=local?'At the table':'At the far end';
    return '<article class="av-strip" data-kind="'+(cue||'idle')+'"><div class="av-meta"><b><i></i>'+label+'</b><span>'+(cue?legend[cue]:'UNTESTED')+'</span></div>'+
      '<div class="av-scope" data-live="'+(!!cue&&(last===id||last==='retest'))+'">'+scope(cue)+'</div>'+
      (here?(cue?button('Replay '+(local?'table':'return')+' signal','replay',id):button((local?'Play at the cart':'Request a return test')+' · 2 min','probe_'+id)):'')+'</article>';
  }
  function html(state,ctx,owner,button,esc,west){
    const {events:a,fault:f}=state, here=ctx.atCart, last=a.at(-1), def=root.TechOpsDayWorkplaceModel.PROBE;
    const work=(title,body,buttons)=>'<h3>'+title+'</h3><p>'+body+'</p><div class="av-actions">'+buttons+'</div>';
    const variant=state.day%3, choices=['input','duplicate','output'];
    const verified=state.done;
    let next;
    if(verified){
      const bridge=west?.includes('call')&&!west.includes('test')&&!state.bridge;
      next=work('Host confirmed','The cart is available for the shift.'+(bridge?' Cedar needs a place to take its call.':state.bridge?' Cedar used it while the room was offline.':''),
        (bridge?button('Move Cedar to this cart · 1 min','probe_bridge'):'')+button('View shift handoff','tab','report'));
    }else if(!here){
      next=work('Take the call in East','Find the AV cart in the training bay. Use E or A beside the cart to compare both ends of the call.',button('Show route to AV cart','route','av_cart'));
    }else if(!state.tested){
      next=work('Where does the sound change?','Send two notes through each path. Compare what the crew hears with the signal at the other office.','');
    }else if(!state.fixed){
      next=work('Which setting needs to change?','The host has paused the meeting. Allow 2 min to check a setting and 1 more to apply a change.',choices.filter(k=>!a.includes(k)).map(k=>button(def.choices[k]+' · 2–3 min','probe_fix',k)).join(''));
    }else if(!state.retested){
      next=work('Check the new signal','The displays still show the original measurements. Test the same path again.',button('Retest both ends · 2 min','probe_retest'));
    }else{
      next=work('Hand back the meeting','Ask the host to present a slide, ask a question and wait for a reply.',button('Confirm with the host · 2 min','probe_confirm'));
    }
    const note=owner.notice|| (state.retested?(verified?'Both offices confirmed the exchange.':'The same clear pair reached both ends.'):state.fixed?f.fix:'');
    const log=a.filter(id=>id==='local'?note!==f.local:id==='return'&&note!==f.remote).map(id=>'<li><strong>'+(id==='local'?'Table':'Far end')+'</strong> '+esc(id==='local'?f.local:f.remote)+'</li>').join('');
    return '<section class="probe-console"><header class="release-heading"><div><small>AV-0'+(variant||3)+' &nbsp; / &nbsp; EAST TRAINING BAY</small><h2 data-workplace-heading tabindex="-1">Sound check</h2></div><b>'+(verified?'Verified':state.fixed?'Retest & confirm':(Number(a.includes('local'))+Number(a.includes('return')))+' / 2 tested')+'</b></header>'+
      '<div class="av-grid"><div class="av-deck"><div class="av-cap"><span>MEETING CART &nbsp; / &nbsp; 02</span><span>● &nbsp;'+(state.retested?'RETEST':'ORIGINAL')+'</span></div>'+
      line(state,'local',button,here,owner.error?'':last)+line(state,'return',button,here,owner.error?'':last)+
      '<div class="av-foot"><span>01 &nbsp; SEND</span><i></i><span>02 &nbsp; RETURN</span></div></div>'+
      '<div class="av-next"><div class="av-quote"><small>TRAINING HOST</small><p>'+esc(verified?'“The whole crew can hear the answers now.”':f.symptom)+'</p></div>'+
      (note?'<div role="status" class="workplace-feedback" data-error="'+!!(owner.error||(!state.fixed&&Object.hasOwn(def.choices,last)))+'">'+esc(note)+'</div>':'')+
      next+(log?'<div class="av-log"><small>ORIGINAL READINGS</small><ul>'+log+'</ul></div>':'')+'</div></div></section>';
  }
  function focus(box,pane,state,owner){
    const first=box.querySelector('[data-workplace-heading]'), next=box.querySelector('.av-next');
    const el=!owner.notice?first:!owner.error&&!state.tested?box.querySelector('.probe-console [data-workplace-action^="probe_"]'):next;
    if(!el)return;
    if(el===next)el.tabIndex=-1;
    el.focus({preventScroll:true});
    if(!pane||!el.getBoundingClientRect)return;
    const r=el.getBoundingClientRect(), frame=pane.getBoundingClientRect();
    if(r.top+Math.min(r.height,260)>frame.bottom)pane.scrollTop=Math.max(0,r.top-frame.top-(el===next?12:170));
  }
  root.TechOpsProbeView={html,signal,focus};
})(globalThis);
