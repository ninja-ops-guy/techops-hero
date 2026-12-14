/* Animation only. Contact, invulnerability, movement and recovery remain in
 * night_combat.js/night_hooks.js. Every pose uses the paused combat clock. */
(function(root){
  'use strict';
  let image=null;const entries=new WeakMap();
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const finite=(v,fallback=0)=>Number.isFinite(v)?v:fallback;
  const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
  const neutral=()=>({x:0,y:0,lean:0,scaleX:1,scaleY:1,extension:0,crouch:0,lift:0,turn:0});
  const calm=()=>!!(root.matchMedia&&root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function atlas(){return root.TECHOPS_NIGHT_MOVE_ATLAS;}
  function warm(){const a=atlas();if(!image&&a&&root.Image){image=new root.Image();image.decoding='async';image.src=a.src;image.onerror=()=>{root.__nightMoveAssetError=a.src;};}return image&&image.complete&&image.naturalWidth?image:null;}
  // Keep the public four-cel contract. Continuous articulation and weight
  // transfer below fill time between these authored poses without ghosting.
  function phase(age,windup,duration){
    if(age<windup)return 0;
    // Dexterity can legally shorten recovery to the last contact + 45 ms.
    // Reserve time for settling even there, while retaining the exact contact.
    const remaining=Math.max(1,duration-windup);
    if(age<windup+Math.min(45,remaining*.4))return 1;
    if(age<duration-Math.min(55,remaining*.45))return 2;
    return 3;
  }
  function timeOf(n,now){return finite(n._nightCombat&&n._nightCombat.time,finite(now));}
  function soften(m){
    if(!calm())return m;
    // Contact articulation still communicates the move with reduced motion.
    return Object.assign({},m,{x:0,y:0,lean:0,scaleX:1,scaleY:1,turn:0});
  }
  function locomotion(n,time){
    const m=neutral(),speed=Math.abs(finite(n.vx));
    if(n.onGround&&speed>.45){
      const stride=time/105,amount=clamp(speed/4.8,0,1);
      m.y=-Math.abs(Math.sin(stride))*.7*amount;
      m.lean=clamp(finite(n.vx)*(n.face<0?-1:1)/4.8,-1,1)*.025;
      m.crouch=(1-Math.abs(Math.sin(stride)))*.035*amount;
    }
    return soften(m);
  }
  function attackTiming(a,spec,age){
    const instant=a.kind.startsWith('throw');
    const windup=instant?0:Math.max(0,finite(a.windup,finite(spec.windup,70)));
    const duration=Math.max(windup+1,finite(a.duration,finite(spec.recovery,230)));
    const contacts=instant?[0]:(spec.contacts||[windup]).filter(t=>Number.isFinite(t)&&t>=0&&t<duration);
    if(!contacts.length)contacts.push(windup);
    let contactIndex=-1;
    for(let i=0;i<contacts.length;i++)if(age>=contacts[i])contactIndex=i;
    let extension=0,anticipation=0,frame=0,name='anticipation';
    if(contactIndex<0){
      const t=clamp(age/Math.max(1,contacts[0]),0,1);
      extension=ease((t-.5)/.5);
      anticipation=Math.sin(Math.PI*clamp(t/.72,0,1))*(1-extension);
    }else{
      const contact=contacts[contactIndex],next=contacts[contactIndex+1],since=age-contact;
      if(next!==undefined){
        const gap=Math.max(1,next-contact),t=clamp(since/gap,0,1);
        // Retract, chamber, then drive again for every authored contact.
        extension=t<.5?1-.82*ease(t/.5):.18+.82*ease((t-.5)/.5);
        anticipation=.24*Math.sin(Math.PI*t);
        frame=since<Math.min(45,gap*.4)?1:t<.72?2:0;
        name=frame===1?'contact':frame===0?'anticipation':'follow-through';
      }else{
        const settle=Math.max(1,duration-contact-18);
        extension=1-ease((since-18)/settle);
        frame=instant?(age<Math.min(140,duration-55)?2:3):phase(age,contact,duration);
        name=frame===1||instant&&age<18?'contact':frame===3?'recovery':'follow-through';
      }
    }
    return {windup,duration,contacts,contactIndex,extension,anticipation,frame,phase:name,progress:clamp(age/duration,0,1)};
  }
  function attackMotion(visual,timing,n){
    const m=neutral(),e=timing.extension,a=timing.anticipation;
    const low=visual==='low'||visual==='sweep',rise=['uppercut','launcher','rising-kick','throw-up'].includes(visual);
    const kick=/kick/.test(visual),slam=/slam|throw-down/.test(visual);
    m.extension=e;m.crouch=clamp(a*.18+(low?.62*e:slam?.25*e:0),0,1);
    m.lift=rise?.7*e:!n.onGround&&kick?.5*e:0;
    m.turn=visual==='sweep'?.45*Math.sin(timing.progress*Math.PI):visual==='cross'?.22*e:0;
    m.x=(kick?5.5:low?4.5:rise?2.5:4)*e-2.4*a;
    m.y=(low?1.4:rise?-1.8:slam?1:0)*e+.8*a;
    m.lean=(low?.10:rise?-.025:slam?.065:.06)*e-.035*a;
    m.scaleX=1+.012*a;m.scaleY=1-.012*a;
    return m;
  }
  function sample(n,now){
    if(!n||n._v736||n._sector04)return null;
    const c=n._nightCombat||{},time=timeOf(n,now),actor=root.TechOpsNightCombat?.actor(n)||n._combatLab?.actor||'mike';
    let kind=null,age=0,frame=0,face=n.face<0?-1:1,token=null,at=time,timing=null;
    if(n.hp<=0||n.down>0){kind='down';token='down';}
    else if(c.stunUntil>time){kind='hurt';token=c.stunUntil;age=Math.max(0,180-(c.stunUntil-time));at=time-age;frame=clamp(Math.floor(age/45),0,3);}
    else if(c.grab){kind='grab';token=c.grab;at=finite(c.grab.at,time);age=Math.max(0,time-at);frame=Math.min(2,Math.floor(age/55));}
    else if(c.attack){
      const a=c.attack;kind=a.kind;token=a;at=finite(a.at,time);age=Math.max(0,time-at);face=a.face<0?-1:a.face>0?1:face;
      timing=attackTiming(a,root.TechOpsNightCombat?.moveSpec?.(n,kind)||root.TechOpsNightCombat?.MOVES[kind]||{},age);frame=timing.frame;
    }else if(c.slide){kind='sweep';token=c.slide;at=finite(c.slide.at,time);age=Math.max(0,time-at);frame=Math.min(3,Math.floor(age/90));}
    else if(n.dashT>0){kind='dash';token=c.dash||'dash';age=c.dash?Math.max(0,time-finite(c.dash.at,time)):Math.max(0,(10-n.dashT)*1000/60);at=time-age;frame=Math.min(3,Math.floor(age/45));}
    else if(n.block){kind='block';token='block';}
    let prior=entries.get(n);
    // Same NM object can survive a district reload or checkpoint rollback.
    // Rendering history is never carried into a replacement simulation clock.
    if(prior&&(prior.clock!==n._nightCombat||time<prior.lastTime||actor!==prior.actor))prior=null;
    if(prior&&prior.kind==='down'&&!kind&&n.hp>0){kind='get-up';token='get-up';}
    if(prior&&prior.kind==='get-up'&&!kind&&time-prior.at<260){kind='get-up';token='get-up';}
    const changed=!prior||kind!==prior.kind||token!==prior.token||actor!==prior.actor||face!==prior.face;
    if(changed){
      const carry=prior&&actor===prior.actor&&time-prior.lastTime<=80&&!['down','hurt','get-up'].includes(kind)&&!['down','hurt'].includes(prior.kind);
      const from=carry?Object.assign({},prior.motion):null;
      if(from&&face!==prior.face){from.x*=-1;from.lean*=-1;from.turn*=-1;}
      prior={kind,token,at:['down','block','get-up'].includes(kind)?time:at,clock:n._nightCombat,
        transitionAt:time,transitionLength:timing?Math.min(50,timing.windup*.5):50,from,face,actor};
      entries.set(n,prior);
    }
    prior.lastTime=time;
    if(['down','block','get-up'].includes(kind)){age=Math.max(0,time-prior.at);frame=kind==='block'?Math.min(2,Math.floor(age/55)):Math.min(3,Math.floor(age/65));}
    const visual=(root.TechOpsNightCombat?.moveSpec?.(n,kind)||root.TechOpsNightCombat?.MOVES[kind])?.visual||kind,move=atlas()?.moves[visual];
    let m=neutral(),progress=timing?timing.progress:0,name=timing?timing.phase:'hold';
    if(timing)m=attackMotion(visual,timing,n);
    else if(kind==='block'){const guard=ease(age/110);m.x=-guard;m.lean=-.025*guard;m.crouch=.08*guard;}
    else if(kind==='grab'){const reach=ease(age/110);m.x=2*reach;m.lean=.035*reach;m.extension=.7*reach;}
    else if(kind==='hurt'){const recoil=1-ease(age/180);m.x=-4*recoil;m.lean=-.07*recoil;m.crouch=.12*recoil;progress=clamp(age/180,0,1);name='reaction';}
    else if(kind==='down'){m.crouch=1;progress=clamp(age/260,0,1);name='down';}
    else if(kind==='get-up'){m.crouch=1-ease(age/260);progress=clamp(age/260,0,1);name='recovery';}
    else if(c.slide){const settle=1-ease((age-350)/150);m.extension=.8*settle;m.crouch=.7*settle;m.lean=.035*settle;progress=clamp(age/500,0,1);}
    else if(kind==='dash'){const drive=Math.sin(Math.PI*clamp(age/180,0,1));m.lean=.08*drive;m.crouch=.16*drive;progress=clamp(age/180,0,1);}
    else if(!kind)m=locomotion(n,time);
    // Blend only root weight transfer. Articulation stays on the exact strike
    // clock, including repeated attacks and immediate throw-release poses.
    if(prior.from&&prior.transitionLength>0){
      const blend=ease((time-prior.transitionAt)/prior.transitionLength);
      for(const key of ['x','y','lean','scaleX','scaleY'])m[key]=prior.from[key]+(m[key]-prior.from[key])*blend;
    }
    m=soften(m);prior.motion=m;prior.face=face;
    return move?{kind,frame:clamp(frame,0,3),face,age,source:move.frames[clamp(frame,0,3)],
      motion:m,phase:name,progress,contactIndex:timing?timing.contactIndex:-1}:null;
  }
  function motion(n,now){
    if(!n||n._v736||n._sector04)return neutral();
    const pose=sample(n,now);return pose?pose.motion:entries.get(n)?.motion||neutral();
  }
  // Apply after facing. Local offsets are measured at a 75 px standing height;
  // they never move the collision body, target, contact time or camera.
  function apply(ctx,poseOrMotion,scale=1){
    const m=poseOrMotion&&poseOrMotion.motion||poseOrMotion||neutral();
    scale=Number.isFinite(scale)&&scale>0?scale:1;
    ctx.translate(finite(m.x)*scale,finite(m.y)*scale);
    if(m.lean)ctx.rotate(m.lean);
    if(m.scaleX!==1||m.scaleY!==1)ctx.scale(finite(m.scaleX,1),finite(m.scaleY,1));
  }
  function draw(ctx,n,px,py,now,height){
    const im=warm(),a=atlas();if(!im||!a)return false;const choice=sample(n,now);if(!choice)return false;
    const f=choice.source,[sx,sy,sw,sh]=f.rect,s=(height||75)/a.standingHeight,cx=px+(n.w||22)/2,base=py+(n.h||34)+3;
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(n.onGround){ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(cx,base-1,20,4,0,0,Math.PI*2);ctx.fill();}
    if(n.ifr>0&&Math.floor(timeOf(n,now)/80)%2)ctx.globalAlpha=.55;
    ctx.translate(Math.round(cx),Math.round(base));ctx.scale(choice.face<0?-1:1,1);
    apply(ctx,choice,(height||75)/75);
    ctx.drawImage(im,sx,sy,sw,sh,-f.pivot[0]*s,-f.pivot[1]*s,sw*s,sh*s);ctx.restore();return true;
  }
  root.TechOpsNightMoves={VERSION:3,warm,sample,motion,apply,draw,phase};warm();
})(typeof globalThis!=='undefined'?globalThis:this);
