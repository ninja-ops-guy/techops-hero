/* Animation only. Contact, invulnerability, movement and recovery remain in
 * night_combat.js/night_hooks.js. Timelines consume the same paused combat clock. */
(function(root){
  'use strict';
  let image=null;const entries=new WeakMap();
  function atlas(){return root.TECHOPS_NIGHT_MOVE_ATLAS;}
  function warm(){const a=atlas();if(!image&&a&&root.Image){image=new root.Image();image.decoding='async';image.src=a.src;image.onerror=()=>{root.__nightMoveAssetError=a.src;};}return image&&image.complete&&image.naturalWidth?image:null;}
  function phase(age,windup,duration){if(age<windup)return 0;if(age<windup+45)return 1;if(age<duration-55)return 2;return 3;}
  const unit=v=>Math.min(1,Math.max(0,v));
  function ease(v){v=unit(v);return v*v*(3-2*v);}
  function pulse(v){return Math.sin(Math.PI*unit(v));}
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)');

  // Read only the simulation clock. Repainting during hit stop, a dialog or a
  // paused frame must not advance a limb, emit a new trail or spend an input.
  function motion(n){
    if(!n||n._v736||n._sector04||n.drive||n.district==='waldo')return null;
    const c=n._nightCombat, time=c?.time||0, air=n.onGround===false;
    const path=root.TechOpsNightCombat?.motion?.(n);
    const down=n.hp<=0||n.down>0, hurt=c?.stunUntil>time;
    const a=!down&&!hurt&&!c?.grab&&c?.attack;
    const kind=down?'down':hurt?'hurt':c?.grab?'grab':a?a.kind:c?.slide?'slide':
      n.dashT>0?'dash':n.block?'block':air?'jump':Math.abs(n.vx||0)>.45?'walk':'idle';
    const move=a&&root.TechOpsNightCombat?.MOVES?.[kind];
    const step=a||c?.grab||c?.slide||(kind==='dash'&&c?.dash)||path;
    const face=(step?.face||n.face||1)<0?-1:1;
    const age=Math.max(0,time-(step?.at??time));
    const windup=a?(a.windup??move?.windup??0):0;
    const duration=a?(a.duration||move?.recovery||270):kind==='slide'?500:kind==='dash'?165:path?.duration||0;
    const progress=duration?unit(age/duration):0;
    let strike=0,load=0,recover=0,impact=0,contact=0,offset=0;
    if(a){
      // Re-chamber between contacts of the bicycle kick, flurry and notes.
      const beats=move?.contacts;
      const last=beats?(a.finished?Math.max(0,(a.contactIndex||1)-1):beats.length-1):0;
      while(contact<last&&age>=beats[contact+1])contact++;
      const at=beats?.[contact]??windup, next=contact<last?beats[contact+1]:null;
      offset=age-at;
      const tail=Math.max(1,Math.min(105,(next??duration)-at));
      if(offset<0)load=pulse(age/Math.max(1,windup));
      else if(next)load=.68*pulse((offset-16)/(next-at-16));
      strike=offset<0?ease(1+offset/Math.max(1,Math.min(windup*.55,55))):1-ease(offset/tail);
      const final=beats?.[last]??windup;
      recover=ease((age-final)/Math.max(1,duration-final));
      if(a.connected&&offset>=0&&(!beats||a.contactIndex>contact))impact=1-ease(offset/86);
    }
    const flight=path?unit(path.age/path.duration):0;
    const free=kind==='jump';
    const landing=path?.kind==='landing'&&!air&&(!a||a.at<path.at)&&!down&&!hurt&&!n.block?pulse(flight):0;
    return {time,kind,face,age,progress,windup,duration,load,strike,recover,impact,contact,offset,
      air,landing,calm:!!reduced?.matches,
      spin:free&&n.flip>0?unit(1-n.flip/16):0,
      pursuit:air&&path?.kind==='pursuit'?flight:0,
      dive:air&&path?.kind==='dive'?flight:0};
  }
  function sample(n,now){
    if(!n||n._v736||n._sector04)return null;
    const c=n._nightCombat||{time:now||0},time=c.time;
    let kind=null,age=0,frame=0,face=n.face||1;
    if(n.hp<=0||n.down>0)kind='down';
    else if(c.stunUntil>time){kind='hurt';age=180-(c.stunUntil-time);frame=Math.min(3,Math.floor(age/45));}
    else if(c.grab){kind='grab';age=time-c.grab.at;frame=Math.min(2,Math.floor(age/55));}
    else if(c.attack){const a=c.attack;kind=a.kind;age=time-a.at;face=a.face||face;
      // Throws release on their existing immediate contact event. Grab supplies
      // the preparation; render the open-hand release, then recovery.
      frame=kind.startsWith('throw')?(age<140?2:3):phase(age,a.windup||70,a.duration);
    }else if(c.slide){kind='sweep';age=time-c.slide.at;frame=Math.min(3,Math.floor(age/90));}
    else if(n.dashT>0){kind='dash';age=c.dash?time-c.dash.at:(10-n.dashT)*1000/60;frame=Math.min(3,Math.floor(age/45));}
    else if(n.block)kind='block';
    let prior=entries.get(n);
    // District reloads keep NM but replace its simulation clock. Do not carry
    // a pose timestamp (or a defeat transition) across those clock lifetimes.
    if(prior&&(prior.clock!==n._nightCombat||time<prior.lastTime))prior=null;
    if(prior&&prior.kind==='down'&&!kind&&n.hp>0){kind='get-up';}
    if(prior&&prior.kind==='get-up'&&!kind&&time-prior.at<260)kind='get-up';
    if(kind!==prior?.kind){prior={kind,at:time,clock:n._nightCombat};entries.set(n,prior);}
    prior.lastTime=time;
    if(['down','block','get-up'].includes(kind)){age=time-prior.at;frame=kind==='block'?Math.min(2,Math.floor(age/55)):Math.min(3,Math.floor(age/65));}
    const visual=root.TechOpsNightCombat?.MOVES[kind]?.visual||kind;
    const move=atlas()?.moves[visual];return move?{kind,frame,face,age,source:move.frames[Math.max(0,frame)]}:null;
  }
  // A sequence of different silhouette drawings, with the ground foot or the
  // airborne hip as pivot. Keep launch and landing separate from the hit clock.
  function mikePose(n,m,choice){
    let x=0,y=0,angle=0,hip=0,source=choice?.source;
    const cell=(name,i)=>atlas().moves[name].frames[i];
    if(m.kind==='jump'){
      const vy=n.vy||0;
      if(m.spin&&!m.calm){
        // Fold knees through the fast part, open the leading leg on exit.
        source=m.spin<.18?cell('rising-kick',0):m.spin<.67?cell('air-kick',0):
          m.spin<.84?cell('air-kick',2):cell('kick',0);
        angle=2*Math.PI*ease(m.spin);
        hip=32;
      }else{
        source=vy< -6?cell('rising-kick',0):vy< -1?cell('air-kick',0):
          vy<3?cell('air',0):vy<8?cell('kick',0):cell('dash',3);
        hip=32;
        angle=.037*(n.vx||0)-.24*pulse(m.pursuit)+.18*pulse(m.dive);
        y=-4*pulse(m.pursuit);
      }
    }else if(!choice){
      if(!m.landing||m.calm)return null;
      source=m.landing>.64?cell('dash',0):cell('uppercut',0);
      angle=.1*m.landing;
    }else if(m.kind==='slide'){
      source=cell('sweep',m.progress<.13?0:m.progress<.48?1:m.progress<.86?2:3);
      angle=-.07*pulse(m.progress);
    }else if(m.kind==='dash'){
      angle=.14*pulse(m.progress);
    }else if(n._nightCombat?.attack&&choice.kind===m.kind){
      const visual=root.TechOpsNightCombat?.MOVES?.[m.kind]?.visual||m.kind;
      const rise=['rising-kick','uppercut','launcher'].includes(visual);
      const low=visual==='sweep'||visual==='low',slam=visual==='air-slam';
      const kick=visual==='kick'||visual==='air-kick';
      // Reach a distinct chamber before extension. Keep the last beat of the
      // strike, then fold back through the knee before resuming locomotion.
      if(!m.calm){
        if(visual==='rising-kick'&&m.offset<0&&m.strike>.2)source=cell('kick',0);
        if((kick||visual==='rising-kick')&&m.recover>.54&&m.recover<.89)source=cell('kick',0);
        if(visual==='uppercut'&&m.offset>=24&&m.recover<.55)source=cell('uppercut',2);
        if(slam&&m.landing>.42)source=cell('dash',0);
      }
      const reach=m.strike+.26*pulse(m.recover);
      hip=m.air?32:0;
      x=(low?5:rise?3:7)*reach-3*m.load-1.5*m.impact;
      y=(rise?-5:slam?4:0)*m.strike+(m.air?2:0)*m.load;
      angle=(rise?-.13:kick?-.09:slam?.21:low?.045:.085)*reach+
        (rise?.1:-.065)*m.load+.12*pulse(m.dive);
    }
    if(!source)return null;
    if(m.calm)x=y=angle=0;
    return {source,x,y,angle,hip,face:choice?.face||m.face};
  }

  // One narrow tapered brush stroke follows the swing. Never invent a hit
  // spark on a miss. Existing combat feedback owns sparks at the target.
  const ink={mike:'#ffb660',iona:'#a4deff',k:'#79ffd9',felicia:'#ffb5df'};
  function trail(ctx,n,px,py,height){
    const m=motion(n);
    if(!m||m.calm||!ctx.quadraticCurveTo)return;
    const move=root.TechOpsNightCombat?.MOVES?.[m.kind],kind=move?.visual||m.kind;
    const rise=kind==='uppercut'||kind==='launcher'||kind==='rising-kick';
    const sweep=kind==='sweep'||kind==='slide',slam=kind==='air-slam';
    const kick=kind==='kick'||kind==='air-kick';
    const flip=m.spin>0;
    if(!flip&&!m.landing&&!rise&&!sweep&&!kick&&!slam)return;
    const t=flip?m.spin:kind==='slide'?m.progress:unit((m.offset+32)/156);
    const alpha=m.landing||pulse(t);
    if(alpha<.02)return;
    const id=n._combatLab?.actor||root.TechOpsNightCombat?.actor?.(n)||'mike';
    ctx.save();
    ctx.translate(px+(n.w||22)/2,py+(n.h||34)+2);
    ctx.scale(m.face*height/75,height/75);
    ctx.globalAlpha*=alpha*(.54+.25*m.impact);
    ctx.fillStyle=ink[id]||ink.mike;
    function arc(x,y,u,v,endX,endY,bendX,bendY){
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.quadraticCurveTo(u,v,endX,endY);
      ctx.quadraticCurveTo(u+bendX,v+bendY,x,y);ctx.fill();
    }
    if(m.landing){
      for(const sign of [-1,1])arc(4*sign,0,22*sign,-1,(25+10*alpha)*sign,-6,0,4);
    }else if(flip){
      ctx.translate(0,-32);ctx.rotate(2*Math.PI*ease(t));
      arc(-34,8,-29,-49,24,-28,5,7);
    }else if(rise){
      ctx.rotate(-.42*(t-.3));
      arc(16,-8,62,-36,30,-75,-9,1);
    }else if(sweep){
      arc(-25,-5,34,9,59,-9,-4,-7);
    }else if(slam){
      arc(-8,-81,49,-58,40,-11,-8,-4);
    }else{
      arc(8,-13,40,-13,63,-42,-5,-6);
    }
    ctx.restore();
  }
  function draw(ctx,n,px,py,now,height){
    const im=warm(),a=atlas();if(!im||!a)return false;
    const m=motion(n);if(!m)return false;
    const pose=mikePose(n,m,sample(n,now));if(!pose)return false;
    const f=pose.source,[sx,sy,sw,sh]=f.rect,s=(height||75)/a.standingHeight,cx=px+(n.w||22)/2,base=py+(n.h||34)+3;
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(n.onGround){ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(cx,base-1,20,4,0,0,Math.PI*2);ctx.fill();}
    if(n.ifr>0&&Math.floor(m.time/80)%2)ctx.globalAlpha=.55;
    ctx.translate(cx,base);ctx.scale(pose.face,1);
    ctx.translate(pose.x,pose.y-pose.hip);
    if(pose.angle)ctx.rotate(pose.angle);
    ctx.drawImage(im,sx,sy,sw,sh,-f.pivot[0]*s,pose.hip-f.pivot[1]*s,sw*s,sh*s);
    ctx.restore();return true;
  }
  root.TechOpsNightMoves={VERSION:3,warm,sample,draw,phase,motion,trail};warm();
})(typeof globalThis!=='undefined'?globalThis:this);
