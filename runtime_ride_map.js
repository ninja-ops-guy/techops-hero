/* The Charger atlas is a schematic. It previews the host's graph without
   advancing travel, claiming arrival or changing the active navigation. */
(function(root){
  'use strict';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const sessions=new WeakMap();
  const icons={
    home:'M3 11 12 3l9 8M6 9v11h12V9M10 20v-6h4v6',
    suburbs:'M8 3 3 11h3l-4 6h12l-4-6h3ZM8 17v4m8-15 5 8h-3l4 4h-6m2 0v3',
    downtown:'M3 20h18M5 20V9h5v11M10 6V4h6v16m0-9h4v9m-7-12v1m0 4v1',
    waldo:'M3 21V8l9-5 9 5v13M7 20V10h10v10m-10-6h10m-10 4h10',
    wooster:'M12 3v3M4 7h16l-4 4H8ZM12 11v6m-9-3 4 5h10l4-5',
    industrial:'M3 20V9l6-4v6l6-5v6h2l1-9h2l1 17ZM7 16h1m4 0h1m4 0h1',
    longwharf:'M12 8v13M7 11h10M12 8a3 3 0 1 1 0-6 3 3 0 0 1 0 6ZM3 14q1 6 9 7 8-1 9-7m-18 0 3 2m15-2-3 2',
    airport:'M11 8V4q1-4 2 0v4l8 6v2l-8-3v5l3 2v1l-4-1-4 1v-1l3-2v-5l-8 3v-2Z'
  };
  function icon(id){
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
  }
  // Each intermediate survey point belongs to one street, independent
  // of travel direction. Render both the GPS and the car on that street.
  const turns={
    'downtown-home':[[263,302],[210,210]],
    'downtown-suburbs':[[312,251],[396,160]],
    'downtown-wooster':[[415,336],[472,314]],
    'downtown-longwharf':[[294,410],[296,483],[358,548]],
    'home-suburbs':[[246,157],[304,100]],
    'home-longwharf':[[89,301],[96,418],[180,530],[270,558]],
    'suburbs-waldo':[[498,117],[600,106]],
    'waldo-wooster':[[704,234],[635,276]],
    'waldo-industrial':[[774,179],[870,306],[868,377]],
    'wooster-industrial':[[659,360],[741,428]],
    'wooster-longwharf':[[532,456],[419,549]],
    'longwharf-industrial':[[486,595],[566,550],[660,549],[768,505]],
    'longwharf-airport':[[444,678],[588,709],[680,674]],
    'industrial-airport':[[858,523],[794,590],[784,640]]
  };
  function street(points,a,b) {
    const from=points[a],to=points[b];
    const bends=turns[a+'-'+b]||[...(turns[b+'-'+a]||[])].reverse();
    const coords=[[from[0]*10,from[1]*8],...bends,[to[0]*10,to[1]*8]];
    let path='M'+coords[0];
    for(let i=1;i<coords.length-1;i++){
      const p=coords[i],near=q=>p.map((n,k)=>Math.round(n*.8+q[k]*.2));
      path+='L'+near(coords[i-1])+'Q'+p+' '+near(coords[i+1]);
    }
    return path+'L'+coords[coords.length-1];
  }
  function pathTo(m,destination){
    if(m.goal===destination&&m.route?.[0]===m.to&&m.route[m.route.length-1]===destination)return m.route.slice();
    if(root.TechOpsRideRoam?.graph===m.graph)return root.TechOpsRideRoam.path(m.to,destination);
    const queue=[[m.to]],seen=new Set([m.to]);
    for(const route of queue){
      const end=route[route.length-1];
      if(end===destination)return route;
      for(const next of m.graph[end]||[]){
        if(!seen.has(next)){seen.add(next);queue.push([...route,next]);}
      }
    }
    return [];
  }
  const feet=meters=>Math.max(10,Math.ceil(meters*.328084)*10)+' ft';
  function itinerary(m,route){
    const roads=root.TechOpsRideRoam;
    if(!roads||roads.graph!==m.graph||!route.length)return '';
    let meters=m.remaining;
    return '<ol class="ra-stops" aria-label="Distance to each stop">'+[m.from,...route].map((id,i)=>{
      if(i>1)meters+=roads.distance(route[i-2],id);
      return '<li>'+icon(id)+'<span>'+esc(m.names[id])+'</span><b>'+(i?feet(meters):'From')+'</b></li>';
    }).join('')+'</ol>';
  }
  function background() {
    // Ink, waterfront lights, tight downtown blocks and larger industrial
    // parcels. All artwork is local, deterministic and independent of the GPS.
    const coast='M0 0H1000V800H828L821 759 772 753 764 720 697 720 677 701 666 666 641 654 638 621 658 602 674 568 705 543 694 517 708 484 703 448 733 416 756 363 759 328 744 296 763 270 747 230 762 188 822 144 833 109 903 63 936 0H903L880 44 805 87 790 126 736 161 713 205 731 256 702 296 716 337 708 366 684 404 655 429 667 476 641 511 594 542 535 564 540 617 508 638 505 673 464 661 464 632 435 632 435 661 401 661 389 638 340 640 331 678 311 689 311 709 262 709 262 755 201 755 184 800H0Z';
    return `<defs>
      <pattern id="ra-grid" width="88" height="68" patternUnits="userSpaceOnUse" patternTransform="rotate(-22)">
        <rect width="88" height="68" fill="#263950"/><path d="M0 0H88V68H0Z M0 32H88M48 0V68" stroke="#0c1c2b" stroke-width="6" fill="none"/>
        <path d="M8 8h20v14H8zM54 39h25v21H54z" fill="#203246"/><path d="M35 8h6v17M7 42h16" fill="none" stroke="#375165" stroke-width="3"/>
      </pattern>
      <pattern id="ra-light" width="108" height="108" patternUnits="userSpaceOnUse" patternTransform="rotate(23)">
        <path d="M0 1H108M1 0V108" stroke="#587185" stroke-width="3"/><path d="M3 3H53V47H3ZM55 55H108V108H55Z" fill="#31455a"/>
        <path d="M12 12h34v29H12zm53 57h35v32H65z" fill="#1d3047"/>
        <path d="M0 52H108M54 0V108M0 26H54M82 52V108" stroke="#0b1c32" stroke-width="5"/>
      </pattern>
      <pattern id="ra-berths" width="124" height="102" patternUnits="userSpaceOnUse" patternTransform="rotate(12)">
        <rect width="124" height="102" fill="#26384b"/><path d="M11 9h55v25H11zM11 40h55v49H11zM74 9h41v79H74z" fill="#172939"/>
        <path d="M16 17h25M16 49h40M16 55h40M81 15v67M86 15v67" stroke="#425568" stroke-width="4"/>
        <path d="M1 0V102H124" stroke="#0e1d30" stroke-width="7" fill="none"/>
      </pattern>
      <pattern id="ra-water" width="86" height="32" patternUnits="userSpaceOnUse">
        <path d="M1 5h18m6 0h3m8 14h17m11 3h6" stroke="#275871" stroke-width="1.7"/>
      </pattern>
      <clipPath id="ra-land"><path d="${coast}"/></clipPath>
      <radialGradient id="ra-vignette"><stop offset=".48" stop-color="#01091c" stop-opacity="0"/><stop offset="1" stop-color="#020e21" stop-opacity=".42"/></radialGradient>
    </defs>
    <rect width="1000" height="800" fill="#0b354e"/>
    <rect width="1000" height="800" fill="url(#ra-water)"/>
    <path d="${coast}" fill="none" stroke="#21506b" stroke-width="42"/>
    <path d="${coast}" fill="none" stroke="#47859b" stroke-width="11"/>
    <g clip-path="url(#ra-land)">
      <rect width="1000" height="800" fill="#172b3e"/>
      <rect width="1000" height="800" fill="url(#ra-light)"/>
      <path d="M0 198L170 160 296 223 580 137 696 249 700 590 0 655Z" fill="url(#ra-grid)"/>
      <path d="M730 286L1000 206V656L673 680 612 520ZM172 595L357 544 513 564 572 800H151Z" fill="url(#ra-berths)"/>
      <g stroke="#2c5660" stroke-width="5" fill="#183c41">
        <path d="M0 410L132 575 160 696 60 730 0 678ZM0 77L50 115 120 112 186 33 280 36 357 0H0ZM507 0L553 64 677 37 686 0Z"/>
        <path d="M382 214l91-38 57 112-106 27zM545 408l-91 85-40-70 69-42zM821 110l124-11 15 71-151 33Z"/>
      </g>
      <g fill="none" stroke="#3f6675" stroke-width="3">
        <path d="M0 484L78 593 136 661 48 684M432 196l46 103M407 267l78-40M431 428l87-22M495 449l-35-58"/>
        <path d="M14 45L124 84 207 10M493 793L566 607M204 728L367 670M766 190l140-44"/>
      </g>
      <path d="M0 499L162 449 242 332 284 316 565 198 668 198 860 89 1000 95M241 0L163 171 217 279 193 386 243 494 339 574 403 734M569 0L558 89 595 162 588 300 592 405 537 530M989 349L860 467 904 552 1000 578" fill="none" stroke="#52677c" stroke-width="5"/>
      <g stroke="#506178" stroke-width="3" fill="#142338">
        <circle cx="934" cy="395" r="20"/><circle cx="889" cy="388" r="17"/><circle cx="927" cy="351" r="17"/>
        <path d="M852 720l99-151 17 11-99 151zM843 660l118 20-1 8-118-16z"/>
      </g>
      <path d="M860 717L958 571" stroke="#a9cad3" stroke-width="3" stroke-dasharray="11 7" fill="none"/>
      <g transform="translate(206 251) rotate(-22)">
        <rect x="-26" y="-19" rx="14" width="63" height="50" stroke="#6f6572" stroke-width="5" fill="#2a5a53"/>
        <path d="M5 -16V28M-21 5H31" stroke="#8baba0" fill="none" stroke-width="2"/>
      </g>
    </g>
    <path d="M274 709v56m13-56v39m68-94v58m38-54v48m19-44v32m36-62v42m202-14 30 15" stroke="#5a7381" stroke-width="7"/>
    <path d="M501 738h45l-9 9h-36l-5-5ZM579 621l12 5-8 22-12-6zM306 766l21-4 4 9-20 5z" fill="#608499"/>
    <rect width="1000" height="800" fill="url(#ra-vignette)"/>`;
  }
  function streets(m){
    const seen=new Set(),edges=[];
    for(const [a,neighbors] of Object.entries(m.graph)){
      for(const b of neighbors){
        const pair=[a,b].sort().join('/');
        if(seen.has(pair)||!m.points[a]||!m.points[b])continue;
        seen.add(pair);edges.push(street(m.points,a,b));
      }
    }
    const path=edges.join('');
    const now=m.points[m.from]&&m.points[m.to]?street(m.points,m.from,m.to):'';
    return '<svg viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true" class="ra-survey">'+background()+
      '<g fill="none" stroke-linejoin="round" stroke-linecap="round">'+
      '<path class="ra-casing" d="'+path+'"/><path class="ra-road" d="'+path+'"/>'+
      '<path class="ra-lit" d="'+now+'"/><path class="ra-active" d="'+now+'"/>'+
      '<path class="ra-halo"/><path class="ra-line"/></g></svg>';
  }
  function pin(m,key) {
    const [x,y]=m.points[key],name=esc(m.names[key]);
    const visited=m.visited.includes(key),open=m.parkable.includes(key);
    return '<button type="button" style="left:'+Number(x)+'%;top:'+Number(y)+'%" data-map-stop="'+esc(key)+'" '+
      'data-edge="'+(['waldo','wooster','airport','industrial'].includes(key)?'top':'bottom')+'" '+
      'data-seen="'+visited+'" data-next="'+(key===m.to)+'" data-parking="'+open+'" aria-label="'+name+'" '+
      'aria-description="'+(open?'Preview parking route':'Parking unavailable')+(visited?' · Visited':'')+'">'+
      '<i>'+icon(key)+'</i><span>'+name+'</span></button>';
  }
  function show(container,m,onRoute,onClose){
    sessions.get(container)?.();
    const miles=(Math.max(0,m.odometer)/1609.344).toFixed(1);
    const keys=Object.keys(m.points).filter(k=>Object.hasOwn(m.names,k));
    const initial=m.goal&&keys.includes(m.goal)?m.goal:m.to;
    const header='<header><div class="ra-heading"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="m2 7 9-4 10 4 9-4v22l-9 4-10-4-9 4zM11 3v22M21 7v22" fill="none" stroke="currentColor" stroke-width="2"/></svg>'+
      '<h2 id="ra-title">New Haven</h2><small>Drive paused</small></div>'+
      '<div class="ra-log"><span>'+m.visited.length+' / '+keys.length+' visited</span><span>'+miles+' mi driven</span></div>'+
      '<button type="button" data-map-close>Resume<span> drive</span></button></header>';
    container.innerHTML='<div class="ra-sheet" role="dialog" aria-labelledby="ra-title" aria-modal="true">'+header+
      '<div class="ra-chart" role="group" aria-label="Choose a district to preview a route">'+streets(m)+
      '<div class="ra-north" aria-hidden="true">N<i></i></div>'+
      '<div class="ra-harbor" aria-hidden="true">Harbor</div>'+
      '<div class="ra-car" hidden aria-hidden="true"><svg viewBox="0 0 30 30"><path d="M15 2 27 27 15 22 3 27Z" stroke-linejoin="round" stroke="#062737" stroke-width="3" fill="#fff"/></svg></div>'+
      keys.map(id=>pin(m,id)).join('')+'</div>'+
      '<aside><div class="ra-heading-to"><small>Approaching</small><div><b>'+esc(m.names[m.to])+'</b> <span>'+feet(m.remaining)+'</span></div></div>'+
      '<div class="ra-readout" role="status" aria-atomic="true"></div>'+
      '<div class="ra-actions"><button type="button" data-map-route></button>'+
      (m.goal?'<button type="button" data-map-clear>Clear GPS</button>':'')+'</div></aside></div>';
    const find=s=>container.querySelector(s), sheet=find('.ra-sheet'), chart=find('.ra-chart');
    const pins=Array.from(chart.querySelectorAll('button')),commit=find('[data-map-route]');
    const active=find('.ra-active'),car=find('.ra-car'),status=find('.ra-readout');
    let selected,ended=false;
    function position(){
      const length=active.getTotalLength();
      if(!length||!chart.clientWidth||!chart.clientHeight)return;
      const t=m.legLength>0?Math.min(1,Math.max(0,1-m.remaining/m.legLength)):.5;
      const here=active.getPointAtLength(length*t),ahead=active.getPointAtLength(Math.min(length,length*t+1));
      const dx=chart.clientWidth/1000,dy=chart.clientHeight/800;
      // Hide the locator when the point is already occupied by a marker.
      car.hidden=keys.some(k=>Math.hypot((here.x-m.points[k][0]*10)*dx,(here.y-m.points[k][1]*8)*dy)<24);
      car.style.left=(here.x/10)+'%';car.style.top=(here.y/8)+'%';
      car.style.setProperty('--heading',Math.atan2((ahead.y-here.y)*dy,(ahead.x-here.x)*dx)+'rad');
    }
    function select(id){
      selected=id;
      const route=pathTo(m,id),canPark=m.parkable.includes(id)&&route.length>0;
      const actual=m.goal===id,here=id===m.to;
      for(const pin of pins)pin.setAttribute('aria-pressed',String(pin.dataset.mapStop===id));
      const line=route.slice(1).map((next,i)=>street(m.points,route[i],next)).join('');
      find('.ra-halo').setAttribute('d',line);find('.ra-line').setAttribute('d',line);
      const info=!canPark?(route.length?'Parking unavailable here.':'No route available.'):
        here?(actual?'Parking on arrival.':'Choose a district to preview its route.'):
        route.length===2?'Direct from '+m.names[m.to]+'.':'Via '+route.slice(1,-1).map(k=>m.names[k]).join(' and ')+'.';
      status.innerHTML='<small>'+(actual?'Current GPS':m.goal?'New destination':'Destination')+'</small>'+
        '<h3>'+esc(m.names[id])+'</h3><p>'+esc(info)+'</p>'+
        (canPark?itinerary(m,route):'')+
        '<div class="ra-hint">'+(here&&!actual&&canPark?'':'Select a district to preview its route. ')+'The Charger parks on arrival.</div>';
      commit.textContent=canPark?(here?'Park at next stop':actual?'Follow GPS':'Route & park'):'No parking';
      commit.disabled=!canPark;
    }
    function valid(){return !ended&&sheet.isConnected&&!container.hidden;}
    function apply(value){
      if(!valid())return;
      if(onRoute(value)===true){dispose();return;}
      if(valid()){
        status.querySelector('.ra-stops')?.remove();
        status.querySelector('p').textContent='Route unavailable. Choose another district.';
      }
    }
    function close(){if(valid()){dispose();onClose();}}
    for(const p of pins)p.onclick=()=>{if(valid())select(p.dataset.mapStop);};
    find('[data-map-close]').onclick=close;
    if(m.goal)find('[data-map-clear]').onclick=()=>apply(null);
    commit.onclick=()=>{if(!commit.disabled&&m.parkable.includes(selected))apply(selected);};
    function keydown(e){
      if(!valid()||e.altKey||e.ctrlKey||e.metaKey)return;
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();if(!e.repeat)close();return;}
      if(e.key==='Tab'){
        e.preventDefault();
        const list=Array.from(sheet.querySelectorAll('button:enabled'));
        const i=list.indexOf(sheet.ownerDocument.activeElement);
        list[(i+list.length+(e.shiftKey?-1:1))%list.length].focus({preventScroll:true});
      }else if(e.key.startsWith('Arrow')){
        e.preventDefault();
        const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
        const sign=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
        const [x,y]=m.points[selected];
        let best=null,cost=Infinity;
        for(const p of pins){
          const [nx,ny]=m.points[p.dataset.mapStop];
          const along=sign*(horizontal?nx-x:ny-y),across=Math.abs(horizontal?ny-y:nx-x);
          const score=Math.hypot(along,across)+across;
          if(along>0&&score<cost){best=p;cost=score;}
        }
        if(best){select(best.dataset.mapStop);best.focus({preventScroll:true});}
      }
    }
    sheet.addEventListener('keydown',keydown);
    const observer=typeof root.ResizeObserver==='function'?new root.ResizeObserver(position):null;
    observer?.observe(chart);
    function dispose(){
      if(ended)return;
      ended=true;observer?.disconnect();sheet.removeEventListener('keydown',keydown);
      sessions.delete(container);
    }
    sessions.set(container,dispose);
    select(initial);position();pins.find(p=>p.dataset.mapStop===initial)?.focus({preventScroll:true});
    return dispose;
  }
  root.TechOpsRideMap=Object.freeze({show});
})(globalThis);
