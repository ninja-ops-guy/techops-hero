'use strict';
// In-process shell smoke tests. This DOM/canvas stub does NOT qualify a browser
// layout, pointer implementation, artwork or physical device.
const {test}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(process.env.WALDO_DEMO||path.join(__dirname,'../Waldo-Combat-Lab-Offline.html'),'utf8');
function fixture(){
  const elements=[],byId=new Map(),listeners={},frames=[];let now=1000;
  const context=new Proxy({}, {get:(o,k)=>k in o?o[k]:(...args)=>undefined,set:(o,k,v)=>(o[k]=v,true)});
  class Element{
    constructor(tag,attrs=''){
      this.tagName=tag;this.dataset={};this.style={};this.children=[];this.disabled=/\bdisabled\b/.test(attrs);this.hidden=/\bhidden\b/.test(attrs);this.textContent='';this.value='';
      for(const m of attrs.matchAll(/([\w-]+)="([^"]*)"/g)){this[m[1]]=m[2];if(m[1].startsWith('data-'))this.dataset[m[1].slice(5)]=m[2];}
      if(this.id)byId.set(this.id,this);elements.push(this);
    }
    setAttribute(k,v){this[k]=v;}append(x){this.children.push(x);}replaceChildren(){this.children=[];}closest(){return null;}
    setPointerCapture(){}addEventListener(){}getContext(){return context;}
  }
  for(const m of html.matchAll(/<(button|select|canvas|span|strong|b|i|p|div|h2|pre)\b([^>]*)>/g))new Element(m[1],m[2]);
  byId.get('mode').value='training';byId.get('opponent').value='guard';
  byId.get('arena').width=960;byId.get('arena').height=500;
  const document={hidden:false,getElementById:id=>byId.get(id)||null,createElement:tag=>new Element(tag),addEventListener(){},
    querySelectorAll:selector=>elements.filter(e=>selector.split(',').some(s=>s==='[data-action]'?!!e.dataset.action:s==='[data-key]'?!!e.dataset.key:false))};
  const r={console,document,location:{protocol:'file:',hostname:''},structuredClone,performance:{now:()=>now},matchMedia:()=>({matches:false}),
    requestAnimationFrame:f=>{frames.push(f);return frames.length;},addEventListener:(type,f)=>{(listeners[type]??=[]).push(f);},
    fetch(){throw Error('Network called');},WebSocket:class{constructor(){throw Error('Socket called');}},
    setTimeout(){throw Error('Unexpected wall-clock timer');},setInterval(){throw Error('Unexpected timer');}};
  Object.defineProperty(r,'localStorage',{get(){throw Error('Browser storage touched');}});
  r.window=r;r.globalThis=r;const ctx=vm.createContext(r);
  for(const [i,m] of Array.from(html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)).entries())vm.runInContext(m[1],ctx,{filename:'embedded-'+i+'.js'});
  const f={r,el:id=>byId.get(id),action:action=>elements.find(e=>e.dataset.action===action),
    click(el){if(typeof el==='string')el=byId.get(el);assert(el&&!el.disabled,'enabled control');el.onclick?.();},
    advance(ms){for(let left=ms;left>0;){const dt=Math.min(left,10);now+=dt;assert.equal(frames.length,1,'one simulation loop');frames.shift()(now);left-=dt;}},
    choose(id='dogs',mode='training'){f.click(id);byId.get('mode').value=mode;f.click('start');f.advance(20);},
    get n(){return r.NM;},get c(){return r.NM._nightCombat;},
    key(code,down){const event={code,repeat:false,target:{closest:()=>null},preventDefault(){},stopImmediatePropagation(){this.stopped=true;}};for(const listener of listeners[down?'keydown':'keyup']||[]){listener(event);if(event.stopped)break;}}
  };f.advance(20);return f;
}
test('single-file shell loads embedded exact services with no campaign, network, storage or extra timers',()=>{
  const f=fixture();assert.equal(f.el('start').disabled,true);assert.equal(f.r.TechOpsWaldoPrototype.enabled,true);
  assert.equal(f.r.NM._combatLab,undefined);assert.equal(f.el('special2').disabled,true);
  assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/<script[^>]+src=/);
});
test('shell selection, focus refill and dogs use the real input and original Night step',()=>{
  const f=fixture();f.choose();assert.equal(f.n._combatLab.preselectedSpecial,'waldoGoodDogs');
  assert.equal(f.el('guns').disabled,true);f.click('fill');f.click(f.action('special1'));f.advance(400);
  assert.equal(f.c.focus,0);assert(f.c.waldoUntil>f.c.time);assert.equal(Object.keys(f.c.waldoDogs).length,2);
  f.key('KeyS',true);f.click(f.action('kick'));f.advance(1100);f.key('KeyS',false);
  assert.equal(f.c.events.filter(e=>e.type==='waldo-assist').length,1);
  assert.equal(f.n.enemies[0].hp,99976);
});
test('shell pause and hidden-page suspension freeze the actual physics and companion clock',()=>{
  const f=fixture();f.choose();f.click('fill');f.click(f.action('special1'));f.advance(400);f.click('pause');
  const before=JSON.stringify(f.n);f.advance(700);assert.equal(JSON.stringify(f.n),before);
  f.click('pause');f.r.document.hidden=true;f.advance(700);assert.equal(JSON.stringify(f.n),before);
});
test('shell G & J performs exactly three contacts and returns to the same grappler',()=>{
  const f=fixture();f.choose('guns');f.click('fill');f.click(f.action('special1'));f.advance(1100);
  assert.equal(f.n.enemies[0].hp,99964);assert.equal(f.c.focus,0);assert.equal(f.c.attack,null);
  assert.equal(f.c.events.filter(e=>e.type==='waldo-g-and-j').length,3);assert.equal(f.c.waldoDogs,undefined);
});
test('shell reset and exit retain only the chosen session loadout and restore the fixture',()=>{
  const f=fixture(),before=JSON.stringify(f.n),meta=JSON.stringify(f.r.S.meta);f.choose();f.click('fill');f.click(f.action('special1'));f.advance(400);
  f.click('reset');f.advance(20);assert.equal(f.c.waldoDogs,undefined);assert.equal(f.n._combatLab.preselectedSpecial,'waldoGoodDogs');
  f.click('leave');assert.equal(JSON.stringify(f.n),before);assert.equal(JSON.stringify(f.r.S.meta),meta);
});
test('shell rendering is read-only and AI Arena uses the original opponent/physics loop',()=>{
  const f=fixture();f.choose('guns','arena');const before=JSON.stringify(f.n);
  f.r.WaldoOfflineReview.render();assert.equal(JSON.stringify(f.n),before);
  assert.equal(f.el('fill').disabled,true);const x=f.n.enemies[0].x;f.advance(600);assert(f.n.enemies[0].x<x,'original AI closes the distance');
  assert.equal(f.r.S.clock,1080);assert.equal(f.n.cash,125);assert.equal(f.n.kills,2);
});
