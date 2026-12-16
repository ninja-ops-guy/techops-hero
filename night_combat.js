/* Contextual street combat. The existing Night loop calls this service once per
 * step; it owns no timer, input listener, renderer wrapper or campaign state. */
(function(root){
  'use strict';
  const RULES=Object.freeze({beatMin:260,beatMax:500,chainLife:900,windup:70,recovery:230,buffer:65,grabLife:1600,stun:240,maxAirHits:3,grabReach:58,doubleTap:260,dashGrabWindow:340,followVertical:155});
  let nextEnemyId=0;
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  function active(n){return !!n&&Array.isArray(n.enemies)&&typeof n.district==='string'&&!n._v736&&!n._sector04&&n.district!=='waldo';}
  function actor(n){
    const s=typeof S!=='undefined'?S:root.S,linked=root.TechOpsLinked;
    const expedition=root.TechOpsLivingWorldRuntime;
    if(active(n)&&s&&s.nightMode===n&&n._combatLab&&root.TechOpsCombatLab?.ROSTER[n._combatLab.actor])return n._combatLab.actor;
    if(active(n)&&!n.drive&&s&&s.nightMode===n&&expedition&&['mike','k','iona','felicia'].includes(expedition.viewpoint(n)))return expedition.viewpoint(n);
    if(!active(n)||n.drive||!s||s.nightMode!==n||!linked)return 'mike';
    const op=linked.mission(),id=s.meta&&s.meta.seeWorldLink;
    return op&&op.actor==='iona'&&op.district===n.district&&id&&op.runId===id.runId&&op.profileId===id.profileId&&linked.health().selected?'iona':'mike';
  }
  function state(n){return n._nightCombat||(n._nightCombat={time:0,attack:null,grab:null,stunUntil:0,lastInput:-10000,lastHit:-10000,stage:0,hits:0,beat:false,events:[],fx:[],serial:0});}
  // Transient motion belongs to the same simulation clock as the attack.
  // A fresh encounter, reset or checkpoint cannot inherit an old trajectory.
  const motions=new WeakMap();
  function startMotion(c,kind,duration,face){motions.set(c,{kind,at:c.time,duration,face:face||1});}
  function currentMotion(n,c){
    const m=motions.get(c);
    if(!m||c.time-m.at>=m.duration)return null;
    if(m.kind==='landing'&&!n.onGround||m.kind==='dive'&&n.vy<0||m.kind==='pursuit'&&n.jumps>1)return null;
    return m;
  }
  function motion(n){
    if(!active(n)||n.drive)return null;
    const c=n._nightCombat,m=currentMotion(n,c);
    return m?{...m,age:c.time-m.at}:null;
  }
  function landed(n,speed){
    if(!active(n))return;
    const c=n._nightCombat;
    if(!c)return;
    motions.delete(c);
    if(speed>=3&&!c.grab&&c.stunUntil<=c.time&&n.dashT<=0)startMotion(c,'landing',140,n.face);
  }
  function enemy(e){return e._nightCombat||(e._nightCombat={id:++nextEnemyId,stunUntil:0,air:false,airHits:0,recoverUntil:0,vx:0,vy:0,flightHits:[],held:false});}
  function sound(id){try{if(!root.TechOpsCombatAudio&&typeof root.sfx==='function')root.sfx(id);}catch(_){/* Cosmetic audio cannot abort a hit or reward. */}}
  function inputBlocked(){const s=typeof S!=='undefined'?S:root.S;return !!(s&&(s.inDialog||s.inBattle||s.paused||s.gameOver)||root.document&&root.document.hidden||root.TechOpsNightRuntime&&root.TechOpsNightRuntime.blocked());}
  function wallClock(){return root.performance?root.performance.now():Date.now();}
  function say(n,text){n.msg=text;n.msgT=wallClock()+1000;}
  function event(n,type,e,extra){const c=state(n),r=Object.assign({id:++c.serial,type,time:c.time,targetId:e?enemy(e).id:null,x:e?e.x+e.w/2:n.x+n.w/2,y:e?e.y+e.h/2:n.y},extra||{});c.events.push(r);if(c.events.length>32)c.events.shift();c.fx.push(r);if(c.fx.length>24)c.fx.shift();root.__nightCombatEvent=r;if(root.TechOpsCombatLab?.onCombatEvent)root.TechOpsCombatLab.onCombatEvent(n,r);try{if(root.TechOpsCombatAudio){const map={uppercut:'launcher',low:'jab',kick:'launcher','rising-kick':'launcher',sweep:'cross','air-kick':'air','air-slam':'slam','air-down':'air','bicycle-kick':'air','grab-miss':'whiff','felicia-heavy':'cross','felicia-rise':'launcher','felicia-cartwheel':'kick','felicia-cinder':'slam','felicia-hook':'jab'};root.TechOpsCombatAudio.emit(n,map[type]?Object.assign({},r,{type:map[type]}):r);}}catch(_){}return r;}
  // Capture joystick state when the action is pressed, not only inside v55's
  // temporary joystick-to-keys frame bridge. Never mutate the caller's keys.
  function normalizeInput(k={},j={}){
    const left=!!(k.arrowleft||k.a||j.x<-.3),right=!!(k.arrowright||k.d||j.x>.3);
    const up=!!(k.arrowup||k.w||j.y<-.4),down=!!(k.arrowdown||k.s||j.y>.4);
    return Object.assign({},k,{a:left&&!right,d:right&&!left,w:up&&!down,s:down&&!up,
      arrowleft:left&&!right,arrowright:right&&!left,arrowup:up&&!down,arrowdown:down&&!up});
  }
  function readInput(k){
    if(root.TechOpsNightInput)return root.TechOpsNightInput.snapshot(k);
    const j=typeof joy!=='undefined'?joy:(root.joy||{});
    return normalizeInput(k||{},j);
  }
  function direction(k){return k.arrowup||k.w?'up':k.arrowdown||k.s?'down':k.arrowleft||k.a?'left':k.arrowright||k.d?'right':null;}
  function faceInput(n,k){if(k.arrowleft||k.a)n.face=-1;else if(k.arrowright||k.d)n.face=1;}
  const MOVES=Object.freeze({
    'felicia-heavy':Object.freeze({actor:'felicia',damage:22,reach:250,windup:110,recovery:360,rig:true,projectile:true,visual:'cross'}),
    'felicia-hook':Object.freeze({actor:'felicia',damage:6,reach:340,windup:100,recovery:920,rig:true,hook:true,visual:'cross'}),
    'felicia-rise':Object.freeze({actor:'felicia',damage:26,reach:116,vertical:150,windup:110,recovery:330,rig:true,ranged:true,launch:true,vx:.9,vy:-9.8,visual:'uppercut'}),
    'felicia-cinder':Object.freeze({actor:'felicia',damage:24,reach:300,windup:125,recovery:430,rig:true,projectile:true,incendiary:true,visual:'sweep'}),
    'felicia-cartwheel':Object.freeze({actor:'felicia',damage:18,reach:88,windup:120,recovery:360,cartwheel:true,visual:'kick'}),
    'felicia-notes':Object.freeze({actor:'felicia',damage:9,reach:420,windup:100,recovery:580,contacts:Object.freeze([100,230,360]),focus:35,notes:true,visual:'cross'}),
    'felicia-missile':Object.freeze({actor:'felicia',damage:52,reach:550,windup:900,recovery:1120,focus:70,missile:true,groundOnly:true,visual:'jab'}),
    'mike-breaker':Object.freeze({actor:'mike',damage:32,reach:105,windup:170,recovery:500,launch:true,vx:1.3,vy:-9.8,focus:30,groundOnly:true,visual:'uppercut'}),
    'mike-sweep':Object.freeze({actor:'mike',damage:26,reach:115,windup:140,recovery:450,low:true,knockdown:true,focus:35,groundOnly:true,visual:'sweep'}),
    'k-rise':Object.freeze({actor:'k',damage:24,reach:110,windup:100,recovery:390,launch:true,vx:1,vy:-10,focus:30,groundOnly:true,visual:'uppercut'}),
    'k-descent':Object.freeze({actor:'k',damage:30,reach:110,windup:110,recovery:440,slam:true,knockdown:true,downward:true,focus:40,playerAirOnly:true,visual:'air-slam'}),
    'iona-flurry':Object.freeze({actor:'iona',damage:7,reach:135,windup:80,recovery:410,contacts:Object.freeze([80,150,220]),focus:30,visual:'cross'}),
    'iona-burst':Object.freeze({actor:'iona',damage:7,reach:380,windup:100,recovery:530,contacts:Object.freeze([100,190,280]),focus:50,ranged:true,visual:'jab'}),
    'felicia-sweep':Object.freeze({actor:'felicia',damage:18,reach:125,windup:100,recovery:340,low:true,knockdown:true,focus:25,groundOnly:true,evade:8,visual:'sweep'}),
    'felicia-precision':Object.freeze({actor:'felicia',damage:28,reach:140,windup:80,recovery:330,focus:40,visual:'kick'}),
    jab:Object.freeze({damage:14,reach:76,windup:70,recovery:230}),
    cross:Object.freeze({damage:18,reach:76,windup:70,recovery:230}),
    launcher:Object.freeze({damage:24,reach:80,windup:70,recovery:230,launch:true,vx:1.4,vy:-9.6}),
    uppercut:Object.freeze({damage:20,reach:82,windup:80,recovery:270,launch:true,vx:.9,vy:-9.8}),
    low:Object.freeze({damage:12,reach:76,windup:65,recovery:210,low:true}),
    kick:Object.freeze({damage:22,reach:104,windup:100,recovery:300,launch:true,vx:1.8,vy:-8.8}),
    'rising-kick':Object.freeze({damage:26,reach:94,windup:110,recovery:320,launch:true,vx:1,vy:-10.2}),
    sweep:Object.freeze({damage:16,reach:96,windup:90,recovery:300,low:true,knockdown:true}),
    air:Object.freeze({damage:14,reach:112,windup:70,recovery:230}),
    'air-kick':Object.freeze({damage:18,reach:102,windup:70,recovery:230}),
    'air-slam':Object.freeze({damage:22,reach:98,windup:85,recovery:260,slam:true}),
    'air-down':Object.freeze({damage:12,reach:96,windup:50,recovery:180,downward:true,visual:'air-slam'}),
    'bicycle-kick':Object.freeze({damage:6,reach:108,windup:75,recovery:340,contacts:Object.freeze([75,145,215]),airOnly:true,actor:'iona',visual:'air-kick'})
  });
  function target(n,k,grab,move={}){
    const c=state(n),cx=n.x+n.w/2,face=move.face||n.face||1;
    return (n.enemies||[]).filter(e=>{
      if(!e.alive||e.hp<=0)return false;
      const ec=enemy(e),dx=e.x+e.w/2-cx,feet=(e.y+e.h)-(n.y+n.h);
      if(ec.held||ec.recoverUntil>c.time)return false;
      if(move.onlyEnemy&&e!==move.onlyEnemy||move.airOnly&&!ec.air)return false;
      if(grab){if(e.hover||e.grabbable===false||Math.abs(dx)>=RULES.grabReach||dx*face<=-12||actor(n)==='felicia'&&ec.rigThrowUsed)return false;
        if(n.onGround)return !ec.air&&Math.abs(feet)<=18;
        return ec.air&&!ec.locked&&ec.airHits<RULES.maxAirHits&&Math.abs(feet)<=45;
      }
      if(move.low&&(ec.air||e.hover))return false;
      const follow=!!(c.follow&&c.follow.engaged&&c.follow.enemy===e&&ec.air&&!ec.locked);
      const vertical=move.vertical|| (move.ranged?45:move.downward?130:follow?RULES.followVertical:(move.launch?120:n.onGround?65:92));
      if(move.downward&&feet<-18)return false;
      return Math.abs(feet)<vertical&&dx*face>-10&&Math.abs(dx)<(move.reach||76);
    }).sort((a,b)=>Math.abs(a.x+a.w/2-cx)-Math.abs(b.x+b.w/2-cx))[0]||null;
  }
  // Felicia's rig uses the combat clock and the world's existing update. The
  // renderer receives copies; drawing never advances a cable or projectile.
  function rigMuzzle(n,face){return {x:n.x+n.w/2+face*14,y:n.y+n.h-24};}
  function segmentBox(x0,y0,x1,y1,b,pad=0){
    let lo=0,hi=1;
    for(const [start,delta,min,max] of [[x0,x1-x0,b.x-pad,b.x+b.w+pad],[y0,y1-y0,b.y-pad,b.y+(b.h||12)+pad]]){
      if(Math.abs(delta)<1e-9){if(start<min||start>max)return null;continue;}
      const a=(min-start)/delta,z=(max-start)/delta;
      lo=Math.max(lo,Math.min(a,z));hi=Math.min(hi,Math.max(a,z));
      if(lo>hi)return null;
    }
    return lo>=0&&lo<=1?lo:null;
  }
  function rigObstacle(n,x0,y0,x1,y1,pad=0){
    let hit=null;
    for(const b of n.platforms||[]){
      const t=segmentBox(x0,y0,x1,y1,b,pad);
      if(t!==null&&(!hit||t<hit.t))hit={t,kind:'wall',box:b};
    }
    for(const [t,kind] of [[y1>y0?(430-pad-y0)/(y1-y0):null,'floor'],[x1<x0?(pad-x0)/(x1-x0):null,'edge'],[x1>x0?(1800-pad-x0)/(x1-x0):null,'edge']])
      if(t!==null&&t>=0&&t<=1&&(!hit||t<hit.t))hit={t,kind};
    return hit;
  }
  function rigCollision(n,x0,y0,x1,y1,pad=3){
    let hit=rigObstacle(n,x0,y0,x1,y1,pad);
    for(const e of n.enemies||[]){
      if(!e.alive||e.hp<=0)continue;
      const t=segmentBox(x0,y0,x1,y1,e,pad);
      if(t!==null&&(!hit||t<hit.t))hit={t,kind:'enemy',enemy:e};
    }
    return hit;
  }
  function rigBodyMove(n,body,dx,blockEnemies=false){
    let amount=dx;
    const obstacles=(n.platforms||[]).concat(blockEnemies?(n.enemies||[]).filter(e=>e!==body&&e.alive):[]);
    for(const b of obstacles){
      if(body.y+body.h<=b.y+.01||body.y>=b.y+(b.h||12)-.01)continue;
      if(dx>0){const gap=b.x-body.x-body.w-1;if(gap>=-.01&&gap<amount)amount=Math.max(0,gap);}
      else if(dx<0){const gap=b.x+b.w-body.x+1;if(gap<=.01&&gap>amount)amount=Math.min(0,gap);}
    }
    const next=clamp(body.x+amount,0,1800-body.w),moved=next-body.x;
    body.x=next;return moved;
  }
  function releaseHook(n,reason='release'){
    const c=state(n),h=c.rigHook;if(!h)return;
    const e=h.enemy;
    if(e){
      const ec=enemy(e);ec.hooked=false;
      if(e.alive&&n.enemies.includes(e)){
        ec.stunUntil=c.time+(reason==='release'?300:100);e.kb=0;
        if(ec.air){ec.vy=ec.locked?10:Math.max(1.6,ec.vy||0);ec.vx=0;}
      }
      event(n,'hook-release',e,{reason,fromX:h.startTargetX,toX:e.x});
      if(reason==='release')say(n,'HOOK RELEASE · LIGHT / GRAB / HEAVY');
    }
    h.enemy=null;h.phase='retract';h.retractAt=c.time;
    // Recovery begins at the actual release, not at a guessed flight time.
    if(c.attack===h.attack){h.attack.duration=c.time-h.attack.at+RULES.buffer;h.attack.rigReleased=true;}
  }
  function clearRig(n){
    const c=state(n);
    if(c.rigHook?.enemy)releaseHook(n,'interrupted');
    c.rigHook=null;c.rigProjectiles=[];c.rigRecoil=null;c.rigCartwheel=null;
  }
  function rigContact(n,e,a,value,kind){
    const c=state(n),ec=enemy(e);
    if(!e.alive||ec.held||ec.hooked||ec.recoverUntil>c.time||ec.air&&(ec.locked||ec.airHits>=RULES.maxAirHits))return false;
    const hit=damage(n,e,value,kind);if(!hit)return false;
    a.connected=true;c.hits++;c.stage=a.stage||0;c.beat=!!a.beat;c.lastHit=c.time;
    n.combo=c.hits;n.comboT=wallClock()+RULES.chainLife;gainFocus(n,8);
    if(ec.air){
      ec.airHits++;ec.locked=ec.airHits>=RULES.maxAirHits;ec.vy=ec.locked?10:2;ec.vx=a.face;
      if(ec.locked&&c.follow?.enemy===e)c.follow=null;
    }else{e.kb=a.face*2;ec.stunUntil=c.time+300;}
    return true;
  }
  function fireRig(n,a){
    const c=state(n),move=MOVES[a.kind],m=rigMuzzle(n,a.face);
    event(n,'rig-fire',null,{kind:a.kind,x:m.x,y:m.y,face:a.face});
    if(move.hook){
      c.rigHook={phase:'outbound',x:m.x,y:m.y,face:a.face,travel:0,at:c.time,attack:a,enemy:null,targetId:null};
      say(n,'REFRAIN PULL · REEL INTO RANGE');
      return;
    }
    const incendiary=!!move.incendiary;
    c.rigProjectiles=c.rigProjectiles||[];
    c.rigProjectiles.push({kind:a.kind,x:m.x,y:m.y,previousX:m.x,previousY:m.y,vx:a.face*(incendiary?620:760),vy:incendiary?260:0,face:a.face,travel:0,at:c.time,attack:a});
    if(incendiary){
      c.rigRecoil={at:c.time,duration:150,face:a.face,travel:0};n.vx=0;n.dashT=0;
      if(!n.onGround&&!c.rigAirLiftUsed){c.rigAirLiftUsed=true;n.vy=Math.min(n.vy||0,-2.4);}
      event(n,'rig-recoil',null,{kind:a.kind,face:a.face});
    }
    say(n,incendiary?'CINDER RECOIL':'VIOLIN BREAK');
  }
  function tickHook(n,dt){
    const c=state(n),h=c.rigHook;if(!h)return;
    const m=rigMuzzle(n,h.face),seconds=clamp(dt||0,0,.05);
    if(h.phase==='outbound'){
      const distance=Math.min(1000*seconds,MOVES['felicia-hook'].reach-h.travel),next=h.x+h.face*distance;
      const hit=rigCollision(n,h.x,h.y,next,h.y,2);
      h.travel+=distance;
      if(!hit){h.x=next;if(h.travel>=MOVES['felicia-hook'].reach){event(n,'hook-miss');releaseHook(n,'miss');}return;}
      h.x+=(next-h.x)*hit.t;
      const e=hit.enemy,ec=e&&enemy(e);
      if(!e||e.hover||e.grabbable===false||ec.held||ec.hooked||ec.rigPullUsed||ec.recoverUntil>c.time||ec.air&&(ec.locked||ec.airHits>=RULES.maxAirHits)){
        event(n,'hook-blocked',e,{x:h.x,y:h.y});releaseHook(n,'blocked');return;
      }
      if(!rigContact(n,e,h.attack,MOVES['felicia-hook'].damage,'felicia-hook')){releaseHook(n,'blocked');return;}
      ec.rigPullUsed=true;h.targetId=ec.id;h.enemy=e;h.startTargetX=e.x;h.reelAt=c.time;
      event(n,'hook-catch',e,{x:h.x,y:h.y,fromX:m.x,fromY:m.y});
      if(!e.alive||ec.locked){releaseHook(n,!e.alive?'ko':'air-cap');return;}
      h.phase='reeling';ec.hooked=true;e.kb=0;e.windup=0;ec.vx=0;
      return;
    }
    if(h.phase==='reeling'){
      const e=h.enemy;
      if(!e||!e.alive||!n.enemies.includes(e)||c.attack!==h.attack){releaseHook(n,'interrupted');return;}
      const ec=enemy(e);
      if((e.x+e.w/2-n.x-n.w/2)*h.face<=42){h.x=e.x+e.w/2;h.y=e.y+e.h/2;releaseHook(n);return;}
      const desired=clamp(n.x+n.w/2+h.face*42-e.w/2,0,1800-e.w),delta=desired-e.x;
      const requested=clamp(delta,-880*seconds,880*seconds),moved=rigBodyMove(n,e,requested);
      h.x=e.x+e.w/2;h.y=e.y+e.h/2;ec.stunUntil=c.time+300;
      if(Math.abs(delta)<=Math.abs(requested)+.1){releaseHook(n);return;}
      if(Math.abs(moved-requested)>.01||c.time-h.reelAt>=480){releaseHook(n,'obstructed');return;}
      return;
    }
    const dx=m.x-h.x,dy=m.y-h.y,length=Math.hypot(dx,dy),distance=1500*seconds;
    if(length<=distance||c.time-h.retractAt>240){c.rigHook=null;return;}
    h.x+=dx/length*distance;h.y+=dy/length*distance;
  }
  function cinderImpact(n,p,x,y){
    const c=state(n),radius=40;event(n,'cinder-impact',null,{x,y,radius,face:p.face});
    for(const e of n.enemies||[]){
      const closestX=clamp(x,e.x,e.x+e.w),closestY=clamp(y,e.y,e.y+e.h);
      if(!e.alive||Math.hypot(closestX-x,closestY-y)>radius)continue;
      const obstruction=rigObstacle(n,x,y,e.x+e.w/2,e.y+e.h/2);
      if(obstruction&&obstruction.t>.001&&obstruction.t<.999)continue;
      if(rigContact(n,e,p.attack,MOVES[p.kind].damage,p.kind))enemy(e).rigBurnUntil=c.time+420;
    }
  }
  function tickRig(n,dt){
    const c=state(n),seconds=clamp(dt||0,0,.05);
    if(actor(n)!=='felicia'||n.hp<=0){if(c.rigHook||c.rigProjectiles?.length||c.rigRecoil||c.rigCartwheel)clearRig(n);return;}
    if(n.onGround)c.rigAirLiftUsed=false;
    tickHook(n,seconds);
    c.rigProjectiles=(c.rigProjectiles||[]).filter(p=>{
      p.previousX=p.x;p.previousY=p.y;
      const nextX=p.x+p.vx*seconds,nextY=p.y+p.vy*seconds,hit=rigCollision(n,p.x,p.y,nextX,nextY);
      p.travel+=Math.hypot(nextX-p.x,nextY-p.y);
      if(hit){
        p.x+=(nextX-p.x)*hit.t;p.y+=(nextY-p.y)*hit.t;
        if(MOVES[p.kind].incendiary)cinderImpact(n,p,p.x-(hit.kind==='wall'?p.face*4:0),p.y);
        else if(hit.enemy)rigContact(n,hit.enemy,p.attack,MOVES[p.kind].damage,p.kind);
        else event(n,'rig-impact',null,{kind:p.kind,x:p.x,y:p.y,face:p.face});
        return false;
      }
      p.x=nextX;p.y=nextY;
      return p.travel<MOVES[p.kind].reach&&c.time-p.at<800&&p.x>=0&&p.x<=1800;
    });
    const recoil=c.rigRecoil;
    if(recoil){
      const distance=Math.min(280*seconds,Math.max(0,42-recoil.travel));
      rigBodyMove(n,n,-recoil.face*distance,true);recoil.travel+=distance;n.vx=0;
      if(c.time-recoil.at>=recoil.duration||recoil.travel>=42)c.rigRecoil=null;
    }
    const wheel=c.rigCartwheel;
    if(wheel){
      if(c.attack?.kind!=='felicia-cartwheel'||!n.onGround||c.time-wheel.at>=wheel.duration)c.rigCartwheel=null;
      else{rigBodyMove(n,n,wheel.face*260*seconds,true);n.vx=0;}
    }
  }
  function rig(n){
    if(!active(n)||actor(n)!=='felicia')return null;
    const c=n._nightCombat;if(!c)return {hook:null,projectiles:[],recoil:null,cartwheel:null,impacts:[]};
    const h=c.rigHook,m=h&&rigMuzzle(n,h.face),motionCopy=x=>x?{age:c.time-x.at,duration:x.duration,face:x.face}:null;
    return {hook:h?{phase:h.phase,fromX:m.x,fromY:m.y,x:h.x,y:h.y,face:h.face,targetId:h.targetId}:null,
      projectiles:(c.rigProjectiles||[]).map(p=>({kind:p.kind,x:p.x,y:p.y,previousX:p.previousX,previousY:p.previousY,vx:p.vx,vy:p.vy,face:p.face})),
      recoil:motionCopy(c.rigRecoil),cartwheel:motionCopy(c.rigCartwheel),
      impacts:(c.fx||[]).filter(f=>['cinder-impact','rig-impact','rig-fire','rig-rise'].includes(f.type)).map(f=>({type:f.type,kind:f.kind,x:f.x,y:f.y,age:c.time-f.time,radius:f.radius||0,face:f.face}))};
  }
  function focus(n){return clamp(Number(state(n).focus)||0,0,100);}
  function has(n,id){return !!root.TechOpsNightProgression?.has(n,id);}
  function gainFocus(n,amount){state(n).focus=clamp(focus(n)+amount,0,100);}
  function special(n,slot,k={},buffered=false){
    if(!active(n)||inputBlocked()||n.drive||n.hp<=0||n.block||![1,2].includes(slot))return false;
    const c=state(n);if(c.grab||n.dashT>0||c.stunUntil>c.time)return false;
    if(c.attack){
      const a=c.attack,entry=root.TechOpsNightProgression?.selected(n,slot);
      if(c.time-a.at>=a.duration-RULES.buffer&&!a.buffer&&entry&&has(n,entry[0]))
        a.buffer={specialSlot:slot,keys:Object.assign({},readInput(k)),actor:actor(n),skill:entry[0]};
      return false;
    }
    const entry=root.TechOpsNightProgression?.selected(n,slot);
    if(!entry||!has(n,entry[0])){say(n,'LEARN THIS MOVE · STATS & SKILLS');return false;}
    const move=MOVES[entry[1].move];if(move.groundOnly&&!n.onGround||move.playerAirOnly&&n.onGround){say(n,move.groundOnly?'GROUND MOVE · LAND FIRST':'AIR MOVE · JUMP FIRST');return false;}
    if(focus(n)<move.focus){say(n,'NEED '+move.focus+' FOCUS · LAND ATTACKS');return false;}
    // Failed prerequisites must not consume the slide or gravity window.
    if(c.slide&&!cancelSlide(n))return false;
    if(c.gravity)c.gravity=null;
    faceInput(n,buffered?k:readInput(k));gainFocus(n,-move.focus);c.dash=null;c.lastInput=c.time;
    c.attack={kind:entry[1].move,stage:0,beat:false,at:c.time,hit:false,contactIndex:0,connected:false,launch:!!move.launch,windup:move.windup,duration:Math.max((move.contacts?.at(-1)||move.windup)+45,move.recovery*(root.TechOpsNightProgression?.modifiers(n).recovery||1)),face:n.face||1};
    if(move.missile){const e=target(n,{},false,{face:n.face,reach:move.reach});c.attack.impactX=clamp(e?e.x+e.w/2:n.x+n.w/2+(n.face||1)*220,30,1770);c.attack.impactY=e?e.y+e.h/2:n.y+n.h-17;}
    if(move.evade)n.ifr=Math.max(n.ifr||0,move.evade);n.jabAnim=20;event(n,'special',null,{kind:entry[1].move});say(n,entry[1].name+' · −'+move.focus+' FOCUS');return true;
  }
  function clearChain(n){const c=state(n);c.hits=0;c.stage=0;c.beat=false;c.lastHit=-10000;n.combo=0;}
  function cancel(n){if(!active(n))return;const c=state(n);motions.delete(c);clearRig(n);if(c.grab){const ec=enemy(c.grab.enemy);ec.held=false;ec.stunUntil=c.time+180;}c.grab=null;c.attack=null;c.notes=[];c.dash=null;c.slide=null;c.gravity=null;c.follow=null;n.jabAnim=0;clearChain(n);}
  function dash(n,face){
    if(!active(n)||inputBlocked())return false;
    const c=state(n);if(n.drive||n.hp<=0||n.block||n.dashCD>0||c.grab||c.attack||c.stunUntil>c.time)return false;
    motions.delete(c);
    face=face<0?-1:1;n.face=face;n.dashT=10;n.dashCD=42*(root.TechOpsNightProgression?.modifiers(n).dash||1)*(has(n,'feliciaFootwork')?.85:1);n.ifr=Math.max(n.ifr||0,12);n.vx=face*9.5;
    c.dash={at:c.time,until:c.time+RULES.dashGrabWindow,face,spent:false};event(n,'dash');sound('dash');return true;
  }
  // Slide has no invulnerability and shares dash cooldown. A deliberate jump
  // or attack after startup cancels it; held directions cannot chain slides.
  function slide(n,face){
    if(!active(n)||inputBlocked()||!n.onGround)return false;
    const c=state(n);if(n.drive||n.hp<=0||n.block||n.dashCD>0||c.grab||c.attack||c.slide||c.stunUntil>c.time)return false;
    motions.delete(c);
    face=face<0?-1:1;n.face=face;n.dashCD=48;n.vx=face*7.2;c.dash=null;c.slide={at:c.time,until:c.time+500,face};event(n,'slide');return true;
  }
  function cancelSlide(n){if(!active(n))return false;const c=state(n);if(!c.slide||c.time-c.slide.at<100)return false;c.slide=null;n.vx=Math.max(-4.8,Math.min(4.8,n.vx));event(n,'slide-cancel');return true;}
  // One airborne gravity cancel per jump sequence. No invulnerability or extra
  // jump; it spends dash cooldown and can cancel only a confirmed attack.
  function gravityCancel(n){
    if(!active(n)||inputBlocked()||n.onGround)return false;
    const c=state(n),a=c.attack,move=a&&MOVES[a.kind];
    if(n.drive||n.hp<=0||n.block||n.dashCD>0||c.grab||c.slide||c.gravity||c.gravityUsed||c.stunUntil>c.time)return false;
    if(a&&(!a.connected||(move?.contacts&&!a.finished&&a.contactIndex<move.contacts.length)))return false;
    motions.delete(c);
    if(a){c.attack=null;n.jabAnim=0;}c.dash=null;c.gravityUsed=true;c.gravity={at:c.time,until:c.time+180};n.dashCD=60;n.vy=0;n.vx=clamp(n.vx||0,-3.4,3.4);event(n,'gravity-cancel');say(n,'GRAVITY CANCEL · ATTACK NOW');return true;
  }
  function damage(n,e,value,kind,flags){if(!e.alive||e.hp<=0)return false;value*=root.TechOpsNightProgression?.modifiers(n).damage||1;if(kind==='throw'&&has(n,'mikeGrip'))value*=1.1;if(!n.onGround&&has(n,'kAir'))value*=1.12;const c=state(n),ec=enemy(e);e.hp=Math.max(0,e.hp-Math.round(value));e.hitT=8;e.windup=0;ec.stunUntil=Math.max(ec.stunUntil,c.time+RULES.stun);n.hitStop=Math.max(n.hitStop||0,kind==='throw'||kind==='launcher'?5:3);event(n,kind,e,Object.assign({damage:Math.round(value)},flags||{}));if(root.TechOpsArtHandoff)root.TechOpsArtHandoff.impact(n,e,kind==='jab'?'hit':'finisher',wallClock());sound('hit');if(e.hp<=0){e.alive=false;ec.held=false;if(n._combatLab){event(n,'ko',e,{cash:0});return true;}n.kills=(n.kills||0)+1;const cash=e.cash||[0,0],pay=cash[0]+Math.floor(Math.random()*(cash[1]-cash[0]+1));n.cash=(n.cash||0)+pay;event(n,'ko',e,{cash:pay});if(root.TechOpsNightProgression)root.TechOpsNightProgression.defeat(n,e);say(n,'KNOCKOUT · +$'+pay);if(typeof root.nmCheckClear==='function')root.nmCheckClear();}return true;}
  function lift(n,e,vx,vy,thrown){const c=state(n),ec=enemy(e);ec.held=false;ec.air=true;ec.airHits=0;ec.locked=false;ec.vx=vx;ec.vy=vy;ec.thrown=thrown;ec.flightHits=[];ec.wallHit=false;ec.stunUntil=c.time+450;e.launch=0;e.down=0;e.kb=0;c.follow={enemy:e,engaged:false};}
  function throwHeld(n,dir){
    const c=state(n),g=c.grab;if(!g)return false;
    if(c.time-g.at<120){g.pending=dir;return false;}
    const e=g.enemy;c.grab=null;if(!e.alive){enemy(e).held=false;return false;}
    if(actor(n)==='felicia')enemy(e).rigThrowUsed=true;
    const sign=dir==='left'?-1:dir==='right'?1:(n.face||1);n.face=sign;
    e.x=clamp(n.x+(sign>0?n.w+3:-e.w-3),0,1800-e.w);e.y=n.y+n.h-e.h;
    // A side toss still collides with crowds, but stays inside a jump's reach.
    lift(n,e,dir==='up'?sign*.9:dir==='down'?0:sign*2.8,dir==='up'?-9.8:dir==='down'?3:-8.8,true);
    if(g.air){const ec=enemy(e);ec.airHits=RULES.maxAirHits;ec.locked=true;if(dir==='down')ec.vy=10;}
    else if(dir==='down')enemy(e).locked=true;
    damage(n,e,dir==='up'?16:dir==='down'?22:24,'throw');
    c.attack={kind:dir==='up'?'throw-up':dir==='down'?'throw-down':'throw',at:c.time,hit:true,connected:true,launch:dir!=='down',stage:0,duration:270,face:sign};
    n.jabAnim=17;c.hits++;c.lastHit=c.time;n.combo=c.hits;n.comboT=wallClock()+RULES.chainLife;
    say(n,dir==='up'?'LAUNCH · JUMP + ATTACK':dir==='down'?'SLAM':'THROW · LINE THEM UP');return true;
  }
  // Legacy callers retain their walk-in grab shortcut. The explicit input
  // adapter dispatches punch/kick/grab, so a directional punch is never a grab.
  function attack(n,k={},action='legacy'){
    if(!active(n)||inputBlocked()||!['legacy','punch','kick','grab'].includes(action))return false;try{if(root.TechOpsCombatAudio)root.TechOpsCombatAudio.unlock();}catch(_){}
    const c=state(n);if(n.drive||n.block||n.hp<=0||c.stunUntil>c.time||root.S&&(root.S.inDialog||root.S.inBattle))return false;
    k=readInput(k);
    if(c.slide&&!cancelSlide(n))return false;
    if(c.grab)return throwHeld(n,direction(k)||((n.face||1)<0?'left':'right'));
    if(c.attack){const age=c.time-c.attack.at;if(age>=c.attack.duration-RULES.buffer&&!c.attack.buffer)c.attack.buffer={at:c.time,keys:Object.assign({},k),action,actor:actor(n)};return false;}
    return begin(n,k,c.time,action);
  }
  function begin(n,k,pressedAt,action='legacy'){
    const c=state(n);faceInput(n,k);
    const dir=direction(k),felicia=actor(n)==='felicia',implicit=action==='legacy'&&n.onGround&&(dir==='left'||dir==='right');
    const dashReady=c.dash&&!c.dash.spent&&c.time<=c.dash.until&&n.onGround;
    const cartwheel=felicia&&dashReady&&(action==='punch'||action==='kick');
    if(cartwheel)n.face=c.dash.face;
    const dashGrab=dashReady&&!cartwheel&&dir!=='up'&&dir!=='down'&&(n.face||1)===c.dash.face;
    const e=(action==='grab'||implicit||dashGrab)?target(n,k,true):null;
    if(c.dash)c.dash.spent=true;
    if(e){
      motions.delete(c);
      n.face=e.x+e.w/2<n.x+n.w/2?-1:1;const ec=enemy(e);ec.held=true;e.windup=0;e.kb=0;
      c.grab={enemy:e,at:c.time,entry:dir,armed:false,air:!n.onGround};n.vx=0;n.dashT=0;event(n,'grab',e,{fromDash:!!dashGrab});say(n,n.onGround?'GRABBED · ← / → THROW · ↑ LAUNCH · ↓ SLAM':'AIR GRAB · DIRECTION TO FINISH');return true;
    }
    if(action==='grab'){clearChain(n);event(n,'grab-miss');say(n,n.onGround?'GRAB · GET CLOSE TO A GROUNDED ENEMY':'AIR GRAB · GET CLOSE TO A LAUNCHED ENEMY');return false;}
    const gap=pressedAt-c.lastInput,connected=c.lastHit>=0&&c.time-c.lastHit<RULES.chainLife;
    const beat=connected&&gap>=RULES.beatMin&&gap<=RULES.beatMax+(root.TechOpsNightProgression?.modifiers(n).combo||0);
    const eq=!n._combatLab&&root.v733&&root.v733.equipped?root.v733.equipped():[];
    const stage=beat?(c.stage+1)%3:0;
    const f=c.follow,fe=f&&f.enemy,fec=fe&&enemy(fe);
    const followAir=!!(f&&f.engaged&&fe&&fe.alive&&n.enemies.includes(fe)&&fec.air&&!fec.locked&&Math.abs((fe.y+fe.h)-(n.y+n.h))<RULES.followVertical);
    const groundedCancel=!!(c.gravity&&action!=='grab');if(groundedCancel)c.gravity=null;
    let kind;
    if(cartwheel)kind='felicia-cartwheel';
    else if(felicia&&action==='kick')kind=dir==='up'?'felicia-rise':dir==='down'?'felicia-cinder':dir==='left'||dir==='right'?'felicia-hook':'felicia-heavy';
    else if((!n.onGround||followAir)&&!groundedCancel)kind=action==='kick'?(dir==='down'?'air-slam':dir==='up'&&actor(n)==='iona'?'bicycle-kick':'air-kick'):(dir==='down'?'air-down':'air');
    else if(action==='kick')kind=dir==='up'?'rising-kick':dir==='down'?'sweep':'kick';
    else kind=dir==='up'?'uppercut':dir==='down'?'low':stage===2||stage===1&&eq.includes('pivot')?'launcher':stage===1?'cross':'jab';
    const move=MOVES[kind];c.lastInput=pressedAt;
    c.attack={kind,stage,beat,at:c.time,hit:false,contactIndex:0,connected:false,launch:!!move.launch,windup:move.windup,duration:Math.max((move.contacts?.at(-1)||move.windup)+45,move.recovery*(root.TechOpsNightProgression?.modifiers(n).recovery||1)),face:n.face||1};
    if(cartwheel){n.vx=0;n.dashT=0;c.dash=null;c.rigCartwheel={at:c.time,duration:240,face:n.face||1};}
    else if(move.rig){n.dashT=0;c.dash=null;}
    n.jabAnim=16;n.jabStage=stage+1;n.lastJab=wallClock();event(n,'windup',null,{kind});return true;
  }
  // A confirmed launcher may cancel recovery into a player-requested jump.
  // No auto-jump, whiff reward, target teleport or extra simulation loop.
  function jumpCancel(n,k={}){
    if(!active(n))return false;const c=state(n),a=c.attack;
    if(!n.onGround||c.grab||c.stunUntil>c.time||!a||!a.connected||!a.launch)return false;
    const f=c.follow,e=f?.enemy;
    if(!e?.alive||!n.enemies.includes(e)||!enemy(e).air||enemy(e).locked)return false;
    c.attack=null;n.jabAnim=0;
    f.engaged=true;
    startMotion(c,'pursuit',300,a.face);
    const dx=e.x+e.w/2-n.x-n.w/2;
    if(!steering(k)&&Math.abs(dx)<160&&Math.abs(e.y+e.h-n.y-n.h)<RULES.followVertical)
      n.vx=pursuitSpeed(n,enemy(e),dx);
    return true;
  }
  function steering(k){return k.a||k.d||k.arrowleft||k.arrowright;}
  function pursuitSpeed(n,ec,dx){return clamp(ec.vx+(dx-(n.face||1)*38)*.065,-3.4,3.4);}
  // Bounded drift toward the launched target, only after the player jumps.
  // Directional input owns movement; no snapping, auto-hop or extra air hits.
  function followAir(n,dt,k){
    const c=state(n),f=c.follow;if(!f)return;
    const e=f.enemy,ec=enemy(e);
    if(!e.alive||!n.enemies.includes(e)||!ec.air||ec.locked){c.follow=null;return;}
    if(!f.engaged||n.onGround||steering(k)||c.gravity||c.grab||n.dashT>0)return;
    const dx=e.x+e.w/2-n.x-n.w/2,dy=e.y+e.h-n.y-n.h;
    if(Math.abs(dx)>160||Math.abs(dy)>RULES.followVertical)return;
    const frames=clamp(dt||0,0,.05)*60;
    n.vx+=clamp(pursuitSpeed(n,ec,dx)-n.vx,-.32*frames,.32*frames);
    // Ease the two arcs together without overcoming gravity. A second jump
    // or a down-light separates the pair deliberately and keeps its own arc.
    if(n.jumps===1&&!f.downward)
      n.vy+=clamp(ec.vy+dy*.075-n.vy,-.12*frames,.2*frames);
  }
  function specialContact(n,e,value,kind,face,knockdown){
    const c=state(n),ec=enemy(e);if(!e.alive||ec.held||ec.locked)return false;
    if(!damage(n,e,value,kind))return false;
    if(ec.air){ec.airHits++;ec.locked=knockdown||ec.airHits>=RULES.maxAirHits;ec.vy=ec.locked?10:-3;ec.vx=face;}
    else{e.kb=face*2;ec.stunUntil=c.time+(knockdown?420:200);if(knockdown)ec.recoverUntil=c.time+420;}
    return true;
  }
  function tickNotes(n,dt){const c=state(n);if(actor(n)!=='felicia'){c.notes=[];return;}
    c.notes=(c.notes||[]).filter(p=>{
      const distance=Math.min(700*Math.max(0,Math.min(dt||0,.05)),420-p.travel),old=p.x,next=old+p.face*distance;
      p.travel+=distance;p.x=next;
      // Swept collision prevents fast notes skipping a target or platform.
      const lo=Math.min(old,next)-5,hi=Math.max(old,next)+5;
      const wall=(n.platforms||[]).filter(b=>p.y>=b.y&&p.y<=b.y+(b.h||12)&&hi>=b.x&&lo<=b.x+b.w).sort((a,b)=>Math.abs(a.x-old)-Math.abs(b.x-old))[0];
      const hits=(n.enemies||[]).filter(e=>e.alive&&!enemy(e).held&&!enemy(e).locked&&p.y>=e.y-5&&p.y<=e.y+e.h+5&&hi>=e.x&&lo<=e.x+e.w).sort((a,b)=>p.face>0?a.x-b.x:b.x-a.x);
      const e=hits[0],wallEdge=wall&&(p.face>0?wall.x:wall.x+wall.w),enemyEdge=e&&(p.face>0?e.x:e.x+e.w);
      if(wall&&(!e||p.face>0&&wallEdge<=enemyEdge||p.face<0&&wallEdge>=enemyEdge))return false;
      if(e){specialContact(n,e,9,'felicia-notes',p.face,false);return false;}
      return p.travel<420&&next>=0&&next<=1800;
    });
  }
  function strike(n,a){
    const c=state(n),move=MOVES[a.kind]||MOVES.jab;
    if(move.hook||move.projectile){fireRig(n,a);return;}
    if(a.kind==='felicia-rise'){const m=rigMuzzle(n,a.face);event(n,'rig-rise',null,{kind:a.kind,x:m.x,y:m.y,face:a.face});}
    if(move.notes){c.notes=c.notes||[];if(c.notes.length<6)c.notes.push({x:n.x+n.w/2+a.face*16,y:n.y+n.h-20,face:a.face,travel:0});event(n,'note-release');return;}
    if(move.missile){event(n,'missile-impact',null,{x:a.impactX,y:a.impactY});for(const e of n.enemies||[])if(Math.abs(e.x+e.w/2-a.impactX)<=85&&Math.abs(e.y+e.h/2-a.impactY)<=60)specialContact(n,e,move.damage,a.kind,a.face,true);a.finished=true;return;}
    if(a.target&&(!a.target.alive||!n.enemies.includes(a.target)||enemy(a.target).locked)){a.finished=true;return;}
    const e=target(n,{},false,Object.assign({face:a.face,onlyEnemy:a.target},move));
    if(!e){a.finished=true;if(!a.contactIndex){clearChain(n);event(n,'whiff');sound('ping');}return;}
    // A horizontal burst cannot pass through a platform at muzzle height.
    // Check every contact so a moving target or newly intervening cover matters.
    if(move.ranged){const from=n.x+n.w/2,to=e.x+e.w/2,y=n.y+n.h-20,lo=Math.min(from,to),hi=Math.max(from,to);
      if((n.platforms||[]).some(p=>y>=p.y&&y<=p.y+(p.h||12)&&p.x+p.w>lo&&p.x<hi)){a.finished=true;if(!a.contactIndex){clearChain(n);event(n,'whiff');sound('ping');}return;}}
    if(a.kind==='felicia-rise'){
      const muzzle=rigMuzzle(n,a.face),cover=rigObstacle(n,muzzle.x,muzzle.y,e.x+e.w/2,e.y+e.h/2);
      if(cover&&cover.t<.999){a.finished=true;clearChain(n);event(n,'whiff');return;}
    }
    const ec=enemy(e);if(ec.air&&ec.locked){clearChain(n);event(n,'whiff');return;}
    if(move.contacts)a.target=e;
    const eq=!n._combatLab&&root.v733&&root.v733.equipped?root.v733.equipped():[];
    let value=move.damage+(a.beat&&!a.contactIndex?3:0);
    const shield=e.blocks&&a.kind==='jab'&&!a.beat&&!ec.air&&ec.stunUntil<=c.time;
    if(shield){value=5;clearChain(n);event(n,'guard',e);say(n,'GUARD · GRAB OR AIM LOW');}
    else{c.hits++;c.stage=a.stage;c.beat=a.beat;c.lastHit=c.time;n.combo=c.hits;n.comboT=wallClock()+RULES.chainLife;if(a.beat)n.perfectT=wallClock()+550;}
    if(eq.includes('orbital')&&(ec.air||move.launch)){e.marked=true;value+=4;}
    a.connected=damage(n,e,value,a.kind,{guarded:!!shield})&&!shield;
    if(a.connected&&!move.focus)gainFocus(n,8+(a.beat?4:0)+(has(n,'ionaRhythm')&&['jab','cross','low','air','air-down'].includes(a.kind)?4:0));
    if(a.connected&&(move.launch||move.slam||c.follow?.enemy===e))c.follow=null;
    if(a.connected&&move.slam&&!n.onGround){
      // A confirmed down-kick redirects the striker as well as the target.
      // No extra damage, immunity, jump refill or position correction.
      startMotion(c,'dive',320,a.face);
      n.vy=Math.max(2.8,n.vy||0);
    }
    if(move.focus)say(n,Object.values(root.TechOpsNightProgression?.SKILLS||{}).find(s=>s.move===a.kind)?.name||'SPECIAL');
    if(move.ranged)event(n,'burst-trace',e,{from:n.x+n.w/2,fy:n.y+n.h-20});
    if(!e.alive){a.finished=true;return;}
    // Air reactions come FIRST: a second uppercut must not reset the juggle cap.
    if(ec.air){
      ec.airHits++;ec.vx=a.face*1.5;ec.locked=!!move.slam||ec.airHits>=RULES.maxAirHits;
      // A confirmed contact supplies enough shared lift for a human touch
      // follow-up after recovery, including slower WebKit input frames.
      ec.vy=ec.locked?10:move.downward?4.2:-5.8;
      if(!ec.locked){
        c.follow={enemy:e,engaged:true,downward:!!move.downward};
        if(!n.onGround&&!move.downward)n.vy=-5.8;
      }
      if(ec.locked)a.finished=true;
      say(n,ec.locked?'AIR FINISH · SLAM':move.downward?'DOWN LIGHT · FOLLOW THE LANDING':a.kind==='bicycle-kick'?'BICYCLE · '+ec.airHits+' / '+RULES.maxAirHits:'AIR '+ec.airHits+' / '+RULES.maxAirHits);
    }else if(move.launch&&!shield){
      lift(n,e,a.face*move.vx,move.vy,false);say(n,a.kind==='uppercut'?'UPPERCUT · JUMP TO FOLLOW':a.kind==='rising-kick'?'RISING KICK · JUMP TO FOLLOW':a.kind==='kick'?'KICK LAUNCH · JUMP TO FOLLOW':'RISING FINISH · JUMP TO FOLLOW');
    }else if(move.knockdown){
      e.kb=a.face*3;ec.stunUntil=c.time+420;ec.recoverUntil=c.time+420;say(n,'LOW SWEEP');
    }else{
      e.kb=a.face*(shield?1.5:3);ec.stunUntil=c.time+(a.beat?360:RULES.stun);
      if(!shield)say(n,move.low?'LOW STRIKE':a.beat?'ON BEAT · '+(a.stage===1?'CROSS':'JAB'):'JAB · TAP ON THE GOLD BEAT');
    }
    if(eq.includes('telemetry')&&c.hits>=5)e.showHp=wallClock()+4000;
    if(a.beat&&eq.includes('intercept'))e.exposed=wallClock()+2500;
    c.relay=a.beat?(c.relay||0)+1:0;if(eq.includes('relay')&&c.relay>=3){n.dashCD=0;c.relay=0;say(n,'LOW-ORBIT RELAY · DASH READY');}
    if(move.focus)say(n,Object.values(root.TechOpsNightProgression?.SKILLS||{}).find(s=>s.move===a.kind)?.name||'SPECIAL');
    if(a.kind==='felicia-cartwheel')say(n,'CARTWHEEL · LIGHT / GRAB FOLLOW-UP');
    if(a.kind==='felicia-rise')say(n,'RISING NOTE · JUMP TO FOLLOW');
  }
  function tick(n,dt,k){if(!active(n))return {locked:false};if(n.drive||inputBlocked())return {locked:true};const c=state(n);k=readInput(k);c.time+=(Number.isFinite(dt)?Math.min(Math.max(dt,0),.05):0)*1000;
    if(c.slide&&c.time>=c.slide.until)c.slide=null;
    if(n.onGround){c.gravity=null;c.gravityUsed=false;}else if(c.gravity&&c.time>=c.gravity.until)c.gravity=null;
    if(c.grab){const g=c.grab,ec=enemy(g.enemy),dir=direction(k);if(!g.enemy.alive||!n.enemies.includes(g.enemy)||c.time-g.at>RULES.grabLife){ec.held=false;ec.stunUntil=c.time+180;c.grab=null;event(n,'escape',g.enemy);}else{g.enemy.x=clamp(n.x+(n.face>0?n.w+3:-g.enemy.w-3),0,1800-g.enemy.w);g.enemy.y=n.y+n.h-g.enemy.h;ec.stunUntil=c.time+180;if(!dir)g.armed=true;if(g.pending)throwHeld(n,g.pending);else if(dir&&(g.armed||dir!==g.entry))throwHeld(n,dir);}}
    if(c.attack){const a=c.attack,age=c.time-a.at;n.jabAnim=Math.max(1,(a.duration-age)/16);const move=MOVES[a.kind]||{};if(move.actor&&actor(n)!==move.actor){a.finished=true;a.buffer=null;}const contacts=a.hit&&a.contactIndex===undefined?[]:move.contacts||[a.windup||RULES.windup];while(!a.finished&&(a.contactIndex||0)<contacts.length&&age>=contacts[a.contactIndex||0]){a.hit=true;strike(n,a);a.contactIndex=(a.contactIndex||0)+1;}if(age>=a.duration){const queued=a.buffer;c.attack=null;n.jabAnim=0;if(queued&&c.stunUntil<=c.time){if(queued.specialSlot){if(actor(n)===queued.actor&&root.TechOpsNightProgression?.selected(n,queued.specialSlot)?.[0]===queued.skill)special(n,queued.specialSlot,queued.keys,true);}else if(!queued.actor||queued.actor===actor(n))begin(n,queued.keys,queued.at,queued.action);}}}
    tickNotes(n,dt);
    tickRig(n,dt);
    followAir(n,dt,k);
    const m=currentMotion(n,c);
    if(!m)motions.delete(c);
    else if(m.kind==='dive'){
      const remaining=Math.max(0,140-(c.time-m.at))/1000;
      n.vy=Math.min(13.5,n.vy+.5*Math.min(remaining,clamp(dt||0,0,.05))*60);
    }
    if(c.time-c.lastHit>RULES.chainLife)clearChain(n);c.fx=c.fx.filter(e=>c.time-e.time<650);
    return {locked:!!c.grab||!!c.rigRecoil||!!c.rigCartwheel||c.rigHook?.phase==='reeling'||c.stunUntil>c.time};
  }
  function stepEnemy(n,e,dt){if(!active(n))return false;const c=state(n),ec=enemy(e),f=(Number.isFinite(dt)?Math.max(0,Math.min(dt,.05)):0)*60;e.hitT=Math.max(0,(e.hitT||0)-f);
    if(ec.hooked){
      if(c.rigHook?.enemy===e&&c.rigHook.phase==='reeling'){e.windup=0;return true;}
      ec.hooked=false;
    }
    if(ec.held){e.windup=0;return true;}
    if(ec.air){const oldBottom=e.y+e.h;ec.vy=Math.min(13,ec.vy+.43*f);e.x+=ec.vx*f;e.y+=ec.vy*f;ec.vx*=Math.pow(.99,f);if(e.x<0||e.x+e.w>1800){e.x=clamp(e.x,0,1800-e.w);ec.vx*=-.45;if(!ec.wallHit){ec.wallHit=true;damage(n,e,8,'wall');}}
      if(ec.thrown)for(const other of n.enemies||[]){if(other===e||!other.alive||enemy(other).held||ec.flightHits.includes(enemy(other).id))continue;if(e.x<other.x+other.w&&e.x+e.w>other.x&&e.y<other.y+other.h&&e.y+e.h>other.y){ec.flightHits.push(enemy(other).id);damage(n,other,18,'collision');other.kb=Math.sign(ec.vx)*5;}}
      let floor=430;for(const p of n.platforms||[])if(ec.vy>=0&&oldBottom<=p.y&&e.y+e.h>=p.y&&e.x+e.w>p.x&&e.x<p.x+p.w)floor=Math.min(floor,p.y);
      if(e.y+e.h>=floor&&ec.vy>=0){e.y=floor-e.h;ec.air=false;ec.thrown=false;ec.recoverUntil=c.time+420;ec.stunUntil=c.time+420;ec.airHits=0;if(c.follow&&c.follow.enemy===e)c.follow=null;event(n,'land',e);if(ec.locked)damage(n,e,8,'slam');ec.locked=false;}
      return true;
    }
    if(ec.stunUntil>c.time||ec.recoverUntil>c.time){e.windup=0;const decay=Math.pow(.7,f);e.x=clamp(e.x+(e.kb||0)*(1-decay)/.3,0,1800-e.w);e.kb=(e.kb||0)*decay;return true;}
    // Only an actually recovered target starts a new pull/throw allowance.
    // A whiff, launch, landing or player recoil cannot reset these flags.
    ec.rigPullUsed=false;ec.rigThrowUsed=false;return false;
  }
  function blockedContact(n,e){if(active(n)){gainFocus(n,4);event(n,'block',e);}}
  function hurt(n){if(!active(n))return;cancel(n);const c=state(n);gainFocus(n,-25);c.stunUntil=c.time+180;event(n,'hurt');}
  function pose(n){
    if(!active(n))return null;const c=state(n);
    if(c.grab)return {frame:'guard0',lean:(n.face||1)*.08,shift:0};
    if(c.stunUntil>c.time)return {frame:'hit0',lean:-(n.face||1)*.12,shift:0};
    const a=c.attack;if(!a)return null;
    const age=c.time-a.at,wind=age<(a.windup||RULES.windup),power=1-clamp((age-(a.windup||RULES.windup))/180,0,1);
    const visual=MOVES[a.kind]?.visual||a.kind;const kick=/kick|sweep|slam/.test(visual),low=a.kind==='low'||a.kind==='sweep';
    return {frame:wind?'guard0':kick||a.kind==='launcher'||a.kind==='throw-up'?'heavy0':a.kind==='uppercut'?'light1':a.kind==='throw'?'light2':['light0','light1','light2'][a.stage],
      lean:a.face*(wind?-.08:low?.34*power:a.kind==='uppercut'?-.16*power:.16*power),shift:a.face*(wind?-3:9*power)};
  }
  function draw(ctx,n){if(!active(n))return;const c=state(n),W=ctx.canvas.width,calm=root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches,hud=root.TechOpsRuntimeHud;ctx.save();ctx.font='bold '+(hud?13*hud.viewport(ctx.canvas).scaleY:11)+'px monospace';ctx.textAlign='center';
    const weapon=c.attack,weaponAge=weapon?c.time-weapon.at:0;
    if(weapon&&['iona-flurry','iona-burst'].includes(weapon.kind)&&weaponAge>=weapon.windup&&weaponAge<weapon.duration-60){
      ctx.save();ctx.translate(n.x+(n.w||22)/2-(n.cam||0),n.y+(n.h||34)-23);ctx.scale(weapon.face,1);
      if(weapon.kind==='iona-burst'){ctx.fillStyle='#7c929d';ctx.fillRect(8,-5,22,9);ctx.fillRect(18,4,6,10);ctx.fillStyle='#1a2730';ctx.fillRect(30,-3,8,4);}
      else{const swing=calm?.3:Math.sin(weaponAge/45)*1.2;ctx.rotate(swing);ctx.strokeStyle='#9ee8d0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(8,0);ctx.lineTo(27,-4);ctx.stroke();ctx.strokeStyle='#bac7cf';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(27,-4);ctx.lineTo(35,-14);ctx.stroke();ctx.strokeStyle='#9ee8d0';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(35,-14);ctx.lineTo(49,-24);ctx.stroke();}ctx.restore();
    }
    for(const p of c.notes||[]){ctx.fillStyle='#9fe4ff';ctx.font='bold 24px serif';ctx.fillText('♪',p.x-(n.cam||0),p.y+8);}
    if(weapon?.kind==='felicia-notes'){const x=n.x+(n.w||22)/2-(n.cam||0),y=n.y+(n.h||34)-28;ctx.save();ctx.translate(x,y);ctx.scale(weapon.face,1);ctx.fillStyle='#b8743d';ctx.beginPath();ctx.ellipse(14,0,7,12,-.6,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#ebd7b2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(5,-13);ctx.lineTo(30,8);ctx.stroke();ctx.strokeStyle='#623c25';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(16,-6);ctx.lineTo(27,-18);ctx.stroke();ctx.restore();}
    if(weapon?.kind==='felicia-missile'&&weaponAge<900){
      const x=weapon.impactX-(n.cam||0),y=weapon.impactY;ctx.strokeStyle='#f1c96b';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y+16,85,14,0,0,Math.PI*2);ctx.stroke();ctx.font='bold 11px monospace';ctx.fillStyle='#ffe3a5';ctx.fillText('MR. KALI · INBOUND',x,y-46);
      // Provisional long-haired black cat silhouette at Felicia's feet.
      const catX=n.x-(n.cam||0)-20,catY=n.y+(n.h||34)-9;ctx.fillStyle='#10151e';ctx.strokeStyle='#8893aa';ctx.beginPath();ctx.ellipse(catX,catY,13,9,0,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(catX+3,catY-3);ctx.lineTo(catX+4,catY-20);ctx.lineTo(catX+10,catY-14);ctx.lineTo(catX+16,catY-20);ctx.lineTo(catX+17,catY-3);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(catX-10,catY);ctx.quadraticCurveTo(catX-28,catY-24,catX-25,catY-8);ctx.stroke();ctx.fillStyle='#91e5a5';ctx.fillRect(catX+7,catY-10,2,2);ctx.fillRect(catX+12,catY-10,2,2);
      if(weaponAge>550){const my=y-190+(weaponAge-550)/350*190;ctx.fillStyle='#a4bac6';ctx.fillRect(x-5,my-23,10,23);ctx.fillStyle='#ffb662';ctx.beginPath();ctx.moveTo(x-5,my);ctx.lineTo(x+5,my);ctx.lineTo(x,my+9);ctx.closePath();ctx.fill();}
    }
    for(const fx of c.fx)if(fx.type==='missile-impact'&&c.time-fx.time<300){ctx.strokeStyle='#ffd58a';ctx.lineWidth=calm?2:4;ctx.beginPath();ctx.ellipse(fx.x-(n.cam||0),fx.y,85,40,0,0,Math.PI*2);ctx.stroke();}
    ctx.font='bold '+(hud?13*hud.viewport(ctx.canvas).scaleY:11)+'px monospace';
    for(const fx of c.fx){if(fx.type==='burst-trace'&&c.time-fx.time<75){ctx.strokeStyle='#ffe1a1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx.from-(n.cam||0),fx.fy);ctx.lineTo(fx.x-(n.cam||0),fx.y);ctx.stroke();}}
    for(const e of n.enemies||[]){const ec=enemy(e);if(!e.alive)continue;const x=e.x+e.w/2-(n.cam||0),y=e.y-60;if(ec.held){ctx.fillStyle='#ffd166';ctx.fillText('GRAB',x,y);}else if(ec.stunUntil>c.time&&!ec.air){ctx.fillStyle='#ffd166';for(let i=0;i<3;i++)ctx.fillRect(x-12+i*10,y+(calm?0:Math.sin(c.time/100+i)*3),4,4);}}
    for(const e of c.fx){const age=c.time-e.time;if(!MOVES[e.type]?.focus&&!MOVES[e.type]?.rig&&!MOVES[e.type]?.cartwheel&&!['jab','cross','launcher','uppercut','low','kick','rising-kick','sweep','air','air-kick','air-slam','air-down','bicycle-kick','throw','collision','slam','wall','ko'].includes(e.type))continue;ctx.globalAlpha=Math.max(0,1-age/450);ctx.fillStyle=e.type==='ko'?'#ffd166':'#fff2cd';ctx.fillText(e.type==='ko'?'KO':String(e.damage||''),e.x-(n.cam||0),e.y-45-(calm?0:age/25));}ctx.globalAlpha=1;
    // The passive screen-space HUD draws the rhythm bar with status/captions.
    // World-attached grab and damage feedback above keep their world anchors.
    if(hud&&hud.handles(n)){ctx.restore();return;}
    const dashReady=c.dash&&!c.dash.spent&&c.time<=c.dash.until;
    if(!c.grab&&!c.attack&&!c.hits&&!dashReady&&c.stunUntil<=c.time){ctx.restore();return;}
    const width=Math.min(290,W-20),x=(W-width)/2,y=91;ctx.fillStyle='#08111de8';ctx.fillRect(x,y,width,42);ctx.fillStyle='#a9c4d9';ctx.fillText(c.grab?'← / → THROW   ↑ LAUNCH   ↓ SLAM':c.stunUntil>c.time?'RECOVER':dashReady?(actor(n)==='felicia'?'ATTACK CARTWHEEL · GRAB CAPTURE':'DASH → ATTACK TO GRAB'):c.attack?.kind==='bicycle-kick'?'BICYCLE · THREE AIR HITS MAX':c.attack?.kind==='air-down'?'DOWN LIGHT · AIM BELOW':c.attack?.kind?.startsWith('air')?'AIR COMBO · THREE HITS MAX':actor(n)==='felicia'?'SIDE HEAVY HOOK · DOWN HEAVY FIRE':'↑ / ↓ AIM · JUMP TO FOLLOW',W/2,y+14);
    const age=c.time-c.lastInput,barW=width-24;ctx.fillStyle='#27354b';ctx.fillRect(x+12,y+25,barW,6);ctx.fillStyle='#b18b39';ctx.fillRect(x+12+barW*RULES.beatMin/700,y+25,barW*(RULES.beatMax-RULES.beatMin)/700,6);if(c.lastHit>=0&&age<700){ctx.fillStyle=age>=RULES.beatMin&&age<=RULES.beatMax?'#ffe39a':'#8dc6fa';ctx.fillRect(x+12+barW*age/700-2,y+23,4,10);}ctx.restore();
  }
  root.TechOpsNightCombat={VERSION:5,RULES,MOVES,rig,focus,special,active,actor,state,attack,dash,slide,cancelSlide,gravityCancel,tick,stepEnemy,blocked:blockedContact,hurt,cancel,motion,landed,pose,draw,target,normalizeInput,readInput,jumpCancel,grab:(n,k)=>attack(n,k,'grab'),kick:(n,k)=>attack(n,k,'kick')};
})(typeof globalThis!=='undefined'?globalThis:this);
