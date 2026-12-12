'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('./runtime_day_ambience.js');
const code=fs.readFileSync('runtime_day_ambience.js','utf8');
assert.equal(api,globalThis.TechOpsDayAmbience);
assert.doesNotMatch(code,/Math\.random\(|setInterval\(|new AudioContext\(|\.destination\b/);
assert.equal(api.create({},{}),null);
function fixture(){
  const nodes=[],sources=[],bank=[];
  function param(){
    return {
      value:1,events:[],
      setValueAtTime(v,t){this.events.push(['start',v,t]);},
      cancelScheduledValues(t){this.events.push(['cancel',t]);},
      linearRampToValueAtTime(v,t){this.events.push(['ramp',v,t]);}
    };
  }
  function node(fields={}){
    const n={connect(dest){this.to=dest;},disconnect(){this.detached=true;},...fields};
    nodes.push(n);return n;
  }
  const output={disconnect(){throw Error('the supplied bus is external');}};
  const ac={
    currentTime:0,state:'running',
    createBuffer(channels,n,rate){
      assert.equal(channels,2);assert.equal(rate,16000);
      const data=[new Float32Array(n),new Float32Array(n)];
      const buf={data,length:n,getChannelData:i=>data[i]};
      bank.push(buf);return buf;
    },
    createBufferSource(){
      const n=node({count:0,start(t){this.begin=t;},stop(){this.count++;}});
      sources.push(n);return n;
    },
    createGain(){return node({gain:param()});},
    createStereoPanner(){return node({pan:param()});}
  };
  return {ac,nodes,sources,bank,output};
}
const f=fixture(),scene=api.create(f.ac,f.output);
assert(scene && f.sources.length===6);
const levels=f.sources.map(src=>src.to.gain),pan=f.nodes.find(n=>n.pan).pan;
assert(f.sources.every(s=>s.loop&&s.begin===0));
assert(levels.every(p=>p.value===0));
assert(f.bank.reduce((n,buf)=>n+buf.length*8,0)<6*1024*1024);
for(const {data:[l,r],length} of f.bank) {
  let peak=0,side=0;
  for(let i=0;i<length;i++) {
    peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]));
    side+=(l[i]-r[i])**2;
  }
  assert(peak<.99 && peak>.1 && side/length>.0001);
  for(const signal of [l,r]) assert(Math.abs(signal[0]-signal[length-1])<.05,'no seam impulse');
}
const value=p=>p.events.at(-1)[1];
const settings={zone:'factory',activity:'opening',pan:1.5};
scene.update(settings);
for(let i=0;i<100;i++)scene.update(settings);
assert(levels.every(p=>p.events.length===3&&p.events[2][2]===.82),'stationary playback cannot accumulate ramps');
assert.equal(value(pan),.54);
f.ac.currentTime=.41;
const middle=value(levels[0])/2;
scene.update({zone:'office',activity:'work',pan:-2});
assert.equal(levels[0].events.at(-2)[1],middle,'the return trip preserves the current mix');
assert.equal(value(pan),-.54);
assert.equal(f.sources.length,6);

// Measure actual dry PCM summed with the gain targets and the Web Audio
// stereo-panning matrix. Include a full loop of every source in each pass.
function measure(zone,activity,position) {
  f.ac.currentTime+=15;
  scene.update({zone,activity,pan:position});
  const gains=levels.map(value),p=value(pan);
  let energy=0,peak=0,balance=0;
  const a=Math.cos(Math.abs(p)*Math.PI/2),b=Math.sin(Math.abs(p)*Math.PI/2);
  const frames=16000*12;
  for(let i=0;i<frames;i++){
    let l=0,r=0;
    for(let j=0;j<gains.length;j++){
      const buffer=f.bank[j],k=i%buffer.length;
      const u=buffer.data[0][k]*gains[j],v=buffer.data[1][k]*gains[j];
      if(f.sources[j].to.to.pan){
        l+=p>0?u*a:u+v*b;r+=p>0?u*b+v:v*a;
      } else {l+=u;r+=v;}
    }
    energy+=l*l+r*r;balance+=r*r-l*l;
    peak=Math.max(peak,Math.abs(l),Math.abs(r));
  }
  return {rms:Math.sqrt(energy/(2*frames)),peak,balance:balance/energy};
}
const rendered=[];
for(const zone of ['lobby','office','room','server','factory']){
  for(const activity of ['opening','work','lunch','late']){
    for(const position of [-1,0,1]){
      const result=measure(zone,activity,position);
      assert(result.rms>=.06 && result.rms<=.085,JSON.stringify({zone,activity,position,...result}));
      assert(result.peak<.95,'headroom before the external bus');
      if(position && ['server','factory'].includes(zone))assert(position*result.balance>.4);
      rendered.push(result);
    }
  }
}
const events=levels.map(p=>p.events.length);
scene.dispose();scene.dispose();scene.update(settings);
assert.deepEqual(levels.map(p=>p.events.length),events);
assert(f.nodes.every(n=>n.detached)&&f.sources.every(s=>s.count===1));
const resumed=api.create(f.ac,f.output);
assert.equal(f.bank.length,6,'reuse the same context’s cached buffers');resumed.dispose();

// Simulate browser idle tasks and the fallback timer. A queued layer cannot
// reconnect itself after a mute, scene teardown or context replacement.
for(const idle of [true,false]) {
  const tasks=new Set(),schedule=fn=>{tasks.add(fn);return fn;},cancel=fn=>tasks.delete(fn);
  const math=Object.create(Math);math.random=()=>{throw Error('touched game RNG');};
  const world=vm.createContext({document:{},Math:math,setTimeout:schedule,clearTimeout:cancel,
    ...(idle?{requestIdleCallback:schedule,cancelIdleCallback:cancel}:{})});
  vm.runInContext(code,world);
  const g=fixture();
  let layer=world.TechOpsDayAmbience.create(g.ac,g.output);
  assert.equal(g.sources.length,1);
  assert.equal(tasks.size,1);
  const pending=[...tasks][0];
  layer.dispose();pending();
  assert.equal(tasks.size,0);assert.equal(g.sources.length,1);
  layer=world.TechOpsDayAmbience.create(g.ac,g.output);
  layer.update(settings);
  for(let i=0;i<5;i++){
    assert.equal(tasks.size,1);
    const fn=[...tasks][0];tasks.delete(fn);fn();
  }
  assert.equal(tasks.size,0);assert.equal(g.sources.length,7);
  assert.deepEqual(g.bank.map(buf=>buf.data),f.bank.map(buf=>buf.data),'local seeds reproduce the same sound');
  assert(g.sources.slice(1).every(n=>value(n.to.gain)>0));
  layer.dispose();assert(g.nodes.every(n=>n.detached));
}
const failed=fixture();
failed.ac.createGain=()=>{throw Error('audio unavailable');};
assert.equal(api.create(failed.ac,failed.output),null);
assert(failed.nodes.every(n=>n.detached));
console.log('Day ambience PASS. '+rendered.length+' mixes, dry stereo RMS '+Math.min(...rendered.map(x=>x.rms)).toFixed(4)+'–'+
  Math.max(...rendered.map(x=>x.rms)).toFixed(4)+', peak '+Math.max(...rendered.map(x=>x.peak)).toFixed(4)+'.');
