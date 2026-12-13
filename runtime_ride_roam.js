/* The road network is a compact fictional map, not real navigation.
 * Travel stays inside the existing drive. Only parking loads a street.
 * Everything in drive.roam is bounded plain data for a standalone checkpoint. */
(function(root){
  'use strict';
  // A north-up, compressed city. The atlas, compass, roadside signs and
  // street arrivals share one destination record. Home and Waldo's pins
  // represent fictional stops rather than real residential addresses.
  const places={
    downtown:['Downtown','DOWNTOWN','Chapel St','The Green','#67c1ff'],
    home:['Home Street','HOME ST','Home Street','West Side','#92e88e'],
    suburbs:['Suburbs','SUBURBS','Whitney Ave','North Side','#ffcc63'],
    waldo:['Waldo’s Place','WALDO','Grand Ave','Fair Haven','#efb4ff'],
    wooster:['Wooster Square','WOOSTER SQ','Wooster St','Wooster Square','#ffa7cf'],
    industrial:['Industrial District','INDUSTRIAL','River St','Fair Haven','#ffb354'],
    longwharf:['Long Wharf','LONG WHARF','Long Wharf Dr','Harborfront','#5ef4dc'],
    airport:['Airport Road','AIRPORT RD','Burr St','East Shore','#c4ef7e']
  };
  for(const [key,[district,short,street,area,accent]] of Object.entries(places))
    places[key]=Object.freeze({district,short,street,area,accent});
  Object.freeze(places);
  const points={downtown:[30,39],home:[13,19],suburbs:[43,10],waldo:[69,24],
    wooster:[49,43],industrial:[72,51],longwharf:[34,68],airport:[83,85]};
  // The first number is the playable length in metres. Retain the original
  // travel times and checkpoint boundaries as the map is redrawn.
  const roads={
    'downtown-home':[210,[239,342],[184,237]],
    'downtown-suburbs':[240,[271,251],[350,213],[405,151]],
    'downtown-wooster':[210,[376,276],[404,326],[441,312],[460,354]],
    'downtown-longwharf':[250,[336,383],[317,397],[360,473]],
    'home-suburbs':[230,[208,111],[247,93],[295,92],[370,123]],
    'home-longwharf':[330,[103,277],[156,382],[197,467],[263,577]],
    'suburbs-waldo':[230,[485,135],[537,137],[568,186],[633,187]],
    'waldo-wooster':[220,[656,238],[580,238],[511,269],[472,291]],
    'waldo-industrial':[260,[699,288],[737,323],[738,379]],
    'wooster-industrial':[230,[525,386],[579,375],[636,390],[686,390]],
    'wooster-longwharf':[260,[482,390],[446,439],[393,491]],
    'longwharf-industrial':[310,[406,509],[455,458],[506,426],[553,414],[597,417],[681,415]],
    'longwharf-airport':[260,[391,530],[464,473],[525,464],[565,470],[757,465],[809,472],[866,486],[857,558],[839,610]],
    'industrial-airport':[230,[733,421],[754,478],[792,505],[788,560],[803,633]]
  };
  const graph={
    downtown:['home','suburbs','wooster','longwharf'],
    home:['suburbs','downtown','longwharf'],
    suburbs:['waldo','downtown','home'],
    waldo:['suburbs','industrial','wooster'],
    wooster:['waldo','industrial','longwharf','downtown'],
    industrial:['waldo','airport','longwharf','wooster'],
    longwharf:['downtown','wooster','industrial','airport','home'],
    airport:['longwharf','industrial']
  };
  for(const list of [points,graph]){Object.values(list).forEach(Object.freeze);Object.freeze(list);}
  const known=id=>typeof id==='string'&&Object.hasOwn(graph,id);
  const adjacent=(from,to)=>known(from)&&graph[from].includes(to);
  const parkable=(n,id)=>known(id)&&(id==='home'||!(id==='waldo'?n.done?.waldoSocial:n.done?.[id]));
  // The path is a string for SVG. A short arc-length table sampled from the
  // very same quadratics avoids querying the DOM from the driving renderer.
  // Water crossings are attached to the road, never to a destination.
  // The Q carries I-95 between Long Wharf and the East Shore. The two
  // approaches to River Street use the smaller Mill River crossings.
  const crossings={
    'longwharf-airport':['q',.454],
    'industrial-airport':['ferry',.10],
    'longwharf-industrial':['mill',.630],
    'wooster-industrial':['mill',.367],
    'waldo-wooster':['mill',.551],
    'suburbs-waldo':['mill',.376]
  };
  const lines=new Map(),pin=id=>[points[id][0]*10,points[id][1]*8];
  const lerp=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
  function survey(a,b,meters,via,road){
    const coords=[pin(a),...via,pin(b)],samples=[coords[0]],lengths=[0];
    let svg='M'+coords[0],total=0;
    function append(p){
      const prev=samples.at(-1);
      total+=Math.hypot(p[0]-prev[0],p[1]-prev[1]);
      samples.push(p);lengths.push(total);
    }
    for(let i=1;i<coords.length-1;i++){
      const p=coords[i],inlet=lerp(p,coords[i-1],.25),outlet=lerp(p,coords[i+1],.25);
      svg+='L'+inlet+'Q'+p+' '+outlet;
      append(inlet);
      for(let k=1;k<=10;k++){
        const t=k/10;
        append(lerp(lerp(inlet,p,t),lerp(p,outlet,t),t));
      }
    }
    const last=coords.at(-1);
    append(last);svg+='L'+last;
    function locate(t){
      const x=total*Math.min(1,Math.max(0,t));
      let lo=0,hi=lengths.length-1;
      while(hi-lo>1){const mid=(hi+lo)>>1;if(lengths[mid]<x)lo=mid;else hi=mid;}
      return lerp(samples[lo],samples[hi],(x-lengths[lo])/(lengths[hi]-lengths[lo]));
    }
    lines.set(a+'-'+b,{svg,meters,road,locate});
  }
  for(const [id,[length,...via]] of Object.entries(roads)){
    const [a,b]=id.split('-');
    survey(a,b,length,via,id);survey(b,a,length,via.reverse(),id);
  }
  const track=(a,b)=>lines.get(a+'-'+b)?.svg||'';
  const distance=(a,b)=>lines.get(a+'-'+b)?.meters??0;
  const azimuth=(a,b)=>Math.atan2(b[0]-a[0],a[1]-b[1]);
  const deflection=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const bearings=['N','NE','E','SE','S','SW','W','NW'];
  function course(a,b,t){
    const route=lines.get(a+'-'+b);
    if(!route)return null;
    const {locate,road}=route,[x,y]=locate(t);
    const bearing=azimuth(locate(t-.065),locate(t+.065));
    // Look ahead so the bend reaches the horizon before the car enters it.
    const ahead=azimuth(locate(t+.04),locate(Math.min(1,t+.2)));
    const curve=t>=.95?0:Math.max(-1,Math.min(1,deflection(bearing,ahead)*.68));
    const heading=(bearing*180/Math.PI+360)%360;
    const crossing=crossings[road];
    const span=crossing?(road===a+'-'+b?crossing[1]:1-crossing[1]):null;
    return {x,y,curve,heading,compass:bearings[Math.round(heading/45)%8],road,
      crossing:crossing?.[0]||null,span,offset:span===null?null:span-t};
  }
  // A fixed trip can skip intermediate stops. Interpret its existing
  // progress along the same roads, without altering its duration or save.
  function direct(from,to,t){
    const route=path(from,to);
    if(route.length<2)return null;
    const lengths=route.slice(1).map((b,i)=>distance(route[i],b));
    const total=lengths.reduce((a,b)=>a+b,0);
    let left=t*total;
    for(let i=0;i<lengths.length;i++){
      if(left<=lengths[i]||i===lengths.length-1){
        const frame=course(route[i],route[i+1],left/lengths[i]);
        if(frame.crossing)frame.offset*=lengths[i]/total;
        return frame;
      }
      left-=lengths[i];
    }
    return null;
  }
  function path(from,to){
    if(!known(from)||!known(to))return [];
    const queue=[[from]],seen=new Set([from]);
    for(const route of queue){
      const tail=route.at(-1);
      if(tail===to)return route;
      for(const stop of graph[tail])if(!seen.has(stop)){
        seen.add(stop);queue.push([...route,stop]);
      }
    }
    return [];
  }
  // A clockwise order lets a driver cycle every exit including a legal return.
  function next(from,to){
    const ring=graph[to],i=ring.indexOf(from);
    return ring[(i+Math.max(1,Math.floor(ring.length/2)))%ring.length];
  }
  function turn(from,to,exit){
    if(from===exit)return 2;
    const arrival=lines.get(from+'-'+to),departure=lines.get(to+'-'+exit);
    if(!arrival||!departure)return 0;
    const angle=deflection(azimuth(arrival.locate(.93),pin(to)),azimuth(pin(to),departure.locate(.07)));
    return Math.abs(angle)<.57?0:Math.sign(angle);
  }
  const count=(x,max)=>Number.isSafeInteger(x)&&x>=0&&x<=max;
  function valid(d){
    const m=d?.roam;
    if(!m||m.version!==1||!adjacent(m.from,d.to)||!adjacent(d.to,m.next)||
      ![0,1,-1,2].includes(m.entryTurn)||typeof m.park!=='boolean'||!count(m.legs,1e6)||
      !count(m.meters,m.legs*600)||!count(m.passes,8*m.legs)||
      !Number.isFinite(m.seconds)||m.seconds<0||m.seconds>86400*m.legs||
      !Array.isArray(m.visited)||m.visited.length>8||m.visited.length>m.legs+1||
      !m.visited.includes(m.from)||!m.visited.every(known)||new Set(m.visited).size!==m.visited.length||
      !Number.isFinite(d.ride?.meters)||d.ride.meters<0||d.ride.meters>distance(m.from,d.to))return false;
    if(d.t===d.dur&&(!m.park||d.ride.meters!==distance(m.from,d.to)))return false;
    if(m.goal===null)return !m.park;
    if(!known(m.goal))return false;
    return m.park?m.goal===d.to:path(d.to,m.goal)[1]===m.next;
  }
  function begin(n){
    const d=n.drive,from=n.district;
    if(!d?.ride||d.roam||!adjacent(from,d.to)||n._v736||n._nightwalker||n._sector04||from==='waldo')return false;
    d.roam={version:1,from,next:next(from,d.to),park:false,goal:null,legs:0,entryTurn:0,
      meters:0,seconds:0,passes:0,visited:[from]};
    return true;
  }
  function navigate(n,id){
    const d=n.drive,m=d?.roam;
    if(!m||d.t>=d.dur||id!==null&&!parkable(n,id))return false;
    m.goal=id;
    m.park=id===d.to;
    if(id!==null&&!m.park)m.next=path(d.to,id)[1];
    return true;
  }
  function cycle(n,step=1){
    const d=n.drive,m=d?.roam;
    if(!m||d.t>=d.dur)return;
    const exits=graph[d.to];
    if(!m.park)m.next=exits[(exits.indexOf(m.next)+exits.length+(step<0?-1:1))%exits.length];
    navigate(n,null);
  }
  // One junction per leg, independent of the number of rendered frames.
  function arrive(n){
    const d=n.drive,m=d.roam,r=d.ride,at=d.to;
    if(r.meters<distance(m.from,at))return;
    const meters=m.meters+r.meters,seconds=m.seconds+r.time,passes=m.passes+r.passes;
    const visited=m.visited.includes(at)?m.visited:m.visited.concat(at);
    if(m.park&&parkable(n,at)){
      n.lastRide={to:at,seconds:Math.round(seconds),passes,meters,legs:m.legs+1,visited:visited.slice()};
      d.t=d.dur;
      return;
    }
    const exit=m.next;
    if(m.goal!==null&&!parkable(n,m.goal)){m.park=false;m.goal=null;}
    Object.assign(m,{visited,entryTurn:turn(m.from,at,exit),from:at,next:next(at,exit),legs:m.legs+1,meters,seconds,passes});
    d.to=exit;d.t=0;
    // Keep steering and momentum across a junction. Each road has a fresh
    // independent traffic timeline and overtakes can only be counted once.
    d.ride={...r,passes:0,seen:0,meters:0,time:0,slow:false};
    if(m.goal!==null)navigate(n,m.goal);
  }
  function scene(d){
    const m=d.roam,r=d.ride,len=distance(m.from,d.to);
    return {course:course(m.from,d.to,r.meters/len),from:m.from,to:d.to,next:m.next,turn:turn(m.from,d.to,m.next),park:m.park,
      entryTurn:m.entryTurn,odometer:m.meters+r.meters,remaining:len-r.meters,legLength:len,
      transition:m.legs?Math.min(1,r.meters/48):1};
  }
  function map(n,names){
    const d=n.drive,m=d.roam;
    return {...scene(d),graph,points,names,goal:m.goal,legs:m.legs,visited:m.visited.slice(),
      parkable:Object.keys(graph).filter(id=>parkable(n,id)),route:m.goal?path(d.to,m.goal):[d.to,m.next]};
  }
  const api=Object.freeze({places,course,direct,track,graph,points,adjacent,parkable,distance,path,turn,valid,begin,navigate,cycle,arrive,scene,map});
  root.TechOpsRideRoam=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
