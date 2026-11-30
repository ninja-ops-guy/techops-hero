/* Good Dogs retro presentation. Called by existing render/step owners only.
 * All motion below is cosmetic: no collision, combat, input or save writes. */
(function(root){
  'use strict';
  const images={},bounds={katrin:[230,176,662,840],manchez:[252,186,710,842],warden:[98,9,1335,1004]};
  const MAX_PARTICLES=72,MAX_BURSTS=24;
  let current=null,mission=null,bodies=new WeakMap(),enemies=new WeakMap(),particles=[],bursts=[],time=0;
  const totals={dust:0,impact:0,landing:0,dash:0},actors={};
  const motion=root.matchMedia?root.matchMedia('(prefers-reduced-motion: reduce)'):null;
  const calm=()=>!!(motion&&motion.matches);
  const active=n=>!!(n&&n._v736&&!n.drive);
  function image(id){
    if(!images[id]&&root.Image){const im=new root.Image();images[id]=im;im.decoding='async';im.src='assets/good-dogs-retro/'+id+'.png';}
    const im=images[id];return im&&im.complete&&im.naturalWidth?im:null;
  }
  function reset(n){current=n;mission=n&&n._v736&&n._v736.m;bodies=new WeakMap();enemies=new WeakMap();particles=[];bursts=[];time=0;for(const who of Object.keys(actors))delete actors[who];}
  function burst(row,x,y,size,face){
    if(bursts.length>=MAX_BURSTS)bursts.shift();
    bursts.push({row,x,y,size,face:face||1,age:0,life:row===0?.38:.26});
  }
  function chips(x,y,color,count){
    for(let i=0;i<count&&particles.length<MAX_PARTICLES;i++){
      const a=(i+.5)/count*Math.PI;
      particles.push({x,y,vx:Math.cos(a)*(30+i*9),vy:-45-Math.sin(a)*90,age:0,life:.3+(i%3)*.07,color,size:2+(i%2)});
    }
  }
  function watch(body,who,dt){
    if(!body)return;
    const old=bodies.get(body),feet=body.y+(body.h||34),cx=body.x+(body.w||22)/2;
    const grounded=!!body.onGround,dash=(body.dashT||body.dash||0)>0;
    const v={who,x:body.x,y:body.y,hp:body.hp,grounded,dash,stride:old?old.stride:0,land:old?Math.max(0,old.land-dt):0};
    // Position-based stride prevents dust from idle velocities or paused input.
    if(old&&old.who===who&&Math.abs(body.x-old.x)<80&&Math.abs(body.y-old.y)<100){
      if(!old.grounded&&grounded){v.land=.18;totals.landing++;if(!calm()){burst(0,cx,feet+4,46,body.face);chips(cx,feet, '#bfa882',4);totals.dust++;}}
      if(old.grounded&&!grounded&&(body.vy||0)<0&&!calm()){burst(0,cx,feet+5,30,-body.face);totals.dust++;}
      if(grounded&&!calm()){
        v.stride+=Math.abs(body.x-old.x);
        if(v.stride>=22){v.stride%=22;burst(0,cx-(body.face||1)*13,feet+4,24,-body.face);totals.dust++;}
      }
      if(dash&&!old.dash&&!calm()){burst(0,cx,feet+4,40,-body.face);totals.dash++;}
      if(Number.isFinite(old.hp)&&body.hp<old.hp){burst(who==='katrin'?2:1,cx,feet-30,calm()?22:42,body.face);totals.impact++;}
    }
    bodies.set(body,v);
  }
  function update(n,dt){
    if(!active(n)){if(current)reset(null);return;}
    if(n!==current||mission!==n._v736.m)reset(n);
    if(root.S&&(root.S.paused||root.S.inDialog||root.S.gameOver)||root.document&&root.document.hidden||
      root.TechOpsGoodDogsCoop&&root.TechOpsGoodDogsCoop.blocked())return;
    dt=Math.max(0,Math.min(.05,Number(dt)||0));if(!dt)return;time+=dt;
    particles=particles.filter(p=>{p.age+=dt;p.vy+=300*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;return p.age<p.life;});
    bursts=bursts.filter(p=>(p.age+=dt)<p.life);
    const c=n._v736;
    watch(n,c.active,dt);watch(c.partner,c.active==='katrin'?'manchez':'katrin',dt);
    for(const e of n.enemies||[]){
      const old=enemies.get(e);
      if(old&&e.hp<old.hp){
        burst(c.active==='katrin'?2:1,e.x+(e.w||24)/2,e.y+(e.h||34)/2,calm()?22:48,1);
        if(!calm()){
          chips(e.x+(e.w||24)/2,e.y+(e.h||34)/2,'#ffd381',e.hp<=0?8:4);
          if(e.hp<=0)burst(3,e.x+(e.w||24)/2,e.y+(e.h||34),42,1);
        }
        totals.impact++;
      }
      enemies.set(e,{hp:e.hp});
    }
  }
  function drawDog(ctx,who,body,cx,base,height,pose){
    const im=image(who),b=bounds[who];if(!im||!b)return false;
    body=body||{};
    const h=height,w=h*b[2]/b[3],moving=Math.abs(body.vx||0)>.45&&body.onGround!==false;
    const attack=pose==='strike'||pose==='cast'||(body.jabAnim||body.anim||0)>0;
    const down=pose==='down'||body.hp<=0,block=pose==='shield'||body.block;
    const dash=(body.dashT||body.dash||0)>0,land=bodies.get(body)?.land||0;
    let sx=1,sy=1,bob=0,tilt=0;
    if(!calm()&&!down){
      const phase=time*19+(who==='manchez'?1.8:0);
      if(moving){bob=Math.abs(Math.sin(phase))*2.4;sx=1+Math.sin(phase)*.025;sy=1-Math.sin(phase)*.025;tilt=Math.sin(phase)*.025;}
      else sy=1+Math.sin(time*3.2)*.012;
      if(body.onGround===false){sy=1.06;sx=.96;tilt=Math.max(-.10,Math.min(.10,(body.vy||0)*.012));}
      if(land){sy=1-.16*land/.18;sx=1+.10*land/.18;}
      if(attack){sx=1.08;sy=.94;tilt=.06;}
      if(dash){sx=1.15;sy=.83;tilt=.08;}
    }
    if(block){sy=.84;sx=1.08;}
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(!down){ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(Math.round(cx),Math.round(base+1),w*.32,3,0,0,Math.PI*2);ctx.fill();}
    ctx.translate(Math.round(cx),Math.round(base-bob));ctx.scale(body.face<0?-1:1,1);
    if(down){ctx.rotate(-.95);ctx.scale(.85,.72);}else{ctx.rotate(tilt);ctx.scale(sx,sy);}
    if(body.ifr>0&&Math.floor(time*15)%2)ctx.globalAlpha*=.58;
    ctx.drawImage(im,...b,-w/2,-h,w,h);
    if(attack){ctx.strokeStyle=who==='katrin'?'#6ceaff':'#ffcc64';ctx.lineWidth=2;ctx.beginPath();ctx.arc(w*.30,-h*.38,w*.30,-1.1,.5);ctx.stroke();}
    ctx.restore();
    actors[who]={id:who,state:down?'down':attack?'attack':block?'block':body.onGround===false?'jump':moving?'run':'idle',source:'retro-generated',frame:0,motion:'procedural',at:time};
    return true;
  }
  function drawWarden(ctx,n,e){
    const im=image('warden');if(!active(n)||!im||!e)return false;
    const h=Math.max(104,(e.h||52)*2),b=bounds.warden,w=h*b[2]/b[3],cx=e.x+(e.w||40)/2-(n.cam||0),base=e.y+(e.h||52);
    const bob=calm()?0:Math.sin(time*3)*2;
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(e.hitT>0)ctx.globalAlpha=.7;
    ctx.drawImage(im,...b,Math.round(cx-w/2),Math.round(base-h+bob),w,h);
    // The warning follows the existing windup; it never advertises a new attack.
    if(e.windup>0){ctx.strokeStyle='#ff6656';ctx.lineWidth=2;ctx.strokeRect(Math.round(e.x-(n.cam||0)-3),Math.round(e.y-3),e.w+6,e.h+6);}
    ctx.restore();return true;
  }
  function drawEffects(ctx,n){
    if(!active(n)||current!==n||mission!==n._v736.m)return false;
    const im=image('effects'),cam=n.cam||0;
    ctx.save();ctx.imageSmoothingEnabled=false;
    for(const p of bursts){
      const x=p.x-cam;if(x<-90||x>ctx.canvas.width+90)continue;
      const f=Math.min(3,Math.floor(p.age/p.life*4));
      ctx.save();ctx.translate(Math.round(x),Math.round(p.y));ctx.scale(p.face<0?-1:1,1);ctx.globalAlpha=1-p.age/p.life*.65;
      if(im){const cw=im.naturalWidth/4,ch=im.naturalHeight/4;ctx.drawImage(im,Math.round(f*cw),Math.round(p.row*ch),Math.floor(cw),Math.floor(ch),-p.size/2,-p.size*.88,p.size,p.size);}
      else{ctx.fillStyle=p.row===0?'#bba98a':p.row===2?'#83edff':'#ffd580';ctx.fillRect(-3,-6,6,6);}
      ctx.restore();
    }
    for(const p of particles){ctx.globalAlpha=1-p.age/p.life;ctx.fillStyle=p.color;ctx.fillRect(Math.round(p.x-cam),Math.round(p.y),p.size,p.size);}
    ctx.restore();return true;
  }
  function status(){return{ready:['katrin','manchez','warden','effects'].every(k=>!!image(k)),particles:particles.length,bursts:bursts.length,limits:{particles:MAX_PARTICLES,bursts:MAX_BURSTS},totals:{...totals},actors:{...actors},mission,reducedMotion:calm()};}
  root.TechOpsGoodDogsRetro={image,active,update,drawDog,drawWarden,drawEffects,status,sceneTime:()=>calm()?0:time};
  ['katrin','manchez','warden','effects'].forEach(image);
})(typeof globalThis!=='undefined'?globalThis:this);
