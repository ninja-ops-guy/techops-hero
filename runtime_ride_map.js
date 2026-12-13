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
    if(!Object.hasOwn(icons,id))return '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
  }
  // Route geometry and the moving locator share the projected road used
  // by the scene renderer. Never draw a straight shortcut across water.
  const street=(a,b)=>root.TechOpsRideRoam.track(a,b);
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
    // North up. Three shorelines, west to east: the Green and the Wharf,
    // Fair Haven between the Mill and Quinnipiac, and the port and Tweed.
    // The two rivers meet just above the Q. Leave the open harbor clear.
    const west='M-20 -20H458Q456 10 474 41T493 100L517 132 508 154Q517 172 542 187L548 229 538 253 543 278 533 313 541 346 553 360 558 397 553 418 561 437 538 444 518 471 487 476 470 501 437 512 414 542 392 551 387 567 368 570 355 584 360 593 324 603 291 631 264 665 251 707 260 746 277 763 294 820H-20Z';
    const haven='M472 -20H803L828 35 799 101 799 135Q797 168 833 195L823 230 826 263 811 292 782 319 784 350Q782 393 750 411L726 418 678 421 637 427 606 425 587 436 575 424 578 396 570 351 554 335 551 309 560 280 553 253 565 224 556 179Q535 168 523 152L534 131 509 95Q510 70 485 33Z';
    const east='M820 -20H1020V820H750L738 775 741 735 721 706 705 688 697 652 710 612 703 584 675 576 676 556 706 558 702 539 683 539 681 516 665 512 660 486 677 475 699 481 712 454 743 449 765 442Q801 422 815 387L824 347 848 306 858 261Q875 223 856 182L824 137 818 107 851 43Z';
    const land=west+haven+east;
    const river='M66 -20Q58 62 43 68T56 141L58 200Q88 271 68 313T73 374L66 428Q67 466 104 494L107 537 137 572Q209 593 188 640L206 673 223 673 259 726';
    const rail='M195 819C186 713 272 665 294 572L335 449Q348 395 402 341L460 284 487 178 478 -15M404 337L469 314 540 314 574 331 773 331 871 384 1002 378';
    // Alignment from the 3 × 3 blocks around the Green fans out into
    // narrow residential parcels, freight yards and the refinery tanks.
    return `<defs>
      <linearGradient id="ra-bay" x2="0" y2="1">
        <stop stop-color="#104156"/><stop offset=".62" stop-color="#134962"/><stop offset="1" stop-color="#08233d"/>
      </linearGradient>
      <pattern id="ra-swells" width="96" height="51" patternUnits="userSpaceOnUse">
        <path d="M5 4h19m4 0h6M42 21h21m3 0h4M20 37h8m4 0h3M75 41h19" stroke="#58a3b3" stroke-opacity=".27" stroke-width="1.6"/>
      </pattern>
      <pattern id="ra-row" width="76" height="66" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)">
        <rect width="76" height="66" fill="#14263a"/>
        <path d="M0 0H76V66H0Z M0 32H76M46 0V66" stroke="#3b5062" stroke-width="4" fill="none"/>
        <path d="M6 6h10v21H6zM19 6h9v14h-9zM31 6h11v18H31zM51 6h18v10H51zM51 20h15v6H51zM7 39h33v8H7zM7 50h15v10H7zM25 50h16v10H25zM53 39h14v21H53z" fill="#22374a"/>
        <path d="M6 6h9m14 0h6m22 14h8M27 50h7" stroke="#557280" stroke-width="1.6"/>
      </pattern>
      <pattern id="ra-block" width="53" height="49" patternUnits="userSpaceOnUse" patternTransform="translate(300 312) rotate(-27) translate(-26 -24)">
        <rect width="53" height="49" fill="#15263b"/>
        <path d="M0 0H53V49H0Z" fill="none" stroke="#465e72" stroke-width="7"/>
        <path d="M6 7h18v14H6zM28 7h18v33H28V28H17v-4h11zM6 26h9v6h9v10H6z" fill="#2e465d"/>
        <path d="M8 8H22M30 8H45M30 12H38M7 37H21" stroke="#527087" stroke-width="2.5"/>
        <path d="M8 40h3m3 0h6M38 19h5" stroke="#f7bb7f" stroke-width="2" opacity=".67"/>
      </pattern>
      <pattern id="ra-fair" width="63" height="76" patternUnits="userSpaceOnUse" patternTransform="translate(628 239) rotate(-3)">
        <rect width="63" height="76" fill="#14283c"/>
        <path d="M0 0H63V76H0ZM31 0V76M0 44H63" fill="none" stroke="#3e586b" stroke-width="4"/>
        <path d="M5 4h8v31H5zM16 4h9v19h-9zM16 27h9v12h-9zM38 4h19v10H38zM38 17h19v22H38zM5 50h19v15H5zM37 49h8v22h-8zM49 50h9v18h-9z" fill="#223a50"/>
        <path d="M6 4h7m25 15h12m-34 9h7M38 50h7" stroke="#547184" stroke-width="2"/>
      </pattern>
      <pattern id="ra-yard" width="116" height="74" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
        <rect width="116" height="74" fill="#122639"/>
        <path d="M0 0H116V74H0ZM68 0V74" fill="none" stroke="#475c6c" stroke-width="5"/>
        <path d="M8 9H59V29H8ZM8 34H59V65H8ZM75 9H108V65H75Z" fill="#253e50"/>
        <path d="M15 16H51M15 22H51M15 40H43M15 46H43M15 52H43M15 58H43M81 14V58M87 14V58M93 14V58" stroke="#405b6b" stroke-width="2"/>
        <path d="M8 12V22M8 28V30M80 62H90" stroke="#e59964" stroke-width="2"/>
      </pattern>
      <pattern id="ra-pines" width="32" height="32" patternUnits="userSpaceOnUse">
        <rect width="32" height="32" fill="#173d42"/><path d="M4 15l5-8 5 8m2 10 5-8 5 8" fill="none" stroke="#224e50" stroke-width="2.5"/>
      </pattern>
      <symbol id="ra-pool" viewBox="0 0 30 30"><circle cx="15" cy="15" r="13" fill="#1f3848" stroke="#6b8087" stroke-width="2.5"/><path d="M5 15Q5 6 15 5" stroke="#95a9ac" stroke-width="2.5" fill="none"/></symbol>
      <clipPath id="ra-land"><path d="${land}"/></clipPath>
      <radialGradient id="ra-vignette" r=".69"><stop offset=".44" stop-color="#01091c" stop-opacity="0"/><stop offset="1" stop-color="#020e21" stop-opacity=".64"/></radialGradient>
    </defs>
    <rect width="1000" height="800" fill="url(#ra-bay)"/><rect width="1000" height="800" fill="url(#ra-swells)"/>
    <g fill="none" stroke-linejoin="round">
      <path d="${land}" stroke="#348ea7" opacity=".22" stroke-width="52"/>
      <path d="${land}" stroke="#4ba4b5" opacity=".34" stroke-width="22"/>
      <path d="${land}" stroke="#68bbc0" stroke-width="6"/>
    </g>
    <g clip-path="url(#ra-land)">
      <rect width="1000" height="800" fill="url(#ra-row)"/>
      <path d="M157 241L392 124 446 299 332 441 245 412Z" fill="url(#ra-block)"/>
      <path d="M453 150L706 30 790 107 846 176 837 364 561 396 492 318ZM690 528L1000 473V800H710Z" fill="url(#ra-fair)"/>
      <path d="M534 331H778V444H525ZM244 718L360 442 540 394 557 519 329 633ZM636 425H866L792 609H695Z" fill="url(#ra-yard)"/>
      <path d="M-12 170L37 154 67 73 135 58 213 -8H-9ZM0 526L74 561 112 614 160 662 226 688 226 724 171 704 129 658 57 636 0 627ZM433 -10L488 133 527 172 574 156 635 47 730 0ZM798 68L782 106 795 173 890 203 987 184 1009 156V-2H777ZM857 292L965 237 1020 262V360L963 348 932 314 852 362ZM681 624L775 569 765 657 782 702 754 729 659 690Z" fill="url(#ra-pines)"/>
      <path d="M0 393L98 345 156 313 225 275M0 105L225 539 331 484 425 440 508 400M142 0L184 59 355 202 405 292 433 302 487 407M75 216L384 57 393 0M187 230L267 188 441 102 514 46 554 0M0 429L239 342 445 236 558 186 806 186 838 183 957 143 1010 91M57 504L397 322 503 302 638 284 779 282 854 231 1000 226M851 303L876 373 914 407 1007 416M670 454L795 429 874 429 1009 464M836 501L927 494 1000 475" fill="none" stroke="#405b70" stroke-width="5"/>
      <g fill="#194a47" stroke="#527978" stroke-width="3">
        <path d="M187 179l54-28 26 51-53 27zM378 157l25 38 42-55-20-17zM90 480l54-32 25 42-54 30zM770 551l-15 52-24-5 11-51zM648 151l38-2 3 30-39 1z"/>
        <path d="M429 273l30-15 15 28-29 15z"/>
        <g transform="translate(300 312) rotate(-27)">
          <rect x="-27" y="-25" width="54" height="50" rx="2" fill="#326254"/>
          <path d="M-26 -24L26 24M-26 24L26 -24M-27 0H27"/>
        </g>
      </g>
      <path d="${river}" stroke="#2b5359" fill="none" stroke-width="48"/>
      <path d="${river}" stroke="#42768b" fill="none" stroke-width="20"/>
      <path d="${river}" stroke="#0f3e57" fill="none" stroke-width="14"/>
      <g fill="none" stroke="#243749" stroke-linecap="round">
        <path d="${rail}" stroke-width="12"/>
        <path d="${rail}" stroke="#6e7c83" stroke-width="3" stroke-dasharray="9 4"/>
        <path d="M318 482L292 568M322 484L296 571M326 486L300 573M330 488L304 576M334 490L308 579" stroke="#7c8891" stroke-width="2"/>
      </g>
      <g fill="none" stroke-linejoin="round">
        <path d="M660 -10Q657 41 610 83L570 127 544 206 518 263 514 371Q508 427 484 453Q454 471 455 443Q455 419 485 428L550 463M-10 795L169 722 229 663 301 585 382 542 456 479 502 469M830 471L917 524 1005 547" stroke="#223342" stroke-width="18"/>
        <path d="M660 -10Q657 41 610 83L570 127 544 206 518 263 514 371Q508 427 484 453Q454 471 455 443Q455 419 485 428L550 463M-10 795L169 722 229 663 301 585 382 542 456 479 502 469M830 471L917 524 1005 547" stroke="#5b707f" stroke-width="7"/>
      </g>
      <g opacity=".88">
        <use href="#ra-pool" x="711" y="491" width="25" height="25"/><use href="#ra-pool" x="739" y="491" width="25" height="25"/>
        <use href="#ra-pool" x="714" y="517" width="25" height="25"/><use href="#ra-pool" x="741" y="517" width="25" height="25"/>
      </g>
      <g transform="translate(901 696) rotate(9)">
        <path d="M-30 -124H34L53 -67 83 -26 43 28 45 130H-53L-43 48 -92 25 -73 -26 -31 -16Z" fill="#1d3e46" stroke="#395663" stroke-width="4"/>
        <path d="M-49 -4H-13V27H-49ZM-34 44L-34 122 -18 122 -18 44Z" fill="#304e57"/>
        <path d="M-72 -4L59 13M0 -113V118" stroke="#0b2134" stroke-width="17"/>
        <path d="M-68 -4L59 13M0 -110V116" stroke="#afc9ce" stroke-width="2" stroke-dasharray="10 5"/>
        <path d="M-8 -112H8M-8 116H8" stroke="#82c6c2" stroke-width="5"/>
      </g>
    </g>
    <g fill="none" stroke-linecap="round">
      <path d="M386 565l17 14m-32-8 12 13m-23 6 20 13m-31-10 21 19m314-91h-52m45 38h-69m68 10h-52m-269 34 34 42" stroke="#657988" stroke-width="5"/>
      <path d="M484 474L668 477M520 456L730 451" stroke="#567589" stroke-width="3"/>
      <path d="M555 470L757 465" stroke="#769fa9" stroke-width="22"/>
      <path d="M568 456v27m13-27v27m93-29v27m13-27v27" stroke="#a4b3ac" stroke-width="5"/>
      <path d="M528 812Q532 718 556 648L588 523" stroke="#70b1be" stroke-width="2" stroke-dasharray="7 15" opacity=".45"/>
    </g>
    <path d="M499 746l9-38 6-6 5 8-11 39zM601 543l6-14 8-2 2 6-6 14zM319 687l8-14 6-1 2 7-8 12z" fill="#7296a5"/>
    <path d="M387 565h3m-29 26h3m-16 5h3m34 47h3m243-123h4m-28 37h4m13 10h4M562 456h4m25 0h4m75-2h4m18 0h4" stroke="#ffbe7d" stroke-width="4" stroke-linecap="round"/>
    <rect width="1000" height="800" fill="url(#ra-vignette)"/>`;
  }
  function streets(m){
    const seen=new Set(),edges=[];
    for(const [a,neighbors] of Object.entries(m.graph)){
      for(const b of neighbors){
        const pair=[a,b].sort().join('/');
        if(seen.has(pair)||!m.points[a]||!m.points[b])continue;
        seen.add(pair);edges.push(street(a,b));
      }
    }
    const path=edges.join('');
    const now=m.points[m.from]&&m.points[m.to]?street(m.from,m.to):'';
    return '<svg viewBox="0 0 1000 800" preserveAspectRatio="none" aria-hidden="true" class="ra-survey">'+background()+
      '<g fill="none" stroke-linejoin="round" stroke-linecap="round">'+
      '<path class="ra-casing" d="'+path+'"/><path class="ra-road" d="'+path+'"/>'+
      '<path class="ra-lit" d="'+now+'"/><path class="ra-active" d="'+now+'"/>'+
      '<path class="ra-halo"/><path class="ra-line"/></g></svg>';
  }
  function pin(m,key) {
    const [x,y]=m.points[key],name=esc(m.names[key]);
    const visited=m.visited.includes(key),open=m.parkable.includes(key);
    const accent=root.TechOpsRideRoam.places[key].accent;
    return '<button type="button" style="left:'+Number(x)+'%;top:'+Number(y)+'%;--ra-tint:'+accent+'" data-map-stop="'+esc(key)+'" '+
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
    const bearing=m.course?'<span class="ra-bearing" aria-label="Heading '+esc(m.course.compass)+'"><i style="--bearing:'+Number(m.course.heading)+'deg"></i>'+esc(m.course.compass)+'</span>':'';
    const header='<header><div class="ra-heading"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="m2 7 9-4 10 4 9-4v22l-9 4-10-4-9 4zM11 3v22M21 7v22" fill="none" stroke="currentColor" stroke-width="2"/></svg>'+
      '<h2 id="ra-title">New Haven</h2><small>Drive paused</small></div>'+
      '<div class="ra-log"><span>'+m.visited.length+' / '+keys.length+' visited</span><span>'+miles+' mi driven</span></div>'+
      '<button type="button" data-map-close>Resume<span> drive</span></button></header>';
    container.innerHTML='<div class="ra-sheet" role="dialog" aria-labelledby="ra-title" aria-modal="true">'+header+
      '<div class="ra-chart" role="group" aria-label="Choose a district to preview a route">'+streets(m)+
      '<div class="ra-north" aria-hidden="true">N<i></i></div>'+
      '<div class="ra-toponyms" aria-hidden="true">'+
        '<span class="ra-harbor">New Haven<br>Harbor</span>'+
        '<span class="ra-bridge">Q Bridge</span>'+
        '<span class="ra-fair">Fair Haven</span><span class="ra-hill">The Hill</span>'+
        '<span class="ra-quinnipiac">Quinnipiac River</span><span class="ra-west">West River</span>'+
        '<span class="ra-mill">Mill River</span><span class="ra-airport">Tweed</span>'+
      '</div>'+
      '<div class="ra-car" hidden aria-hidden="true"><svg viewBox="0 0 30 30"><path d="M15 2 27 27 15 22 3 27Z" stroke-linejoin="round" stroke="#062737" stroke-width="3" fill="#fff"/></svg></div>'+
      keys.map(id=>pin(m,id)).join('')+'</div>'+
      '<aside><div class="ra-heading-to"><small>Approaching'+bearing+'</small><div><b>'+esc(m.names[m.to])+'</b> <span>'+feet(m.remaining)+'</span></div></div>'+
      '<div class="ra-readout" role="status" aria-atomic="true"></div>'+
      '<div class="ra-actions"><button type="button" data-map-route></button>'+
      (m.goal?'<button type="button" data-map-clear>Clear GPS</button>':'')+'</div></aside></div>';
    const find=s=>container.querySelector(s), sheet=find('.ra-sheet'), chart=find('.ra-chart');
    const pins=Array.from(chart.querySelectorAll('button')),commit=find('[data-map-route]');
    const car=find('.ra-car'),status=find('.ra-readout');
    let selected,ended=false;
    function position(){
      if(!m.course||!chart.clientWidth||!chart.clientHeight)return;
      const {x,y,heading}=m.course,dx=chart.clientWidth/1000,dy=chart.clientHeight/800;
      const angle=heading*Math.PI/180;
      const px=x*dx,py=y*dy,view=chart.getBoundingClientRect();
      car.hidden=pins.some(pin=>{
        const [ax,ay]=m.points[pin.dataset.mapStop],label=pin.querySelector('span').getBoundingClientRect();
        return Math.hypot(px-ax*10*dx,py-ay*8*dy)<24||
          (px>label.left-view.left-6&&px<label.right-view.left+6&&py>label.top-view.top-6&&py<label.bottom-view.top+6);
      });
      car.style.left=(x/10)+'%';car.style.top=(y/8)+'%';
      car.style.setProperty('--heading',Math.atan2(-Math.cos(angle)*dy,Math.sin(angle)*dx)+'rad');
    }
    function select(id){
      selected=id;
      const route=pathTo(m,id),canPark=m.parkable.includes(id)&&route.length>0;
      const actual=m.goal===id,here=id===m.to;
      const place=root.TechOpsRideRoam.places[id];
      for(const pin of pins)pin.setAttribute('aria-pressed',String(pin.dataset.mapStop===id));
      const line=canPark?route.slice(1).map((next,i)=>street(route[i],next)).join(''):'';
      find('.ra-halo').setAttribute('d',line);find('.ra-line').setAttribute('d',line);
      const info=!canPark?(route.length?'Parking unavailable here.':'No route available.'):
        here?(actual?'Parking on arrival.':'Choose a district to preview its route.'):
        route.length===2?'Direct from '+m.names[m.to]+'.':'Via '+route.slice(1,-1).map(k=>m.names[k]).join(' and ')+'.';
      status.innerHTML='<small>'+(actual?'Current GPS':m.goal?'New destination':'Destination')+'</small>'+
        '<h3>'+esc(m.names[id])+'</h3>'+
        '<div class="ra-address">'+esc(place.street)+'<em>·</em>'+esc(place.area)+'</div>'+
        '<p>'+esc(info)+'</p>'+
        (canPark?itinerary(m,route):'')+
        (canPark?'<div class="ra-hint">Select a stop to preview the route. The Charger parks on arrival.</div>':'');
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
  root.TechOpsRideMap=Object.freeze({show,icon,streets});
})(globalThis);
