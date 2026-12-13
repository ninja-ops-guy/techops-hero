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
  const roads=()=>root.TechOpsRideRoam;
  const legLength=d=>d.roam?roads().distance(d.roam.from,d.to):lengths[d.to];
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
      Number.isInteger(r.passes)&&range(r.passes,8)&&Number.isInteger(r.seen)&&range(r.seen,255)&&typeof r.slow==='boolean'&&
      (d.roam===undefined||!!roads()?.valid(d)));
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
    if(!valid(d)){if(d?.roam!==undefined){n.drive=null;return;}if(d){delete d.ride;d.dur=1500;d.t=0;}return;}
    if(d.t>=d.dur||paused(n)||!Number.isFinite(dt)||dt<=0)return;
    const r=d.ride,len=legLength(d);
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
    if(d.roam){if(r.meters>=len)roads().arrive(n);return;}
    if(r.meters>=len)n.lastRide={to:d.to,passes:r.passes,seconds:Math.round(r.time)};
  }
  // A parked preview delegates every departure to the existing street option.
  // The last choice at a junction is still made from the wheel.
  function garage(n,text,choices){
    const network=roads(),atlas=root.TechOpsRideMap,from=n.district;
    if(!network?.places?.[from]||!atlas?.streets||!atlas.icon)return;
    const {places,points,graph}=network;
    const stops=new Map(choices.filter(([dest])=>places[dest]));
    if(!stops.size)return;
    const card=root.document.createElement('div');
    card.id='ride-preview';
    const survey=atlas.streets({graph,points,from,to:null}).replace(/(id="|#)ra-/g,'$1garage-');
    card.innerHTML='<div class="ride-print">'+survey+'<i aria-hidden="true">N</i></div>'+
      '<div class="ride-at"><small></small><strong></strong></div>';
    const print=card.firstElementChild,caption=card.lastElementChild;
    const active=print.querySelector('.ra-active'),lit=print.querySelector('.ra-lit');
    const glance=root.document.createElement('button');
    glance.type='button';glance.id='ride-glance';
    glance.textContent='Map';glance.setAttribute('aria-expanded','false');
    glance.setAttribute('aria-controls','ride-preview');
    const accept=root.document.createElement('button');
    accept.type='button';accept.textContent='Go';accept.disabled=true;
    const title=id('dlg-name');
    if(title)title.prepend(glance);
    card.appendChild(accept);
    let selected=null;
    function select(stop){
      selected=stop;accept.disabled=!stop;
      accept.setAttribute('aria-label',stop?'Travel to '+places[stop].district:'Choose a destination');
      show(stop);
    }
    function toggleMap(open){
      glance.setAttribute('aria-expanded',String(open));glance.textContent=open?'List':'Map';
      card.toggleAttribute('data-expanded',open);
      select(null);
      if(open)card.scrollIntoView({block:'nearest'});
    }
    function depart(stop){
      const entry=stops.get(stop);
      if(entry&&!entry.hidden&&entry.isConnected&&card.isConnected)entry.click();
    }
    glance.onclick=()=>toggleMap(!card.hasAttribute('data-expanded'));
    accept.onclick=()=>depart(selected);
    const dots=new Map();
    for(const [id,[x,y]] of Object.entries(points)){
      const place=places[id],entry=stops.get(id);
      const dot=root.document.createElement('button');
      dot.type='button';dot.style.left=x+'%';dot.style.top=y+'%';
      dot.style.setProperty('--ink',place.accent);
      dot.setAttribute('aria-label','Travel to '+place.district);
      dot.innerHTML=atlas.icon(id);
      dot.dataset.you=String(id===from);
      print.appendChild(dot);dots.set(id,dot);
      if(!entry||id===from){dot.disabled=true;continue;}
      dot.onclick=()=>{
        if(glance.offsetWidth)select(id);
        else depart(id);
      };
      for(const item of [entry,dot]){
        item.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(id);});
        item.addEventListener('pointerleave',()=>show(selected));
        item.addEventListener('focus',()=>show(id));
        item.addEventListener('blur',()=>show(selected));
      }
    }
    for(const [id,button] of stops){
      button.dataset.ridePlace=id;
      button.style.setProperty('--ink',places[id].accent);
      const emblem=root.document.createElement('i');
      emblem.innerHTML=atlas.icon(id);emblem.setAttribute('aria-hidden','true');
      button.prepend(emblem);
    }
    function show(stop){
      const id=stop||from,place=places[id];
      const route=stop?network.path(from,stop):[];
      const highlight=route.slice(1).map((b,i)=>network.track(route[i],b)).join('');
      active.setAttribute('d',highlight);lit.setAttribute('d',highlight);
      card.style.setProperty('--ra-cyan',place.accent);
      for(const [key,b] of dots)b.dataset.lit=String(id===key);
      for(const [key,b] of stops)b.toggleAttribute('data-previewed',stop===key);
      caption.firstChild.textContent=stop?'To  /  '+place.area:card.hasAttribute('data-expanded')?'Select a destination':'Parked  /  '+place.area;
      caption.lastChild.textContent=place.district+' · '+place.street;
      if(place.district===place.street)caption.lastChild.textContent=place.street;
    }
    function refresh(){
      for(const [id,b] of dots)b.disabled=id===from||!stops.has(id)||stops.get(id).hidden;
      select(null);
    }
    text.appendChild(card);
    refresh();
    return refresh;
  }
  function menu(n,options=[]){
    if(!n||n._v736||n._sector04||n._nightwalker||n.district==='waldo'||!root.TechOpsRideArt||root.__rideUnavailable)return;
    const text=id('dlg-text'),box=id('dlg-options');
    if(!text||!box||id('ride-choice'))return;
    const strip=root.document.createElement('div');
    const title=id('dlg-name');
    if(title&&title.textContent.includes('THE CHARGER'))title.textContent='THE CHARGER  /  NEW HAVEN';
    strip.id='ride-choice';
    strip.innerHTML='<div role="group" aria-label="Travel style"><button type="button" data-travel="fast" aria-pressed="true">Fast travel</button><button type="button" data-travel="drive" aria-pressed="false">Drive yourself</button></div><span aria-live="polite"></span>';
    const buttons=Array.from(box.querySelectorAll('button'));
    // Cleared stops lose their original street actions. Keep the connecting
    // road available only in Free roam, without creating a fast travel option.
    const through=[];
    for(const dest of roads()?.graph[n.district]||[]){
      if(options.some(o=>o.driveTo===dest)||roads().parkable(n,dest))continue;
      const b=root.document.createElement('button'),hint=root.document.createElement('small');
      b.type='button';b.dataset.rideStop='district';b.hidden=true;b.textContent=names[dest];
      hint.textContent='Through road · No parking';b.appendChild(hint);
      b.dataset.through=dest;box.insertBefore(b,buttons[0]);through.push(b);
      b.onclick=()=>{
        if(b.hidden||mode!=='roam'||!b.isConnected||!strip.isConnected||n.drive||root.TechOpsNightRuntime.world()!==n)return;
        const drive={to:dest,dur:1500,t:0};
        if(!start(drive)||!roads().begin({...n,drive}))return;
        root.closeDlg();n.drive=drive;resetInput();root.sfx?.('portal');
      };
    }
    if(roads()&&(through.length||buttons.some((b,i)=>roads().adjacent(n.district,options[i]?.driveTo)))){
      const roam=root.document.createElement('button');
      roam.type='button';roam.textContent='Free roam';roam.dataset.travel='roam';
      strip.firstElementChild.appendChild(roam);
    }
    const choices=Array.from(strip.querySelectorAll('button')),info=strip.querySelector('span');
    let mode='fast',refresh;
    function choose(value){
      mode=value;
      for(const b of through)b.hidden=value!=='roam';
      for(const b of choices)b.setAttribute('aria-pressed',String(value===b.dataset.travel));
      buttons.forEach((b,i)=>{
        const dest=options[i]?.driveTo;
        if(dest)b.hidden=value==='roam'&&!roads().adjacent(n.district,dest);
      });
      refresh?.();
      info.textContent=value==='roam'?'Choose your first road. Change turns as you go, or use the map to set a stop.':value==='fast'?'Pick a stop to go straight there.':'Choose a destination. Cruise control is on. Steer to pass slower traffic.';
    }
    for(const b of choices)b.onclick=()=>choose(b.dataset.travel);
    choose(mode);text.appendChild(strip);
    // Preserve all the existing permissions, routes, detours and maintenance logic.
    for(const b of buttons){
      const action=b.onclick;
      const small=b.querySelector('small');
      if(small)small.textContent=small.textContent.replace(/^[· ]+|[ ·]+$/g,'');
      if(small&&small.textContent.includes('DANGER'))b.dataset.rideStop='district';
      if(!action)continue;
      b.onclick=function(event){
        if(b.hidden||!b.isConnected||!strip.isConnected||n.drive||root.TechOpsNightRuntime.world()!==n)return;
        const result=action.call(this,event);
        if(mode!=='fast'&&n.drive&&start(n.drive)){
          if(mode==='roam')roads().begin(n);
          resetInput();
        }
        return result;
      };
    }
    refresh=garage(n,text,[...buttons.map((b,i)=>[options[i]?.driveTo,b]),...through.map(b=>[b.dataset.through,b])]);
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
    view.console.inert=on;
    if(on&&d.roam){
      id('ride-fast').disabled=!roads().parkable(view.n,d.to);
      id('ride-fast').textContent=id('ride-fast').disabled?'Street already cleared':'Fast travel to '+names[d.to];
    }
    resetInput();panel.hidden=!on;bar.inert=on;id('ride-strip').inert=on;
    (on?id('ride-resume'):view.host).focus({preventScroll:true});
  }
  function release(){
    if(!view)return;
    held=stamp=null;resetInput();
    if(typeof view.cleanup==="function")view.cleanup();root.TechOpsRideRadio?.reset();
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
  // Short receive-only bulletins. No external feeds and no advancement of
  // evidence, repairs or story. Only a mounted Day visit may quote Day work.
  const bulletins={
    downtown:['Dispatch · Test the desk phone, then call back from outside.','Switchboard · Extension calls work. Incoming calls still drop.'],
    home:['Dispatch · Porch lights are on. Look for the door at street level.','Base · Park on Home Street to head inside.'],
    suburbs:['Field desk · The laptops can see one another. No outside service yet.','Field desk · The local printer still works. Check the uplink next.'],
    waldo:['Garage · The Charger can make a pit stop here.','Garage · Bring it around if a part needs attention.'],
    wooster:['Dispatch · The bakery has a queue of receipts and a quiet printer.','Store team · The printer’s own test page came out clean.'],
    industrial:['Line lead · Both stations went quiet at the same time.','Line lead · Local screens are up. Neither station sees the file share.'],
    longwharf:['Dock office · The label printed. We still need a scan at the gate.','Receiving · Check the barcode on the carton against the manifest.'],
    airport:['Ramp desk · Flight times changed. The lobby board still shows the old list.','Ramp desk · The new times are on the office screens. Check the display feed.']
  };
  function bulletin(ui,part){
    const {s,d}=ui;
    const job=s.meta?._standaloneMode?null:s.meta?.workplace;
    if(job&&d.to==='industrial'&&Array.isArray(job.west)&&job.west.includes('call')&&!job.west.includes('meeting')){
      if(job.soundcheck?.day===s.day&&job.soundcheck.events?.includes('bridge'))return part?
        'West Wing · The room still needs a callback.':'West Wing · Cedar’s call moved to the East cart.';
      return part?'West Wing · Check with the host after service returns.':'West Wing · Cedar reported a dropped meeting.';
    }
    return bulletins[d.to][part];
  }
  function closeOverlay(ui){
    if(!ui.overlay||ui!==view)return;
    ui.cleanup?.();ui.cleanup=null;
    const overlay=ui.overlay;ui.overlay=null;overlay.remove();
    toggle(false);
  }
  function openMap(ui){
    if(!root.TechOpsRideMap||ui!==view||held||!ui.d.roam)return;
    toggle(true);
    ui.panel.hidden=true;
    const shell=ui.overlay=root.document.createElement('div');
    shell.id='ride-atlas';ui.host.appendChild(shell);
    try{
      ui.cleanup=root.TechOpsRideMap.show(shell,roads().map(ui.n,names),dest=>{
        if(ui!==view||ui.overlay!==shell||ui.n.drive!==ui.d||!roads().navigate(ui.n,dest))return false;
        stamp=null;closeOverlay(ui);return true;
      },()=>{if(ui.overlay===shell)closeOverlay(ui);});
    }catch(e){
      root.__rideMapError=String(e);closeOverlay(ui);id('ride-map').hidden=true;
    }
  }
  function icon(path){
    return '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
  }
  const dialIcon=icon('M4 7h16q2 0 2 2v10H2V9q0-2 2-2Zm0 0 14-5M6 11h5m-5 4h3m6-2a2 2 0 1 0 4 0 2 2 0 1 0-4 0');
  const mapIcon=icon('M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zm7-3v17m6-14v17');
  const arrows={'-1':'↰',0:'↑',1:'↱',2:'↶'};
  const directions={'-1':'Left',0:'Ahead',1:'Right',2:'Return'};
  function setupConsole(ui,s){
    const bar=ui.console=root.document.createElement('div');
    ui.s=s;
    bar.id='ride-console';
    bar.innerHTML='<div id="ride-continuation"><button id="ride-turn" type="button" aria-keyshortcuts="T"><b></b><span><small></small><strong></strong></span></button>'+
      '<button id="ride-park" type="button" aria-keyshortcuts="F" aria-pressed="false">Park</button>'+
      '<button id="ride-map" type="button" aria-label="Open route map" aria-keyshortcuts="M">'+mapIcon+'<span>Map</span></button></div>'+
      '<div id="ride-air"><button id="ride-radio" type="button" aria-keyshortcuts="R">'+dialIcon+'<span><strong>Radio off</strong><small>Change station</small></span><i aria-hidden="true"></i></button>'+
      '<div role="status" id="ride-signal" hidden></div></div>';
    ui.host.appendChild(bar);
    id('ride-continuation').hidden=!ui.d.roam;
    id('ride-turn').onclick=()=>{if(view===ui&&!held&&ui.d.roam){roads().cycle(ui.n);stamp=null;}};
    id('ride-park').onclick=()=>{if(view===ui&&!held&&ui.d.roam){
      roads().navigate(ui.n,ui.d.roam.park?null:ui.d.to);stamp=null;
    }};
    id('ride-map').onclick=()=>openMap(ui);
    id('ride-radio').onclick=()=>{
      const radio=root.TechOpsRideRadio;
      if(!radio||ui!==view||held)return;
      const i=radio.stations.findIndex(x=>x.id===radio.settings().station);
      radio.configure({station:radio.stations[(i+1)%radio.stations.length].id});
      ui.source='';ui.signal='';stamp=null;
    };
    const mixer=root.document.createElement('div');
    mixer.id='ride-mixer';
    mixer.innerHTML='<label>Radio volume<input type="range" step="5" min="0" max="100" id="ride-volume"><output></output></label>'+
      '<small>R · Radio &nbsp; '+(ui.d.roam?'T · Next turn &nbsp; F · Park &nbsp; M · Map':'')+'</small>';
    ui.panel.querySelector('section').insertBefore(mixer,id('ride-resume'));
    const level=id('ride-volume');
    level.value=Math.round((root.TechOpsRideRadio?.settings().volume??.7)*100);
    mixer.querySelector('output').textContent=level.value+'%';
    level.oninput=()=>{
      mixer.querySelector('output').textContent=level.value+'%';
      root.TechOpsRideRadio?.configure({volume:level.value/100});
    };
    ui.mixer=mixer;
  }
  // Share the north-up bearing and crossing with the atlas and the scene.
  function instrument(ui,course){
    const {d}=ui,place=roads()?.places?.[d.to];
    const compass=course?.compass||'';
    let road=place?.street||routes[d.to];
    if(course?.crossing&&Math.abs(course.offset)<(course.crossing==='q'?.17:.105))
      road={q:'I-95 · Q Bridge',mill:'Mill River',ferry:'Ferry St Bridge'}[course.crossing];
    const label=compass?compass+'  /  '+road:road;
    if(ui.label!==label){ui.label=label;id('ride-road').textContent=label;}
    if(!course)return;
    const angle=Math.round(course.heading);
    if(ui.angle!==angle){
      ui.angle=angle;
      ui.needle.style.transform='rotate('+angle+'deg)';
    }
  }
  function renderConsole(ui,j){
    const {n,d}=ui;
    const radio=root.TechOpsRideRadio;
    const mixer=radio?.diagnostics();
    if(ui.lastLeg!==d.ride){
      ui.lastLeg=d.ride;stamp=null;ui.signal='';
      ui.host.setAttribute('aria-label','Charger drive to '+names[d.to]);
      ui.panel.querySelector('h2').textContent=names[d.to];
      id('ride-dest').textContent=names[d.to];
      ui.host.style.setProperty('--district-ink',roads()?.places?.[d.to]?.accent||'#7dfce3');
    }
    if(j){
      const m=d.roam;
      const status=[d.to,m.next,m.goal,!!root.TechOpsRideMap,roads().parkable(n,d.to)].join('/');
      if(ui.status!==status){
        ui.status=status;
        id('ride-map').hidden=!root.TechOpsRideMap;
        const park=id('ride-park'),turn=id('ride-turn');
        park.disabled=!roads().parkable(n,d.to);
        park.textContent=park.disabled?'Cleared':j.park?'Cancel':'Park';
        park.setAttribute('aria-pressed',String(j.park));
        park.setAttribute('aria-label',park.disabled?'Already cleared':j.park?'Cancel parking':'Park at '+names[d.to]);
        turn.querySelector('b').textContent=j.park?'P':arrows[j.turn];
        turn.querySelector('small').textContent=j.park?'Parking':m.goal?'GPS · '+directions[j.turn]:'Next · '+directions[j.turn];
        turn.querySelector('strong').textContent=names[j.park?d.to:j.next];
        turn.setAttribute('aria-label',(j.park?'Parking at '+names[d.to]+'. Keep driving':directions[j.turn]+' to '+names[j.next]+'. Change exit'));
        turn.dataset.parking=String(j.park);
      }
    }
    if(!radio){id('ride-air').hidden=true;ui.mixer.hidden=true;return;}
    const state=[mixer.station,mixer.muted,mixer.unavailable,mixer.active].join('/');
    if(ui.source!==state){
      ui.source=state;
      ui.mixer.hidden=false;id('ride-air').hidden=false;
      const b=id('ride-radio'),st=radio.stations.find(x=>x.id===mixer.station);
      b.querySelector('strong').textContent=st.id==='off'?'Radio off':st.name;
      b.querySelector('small').textContent=st.id==='off'?'Change station':mixer.unavailable||mixer.muted?mixer.reason:st.track;
      b.setAttribute('aria-label','Radio · '+st.name+'. Change station');
      b.dataset.playing=String(mixer.active);
      if(st.id!=='dispatch'){id('ride-signal').hidden=true;ui.signal='';ui.pendingSignal=false;}
    }
    if(mixer.station==='dispatch'){
      const part=Math.floor(d.ride.time/8)%2;
      const msg=bulletin(ui,part);
      if(ui.signal!==msg){
        ui.signal=msg;ui.pendingSignal=true;
        id('ride-signal').textContent=msg;id('ride-signal').hidden=false;
      }
      if(mixer.active&&ui.pendingSignal){radio.signal();ui.pendingSignal=false;}
    }
  }
  function create(s,n){
    const doc=root.document,host=doc.createElement('section');
    host.id='night-ride';host.tabIndex=-1;host.setAttribute('role','dialog');
    host.setAttribute('aria-modal','true');host.setAttribute('aria-label','Charger drive to '+names[n.drive.to]);
    host.innerHTML='<canvas width="1280" height="720" aria-hidden="true"></canvas>'+
      '<div id="ride-strip"><div class="ride-heading"><i aria-hidden="true"><svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="none" stroke="#638697"/><path d="M19 1h2v4h-2zM19 35h2v4h-2zM1 19h4v2H1zM35 19h4v2h-4z" fill="#daebec"/><g id="ride-needle"><path d="M20 6 29 29 20 25 11 29Z"/><path fill="#061d38" opacity=".32" d="M20 6V25L11 29Z"/></g></svg></i><div><small id="ride-road"></small><strong id="ride-dest"></strong></div><b id="ride-distance"></b><div class="ride-track"><div></div></div></div>'+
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
    ui.needle=id('ride-needle');
    id('ride-dest').textContent=names[d.to];
    id('ride-road').textContent='New Haven  /  '+routes[d.to];
    ui.panel.querySelector('h2').textContent=names[d.to];
    id('ride-save').hidden=s.meta?._standaloneMode!=='nightcrawler';
    if(root.matchMedia?.('(pointer: coarse)').matches){
      ui.panel.querySelector('p').textContent='Tap an arrow to change lanes. Hold Gas or Brake to adjust speed. Release both to follow traffic.';
    }
    setupConsole(ui,s);
    id('ride-pause').onclick=()=>toggle(true);
    id('ride-resume').onclick=()=>toggle(false);
    id('ride-fast').onclick=()=>{
      if(!paused(n)||d.roam&&!roads().parkable(n,d.to))return;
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
      if(ui.overlay){
        if(e.key==='Escape'){
          e.preventDefault();e.stopImmediatePropagation();
          if(e.type==='keydown'&&!e.repeat)closeOverlay(ui);
        }
        return;
      }
      const k=e.key.toLowerCase(),cmd=commands[k],down=e.type==='keydown';
      if(e.target.id==='ride-volume'&&k!=='tab'&&k!=='escape'&&k!=='p'){e.stopImmediatePropagation();return;}
      if(k==='tab'){
        const list=Array.from(host.querySelectorAll('button,input')).filter(b=>!b.hidden&&!b.disabled&&b.offsetWidth&&!b.closest('[inert]'));
        if(down&&list.length){const index=list.indexOf(doc.activeElement);list[(index+(e.shiftKey?-1:1)+list.length)%list.length].focus();}
        e.preventDefault();e.stopImmediatePropagation();return;
      }
      if((k==='enter'||k===' ')&&e.target.tagName==='BUTTON'&&host.contains(e.target)){
        e.stopImmediatePropagation();return;
      }
      if(!held&&(k==='r'||d.roam&&['m','t','f'].includes(k))){
        if(down&&!e.repeat)id({r:'ride-radio',m:'ride-map',t:'ride-turn',f:'ride-park'}[k])?.click();
      }else if(k==='escape'||k==='p'||k===' '||k==='c'){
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
      const ui=view,d=n.drive,r=d.ride,len=legLength(d),progress=r.meters/len;
      const roam=d.roam?roads().scene(d):null;
      renderConsole(ui,roam);
      if(stamp===r.time)return true;
      stamp=r.time;
      const brake=targets.has('brake')||r.slow,boost=targets.has('gas');
      const course=roam?.course||roads()?.direct(n.district,d.to,progress);
      instrument(ui,course);
      const curve=course?course.curve*.73:Math.sin(progress*Math.PI*3)*.61+Math.sin(progress*Math.PI*5)*.21;
      root.TechOpsRideArt.draw(ui.ctx,{to:d.to,from:n.district,roam,course,length:len,progress,meters:r.meters,speed:r.speed,lane:r.lane,
        curve:ui.reduced?curve*.35:curve,brake,traffic:cars(r),reduced:ui.reduced,time:(d.roam?.seconds||0)+r.time,impact:0,aspect:ui.aspect});
      function print(idName,text){const el=id(idName);if(el.textContent!==text)el.textContent=text;}
      print('ride-speed',String(Math.round(r.speed*.621371)));
      print('ride-assist',targets.has('brake')?'Braking':r.slow?'Following':boost?'Throttle':'Cruise');
      print('ride-distance',Math.max(10,Math.ceil((len-r.meters)*.328084)*10)+' ft');
      ui.track.style.transform='scaleX('+progress+')';
      return true;
    }catch(e){
      root.__rideError=String(e);release();n.drive=n.drive.roam!==undefined?null:{to:n.drive.to,t:0,dur:1500};return false;
    }
  }
  root.TechOpsRide={menu,advance,valid,paused,present,release,cars};
  if(typeof module==='object'&&module.exports)module.exports={start,advance,steer,valid,cars,lengths};
})(globalThis);
