/* Optional Charger trip. NM.drive still owns travel and district entry.
   No separate clock, scoring authority or persistence layer. */
(function(root){
  'use strict';
  const lengths={downtown:360,longwharf:460,industrial:520,wooster:390,airport:550,suburbs:500,waldo:420,home:380};
  const names={downtown:'Downtown',longwharf:'Long Wharf',industrial:'Industrial District',wooster:'Wooster Square',airport:'Airport Road',suburbs:'Suburbs',waldo:"Waldo’s Place",home:'Home Street'};
  const routes={downtown:'Chapel St',longwharf:'Long Wharf Dr',industrial:'River St',wooster:'Wooster St',airport:'Burr St',suburbs:'Whitney Ave',waldo:'Grand Ave',home:'Home Street'};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const range=(x,max,min=0)=>Number.isFinite(x)&&x>=min&&x<=max;
  const id=name=>root.document.getElementById(name);
  const targets=new Set();
  let view=null,held=null,stamp=null;
  function start(d){
    if(!d||!Object.hasOwn(lengths,d.to)||d.ride)return false;
    d.dur=9000;d.t=0;
    d.ride={version:1,meters:0,speed:32,lane:0,target:0,time:0,passes:0,seen:0,slow:false};
    return true;
  }
  function valid(d){
    const r=d?.ride;
    return !!(r&&Object.hasOwn(lengths,d.to)&&r.version===1&&d.dur===9000&&range(r.meters,lengths[d.to])&&
      range(r.lane,1,-1)&&[-1,0,1].includes(r.target)&&range(r.speed,100)&&range(r.time,86400)&&
      Number.isInteger(r.passes)&&range(r.passes,8)&&Number.isInteger(r.seen)&&range(r.seen,255)&&typeof r.slow==='boolean');
  }
  // Each entry is a starting distance in metres, a lane, speed in m/s and paint variant.
  const flow=[[54,0,6,1],[91,-1,9,3],[133,1,6,2],[187,0,8,0],[216,-1,5,2],[275,1,7,0],[332,0,6,3],[390,-1,4,1]];
  function cars(r){
    return flow.map(([x,lane,v,style],i)=>({lane,style,v,i,distance:x+r.time*v-r.meters})).filter(c=>c.distance>=-6&&c.distance<=175);
  }
  function steer(r,dir){
    const target=clamp(r.target+dir,-1,1);
    if(cars(r).some(c=>c.lane===target&&Math.abs(c.distance)<7))return false;
    r.target=target;return true;
  }
  function advance(n,dt,input=targets){
    const d=n.drive;
    if(!valid(d)){if(d){delete d.ride;d.dur=1500;d.t=0;}return;}
    if(paused(n)||!Number.isFinite(dt)||dt<=0)return;
    const r=d.ride,len=lengths[d.to];
    let span=Math.min(dt,.1);
    while(span>1e-7){
      const step=Math.min(span,1/60);span-=step;
      r.lane+=clamp(r.target-r.lane,-step*1.84,step*1.84);
      const gas=input.has('gas'),brake=input.has('brake');
      const cruise=brake?0:gas?98:57;
      let cap=cruise,lead=Infinity;
      // A following gap prevents overlap. Steer around slower traffic or coast behind it.
      for(const c of cars(r)){
        if(c.distance<=0||Math.abs(c.lane-r.lane)>.6)continue;
        lead=Math.min(lead,c.distance+c.v*step);
        cap=Math.min(cap,Math.max(0,c.v*3.6+(c.distance-14)*2));
      }
      r.slow=cap+1<cruise;
      r.speed=clamp(r.speed+clamp(cap-r.speed,-step*(brake?46:r.slow?38:14),step*21),0,100);
      const move=Math.max(0,Math.min(lead-6,r.speed*step/3.6));
      r.speed=Math.min(r.speed,move*3.6/step);
      r.meters=Math.min(len,r.meters+move);r.time+=step;
      for(const c of cars(r)){
        if(c.distance<0&&!(r.seen&(1<<c.i))){
          r.seen|=1<<c.i;
          if(Math.abs(c.lane-r.lane)>.6)r.passes++;
        }
      }
    }
    d.t=clamp(r.meters/len,0,1)*d.dur;
    if(r.meters>=len)n.lastRide={to:d.to,passes:r.passes,seconds:Math.round(r.time)};
  }
  function menu(n){
    if(!n||n._v736||n._sector04||n._nightwalker||n.district==='waldo'||!root.TechOpsRideArt||root.__rideUnavailable)return;
    const text=id('dlg-text'),box=id('dlg-options');
    if(!text||!box||id('ride-choice'))return;
    const strip=root.document.createElement('div');
    const title=id('dlg-name');
    if(title&&title.textContent.includes('THE CHARGER'))title.textContent='THE CHARGER  /  NEW HAVEN';
    strip.id='ride-choice';
    strip.innerHTML='<div role="group" aria-label="Travel style"><button type="button" data-travel="fast" aria-pressed="true">Fast travel</button><button type="button" data-travel="drive" aria-pressed="false">Drive yourself</button></div><span aria-live="polite"></span>';
    const choices=Array.from(strip.querySelectorAll('button')),info=strip.querySelector('span');
    let mode='fast';
    function choose(value){
      mode=value;
      for(const b of choices)b.setAttribute('aria-pressed',String(value===b.dataset.travel));
      info.textContent=value==='fast'?'Pick a stop to go straight there.':'Choose a destination. Cruise control is on. Steer to pass slower traffic.';
    }
    for(const b of choices)b.onclick=()=>choose(b.dataset.travel);
    choose(mode);text.appendChild(strip);
    // Preserve all the existing permissions, routes, detours and maintenance logic.
    for(const b of Array.from(box.querySelectorAll('button'))){
      const action=b.onclick;
      const small=b.querySelector('small');
      if(small)small.textContent=small.textContent.replace(/^[· ]+|[ ·]+$/g,'');
      if(small&&small.textContent.includes('DANGER'))b.dataset.rideStop='district';
      if(!action)continue;
      b.onclick=function(event){
        if(!b.isConnected||!strip.isConnected||n.drive||root.TechOpsNightRuntime.world()!==n)return;
        const result=action.call(this,event);
        if(mode==='drive'&&n.drive&&start(n.drive))resetInput();
        return result;
      };
    }
    const last=n.lastRide;
    if(root.TechOpsCombatAudio&&!box.querySelector('[data-street-mix]')&&!box.textContent.includes('Combat sound')){
      const mix=root.document.createElement('button');
      mix.dataset.streetMix='';mix.type='button';mix.textContent='Combat sound & captions';
      mix.onclick=()=>{if(strip.isConnected&&!n.drive)root.TechOpsCombatAudio.openSettings(root.nmCarMenu);};
      box.insertBefore(mix,box.lastElementChild);
    }
    if(last&&Object.hasOwn(names,last.to)&&Number.isSafeInteger(last.passes)&&Number.isSafeInteger(last.seconds)){
      const note=root.document.createElement('small');
      note.textContent='Last drive  /  '+names[last.to]+'  ·  '+last.seconds+' s  ·  '+last.passes+' passed';
      strip.appendChild(note);
    }
  }
  function resetInput(){
    targets.clear();
    if(view){
      view.pointers.clear();view.keyboard.clear();
      for(const el of view.controls)el.removeAttribute('data-held');
    }
    const k=typeof keys!=='undefined'?keys:root.keys;
    if(k)for(const name of Object.keys(k))k[name]=false;
    if(typeof joy!=='undefined')joy.x=joy.y=0;
    root.TechOpsNightInput?.reset();
  }
  function paused(n){return !!held&&held===n?.drive;}
  function toggle(on){
    if(!view||view.n.drive!==view.d||paused(view.n)===on)return;
    const {d,panel,bar}=view;held=on?d:null;
    resetInput();panel.hidden=!on;bar.inert=on;id('ride-strip').inert=on;
    (on?id('ride-resume'):view.host).focus({preventScroll:true});
  }
  function release(){
    if(!view)return;
    held=stamp=null;resetInput();
    view.abort.abort();view.host.remove();
    for(const el of view.restore)el.inert=false;
    root.document.body.classList.remove('on-night-road');
    view=null;
  }
  const commands={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'gas',w:'gas',arrowdown:'brake',s:'brake'};
  function updateInput(){
    targets.clear();
    for(const value of [...view.keyboard.values(),...view.pointers.values()])targets.add(value);
    for(const el of view.controls)el.toggleAttribute('data-held',targets.has(el.dataset.wheel));
  }
  function press(name){
    if(name==='left'||name==='right')steer(view.d.ride,name==='left'?-1:1);
  }
  function create(s,n){
    const doc=root.document,host=doc.createElement('section');
    host.id='night-ride';host.tabIndex=-1;host.setAttribute('role','dialog');
    host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Charger drive to '+names[n.drive.to]);
    host.innerHTML='<canvas width="1280" height="720" aria-hidden="true"></canvas>'+
      '<div id="ride-strip"><div class="ride-heading"><i aria-hidden="true"><svg viewBox="0 0 32 32"><path d="M16 2 29 29 16 23 3 29Z"/></svg></i><div><small id="ride-road"></small><strong id="ride-dest"></strong></div><b id="ride-distance"></b><div class="ride-track"><div></div></div></div>'+
      '<button type="button" id="ride-pause" aria-label="Pause drive"><svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg></button></div>'+
      '<div id="ride-pedals"><div><button type="button" data-wheel="left" aria-label="Move one lane left"><svg viewBox="0 0 32 32"><path d="M21 5 10 16l11 11"/></svg></button>'+
      '<button type="button" data-wheel="right" aria-label="Move one lane right"><svg viewBox="0 0 32 32"><path d="M11 5 22 16 11 27"/></svg></button></div>'+
      '<div class="ride-speed"><strong id="ride-speed"></strong><span>MPH</span><small id="ride-assist" role="status"></small></div>'+
      '<div><button type="button" data-wheel="brake" aria-label="Hold to brake">Brake</button><button type="button" data-wheel="gas" aria-label="Hold to accelerate">Gas</button></div></div>'+
      '<div id="ride-rest" hidden><section><small>CHARGER &nbsp; / &nbsp; ROUTE PAUSED</small><h2></h2><p>Change lanes with ← → or A and D. Hold ↑ to accelerate or ↓ to brake. Release both to follow traffic.</p><button id="ride-resume">Resume drive</button><button id="ride-fast">Finish by fast travel</button><button id="ride-save">Save Night and return to title</button></section></div>';
    const restore=Array.from(doc.querySelectorAll('#game-wrap,#see-world-linked-button')).filter(el=>!el.inert);
    for(const el of restore)el.inert=true;
    doc.body.appendChild(host);doc.body.classList.add('on-night-road');
    const abort=new AbortController(),opt={signal:abort.signal,capture:true};
    const d=n.drive,controls=[...host.querySelectorAll('[data-wheel]')];
    const ui=view={d,n,host,restore,abort,controls,bar:id('ride-pedals'),panel:id('ride-rest'),keyboard:new Map(),pointers:new Map(),
      reduced:root.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      canvas:host.querySelector('canvas'),track:host.querySelector('.ride-track div')};
    ui.ctx=ui.canvas.getContext('2d',{alpha:false});
    id('ride-dest').textContent=names[d.to];
    id('ride-road').textContent='New Haven  /  '+routes[d.to];
    ui.panel.querySelector('h2').textContent=names[d.to];
    id('ride-save').hidden=s.meta?._standaloneMode!=='nightcrawler';
    if(root.matchMedia?.('(pointer: coarse)').matches){
      ui.panel.querySelector('p').textContent='Tap an arrow to change lanes. Hold Gas or Brake to adjust speed. Release both to follow traffic.';
    }
    id('ride-pause').onclick=()=>toggle(true);
    id('ride-resume').onclick=()=>toggle(false);
    id('ride-fast').onclick=()=>{
      if(!paused(n))return;
      n.drive={to:d.to,t:0,dur:1500};release();
    };
    id('ride-save').onclick=()=>{
      if(!paused(n)||s.meta?._standaloneMode!=='nightcrawler')return;
      resetInput();root.TechOpsNightRuntime.saveAndReturn();
      if(s.inDialog)release();
    };
    function layout(){ui.aspect=ui.canvas.clientWidth/ui.canvas.clientHeight||16/9;stamp=null;}
    layout();root.addEventListener('resize',layout,opt);
    for(const el of controls){
      const name=el.dataset.wheel;
      el.onpointerdown=e=>{
        if(held||e.button!==0)return;
        e.preventDefault();el.setPointerCapture(e.pointerId);ui.pointers.set(e.pointerId,name);press(name);updateInput();
      };
      el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{
        if(view===ui&&ui.pointers.delete(e.pointerId))updateInput();
      };
      el.onclick=e=>{if(!e.detail&&!held)press(name);};
    }
    function key(e){
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const k=e.key.toLowerCase(),cmd=commands[k],down=e.type==='keydown';
      if(k==='tab'){
        const list=Array.from(host.querySelectorAll('button')).filter(b=>!b.hidden&&b.offsetWidth&&!b.closest('[inert]'));
        if(down&&list.length){const index=list.indexOf(doc.activeElement);list[(index+(e.shiftKey?-1:1)+list.length)%list.length].focus();}
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&host.contains(e.target)){
        e.stopImmediatePropagation();return;
      }
      if(k==='escape'||k==='p'||k===' '||k==='c'){
        if(down&&!e.repeat)toggle(!held);
      }else if(cmd&&!held){
        if(down){if(!e.repeat)press(cmd);ui.keyboard.set(k,cmd);}
        else ui.keyboard.delete(k);
        updateInput();
      }
      e.preventDefault();e.stopImmediatePropagation();
    }
    root.addEventListener('keydown',key,opt);root.addEventListener('keyup',key,opt);
    root.addEventListener('blur',()=>toggle(true),{signal:abort.signal});
    doc.addEventListener('visibilitychange',()=>{if(doc.hidden)toggle(true);},opt);
    resetInput();host.focus({preventScroll:true});
  }
  function present(s,n){
    try{
      if(!valid(n.drive))return false;
      if(view?.d!==n.drive){release();create(s,n);}
      const ui=view,d=n.drive,r=d.ride,progress=r.meters/lengths[d.to];
      if(stamp===r.time)return true;
      stamp=r.time;
      const brake=targets.has('brake')||r.slow,boost=targets.has('gas');
      const curve=Math.sin(progress*Math.PI*3)*.61+Math.sin(progress*Math.PI*5)*.21;
      root.TechOpsRideArt.draw(ui.ctx,{to:d.to,progress,meters:r.meters,speed:r.speed,lane:r.lane,
        curve:ui.reduced?curve*.35:curve,brake,traffic:cars(r),reduced:ui.reduced,time:r.time,impact:0,aspect:ui.aspect});
      function print(idName,text){const el=id(idName);if(el.textContent!==text)el.textContent=text;}
      print('ride-speed',String(Math.round(r.speed*.621371)));
      print('ride-assist',targets.has('brake')?'Braking':r.slow?'Following':boost?'Throttle':'Cruise');
      print('ride-distance',Math.max(10,Math.ceil((lengths[d.to]-r.meters)*.328084)*10)+' ft');
      ui.track.style.transform='scaleX('+progress+')';
      return true;
    }catch(e){
      root.__rideError=String(e);release();n.drive={to:n.drive.to,t:0,dur:1500};return false;
    }
  }
  root.TechOpsRide={menu,advance,valid,paused,present,release,cars};
  if(typeof module==='object'&&module.exports)module.exports={start,advance,steer,valid,cars,lengths};
})(globalThis);
