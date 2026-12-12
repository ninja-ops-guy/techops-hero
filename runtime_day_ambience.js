/* Building 7. A single room tone follows the listener through every doorway.
   The Day audio owner supplies the context and controls the downstream gain. */
(function (root) {
  'use strict';
  const rate=16000, turn=2*Math.PI;
  const buffers=new WeakMap();

  function dice(seed) {
    return () => {
      seed^=seed<<13; seed^=seed>>>17; seed^=seed<<5;
      return (seed>>>0)/4294967296;
    };
  }
  // Noise excites a pair of damped poles. Every rotor has a finite bandwidth,
  // with no repeating oscillator note sitting under the dialogue.
  function band(hz,width) {
    const r=Math.exp(-Math.PI*width/rate);
    const a=r*Math.cos(turn*hz/rate),b=r*Math.sin(turn*hz/rate);
    const scale=Math.sqrt(6*(1-r*r));
    let x=0,y=0;
    return noise=>{
      const next=a*x-b*y+noise;
      y=b*x+a*y; x=next;
      return y*scale;
    };
  }
  function air(left,right,random,server) {
    const bass=band(server?177:87,server?73:85);
    const mids=band(server?386:201,server?140:179);
    const grille=band(server?1110:590,server?510:480);
    const vanes=band(server?2010:1280,server?930:1000);
    const farGrille=band(server?1245:655,server?610:430);
    // Render some extra air, then fold it over the beginning. Playback crosses
    // the seam at full volume, without a dip to silence or a hard sample cut.
    const n=left.length,lap=1120;
    let turbulence=0,load=0;
    for(let i=0;i<n+lap;i++) {
      const u=random()*2-1,v=random()*2-1;
      turbulence+=.004*(u-turbulence);load+=.00021*(v-load);
      const low=bass(u)*.68,mid=mids(v)*.53;
      const current=grille(u)*(server ? .50:.21)*(1+1.35*turbulence);
      const edge=vanes(v)*(server ? .22:.065)*(1+2*turbulence);
      const l=(low+mid+current+edge)*(1+4*load);
      const r=(low*.82+mid*1.24+farGrille(v)*(server ? .51:.22)+edge*.64)*(1-4*load);
      if(i<n) {left[i]=l;right[i]=r;}
      else {
        const j=i-n,t=.5-.5*Math.cos(Math.PI*j/lap);
        left[j]=Math.sqrt(t)*left[j]+Math.sqrt(1-t)*l;
        right[j]=Math.sqrt(t)*right[j]+Math.sqrt(1-t)*r;
      }
    }
    // Match the sub-sample endpoints as well as the average energy.
    for (const ch of [left,right]) {
      const middle=(ch[0]+ch[n-1])*.5;
      ch[0]=ch[n-1]=middle;
    }
  }

  // A short noise burst resonating in a key cap, a sole, a panel or a tray.
  // Propagation delay and a pair of quiet wall returns locate each seat.
  function events(left,right,random) {
    const n=left.length;
    return (at,pan,level,hz,width,duration,soft=false)=>{
      const tone=band(hz,width),m=Math.round(duration*rate),p=Math.round(at*rate);
      const a=Math.sqrt(1-pan),b=Math.sqrt(1+pan);
      const l=p+Math.max(0,Math.round(9*pan)),r=p+Math.max(0,Math.round(-9*pan));
      const attack=soft ? .34:Math.min(.12,36/m);
      for(let j=0;j<m;j++) {
        const t=j/m;
        const envelope=t<attack?t/attack:(1-t)/(1-attack);
        const sample=tone(random()*2-1)*level*envelope*envelope;
        left[(l+j)%n]+=sample*a;
        right[(r+j)%n]+=sample*b;
        left[(r+j+281)%n]+=sample*b*.17;
        right[(l+j+423)%n]+=sample*a*.13;
      }
    };
  }
  function keyboard(hit,rand) {
    // Two typists with uneven runs, pauses, space bars and softer key returns.
    for(const side of [-.52,.62]) {
      let at=side<0?.28:1.08;
      while(at<10.5) {
        const keys=4+Math.floor(rand()*9);
        for(let i=0;i<keys;i++) {
          const space=i===keys-1,loud=(.65+rand()*.48)*(side>0 ? .69:1);
          hit(at,side,loud,space?335:540+rand()*260,340,space ? .072:.053);
          hit(at+.002,side,loud*.62,1650+rand()*690,980,.021);
          hit(at+.048+rand()*.019,side,loud*.33,1040,720,.034);
          at+=.074+rand()*.091;
        }
        at+=.67+rand()*2.3;
      }
    }
  }
  function footsteps(hit,rand) {
    for(const [start,dir] of [[.21,-1],[4.87,1]]) {
      let at=start;
      for(let i=0;i<6;i++) {
        const x=(i-2.5)*.26,pan=dir*x;
        const level=(1-Math.abs(x))*(i%2 ? .76:1);
        hit(at,pan,level,118+rand()*19,103,.139);
        hit(at+.053,pan,level*.36,241,150,.136,true);
        hit(at+.136,pan,level*.135,1210,840,.157,true);
        at+=.403+.062*rand();
      }
    }
    // A distant pneumatic door closing.
    hit(3.52,-.61,.17,716,640,.61,true);
    hit(4.03,-.61,.41,213,143,.17);
    hit(4.08,-.61,.17,927,811,.08);
  }
  function conveyor(hit,rand) {
    for(let i=0;i<3;i++) {
      const at=i*2.18+.04, pan=rand()*.42-.21;
      hit(at,pan,1,103,55,1.85,true); // drive engages
      hit(at+.13,pan,.48,225,156,1.36,true);
      for(let k=0;k<5;k++) {
        hit(at+.27+k*.236,pan,.37+rand()*.22,189+rand()*31,148,.14);
        hit(at+.31+k*.236,pan,.15,671,491,.09);
      }
      hit(at+1.34,pan,.34,1300,1160,.56,true); // air valve
      hit(at+1.78,pan,.84,163,92,.29);
      hit(at+1.79,pan,.29,773,335,.10);
      hit(at+1.91,pan,.27,291,230,.17);
    }
  }
  function breakroom(hit,rand) {
    for(const [at,pan] of [[.55,.45],[3.19,-.53],[6.21,.18]]) {
      hit(at,pan,.41,335,230,.67,true); // chair glide
      hit(at+.23,pan,.17,917,588,.28,true);
      hit(at+.98,pan,.77,268,181,.17); // mug on a tray
      hit(at+1,pan,.28,1530+rand()*290,148,.118);
      hit(at+1.075,pan,.14,1880,216,.09);
      hit(at+1.49,-pan,.22,1230,1070,.51,true);
    }
  }

  // Independent loop lengths keep details from retriggering as a single beat.
  // Precompute once per shared context, including on repeated mute/unmute.
  const layers=[
    [4.19,null],[8.53,footsteps],[11.93,keyboard],[4.79,null],[6.54,conveyor],[8.71,breakroom]
  ];
  // Sparse events need extra headroom inside the source channels.
  const sourceRms=[.1,.05,.045,.1,.1,.05];
  function build(ac,i) {
    if(!buffers.has(ac)) buffers.set(ac,[]);
    const bank=buffers.get(ac);
    if(bank[i]) return bank[i];
    const [seconds,paint]=layers[i];
    const n=Math.round(rate*seconds),buf=ac.createBuffer(2,n,rate);
    const l=buf.getChannelData(0),r=buf.getChannelData(1),rand=dice(0xb761acd^(i*11897));
    if(paint) paint(events(l,r,rand),rand);
    else air(l,r,rand,i===3);
    let power=0;
    for(let j=0;j<n;j++) power+=l[j]*l[j]+r[j]*r[j];
    const gain=sourceRms[i]*Math.sqrt(2*n/power);
    for(let j=0;j<n;j++) {l[j]*=gain;r[j]*=gain;}
    bank[i]=buf;
    return buf;
  }
  //                 Air   Steps  Keys  Fans  Line  Cups
  const roomMix={
    lobby:         [.61, .225, .075, .04, .15, .085],
    office:        [.59, .105, .235, .12, .07, .075],
    room:          [.59, .045, .130, .07, .025,.155],
    server:        [.37, .025, .015, .548, .035,.015],
    factory:       [.35, .060, .035, .12, .55,.025]
  };
  const workMix={
    opening:       [1.02,1.17,.70,1,.92,.96],
    work:          [1,1,1,1,1,1],
    lunch:         [1.06,1.09,.36,1,.90,1.62],
    late:          [1.03,.59,.56,.98,.94,.69]
  };
  // Keep our own ramp endpoints for engines without cancelAndHoldAtTime.
  // Reversing direction in a doorway continues from the interpolated level.
  function fader(param) {
    let start=0,end=0,from=0,to=0;
    param.value=0;
    return (next,t,duration)=>{
      if(next===to) return;
      from=t>=end ? to : from+(to-from)*Math.max(0,(t-start)/(end-start));
      param.cancelScheduledValues(t);
      param.setValueAtTime(from,t);
      param.linearRampToValueAtTime(next,t+duration);
      start=t; end=t+duration; to=next;
    };
  }
  function create(ac,output) {
    if(!output || !ac || ac.state==='closed' || !ac.createBufferSource || !ac.createBuffer || !ac.createGain) return null;
    const nodes=[],sources=[],gains=[];
    let panControl=null,disposed=false,cancelPending=null;
    let machineOutput=output,room=null,shift=null;
    function own(node){ nodes.push(node);return node; }
    function dispose() {
      if(disposed) return;
      disposed=true;
      if(cancelPending) {cancelPending();cancelPending=null;}
      for(const src of sources) {try{src.stop();}catch(_){}}
      for(const node of nodes) {try{node.disconnect();}catch(_){}}
      sources.length=nodes.length=gains.length=0;panControl=null;
    }
    function mix(i,now) {
      if(room) gains[i](room[i]*shift[i]*.1/sourceRms[i],now,.82);
    }
    function update({zone,activity,pan}={}) {
      if(disposed) return;
      room=Object.hasOwn(roomMix,zone)?roomMix[zone]:roomMix.lobby;
      shift=Object.hasOwn(workMix,activity)?workMix[activity]:workMix.work;
      const now=ac.currentTime;
      for(let i=0;i<gains.length;i++) mix(i,now);
      if(panControl) panControl(Number.isFinite(pan)?Math.min(1,Math.max(-1,pan))*.54:0,now,.27);
    }
    function addLayer(i) {
      const buffer=build(ac,i);
      const src=own(ac.createBufferSource()),gain=own(ac.createGain());
      sources.push(src);gains.push(fader(gain.gain));
      src.buffer=buffer;src.loop=true;src.connect(gain);
      gain.connect(i===3||i===4?machineOutput:output);
      mix(i,ac.currentTime);
      src.start(ac.currentTime);
    }
    // Real-time startup plays airflow first. Generate just one additional
    // layer per idle turn. No timer or callback remains once the bank is full.
    // Offline rendering needs all sources queued before rendering begins.
    const idle=root.requestIdleCallback && root.cancelIdleCallback;
    const defer=typeof ac.startRendering!=='function' && root.document &&
      (idle || (root.setTimeout && root.clearTimeout));
    function queueLayer(i) {
      function ready() {
        cancelPending=null;
        if(disposed) return;
        if(ac.state==='closed') { dispose();return; }
        try {
          addLayer(i);
          if(i+1<layers.length) queueLayer(i+1);
        } catch (_) {dispose();}
      }
      if(idle) {
        const id=root.requestIdleCallback(ready,{timeout:120});
        cancelPending=()=>root.cancelIdleCallback(id);
      } else {
        const id=root.setTimeout(ready,20);
        cancelPending=()=>root.clearTimeout(id);
      }
    }
    try {
      if(ac.createStereoPanner) {
        machineOutput=own(ac.createStereoPanner());
        panControl=fader(machineOutput.pan);
        machineOutput.connect(output);
      }
      addLayer(0);
      if(defer && !buffers.get(ac)[layers.length-1]) queueLayer(1);
      else for(let i=1;i<layers.length;i++) addLayer(i);
    } catch (_) { dispose();return null; }
    return {update,dispose};
  }
  const api=Object.freeze({create});
  root.TechOpsDayAmbience=api;
  if(typeof module==='object'&&module.exports) module.exports=api;
})(globalThis);
