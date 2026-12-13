/* K's registered production sprites. Original PNGs are reused unchanged.
 * Source approval record: b16a77b5ebb03cb7b48ab3f7e38f95a36d236d74.
 * This replaces the provisional code-drawn figure, not K's combat simulation.
 * The historical sheets retain their original dark lenses and matte pockets;
 * they are not a new clear-lens likeness or a complete authored fight cycle. */
(function(root) {
  'use strict';
  const freeze=Object.freeze;
  const ASSETS=freeze({
    action:freeze({src:'assets/v736/k_action_atlas.png',width:2016,height:920,cell:288,cellH:184,columns:7,count:30,referenceHeight:172,
      sha256:'6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb'}),
    studio:freeze({src:'assets/v736/k_studio_atlas.png',width:1632,height:1024,cell:272,cellH:256,columns:6,count:24,referenceHeight:210,
      sha256:'6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667'})
  });
  function cel(atlas,index,pivot,sourceFace=1) {
    const a=ASSETS[atlas];
    return freeze({atlas,index,source:freeze([index%a.columns*a.cell,Math.floor(index/a.columns)*a.cellH,a.cell,a.cellH]),
      pivot:freeze(pivot||[a.cell/2,a.cellH-1]),sourceFace});
  }
  // Only inspected cells are selectable. Do not cycle the entire sheet:
  // several cells contain terminals, instruments, obstacles or empty slots.
  // Punches reuse the existing rising-fist pose; no dedicated jab/cross cels
  // are present in these registered sheets. Keep that coverage limit explicit.
  const FRAMES=freeze({
    ready:cel('action',28),
    run0:cel('action',0),run1:cel('action',2),run2:cel('action',3),
    dash:cel('action',1),slide:cel('action',4),crouch:cel('action',6),
    punch:cel('studio',19,[128,255]),rise:cel('studio',19,[128,255]),
    // This is an authored back kick: K looks LEFT while the raised boot
    // strikes RIGHT. Orient by the striking boot, not the face or front hand.
    kick:cel('studio',18,[110,255],1),
    slam:cel('studio',20,[136,255]),hurt:cel('studio',17,[136,255]),
    down:cel('action',27),guard:cel('action',22),orb:cel('action',20),reach:cel('action',18)
  });
  const images={};
  function imageFor(key) {
    const asset=ASSETS[key];
    if(!asset||typeof root.Image!=='function')return null;
    let entry=images[key];
    if(!entry){
      const image=new root.Image();entry=images[key]={image,failed:false};
      image.onerror=()=>{entry.failed=true;};image.src=asset.src;
    }
    if(entry.failed)return null;
    const im=entry.image;
    if(!im.complete)return null;
    if(im.naturalWidth!==asset.width||im.naturalHeight!==asset.height){entry.failed=true;return null;}
    return im;
  }
  function ready(){let all=true;for(const key of Object.keys(ASSETS))if(!imageFor(key))all=false;return all;}
  function status(){if(ready())return 'ready';return typeof root.Image!=='function'||Object.values(images).some(e=>e.failed)?'unavailable':'loading';}
  function clockFor(n,now){const value=n?._nightCombat?n._nightCombat.time:now;return Number.isFinite(value)?value:0;}
  function selection(kind,pose,time,calm) {
    const phase=pose?.phase,frame=pose?.frame||0;
    const active=phase==='contact'||phase==='follow-through'||(!phase&&(frame===1||frame===2));
    if(kind==='walk')return ['run0','run1','run2','run1'][calm?0:Math.floor(Math.max(0,time)/110)%4];
    if(kind==='jump')return 'run1';
    if(kind==='dash')return 'dash';
    if(kind==='slide')return 'slide';
    if(kind==='block')return 'guard';
    if(kind==='hurt')return 'hurt';
    if(kind==='down')return 'down';
    if(kind==='get-up')return (pose?.progress||0)<.7?'down':'ready';
    if(kind==='grab')return 'reach';
    if(['air-slam','air-down','throw-down'].includes(kind))return active?'slam':phase==='anticipation'?'crouch':'ready';
    if(['kick','rising-kick','sweep','air-kick','bicycle-kick'].includes(kind))return active?'kick':phase==='anticipation'?'crouch':'ready';
    if(['uppercut','launcher','throw-up'].includes(kind))return active?'rise':'ready';
    if(['jab','cross','low','air'].includes(kind))return active?'punch':'ready';
    if(kind==='throw')return active?'reach':'ready';
    return 'ready';
  }
  function sample(n,pose,now) {
    n=n||{};
    const time=clockFor(n,now),kind=pose?.kind||(!n.onGround?'jump':Math.abs(n.vx||0)>.2?'walk':'idle');
    const visual=kind==='sweep'&&n._nightCombat?.slide&&!n._nightCombat.attack?'slide':root.TechOpsNightCombat?.MOVES[kind]?.visual||kind;
    const calm=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const key=selection(visual,pose,time,calm),fr=FRAMES[key],a=ASSETS[fr.atlas];
    return freeze({kind,key,atlas:fr.atlas,source:fr.source,pivot:fr.pivot,sourceFace:fr.sourceFace,clock:time,scale:100/a.referenceHeight});
  }
  function kFighter(ctx,kind,frame,face,time,chosen) {
    ready(); // Warm both sheets as soon as K is selected, before the first attack.
    const pose=chosen||sample({onGround:!/^air|^jump/.test(kind)}, {kind,frame}, time);
    const fr=FRAMES[pose.key];
    if(!fr)return false;
    const asset=ASSETS[fr.atlas],im=imageFor(fr.atlas);
    if(!im)return false;
    const scale=100/asset.referenceHeight,[sx,sy,sw,sh]=fr.source,[px,py]=fr.pivot;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.scale(fr.sourceFace,1);
    ctx.drawImage(im,sx,sy,sw,sh,-px*scale,-py*scale,sw*scale,sh*scale);ctx.restore();return true;
  }
  kFighter.VERSION=2;kFighter.ASSETS=ASSETS;kFighter.FRAMES=FRAMES;
  kFighter.sample=sample;kFighter.ready=ready;kFighter.status=status;
  root.TechOpsKFighter=kFighter;
})(globalThis);
