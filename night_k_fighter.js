// Combat Lab K renderer. Uses the provisional clear-lens drawing from PR #185.
(function(root) {
  'use strict';
  const rigs = new WeakMap();
  const clamp = (v,a,b) => Math.max(a,Math.min(b,v));
  const ease = v => {v=clamp(v,0,1);return v*v*(3-2*v);};
  const lerp = (a,b,v) => a+(b-a)*v;
  const point = (a,b,v) => [lerp(a[0],b[0],v),lerp(a[1],b[1],v)];
  // The original K design is retained. Only the articulated pose changes;
  // equal-length bones keep elbows/knees connected during every in-between.
  function joint(start,end,upper,lower,bend) {
    let dx=end[0]-start[0],dy=end[1]-start[1],length=Math.hypot(dx,dy)||1;
    const distance=clamp(length,Math.abs(upper-lower)+.01,upper+lower-.01);
    dx/=length;dy/=length;
    const along=(upper*upper-lower*lower+distance*distance)/(2*distance);
    const across=Math.sqrt(Math.max(0,upper*upper-along*along))*bend;
    return {middle:[start[0]+dx*along-dy*across,start[1]+dy*along+dx*across],
      end:[start[0]+dx*distance,start[1]+dy*distance]};
  }
  function targetRig(kind,frame,motion,t) {
    const m=motion||{},power=clamp(Number.isFinite(m.extension)?m.extension:(frame===1||frame===2?1:0),0,1);
    const low=kind==='sweep'||kind==='low',air=/^air|^jump|bicycle/.test(kind);
    const crouch=clamp(Math.max(m.crouch||0,low?.82*power:0),0,1);
    const r={hipY:-39+12*crouch,bodyX:0,bodyY:0,bodyLean:0,roll:0,
      backFoot:[-17,-6],frontFoot:[14,-6],backHand:[-3,-45],frontHand:[21,-54]};
    if(kind==='walk') {
      const stride=Math.sin(t/105),other=-stride;
      r.backFoot=[-17+stride*10,-6-Math.max(0,other)*5];
      r.frontFoot=[14-stride*10,-6-Math.max(0,stride)*5];
      r.backHand=[-3-stride*5,-45];r.frontHand=[21+stride*5,-54];
      r.bodyY=-Math.abs(stride)*1.3;
    }
    if(air){r.backFoot=[-18,-19];r.frontFoot=[20,-16];r.backHand=[-7,-54];}
    let front=[21,-54],back=r.backHand;
    if(['jab','cross','air','low'].includes(kind)) {
      front=[kind==='cross'?45:43,kind==='low'?-39:-57];
      back=[-6,-57];r.bodyX=power*(kind==='cross'?3:1);
      r.bodyLean=power*(kind==='low'?.16:.045);
    } else if(['uppercut','launcher','throw-up'].includes(kind)) {
      front=[18,-94];back=[-8,-55];r.bodyLean=-.08*power;
      r.frontFoot=point(r.frontFoot,[20,-10],power);
    } else if(['kick','rising-kick','air-kick','bicycle-kick','sweep'].includes(kind)) {
      const toe=kind==='sweep'?[49,-6]:kind==='rising-kick'?[29,-77]:[48,-48];
      r.frontFoot=point(r.frontFoot,toe,power);front=[15,-64];back=[-16,-48];
      r.bodyLean=-.12*power;r.bodyX=-3*power;
    } else if(['air-slam','air-down','throw-down'].includes(kind)) {
      front=point(m.contacted?[21,-54]:[10,-91],[39,-38],power);
      back=point(m.contacted?[-3,-45]:[-4,-86],[22,-39],power);
      r.frontHand=front;r.backHand=back;r.bodyLean=.2*power;
      r.frontFoot=point(r.frontFoot,[26,-11],power);
      r.backFoot=point(r.backFoot,[-21,-25],power);
      return r;
    } else if(kind==='grab'||kind==='throw') {
      front=[43,-52];back=[26,-57];r.bodyLean=.06*power;
    } else if(kind==='block') {front=[20,-75];back=[0,-70];}
    else if(kind==='dash'){front=[26,-58];back=[-20,-35];r.bodyLean=.23;r.hipY=-29;}
    else if(kind==='hurt'){front=[28,-64];back=[-23,-56];r.bodyX=-4*power;r.bodyLean=-.16*power;}
    else if(kind==='down'||kind==='get-up') {
      const progress=Number.isFinite(m.reactionProgress)?m.reactionProgress:frame/3;
      const down=kind==='down'?ease(progress):1-ease(progress);
      r.roll=1.53*down;r.hipY=-39;
      r.frontFoot=point(r.frontFoot,[1,-8],down);r.backFoot=point(r.backFoot,[-6,-8],down);
      front=point(front,[8,-52],down);back=point(back,[-3,-48],down);
    }
    const amount=['block','dash','down','get-up'].includes(kind)?1:power;
    r.frontHand=point(r.frontHand,front,amount);r.backHand=point(r.backHand,back,amount);
    return r;
  }
  function sampleRig(n,pose,now) {
    const clock=n._nightCombat,time=clock?clock.time:Number(now)||0;
    const kind=pose?.kind||(!n.onGround?'jump':Math.abs(n.vx||0)>.2?'walk':'idle');
    const visual=root.TechOpsNightCombat?.MOVES[kind]?.visual||kind;
    let motion=pose?.motion||root.TechOpsNightMoves?.motion(n,now);
    if(pose)motion=Object.assign({},motion,{contacted:pose.contactIndex>=0});
    if(pose&&['down','get-up'].includes(kind))motion=Object.assign({},motion,{reactionProgress:pose.progress});
    const target=targetRig(visual,pose?.frame||0,motion,time);
    const token=clock?.attack||clock?.grab||clock?.slide||kind,face=pose?.face||n.face||1;
    let prior=rigs.get(n);
    if(prior&&(prior.clock!==clock||time<prior.time||prior.face!==face))prior=null;
    if(!prior||prior.token!==token||prior.kind!==kind) {
      const wind=clock?.attack?.windup||90;
      prior={clock,token,kind,face,from:prior?.value||target,at:clock?.attack?.at??time,
        duration:kind==='hurt'||kind==='down'?30:Math.min(70,wind*.7)};
      rigs.set(n,prior);
    }
    const amount=ease((time-prior.at)/prior.duration),value={};
    for(const key of Object.keys(target))value[key]=Array.isArray(target[key])?
      point(prior.from[key],target[key],amount):lerp(prior.from[key],target[key],amount);
    prior.value=value;prior.time=time;return value;
  }
  function oval(c,x,y,w,h,color) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
    c.fillStyle=color; c.fill();
  }
  function stroke(c,color,width,...points) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function text(c,word,x,y,size,color) {
    c.fillStyle=color; c.font='bold '+size+'px monospace';
    c.textAlign='center'; c.textBaseline='middle'; c.fillText(word,x,y);
  }
  // Stand-in drawn in code for private review. Do not bind the old K action
  // sheet with dark glasses and opaque matte. Keep the K patch legible both ways.
  function kAvatar(c,kind,frame,face,t,pose) {
    const rig=pose||targetRig(kind,frame,null,t||0);
    if(rig.roll){const fall=rig.roll/1.53;c.translate(-24*fall,-24*fall);c.rotate(rig.roll);}
    c.lineJoin=c.lineCap='round';
    const limb=(...points)=>{
      stroke(c,'#070b12',14,...points); stroke(c,'#263445',10,...points);
      stroke(c,'#425065',3,...points.map(n=>n-2));
    };
    const hip=rig.hipY+rig.bodyY;
    const backLeg=joint([-5,hip],rig.backFoot,20,22,-1),frontLeg=joint([4,hip],rig.frontFoot,20,22,-1);
    limb(-5,hip,...backLeg.middle,...backLeg.end);
    limb(4,hip,...frontLeg.middle,...frontLeg.end);
    for(const [x,y] of [backLeg.end,frontLeg.end]) {
      oval(c,x+3,y,10,6,'#080e18');stroke(c,'#647c8c',2,x-4,y+3,x+9,y+3);
    }
    c.translate(rig.bodyX,hip+35);c.rotate(rig.bodyLean);
    const frontArm=joint([5,-54],rig.frontHand,21,23,1),fist=frontArm.end;
    limb(5,-54,...frontArm.middle,...fist);
    oval(c,fist[0],fist[1],6,6,'#101922');
    stroke(c,'#64fdac',2,fist[0]-3,fist[1]-2,fist[0]+2,fist[1]-2);
    oval(c,0,-47,17,20,'#0a101c');
    oval(c,0,-48,14,17,'#263342');
    stroke(c,'#53606b',2,1,-62,2,-32);
    stroke(c,'#121925',5,-11,-34,11,-34);
    c.save(); c.translate(8,-51); c.scale(face,1);
    c.fillStyle='#0a1821'; c.fillRect(-5,-6,10,11);
    text(c,'K',0,0,10,'#83ffb9'); c.restore();
    const backArm=joint([-11,-54],rig.backHand,18,20,1);
    limb(-11,-54,...backArm.middle,...backArm.end);
    oval(c,...backArm.end,6,6,'#0c141c');
    oval(c,1,-74,17,18,'#060a0d');
    oval(c,5,-72,13,13,'#a36b50');
    oval(c,9,-72,10,11,'#d99568');
    oval(c,8,-64,9,4,'#442f2a');
    stroke(c,'#10171c',1.5,9,-66,14,-66);
    for(const x of [6,16]){
      oval(c,x,-73,5,4.5,'#0d1720');oval(c,x,-73,4,3.5,'#efdfc6');
      oval(c,x+1,-73,1.5,2.5,'#172233');stroke(c,'#fff',1,x-3,-73,x,-76);
    }
    oval(c,0,-84,18,12,'#0b131e');
    oval(c,0,-85,15,9,'#273747');
    for(let x=-12;x<=12;x+=4) stroke(c,'#3c4e61',1,x,-90,x+2,-82);
    stroke(c,'#111923',7,-15,-80,16,-81);
    stroke(c,'#4a5665',2,-14,-82,16,-83);
    stroke(c,'#070a10',6,-12,-73,-13,-88,-8,-94,1,-95);
    stroke(c,'#65717d',1.5,-13,-87,-8,-94,1,-95);
    oval(c,-11,-73,7,9,'#0a1017'); oval(c,-11,-73,4,6,'#48505e');
    stroke(c,'#78fcbe',1,-13,-75,-13,-71);
  }
  kAvatar.sample=sampleRig;kAvatar.targetRig=targetRig;kAvatar.joint=joint;
  root.TechOpsKFighter = kAvatar;
})(globalThis);
