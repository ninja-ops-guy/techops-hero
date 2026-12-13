// Combat Lab fighters. K retains the provisional clear-lens drawing from PR #185.
// Felicia's profile comes directly from her original sheet (128 px per cell).
(function(root) {
  'use strict';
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
  function kHead(c) {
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
  function jacket(c,face,felicia) {
    if(felicia){
      oval(c,0,-47,15,19,'#100e13');
      oval(c,0,-48,13,16,'#241c22');
      stroke(c,'#0e0b11',11,2,-55,2,-34);
      stroke(c,'#d8ae66',2,-8,-60,-5,-35,-11,-35);
      stroke(c,'#d8ae66',2,10,-60,11,-35,14,-35);
      oval(c,2,-58,6,5,'#edbca1');
      stroke(c,'#170f13',2,-3,-59,7,-59);
      oval(c,2,-56,1.5,2,'#ffdf9d');
    }else{
      oval(c,0,-47,17,20,'#0a101c');
      oval(c,0,-48,14,17,'#263342');
      stroke(c,'#53606b',2,1,-62,2,-32);
      stroke(c,'#121925',5,-11,-34,11,-34);
      c.save(); c.translate(8,-51); c.scale(face,1);
      c.fillStyle='#0a1821'; c.fillRect(-5,-6,10,11);
      text(c,'K',0,0,10,'#83ffb9'); c.restore();
    }
  }

  // Solve the mid-joint from its two end points. Feet can stay planted while
  // the hips turn, and hands can stay on the violin independently of the sway.
  function limb(c,felicia,leg,x,y,tx,ty) {
    const dx=tx-x,dy=ty-y,d=Math.max(8,Math.hypot(dx,dy));
    const length=leg?18.5:17;
    const bend=(leg?1:-1)*Math.sqrt(Math.max(0,length*length-d*d/4))/d;
    const mx=x+dx/2+dy*bend,my=Math.min(-7,y+dy/2-dx*bend);
    const width=felicia?8:10;
    stroke(c,felicia?'#0b080e':'#070b12',width+4,x,y,mx,my,tx,ty);
    stroke(c,felicia?'#211a20':'#263445',width,x,y,mx,my,tx,ty);
    stroke(c,felicia?'#4d3934':'#425065',2,x-2,y-2,mx-2,my-2,tx-2,ty-2);
    if(leg) {
      oval(c,tx+3,ty,10,6,felicia?'#120d10':'#080e18');
      stroke(c,felicia?'#927343':'#647c8c',2,tx-4,ty+3,tx+9,ty+3);
    }else{
      oval(c,tx,ty,6,6,felicia?'#311923':'#101922');
      if(felicia)oval(c,tx+1,ty,5,5,'#efb699');
      stroke(c,felicia?'#ffda89':'#64fdac',2,tx-3,ty-2,tx+2,ty-2);
    }
  }

  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const mix=(a,b,t)=>a+(b-a)*t;
  function drawFighter(c,m,n,profile) {
    const felicia=!!profile;
    const {kind,face,time,age,air,calm,load,strike,recover}=m;
    const breath=calm?0:Math.sin(time/(felicia?292:355));
    let x=0,y=(felicia?-38:-36)+breath,lean=felicia?-.04:.05;
    let bx=-17,by=-6,fx=14,fy=-6;
    let hx=felicia?26:24,hy=(felicia?-49:-55)+breath,rx=-6,ry=(felicia?-36:-46)+breath;
    // Targets are local to the fighter's feet, facing right. Blend in order:
    // pelvis and spine, back and front ankles, lead and trailing hands.
    function pose(w,px,py,tilt,ax,ay,cx,cy,ux,uy,vx,vy) {
      x=mix(x,px,w);y=mix(y,py,w);lean=mix(lean,tilt,w);
      bx=mix(bx,ax,w);by=mix(by,ay,w);fx=mix(fx,cx,w);fy=mix(fy,cy,w);
      hx=mix(hx,ux,w);hy=mix(hy,uy,w);rx=mix(rx,vx,w);ry=mix(ry,vy,w);
    }

    if(air){
      const fall=ease(((n.vy||0)+6)/15);
      // The rear foot floats back on the way up and reaches for the floor
      // on descent. A second jump pulls both knees in around the flip pivot.
      pose(1,0,-39,.23-.3*fall,-27+14*fall,-23+17*fall,11+7*fall,-32+23*fall,
        29,-72+29*fall,felicia?-40:-28,-33-16*fall);
      if(!calm&&m.pursuit)pose(Math.sin(m.pursuit*Math.PI),2,-38,.45,-27,-14,18,-28,38,-79,-29,-37);
      if(!calm&&m.dive)pose(Math.sin(m.dive*Math.PI),1,-35,.46,-31,-39,23,-9,37,-33,-18,-47);
      if(m.spin&&!calm){
        const tuck=Math.sin(m.spin*Math.PI);
        pose(tuck,0,-43,.48,-11,-34,13,-40,29,-39,9,-44);
        c.translate(0,-51);c.rotate(2*Math.PI*ease(m.spin));c.translate(0,51);
      }
    }else if(kind==='walk'&&!calm){
      const phase=time/(felicia?64:72),stride=Math.cos(phase),lift=Math.sin(phase);
      pose(Math.min(1,Math.abs(n.vx||0)/2),0,-33-3*lift*lift,.22,
        -5-17*stride,-6-15*Math.max(0,lift),5+17*stride,-6+15*Math.min(0,lift),
        15-23*stride,-43+11*stride,-6+21*stride,-41-11*stride);
    }
    if(m.landing&&!calm)pose(m.landing,1,-24,.38,-19,-6,20,-6,35,-27,-15,-21);

    // Gather weight before contact, then chamber the leg again as it folds
    // under the body. Keep the support ankle on the floor through the turn.
    const kick=kind.includes('kick')||kind==='felicia-precision';
    const sweep=kind.endsWith('sweep');
    const rise=kind==='launcher'||kind==='uppercut'||kind==='k-rise';
    if(kick||sweep){
      const chamber=age<m.windup?load:Math.sin(Math.PI*recover);
      pose(chamber,-3,-32,.12,-13,air?-18:-6,9,-25,24,-60,-17,-44);
      if(sweep){
        // Felicia posts her free palm and scissors both legs low.
        if(felicia)pose(strike,1,-19,-1.08,-14,-6,45,-7,4,-36,-31,-6);
        else pose(strike,2,-18,-.58,-19,-6,43,-7,27,-36,-26,-9);
      }else if(kind==='felicia-precision'){
        pose(strike,3,-40,-.8,air?-32:-7,air?-22:-6,39,-70,17,-49,-46,-35);
      }else if(kind==='rising-kick'){
        pose(strike,1,-38,-.47,-11,-6,30,-73,12,-54,-31,-30);
      }else{
        pose(strike,2,-36,felicia?-.69:-.47,air?-42:-11,air?-24:-6,47,air?-44:-52,
          16,-55,felicia?-42:-33,-34);
      }
    }else if(rise){
      pose(load,-5,-22,.38,-19,-6,17,-6,12,-25,-10,-40);
      if(kind==='k-rise')pose(strike,4,-42,.16,-9,-6,18,-36,40,-97,-18,-42);
      else pose(strike,3,-39,kind==='launcher' ? .2 : -.09,-16,-6,16,-6,
        kind==='launcher'?43:31,kind==='launcher'?-83:-93,-14,-43);
    }else if(kind==='air-slam'){
      // A heel drop should read differently from the downward light punch.
      pose(load,-1,-39,-.38,-15,air?-20:-6,20,-49,15,-60,-27,-42);
      pose(strike,1,-35,-.41,-31,air?-41:-6,37,-6,21,-46,-37,-60);
    }else if(kind==='k-descent'||kind==='air-down'){
      pose(load,0,-38,-.21,-15,air?-27:-6,17,-35,24,-90,-23,-86);
      const dive=kind==='k-descent';
      pose(strike,0,-32,dive?1.13:.69,-31,air?-51:-6,15,air?-24:-6,
        dive?54:44,-12,dive?41:31,-17);
    }else if(kind==='jab'||kind==='cross'||kind==='air'||kind==='low'){
      const cross=kind==='cross',low=kind==='low';
      pose(load,-4,-30,-.11,-19,air?-15:-6,16,air?-26:-6,14,-41,-14,-51);
      if(cross)pose(strike,8,-33,.49,-16,-6,23,-6,27,-42,52,-49);
      else pose(strike,6,low?-20:-34,air ? .56 : .29,-20,air?-21:-6,22,air?-29:-6,
        air?61:55,low?-24:air?-44:-56,-13,low?-28:-45);
    }else if(kind==='grab'){
      pose(ease(age/88),4,-29,.22,-18,air?-17:-6,19,air?-22:-6,35,-48,24,-34);
    }else if(kind.startsWith('throw')){
      const w=1-recover;
      if(kind==='throw-up')pose(w,3,-40,-.08,-13,air?-24:-6,16,air?-21:-6,34,-84,24,-76);
      else if(kind==='throw-down')pose(w,5,-22,.78,-17,air?-19:-6,18,air?-28:-6,40,-12,25,-9);
      else pose(w,8,-31,.52,-19,air?-19:-6,24,air?-24:-6,54,-52,43,-42);
    }else if(kind==='felicia-notes'){
      // Match the overlay in night_combat.draw. The front hand supports
      // the neck while the bow arm alternates on the three releases.
      const beats=root.TechOpsNightCombat?.MOVES?.[kind]?.contacts;
      const bow=calm||!beats?0:Math.cos((age-beats[0])*Math.PI/(beats[1]-beats[0]));
      pose(ease(age/80)*(1-recover),0,-33+bow,.12+.08*bow,-16,air?-21:-6,18,air?-22:-6,
        35,-62,22+16*bow,-46+13.5*bow);
    }else if(kind==='felicia-missile'){
      const call=ease(age/220)*(1-recover);
      pose(call,0,-35,-.18,-18,-6,18,-6,19,-88,-26,-43);
      pose(strike,4,-28,.35,-20,-6,22,-6,50,-40,-19,-29);
    }else if(kind==='slide'){
      pose(ease(age/70)*(1-ease((age-340)/160)),0,-14,-.76,-19,-6,40,-6,18,-31,-29,-6);
    }else if(kind==='dash'){
      pose(.6+.4*Math.sin(m.progress*Math.PI),0,-28,.7,-34,air?-23:-6,23,air?-20:-6,38,-50,-29,-36);
    }else if(kind==='block'){
      pose(.5+.5*ease(age/65),-4,-27,-.16,-19,-6,17,-6,20,-65,10,-51);
    }else if(kind==='hurt'){
      pose(1-ease(age/180),-7,-25,-.46,-23,air?-23:-6,14,air?-19:-6,19,-34,-31,-33);
    }else if(kind==='down'||kind==='get-up'){
      const fall=kind==='down'?(calm?1:ease(age/155)):(calm?0:1-ease(age/235));
      pose(fall,0,-40,0,-9,-6,8,-6,17,-27,-11,-28);
      const a=Math.PI/2*fall;
      c.translate(0,-48*Math.cos(a)-21*Math.sin(a));c.rotate(-a);c.translate(0,48);
    }
    if(calm)lean*=.55;
    c.lineJoin=c.lineCap='round';
    const sin=Math.sin(lean),cos=Math.cos(lean);
    limb(c,felicia,true,x-5,y,bx,by);
    limb(c,felicia,true,x+5,y,fx,fy);
    limb(c,felicia,false,x+8*cos+19*sin,y+8*sin-19*cos,hx,hy);
    c.save();c.translate(x,y);c.rotate(lean);c.translate(0,35);
    jacket(c,face,felicia);
    // Keep the gaze on the opponent as the spine turns into the move.
    c.translate(0,-58);c.rotate(-lean*.46);c.translate(0,58);
    if(felicia){
      c.imageSmoothingEnabled=false;
      c.drawImage(profile,150,6,67,64,-23,-101,48,46);
    }else kHead(c);
    c.restore();
    limb(c,felicia,false,x-10*cos+19*sin,y-10*sin-19*cos,rx,ry);
  }
  // Preserve the original frame API for callers without a motion sampler.
  root.TechOpsKFighter=function(c,kind,frame,face,t){
    const hit=frame===1||frame===2;
    drawFighter(c,{kind,face,time:t/.06,age:130,progress:.5,windup:70,
      load:0,strike:hit?1:0,recover:0,air:kind==='jump'}, {vx:3});
  };
  root.TechOpsLabFighters={draw:drawFighter};
})(globalThis);
