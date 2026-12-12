/* Building 7 mix. The main Day loop supplies real position changes. All buses
   share the existing gesture-unlocked AudioContext, including previews. */
(function(root){
  'use strict';
  if(root.TechOpsDaySound)return;
  const key='techops_day_mix_1';
  const defaults={ambience:.64,footsteps:.62,devices:.82,interface:.48,captions:false};
  const mix={...defaults}, groups=['ambience','footsteps','devices','interface'];
  const captionText={
    phone:'Desk phone rings',hangup:'Call connected',jack:'Connector clicks into place',latch:'Latch clicks',
    probe:'Two clear test notes',faint:'Two faint, muffled notes',reverb:'Two notes, then a delayed repeat',
    printer:'Label feeds and tears',scanner:'Scanner beeps',linked:'Link established',ready:'Service verified',
    error:'Check failed',switch:'Switch clicks',paper:'Paper rustles'
  };
  const ids={inspect:'key',callback:'phone',trace:'latch',seat:'jack',repair:'switch',linkup:'linked',clue:'paper',transition:'latch',verify:'linked',restored:'ready',reject:'error'};
  const worldText={office:'Keyboards and air vents',server:'Cooling fans',factory:'Conveyors and motors',lobby:'Lobby air and foot traffic',room:'Quiet room tone'};
  const routes={west_receive:'phone',west_labels:'phone',west_call:'phone',west_sync:'scanner',west_scan:'scanner',west_print:'printer',west_meeting:'hangup',west_authorize:'hangup',west_trace:'latch',west_reconcile:'scanner',remote_consent:'phone',remote_requester:'ready',checkout:'scanner',receive:'scanner',commission_room:'jack',reconcile:'scanner',order:'paper'};
  const stats={played:0,steps:0,dropped:0,failures:0};
  const voices=new Set(),buffers=new Map(),buses={};
  let ac=null,bed=null,master=null,location=null,previous=null,zone='',zoneKey='',attenuation=-1;
  let captionEl=null,expires=0,listenUntil=0,previewUntil=0,stepNo=0;
  const now=()=>root.performance.now();
  const state=()=>typeof S!=='undefined'?S:root.S;
  const live=s=>!!(s?.map&&!s.nightMode&&!s.gameOver&&!s.paused&&!s.inBattle&&!s.meta?._standaloneMode&&!root.document?.hidden&&!root.__productionDesiredMode);
  const settings=()=>({...mix});
  function configure(patch,save=true){
    for(const k of groups)if(Number.isFinite(patch?.[k]))mix[k]=Math.max(0,Math.min(1,patch[k]));
    if(typeof patch?.captions==='boolean')mix.captions=patch.captions;
    if(!mix.captions&&captionEl)captionEl.hidden=true;
    if(save)try{root.localStorage.setItem(key,JSON.stringify(mix));}catch(_){}
    levels(true);return settings();
  }
  try{configure(JSON.parse(root.localStorage?.getItem(key)||'{}'),false);}catch(_){}
  function caption(text){
    if(!mix.captions||!text||!root.document?.body)return;
    if(!captionEl){
      captionEl=root.document.createElement('div');
      captionEl.id='day-sound-caption';captionEl.setAttribute('role','status');
      captionEl.setAttribute('aria-live','polite');root.document.body.appendChild(captionEl);
    }
    captionEl.textContent=text;captionEl.hidden=false;expires=now()+1480;
  }
  function set(node,target,immediate=false){
    if(!node||node._requested===target)return;
    node._requested=target;
    const g=node.gain,t=ac.currentTime;
    g.cancelScheduledValues(t);
    if(immediate||!target)g.setValueAtTime(target,t);
    else g.setTargetAtTime(target,t,.035);
  }
  function levels(force=false){
    if(!master)return;
    const enabled=root.TechOpsDayAudio?.engine?.()===ac;
    const v=enabled?(root.V67SET?.volSfx??1)*root.TechOpsDayAudio.settings().volume*2:0;
    set(master,v,force);
    for(const k of groups)if(force||k!=="ambience")set(buses[k],mix[k],force);
  }
  function disposeVoice(v){
    if(!voices.delete(v))return;
    v.src.onended=null;
    try{v.src.stop();}catch(_){}
    for(const n of [v.src,v.level,v.pan])n?.disconnect();
  }
  function stop(group){
    for(const v of voices)if(!group||v.group===group)disposeVoice(v);
  }
  function reset(){
    if(captionEl)captionEl.hidden=true;
    previous=location=null;zone=zoneKey='';attenuation=-1;listenUntil=previewUntil=0;
    if(!ac)return;
    stop();bed?.dispose();bed=null;
    for(const k of groups){buses[k]?.disconnect();delete buses[k];}
    master?.disconnect();master=null;ac=null;buffers.clear();
  }
  function prepare(){
    const context=root.TechOpsDayAudio?.engine?.();
    if(!context){if(ac)reset();return false;}
    if(context===ac)return true;
    if(ac)reset();ac=context;
    master=ac.createGain();master.connect(ac.destination);
    for(const k of groups){const bus=buses[k]=ac.createGain();bus.connect(master);}
    levels(true);return true;
  }
  function sample(name,group='devices',volume=.45,pan=0,offset=0,variation=0){
    if(!mix[group]||!prepare())return false;
    const id=name+'/'+variation;
    if(!buffers.has(id)){
      const pcm=root.TechOpsDayFoley?.make(name,ac.sampleRate,variation);
      if(!pcm)return false;
      const buffer=ac.createBuffer(1,pcm.length,ac.sampleRate);
      buffer.copyToChannel(pcm,0);buffers.set(id,buffer);
    }
    if(voices.size>=12){disposeVoice(voices.values().next().value);stats.dropped++;}
    const src=ac.createBufferSource(), level=ac.createGain(), p=ac.createStereoPanner?.();
    src.buffer=buffers.get(id);level.gain.value=volume;
    src.connect(level);
    if(p){p.pan.value=pan;level.connect(p);p.connect(buses[group]);}
    else level.connect(buses[group]);
    const v={src,level,pan:p,group};voices.add(v);
    src.onended=()=>disposeVoice(v);
    src.start(ac.currentTime+offset);stats.played++;
    return true;
  }
  function area(s){
    const x=s.px,y=s.py;
    if(s.room)return 'room';
    if(x>=29&&y<=10)return 'server';
    if(y>=22)return 'factory';
    if(x>=15&&x<=27&&y>=14&&y<=21)return 'lobby';
    return 'office';
  }
  function frame(s,blocked){
    if(!live(s)||blocked){if(location||ac||previous)reset();return;}
    const clock=now();
    if(captionEl&&clock>expires)captionEl.hidden=true;
    const running=prepare();
    if(!running&&!mix.captions)return;
    const current=area(s);
    const x=s.room?s.room.x:s.px, y=s.room?0:s.py;
    const activity=s.clock<540?'opening':s.clock>=720&&s.clock<780?'lunch':s.clock>=900?'late':'work';
    if(location!==s||zone!==current){
      if(!s.inDialog&&!s.room&&(!captionEl||captionEl.hidden))caption(worldText[current]);
      location=s;zone=current;
    }
    if(running){
      levels();
      if(!bed&&mix.ambience&&root.TechOpsDayAmbience){
        const inlet=ac.createGain();inlet.gain.value=.16;inlet.connect(buses.ambience);
        bed=root.TechOpsDayAmbience.create(ac,inlet);
        if(!bed)inlet.disconnect();
        zoneKey='';
      }
      const signature=[zone,activity,s.px,s.py].join('/');
      if(bed&&signature!==zoneKey){
        zoneKey=signature;
        const origin=zone==='server'?34:zone==='factory'?18:22;
        bed.update({zone,activity,pan:Math.max(-.8,Math.min(.8,(origin-s.px)*.1))});
      }
      const duck=clock<previewUntil?1.6:clock<listenUntil?.08:s.inDialog?(s.dayInteraction==='workstation'?.18:.33):1;
      if(attenuation!==duck||buses.ambience._requested!==mix.ambience*duck){
        attenuation=duck;set(buses.ambience,mix.ambience*duck);
      }
    }
    const same=previous&&previous.s===s&&previous.map===s.map&&previous.room===s.room&&!previous.dialog&&!s.inDialog;
    const distance=same?Math.abs(x-previous.x)+Math.abs(y-previous.y):0;
    const moved=s.room?distance>=.074:distance===1;
    if(moved){
      const shoe=s.room||zone==='office'?'carpet':zone==='factory'||zone==='server'?'boot':'shoe';
      if(sample(shoe,'footsteps',shoe==='carpet'?.135:.195,stepNo%2?.17:-.17,0,stepNo%3))stats.steps++;
      stepNo++;
    }
    if(!same||!s.room||moved)previous={s,room:s.room,map:s.map,x,y,dialog:s.inDialog};
  }
  function event(type,detail){
    if(!live(state()))return false;
    const action=detail?.action;
    let name=type==='reject'?'error':Object.hasOwn(routes,action)?routes[action]:Object.hasOwn(ids,type)?ids[type]:type;
    if(action==='room_check')name={speakers:'probe',microphone:'probe',cross_office:'hangup',power:'switch'}[detail.value]||'key';
    if(action==='observe'&&detail.value==='printer_self_test')name='printer';
    if(action==='observe'&&detail.value?.includes('scanner'))name='scanner';
    if(action==='repair'&&detail.surface==='physical')name='jack';
    if(action==='technical'&&detail.station?.includes('print'))name='printer';
    if(!Object.hasOwn(captionText,name)&&name!=='key')return false;
    const group=(['key','paper','error','ready'].includes(name)||type==='transition')?'interface':'devices';
    caption(captionText[name]);
    if(!mix[group])return 'muted';
    if(!root.TechOpsDayFoley)return false;
    const test=['probe','faint','reverb'].includes(name);
    if(test){stop('devices');listenUntil=now()+1140;}
    const rendered=sample(name,group,test?.43:name==='key'?.20:name==='phone'?.32:.4,test?(action==='probe_return'?.25:-.12):0);
    if(rendered&&name!=='ready'&&type==='restored')sample('ready','interface',.4,0,name==='printer'?.85:.34);
    return rendered||(!root.TechOpsDayAudio.engine()?'muted':false);
  }
  function preview(group){
    if(!groups.includes(group)||!mix[group]||!live(state()))return false;
    root.TechOpsDayAudio.unlock({userGesture:true});
    if(!prepare())return false;
    previewUntil=0;
    if(group==='ambience'){previewUntil=now()+2100;return true;}
    stop(group);
    if(group==='footsteps'){
      sample('shoe',group,.22,-.23);
      return sample('shoe',group,.22,.23,.32,1);
    }
    return sample(group==='devices'?'printer':'ready',group,.44);
  }
  function film(kind,index){
    if(kind==='pause'){stop('interface');return;}
    if(kind==='music'||!live(state()))return;
    sample(kind==='opening'?'paper':index===3?'error':index===4?'ready':'key','interface',index===3?.14:.20);
  }
  // A failed output must never unwind an equipment transaction or a game frame.
  const safe=fn=>(...args)=>{try{return fn(...args);}catch(_){stats.failures++;return false;}};
  root.TechOpsDaySound={frame:safe(frame),event:safe(event),film:safe(film),preview:safe(preview),reset:safe(reset),
    configure,settings,diagnostics:()=>({...stats,zone,active:!!ac,voices:voices.size,cache:buffers.size})};
})(globalThis);
