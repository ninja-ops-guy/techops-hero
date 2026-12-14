/* Felicia's violin rig: original approved identity, new authored attack cels.
 * Rendering is passive. Combat owns catches, movement, impacts and hit counts.
 */
(function(root){
  'use strict';
  const DEFAULTS={
    base:'assets/felicia-rig/felicia-base.png',
    core:'assets/felicia-rig/felicia-core-r1.png',
    grapple:'assets/felicia-rig/felicia-grapple-candidate.png'
  };
  const sources=Object.assign({},DEFAULTS,root.FELICIA_RIG_ASSETS||{}),images={};
  function load(key){
    if(!images[key]&&typeof root.Image==='function'){
      const image=new root.Image();image.src=sources[key];images[key]=image;
    }
    const image=images[key];
    return image&&image.complete&&image.naturalWidth?image:null;
  }
  function warm(){return !!(load('core')&&load('grapple')&&load('base'));}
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
    else if(c.grab){set='grapple';index=time-c.grab.at<100?8:9;kind='grab';}
    else if(a){
      const p=phase(a,time);
      if(a.kind==='felicia-heavy')index=p;
      else if(a.kind==='felicia-hook'){
        index=4+(rig?.hook?.phase==='reeling'?2:rig?.hook?.phase==='retract'?3:p);
      }else if(a.kind==='felicia-cinder')index=8+p;
      else if(a.kind==='felicia-cartwheel')index=12+p;
      // Up-heavy shares a braced rig cel pending a dedicated authored pose.
      else if(a.kind==='felicia-rise'){index=p<2?7:3;}
      else if(a.kind==='throw-up'){set='grapple';index=time-a.at<180?10:9;}
      else if(a.kind==='throw-down'){set='grapple';index=time-a.at<180?11:9;}
      else if(a.kind==='throw'){set='grapple';index=time-a.at<180?8:9;}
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
    return {set,index,kind,face:(a?.face||n.face||1)<0?-1:1,time};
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
        const f=impact.face||1;ctx.lineWidth=calm?3:5;ctx.strokeStyle='#cfadff';
        ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+f*28,y-30,x+f*20,y-105);ctx.stroke();
        ctx.lineWidth=1.5;ctx.strokeStyle='#f6e7ff';ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+f*28,y-30,x+f*20,y-105);ctx.stroke();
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
    const f=frame(n);if(!f)return false;
    const image=load(f.set);if(!image)return false;
    const rows=f.set==='base'?3:4,cw=image.naturalWidth/4,ch=image.naturalHeight/rows;
    const column=f.index%4,row=Math.floor(f.index/4);
    const sx=Math.round(column*cw),sy=Math.round(row*ch),sw=Math.round((column+1)*cw)-sx,sh=Math.round((row+1)*ch)-sy;
    const scale=f.set==='base'?84/288:f.set==='grapple'?84/268:84/231;
    const pivotX=f.set==='base'?198*cw/384:f.set==='grapple'?157:200*cw/384;
    const pivotY=f.set==='base'?307*ch/341.333333:f.set==='grapple'?296:(row>=2?242:246)*ch/256;
    const calm=!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const x=px+(n.w||22)/2,y=py+(n.h||34);
    effects(ctx,n,px-n.x,py-n.y,calm,f);
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(n.onGround){ctx.fillStyle='#00000048';ctx.beginPath();ctx.ellipse(x,y+2,22,4,0,0,Math.PI*2);ctx.fill();}
    ctx.translate(x,y);ctx.scale(f.face,1);
    if(f.kind==='run'&&!calm)ctx.translate(0,-Math.abs(Math.sin(f.time/95))*2);
    if(n.ifr>0&&!calm&&Math.floor(f.time/80)%2)ctx.globalAlpha=.65;
    ctx.drawImage(image,sx,sy,sw,sh,-pivotX*scale,-pivotY*scale,sw*scale,sh*scale);
    ctx.restore();
    return true;
  }
  root.TechOpsFeliciaRigVisuals={VERSION:1,sources,warm,owns,frame,draw,effects};
  Object.keys(sources).forEach(load);
})(typeof globalThis!=='undefined'?globalThis:this);
