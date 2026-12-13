/* The road network is a compact fictional map, not real navigation.
 * Travel stays inside the existing drive. Only parking loads a street.
 * Everything in drive.roam is bounded plain data for a standalone checkpoint. */
(function(root){
  'use strict';
  const points={downtown:[33,42],home:[14,24],suburbs:[42,10],waldo:[70,19],
    wooster:[57,43],industrial:[84,55],longwharf:[37,77],airport:[74,85]};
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
  function distance(a,b){
    const p=points[a],q=points[b];
    return 10*Math.round(12+Math.hypot(p[0]-q[0],p[1]-q[1])*.36);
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
    const a=points[from],b=points[to],c=points[exit];
    const dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-b[0],ey=c[1]-b[1];
    const angle=Math.atan2(dx*ey-dy*ex,dx*ex+dy*ey);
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
    return {from:m.from,to:d.to,next:m.next,turn:turn(m.from,d.to,m.next),park:m.park,
      entryTurn:m.entryTurn,odometer:m.meters+r.meters,remaining:len-r.meters,legLength:len,
      transition:m.legs?Math.min(1,r.meters/48):1};
  }
  function map(n,names){
    const d=n.drive,m=d.roam;
    return {...scene(d),graph,points,names,goal:m.goal,legs:m.legs,visited:m.visited.slice(),
      parkable:Object.keys(graph).filter(id=>parkable(n,id)),route:m.goal?path(d.to,m.goal):[d.to,m.next]};
  }
  const api=Object.freeze({graph,points,adjacent,parkable,distance,path,turn,valid,begin,navigate,cycle,arrive,scene,map});
  root.TechOpsRideRoam=api;
  if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
