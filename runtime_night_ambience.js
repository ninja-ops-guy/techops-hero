/* New Haven after dark. The existing Night frame and gesture-unlocked effects
   context own playback. No simulation clock, game-state writes or media fetches. */
(function(root) {
  'use strict';
  if(root.TechOpsNightAmbience)return;
  const rate=16000, tau=2*Math.PI;
  const lengths={air:5.27,traffic:8.46,wharf:6.17,works:3.35,trees:7.11,charger:2.4};
  //                  air    tires    wharf   works   trees
  const district={
    downtown:       [.084,  .103,    0,      .019,   0],
    longwharf:      [.094,  .022,    .120,   .013,   0],
    industrial:     [.072,  .045,    .014,   .098,   0],
    wooster:        [.077,  .056,    0,      0,      .049],
    airport:        [.116,  .075,    0,      .075,   0],
    suburbs:        [.069,  .021,    0,      0,      .065],
    home:           [.056,  .009,    0,      0,      .052]
  };
  const banks=new WeakMap(), names=Object.keys(lengths);
  const stats={steps:0,passes:0,failures:0};
  const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));
  function noise(seed) {
    return ()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed/2147483648;};
  }
  // Narrow bands of turbulent air. The recurrence leaves room for transient
  // sounds without making the city feel like a sustained musical chord.
  function band(hz,width) {
    const r=Math.exp(-Math.PI*width/rate),k=hz*tau/rate;
    const a=r*Math.cos(k),b=r*Math.sin(k),scale=Math.sqrt(6*(1-r*r));
    let x=0,y=0;
    return input=>{
      const next=x*a-y*b+input;
      y=y*a+x*b;x=next;
      return scale*y;
    };
  }
  // L/R share the pressure wave and decorrelate at higher frequencies.
  function generator(name) {
    const seed=0x751306+names.indexOf(name)*89293,roll=noise(seed);
    const wind=band(119,85),rush=band(432,280),left=band(982,493),right=band(1048,581);
    const metal=band(172,24),rotor=band(86,13);
    let phase=0;
    return (t,out)=>{
      const a=roll(),b=roll(),c=roll(),lo=wind(a),mid=rush(b),l=left(a),r=right(c);
      let body=0,sideL=0,sideR=0;
      switch(name){
        case 'air': {
          const breeze=.87+.1*Math.sin(1.2*t)+.06*Math.sin(3.8*t+.7);
          body=(.65*lo+.38*mid)*breeze;
          sideL=.20*l+.05*b;sideR=.18*r+.05*c;
          break;
        }
        case 'traffic': {
          // Two cars gliding past a wet curb, at different speeds and distances.
          const near=t<4.16,d=(t-(near?2.26:6.15))*(near?2.3:1.57);
          const front=d/Math.sqrt(1+d*d),weight=(near?1:.64)/(1+.49*d*d);
          const pan=(near?1:-1)*.69*front;
          phase+=tau*(near?117:78)*(1-.082*front)/rate;
          const wash=(.49*lo+.68*mid+.18*Math.sin(phase)+.09*Math.sin(2*phase))*weight;
          sideL=(wash+weight*(.31*l+.19*b))*Math.sqrt(1-pan);
          sideR=(wash+weight*(.31*r+.19*a))*Math.sqrt(1+pan);
          break;
        }
        case 'wharf': {
          const swell=.68+.3*Math.sin(3.14*t+.6*Math.sin(5.91*t));
          body=(.37*mid+.71*lo)*swell;
          sideL=(.29*l+.08*b)*(.63+.37*Math.sin(4.81*t));
          sideR=(.29*r+.08*c)*(.63+.37*Math.sin(3.47*t+1.2));
          // Water slaps the pilings. The second splash has a small ringing tail.
          const d=t<2.4?t-1.38:t<4.33?t-3.5:t-5.07;
          if(d>0&&d<.7){
            const tail=Math.min(1,d*240)*Math.exp(-d*9);
            sideL+=tail*(.51*l+.1*a);
            sideR+=tail*(.78*r+.19*c+.15*Math.sin(tau*776*d));
          }
          break;
        }
        case 'works': {
          const beat=t%.835;
          const rail=beat<.29?beat:beat-.29;
          const metalHit=Math.min(1,rail*300)*Math.exp(-rail*19)*(beat<.29?1:.65);
          body=.67*rotor(a)+.30*metal(b)+.19*lo;
          sideL=.14*l+metalHit*(.36*mid+.29*Math.sin(tau*630*rail));
          sideR=.16*r+metalHit*.31*mid;
          break;
        }
        case 'trees': {
          // Wind through leaves and a pair of distant, staggered insects.
          const brush=.53+.3*Math.sin(1.94*t)+.12*Math.sin(6.8*t);
          body=.31*lo+.22*mid;
          sideL=.32*l*brush+.04*b;
          sideR=.32*r*brush+.04*c;
          const first=t<3.74,d=first?t-1.51:t-5.21;
          if(d>0&&d<.74){
            const chirp=Math.sin(tau*(first?3190:3460)*d+.47*Math.sin(27*d))*
              Math.pow(Math.sin(16*Math.PI*d),6)*Math.sin(Math.PI*d/.74)*.18;
            if(first)sideR+=chirp;else sideL+=chirp;
          }
          break;
        }
        case 'charger': {
          // At unity speed the eight-cylinder engine turns at 1,800 rpm.
          // The cylinder bank imbalance adds a low, slightly uneven exhaust note.
          const shaft=tau*30*t,combustion=4*shaft+.07*Math.sin(.5*shaft);
          body=.45*lo+.21*mid+.30*Math.sin(2*shaft)+
            (.49+.08*Math.sin(shaft))*Math.sin(combustion)+.15*Math.sin(2*combustion);
          sideL=.11*l;sideR=.11*r;
          break;
        }
      }
      out[0]=body+sideL;out[1]=body+sideR;
    };
  }
  function* renderLoop(ac,name) {
    const n=Math.round(lengths[name]*rate),buf=ac.createBuffer(2,n,rate);
    const left=buf.getChannelData(0),right=buf.getChannelData(1);
    const fill=generator(name),pair=[0,0],overlap=1600;
    // Fold the tail over the lead-in. Consecutive samples straddle the seam.
    for(let i=0;i<n+overlap;i++){
      if(i&&(i&4095)===0)yield;
      fill(i/rate,pair);
      if(i<n){left[i]=pair[0];right[i]=pair[1];}
      else{
        const j=i-n,w=j/overlap;
        left[j]=w*left[j]+(1-w)*pair[0];right[j]=w*right[j]+(1-w)*pair[1];
      }
    }
    let energy=0;
    for(let i=0;i<n;i++)energy+=left[i]**2+right[i]**2;
    const scale=.068*Math.sqrt(2*n/energy);
    for(let i=0;i<n;i++){left[i]*=scale;right[i]*=scale;}
    return buf;
  }
  function renderPass(ac) {
    // Tire wash drops away just behind the listener as the car falls back.
    const buf=ac.createBuffer(1,rate*.55,rate),data=buf.getChannelData(0);
    const rng=noise(0x761fd4),tire=band(935,632),wheel=band(165,77);
    let peak=0,phase=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate,drop=1/(1+11*t),envelope=Math.min(1,t*32)*drop*Math.min(1,(.55-t)*5);
      phase+=tau*(116+48*drop)/rate;
      const sample=envelope*(.64*wheel(rng())+.44*tire(rng())+.23*Math.sin(phase)+.24*rng());
      peak=Math.max(peak,Math.abs(sample));data[i]=sample;
    }
    for(let i=0;i<data.length;i++)data[i]*=.50/peak;
    return buf;
  }
  function renderStep(ac,index) {
    const buf=ac.createBuffer(1,rate*.24,rate),data=buf.getChannelData(0);
    const rng=noise(0x3f92d+index*653),sole=band(157+index*12,107),scrape=band(1260,730);
    let peak=0;
    for(let i=0;i<data.length;i++){
      const t=i/rate,toe=Math.max(0,t-.056-.004*index),wet=toe*Math.exp(-58*toe);
      const a=rng(),low=sole(a),high=scrape(rng());
      const heel=Math.min(1,i/40)*Math.exp(-t*38);
      const value=heel*(.55*low+.27*Math.sin(tau*(134-218*t)*t)+.10*high)+
        wet*(22*low+14*high+7*a);
      data[i]=value*Math.min(1,(data.length-i-1)/120);
      peak=Math.max(peak,Math.abs(value));
    }
    for(let i=0;i<data.length;i++)data[i]*=.48/peak;
    return buf;
  }
  function bankFor(ac){
    let bank=banks.get(ac);
    if(!bank){bank=new Map();banks.set(ac,bank);}
    return bank;
  }

  let scene=null;
  function stop(voice) {
    if(voice.src){
      voice.src.onended=null;
      try{voice.src.stop();}catch(_){}
    }
    for(const node of [voice.src,voice.gain,voice.pan])try{node?.disconnect();}catch(_){}
  }
  function reset(){
    if(!scene)return;
    const prev=scene;scene=null;
    for(const voice of prev.loops.values())stop(voice);
    for(const voice of prev.shots)stop(voice);
    prev.master.disconnect();
  }
  function voice(scene,pcm,loop,pan) {
    const {ac}=scene,v={};
    try{
      v.src=ac.createBufferSource();v.src.buffer=pcm;v.src.loop=loop;
      v.gain=ac.createGain();v.gain.gain.value=0;
      v.src.connect(v.gain);
      if(pan&&ac.createStereoPanner){
        v.pan=ac.createStereoPanner();v.gain.connect(v.pan);v.pan.connect(scene.master);
      }else v.gain.connect(scene.master);
      return v;
    }catch(e){stop(v);throw e;}
  }
  function target(param,value,t,duration){
    if(param._nightTarget===value)return;
    param.setTargetAtTime(value,t,duration);param._nightTarget=value;
  }
  function roadMix(current,s,n) {
    const t=current.ac.currentTime,level=root.V67SET?.volSfx;
    target(current.master.gain,Number.isFinite(level)?clamp(level):1,t,.06);
    const drive=n.drive;
    let speed=0;
    if(drive){
      const progress=clamp((drive.t||0)/(drive.dur||1500));
      speed=Number.isFinite(drive.ride?.speed)?clamp(drive.ride.speed/100):.88*Math.sin(Math.PI*progress);
    }
    const distance=clamp((n.x-85)/280);
    const fight=n._nightCombat;
    const active=n.hitStop>0||n.jabAnim>0||fight?.attack||fight?.grab||fight?.stunUntil>fight?.time;
    const quiet=(s.clock%1440<300||s.clock%1440>=1380) ? .71 : 1;
    current.zone=drive?'travel':n.district;
    const row=district[n.district];
    for(const [key,v] of current.loops){
      if(key==='charger'){
        // Quantize tiny changes to avoid flooding the Web Audio timeline.
        target(v.src.playbackRate,Math.round((.43+speed*1.32)*100)/100,t,.11);
        target(v.gain.gain,drive ? .134+.131*speed : .049*(1-distance),t,.09);
        if(v.pan)target(v.pan.pan,drive?0:clamp((87-n.x)/193,-.7,.7),t,.11);
      }else {
        const volume=drive?(key==='air' ? .044+.10*speed : 0):
          row[names.indexOf(key)]*(key==='traffic'?quiet:1)*(active ? .52 : 1);
        target(v.gain.gain,volume,t,.21);
      }
    }
    return !!active;
  }
  function prepare(current,n){
    if(current.loops.size===names.length)return;
    const {ac,loops}=current,bank=bankFor(ac);
    // One bounded chunk per game frame. A rapid switch to travel or the
    // waterfront takes priority; paused frames and hidden tabs do no work.
    const key=n.drive&&!loops.has('charger')?'charger':
      !loops.has('air')?'air':!loops.has('charger')?'charger':
      names.find((k,i)=>!loops.has(k)&&district[n.district][i])||names.find(k=>!loops.has(k));
    if(!bank.has(key))bank.set(key,renderLoop(ac,key));
    let pcm=bank.get(key);
    const cold=!!pcm.next;
    if(cold){
      const start=root.performance?.now?.();
      let result=pcm.next();
      // Two half chunks at most. Slow devices can finish on another frame.
      if(!result.done&&(start===undefined||root.performance.now()-start<.9))result=pcm.next();
      if(!result.done)return false;
      pcm=result.value;bank.set(key,pcm);
    }
    const v=voice(current,pcm,true,key==='charger');
    loops.set(key,v);
    const t=ac.currentTime;
    v.src.start(t,t%pcm.duration);
    return !cold;
  }
  function play(current,pcm,volume,pan,pitch=1) {
    if(current.shots.size>=3){
      const first=current.shots.values().next().value;current.shots.delete(first);stop(first);
    }
    const v=voice(current,pcm,false,true);
    current.shots.add(v);v.gain.gain.value=volume;v.src.playbackRate.value=pitch;
    if(v.pan)v.pan.pan.value=pan;
    v.src.onended=()=>{current.shots.delete(v);stop(v);};
    v.src.start(current.ac.currentTime);
  }
  function traffic(current,ride) {
    if(!ride){current.ride=null;return;}
    // The drive owns the count and the crossed-car bitset. Only a change
    // between consecutive live frames may sound, never a loaded checkpoint.
    const first=current.ride!==ride,previous=current.passCount;
    const changed=ride.seen&~current.seen,delta=ride.meters-current.meters;
    current.ride=ride;current.passCount=ride.passes;
    current.seen=ride.seen;current.meters=ride.meters;
    if(first||!changed||!(ride.passes>previous)||!(delta>0&&delta<=3)||!root.TechOpsRide?.cars)return;
    for(const car of root.TechOpsRide.cars(ride)){
      if(!(changed&(1<<car.i))||car.distance>=0||car.distance< -3)continue;
      const side=car.lane-ride.lane;
      if(Math.abs(side)<=.6)continue;
      const speed=clamp((ride.speed/3.6-car.v)/20),bank=bankFor(current.ac);
      if(!bank.has('pass'))bank.set('pass',renderPass(current.ac));
      play(current,bank.get('pass'),.054+.089*speed,clamp(side*.73,-.86,.86),.84+.34*speed);
      stats.passes++;
    }
  }
  function walk(current,n,combat) {
    const now=current.ac.currentTime;
    const moving=n.onGround&&!n.drive&&!n.block&&!combat&&!(n.dashT>0)&&Math.abs(n.vx)>.36&&Math.abs(n.vx)<=4.81;
    const dx=n.x-current.x;
    const continuous=moving&&current.street===n.street&&current.district===n.district&&
      Math.abs(dx)<=14.5&&dx*n.vx>0;
    current.x=moving?n.x:NaN;current.street=n.street;current.district=n.district;
    if(!continuous){current.distance=0;return;}
    current.distance+=Math.abs(dx);
    if(current.distance<64||now-current.lastStep<.16)return;
    current.distance%=64;current.lastStep=now;
    const bank=bankFor(current.ac),index=stats.steps%3;
    if(!bank.has(index))bank.set(index,renderStep(current.ac,index));
    play(current,bank.get(index),.17,stats.steps%2 ? .20 : -.20);stats.steps++;
  }
  function frame(s,n,blocked) {
    try{
      if(blocked||!s||!n||s.nightMode!==n||s.inDialog||s.inBattle||s.paused||s.gameOver||
        root.document?.hidden||n._v736||n._sector04||n._nightwalker||!Number.isFinite(n.x)||
        !Object.hasOwn(district,n.district)||root.V67SET?.volSfx===0||root.TechOpsPresentationDirector?.isBlocking?.()){
        reset();return;
      }
      const ac=root.TechOpsCombatAudio?.engine?.();
      if(!ac||ac.state!=='running'){reset();return;}
      if(scene&&(scene.ac!==ac||scene.world!==n))reset();
      if(!scene) {
        const master=ac.createGain();
        scene={ac,world:n,master,loops:new Map(),shots:new Set(),distance:0,lastStep:-1};
        master.gain.value=0;master.connect(ac.destination);
      }
      // On resume, reconnect the cached layers together.
      while(scene.loops.size<names.length&&prepare(scene,n)){}
      walk(scene,n,roadMix(scene,s,n));
      traffic(scene,n.drive?.ride);
    }catch(_){stats.failures++;reset();}
  }
  root.document?.addEventListener?.('visibilitychange',()=>{if(root.document.hidden)reset();});
  root.addEventListener?.('pagehide',reset);
  root.TechOpsNightAmbience=Object.freeze({frame,reset,diagnostics:()=>({
    ...stats,active:!!scene,zone:scene?.zone||'',layers:scene?.loops.size||0,voices:scene?.shots.size||0
  })});
})(globalThis);
