// Route the actual Day foley through an instrumented Web Audio graph.
// This complements sample-level checks and the Chromium acceptance run.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let contexts=0,closedBeds=0,clock=0,caption;
const updates=[],sources=[],events={},prefs=new Map();
const param=()=>({
  cancelScheduledValues(){},setTargetAtTime(value){this.value=value;},setValueAtTime(value){this.value=value;}
});
const node=()=>({connect(next){this.next=next;return next;},disconnect(){this.next=null;}});
class AudioContext {
  constructor(){contexts++;this.state='running';this.currentTime=0;this.sampleRate=44100;this.destination=node();}
  createGain(){return {...node(),gain:param()};}
  createStereoPanner(){return {...node(),pan:param()};}
  createBuffer(channels,length,rate){
    assert.equal(channels,1);assert.equal(rate,this.sampleRate);
    return {copyToChannel(data){assert.equal(data.length,length);this.pcm=data;}};
  }
  createBufferSource(){
    const src={...node(),start(t){assert(this.buffer.pcm.length);this.started=t;},stop(){this.stopped=true;}};
    sources.push(src);return src;
  }
}
const S={map:[],px:21,py:17,day:1,clock:510};
const env={S,AudioContext,AC:null,performance:{now:()=>clock},
  document:{body:{appendChild(el){caption=el;}},hidden:false,createElement:()=>({setAttribute(){}}),
    getElementById(){return null;},addEventListener(type,fn){events[type]=fn;}},
  localStorage:{getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)},
  TechOpsDayFoley:require('./runtime_day_foley.js'),
  TechOpsDayAmbience:{create(context,inlet){assert.equal(context,env.AC);return {
    update(mix){updates.push(mix);},dispose(){inlet.disconnect();closedBeds++;}
  };}}
};
const ctx=vm.createContext(env);
for(const file of ['runtime_day_audio.js','runtime_day_sound.js']){
  vm.runInContext(fs.readFileSync(require.resolve('./'+file),'utf8'),ctx,{filename:file});
}
const sound=env.TechOpsDaySound,audio=env.TechOpsDayAudio;
const tick=()=>{clock+=15;sound.frame(S,false);};
tick();assert.equal(contexts,0);
sound.configure({captions:true});assert(!audio.emit('reverb'));assert.match(caption.textContent,/repeat/);
assert.equal(contexts,0);assert.equal(audio.diagnostics().played,0);
events.pointerdown();tick();assert.equal(contexts,1);assert.equal(updates[0].zone,'lobby');
assert.equal(updates[0].activity,'opening');
tick();assert.equal(sources.length,0);S.px++;tick();tick();assert.equal(sound.diagnostics().steps,1);
assert(sources[0].next.next.pan.value<0);S.px++;tick();assert(sources[1].next.next.pan.value>0);
S.px=34;S.py=7;tick();assert.equal(updates.at(-1).zone,'server');assert.equal(sound.diagnostics().steps,2);
S.py=25;S.clock=725;tick();assert.equal(updates.at(-1).zone,'factory');assert.equal(updates.at(-1).activity,'lunch');
S.room={x:.3};tick();assert.equal(updates.at(-1).zone,'room');
S.room.x+=.04;tick();assert.equal(sound.diagnostics().steps,2);
S.room.x+=.04;tick();assert.equal(sound.diagnostics().steps,3);
S.inDialog=true;S.room.x+=.3;tick();assert.equal(sound.diagnostics().steps,3);
const copy=JSON.stringify(S);
assert(audio.emit('reverb',{action:'probe_return'}));const tone=sources.at(-1);
assert(tone.next.next.pan.value>0);assert(audio.emit('probe',{action:'probe_local'}));
assert(tone.stopped);assert(sources.at(-1).next.next.pan.value<0);
assert.equal(sound.configure({devices:0}).devices,0);
assert(!audio.emit('inspect',{action:'west_print'}));assert.equal(audio.diagnostics().played,2);
assert(!sound.preview('devices'));assert.match(caption.textContent,/Label/);
sound.configure({devices:1.5});assert.equal(sound.settings().devices,1);assert(sound.preview('devices'));
for(let i=0;i<16;i++)assert(audio.emit('inspect'));
assert.equal(sound.diagnostics().voices,12);assert(sound.diagnostics().dropped>=4);
env.document.hidden=true;events.visibilitychange();assert(caption.hidden);
assert.equal(closedBeds,1);assert.equal(sound.diagnostics().cache,0);
assert(sources.every(v=>v.stopped&&!v.next));assert(!audio.emit('probe'));
env.document.hidden=false;events.visibilitychange();tick();assert.equal(contexts,1);
assert(sound.preview('footsteps'));S.paused=true;tick();assert.equal(sound.diagnostics().voices,0);
S.paused=false;tick();sound.frame(S,true);assert.equal(closedBeds,3);
S.nightMode=true;tick();assert(!sound.diagnostics().active);delete S.nightMode;
delete S.paused;assert.equal(sound.diagnostics().failures,0);assert.equal(JSON.stringify(S),copy);
console.log('PASS Day mix, gesture, stereo, movement, signal replay, caption-only mode, voice budget, visibility and teardown');
