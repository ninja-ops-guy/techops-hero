// Combat Lab K renderer. Uses the provisional clear-lens drawing from PR #185.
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
  // Stand-in drawn in code for private review. Do not bind the old K action
  // sheet with dark glasses and opaque matte. Keep the K patch legible both ways.
  function kAvatar(c,kind,frame,face,t) {
    const high=['uppercut','launcher','throw-up'].includes(kind), guard=kind==='block';
    const low=kind==='sweep'||kind==='low', kick=['sweep','kick','rising-kick','air-kick'].includes(kind);
    const reach=frame===1||frame===2, step=kind==='walk'?Math.sin(t*.32)*8:0;
    if (kind==='down') {c.translate(-37,-7); c.rotate(1.53);}
    c.lineJoin=c.lineCap='round';
    const limb=(...points)=>{
      stroke(c,'#070b12',14,...points); stroke(c,'#263445',10,...points);
      stroke(c,'#425065',3,...points.map(n=>n-2));
    };
    const hip=low?-24:-35;
    limb(-5,hip,-13,-21,-17+step,-6);
    const foot=kick&&reach?[38,kind==='sweep'?-6:-45]:[14-step,-6];
    limb(4,hip,13,kick&&reach?-30:-22,...foot);
    for(const [x,y] of [[-17+step,-6],foot]) {
      oval(c,x+3,y,10,6,'#080e18');stroke(c,'#647c8c',2,x-4,y+3,x+9,y+3);
    }
    c.translate(kind==='hurt'?-6:0,hip+35);
    if (kind==='dash') c.rotate(.27);
    const fist=guard?[20,-75]:high&&reach?[21,-95]:reach&&!kick?[39,low?-40:-55]:[21,-54];
    limb(5,-54,16,-46,...fist);
    oval(c,fist[0],fist[1],6,6,'#101922');
    stroke(c,'#64fdac',2,fist[0]-3,fist[1]-2,fist[0]+2,fist[1]-2);
    oval(c,0,-47,17,20,'#0a101c');
    oval(c,0,-48,14,17,'#263342');
    stroke(c,'#53606b',2,1,-62,2,-32);
    stroke(c,'#121925',5,-11,-34,11,-34);
    c.save(); c.translate(8,-51); c.scale(face,1);
    c.fillStyle='#0a1821'; c.fillRect(-5,-6,10,11);
    text(c,'K',0,0,10,'#83ffb9'); c.restore();
    limb(-11,-54,-16,-42,guard?0:-3,guard?-70:-45);
    oval(c,guard?0:-3,guard?-70:-45,6,6,'#0c141c');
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
  root.TechOpsKFighter = kAvatar;
})(globalThis);
