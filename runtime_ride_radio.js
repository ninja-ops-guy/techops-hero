/* The Charger receiver. Three original 16-bar scores and a local dispatch
   squelch. Only the drive's existing frame and shared audio clock run them. */
(function(root){
  'use strict';
  if(root.TechOpsRideRadio)return;
  const KEY='techops_ride_radio_v1';
  const stations=Object.freeze([
    {id:'off',name:'Off',style:'',track:''},
    {id:'soul',name:'Elm FM',style:'Rhodes & soul',track:'Last Bus on Chapel'},
    {id:'pulse',name:'Afterglow',style:'Night electro',track:'Overpass'},
    {id:'blue',name:'Harbor Blue',style:'Jazz waltz',track:'Three Lamps'},
    {id:'dispatch',name:'Dispatch',style:'Local radio',track:'Local messages'}
  ].map(Object.freeze));
  const prefs={station:'off',volume:.7},stats={failures:0,scheduled:0,signals:0};
  const unit=v=>Math.max(0,Math.min(1,v));
  const settings=()=>({...prefs});
  function read(patch){
    if(stations.some(item=>item.id===patch?.station))prefs.station=patch.station;
    if(Number.isFinite(patch?.volume))prefs.volume=unit(patch.volume);
  }
  try{read(JSON.parse(root.localStorage?.getItem(KEY)||'null'));}catch(_){}
  function configure(patch){
    const last=prefs.station;
    read(patch);
    try{root.localStorage?.setItem(KEY,JSON.stringify(prefs));}catch(_){}
    if(last!==prefs.station){resume=null;release(false);}
    if(!prefs.volume)release(true);
    if(prefs.station!=='off'&&prefs.volume&&!unavailable()&&!muted()){
      try{root.TechOpsCombatAudio?.unlock?.(true);}catch(_){stats.failures++;}
    }
    return settings();
  }
  function unavailable(){return !!(typeof musicRequested!=='undefined'&&musicRequested)||root.musicRequested===true;}
  function volume(){
    const music=root.V67SET?.volMusic;
    return prefs.volume*(Number.isFinite(music)?unit(music):1);
  }
  function muted(){
    return !volume()||root.V67SET?.volSfx===0||!!(typeof sfxMuted!=='undefined'&&sfxMuted)||root.sfxMuted===true;
  }

  // Each voicing starts with the bass. The line beneath it is written as
  // [sixteenth note, MIDI pitch, duration in sixteenths] within that bar.
  const scores={
    soul:{bpm:86,bar:16,swing:.17,chords:[
      [36,51,58,62,67],[41,51,57,60,67],[34,50,57,60,65],[31,50,53,58,69],
      [39,55,58,62,65],[41,51,57,62,67],[38,53,56,60,65],[31,53,56,59,62],
      [36,51,58,62,67],[34,50,55,60,65],[32,51,55,60,70],[31,53,59,63,68],
      [36,51,58,62,67],[41,51,57,62,67],[38,53,56,60,65],[31,53,56,59,63]
    ],line:[
      [2,72,1,3,74,1,4,75,4,10,79,2,13,70,2],
      [0,69,5,7,67,2,10,65,3,14,67,1],
      [0,69,3,3,70,1,4,72,5,11,65,3],
      [2,62,2,5,65,2,8,67,6],
      [1,70,2,3,72,1,4,74,5,11,77,3],
      [0,75,3,4,74,3,9,72,2,11,69,4],
      [2,68,3,6,65,3,10,62,4],
      [0,59,5,7,62,2,9,65,2,12,68,2,15,71,1],
      [0,72,6,8,79,2,11,82,3],
      [0,81,2,3,77,2,6,74,3,11,72,3],
      [1,70,2,4,72,4,9,75,2,11,79,3],
      [0,80,3,4,79,1,6,75,3,10,71,5],
      [0,72,2,3,74,1,4,75,4,10,79,2,13,70,2],
      [0,69,4,7,67,2,10,65,3,14,63,1],
      [0,62,4,6,65,2,8,68,5],
      [1,67,4,7,65,2,10,62,2,12,59,3]
    ]},
    pulse:{bpm:114,bar:16,swing:0,chords:[
      [38,53,57,64,69],[34,53,57,62,65],[29,53,57,60,64],[36,52,55,62,67],
      [31,53,58,62,65],[34,53,57,62,65],[33,52,55,62,64],[33,52,55,61,64],
      [38,53,57,64,69],[36,52,55,62,67],[31,53,58,62,65],[33,52,55,61,64],
      [34,53,57,62,65],[31,53,58,62,65],[33,52,55,62,64],[33,52,55,61,64]
    ],line:[
      [0,74,5,6,69,2,9,72,2,12,76,3],
      [0,77,5,6,74,2,10,69,4],
      [0,72,6,7,69,1,8,67,5],
      [2,64,2,6,67,4,12,72,3],
      [0,74,5,6,70,2,9,74,2,12,77,3],
      [0,81,6,8,77,3,12,74,3],
      [0,76,3,4,74,4,10,69,4],
      [2,67,2,6,64,3,12,73,3],
      [0,74,11],[2,72,8],[0,70,5,8,67,4],[2,69,8,12,73,3],
      [0,74,2,3,77,2,6,81,2,9,82,4,14,81,2],
      [0,79,5,6,77,2,9,74,2,12,70,3],
      [0,69,3,5,72,2,7,74,4,12,76,2],
      [0,73,4,6,69,3,10,67,1,12,69,2]
    ]},
    blue:{bpm:69,bar:12,swing:.23,chords:[
      [35,50,54,57,61],[40,50,55,59,66],[33,49,55,59,66],[38,54,57,61,64],
      [31,50,54,57,59],[37,52,55,59,64],[30,52,59,61,66],[30,52,58,61,67],
      [35,50,54,57,61],[33,52,54,59,61],[31,50,54,57,59],[40,50,55,59,66],
      [37,52,55,59,64],[30,52,58,61,67],[35,50,54,57,61],[30,52,58,62,66]
    ],line:[
      [0,66,5,6,69,2,8,73,3],[0,71,8,10,66,2],
      [0,64,3,4,67,3,8,71,3],[0,69,9],
      [2,66,2,4,62,4,8,59,3],[0,64,7,8,67,3],
      [0,66,5,6,64,2,8,61,3],[0,58,6,8,61,2,10,64,2],
      [0,66,5,6,69,2,8,74,3],[0,73,7,8,71,3],
      [0,69,4,4,66,4,8,62,3],[0,64,9],
      [0,67,3,4,71,4,8,76,3],[0,73,5,6,70,2,8,67,3],
      [0,66,8,9,62,2],[0,61,4,6,58,2,8,54,3]
    ]}
  };
  const arrangements=new Map();
  function arrange(id){
    if(arrangements.has(id))return arrangements.get(id);
    const {bpm,bar,swing,chords,line}=scores[id],step=15/bpm,events=[];
    const soul=id==='soul',blue=id==='blue';
    for(let i=0;i<chords.length;i++){
      const [bass,...keys]=chords[i],next=chords[(i+1)%chords.length][0],phrase=i%4;
      function put(at,voice,note,dur,gain,side=0){
        const swingOffset=(at%2===1?swing:0);
        events.push({at:(i*bar+at+swingOffset)*step,voice,note,dur:dur*step,gain,side});
      }
      function playChord(at,len,amp,voice='piano'){
        keys.forEach((pitch,k)=>put(at+k*.025,voice,pitch,len,amp*(1-k*.05),k%2?1:-1));
      }
      function hit(at,kind,amp,dur=1,side=0){put(at,kind,0,dur,amp,side);}
      if(soul){
        playChord(0,5.6,.049);playChord(phrase%2?7:6,2.5,.034);
        if(phrase!==3)playChord(11,3.2,.041);
        put(0,'bass',bass,5.4,.130);put(6,'bass',bass+7,1.7,.084);
        put(9,'bass',bass+12,2.5,.105);put(14,'bass',next+(bass>next?1:-1),1.3,.075);
        for(const p of (phrase===3?[0,6,9,14]:[0,7,10]))hit(p,'kick',p ? .145:.21,1.8);
        for(const p of [4,12])hit(p,'snare',.116,1.35,-1);
        if(phrase%2)hit(11,'snare',.032,.55,-1);
        for(let j=0;j<16;j+=2)hit(j,'hat',j%4 ? .048:.027,j===14 ? .96:.37,1);
        if(!phrase)hit(15,'hat',.022,.28,1);
      }else if(blue){
        playChord(0,10.8,.030,'pad');playChord(4,3.2,.038);playChord(8,2.8,.025);
        put(0,'upright',bass,6.9,.157);
        put(8,'upright',phrase===3?next-1:bass+7,2.7,.088);
        hit(0,'kick',.115,1.7);hit(4,'brush',.054,2.9,-1);hit(8,'brush',.042,3,1);
        for(const p of [0,4,6,8])hit(p,'hat',p===6 ? .014:.024,.68,1);
      }else{
        const bridge=i>=8&&i<12;
        playChord(0,bridge?14:7.5,bridge ? .036:.03,'pad');
        if(!bridge)playChord(10,3.2,.029,'synth');
        for(const p of (bridge?[2,6,10,14]:[1,3,6,9,11,14])){
          put(p,'sub',bass+((p===3||p===11)?12:p===6?7:0),bridge?2.3:1.36,.135);
        }
        for(const p of [2,5,7,10,13,15]){
          const k=(p+phrase)%4;
          put(p,'synth',keys[k]+(p%3?0:12),1.1,bridge ? .021:.037,k%2?1:-1);
        }
        for(const p of (bridge?[0,8]:[0,4,8,12]))hit(p,'kick',.215,1.6);
        for(const p of [4,12])hit(p,'snare',bridge ? .064:.127,1.8,-1);
        if(!bridge)for(const p of [2,6,10,14])hit(p,'hat',.065,p===14?1.25:.65,1);
        if(phrase===3)for(const p of [13,14,15])hit(p,'snare',.034+(p-13)*.016,.63);
      }
      for(let k=0;k<line[i].length;k+=3){
        const [at,note,dur]=line[i].slice(k,k+3);
        put(at,blue?'reed':soul?'tine':'lead',note,dur,blue ? .091:soul ? .087:.076,2);
      }
    }
    events.sort((a,b)=>a.at-b.at);
    const score={events,length:bar*chords.length*step,beat:step*4};
    arrangements.set(id,score);return score;
  }

  // Each voice has its own harmonic colour, attack and sustain. Pitch bends
  // belong to the arrangement, never to the road clock or frame rate.
  const timbres={
    bass:   [[1,.42,.20,.06,.04],.008,.53],
    upright:[[1,.57,.19,.16,.10,.02,.03],.011,.25],
    sub:    [[1,.36,.23,.19,.12,.08,.08,.05],.005,.63],
    piano:  [[1,.24,.16,.03,.06,.015,.027],.009,.25],
    tine:   [[1,.21,.09,.05,.01,.04,.006,.03],.006,.4],
    synth:  [[1,.45,.16,.22,.13,.10,.08,.06,.04],.008,.38],
    lead:   [[1,.15,.37,.06,.17,.04,.11,.03,.04],.013,.63],
    pad:    [[1,.26,.115,.04,.01],.16,.71],
    reed:   [[1,.32,.27,.136,.087,.048,.027,.019],.054,.81]
  };
  const banks=new WeakMap();
  function sound(ac,kind){
    if(!banks.has(ac))banks.set(ac,new Map());
    const bank=banks.get(ac);
    if(bank.has(kind))return bank.get(kind);
    if(timbres[kind]){
      const imaginary=new Float32Array([0,...timbres[kind][0]]);
      const wave=ac.createPeriodicWave(new Float32Array(imaginary.length),imaginary);
      bank.set(kind,wave);return wave;
    }
    const hz=16000,seconds={kick:.33,snare:.25,hat:.21,brush:.61,mic:.44}[kind];
    const buf=ac.createBuffer(1,Math.round(seconds*hz),hz),pcm=buf.getChannelData(0);
    let phase=0,last=0,low=0,filtered=0,seed=0x122044;
    for(let i=0;i<pcm.length;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const t=i/hz,r=seed/2147483648,h=(r-last)*.5;
      last=r;low+=.15*(r-low);filtered+=.66*(r-filtered);
      let signal;
      if(kind==='kick'){
        phase+=2*Math.PI*(51+119*Math.exp(-t*48))/hz;
        signal=.87*Math.sin(phase)*Math.exp(-t*15)+.25*r*Math.exp(-t*134);
      }else if(kind==='snare'){
        signal=.5*Math.sin(t*1187)*Math.exp(-t*26)+.84*(r-low)*Math.exp(-t*18);
      }else if(kind==='hat'){
        signal=h*Math.exp(-t*22);
      }else if(kind==='brush'){
        signal=(r-low)*(.25+.47*Math.sin(Math.PI*t/.61))*Math.exp(-t*1.8);
      }else{
        const click=t>.33?t-.33:t;
        const squelch=Math.min(1,t*32)*Math.min(1,Math.max(0,(.35-t)*23));
        signal=.47*(filtered-low)*squelch+
          Math.exp(-click*72)*(.66*Math.sin(click*1960)+.45*h);
      }
      pcm[i]=signal*Math.min(1,i/29,(pcm.length-i-1)/100);
    }
    bank.set(kind,buf);return buf;
  }

  let current=null,tail=null,resume=null;
  const stopTime=.04,leadTime=.025,lookahead=.29;
  function disconnect(node){try{node?.disconnect();}catch(_){}}
  function remove(session,v){
    if(!session.voices.delete(v))return;
    v.source.onended=null;
    try{v.source.stop();}catch(_){}
    disconnect(v.source);disconnect(v.gain);
  }
  function finish(session){
    if(tail===session)tail=null;
    for(const v of session.voices)remove(session,v);
    for(const node of session.nodes)disconnect(node);
    session.nodes.length=0;
  }
  function release(keep){
    const old=current;current=null;
    if(!old)return;
    const now=old.ac.currentTime;
    if(keep&&old.score)resume={drive:old.drive,id:old.id,at:Math.max(0,now-old.zero)%old.score.length};
    if(tail)finish(tail);
    if(old.ac.state!=='running'||!old.voices.size){finish(old);return;}
    try{
      // Retire even queued notes. The final source disconnects the delay
      // sends after the common fade, with no timer surviving a view change.
      const param=old.master.gain;
      param.cancelScheduledValues(now);param.setValueAtTime(param.value,now);
      param.linearRampToValueAtTime(0,now+stopTime);
      tail=old;
      for(const v of old.voices)v.source.stop(now+stopTime+.003);
    }catch(_){finish(old);}
  }
  function reset(){
    resume=null;release(false);
    if(tail&&tail.ac.state!=='running')finish(tail);
  }
  function start(ac,n){
    const drive=n.drive;
    const now=ac.currentTime,id=prefs.station;
    const offset=resume?.drive===drive&&resume.id===id?resume.at:0;
    resume=null;
    const score=id==='dispatch'?null:arrange(id);
    const session=current={ac,id,n,drive,score,zero:now+leadTime-offset,cursor:0,voices:new Set(),nodes:[],
      lastMic:-1,master:ac.createGain(),channels:{},gain:-1};
    const {master,nodes,channels}=session;
    nodes.push(master);master.gain.value=0;master.connect(ac.destination);
    channels[0]=master;
    function channel(position) {
      if(!ac.createStereoPanner)return master;
      const bus=ac.createStereoPanner();nodes.push(bus);
      bus.pan.value=position;bus.connect(master);return bus;
    }
    if(score){
      channels[-1]=channel(-.39);channels[1]=channel(.39);
      const lead=channels[2]=ac.createGain();nodes.push(lead);lead.connect(master);
      // Two quiet, tempo-locked stereo reflections give the lead a room
      // without using a feedback loop or competing with the actual melody.
      if(ac.createDelay)for(const [pan,delay,level] of [[-.61,.75,.19],[.57,1.5,.10]]){
        const send=ac.createDelay(2),attenuate=ac.createGain();nodes.push(send,attenuate);
        send.delayTime.value=score.beat*delay;attenuate.gain.value=level;
        lead.connect(send);send.connect(attenuate);attenuate.connect(channel(pan));
      }
    }
    mix(session);
    return session;
  }
  // Match the scores by rendered loudness at the normal road speed.
  const stationGain={soul:.79,pulse:.72,blue:.67,dispatch:.65};
  function mix(session){
    const target=volume()*stationGain[session.id];
    if(target===session.gain)return;
    session.master.gain.setTargetAtTime(target,session.ac.currentTime,.025);
    session.gain=target;
  }
  function play(session,event,t){
    const {voice,note,dur,gain,side}=event,{ac,voices}=session;
    if(voices.size>=48)return;
    const tone=timbres[voice],src=tone?ac.createOscillator():ac.createBufferSource();
    const v={source:src,gain:ac.createGain()};voices.add(v);
    const env=v.gain.gain;
    const sample=sound(ac,voice);
    let end=t+dur;
    if(tone){
      src.setPeriodicWave(sample);
      const pitch=440*2**((note-69)/12);
      src.frequency.value=pitch;
      if(voice==='reed'||voice==='tine'||voice==='lead'){
        src.detune.setValueAtTime(voice==='reed'?-28:-10,t);
        src.detune.linearRampToValueAtTime(0,t+.063);
        if(voice==='reed')for(let j=1;t+.18+j*.108<end;j++){
          src.detune.linearRampToValueAtTime(j%2?8:-8,t+.18+j*.108);
        }
      }else if(voice==='pad')src.detune.value=side*4;
      const attack=Math.min(dur*.32,tone[1]),sustain=gain*tone[2];
      env.setValueAtTime(0,t);env.linearRampToValueAtTime(gain,t+attack);
      env.exponentialRampToValueAtTime(sustain,end);
      end+=voice==='pad' ? .34:voice==='piano'||voice==='reed' ? .15:.063;
      env.exponentialRampToValueAtTime(.00001,end);
    }else{
      src.buffer=sample;end=Math.min(end,t+sample.duration);
      env.setValueAtTime(gain,t);env.setValueAtTime(gain,end-.023);
      env.linearRampToValueAtTime(0,end);
    }
    src.connect(v.gain);v.gain.connect(session.channels[side]);
    src.onended=()=>{
      remove(session,v);
      if(session===tail&&!voices.size)finish(session);
    };
    src.start(t);src.stop(end);stats.scheduled++;
  }
  function signal(){
    const session=current;
    if(!session||session.id!=='dispatch'||session.ac!==root.TechOpsCombatAudio?.engine?.()||
      !session.n.drive?.ride||session.n.drive!==session.drive||unavailable()||muted()||
      root.document?.hidden||root.TechOpsRide?.paused?.(session.n))return false;
    const t=session.ac.currentTime;
    if(t-session.lastMic<.48)return false;
    try{
      play(session,{voice:'mic',dur:.44,gain:.19,side:0},t+.009);
      session.lastMic=t;stats.signals++;return true;
    }catch(_){stats.failures++;reset();return false;}
  }
  function schedule(session){
    if(!session.score)return;
    const {events,length}=session.score,now=session.ac.currentTime;
    // Skip missed beats after a long frame rather than replaying a burst.
    if(now-session.zero>=length) {
      session.zero+=Math.floor((now-session.zero)/length)*length;
      session.cursor=0;
    }
    while(true){
      const event=events[session.cursor],when=session.zero+event.at;
      if(when>now+lookahead)return;
      if(when>=now-.006)play(session,event,Math.max(now,when));
      if(++session.cursor===events.length){session.cursor=0;session.zero+=length;}
    }
  }
  function frame(s,n,blocked){
    try{
      if(!n?.drive?.ride||s?.nightMode!==n||n._v736||n._sector04||n._nightwalker||n.district==='waldo'||
        prefs.station==='off'||s.gameOver){reset();return;}
      if(blocked||s.inDialog||s.inBattle||s.paused||root.document?.hidden||root.TechOpsRide?.paused?.(n)||
        root.TechOpsPresentationDirector?.isBlocking?.()||unavailable()||muted()){
        release(true);return;
      }
      const ac=root.TechOpsCombatAudio?.engine?.();
      if(ac?.state!=='running'){release(true);return;}
      if(current&&(current.ac!==ac||current.n!==n||current.drive!==n.drive||current.id!==prefs.station))release(false);
      const session=current||start(ac,n);
      mix(session);schedule(session);
    }catch(_){stats.failures++;reset();}
  }
  function diagnostics(){
    const external=unavailable(),silent=muted(),active=!!current&&!external&&!silent;
    return {...stats,...prefs,active,unavailable:external,muted:silent,voices:current?.voices.size||0,
      reason:external?'Music player active':silent?'Audio muted':prefs.station==='off'?'Radio off':active?'':'Waiting for drive audio'};
  }
  root.document?.addEventListener?.('visibilitychange',()=>{if(root.document.hidden)release(true);});
  root.addEventListener?.('pagehide',reset);
  root.TechOpsRideRadio=Object.freeze({stations,settings,configure,diagnostics,frame,reset,signal});
})(globalThis);
