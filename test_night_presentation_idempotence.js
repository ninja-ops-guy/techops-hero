"use strict";
// Execute the current repository's real Night presentation/input modules.
// The DOM model counts writes; real browser mutation integration is retained
// separately as qualification evidence. No timers, saves or game progress run.
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const files=['night_combat_input.js','night_mobile_visual_cohesion.js'];

function fixture(directory){
  const nodes=new Map(),writes=[],observers=[],pending=new Map();let owns=true,home=false,interactions=0,attacks=0;
  const dataName=k=>'data-'+String(k).replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
  function mutation(target,type,name,oldValue){
    writes.push({id:target.id,type,name,oldValue});
    for(const observer of observers)for(const [element,options]of observer.targets){
      if(target!==element)continue;
      if(type==='attributes'&&options.attributes&&(!options.attributeFilter||options.attributeFilter.includes(name))||type==='childList'&&options.childList){
        const records=pending.get(observer)||[];records.push({target,type,attributeName:name,oldValue});pending.set(observer,records);
      }
    }
  }
  function element(tag='div'){
    const attributes=new Map(),listeners=new Map(),children=[];let id='',text='';
    const el={tagName:tag.toUpperCase(),children,style:{},listeners,hidden:false,disabled:false,
      appendChild(child){children.push(child);child.parentNode=el;if(child.id)nodes.set(child.id,child);mutation(el,'childList');return child;},
      removeChild(child){const i=children.indexOf(child);if(i>=0)children.splice(i,1);if(child.id)nodes.delete(child.id);child.parentNode=null;mutation(el,'childList');return child;},
      getAttribute(name){return attributes.has(name)?attributes.get(name):null;},
      setAttribute(name,value){const old=attributes.has(name)?attributes.get(name):null;attributes.set(name,String(value));mutation(el,'attributes',name,old);},
      removeAttribute(name){if(attributes.has(name)){const old=attributes.get(name);attributes.delete(name);mutation(el,'attributes',name,old);}},
      addEventListener(type,callback){const list=listeners.get(type)||[];list.push(callback);listeners.set(type,list);},
      dispatch(type,extra={}){for(const fn of listeners.get(type)||[])fn({type,detail:0,button:0,preventDefault(){},stopImmediatePropagation(){},...extra});},
      closest(){return null;}
    };
    Object.defineProperty(el,'id',{get:()=>id,set:value=>{if(id)nodes.delete(id);id=String(value);if(id)nodes.set(id,el);}});
    Object.defineProperty(el,'textContent',{get:()=>text,set:value=>{text=String(value);mutation(el,'childList');}});
    el.dataset=new Proxy({}, {get:(_,key)=>attributes.has(dataName(key))?attributes.get(dataName(key)):undefined,set:(_,key,value)=>{el.setAttribute(dataName(key),value);return true;},deleteProperty:(_,key)=>{el.removeAttribute(dataName(key));return true;}});
    const classes=new Set();el.classList={contains:name=>classes.has(name),toggle(name,force){const desired=force===undefined?!classes.has(name):!!force;if(desired===classes.has(name))return desired;if(desired)classes.add(name);else classes.delete(name);el.setAttribute('class',[...classes].join(' '));return desired;},add(name){this.toggle(name,true);},remove(name){this.toggle(name,false);}};
    return el;
  }
  const body=element('body'),head=element('head');
  for(const id of ['v55-nmbtns','toast','tb-interact']){const el=element(id==='tb-interact'?'button':'div');el.id=id;body.appendChild(el);}
  const document={body,head,documentElement:body,hidden:false,getElementById:id=>nodes.get(id)||null,createElement:element,querySelectorAll:()=>[],addEventListener(){}};
  function MutationObserver(callback){this.callback=callback;this.targets=[];this.observe=(target,options)=>this.targets.push([target,options]);observers.push(this);}
  const NM={x:100,hp:100,face:1,enemies:[],_nightCombat:{dash:null}},S={nightMode:NM,inDialog:false,inBattle:false,paused:false,gameOver:false};
  const root={console,Date,document,MutationObserver,S,NM,keys:{},joy:{},addEventListener(){},performance:{now:()=>1000},interact(){interactions++;},
    TechOpsNightCombat:{RULES:{doubleTap:250},active:()=>owns,normalizeInput:()=>({}),attack(){attacks++;return true;},dash(){return true;},jumpCancel(){}},
    TechOpsNightRuntime:{blocked:()=>false,atHome:()=>home}};
  root.globalThis=root;vm.createContext(root);
  for(const name of files)vm.runInContext(fs.readFileSync(path.join(directory,name),'utf8'),root,{filename:name});
  function flush(){let rounds=0;while(pending.size){assert.ok(++rounds<20,'Mutation callbacks did not settle');const batch=[...pending];pending.clear();for(const [observer,records]of batch)observer.callback(records);}}
  flush();writes.length=0;
  return {root,nodes,writes,flush,owner:value=>{owns=value;},home:value=>{home=value;},interactions:()=>interactions,attacks:()=>attacks};
}
function steady(f,count=120){f.writes.length=0;const state=JSON.stringify(f.root.S);for(let i=0;i<count;i++){f.root.TechOpsNightInput.sync();f.flush();}assert.equal(JSON.stringify(f.root.S),state,'Presentation-only steady sync changed gameplay state');return {calls:count,stylesheetWrites:f.writes.filter(x=>x.id==='night-mobile-visual-cohesion-style'&&x.type==='childList').length,inputModeWrites:f.writes.filter(x=>x.id==='v55-nmbtns'&&x.name==='data-night-combat-input').length,punchTextWrites:f.writes.filter(x=>x.id==='tb-interact'&&x.type==='childList').length};}

const proposed=fixture(process.cwd()),nextSteady=steady(proposed);
assert.equal(nextSteady.stylesheetWrites,0,'Steady Night input must not rewrite identical CSS');
assert.equal(nextSteady.inputModeWrites,0,'Steady Night input must not rewrite its identical mode attribute');
assert.equal(nextSteady.punchTextWrites,0,'Steady Night input must retain its identical context label');
const tests=['steady presentation avoids redundant CSS, mode and label writes'];
const {root,nodes,flush,writes}=proposed,api=root.TechOpsNightInput,cohesion=root.TechOpsNightMobileVisualCohesion,box=nodes.get('v55-nmbtns'),punch=nodes.get('tb-interact');
const originalButton=punch,listenerCount=punch.listeners.get('pointerdown').length;
root.S.inDialog=true;api.sync();flush();assert.equal(box.dataset.nightCombatInput,'paused');assert.equal(nodes.get('night-input-kick').disabled,true);
root.S.inDialog=false;api.sync();flush();assert.equal(box.dataset.nightCombatInput,'active');assert.equal(nodes.get('night-input-kick').disabled,false);tests.push('active/paused changes still update mode and button enablement');
proposed.owner(false);api.sync();flush();assert.equal(box.dataset.nightCombatInput,undefined);assert.equal(root.document.body.classList.contains('night-mobile-cohesion'),false);
proposed.owner(true);api.sync();flush();assert.equal(box.dataset.nightCombatInput,'active');assert.equal(root.document.body.classList.contains('night-mobile-cohesion'),true);tests.push('ownership loss/remount removes and restores the observed mode attribute and body class');
root.NM.x=500;api.sync();flush();assert.equal(punch.textContent,'PUNCH');assert.equal(punch.getAttribute('aria-label'),'Directional punch');punch.dispatch('pointerdown');assert.equal(proposed.attacks(),1);assert.equal(proposed.interactions(),0);
root.NM.x=100;api.sync();flush();assert.equal(punch.textContent,'A');assert.equal(punch.getAttribute('aria-label'),'Open Charger routes');punch.dispatch('pointerdown');assert.equal(proposed.interactions(),1);
proposed.home(true);api.sync();flush();assert.equal(punch.textContent,'A');assert.equal(punch.getAttribute('aria-label'),"Enter Mike's house");assert.equal(nodes.get('tb-interact'),originalButton);assert.equal(punch.listeners.get('pointerdown').length,listenerCount);tests.push('real context changes update labels/ARIA while preserving button identity, handlers and input dispatch');
let style=nodes.get('night-mobile-visual-cohesion-style');const css=style.textContent;writes.length=0;for(let i=0;i<5;i++)cohesion.sync();flush();assert.equal(writes.filter(x=>x.id===style.id&&x.type==='childList').length,0);
style.textContent='broken stylesheet';writes.length=0;cohesion.installStyle();assert.equal(style.textContent,css);assert.equal(writes.filter(x=>x.id===style.id&&x.type==='childList').length,1);tests.push('unchanged direct sync is idempotent; externally changed stylesheet is repaired');
root.document.head.removeChild(style);cohesion.installStyle();style=nodes.get('night-mobile-visual-cohesion-style');assert.ok(style);assert.equal(style.textContent,css);tests.push('removed stylesheet is recreated with the canonical CSS');
nodes.get('toast').textContent='SPACE / JUMP';flush();assert.equal(nodes.get('toast').textContent,'Double-tap ←/→: DASH · Then ATTACK: GRAB · ↑/↓ AIM · JUMP to follow');tests.push('observed tutorial changes still normalize and callbacks settle');
console.log('Night presentation idempotence, transitions, input dispatch and repair: PASS ('+tests.length+' behavioral groups)');
