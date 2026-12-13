'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const code=fs.readFileSync(require.resolve('./runtime_night_ambience.js'),'utf8');
assert.doesNotMatch(code,/new AudioContext|new Audio\(|\.resume\(|setInterval\(|setTimeout\(|requestAnimationFrame\(|Math\.random\(/);
function fixture() {
  const nodes=[],sources=[],buffers=[],listeners={};
  const param=()=>({events:[],value:1,setTargetAtTime(value,t,decay){
    assert(Number.isFinite(value)&&Number.isFinite(t)&&decay>0);
    this.events.push(value);this.value=value;
  }});
  function node(fields={}){
    const item={connect(other){this.next=other;},disconnect(){this.closed=true;},...fields};
    nodes.push(item);return item;
  }
  const ac={
    destination:{},currentTime:0,state:'running',
    createGain:()=>node({gain:param()}),createStereoPanner:()=>node({pan:param()}),
    createBuffer(channels,length,rate){
      assert.equal(rate,16000);
      const data=Array.from({length:channels},()=>new Float32Array(length));
      const buf={length,duration:length/rate,data,getChannelData:i=>data[i]};
      buffers.push(buf);return buf;
    },
    createBufferSource(){
      const src=node({playbackRate:param(),starts:0,stops:0,
        start(t,offset=0){assert(t>=0&&offset>=0&&offset<this.buffer.duration);this.starts++;},
        stop(){this.stops++;}
      });
      sources.push(src);return src;
    }
  };
  let engine=null;
  const on=(type,fn)=>{assert(!listeners[type]);listeners[type]=fn;};
  const root=vm.createContext({V67SET:{volSfx:.8},document:{hidden:false,addEventListener:on},
    addEventListener:on,TechOpsCombatAudio:{engine:()=>engine}});
  vm.runInContext(code,root);vm.runInContext(code,root);
  const api=root.TechOpsNightAmbience;
  const n={district:'downtown',street:1,enemies:[],x:110,vx:0,onGround:true};
  const s={nightMode:n,clock:1122};
  function tick(blocked=false){ac.currentTime+=1/60;api.frame(s,n,blocked);}
  function frames(count){for(let i=0;i<count;i++)tick();}
  function walk(count){n.vx=4;for(let i=0;i<count;i++){n.x+=4;tick();}}
  return {root,n,s,api,ac,tick,frames,walk,buffers,nodes,sources,listeners,engine:value=>{engine=value;}};
}
const f=fixture(),{root,n,s,api,ac,sources,buffers,nodes}=f;
f.frames(10);assert(!api.diagnostics().active);assert.equal(nodes.length,0);
f.engine(ac);
const before=JSON.stringify(s);
f.tick();assert.equal(buffers.length,1,'first frame only starts one chunk');
f.frames(90);
assert.equal(JSON.stringify(s),before);
assert.equal(api.diagnostics().layers,6);
assert.equal(sources.length,6);
assert(sources.every(v=>v.loop&&v.starts===1));
assert.equal(api.diagnostics().steps,0);
const levels=sources.map(src=>src.next.gain);
const eventCount=levels.map(p=>p.events.length);
f.frames(90);assert.deepEqual(levels.map(p=>p.events.length),eventCount);
let bytes=0;
for(const buf of buffers){
  const [left,right]=buf.data;
  bytes+=buf.length*8;
  let side=0,power=0,peak=0;
  for(let i=0;i<buf.length;i++){
    side+=(left[i]-right[i])**2;power+=left[i]**2+right[i]**2;
    peak=Math.max(peak,Math.abs(left[i]),Math.abs(right[i]));
  }
  assert(peak>.10&&peak<.95);
  assert(side/buf.length>.00005);
  assert(Math.abs(Math.sqrt(power/(buf.length*2))-.068)<.0001);
  for(const samples of buf.data)assert(Math.abs(samples[0]-samples.at(-1))<.12,'seam impulse');
}
assert(bytes<5*1024*1024);
const signatures=new Set();
for(const id of ['downtown','wooster','airport','industrial','longwharf','suburbs','home']){
  n.district=id;f.tick();
  assert.equal(api.diagnostics().zone,id);
  signatures.add(levels.map(x=>x.value).join('/'));
}
assert.equal(signatures.size,7);
assert.equal(sources.length,6,'district crossfades reuse active loops');
n.district='downtown';n.x=110;s.clock=1200;f.tick();
const evening=levels.map(p=>p.value);
s.clock=1480;f.tick();
assert(levels.some((p,i)=>p.value<evening[i]),'traffic recedes after midnight');
const engine=sources.find(v=>v.next.next.pan);
const parked=engine.next.gain.value;
n.x=800;f.tick();assert(parked>0&&engine.next.gain.value===0);
n.drive={t:0,dur:1500};f.tick();
const idle=engine.playbackRate.value;
n.drive.t=750;f.tick();
assert.equal(api.diagnostics().zone,'travel');
assert(engine.playbackRate.value>idle);
n.drive.ride={speed:20};f.tick();
const slow=engine.playbackRate.value;
n.drive.ride.speed=95;f.tick();
assert(engine.playbackRate.value>slow&&slow>idle);
f.walk(25);assert.equal(api.diagnostics().steps,0);
n.drive=null;
n.x=110;f.walk(33);
assert.equal(api.diagnostics().steps,2);
assert(sources[6].next.next.pan.value<0&&sources[7].next.next.pan.value>0);
sources[6].onended();assert.equal(api.diagnostics().voices,1);
const at=api.diagnostics().steps;
for(const changes of [{block:true},{dashT:3},{onGround:false},{hitStop:1},{jabAnim:4},{_nightCombat:{attack:{}}},{_nightCombat:{time:5,stunUntil:8}},{_nightCombat:{grab:{}}}]){
  Object.assign(n,changes);f.walk(30);assert.equal(api.diagnostics().steps,at);
  for(const k of Object.keys(changes))delete n[k];n.onGround=true;
}
n.x=1700;f.tick();n.x=120;f.tick();n.street=2;f.tick();assert.equal(api.diagnostics().steps,at);
f.walk(100);assert(api.diagnostics().voices<=3);
root.V67SET.volSfx=.33;f.tick();assert.equal(nodes[0].gain.value,.33);
root.V67SET.volSfx=0;f.tick();assert(!api.diagnostics().active);
assert(nodes.every(v=>v.closed)&&sources.every(src=>src.stops===1));
const count=buffers.length;
root.V67SET.volSfx=.8;f.tick();assert.equal(api.diagnostics().layers,6);
assert.equal(buffers.length,count,'resume uses the same PCM cache');
for(const k of ['inDialog','inBattle','paused','gameOver']){
  s[k]=true;f.tick();assert(!api.diagnostics().active);delete s[k];f.tick();
}
for(const key of ['_v736','_sector04','_nightwalker']){
  n[key]={};f.tick();assert(!api.diagnostics().active);delete n[key];f.tick();
}
n.district='waldo';f.tick();assert(!api.diagnostics().active);
n.district='home';f.tick();f.tick(true);assert(!api.diagnostics().active);
f.tick();root.document.hidden=true;f.listeners.visibilitychange();assert(!api.diagnostics().active);
root.document.hidden=false;f.tick();f.listeners.pagehide();assert(!api.diagnostics().active);
f.tick();f.engine(null);f.tick();assert(!api.diagnostics().active);
assert.equal(api.diagnostics().failures,0);
assert(nodes.every(node=>node.closed));
const g=fixture();g.engine(g.ac);g.frames(4);g.tick(true);g.frames(90);
assert.equal(g.buffers.length,6);assert.deepEqual(g.buffers.map(b=>b.data),buffers.slice(0,6).map(b=>b.data));
const ride={speed:90,meters:100,passes:1,seen:1,lane:0};
g.n.drive={ride,t:500,dur:9000};
const cars=[{distance:-1,lane:-1,v:6,i:0}];
g.root.TechOpsRide={cars:()=>cars};g.tick();
assert.equal(g.api.diagnostics().passes,0,'starting at a recorded pass is silent');
const cross=(lane,i,meters=1)=>{
  cars.push({distance:-.23,lane,v:8,i});ride.passes++;ride.seen|=1<<i;ride.meters+=meters;
  g.tick();
};
cross(-1,1);const left=g.sources.at(-1);
assert(left.next.next.pan.value<0);
g.frames(3);assert.equal(g.api.diagnostics().passes,1);
cross(1,2);const right=g.sources.at(-1);
assert(right.next.next.pan.value>0&&left.buffer===right.buffer);
assert(right.buffer.data[0].some(x=>Math.abs(x)>.1));
cross(0,3);cross(-1,4,70);
assert.equal(g.api.diagnostics().passes,2,'same-lane and teleported cars are silent');
g.tick(true);cross(-1,5);assert.equal(g.api.diagnostics().passes,2,'resuming beside a car is silent');
g.api.reset();g.api.reset();assert(g.nodes.every(v=>v.closed));
const failure=fixture();failure.engine(failure.ac);failure.ac.createBuffer=()=>{throw Error('no output');};
failure.tick();assert.equal(failure.api.diagnostics().failures,1);assert(!failure.api.diagnostics().active);
console.log('PASS Night stereo, seven districts, Charger speed, movement gating, mute and teardown. '+bytes+' bytes of cached ambience.');
