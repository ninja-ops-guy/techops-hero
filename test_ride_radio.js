// Exercise the receiver with the game frame as its only scheduler.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const program=fs.readFileSync(require.resolve('./runtime_ride_radio.js'),'utf8');
assert.doesNotMatch(program,/new Audio|setTimeout\(|setInterval\(|requestAnimationFrame\(|Math\.random\(|fetch\(/);
function fixture(storage=new Map()){
  let unlocked=false,gestures=0;
  const sources=[],nodes=[],handlers={};
  function param(){
    return {value:0,targets:[],setValueAtTime(v,t){assert(Number.isFinite(v+t));this.value=v;},
      linearRampToValueAtTime(v,t){this.setValueAtTime(v,t);},
      exponentialRampToValueAtTime(v,t){assert(v>0);this.setValueAtTime(v,t);},
      cancelScheduledValues(){},setTargetAtTime(v,t,d){assert(d>0);this.setValueAtTime(v,t);this.targets.push(v);}};
  }
  function node(fields){
    const n={...fields,connect(){},disconnect(){this.closed=true;}};
    nodes.push(n);return n;
  }
  function source(tone){
    const n=node({tone,frequency:param(),detune:param(),setPeriodicWave(w){this.wave=w;},
      start(t){assert(t>=ac.currentTime);this.startAt=t;},
      stop(t){if(t!==undefined)this.endAt=t;}});
    sources.push(n);return n;
  }
  const ac={state:'running',currentTime:2,destination:{},createGain:()=>node({gain:param()}),
    createStereoPanner:()=>node({pan:param()}),createDelay:()=>node({delayTime:param()}),
    createOscillator:()=>source(true),createBufferSource:()=>source(false),
    createPeriodicWave:(_,imaginary)=>imaginary,
    createBuffer(_,len,hz){const data=new Float32Array(len);return {duration:len/hz,getChannelData:()=>data};}};
  const listen=(key,cb)=>{assert(!handlers[key]);handlers[key]=cb;};
  const root=vm.createContext({
    localStorage:{getItem:key=>storage.get(key),setItem:(k,v)=>storage.set(k,v)},
    TechOpsCombatAudio:{engine:()=>unlocked?ac:null,unlock(ok){assert.equal(ok,true);gestures++;unlocked=true;}},
    document:{hidden:false,addEventListener:listen},addEventListener:listen,
    V67SET:{volSfx:.8,volMusic:.8}
  });
  vm.runInContext('let sfxMuted=false, musicRequested=false;',root);
  vm.runInContext(program,root);vm.runInContext(program,root);
  const api=root.TechOpsRideRadio;
  const n={district:'downtown',drive:{to:'longwharf',ride:{meters:0}}},s={nightMode:n};
  function advance(secs){
    ac.currentTime+=secs;
    for(const v of sources)if(!v.closed&&v.endAt<=ac.currentTime)v.onended();
  }
  function tick(secs=1/30,blocked=false){advance(secs);api.frame(s,n,blocked);}
  return {n,s,tick,advance,ac,root,api,nodes,sources,storage,handlers,gestures:()=>gestures};
}
const f=fixture(),{api,n,s,root,tick,handlers}=f;
tick();assert.equal(f.gestures(),0);assert.equal(api.settings().station,'off');
assert.equal(f.nodes.length,0);
api.configure({station:'bad',volume:'loud'});tick();assert.equal(f.gestures(),0);
api.configure({station:'soul',volume:.6});tick();
assert(api.diagnostics().active);assert.equal(f.gestures(),1);
assert.equal(f.storage.size,1);assert.equal(api.diagnostics().failures,0);
assert(!api.signal());
assert(f.sources.length>1);
const master=f.nodes[0],once=f.sources.length;
for(let i=0;i<12;i++)tick(0);
assert.equal(f.sources.length,once,'no duplicate events during a still frame');
n.drive.ride={meters:0};tick(0);
assert.equal(f.sources.length,once,'changing legs keeps the same transport');
root.V67SET.volMusic=.4;tick();assert.equal(master.gain.targets.length,2);
assert.equal(master.gain.targets[1],master.gain.targets[0]/2);
const before=f.sources.length;tick(690);
assert(f.sources.length-before<25,'a background jump never bursts skipped notes');
tick(.01,true);assert(!api.diagnostics().active);assert.equal(api.diagnostics().voices,0);
f.advance(.08);assert(f.nodes.every(n=>n.closed));
tick();assert(api.diagnostics().active);
for(const k of ['inDialog','paused','inBattle']){
  s[k]=true;tick();assert(!api.diagnostics().active);delete s[k];tick();
}
for(const k of ['_v736','_sector04','_nightwalker']){
  n[k]=true;tick();assert(!api.diagnostics().active);delete n[k];tick();
}
const drive=n.drive;
n.drive={to:'home',t:440,dur:1500};tick();assert(!api.diagnostics().active,'fast travel');
n.drive=drive;tick();assert(api.diagnostics().active);
root.document.hidden=true;handlers.visibilitychange();assert(!api.diagnostics().active);
root.document.hidden=false;tick();assert(api.diagnostics().active);
f.ac.state='suspended';tick();assert(!api.diagnostics().active);
f.ac.state='running';tick();
vm.runInContext('musicRequested=true;',root);tick();
assert(api.diagnostics().unavailable);assert(!api.diagnostics().active);
const unlocks=f.gestures();
api.configure({station:'dispatch'});tick();assert.equal(f.gestures(),unlocks);
assert.equal(vm.runInContext('musicRequested',root),true);
vm.runInContext('musicRequested=false;sfxMuted=true;',root);tick();
assert(api.diagnostics().muted);assert(!api.diagnostics().active);assert(!api.signal());
vm.runInContext('sfxMuted=false;',root);tick();
assert(api.diagnostics().active&&api.diagnostics().voices===0);
assert(api.signal());assert(!api.signal());
assert(f.sources.at(-1).buffer.getChannelData(0).some(x=>Math.abs(x)>.1));
tick(.8);assert.equal(api.diagnostics().voices,0,'dispatch stays quiet between local messages');
assert(api.signal());assert.equal(api.diagnostics().signals,2);
root.V67SET.volMusic=0;tick();assert(!api.signal());
root.V67SET.volMusic=.8;
api.configure({volume:-.1});tick();assert(api.diagnostics().muted);
api.configure({station:'blue',volume:2});tick();assert.equal(api.settings().volume,1);
const restored=fixture(f.storage);restored.tick();
assert.equal(restored.api.settings().station,'blue');assert.equal(restored.api.settings().volume,1);
assert.equal(restored.nodes.length,0,'persisted opt-in still needs an unlocked context');
for(let i=0;i<30;i++){
  api.configure({station:i%2?'pulse':'blue'});tick(.001);assert(f.nodes.filter(v=>!v.closed).length<150);
}
handlers.pagehide();f.advance(.09);assert(f.nodes.every(n=>n.closed));
assert.equal(api.diagnostics().failures,0);
// Play each score over its loop point. Check actual note starts, voicings,
// melodic range, timing and percussion samples, not just the station label.
const signatures=new Set();
for(const [station,seconds] of [['soul',64*60/86],['pulse',64*60/114],['blue',48*60/69]]){
  const g=fixture(),start=g.ac.currentTime;
  g.api.configure({station});
  const original=JSON.stringify(g.s);let peak=0;
  for(let i=0;i<(seconds+1)*30;i++){
    g.tick(1/30);peak=Math.max(peak,g.api.diagnostics().voices);
  }
  const notes=g.sources.filter(v=>v.tone);
  assert(g.sources.length>300&&peak<35);
  assert(new Set(notes.map(v=>v.frequency.value)).size>=20);
  assert(new Set(notes.map(v=>v.wave)).size>=3);
  assert(notes.some(v=>v.startAt>=start+seconds),'score repeats');
  assert(g.sources.filter(v=>!v.tone).every(v=>v.buffer.getChannelData(0).every(Number.isFinite)));
  assert.equal(JSON.stringify(g.s),original);
  assert.equal(g.api.diagnostics().failures,0);
  signatures.add(notes.slice(0,32).map(v=>[v.frequency.value,v.startAt].join('/')).join(','));
  g.api.reset();g.advance(.08);assert(g.nodes.every(n=>n.closed));
}
assert.equal(signatures.size,3);
const unavailable=fixture();
unavailable.root.localStorage.setItem=()=>{throw Error('full');};
unavailable.ac.createOscillator=()=>{throw Error('unavailable');};
unavailable.api.configure({station:'soul'});unavailable.tick();
assert(!unavailable.api.diagnostics().active);
assert.equal(unavailable.api.diagnostics().failures,1);
console.log('PASS Charger radio. Three complete scores, transitions, leg continuity, opt-in, local messages and teardown.');
