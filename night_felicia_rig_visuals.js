/* Felicia's violin rig: original approved identity, new authored attack cels.
 * Rendering is passive. Combat owns catches, movement, impacts and hit counts.
 */
(function(root){
  'use strict';
  const DEFAULTS={
    base:'assets/felicia-rig/felicia-base.png',
    core:'assets/felicia-rig/felicia-core-r1.png',
    grapple:'assets/felicia-rig/felicia-grapple-candidate.png',
    rise:'assets/felicia-rig/felicia-rise-r1.png',
    supportGround:'assets/felicia-rig/felicia-support-ground-r3.png',
    supportAir:'assets/felicia-rig/felicia-support-air-r3.png'
  };
  const sources=Object.assign({},DEFAULTS,root.FELICIA_RIG_ASSETS||{}),images={};
  function load(key){
    if(!images[key]&&typeof root.Image==='function'){
      const image=new root.Image();image.src=sources[key];images[key]=image;
    }
    const image=images[key];
    return image&&image.complete&&image.naturalWidth?image:null;
  }
  function warm(){return Object.keys(sources).every(key=>!!load(key));}
  const supportSet=air=>air?'supportAir':'supportGround';
  const newSet=set=>set==='rise'||set==='supportGround'||set==='supportAir';
  function supportIndex(age,kind){
    if(kind==='grab')return age<40?0:age<80?1:age<120?2:3;
    if(age>=225)return 14;
    if(age>=180)return 13;
    return (kind==='throw-up'?7:kind==='throw-down'?10:4)+(age<45?0:age<105?1:2);
  }
  function owns(n){return !!n&&n.w!==0&&root.TechOpsNightCombat?.active(n)&&root.TechOpsNightCombat.actor(n)==='felicia';}
  function phase(a,time){
    const age=Math.max(0,time-a.at),wind=a.windup||80;
    if(age<wind*.5)return 0;
    if(age<wind)return 1;
    if(age<wind+Math.min(100,Math.max(40,(a.duration-wind)*.45)))return 2;
    return 3;
  }
  function frame(n){
    if(!owns(n))return null;
    const c=n._nightCombat||{time:0},a=c.attack,rig=root.TechOpsNightCombat.rig?.(n),time=c.time||0;
    let set='core',index=0,kind=a?.kind||'idle';
    if(n.hp<=0||n.down>0){set='base';index=10;kind='down';}
    else if(c.stunUntil>time){set='base';index=11;kind='hurt';}
    else if(c.grab){set=supportSet(c.grab.air);index=supportIndex(Math.max(0,time-c.grab.at),'grab');kind='grab';}
    else if(a){
      const p=phase(a,time);
      if(a.kind==='felicia-heavy')index=p;
      else if(a.kind==='felicia-hook'){
        index=4+(rig?.hook?.phase==='reeling'?2:rig?.hook?.phase==='retract'?3:p);
      }else if(a.kind==='felicia-cinder')index=8+p;
      else if(a.kind==='felicia-cartwheel')index=12+p;
      else if(a.kind==='felicia-rise'){set='rise';index=p;}
      else if(['throw','throw-up','throw-down'].includes(a.kind)){
        // Choose the aerial silhouette while airborne; land into the grounded recovery.
        set=supportSet(!n.onGround);index=supportIndex(Math.max(0,time-a.at),a.kind);
      }
      else if(['jab','cross','launcher','uppercut','low','air','air-down'].includes(a.kind)){
        set='base';index=p<2?0:/launcher|uppercut/.test(a.kind)?4:a.kind==='air-down'?7:2;
      }else if(a.kind==='felicia-precision'||/kick/.test(a.kind)){set='base';index=6;}
      else if(a.kind==='felicia-sweep'||/sweep|slam/.test(a.kind)){set='base';index=8;}
      else if(a.kind==='felicia-notes')index=[1,2,1,3][p];
      else if(a.kind==='felicia-missile'){set='base';index=11;}
    }else if(n.block){set='base';index=11;kind='block';}
    else if(n.flip>0&&!n.onGround){set='base';index=9;kind='flip';}
    else if(!n.onGround){set='base';index=(n.vy||0)<0?5:7;kind='jump';}
    else if(Math.abs(n.vx||0)>.5){set='base';index=1;kind='run';}
    return {set,index,kind,face:((c.grab?n.face:a?.face)||n.face||1)<0?-1:1,time};
  }
  // R5: native enemy rect; draw-time grip retarget and local edge occlusion.
  // No state or stored artwork changes. R3 source cutouts, same scale/pivot.
  const GRIP_SCALE=84/231, GRIP_DEFS=[
   {palms:[[241,153],[269,110]],pivots:[[184,134],[215,124]],far:[[213,115],[224,110],[242,105],[249,76],[310,76],[310,137],[241,139],[221,139],[209,132]],near:[[180,124],[194,132],[209,137],[220,137],[235,130],[310,130],[310,178],[249,178],[221,174],[199,168],[182,151]]},
   {palms:[[236,154],[257,115]],pivots:[[181,133],[212,124]],far:[[207,115],[225,110],[234,104],[243,76],[310,76],[310,136],[244,137],[222,138],[207,134]],near:[[176,124],[194,131],[210,137],[223,136],[235,134],[310,134],[310,178],[240,178],[218,174],[198,170],[182,151]]}];
  const gripCache=new WeakMap(),gripMasks=new WeakMap(),gripCels=new WeakMap(),gripPlans=new WeakMap(),gripProvenance=new WeakMap();
  function gripCanvas(w,h){const c=root.document?.createElement?.('canvas');if(!c)return null;c.width=w;c.height=h;return c;}
  function gripPath(c,points){c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();}
  function gripDefinition(index,air){const d=GRIP_DEFS[index-2];if(!d)return null;if(index===3&&air)return {...d,palms:[[236,153],[257,115]]};return d;}
  function gripTransform(p,piv,deg,scale){const a=deg*Math.PI/180,dx=(p[0]-piv[0])*scale,dy=(p[1]-piv[1])*scale;return [piv[0]+dx*Math.cos(a)-dy*Math.sin(a),piv[1]+dx*Math.sin(a)+dy*Math.cos(a)];}
  function gripMask(atlas,cell){
   if(!atlas||atlas.naturalWidth!==336||atlas.naturalHeight!==224||!Number.isInteger(cell)||cell<0||cell>3)return null;
   let masks=gripMasks.get(atlas);if(!masks){masks=new Map();gripMasks.set(atlas,masks);}
   if(masks.has(cell))return masks.get(cell);
   const cv=gripCanvas(112,112);if(!cv)return null;
   try{const c=cv.getContext('2d',{willReadFrequently:true});c.drawImage(atlas,cell%3*112,Math.floor(cell/3)*112,112,112,0,0,112,112);const a=c.getImageData(0,0,112,112).data;masks.set(cell,a);return a;}catch(_){return null;}
  }
  function gripAlpha(alpha,face,p,rx,ry,size){
   let min=255;
   // Quantized rect keys have <=.125 world pixel error. The 0.75px
   // check includes native half-pixel uncertainty and that cache error.
   for(const ox of [-.75,0,.75])for(const oy of [-.75,0,.75]){
    const x=Math.floor((face*(p[0]-200)*GRIP_SCALE-rx+ox)*112/size),y=Math.floor(((p[1]-270)*GRIP_SCALE-ry+oy)*112/size);
    min=Math.min(min,x>=0&&x<112&&y>=0&&y<112?alpha[(y*112+x)*4+3]:0);
   }return min;
  }
  function gripSolve(atlas,cell,face,index,air,rx,ry,size){
   const d=gripDefinition(index,air),alpha=gripMask(atlas,cell);if(!d||!alpha)return null;
   rx=Math.round(rx*4)/4;ry=Math.round(ry*4)/4;
   const key=[cell,face,index,+air,rx,ry,size].join('/');
   // Include atlas identity in key scope (source image object).
   let cache=gripCache.get(atlas);if(!cache){cache=new Map();gripCache.set(atlas,cache);}if(cache.has(key))return cache.get(key);
   // A clamped target sits unusually close to the actor centre. Prefer
   // near-native arm lengths there; leave the interior R4 solve unchanged.
   const edge=face*(rx+size/2)<14;
   const lists=d.palms.map((p,j)=>{const all=[];for(let angle=15;angle<=85;angle+=2)for(let k=19;k<=26;k++){const scale=k/20,q=gripTransform(p,d.pivots[j],angle,scale);if(gripAlpha(alpha,face,q,rx,ry,size)>=96)all.push({angle,scale,q,cost:angle+(scale-1)**2*(edge?720:120)});}return all.sort((a,b)=>a.cost-b.cost);});
   let best=null;outer:for(const a of lists[0]){
    if(best&&a.cost+(lists[1][0]?.cost??Infinity)>=best.cost)break;
    for(const b of lists[1]){
     const cost=a.cost+b.cost;if(best&&cost>=best.cost)break;
     if(b.q[0]<a.q[0]+15||a.q[1]<b.q[1]+18||Math.hypot(b.q[0]-a.q[0],b.q[1]-a.q[1])<30)continue;
     best={cost,angles:[a.angle,b.angle],scales:[a.scale,b.scale],palms:[a.q,b.q],key,edge,face,rx,ry,size,cell};
     break;
    }
   }
   // Bound memory; no stale plans across different atlas objects.
   if(cache.size>=256)cache.clear();cache.set(key,best);return best;
  }
  function gripCompose(image,index,air,plan,atlas){
   let cache=gripCels.get(image);if(!cache){cache=new Map();gripCels.set(image,cache);}
   const key=[index,+air,...plan.angles,...plan.scales,plan.edge?plan.key:'interior'].join('/');if(cache.has(key))return cache.get(key);
   const src=gripCanvas(384,280),out=gripCanvas(384,280),d=gripDefinition(index,air);if(!src||!out||!d)return null;
   const sc=src.getContext('2d'),c=out.getContext('2d');sc.imageSmoothingEnabled=false;c.imageSmoothingEnabled=false;
   sc.drawImage(image,index*384,0,384,280,0,0,384,280);
   c.drawImage(src,0,0);c.globalCompositeOperation='destination-out';
   for(const points of [d.far,d.near]){gripPath(c,points);c.fill();}
   // At a clamped edge, the native coil is partially behind Felicia's
   // body. Reveal only its actual alpha under the lower contact region;
   // redraw both original arm cutouts above it, keeping palms foreground.
   // No second enemy blit, rect translation, or combat state modification.
   if(plan.edge&&atlas){
    const cx=(plan.palms[0][0]+plan.palms[1][0])/2,cy=(plan.palms[0][1]+plan.palms[1][1])/2;
    c.save();
    c.beginPath();c.rect(151,139,170,87);c.clip();
    c.beginPath();c.ellipse(cx,cy+9,47,49,0,0,Math.PI*2);c.clip();
    c.translate(200+plan.face*plan.rx/GRIP_SCALE,270+plan.ry/GRIP_SCALE);c.scale(plan.face,1);
    c.drawImage(atlas,plan.cell%3*112,Math.floor(plan.cell/3)*112,112,112,0,0,plan.size/GRIP_SCALE,plan.size/GRIP_SCALE);
    c.restore();
   }
   c.globalCompositeOperation='source-over';
   for(const j of [1,0]){
    c.save();c.translate(...d.pivots[j]);c.rotate(plan.angles[j]*Math.PI/180);c.scale(plan.scales[j],plan.scales[j]);c.translate(-d.pivots[j][0],-d.pivots[j][1]);gripPath(c,j?d.far:d.near);c.clip();c.drawImage(src,0,0);c.restore();
   }
   // Keep the original boot/ground silhouette intact even when the
   // retargeted near arm reaches the lower edge of the cel.
   if(plan.edge){c.clearRect(0,242,384,38);c.drawImage(src,0,242,384,38,0,242,384,38);}
   if(cache.size>=128)cache.clear();cache.set(key,out);
    gripProvenance.set(out,{asset:image.src,sourceCell:[index*384,0,384,280],planKey:plan.key,edgeOcclusion:plan.edge});
    return out;
  }
  // Source-derived contact rectangles (left-facing x, right-facing x, top,
  // size) relative to Felicia's centre/feet. Enemy atlas is NOT mirrored.
  // At G0/G1 both estimated palm anchors intersect alpha>=96 for the exact
  // 112px cells, with >=1.5 world px interior margin under half-pixel rounding.
  const CONTACT={thug:[-55,-7,-71,58],guard:[-56,-12,-72,58],
    skimmer:[-54,-4,-72,58],hunter:[-57,-8,-69,60]};
  const lastContact=new WeakMap(),renderAnchors=new WeakMap();
  const anchorOf=n=>({x:n.x-(n.cam||0)+(n.w||22)/2,y:n.y+(n.h||34)});
  function withTargetAnchor(n,render){
    if(!owns(n))return render();
    const prior=renderAnchors.get(n);
    renderAnchors.set(n,anchorOf(n));
    try{return render();}
    finally{if(prior)renderAnchors.set(n,prior);else renderAnchors.delete(n);}
  }
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function targetPresentation(n,e,rect,atlas,cell){
    // v737 hides the player by temporarily zeroing NM.w/h during base draw.
    // The scope supplies the original screen-space anchor without allowing
    // the hidden actor renderer to draw a second sprite.
    const anchor=n&&(renderAnchors.get(n)||(owns(n)?anchorOf(n):null));
    if(!e||!rect||!anchor||!e.alive){if(e)lastContact.delete(e);return null;}
    const c=n._nightCombat,g=c?.grab,ec=e._nightCombat,a=c?.attack;
    const contact=e.kind==='hunter'&&rect.size===58?[-55,-8,-69,58]:CONTACT[e.kind];
    if(!contact||rect.size!==contact[3]||!c||!ec){lastContact.delete(e);return null;}
    if(g?.enemy===e&&ec.held){
      if(!load(supportSet(g.air))){lastContact.delete(e);return null;}
      const face=n.face<0?-1:1,age=Math.max(0,c.time-g.at);
      const weight=clamp((age-40)/40,0,1);
      // R4 is deliberately limited to the guard represented by the historical
      // 16-point defect. Other archetypes preserve their already-approved R3
      // presentation. For supported decoded guard geometry the enemy stays at
      // the exact native draw rect, including stow and release.
      if(e.kind==='guard'&&cell===1&&rect.size===58&&gripMask(atlas,cell)){
        const index=supportIndex(age,'grab'),set=supportSet(g.air);
        const plan=gripSolve(atlas,cell,face,index,!!g.air,rect.x-anchor.x,rect.y-anchor.y,rect.size);
        gripPlans.set(n,{g,time:c.time,face,index,set,plan,atlas});
        lastContact.set(e,{n,c,grab:g,time:c.time,face,dx:0,dy:0});
        return {dx:0,dy:0,phase:'held',face,weight,anchor:{...anchor},index,set,plan,nativeGuard:true};
      }
      gripPlans.delete(n);
      const left=anchor.x+contact[face<0?0:1];
      const top=anchor.y+contact[2];
      // Bound world-edge presentation corrections. Colliders and camera are untouched.
      const dx=clamp(left-rect.x,-36,36)*weight,dy=clamp(top-rect.y,-30,30)*weight;
      const result={dx,dy,phase:'held',face,weight,anchor:{...anchor},index:supportIndex(age,'grab'),set:supportSet(g.air)};
      lastContact.set(e,{n,c,grab:g,time:c.time,face,dx,dy});
      return result;
    }
    const last=lastContact.get(e);
    if(!last||last.n!==n||last.c!==c||g||ec.held||c.time<last.time){
      lastContact.delete(e);return null;
    }
    const release=(c.events||[]).slice().reverse().find(ev=>ev.targetId===ec.id&&ev.time>=last.time&&
      (ev.type==='escape'||ev.type==='throw'&&a?.at===ev.time&&['throw','throw-up','throw-down'].includes(a.kind)));
    if(!release||c.time-release.time>=64){lastContact.delete(e);return null;}
    const face=a?.face<0?-1:1,weight=clamp(1-(c.time-release.time)/64,0,1);
    // A backwards throw already changes collider side in the qualified mechanics.
    // Carry only the small local correction, mirrored on a reversal, never the
    // opponent's old absolute position; the released art follows real flight.
    return {dx:last.dx*(release.type==='throw'&&face!==last.face?-1:1)*weight,
      dy:last.dy*weight,phase:'release',face:last.face,weight};
  }
  function socket(n,f){
    const points=[[286,108],[313,108],[305,107],[279,121],[310,100],[333,96],[262,110],[279,122],[277,184],[281,190],[256,160],[281,187]];
    const point=f?.set==='core'&&points[f.index];
    if(!point)return {x:n.x+(n.w||22)/2+(n.face||1)*28,y:n.y+(n.h||34)-48};
    return {x:n.x+(n.w||22)/2+f.face*(point[0]-200)*84/231,y:n.y+(n.h||34)+(point[1]-(f.index>=8?242:246))*84/231};
  }
  function effects(ctx,n,dx,dy,calm,f){
    const r=root.TechOpsNightCombat.rig?.(n);if(!r)return;
    const hook=r.hook,muzzle=socket(n,f||frame(n));
    ctx.save();
    if(hook){
      const ax=muzzle.x+dx,ay=muzzle.y+dy,bx=hook.x+dx,by=hook.y+dy-28;
      ctx.lineWidth=2;ctx.strokeStyle='#c8aaf2';ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
      ctx.lineWidth=.8;ctx.strokeStyle='#ecddff';ctx.beginPath();ctx.moveTo(ax,ay-1);ctx.lineTo(bx,by-1);ctx.stroke();
      const f=hook.face||1;ctx.strokeStyle='#dce6ec';ctx.lineWidth=2;
      ctx.beginPath();ctx.moveTo(bx-7*f,by);ctx.lineTo(bx+3*f,by);ctx.lineTo(bx-2*f,by-6);ctx.moveTo(bx+3*f,by);ctx.lineTo(bx-2*f,by+6);ctx.stroke();
      if(hook.phase==='reeling'&&!calm){ctx.fillStyle='#f2d7ff';ctx.fillRect(bx-2,by-2,4,4);}
    }
    for(const p of r.projectiles||[]){
      const hot=p.kind==='felicia-cinder',offsetX=(hot?8:28)*p.face,offsetY=hot?-5:-28,x=p.x+dx+offsetX,y=p.y+dy+offsetY;
      ctx.strokeStyle=hot?'#ffaf4d':'#c293ff';ctx.lineWidth=hot?3:2;
      ctx.beginPath();ctx.moveTo((p.previousX??p.x-p.vx*.015)+dx+offsetX,(p.previousY??p.y-p.vy*.015)+dy+offsetY);ctx.lineTo(x,y);ctx.stroke();
      ctx.fillStyle=hot?'#fff0b8':'#f8e4ff';ctx.fillRect(x-2,y-2,4,4);
      if(!calm){ctx.globalAlpha=.35;ctx.fillStyle=hot?'#ff6835':'#9a5dff';ctx.beginPath();ctx.arc(x,y,hot?7:5,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;}
    }
    for(const impact of r.impacts||[]){
      if(impact.type==='rig-fire')continue;
      const hot=/cinder|burn/.test(impact.type),life=Math.max(0,1-impact.age/450);
      if(!life)continue;
      const x=impact.x+dx,y=impact.y+dy-(hot?0:28),radius=(impact.radius||18)*(calm?.65:1+(1-life)*.5);
      ctx.globalAlpha=life;ctx.strokeStyle=hot?'#ffb95d':'#d9a6ff';ctx.lineWidth=2;
      if(impact.type==='rig-rise'){
        const face=impact.face||1;
        const dedicated=!!load('rise'),trailLife=dedicated?Math.max(0,1-impact.age/165):life;
        const ax=dedicated?x+face*(43*84/231-14):x;
        // Lock to the authored muzzle at the firing event, not a later player pose.
        const ay=dedicated?impact.y+dy+24+(29-270)*84/231:y;
        if(trailLife){
          ctx.globalAlpha=trailLife;ctx.lineWidth=calm?3:5;ctx.strokeStyle='#cfadff';
          ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(ax+face*(dedicated?10:28),ay-(dedicated?12:30),ax+face*(dedicated?7:20),ay-(dedicated?30:105));ctx.stroke();
          ctx.lineWidth=1.5;ctx.strokeStyle='#f6e7ff';ctx.beginPath();ctx.moveTo(ax,ay);ctx.quadraticCurveTo(ax+face*(dedicated?10:28),ay-(dedicated?12:30),ax+face*(dedicated?7:20),ay-(dedicated?30:105));ctx.stroke();
        }
        ctx.globalAlpha=life;
      }
      ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.stroke();
      if(!calm)for(let i=0;i<6;i++){
        const angle=i*Math.PI/3+.2,dist=radius+8*(1-life);
        ctx.fillStyle=hot?'#ffe2a0':'#eee2ff';ctx.fillRect(x+Math.cos(angle)*dist-1,y+Math.sin(angle)*dist-1,3,3);
      }
    }
    ctx.restore();
  }
  function draw(ctx,n,px,py,now){
    let f=frame(n);if(!f)return false;
    let image=load(f.set);
    // The legacy cels remain the decode-failure fallback. Never replace combat state.
    if(!image&&newSet(f.set)){
      const c=n._nightCombat,a=c.attack,age=f.time-(a?.at||0);
      const legacy=f.kind==='felicia-rise'?{set:'core',index:f.index<2?7:3}:
        {set:'grapple',index:f.kind==='grab'?(f.time-c.grab.at<100?8:9):
          age>=180?9:f.kind==='throw-up'?10:f.kind==='throw-down'?11:8};
      f={...f,...legacy};image=load(f.set);
    }
    if(!image)return false;
    const rows=f.set==='rise'?1:f.set==='base'?3:4,cw=image.naturalWidth/4,ch=image.naturalHeight/rows;
    const column=f.index%4,row=Math.floor(f.index/4);
    const sx=Math.round(column*cw),sy=Math.round(row*ch),sw=Math.round((column+1)*cw)-sx,sh=Math.round((row+1)*ch)-sy;
    const scale=f.set==='base'?84/288:f.set==='grapple'?84/268:84/231;
    const pivotX=f.set==='base'?198*cw/384:f.set==='grapple'?157:200*cw/384;
    const pivotY=newSet(f.set)?270*ch/280:f.set==='base'?307*ch/341.333333:f.set==='grapple'?296:(row>=2?242:246)*ch/256;
    const calm=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const x=px+(n.w||22)/2,y=py+(n.h||34);
    effects(ctx,n,px-n.x,py-n.y,calm,f);
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(n.onGround){ctx.fillStyle='#00000048';ctx.beginPath();ctx.ellipse(x,y+2,22,4,0,0,Math.PI*2);ctx.fill();}
    ctx.translate(x,y);ctx.scale(f.face,1);
    if(f.kind==='run'&&!calm)ctx.translate(0,-Math.abs(Math.sin(f.time/95))*2);
    if(n.ifr>0&&!calm&&Math.floor(f.time/80)%2)ctx.globalAlpha=.65;
    const contact=gripPlans.get(n),combat=n._nightCombat;
    const grip=f.kind==='grab'&&contact?.g===combat.grab&&contact.time===combat.time&&contact.index===f.index&&contact.face===f.face&&contact.set===f.set&&contact.plan;
    const composed=grip&&gripCompose(image,f.index,f.set==='supportAir',grip,contact.atlas);
    if(composed)ctx.drawImage(composed,0,0,384,280,-pivotX*scale,-pivotY*scale,sw*scale,sh*scale);
    else ctx.drawImage(image,sx,sy,sw,sh,-pivotX*scale,-pivotY*scale,sw*scale,sh*scale);
    ctx.restore();
    return true;
  }
  root.TechOpsFeliciaRigVisuals={VERSION:4,sources,warm,owns,frame,draw,effects,targetPresentation,withTargetAnchor,sourceForBlit:image=>gripProvenance.get(image)||null};
  Object.keys(sources).forEach(load);
})(typeof globalThis!=='undefined'?globalThis:this);
