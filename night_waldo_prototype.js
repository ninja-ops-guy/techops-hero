/* WALDO-OFFLINE-R1. Review-only adapter; production never imports this file.
 * Reuses the W01 deterministic companion helper. No campaign, storage,
 * network, timer, or reward authority. All numeric tuning is provisional.
 */
(function(root){
  'use strict';
  let enabled=false;
  const bindings=new WeakMap();
  const COST=100,DURATION=30000;
  const IDS=Object.freeze(['waldoGoodDogs','waldoGJ']);
  const PROFILE=Object.freeze({name:'Waldo · mechanics prototype',speed:.95,damage:1});
  const SKILLS=Object.freeze({
    waldoGoodDogs:Object.freeze({name:'Waldo · Good Dogs',actor:'waldo',slot:1,move:'waldo-summon',description:'100 Focus · 30 seconds of simulated time. Confirmed heavy hits can receive a coordinated follow-up from Manchez and Katrin.'}),
    waldoGJ:Object.freeze({name:'Waldo · G & J',actor:'waldo',slot:1,move:'waldo-g-and-j',description:'100 Focus · one target, three choreographed dual-pistol contacts, then return to grappling.'})
  });
  const MOVES=Object.freeze({
    'waldo-grab':Object.freeze({actor:'waldo',damage:0,reach:58,windup:100,recovery:350,visual:'jab'}),
    'waldo-summon':Object.freeze({actor:'waldo',damage:0,reach:0,windup:0,recovery:300,contacts:Object.freeze([]),focus:COST,visual:'block'}),
    'waldo-g-and-j':Object.freeze({actor:'waldo',damage:12,reach:300,windup:110,recovery:650,contacts:Object.freeze([110,230,350]),focus:COST,ranged:true,visual:'jab'})
  });
  const bound=(v,a,b)=>Math.max(a,Math.min(b,v));
  const game=()=>typeof S!=='undefined'?S:root.S;
  const valid=id=>IDS.includes(id);
  function enableOffline(){
    // A production URL cannot accidentally enable the prototype.
    if(root.location&&root.location.protocol!=='file:'&&
      !['localhost','127.0.0.1','[::1]'].includes(root.location.hostname))return false;
    enabled=true;return true;
  }
  function active(n){
    const b=n&&bindings.get(n),lab=n?._combatLab;
    return !!(enabled&&b&&b.lab===lab&&n===game()?.nightMode&&
      root.TechOpsCombatLab?.owns(n)&&lab.actor==='waldo'&&!lab.done&&n.hp>0&&
      lab.preselectedSpecial===b.id&&lab.equipped?.['waldo:1']===b.id&&
      !Object.hasOwn(lab.equipped,'waldo:2'));
  }
  function bind(n,id){
    if(!enabled||!valid(id)||n!==game()?.nightMode||!root.TechOpsCombatLab?.owns(n)||n._combatLab.actor!=='waldo')return false;
    const lab=n._combatLab,previous=bindings.get(n);
    if(previous?.lab===lab&&previous.id!==id)return false;
    if(lab.preselectedSpecial!==undefined&&lab.preselectedSpecial!==id)return false;
    if(!Object.hasOwn(lab,'preselectedSpecial'))Object.defineProperty(lab,'preselectedSpecial',{value:id,enumerable:true,writable:false,configurable:false});
    const descriptor=Object.getOwnPropertyDescriptor(lab,'equipped');
    if(descriptor&&!descriptor.configurable){
      if(lab.equipped?.['waldo:1']!==id||Object.keys(lab.equipped).length!==1)return false;
    }else Object.defineProperty(lab,'equipped',{value:Object.freeze({'waldo:1':id}),enumerable:true,writable:false,configurable:false});
    bindings.set(n,{lab,id});return true;
  }
  function selected(n,slot){return active(n)&&slot===1?[bindings.get(n).id,SKILLS[bindings.get(n).id]]:null;}
  function has(n,id){return active(n)&&bindings.get(n).id===id;}
  function clear(c){if(!c)return;delete c.waldoUntil;delete c.waldoPending;delete c.waldoIntent;delete c.waldoDogs;}
  function cleanup(n){clear(n?._nightCombat);}
  function interrupted(n){const c=n?._nightCombat;if(c){delete c.waldoPending;delete c.waldoIntent;}}
  function dogsActive(c){return !!c&&Number.isFinite(c.waldoUntil)&&c.time<c.waldoUntil;}
  function activate(n,id,focus){
    if(!has(n,id)||!Number.isFinite(focus)||focus<COST)return false;
    const c=n._nightCombat;
    if(!c||dogsActive(c))return false;
    if(id==='waldoGoodDogs'){c.waldoUntil=c.time+DURATION;c.waldoPending=null;}
    return true;
  }
  function position(n,a){
    const c=n._nightCombat;
    if(!active(n)||!dogsActive(c)||a.action!=='kick')return false;
    // W01 roles: high launch -> Manchez, forward/aerial -> Katrin,
    // low sweep/slam -> both dogs, one combined damage event.
    const dogs=a.kind==='sweep'||a.kind==='air-slam'?['manchez','katrin']:a.kind==='rising-kick'?['manchez']:['katrin'];
    c.waldoIntent={attack:a,face:a.face,dogs,until:c.time+a.duration};return true;
  }
  function confirm(n,a,e,id){
    const c=n._nightCombat;
    if(!active(n)||!dogsActive(c)||!a.connected||a.action!=='kick'||a.waldoConfirmed||
      c.waldoIntent?.attack!==a||!Number.isInteger(id)||!e.alive||!n.enemies.includes(e))return false;
    a.waldoConfirmed=true;
    // Preserve one pending contact instead of overwriting it with a new hit.
    if(c.waldoPending)return false;
    c.waldoPending={id,target:e,at:c.time+180,expires:c.time+700,dogs:[...c.waldoIntent.dogs],face:a.face};return true;
  }
  function clearPath(n,from,to,y){
    const lo=Math.min(from,to),hi=Math.max(from,to);
    return !(n.platforms||[]).some(b=>y>=b.y&&y<=b.y+(b.h||12)&&b.x+b.w>lo&&b.x<hi);
  }
  function update(n,dt,lookup){
    const c=n._nightCombat;
    if(!active(n)||!dogsActive(c)){clear(c);return;}
    if(c.waldoPending){const p=c.waldoPending,e=lookup(p.id);if(e!==p.target||!e?.alive||!n.enemies.includes(e))delete c.waldoPending;}
    const x=n.x+n.w/2,feet=n.y+n.h,face=n.face||1;
    if(!c.waldoDogs)c.waldoDogs={manchez:{x:bound(x-face*32,12,1788),y:feet},katrin:{x:bound(x+face*32,12,1788),y:feet}};
    const distance=440*bound(Number.isFinite(dt)?dt:0,0,.05),p=c.waldoPending,target=p&&lookup(p.id);
    for(const [i,name] of ['manchez','katrin'].entries()){
      const d=c.waldoDogs[name];let goal=x+(i?1:-1)*face*42;
      if(c.waldoIntent?.dogs.includes(name))goal=x+c.waldoIntent.face*(i?70:52);
      if(target?.alive&&p.dogs.includes(name))goal=target.x+target.w/2-p.face*(i?12:18);
      goal=bound(goal,12,1788);const next=d.x+bound(goal-d.x,-distance,distance);
      if(clearPath(n,d.x,next,d.y-8))d.x=next;
      // Provisional floor-level motion; never snap to an airborne target.
      if(n.onGround)d.y+=bound(feet-d.y,-distance,distance);
    }
    if(c.waldoIntent&&c.time>=c.waldoIntent.until)delete c.waldoIntent;
    if(c.waldoPending&&c.time>c.waldoPending.expires)delete c.waldoPending;
  }
  function take(n,eligible){
    const c=n._nightCombat,p=c?.waldoPending;
    if(!active(n)||!dogsActive(c)){clear(c);return null;}
    if(!p||c.time<p.at)return null;
    if(c.time>p.expires){delete c.waldoPending;return null;}
    if(!eligible(p))return null;
    delete c.waldoPending;return p;
  }
  function inReach(n,p,e){return !!e?.alive&&e===p.target&&p.dogs.every(name=>{
    const d=n._nightCombat.waldoDogs?.[name];
    return d&&Math.abs(d.x-e.x-e.w/2)<=48&&Math.abs(d.y-e.y-e.h)<=55&&clearPath(n,d.x,e.x+e.w/2,e.y+e.h-8);
  });}
  function animation(n){
    if(!active(n))return null;
    const c=n._nightCombat||{},a=c.attack,time=c.time||0,age=a?Math.max(0,time-a.at):0;
    let phase='ready',weapons=[];
    if(a?.kind==='waldo-g-and-j'){
      phase=age<110?'draw':age<230?'G contact':age<350?'J contact':age<410?'dual finish':'holster';
      weapons=age>=40&&age<590?['G','J']:[];
    }else if(a?.kind==='waldo-grab')phase=age<100?'grapple reach':a.finished?'miss recovery':'hold';
    else if(c.grab)phase='hold · aim to throw';
    else if(a?.kind==='waldo-summon')phase='call companions';
    else if(a)phase=age<(a.windup||0)?'anticipation':'follow through';
    return {phase,weapons,age,dogsRemaining:dogsActive(c)?c.waldoUntil-time:0,
      dogs:Object.entries(c.waldoDogs||{}).map(([id,d])=>({id,x:d.x,y:d.y})),
      pending:c.waldoPending?{dogs:[...c.waldoPending.dogs],at:c.waldoPending.at}:null};
  }
  function characterMoves(n,back){
    const entry=selected(n,1);if(!entry)return false;
    const lab=n._combatLab;
    root.dlg('WALDO · LOCKED LOADOUT',entry[1].description+'<br><br>H / Special 1. Special 2 is unused. Light or Grab reaches for a grapple; aim a direction to throw. Kick is the heavy attack. Leave the lab to choose the other special.',[
      {t:'Back',f:()=>n===game()?.nightMode&&n._combatLab===lab&&back?.()}
    ]);return true;
  }
  const api={get enabled(){return enabled;},enableOffline,active,bind,selected,has,cleanup,interrupted,
    COST,DURATION,IDS,SKILLS,MOVES,PROFILE,valid,activate,dogsActive,position,confirm,update,take,inReach,clearPath,animation,characterMoves};
  root.TechOpsWaldoPrototype=Object.freeze(api);
  if(typeof module==='object')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
