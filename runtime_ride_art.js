/* New Haven after rain. One 640 × 360 pixel plane, projected from the
   driver's lane. Art consumes a read-only snapshot of the ride. */
(function(root){
  'use strict';
  const W=640,H=360;
  const sides=[-1,1];
  const themes={
    downtown:   ['DOWNTOWN',   '#21436c','#a281a4','#8bceff'],
    industrial: ['INDUSTRIAL', '#363961','#e38c5a','#ffba55'],
    longwharf:  ['LONG WHARF', '#174370','#6696b0','#5ae7d8'],
    airport:    ['AIRPORT RD', '#274561','#78a0a7','#bdef8f'],
    suburbs:    ['SUBURBS',    '#293b66','#bd82ac','#f6be69'],
    wooster:    ['WOOSTER SQ', '#373864','#cd7d9a','#ffa8c3'],
    home:       ['HOME ST',    '#183661','#6685ad','#ffd395'],
    waldo:      ['WALDO',      '#173962','#6d88ad','#ffd395']
  };
  const round=Math.round,clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  let frame,place,former,hero,vehicles,fade;
  function sheet(w,h,paint){
    const el=root.document.createElement('canvas');el.width=w;el.height=h;
    const ctx=el.getContext('2d');ctx.imageSmoothingEnabled=false;
    if(paint)paint(ctx);
    return el;
  }
  function box(c,color,x,y,w=1,h=1){c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h));}
  function line(c,color,x,y,x1,y1,n=1){
    x=round(x);y=round(y);x1=round(x1);y1=round(y1);
    const steps=Math.max(1,Math.abs(x1-x),Math.abs(y1-y));
    c.fillStyle=color;
    for(let j=0;j<=steps;j++)c.fillRect(round(x+(x1-x)*j/steps),round(y+(y1-y)*j/steps),n,n);
  }
  function cable(c,color,x,y,x1,y1,w){
    c.strokeStyle=color;c.lineWidth=w;
    c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke();
  }
  function strip(c,x0,y0,x1,y1,color,w){
    const dx=x1-x0,dy=y1-y0,steps=Math.max(1,round(Math.abs(dy)));
    c.fillStyle=color;
    for(let j=0;j<=steps;j++)c.fillRect(round(x0+dx*j/steps),round(y0+dy*j/steps),round(w),1);
  }
  function gradient(c,y,bottom,colors){
    const g=c.createLinearGradient(0,y,0,bottom);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function glow(c,x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    box(c,g,x-r,y-r,r*2,r*2);
  }
  function rand(seed){
    return n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296);};
  }
  const letters={
    A:'699F999',B:'E99E99E',C:'7888887',D:'E99999E',E:'F88E88F',F:'F88E888',G:'788B997',
    H:'999F999',I:'7222227',J:'7111196',K:'99ACA99',L:'888888F',M:'9FF9999',N:'9DDDBB9',
    O:'6999996',P:'E99E888',Q:'69999B7',R:'E99EA99',S:'788611E',T:'F222222',U:'9999996',
    V:'9999952',W:'9999FF9',X:'9996999',Y:'9996222',Z:'F11248F','7':'F112444','4':'99F1111','9':'699711E','2':'699124F'
  };
  function word(c,s,x,y,color){
    for(const k of s){
      const glyph=letters[k];
      if(glyph)for(let i=0;i<7;i++)for(let j=0;j<4;j++)if(parseInt(glyph[i],16)&(8>>j))box(c,color,x+j,y+i);
      x+=5;
    }
  }
  function beacon(c,x,y,color='#ff403c'){
    glow(c,x,y,6,color+'90');box(c,color,x-1,y,3);box(c,'#ffe3ad',x,y);
  }
  // Warm windows pick out a few occupied floors. Rooftops and the shadows
  // below the windows follow the same light on every approach.
  function tower(c,x,base,w,h,r,face,side,warm){
    const y=base-h,front=x+Math.ceil(w/4);
    box(c,face,x,y,w,h);box(c,side,x,y,front-x,h);
    box(c,'#88b0d144',x,y,w);box(c,'#abc3ec32',x+w-1,y,1,h);
    if(h>22){
      box(c,side,x+2,y-3,Math.floor(w*.55),3);
      box(c,side,x+w-3,y-6,1,6);
      if(h>60)beacon(c,x+w-3,y-6);
    }
    for(let j=3;j<h-2;j+=5){
      const row=r(9);
      if(!row)continue;
      for(let i=2;i<w-2;i+=4){
        const n=r(11);
        if(n<4)continue;
        box(c,n<7?'#8798cd32':row<5?'#8bcff9a8':warm,x+i,y+j,2,2);
      }
    }
  }
  // The traprock escarpment and the Soldiers and Sailors Monument read as
  // one silhouette from the northern residential approach.
  function eastRock(c,r){
    for(let x=0;x<840;x++){
      const cliff=clamp((x-221)/78,0,1)*clamp((554-x)/147,0,1);
      const y=round(119-45*cliff+Math.sin(x*.037)*3+r(3));
      box(c,'#142445',x,y,1,147-y);
      if(cliff>.42){
        const h=round((14+Math.sin(x*.35)*2+r(4))*cliff);
        box(c,['#534259','#4a3952','#49384e','#2a2e49'][Math.floor(x/6)%4],x,y+4,1,h);
        if(!r(4))box(c,'#c1827069',x,y+3,1,r(6)+2);
      }
    }
    const x=380;
    glow(c,x,64,20,'#f7b8653e');
    box(c,'#63505a',x-6,71,13,9);box(c,'#f9bb72',x-5,70,11,1);
    box(c,'#a37a59',x-2,53,5,17);box(c,'#ffe7ac',x-1,53,2,18);
    box(c,'#facb87',x-3,52,7,2);box(c,'#786674',x-1,46,3,6);
    line(c,'#ffe4ad',x-2,46,x+1,48);box(c,'#ffe4ad',x,44,1,6);
  }
  function sky(to,theme){
    return sheet(840,184,c=>{
      const r=rand(108),urban=to==='downtown',north=to==='suburbs',coast=to==='longwharf'||to==='industrial';
      // A single weather seed keeps the moon and upper cloud banks fixed
      // while the light near the horizon changes from sodium to harbor blue.
      box(c,gradient(c,0,156,['#030718','#091838','#132d55',theme[1],theme[2]]),0,0,840,184);
      for(let i=0;i<202;i++)box(c,i%7?'#cbe1ff53':'#ede8ef',r(840),r(112));
      const moon=470;
      glow(c,moon,74,66,'#90cbff75');glow(c,moon,74,26,'#b8e7ffa0');
      for(let i=-13;i<=13;i++){
        const n=round(Math.sqrt(178-i*i));
        box(c,i>8?'#d6e1ff':'#f1fcff',moon-n,74+i,n*2);
      }
      for(let i=0;i<18;i++)box(c,'#83c4e764',moon-8+r(15),65+r(18),r(4)+1,r(2)+1);
      for(let i=0;i<24;i++){
        const x=r(850),y=29+r(81);
        for(let j=0;j<14;j++)box(c,j%4?'#10235339':'#86a0d42a',x-r(62),y+r(9),10+r(60),1+r(3));
      }
      for(let x=0;x<840;x+=4){
        const y=round(114+Math.sin(.032*x)*5+Math.sin(.009*x)*9+r(3));
        box(c,'#162855ad',x,y,5,148-y);
      }
      if(north)eastRock(c,r);
      const treeLine=to==='waldo'||north||to==='airport';
      for(let x=0;x<840;){
        const w=6+r(18),h=5+r(urban?45:treeLine?10:25);
        tower(c,x,146,w,h,r,'#233b65','#2d4973','#fcdabc7a');x+=w-1;
      }
      // Vary the bearing and apparent size of the central high-rise cluster
      // so a suburban road never fills the horizon with a downtown canyon.
      const origin={downtown:294,home:475,wooster:265,waldo:627,longwharf:178,industrial:617}[to];
      if(origin){
        const s=urban?1:coast ? .52 : .67;
        for(const [dx,w,h] of [[-59,32,68],[-34,23,48],[-13,31,86],[13,23,64],[52,35,77],[76,26,56]]){
          const x=origin+round(dx*s),height=round(h*s);
          tower(c,x,147,round(w*s),height,r,'#162d54','#233f67','#ffd399bc');
          if(dx===-13)box(c,'#8cdffcbe',x+2,148-height,round(w*s)-4);
        }
      }
      box(c,gradient(c,89,148,['#7596d100','#98afdb45']),0,89,840,59);
      if(treeLine){
        for(let x=0;x<840;x+=3)box(c,'#13213c',x,125+Math.sin(x/24)*4+r(5),4,36);
      }else{
        for(let x=0;x<840;){
          const w=13+r(22),h=7+r(urban?45:18);
          tower(c,x,150,w,h,r,'#112444','#1b3455','#ffc88bb3');x+=w-1;
        }
      }
      box(c,gradient(c,142,178,['#293f68','#192945','#101b34']),0,142,840,46);
      for(let i=0;i<108;i++){
        const x=r(840),color=i%4?'#ffc06f':theme[3];
        glow(c,x,141,6,color+'8d');box(c,color,x,141,2);
      }
    });
  }
  function crane(c,x,y,dir,scale){
    c.save();c.translate(x,y);c.scale(dir*scale,scale);
    const f='#0b152c',shine='#435374';
    line(c,f,-14,0,0,-52,4);line(c,f,12,0,0,-52,3);
    for(let j=0;j<5;j++)line(c,shine,-11+j*2,-j*9,12-j*2,-j*9-8);
    box(c,f,-14,-45,27,9);box(c,shine,-14,-45,27);
    box(c,'#ef913c',6,-43,5,3);glow(c,8,-42,7,'#ff9d37cc');
    line(c,f,-11,-45,3,-74,2);line(c,f,11,-45,3,-74,2);
    line(c,f,3,-74,55,-60);line(c,f,3,-74,-23,-43);
    line(c,f,-24,-44,57,-61,3);line(c,shine,-24,-44,57,-61);
    box(c,f,-21,-41,10,6);box(c,f,45,-57,1,27);box(c,f,50,-58,1,28);
    box(c,f,37,-31,22,11);box(c,'#483749',38,-30,20,9);
    for(let k=0;k<7;k++)box(c,'#916457',39+k*3,-30,1,9);
    beacon(c,3,-74);beacon(c,57,-61);c.restore();
  }
  function trees(c,x,y,r,cherry=false){
    const h=r(22)+18;
    const [base,mid,rim]=cherry?['#311b36','#773551','#fc8fac']:['#071528','#102a37','#2b4955'];
    box(c,'#080f1e',x,y-h,3,h);box(c,'#635150',x+2,y-h,1,h);
    for(const side of sides)line(c,'#070e1d',x,y-h+13,x+side*9,y-h-3,2);
    for(let i=0;i<38;i++){
      const a=r(25)-12,b=r(22)-11;
      if(a*a+b*b>145)continue;
      const xx=x+a-3,yy=y-h+b-3;
      box(c,i%4?base:mid,xx,yy,4+r(6),4+r(5));
      if(b<=1&&r(3))box(c,b< -7?rim:mid,xx,yy,1+r(4),1+r(2));
    }
  }
  function panes(c,x,y,w,h,color){
    box(c,'#070e1e',x-1,y-1,w+2,h+2);
    if(!color)return;
    glow(c,x+w/2,y+h/2,h+4,color+'56');box(c,color,x,y,w,h);
    box(c,'#653b2e',x+Math.floor(w/2),y,1,h);box(c,'#693c2d',x,y+3,w);
    box(c,'#ffecba',x,y,w,1);
  }
  // The domestic arrivals use the same motifs as the street plates. Home
  // has brownstone terraces. Waldo has a lit gable, a garage and a dish.
  function houses(c,x,y,r,style){
    const row=style==='home',villa=style==='wooster',garage=style==='waldo';
    const wall=['#172746','#192b40','#30263c','#26303c'][r(4)];
    const w=garage?56:row?44:39,stories=row?3+r(2):villa?2+r(2):2,h=stories*15+4;
    const top=y-h;
    box(c,row?'#322435':wall,x,top,w,h);box(c,'#101a2b',x,top,7,h);
    for(let j=top+1;j<y;j+=3)box(c,'#b5b6e112',x,j,w);
    if(row||villa){
      box(c,'#0d1525',x-1,top-4,w+2,6);box(c,'#59607b',x-1,top-3,w+2);
      box(c,'#121d30',x+6,top-10,5,7);
      for(let j=0;j<w;j+=6)box(c,'#65546a',x+j,top,3,3);
      if(villa&&stories===2){
        box(c,wall,x+10,top-18,18,14);panes(c,x+16,top-15,5,8,'#ecaa66');
        for(let j=0;j<6;j++)box(c,'#101729',x+7+j*2,top-18-j,24-j*4);
      }
      if(row&&r(2)){
        for(let j=1;j<stories;j++){
          const yy=top+13*j;
          box(c,'#0a0e19',x-2,yy,15,3);
          for(let k=x;k<x+13;k+=4)box(c,'#070c15',k,yy-4,1,5);
          line(c,'#060b14',x,yy,x+10,yy+13,2);
        }
      }
    }else{
      for(let j=0;j<16;j++)box(c,'#0b1426',x-2+j,top-j,w+4-j*2);
      box(c,'#4d5472',x,top,w);box(c,'#0c1427',x+w-11,top-13,4,14);
      if(garage){
        // The porch gable and a string of bulbs are visible from the road.
        for(let j=0;j<23;j++)box(c,'#37283a',x+4+j,top-j,47-2*j);
        for(const side of sides)line(c,'#9e7352',x+27,top-24,x+27+24*side,top);
        panes(c,x+24,top-12,7,8,'#ffba67');
        box(c,'#162034',x+w,top+11,32,h-11);box(c,'#0a1121',x+w,top+9,34,4);
        box(c,'#504457',x+w+2,top+15,27,18);
        for(let j=0;j<6;j++)box(c,'#211f30',x+w+2,top+15+3*j,27);
        box(c,'#0b1426',x+w+15,top-5,2,16);
        for(let j=0;j<11;j++)box(c,'#899eb8',x+w+7+j,top-15+j,j<5?j+1:2*(11-j),2);
        line(c,'#b9d6f9',x+w+8,top-16,x+w+24,top-8);
        line(c,'#b9d6f9',x+w+16,top-11,x+w+20,top-18);
        glow(c,x+w+15,top+14,20,'#ffd078aa');box(c,'#fff1ad',x+w+13,top+13,5,2);
      }
    }
    for(let i=0;i<3;i++)for(let k=0;k<stories;k++){
      const xx=x+8+i*(garage?18:11),yy=top+5+15*k;
      panes(c,xx,yy,6,8,garage||r(5)>1?r(3)?'#e99a44':'#f5c57c':null);
    }
    const door=x+round(w/2);
    box(c,'#121529',door-5,y-14,11,14);panes(c,door-2,y-12,5,8,'#ffb454');
    box(c,'#524357',door-7,y-1,15);glow(c,door,y-14,15,'#e4812ba9');
    if(garage){
      box(c,'#090f1d',x-2,y-19,w+4,4);
      for(let j=0;j<5;j++)box(c,'#100e18',x+13*j,y-18,2,18);
      for(let j=0;j<8;j++){glow(c,x+5+j*7,y-16,5,'#ff9e37dc');box(c,'#ffda86',x+5+j*7,y-17,2,2);}
    }
  }
  function downtownGreen(c,r){
    // Trinity's paired pinnacles and the neighboring white church spires.
    box(c,'#201d30',266,104,62,47);
    for(const x of [266,312]){
      box(c,'#29273c',x,90,16,60);
      for(let j=0;j<4;j++)box(c,'#171827',x+4*j,86,3,5);
      for(const i of [0,14]){
        box(c,'#0e172a',x+i,76,2,76);box(c,'#97b4c8',x+i,74,1,4);
      }
      for(let j=0;j<3;j++)box(c,'#edb372',x+4+j*3,96,1,12);
    }
    for(let i=-2;i<=2;i++){
      const x=297+5*i,h=21-Math.abs(i)*4;
      box(c,'#080e1c',x-2,134-h,5,h);box(c,'#ba8053',x-1,136-h,2,h-4);
    }
    box(c,'#121524',289,137,17,13);line(c,'#936245',289,136,297,132);line(c,'#936245',297,132,306,136);
    for(const [x,h] of [[378,94],[527,78]]){
      const top=149-h;
      box(c,'#15213a',x-20,122,40,29);
      for(let j=0;j<12;j++)box(c,'#283858',x-23+2*j,122-j,46-4*j);
      for(let j=0;j<6;j++)box(c,'#586581',x-18+7*j,124,2,24);
      box(c,'#384360',x-8,top+36,17,81-top);
      box(c,'#a29ba0',x-6,top+36,12,81-top);
      if(x===378){
        for(let j=0;j<30;j++)box(c,'#9ba5bb',x-j/6,top+j,1+j/3);
        box(c,'#ffda84',x,top-4,1,5);
      }else{
        for(let j=0;j<11;j++)box(c,'#a7b4cc',x-j*.65,top+j,1+j*1.3);
        box(c,'#787d90',x-6,top+11,13,18);box(c,'#e1c2a1',x-8,top+11,17);
        box(c,'#121e32',x-4,top+15,9,10);box(c,'#efce81',x,top+16,1,5);box(c,'#efce81',x,top+20,4);
        box(c,'#626c89',x-7,124,15,25);panes(c,x-5,131,4,15,'#c38d57');panes(c,x+2,131,4,15,'#c38d57');
      }
      box(c,'#fff1c7',x-6,top+30,13,8);
      for(let j=0;j<3;j++)box(c,'#725c59',x-4+j*4,top+31,2,6);
      for(const j of [29,37,46])box(c,'#c9b69b',x-8,top+j,17);
      glow(c,x,top+33,16,'#ffcc6aff');
    }
    for(const x of [251,326,344,402,419,440,464,490,548])trees(c,x,150,r);
    for(const x of [113,178,573,669]){
      const h=71+r(29);
      tower(c,x,154,44,h,r,'#0b162e','#1d3958','#f5bd6a');
      box(c,'#8bcfec',x+1,154-h,42,1);box(c,'#8bcfec',x+41,154-h,1,h);
      if(x===113||x===669)continue;
      const name=x<420?'HOTEL':'MART';
      box(c,'#110d24',x-5,167-h,10,52);
      for(let i=0;i<name.length;i++){
        glow(c,x,172-h+i*10,10,'#ff498352');word(c,name[i],x-2,169-h+i*10,'#fd7c9b');
      }
    }
  }
  function port(c,r){
    const steel='#081426';
    // The high concrete block on two deep cores leaves the recognizable
    // open slot above the low base of the old Pirelli building.
    box(c,'#2d4057',222,138,112,12);box(c,'#697989',222,137,112);
    for(const x of [239,292])box(c,'#152038',x,121,17,20);
    box(c,'#495c72',225,89,95,39);box(c,'#283c55',225,89,16,39);
    box(c,'#8196a4',225,89,95);box(c,'#122238',225,127,95,2);
    for(let i=0;i<12;i++)for(let j=0;j<5;j++){
      const x=242+6*i,y=93+7*j;
      box(c,'#111f3a',x,y,5,5);box(c,'#7f8c9c',x,y+5,5,1);
      if(!r(3))box(c,r(2)?'#e6ae6d':'#76d5ec',x+1,y+1,3,3);
    }
    for(const [x,s,side] of [[137,.84,1],[382,1.12,-1],[520,.64,1],[626,1.22,-1]])crane(c,x,148,side,s);
    // Match the light and the stacked facade of Pier 7 on the street.
    box(c,steel,161,95,66,55);box(c,'#38556a',160,93,68,3);
    for(let x=165;x<227;x+=5)box(c,'#172d41',x,99,2,51);
    box(c,'#092033',164,99,60,19);c.save();c.translate(165,101);c.scale(2,2);word(c,'PIER 7',0,0,'#95acb6');c.restore();
    for(const x of [168,211]){glow(c,x,123,16,'#ffad47bb');box(c,'#ffdb8e',x-2,122,4);}
    for(let i=0;i<7;i++){
      const x=48+i*112;
      box(c,steel,x,146,73,9);box(c,'#90513f',x,149,72,2);
      box(c,steel,x+5,137,12,11);box(c,steel,x+9,126,1,14);box(c,'#fff6bd',x+6,139,9);
      for(let j=0;j<3;j++)box(c,['#652d2a','#153448','#52424d'][r(3)],x+19+j*16,140,15,6);
      beacon(c,x+70,145,'#50e5df');
    }
  }
  function foundry(c,r){
    const steel='#091328',trim='#405074';
    for(const [x,h] of [[144,85],[244,53],[346,91],[375,78],[503,44],[610,83],[694,53]]){
      for(let j=0;j<37;j++)box(c,'#6775991e',x+3+j,140-h-j*.65-r(6),5+r(19),7);
      box(c,steel,x,150-h,12,h);box(c,trim,x+8,150-h,3,h);
      for(let j=0;j<3;j++)box(c,'#954936',x,155-h+j*8,12,4);
      beacon(c,x+5,150-h);
      for(let i=0;i<3;i++){
        const a=x+15+i*19,b=124-r(9);
        box(c,trim,a,b,17,32);box(c,steel,a,b+2,13,30);
        box(c,'#cd7e48',a,b+8,17);glow(c,a,b+8,8,'#ff9c448c');
      }
    }
    for(const x of [112,246,512,693]){
      c.save();c.translate(x,150);
      c.scale(x===112 ? .84:x===512?1.18:1,x===112 ? .71:x===246?1.19:x===512 ? .88:.76);
      c.translate(-x,-150);
      box(c,steel,x,100,81,52);
      for(let j=0;j<4;j++){
        const xx=x+20*j;
        for(let k=0;k<10;k++)box(c,'#0c1931',xx+2*k,99-k,20-2*k);
        box(c,'#a27446',xx+16,93,1,7);
        panes(c,xx+4,106,12,6,j===1&&x===246?'#59d3ff':(j+x)%3?'#fc9744':null);
        for(let k=0;k<3;k++)box(c,'#745340',xx+2+6*k,120,3,30);
      }
      if(x===246||x===693){c.restore();continue;}
      for(let k=0;k<5;k++){
        box(c,'#0a0f1c',x+19*k,81,5,70);
        box(c,'#73513d',x+19*k,81,1,69);
        if(k!==4)line(c,'#725141',x+19*k,84,x+19*k+18,100,2);
      }
      box(c,steel,x-2,83,83,5);box(c,'#a36745',x-2,83,83);
      for(let k=0;k<3;k++){
        const xx=x+10+k*28;
        glow(c,xx,88,15,'#ff8412ad');box(c,'#ffdd86',xx-2,88,5);
      }
      c.restore();
    }
    {
      const x=192;
      // Cyan access lights and hazard paint continue on the foundry street.
      box(c,'#102033',x,103,58,41);box(c,'#55718b',x,104,58);
      for(let i=0;i<9;i++)box(c,'#203759',x+4+i*6,105,2,43);
      for(const i of [1,52])for(let j=0;j<6;j++)line(c,'#e69a33',x+i,109+j*5,x+i+4,106+j*5,2);
      glow(c,x+28,113,23,'#51cfff7a');box(c,'#a1ecff',x+20,109,17,2);
      box(c,'#050e21',x+13,119,31,23);box(c,'#feb148',x+15,121,27);
      glow(c,x+28,125,15,'#e77522aa');
    }
    for(const [x,h] of [[607,28],[642,34],[666,26]]){
      const y=150-h;
      box(c,'#314360',x,y,22,h);box(c,'#12213b',x+6,y,14,h);box(c,'#62798f',x+1,y+1,2,h);
      box(c,'#526984',x-1,y-2,24,2);box(c,'#925434',x,y+6,22,5);
      box(c,'#131d34',x+4,y-6,5,4);
    }
    for(let i=0;i<2;i++){
      box(c,steel,0,134+i*6,840,5);box(c,'#a36846',0,134+i*6,840,1);
    }
    for(let x=7;x<840;x+=26){
      box(c,'#0b1426',x,137,3,16);box(c,'#ad7049',x,137,1,16);
      glow(c,x,142,10,'#ff84137b');box(c,'#ffc269',x,141,3);
    }
  }
  function airfield(c){
    const steel='#091327',x=385;
    for(const a of [74,205,487,735]){
      box(c,steel,a,118,94,31);
      if(a===205){
        for(let i=0;i<94;i++)box(c,steel,a+i,118,1,-Math.sin(Math.PI*i/94)*19);
        box(c,'#354b69',a+8,123,78,25);box(c,'#091321',a+22,123,50,25);
        box(c,'#66909e',a+30,136,34,11);box(c,'#ee9846',a+22,124,50);
        glow(c,a+47,129,22,'#ffb56582');
      }else{
        for(let j=0;j<10;j++)box(c,steel,a+4*j,117-j,94-8*j);
        line(c,'#698099',a,118,a+46,106);line(c,'#516886',a+46,106,a+94,118);
        box(c,'#354b69',a+8,123,78,25);
        for(let j=0;j<8;j++)box(c,'#1a324c',a+9+j*10,124,9,23);
      }
      for(let j=0;j<11;j++)box(c,'#8fc4dd',a+10+j*7,a===205?115:126,5,2);
      for(const j of [9,83]){glow(c,a+j,123,13,'#95e0ff84');box(c,'#cbfcff',a+j,122,3);}
      beacon(c,a+46,a===205?99:107);
    }
    for(const a of [297,596]){
      const w=a===297?63:128;
      box(c,'#192036',a,123,w,26);box(c,'#080e19',a-3,121,w+6,4);
      box(c,'#cfecca',a,123,w);box(c,'#0b1524',a,136,w,11);
      for(let k=1;k<w-4;k+=5){
        box(c,k%3?'#4586a4':'#8cd3e6',a+k,127,4,7);
        if(k%4===0)box(c,'#ffe2a6',a+k,140,4,6);
      }
    }
    box(c,steel,x-8,102,16,48);box(c,'#4a6180',x+3,102,4,48);
    for(let i=0;i<10;i++)box(c,steel,x-9-i,104-i,18+i*2);
    box(c,steel,x-23,85,46,10);box(c,steel,x-12,80,24,6);
    box(c,'#b9deff',x-19,88,38,4);box(c,steel,x,68,1,16);
    glow(c,x,90,28,'#68d2ff6f');beacon(c,x,68);
    for(let k=-17;k<=18;k+=5)box(c,steel,x+k,86,1,7);
    for(let j=0;j<6;j++)box(c,'#abcdef',x+3,110+6*j,3);
    for(let j=0;j<6;j++)box(c,'#122640',x-22-j,140+j,46+2*j);
    // A windsock and perimeter beacons anchor the runway edge.
    box(c,steel,580,85,2,64);beacon(c,581,84);
    for(let j=0;j<6;j++)box(c,j%2?'#ecdaba':'#d86447',583+4*j,86+j,4,8-j);
    for(let i=0;i<840;i+=17){glow(c,i,149,6,'#6ebdff72');box(c,'#b9efff',i,148,2);}
  }
  function neighborhood(c,to,r){
    const waldo=to==='waldo',cherry=to==='wooster',row=to==='home';
    for(let x=0;x<840;x+=24)trees(c,x,146,r);
    if(waldo){
      for(let x=3;x<840;x+=33)if(x<308||x>462)trees(c,x,145,r);
      houses(c,348,138,r,'waldo');
      for(const x of [119,531,607])houses(c,x,145,r,'suburbs');
    }else{
      for(let x=0;x<840;x+=row?46:cherry?57:83){
        houses(c,x,149-r(4),r,to);
        if(!row&&!cherry)trees(c,x+64,150,r);
      }
    }
    for(let x=0;x<840;x+=cherry?39:67){
      if(waldo&&x>290&&x<476)continue;
      trees(c,x+4,153,r,cherry);
    }
    for(let x=0;x<840;x+=116){
      if(waldo&&x===348)continue;
      const y=114+r(9);
      box(c,'#070f21',x,y,3,152-y);box(c,'#354259',x,y,1,151-y);
      line(c,'#131a2c',x,y+3,x+7,y-4,2);box(c,'#101626',x+7,y-4,7,3);
      glow(c,x+10,y,19,'#f88a248c');box(c,'#ffde91',x+8,y-1,5,2);
      if(!cherry){
        for(let i=0;i<116;i++)box(c,'#060d1eae',x+i,97+Math.sin(i*Math.PI/116)*9);
        box(c,'#090f1f',x-3,95,9,2);box(c,'#0d1520',x,92,2,y-92);
      }
    }
    if(cherry){
      // Warm shop awnings and globe strings around the square.
      for(const [x,w] of [[167,75],[315,56],[538,87]]){
        box(c,'#24182e',x,118,w,32);
        for(let k=6;k<w-6;k+=14)panes(c,x+k,132,10,13,'#e6a85f');
        for(let k=0;k<w;k+=4)box(c,k%8?'#d0a48b':x===167?'#315758':x===315?'#aa3638':'#654680',x+k,123,4,6);
        box(c,'#351731',x,120,w,3);
      }
      for(let i=0;i<700;i++){
        const x=70+i,y=95+Math.sin(Math.PI*(i%115)/115)*11;
        box(c,'#161639',x,y);
        if(i%9===4){glow(c,x,y,5,'#fb9d6899');box(c,'#ffdfac',x,y+1,2,2);}
      }
    }
    box(c,'#080f21',0,149,840,5);box(c,'#474357',0,147,840);
    for(let x=0;x<840;x+=5)box(c,'#080e1c',x,144,2,6);
    box(c,'#171c2a',0,145,840);
  }
  function foreground(to,theme){
    return sheet(840,184,c=>{
      const r=rand(261);
      if(to==='longwharf')port(c,r);
      else if(to==='industrial')foundry(c,r);
      else if(to==='airport')airfield(c);
      else if(to==='downtown')downtownGreen(c,r);
      else neighborhood(c,to,r);
    });
  }
  // Keep broad broken reflections at the waterfront. Inland, the reflected
  // lights end at a curb, runway edge or a planted retaining wall.
  function reflection(to,theme,backdrop,landmark){
    const r=rand(784),portside=to==='longwharf'||to==='industrial',airport=to==='airport';
    const front=sheet(840,160,c=>{c.drawImage(backdrop,0,0);c.drawImage(landmark,0,0);});
    return sheet(840,207,c=>{
      const end=portside?207:airport?122:64;
      for(let i=0;i<end;i++){
        const wobble=round(2+i*.062);
        c.drawImage(front,0,round(151-i*(portside ? .57 : 1.2)),840,1,r(wobble)-wobble/2,i,840,1);
      }
      box(c,gradient(c,0,end,['#09153582','#03091eb7','#03071bf1']),0,0,840,end);
      for(let i=0;i<end*8;i++){
        const x=r(840),y=r(end);
        box(c,i%4?'#060d214f':'#628bca33',x,y,round((1+y/125)*r(16)));
      }
      for(let x=0;x<840;x+=16+r(40)){
        const color=r(3)?'#ffb060':theme[3],h=r(portside?63:25)+10;
        for(let y=0;y<h;y++){
          c.globalAlpha=(1-y/h)*r(64)/100;
          const w=1+r(5+y/4);
          box(c,color,x-w/2+r(8)-4,y,w);
        }
        c.globalAlpha=1;
      }
      if(portside){
        for(let i=0;i<10;i++){
          const x=16+i*87,y=45+r(26);
          box(c,'#091326',x,y,7,35);box(c,'#32507a',x,y,6);
          box(c,'#bb663b',x,y+11,7,4);box(c,'#040d20',x+8,y+4,5,29);
          for(let j=0;j<18;j++)box(c,'#060c1bab',x+r(8)-3,y+36+r(34),r(17)+1);
        }
        return;
      }
      box(c,gradient(c,end,207,['#131f35','#060d20','#040a18']),0,end,840,207-end);
      if(airport){
        for(const [y,step] of [[7,31],[25,46],[69,67]]){
          box(c,'#6b829954',0,y,840);
          for(let x=1;x<840;x+=step){
            const hue=y===25?'#e6effe':'#66b4ff';
            glow(c,x,y,10,hue+'77');box(c,hue,x-1,y-1,3,1);
            for(let j=0;j<9;j++)box(c,hue+'44',x-r(2),y+2+j,2);
          }
        }
        for(let x=0;x<840;x+=60)box(c,'#96a3bc80',x,48,33,2);
      }else{
        for(let x=0;x<840;x+=46)box(c,'#eaba6e77',x,21,21);
        for(let y=0;y<2;y++)box(c,'#849bb678',0,36+y*4,840);
        for(let x=0;x<840;x+=14)trees(c,x,84+r(18),r);
      }
      const base=end+4;
      box(c,'#050e1f',0,base,840,12);box(c,'#4d6589',0,base,840);
      for(let x=0;x<840;x+=76){
        box(c,'#040d1e',x,base+10,4,133);box(c,'#2f426169',x,base+9,1,133);
        glow(c,x+9,base+9,11,'#fc953961');box(c,'#fdbd64',x+7,base+8,5);
      }
    });
  }
  function charger(brake){
    return sheet(116,58,c=>{
      const dark='#040713',belt='#117936',lamp=brake?'#fff7a6':'#ff654b';
      // Tires, muscular shoulders and a stepped greenhouse. Paint the
      // reflected sky and the two street edges symmetrically in one pass.
      box(c,dark,57,1,2,4);
      for(let i=0;i<19;i++){
        const w=27+round(i*.63);
        box(c,dark,58-w,4+i,2*w);
        if(i<15)box(c,['#9dfabc','#1aac53','#096b32','#0b4b25'][Math.min(3,i)],59-w,4+i,2*w-2);
        if(i>=4&&i<=14)box(c,gradient(c,8,19,['#243a52','#0d1725','#070914']),64-w,4+i,2*w-12);
      }
      box(c,'#090d1b',12,20,92,26);
      box(c,dark,15,40,86,10);
      box(c,'#051218',19,48,78,4);
      for(let side=0;side<2;side++){
        c.save();if(side){c.translate(116,0);c.scale(-1,1);}
        const rim=side?'#c5ff9a':'#85ffff',shade=side?'#13903c':'#147343';
        box(c,dark,14,43,12,13);box(c,'#151d29',14,49,2,6);
        line(c,shade,14,47,25,47);line(c,'#18ae79',25,52,42,52);
        box(c,dark,7,17,11,5);box(c,rim,8,17,8);box(c,shade,9,18,8,2);
        line(c,dark,18,17,25,16,3);line(c,rim,15,20,24,18);
        strip(c,shade,28,6,20,19,shade,2);
        line(c,rim,28,6,21,19);line(c,shade,33,9,28,17);
        for(let k=0;k<3;k++)box(c,'#34465c',36-k,10+3*k,20+k);
        box(c,'#0a111b',34,14,10,5);box(c,'#070d19',34,13,7);
        // Clearcoat edges, lip spoiler, reflection on rear deck.
        for(let j=0;j<4;j++)box(c,belt,19-j*2,18+j,39+j*2);
        box(c,dark,11,22,47,16);box(c,shade,12,22,7,14);
        box(c,'#084925',18,23,40,11);box(c,rim,12,23,1,7);
        box(c,dark,16,20,42,4);box(c,'#61e783',17,20,41);
        box(c,'#093124',19,21,39);box(c,shade,20,24,38);
        box(c,dark,14,26,44,10);
        box(c,'#a6152c',15,27,43,3);box(c,'#871630',15,32,26,3);
        box(c,'#fc303a',16,27,42,2);box(c,'#fa3243',16,33,23);
        box(c,lamp,17,27,26);box(c,'#ff3330',16,28,2,5);
        line(c,'#ff5144',40,33,44,29);line(c,'#ff2735',40,32,44,28);
        for(let i=0;i<4;i++)box(c,brake?'#ffba8b':'#7f1128',20+i*5,30,4,2);
        glow(c,27,31,brake?21:15,brake?'#ff4225aa':'#ff191a60');
        box(c,'#ff3327',16,33,23);
        box(c,lamp,18,28,20);box(c,lamp,16,29,1,4);
        box(c,belt,13,36,44,2);box(c,shade,14,36,25);
        box(c,rim,12,34,1,6);box(c,shade,13,39,3,6);
        box(c,dark,19,43,36,7);box(c,'#fc441b',17,42,5);
        line(c,shade,21,38,45,38);
        // Emerald finish and mint belt line match the parked four-door sprite.
        box(c,'#119240',15,37,30,4);box(c,'#17b748',18,37,26);
        box(c,'#94f7ac',14,36,21);box(c,'#0e602a',16,41,28,2);
        box(c,'#0c5c2c',12,24,3,10);box(c,'#1cac50',12,26,2,8);
        line(c,'#1ec356',22,19,29,7,2);line(c,'#93f7aa',20,18,27,7);
        line(c,'#0c6430',25,19,32,8,2);line(c,'#3de367',21,21,52,21);
        box(c,'#208e3b',18,22,36);box(c,'#a1f4b7',19,20,17);
        // Green ghost flames wrap onto the two bumper corners.
        line(c,'#09592f',21,40,29,42);line(c,'#09592f',29,42,35,43);
        line(c,'#13b777',24,41,33,44);line(c,'#62fcba',33,44,42,43);
        line(c,'#0ab674',33,42,38,40);line(c,'#02724e',36,41,44,41);
        line(c,'#17a570',38,40,34,39);line(c,'#55eebb',30,45,35,45);
        line(c,'#064124',35,45,44,44);
        box(c,'#8393a7',22,47,13,4);box(c,'#0b0c17',23,48,11,2);
        box(c,'#38405a',28,48,1,2);
        box(c,'#091c24',39,48,3,3);box(c,'#091c24',45,48,3,3);
        c.restore();
      }
      box(c,brake?'#fff3aa':'#a52335',50,17,16);box(c,'#87333c',50,18,16);
      box(c,'#9db0c4',53,32,9);line(c,'#d45949',61,33,63,31);
      box(c,'#060910',45,37,26,10);box(c,'#aec9c1',49,38,18,8);
      box(c,'#2b596b',49,38,18);
      const digits=['111011100100110','100001001010101','111001001110110','001001001010101','111001001010101'];
      digits.forEach((l,y)=>{for(let x=0;x<16;x++)if(l[x]==='1')box(c,'#17253a',50+x,y+40);});
      box(c,'#165f50',35,51,46);box(c,'#43f7a1',39,52,38);
    });
  }
  function vehicle(i){
    return sheet(54,38,c=>{
      const [main,body,edge]=[['#49689c','#1d3459','#99d6f2'],['#e89838','#994523','#ffdd77'],['#bc3344','#731632','#f77965'],['#a1b8c9','#4f657f','#ceeeff']][i];
      const h=[13,12,9,2][i],end=i===3?16:21;
      for(let j=h;j<=end;j++){
        const w=i===3?21:14+round(6*(j-h)/(end-h));
        box(c,main,27-w,j,2*w);
        if(j>h+1)box(c,'#0a1833',30-w,j,2*w-6);
      }
      if(i===1){box(c,'#0c131c',21,9,12,3);box(c,'#fffebc',22,8,10,3);}
      box(c,edge,9,h,36);box(c,'#080f1b',6,23,7,14);box(c,'#080f1b',41,23,7,14);
      box(c,main,4,end,46,11);box(c,edge,4,end,46);box(c,body,4,25,46,8);
      box(c,'#12203a',6,32,42,3);box(c,'#eae2bd',23,28,8,3);
      if(i===3){
        box(c,body,26,3,2,24);box(c,edge,7,20,12);box(c,edge,32,20,13);
        box(c,'#192133',21,22,4,2);box(c,'#192133',29,22,4,2);
        box(c,'#ff7142',22,2,10);box(c,'#425979',10,14,15);box(c,'#425979',29,14,15);
        box(c,'#252f43',1,12,4,6);box(c,'#252f43',49,12,4,6);
      }else{
        box(c,'#47658c',16,h+2,22);box(c,'#5e7199',13,h+3,11);
        box(c,'#080e1a',22,28,10,4);box(c,'#fbe5b2',23,28,8,3);
        box(c,'#d1242c',24,end-2,6);
      }
      for(const x of [6,38]){
        box(c,'#ff3721',x,24,10,4);box(c,'#ffe3aa',x,25,9);
        glow(c,x+5,25,9,'#ff4a2e77');
      }
    });
  }
  function lamp(theme){
    return sheet(100,190,c=>{
      const white=theme[3];
      box(c,'#080f23',12,31,4,159);box(c,'#58718b',12,31,1,159);
      box(c,'#1c344b',9,162,10,28);
      line(c,'#0c1b2d',13,38,27,19,3);line(c,'#7994af',13,36,26,19);
      box(c,'#0c1b2d',28,19,21,3);box(c,'#445a7b',27,19,21);
      box(c,'#050c22',39,21,26,4);
      const gold=theme[0]==='LONG WHARF'?white:'#ffb452';
      for(let i=0;i<164;i++)box(c,gold+'0d',40-i*.16,26+i,23+i*.34);
      glow(c,52,25,38,gold+'77');glow(c,52,25,17,gold+'ce');
      box(c,gold,37,25,31,1);box(c,'#fffad6',41,25,22,3);
      return c;
    });
  }
  function sign(theme){
    const name=theme[0],w=name.length*5+24;
    return sheet(w,22,c=>{
      box(c,'#050f21',0,0,w,22);box(c,'#eee8bf',1,1,w-2,19);
      box(c,'#126356',2,2,w-4,17);box(c,'#164c47',2,11,w-4,8);
      word(c,name,5,7,'#ffffd7');box(c,'#ffffd7',w-10,6,2,10);
      for(let i=0;i<4;i++)box(c,'#ffffd7',w-10-i,5+i,2+i*2);
      box(c,'#fee19a',6,0,6);box(c,'#fee19a',w-13,0,6);
    });
  }
  function billboard(to,theme){
    const text={longwharf:'BAIT SHOP',industrial:'DEPOT 9',downtown:'NOODLE BAR',airport:'CARGO',
      suburbs:'MAPLE ST',home:'APT 4B',wooster:'BAKERY',waldo:'GRAND AVE'}[to]||'NEW HAVEN';
    return sheet(132,112,c=>{
      const neon=theme[3];
      box(c,'#081224',57,29,15,83);box(c,'#284866',65,29,5,83);
      for(let x=0;x<120;x+=30)line(c,'#0d182d',5+x,30,63,63,3);
      box(c,'#071121',1,1,130,41);box(c,neon,3,3,126,35);box(c,'#161439',5,5,122,31);
      box(c,'#1a2243',5,5,122,17);
      c.save();c.scale(2,2);
      word(c,text,round(33-text.length*2.5),7,neon);c.restore();
      for(let x=14;x<=122;x+=34){
        glow(c,x,39,17,neon+'80');box(c,'#fff4d8',x-4,39,8,2);
      }
    });
  }
  // Cache the transverse materials at the current viewport geometry. Each
  // moving scan line then needs a single sprite slice and the animated paint.
  function paving(depth,pitch,rows){
    return sheet(W,rows,c=>{
      const size=rows*pitch/depth;
      function band(a,b,color){
        c.fillStyle=color;c.beginPath();c.moveTo(W/2,0);
        c.lineTo(W/2+a*size,rows);c.lineTo(W/2+b*size,rows);c.fill();
      }
      band(-1.8,1.8,gradient(c,0,rows,['#697491','#233755','#172136','#0b1123','#10182a']));
      for(const side of sides){
        const edge=(n,half,color)=>band(side*n-half,side*n+half,color);
        edge(1.53,.017,side>0?'#adc8d8':'#e4ac5d');
        edge(1.65,.07,'#070e1e');
        edge(1.975,.205,'#17253d');
        edge(2.18,.036,'#455979');
        edge(2.18,.014,'#809bc1');
        edge(1.78,.042,'#080e1d');
        edge(2,.034,'#32415e');
      }
      for(let i=-1;i<=1;i++){
        band(i-.28,i+.28,'#0a112348');
        for(const side of sides){
          const q=i+side*.29;
          band(q-.055,q+.055,'#647db122');
        }
      }
    });
  }
  // Compact landmarks come in pairs. A low river crossing should still
  // read as a local street when seen beside the big harbor span.
  function riverRail(c,course,len,project,xAt,yAt,pitch,depth){
    const delta=course.offset*len,wide=course.crossing==='ferry';
    const half=wide?25:17,bays=wide?8:6;
    if(Math.abs(delta)>130)return;
    for(const side of sides){
      for(let k=bays-1;k>=0;k--){
        const near=delta-half+2*half*k/bays,far=near+half*2/bays;
        if(near< -7||near>95)continue;
        const u=project(near),v=project(far);
        const x=xAt(u,side*1.86),y=yAt(u),xx=xAt(v,side*1.86),yy=yAt(v);
        const h=wide?48:32;
        const top=y-h*u,end=yy-h*v;
        c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.lineTo(xx,end);c.lineTo(x,top);
        c.fillStyle='#051629bf';c.closePath();c.fill();
        for(let i=0;i<3;i++)cable(c,i===0?'#9eb9cf':'#376073',x,top+u*i*h*.45,xx,end+v*i*h*.45,Math.max(1,3*u));
        cable(c,'#49667e',x,top,xx,yy,3*u);cable(c,'#597580',x,y,xx,end,3*u);
        box(c,'#182c43',x-4*u,top-4*u,8*u,(h+5)*u);
        box(c,'#89afb9',x-3*u,top-4*u,2*u,(h+5)*u);
        const light=wide?'#ffa638':'#7fdad8';
        box(c,light,x-4*u,top-3*u,8*u,4*u);
        if(k%2===0)glow(c,x,top-2*u,18*u,light+'7a');
      }
    }
  }
  // Street trees and masonry define the inland routes. Cache each cutout
  // just once, and project the curb-side line in the same space as traffic.
  const hedges=new Map();
  function roadside(to){
    const kind=to==='wooster'?'cherry':to==='home'||to==='waldo'||to==='suburbs'?'elm':null;
    if(!kind)return null;
    if(hedges.has(kind))return hedges.get(kind);
    const cards=[0,1,2].map(variant=>sheet(128,186,c=>{
      const r=rand(4067+variant*97);
      const leaves=kind==='cherry'?['#271b3a','#54284a','#9b4267','#e57e96','#ffbdbe']:['#09182a','#10293a','#1b4948','#357555','#afbb66'];
      box(c,'#091222',57,68,12,118);box(c,'#332a34',59,72,6,110);
      box(c,'#7a5336',61,82,2,93);line(c,'#9e7048',65,116,69,183);
      for(let k=0;k<7;k++){
        const x=12+r(105),y=19+r(55);
        line(c,'#15172a',61,116-r(31),x,y,4);
        for(let i=0;i<85;i++){
          const vx=r(44)-22,vy=r(37)-19;
          if(vx*vx+vy*vy>430)continue;
          const a=Math.min(4,Math.max(0,Math.floor((16-vy)/12)+r(2)-1));
          box(c,leaves[a],x+vx,y+vy,4+r(12),4+r(6));
          if(i%3===0)box(c,leaves[a+1]||leaves[4],x+vx,y+vy,2+r(7),2);
        }
      }
      box(c,'#121a2b',41,177,44,9);
      box(c,'#956b46',40,176,46,2);
    }));
    hedges.set(kind,cards);return cards;
  }
  function verge(c,y,x,unit,d,noise,side,cherry,opacity){
    // Stone sidewalk, expansion joints, tree pits and an iron outer edge.
    const edge=x+side*unit*1.73,w=unit*1.44;
    c.globalAlpha=opacity;
    box(c,d%3.2<.095?'#3c4b61':noise>.5?'#1c2940':'#1a263b',side<0?edge-w:edge,y,w+1);
    box(c,'#53677c',edge,y,Math.max(1,unit*.033));
    box(c,'#0b172c',edge+side*unit*.08,y,unit*.06);
    box(c,'#0e1c2d',edge+side*unit*1.22,y,unit*.14);
    if(d%7<1.6)box(c,'#ffcd883b',edge+side*unit*.25,y,unit*.08);
    if(noise>.82)box(c,cherry?'#ef939682':'#89ad7450',edge+side*unit*noise,y,unit*.07);
    if(Math.abs((d-7-side*3+16)%16)<1.8)box(c,'#090f20',edge+side*unit*.63-unit*.25,y,unit*.51);
    c.globalAlpha=1;
  }
  function avenue(c,cards,project,xAt,yAt,odometer,width,remaining){
    if(!cards)return;
    for(let i=8;i>=0;i--){
      for(const side of sides){
        const d=i*16+side*3+7-odometer%16;
        if(d< -6||d>remaining-25)continue;
        const z=project(d),p=z*width;
        const x=xAt(z,side*2.33),y=yAt(z);
        const variant=(Math.floor(odometer/16)+i+(side>0?1:0))%3;
        c.drawImage(cards[variant],round(x-p*105),round(y-p*305),round(p*210),round(p*305));
      }
    }
  }
  function district(to) {
    const base=Object.hasOwn(themes,to)?themes[to]:themes.downtown;
    const name=root.TechOpsRideRoam?.places?.[to]?.short;
    const theme=name?[name,...base.slice(1)]:base;
    const backdrop=sky(to,theme),landmark=foreground(to,theme);
    return {to,theme,backdrop,landmark,harbor:reflection(to,theme,backdrop,landmark),
      trees:roadside(to),lamps:lamp(theme),gantry:sign(theme),board:billboard(to,theme)};
  }
  function ease(v){
    const t=clamp(v,0,1);
    return t*t*(3-2*t);
  }
  // The city changes behind the underpass. Both layers share one camera,
  // even when a mid-junction checkpoint was loaded directly from the title.
  function city(c,place,curve,phase,airMeters,x){
    c.drawImage(place.backdrop,round(-78+curve*30-phase*.6),0);
    c.drawImage(place.landmark,round(-64+curve*54-phase*1.85),0);
    c.drawImage(place.harbor,round(-64+curve*54-phase*1.85),153);
    if(place.to==='airport'){
      const a=round(505-airMeters*.68),b=round(44+airMeters*.077);
      box(c,'#0a162c',a,b,40,3);line(c,'#0a162c',a+22,b,a+34,b-6,2);
      line(c,'#0a162c',a+20,b+2,a+31,b+8,2);line(c,'#0a162c',a+38,b,a+41,b-6,2);
      beacon(c,a,b+1,'#fff3cc');beacon(c,a+31,b+8);
    }
    glow(c,x,145,78,place.theme[2]+'9a');
  }
  const gold='#ffd277',mint='#6bffe6',ice='#efffff';
  // Shape doubles as a large overhead route icon and perspective road paint.
  function routeArrow(c,turn,color){
    c.fillStyle=color;c.beginPath();
    const points=turn===2?
      [[5,9],[5,-3],[3,-6],[-1,-6],[-4,-3],[-4,1],[-1,1],[-5,7],[-10,1],[-7,1],[-7,-4],[-2,-9],[5,-9],[8,-4],[8,9]]:
      turn?[[-2,9],[-2,0],[2,-4],[2,-7],[10,-2],[2,3],[2,0],[1,1],[1,9]]:
        [[-2,9],[-2,-2],[-7,-2],[0,-10],[7,-2],[2,-2],[2,9]];
    for(const [x,y] of points)c.lineTo(turn===-1?-x:x,y);
    c.closePath();c.fill();
  }
  let panelId,routePanel;
  function routeSign(roam){
    const id=roam.next+'/'+roam.turn+'/'+roam.park+'/'+roam.to;
    if(panelId===id)return routePanel;
    panelId=id;
    const name=(themes[roam.park?roam.to:roam.next]||themes.downtown)[0];
    const color=roam.park?gold:mint;
    const label=roam.park?'PARK':roam.turn===2?'RETURN':roam.turn===0?'THRU':'EXIT';
    routePanel=sheet(154,46,c=>{
      box(c,'#050e20',0,0,154,46);box(c,'#bad7d9',2,2,150,40);
      box(c,roam.park?'#243760':'#0a4946',3,3,148,38);
      box(c,'#020d2461',3,22,148,19);
      box(c,color,5,5,120,11);word(c,label,8,7,'#0a2029');
      for(let j=0;j<3;j++)box(c,'#06183670',107+6*j,6,3,9);
      c.save();c.scale(2,2);word(c,name,4,10,ice);c.restore();
      box(c,'#061829',127,5,22,34);box(c,color,127,36,22,3);
      c.save();c.translate(138,20);
      if(roam.park){c.scale(3,3);word(c,'P',-2,-3,gold);}
      else routeArrow(c,roam.turn,color);
      c.restore();
      for(let j=0;j<4;j++){
        const x=18+39*j;
        glow(c,x,43,13,color+'75');box(c,ice,x-6,42,12,2);
      }
    });
    return routePanel;
  }
  // All three lanes may continue. The inactive slip road opens on the
  // opposite shoulder and separates at the striped nose of the barrier.
  function ramp(c,y,x,unit,d,side,opacity){
    if(d<=0||unit<1||!opacity)return;
    const outer=1.56+.078*d+.052*Math.max(0,d-14);
    const inner=Math.max(1.56,outer-1.32);
    const a=x+side*inner*unit,b=x+side*outer*unit;
    if(Math.min(a,b)>W||Math.max(a,b)<0)return;
    c.globalAlpha=opacity;
    const span=(from,to,color)=>box(c,color,Math.min(from,to),y,Math.abs(from-to)+1);
    span(a,b,'#18243b');
    if(d%3<1.6)span(a,b,'#5771aa28');
    const e=side*unit;
    span(b,b+.21*e,'#0c162b');span(b+.16*e,b+.2*e,'#7e94b1');
    span(b,b-.024*e,'#eed086');
    if(d>5&&d<19)span(a,a+e*.17,'#b5c2d9');
    if(d>6&&d<18&&d%2.5<.5)span(a,a+e*.38,'#ced7e3');
    if(d>19){
      span(a,a+.024*e,'#d09f60');
      span(a-.14*e,a-.04*e,'#0b1528');
      span(a-.14*e,a-.11*e,'#7e98b0');
    }
    c.globalAlpha=1;
  }
  function arrowPaint(c,junction,project,xAt,yAt,pitch,depth){
    const {remaining,turn,park}=junction;
    const dir=park?1:turn;
    for(const marker of [9,29,49,69]){
      const d=remaining-marker;
      if(d< -2||d>39)continue;
      const z=project(d),sy=Math.max(.16,depth*(project(d-2.4)-project(d+2.4))/20);
      for(let i=-1;i<=1;i++){
        c.save();c.translate(round(xAt(z,i)),round(yAt(z)));
        c.scale(z*pitch*.022,sy);
        c.globalAlpha=.78*ease((39-d)/13)*ease((d+2)/3);
        routeArrow(c,dir,park?gold:mint);
        c.restore();
      }
    }
  }
  function overpass(c,remaining,zFor,yAt,center,pitch,skyline,depth,dim){
    if(remaining>104||remaining< -30)return;
    const z0=zFor(Math.max(remaining,-7)),z1=zFor(Math.max(remaining+17,-7));
    const bottom=skyline-76*z0,top=skyline-76*z1;
    const x0=center(z0),x1=center(z1),half=pitch*2.3;
    c.save();
    c.globalAlpha=ease((104-remaining)/21)*ease((remaining+30)/8);
    box(c,'#081121',0,bottom,W,top-bottom+2);
    box(c,'#253951',0,bottom-24*z0,W,24*z0);
    box(c,'#0d1a30',0,bottom-18*z0,W,10*z0);
    box(c,'#6d879f',0,bottom-25*z0,W,2*z0+1);
    box(c,'#ffaf50',0,bottom-4*z0,W,z0);
    const span=Math.max(13,round(38*z0));
    for(let j=x0%span-span;j<W;j+=span){
      const h=bottom-z0*17;
      cable(c,'#425575',j,h,j+span/2,h+9*z0,2*z0);
      cable(c,'#425575',j+span/2,h+9*z0,j+span,h,2*z0);
      box(c,'#a3bfd8',j,h+3*z0,2*z0,2*z0);
      if(z0>.32){
        box(c,'#09182e',j,bottom-34*z0,2*z0,9*z0);
        box(c,'#637384',j,bottom-34*z0,span,2*z0);
      }
    }
    for(const side of sides){
      for(let k=1;k<=5;k++){
        cable(c,'#1b2a47',x0+side*k*pitch*.56*z0,bottom,
          x1+side*k*pitch*.56*z1,top,Math.max(1,z0*5));
      }
      for(const z of [z1,z0]){
        const x=center(z)+side*half*z,y=skyline-76*z;
        box(c,'#091324',x-12*z,y,24*z,(depth+84)*z);
        box(c,'#304761',x-11*z,y,22*z,(depth+81)*z);
        box(c,'#162439',x-8*z,y,15*z,(depth+79)*z);
        box(c,'#091324',x-19*z,y,38*z,11*z);
        box(c,'#40516d',x-18*z,y,36*z,4*z);
        box(c,'#ffb553',x-9*z,y+19*z,17*z,2*z);
        for(let j=0;j<3;j++)box(c,'#bf773e',x-9*z,yAt(z)-(12+9*j)*z,18*z,4*z);
      }
      for(let i=0;i<4;i++){
        const z=zFor(Math.max(-7,remaining+5*i)),x=center(z)+side*z*pitch*1.28;
        const y=skyline-z*69;
        glow(c,x,y,24*z,'#ffaf5077');box(c,'#fff0ac',x-11*z,y,22*z+1,3*z+1);
        const yy=yAt(z);
        for(let k=0;k<10;k++)box(c,'#ffaa4344',x-z*(4+k%3),yy+k*2*z,z*(12-k%4));
      }
    }
    box(c,'#6783a6',0,top,W,2);
    if(!dim){
      const dusk=.18*ease((17-remaining)/16)*ease((remaining+24)/14);
      c.globalAlpha*=dusk;box(c,'#040819',0,0,W,H);
    }
    c.restore();
  }
  // Smooth a late change of route with the ride clock. Pausing the clock
  // freezes the camera too. This never changes lane choice or car physics.
  let camera;
  function heading(scene,target){
    const m=scene.roam;
    if(!m||scene.reduced||!Number.isFinite(scene.time)){camera=null;return target;}
    const leg=m.from+'/'+m.to;
    if(!camera||camera.leg!==leg||scene.time<camera.time||scene.time-camera.time>.5)
      camera={leg,target,start:scene.time,from:target,angle:target};
    if(camera.target!==target){
      camera.start=scene.time;camera.from=camera.angle;camera.target=target;
    }
    camera.time=scene.time;
    const mix=Math.max(ease((scene.time-camera.start)/.44),1-ease(m.remaining/10));
    camera.angle=camera.from+(target-camera.from)*mix;
    return camera.angle;
  }
  let road,roadAspect;
  function draw(ctx,scene){
    if(!frame){
      frame=sheet(W,H);hero=[charger(false),charger(true)];
      vehicles=[0,1,2,3].map(vehicle);
    }
    const c=frame.getContext('2d');
    const {to,speed,lane,meters,brake,traffic,reduced,impact,roam}=scene;
    if(!place||place.to!==to){
      const reuse=former?.to===to?former:null;
      former=place;place=reuse||district(to);
    }
    const {theme,gantry,board}=place;
    const transition=roam?clamp(roam.transition,0,1):1;
    const odometer=roam?.odometer??meters;
    const entering=transition<1;
    const remaining=entering? -transition*48:roam?.remaining??Infinity;
    const junction=remaining<110&&remaining> -41;
    const turn=entering?roam.entryTurn:roam?.park?1:roam?.turn;
    const steer=turn===2?-1:turn||0;
    const fork=steer===1?-1:1;
    const sweep=entering?1-ease(transition):ease((65-remaining)/65);
    const target=heading(scene,steer*(reduced?.24:turn===2?.93:.82));
    const curve=scene.curve*(1-sweep)+sweep*target;
    // Match the crop of the driving canvas. Shift the skyline down and
    // foreshorten the road in landscape instead of flattening the skyline.
    const aspect=scene.aspect||16/9;
    const ratio=clamp(16/9/aspect,.33,1);
    const offset=round(.385*H*(1-ratio)),skyline=144+offset;
    const depth=169*ratio,eye=8+5*ratio;
    const width=clamp(aspect*360/420,.38,.68+.32*ratio);
    const pitch=126*width;
    const bend=curve*112*width;
    const center=z=>320+bend*Math.pow(Math.max(0,1-z),2);
    const xAt=(z,i)=>center(z)+pitch*i*z;
    const yAt=z=>skyline+depth*z;
    const project=d=>eye/(eye+d);
    const maxLight=reduced?0:clamp(speed/100,0,1);
    const driver=xAt(1,lane);
    const framing=clamp(aspect*1.06,.45,1);
    const phase=(roam?33*Math.sin(Math.PI*scene.progress):meters*.07)*framing;
    const course=roam?.course||scene.course;
    const length=roam?.legLength??scene.length;
    const bridgeCenter=course?.offset*length;
    const vergeOpacity=place.trees?ease((transition-.26)*2.2)*
      (course?.crossing?ease((Math.abs(bridgeCenter)-13)/19):1):0;
    c.save();c.translate(0,offset);
    if(entering&&roam.from!==to){
      if(former?.to!==roam.from||!former)former=district(roam.from);
      city(c,former,curve*framing,0,550+meters,center(0));
      fade=fade||sheet(W,H);
      const f=fade.getContext('2d');
      city(f,place,curve*framing,phase,meters,center(0));
      c.globalAlpha=ease(transition);
      c.drawImage(fade,0,0);
      c.globalAlpha=1;
    }else city(c,place,curve*framing,phase,meters,center(0));
    c.restore();
    if(roadAspect!==aspect||!road){
      roadAspect=aspect;road=paving(depth,pitch,H-skyline);
    }
    const lamps=entering&&transition<.5&&former?.to===roam.from?former.lamps:place.lamps;
    const r=rand(241),ref=rand(196);
    const rampOpacity=junction?ease((110-remaining)/32)*ease((41+remaining)/23):0;
    // Every dash, wet seam and reflector advances with the odometer.
    for(let y=skyline+1;y<H;y++){
      const z=(y-skyline)/depth,x=round(center(z)),unit=pitch*z,half=1.76*unit;
      const ahead=eye/z-eye,d=ahead+odometer;
      const noise=(Math.imul(Math.floor(d*17),1597334677)>>>0)/4294967296;
      c.drawImage(road,0,y-skyline,W,1,x-320,y,W,1);
      const shine=noise>.87;
      box(c,shine?'#7f9ece17':noise>.35?'#060b1821':'#3949661c',x-half,y,2*half);
      for(const side of sides){
        if(vergeOpacity)verge(c,y,x,unit,d,noise,side,to==='wooster',vergeOpacity);
        if(z>.045&&d%9<3.9){
          const split=x+side*unit*.5;
          box(c,'#95b4de44',split-unit*.05,y,unit*.1+1);
          box(c,noise>.8?'#92adcc':'#c4d4dd',split-unit*.02,y,unit*.04+1);
        }
        if(z>.06&&d%4<.17)box(c,'#ffe1a5',x+side*1.6*unit-unit*.02,y,unit*.035+1);
        if(d%5<.36&&z>.08)box(c,side<0?'#ffbd4a':'#ffffd2',x+side*unit*1.91-z*3,y,z*8+1);
        if(noise>.39){
          const wet=x+side*unit*(1.24+ref(15)/100);
          box(c,shine?'#f4ba6488':'#ed985734',wet-unit*.09,y,unit*(.09+ref(14)/100));
        }
      }
      for(let k=0;k<2;k++)box(c,k?'#090d1866':'#aec9e423',x-half+noise*half+r(90)/100*half,y,z*(1+r(8)));
      if(junction)ramp(c,y,x,unit,ahead-remaining+26,fork,rampOpacity);
    }
    if(junction&&!entering)arrowPaint(c,roam,project,xAt,yAt,pitch,depth);
    if(vergeOpacity){
      c.globalAlpha=vergeOpacity;
      avenue(c,place.trees,project,xAt,yAt,odometer,width,remaining);
      c.globalAlpha=1;
    }
    if(course?.crossing&&course.crossing!=='q')riverRail(c,course,length,project,xAt,yAt,pitch,depth);
    // The low double towers only appear on the Q Bridge, in either direction.
    // Cable endpoints stay on the same road projection as the traffic.
    if(course?.crossing==='q')for(const d of [bridgeCenter+22,bridgeCenter-22]){
      if(d>144||d< -eye*.85)continue;
      if(entering&&transition<.25)continue;
      c.globalAlpha=entering?ease((transition-.25)*3):1;
      const z=project(d),y=yAt(z),top=y-z*(depth+115*width);
      for(const side of sides){
        const x=xAt(z,side*2.17);
        for(let j=0;j<7;j++){
          const anchor=project(Math.max(-eye*.78,d+11+5*j)),end=xAt(anchor,side*1.86);
          cable(c,'#93d3fe',x,top+(71-j*10)*z,end,yAt(anchor),Math.max(1,round(z)));
          const near=project(Math.max(-eye*.78,d-11-4*j));
          cable(c,'#aadcf9',x,top+(71-j*10)*z,xAt(near,side*1.86),yAt(near),Math.max(1,round(z)));
        }
        glow(c,x,top+42*z,70*z,'#319bff70');
        box(c,'#0d203d',x-11*z,top,22*z,(depth+123*width)*z);
        box(c,'#395ca0',x-10*z,top,15*z,(depth+121*width)*z);
        box(c,'#77acdd',x-8*z,top,4*z,(depth+120*width)*z);
        box(c,'#44c8ff',x+4*z,top,2*z,(depth+114*width)*z);
        box(c,'#eff9fd',x-10*z,top,21*z,3*z);
        beacon(c,x,top-2);
      }
      c.globalAlpha=1;
    }
    const near=47+115*Math.floor(meters/115)-meters;
    const side=(Math.floor(meters/115)%2?1:-1);
    for(const offset of [115,0]){
      const d=near+offset;
      if(d< -eye*.66||d>124||roam&&d>roam.remaining-74)continue;
      const z=project(d),w=round(150*z*width),h=round(127*z*width),x=round(xAt(z,(offset?-side:side)*2.61));
      c.imageSmoothingEnabled=z<.65;
      c.globalAlpha=entering?ease(transition*2):1;
      c.drawImage(board,x-round(w/2),round(yAt(z))-h,w,h);
      c.globalAlpha=1;
      c.imageSmoothingEnabled=false;
    }
    // Low rails, inset seams, sodium lamps and their broken reflections.
    for(const side of sides){
      for(let n=8;n>=0;n--){
        const d=n*21+12-odometer%21;
        if(junction&&side===fork&&d>remaining-26&&d<remaining-6)continue;
        if(d< -eye*.67)continue;
        const z=project(d),x=round(xAt(z,side*1.88)),y=round(yAt(z)),k=z*(depth+74*width)/190;
        c.save();c.translate(x,y);c.scale(-side,1);
        c.drawImage(lamps,round(-14*k),round(-190*k),round(100*k),round(190*k));
        c.restore();
      }
    }
    if(junction)overpass(c,remaining,project,yAt,center,pitch,skyline,depth,reduced);
    for(let i=1;i>=(junction&&!entering?-1:0);i--){
      const active=i===-1;
      const d=active?remaining-25:99+i*115-meters%115;
      if(d< -eye*.72||d>155||roam&&!active&&d>roam.remaining-79)continue;
      c.globalAlpha=entering?ease(transition*2):active?ease((110-remaining)/18):1;
      const z=project(d),y=round(skyline-94*z),h=round(13*z)+1;
      const x=round(center(z)),w=round(pitch*z*1.85);
      for(const dir of sides){
        box(c,'#091224',x+dir*w-3*z,y,6*z+1,(depth+82)*z);
        box(c,'#576687',x+dir*w-1*z,y,2*z,(depth+82)*z);
      }
      box(c,'#101b32',x-w,y,w*2,h);
      if(z>.3){
        const step=w/12;
        for(let j=0;j<24;j++){
          const x0=x-w+j*step;
          cable(c,'#415478',x0,y+(j%2?h-2:2),x0+step,y+(j%2?2:h-2),round(z*.8)+1);
        }
      }
      box(c,'#465b75',x-w,y,w*2,2*z+1);
      const screen=active?routeSign(roam):gantry;
      const scale=active?2*width:2.5;
      const sw=round(screen.width*z*scale),sh=round(screen.height*z*scale);
      c.imageSmoothingEnabled=z<.7;
      c.drawImage(screen,x-round(sw/2),y-round(sh*.53),sw,sh);
      c.imageSmoothingEnabled=false;
      if(active){
        for(let n=-1;n<=1;n++){
          const p=x+pitch*z*n,b=y+round(sh*.47);
          const color=roam.park?gold:mint;
          glow(c,p,b,19*z,color+'88');box(c,color,p-z*7,b,14*z+1,z*2+1);
        }
      }
      c.globalAlpha=1;
    }
    const cars=traffic.filter(t=>t.distance>=-6&&t.distance<170).sort((a,b)=>b.distance-a.distance);
    function drawCar(x,y,w,h,car,player){
      const t=player?1:w/91;
      c.save();
      c.translate(round(x),round(y));
      box(c,'#000416a8',-w*.55,-h*.14,w*1.1,h*.18+1);
      const red=player&&brake?'#ff271b93':'#f932275f';
      glow(c,0,0,w*.52,player?'#11fa85b0':'#ff402b4a');
      for(let a=0;a<Math.min(68,h+24*t);a++){
        const s=1-a/(h+24*t);
        if(r(7)<3)continue;
        for(const dir of sides){
          const xx=dir*w*(.27+r(18)*.003);
          box(c,a%3?red:'#fa3d2941',xx-6*t*s,a,r(9)*t*s+1);
        }
        if(player)box(c,a%2?'#12ac7d42':'#08fd8b32',-w*.23+r(16),a,round(w*.29+r(7)));
      }
      c.drawImage(car,-round(w/2),-h,w,h);
      if(player&&maxLight>.18){
        const spray=rand(Math.floor(odometer*8));
        for(const dir of sides)for(let j=0;j<35;j++){
          const yy=spray(39),xx=dir*(w*.38+spray(10)+yy*.31);
          box(c,j%4?'#7496c759':'#b1edff6a',xx,yy-7,1,round(maxLight*spray(6))+1);
        }
      }
      c.restore();
    }
    function trafficCar(car){
      const z=project(car.distance),w=Math.max(2,round(87*z*width));
      drawCar(xAt(z,car.lane),yAt(z),w,Math.max(2,round(w*38/54)),vehicles[car.style&3],false);
    }
    for(const car of cars)if(car.distance>=0)trafficCar(car);
    const scale=width,heroWidth=round(116*scale);
    drawCar(driver,yAt(1),heroWidth,round(58*scale),hero[brake?1:0],true);
    for(const car of cars)if(car.distance<0)trafficCar(car);
    if(maxLight>.4){
      const r=rand(324);
      for(let i=0;i<32;i++){
        const sign=i%2?1:-1,u=(r(919)+round(odometer*19))%919/919;
        const x=320+(u*.88+.24)*sign*280,y=skyline-22+(r(430)-150)*u;
        line(c,'#84b6f72b',x,y,x+sign*11*maxLight*u,y+(y-skyline)*.045*maxLight);
      }
    }
    if(impact>0&&!reduced){
      c.globalAlpha=clamp(impact,0,1)*.36;
      const hit=gradient(c,0,H,['#ff6a32','#ff6a3200','#ff6a3200','#ff6a32']);
      box(c,hit,0,0,W,H);c.globalAlpha=1;
    }
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(frame,0,0,1280,720);ctx.restore();
  }
  // Side-scrolling arrivals use the same skyline and architectural sprites
  // as the road. These four districts have no authored street overpaint.
  // Keep the play surface at F. Parallax belongs to the distant plane only.
  let streetCache;
  function storefront(c,x,y,w,title,accent,r,cafe){
    const roof=y-85-r(24);
    box(c,'#090e21',x-3,roof-5,w+6,y-roof+5);
    box(c,cafe?'#3a2534':'#182b44',x,roof,w,y-roof);
    for(let j=roof;j<y;j+=3){
      box(c,'#050b1838',x,j,w);
      for(let i=x+j%2*4;i<x+w;i+=8)box(c,'#1f101838',i,j,1,3);
    }
    box(c,'#566078',x-2,roof-4,w+4,2);box(c,'#111729',x,roof+3,w,3);
    for(let i=x+7;i<x+w-11;i+=18){
      box(c,'#080e1f',i-2,roof+10,13,22);
      panes(c,i,roof+12,9,16,r(3)?'#c88859':'#273756');
      box(c,'#6d5c58',i-2,roof+30,14,2);box(c,'#0a1026',i-1,roof+17,12);
      if(r(2))box(c,'#273140',i,roof+11,9,5);
    }
    box(c,'#080f1a',x+4,y-48,w-8,48);
    for(let i=x+9;i<x+w-14;i+=14){
      box(c,gradient(c,y-33,y,['#c49860','#633838','#130d20']),i,y-32,12,31);
      for(let k=0;k<3;k++){
        box(c,'#321e26',i,y-11-7*k,12);
        for(let b=0;b<3;b++)box(c,r(2)?'#68423c':'#a37246',i+2+b*3,y-14-k*7,2,3);
      }
      line(c,'#b7ebfe46',i,y-13,i+10,y-23);
    }
    const door=x+w-27;
    box(c,'#151a25',door,y-33,20,33);
    box(c,'#633e2b',door+3,y-28,14,22);box(c,'#e9ab62',door+3,y-28,14,2);
    box(c,'#f7c172',door+5,y-15,2,4);
    box(c,'#0a1025',x+1,y-53,w-2,16);
    box(c,accent,x+3,y-53,w-6);box(c,accent+'90',x+3,y-39,w-6);
    glow(c,x+w/2,y-45,43,accent+'27');
    word(c,title,x+round((w-title.length*5)/2),y-49,accent);
    for(let j=0;j<w;j+=5){
      const hue=j%10?(cafe?'#e0ac86':'#435778'):(cafe?'#943849':'#1a3859');
      box(c,hue,x+j,y-37,5,7);box(c,'#12091991',x+j,y-32,5,2);
    }
  }
  function airportApron(c,r){
    // Ramp lighting, runway edge lights and an aircraft behind the fence.
    box(c,gradient(c,155,209,['#303552','#172338','#0b1222']),0,154,900,60);
    for(let j=0;j<460;j++)box(c,r(2)?'#90c0d822':'#040c1b54',r(900),155+r(45),r(16)+1);
    for(let i=0;i<900;i+=19){
      glow(c,i,158,6,'#649fff8c');box(c,'#9cddff',i,157,3);
      if(i%38===0)box(c,'#e4d6a3',i,166,17);
    }
    // High tail, horizontal stabilizer, wing, illuminated port windows.
    for(const pos of [136,686]){
      c.save();c.translate(pos,168);
      for(let j=0;j<19;j++)box(c,'#2d526a',31-j*.48,-30+j,6+j*.67);
      line(c,'#70b8c1',31,-30,23,-13,2);box(c,'#0e1d2f',21,-23,24,2);
      for(let j=0;j<9;j++)box(c,j<4?'#8dabbc':'#364858',-38-Math.min(j,5),-14+j,73+Math.min(j,5));
      line(c,'#10152d',-42,-11,-35,-13,2);box(c,'#1d394d',-44,-9,5,2);
      for(let j=0;j<11;j++)box(c,'#ffe0ab',-30+j*4,-12,2,2);
      for(let j=0;j<8;j++)box(c,'#152439',j*2-12,-8+j,12);
      box(c,'#09142a',-28,-6,2,5);box(c,'#060c1b',-30,-4,5,4);box(c,'#060c1b',13,-5,5,5);
      beacon(c,33,-31);c.restore();
    }
    for(const [a,w] of [[382,151],[805,104]]){
      const y=124;
      box(c,'#0c1a32',a,y,w,66);
      for(let i=0;i<w;i+=3)box(c,'#23374c',a+i,y,2,65);
      for(let i=0;i<18;i++)box(c,'#112337',a+i*3,y-i,w-i*6);
      line(c,'#89adbf',a-4,y,a+w/2,y-19,2);line(c,'#516682',a+w/2,y-19,a+w+3,y,2);
      box(c,'#273e52',a+7,147,w-14,43);
      for(let i=0;i<w-15;i+=8)box(c,'#0f1f37',a+7+i,147,2,43);
      box(c,'#060e20',a+38,146,35,44);
      box(c,'#faac58',a+38,146,35,2);glow(c,a+53,149,29,'#ffd36481');
      box(c,'#10192e',a+16,126,w-32,15);
      word(c,a===382?'HANGAR 9':'CARGO',a+round(w/2)-19,130,'#ccf991');
      beacon(c,a+w/2,y-20);
    }
    for(let j=0;j<900;j+=30){
      box(c,'#060d1a',j,172,3,33);box(c,'#63859b',j,172,1,33);
      for(let k=0;k<5;k++){
        line(c,'#122139cc',j+k*6-12,178,j+k*6,202);
        line(c,'#122139cc',j+k*6,178,j+k*6-12,202);
      }
    }
    box(c,'#7092aa',0,176,900);box(c,'#0d1928',0,177,900,2);
    for(let x=0;x<900;x+=36){
      box(c,'#222e3e',x,199,34,6);box(c,'#576477',x,198,34);
      box(c,'#ecad51',x+3,200,6,2);
    }
  }
  function streetFront(id,accent){
    return sheet(900,215,c=>{
      const r=rand(488),square=id==='wooster',elm=id==='suburbs';
      box(c,gradient(c,151,215,['#0d1731','#171b29','#090c18']),0,151,900,64);
      if(id==='airport')airportApron(c,r);
      else if(elm){
        for(let x=-20;x<900;x+=146){
          c.save();c.translate(x,200);c.scale(2.45,2.45);houses(c,0,0,r,'suburbs');c.restore();
          c.drawImage(roadside('suburbs')[r(3)],x+69,60+r(15),109,142);
        }
        for(let x=0;x<900;x+=6){
          box(c,'#26323c',x,184,5,17);box(c,'#55606d',x,183,5);
        }
        box(c,'#101728',0,197,900,3);
        for(let x=36;x<900;x+=169){box(c,'#121b2a',x,175,3,30);box(c,'#455774',x-4,172,14,10);box(c,'#fe7341',x+7,170,3,8);}
      }else{
        // The Green and square sit behind a low retaining wall. Footlights,
        // ironwork and stone courses break up the gap between shop fronts.
        for(let x=0;x<900;x+=4){
          const h=5+r(11);
          box(c,'#101b27',x,165-h,6,h+18);
          for(let k=0;k<4;k++)box(c,square?'#602d49':'#235044',x+r(6),165-h+r(9),2+r(4),2);
          if(x%12===0)box(c,square?'#cc7095':'#5b856a',x,166-h,3,1);
        }
        for(let x=0;x<900;x+=6){box(c,'#090e1c',x,151,2,26);box(c,'#5d6b83',x,150,1,15);}
        for(const y of [154,164]){box(c,'#182136',0,y,900,2);box(c,'#60738c',0,y,900);}
        box(c,'#424659',0,172,900,2);
        for(let j=0;j<8;j++){
          for(let x=(j%2)*6-12;x<900;x+=12){
            box(c,square?['#331e31','#2c1b28','#342037'][r(3)]:['#172232','#1d2632','#1d2b3b'][r(3)],x,174+j*4,11,3);
            if(r(6)===1)box(c,'#c6b99830',x+1,174+j*4,9);
          }
        }
        for(let x=3;x<900;x+=60){
          box(c,'#0e1523',x,162,10,42);box(c,'#243149',x+1,164,5,40);
          box(c,'#60718c',x-1,161,12,2);
          box(c,'#ecb785',x+2,179,5,2);glow(c,x+5,181,12,'#ff995a75');
        }
        const titles=square?['BAKERY','FLORIST','CHERRY INN']:['NOODLE BAR','24H MART','HOTEL'];
        const plots=square?[[32,102],[427,105],[714,109]]:[[5,114],[418,103],[747,120]];
        for(const [i,[x,w]] of plots.entries())storefront(c,x,203,w,titles[i],i===1?'#ffbf7f':accent,r,square);
        for(const x of [202,340,602,680]){
          for(let j=0;j<3;j++){box(c,'#08131d',x+j*4,189,2,15);box(c,'#396055',x+j*4-5,182-r(7),10,11);}
          box(c,'#161e2c',x-6,194,23,10);box(c,'#8e6461',x-7,193,25,2);
        }
        if(square){
          for(const x of [-26,146,325,515,830])c.drawImage(roadside(id)[r(3)],x-44,52+r(9),110,151);
          for(let j=0;j<900;j++){
            const y=87+22*Math.sin(Math.PI*(j%190)/190);
            box(c,'#090e20',j,y);
            if(j%12===2){glow(c,j,y+2,7,'#ff9978a1');box(c,'#fff1b9',j,y+2,2,3);}
          }
        }else{
          // Glass transit shelters keep open sightlines to the Green.
          for(const x of [239,583]){
            box(c,'#30536f83',x,148,77,55);
            for(const i of [0,38,74])box(c,'#0a1224',x+i,146,4,57);
            box(c,'#121e30',x-5,142,88,7);box(c,'#bdf3f8',x-3,149,82,2);
            box(c,'#101626',x+9,188,59,4);box(c,'#84a4ab',x+9,188,59);
            for(const i of [10,60])box(c,'#040c19',x+i,190,4,14);
            box(c,'#85cad4',x+5,157,14,21);box(c,'#35528b',x+7,161,10,8);
            for(let i=0;i<3;i++)line(c,'#d3efff38',x+21+i*4,178,x+36+i*4,157,2);
          }
        }
      }
      const lamp=id==='airport'?'#9bdfff':'#ffb568';
      for(let i=17;i<900;i+=184){
        box(c,'#060e1d',i-2,113,5,94);box(c,'#415875',i-2,113,1,94);
        box(c,'#0e1827',i-6,188,12,19);box(c,'#4d5362',i-6,188,12);
        box(c,'#081329',i-11,110,23,6);box(c,lamp,i-9,116,18,2);
        for(let j=0;j<91;j++)box(c,lamp+'0d',i-9-j*.38,j+118,18+j*.76);
        glow(c,i,118,32,lamp+'82');box(c,'#fff3d3',i-6,116,12,2);
        glow(c,i,204,34,lamp+'61');
      }
      box(c,'#111826',0,207,900,8);box(c,'#586781',0,207,900);box(c,'#030712',0,213,900,2);
      for(let i=0;i<900;i+=22)box(c,'#070f22',i,207,2,6);
      if(elm||square)for(let j=0;j<196;j++)box(c,square?'#ec9fa5a0':'#9d7144',r(900),203+r(6),2);
    });
  }
  function streetBed(front,accent){
    return sheet(900,295,c=>{
      const r=rand(1412);
      box(c,gradient(c,0,295,['#354059','#1b2539','#080c17','#0a101e']),0,0,900,295);
      for(let y=0;y<54;y++){
        const d=r(9);
        c.globalAlpha=.4*(1-y/64);
        c.drawImage(front,d,205-y,880,1,0,y,900,1);
      }
      c.globalAlpha=1;
      for(let k=0;k<4400;k++)box(c,k%3?'#02091873':'#7093af25',r(900),r(59),r(16)+1);
      box(c,gradient(c,0,54,['#0b152c5b','#0a152130','#03091c81']),0,0,900,54);
      for(let y=20;y<53;y+=12){
        box(c,'#030b165e',0,y,900);
        for(let x=r(38);x<900;x+=36+r(12))box(c,'#050e1b54',x,y,1,12);
      }
      for(let x=0;x<900;x+=69)box(c,'#e5bd788c',x,13,29,2);
      for(let x=17;x<900;x+=184)for(let j=0;j<47;j++){
        c.globalAlpha=r(55)/100;box(c,j%3?accent:'#f6c078',x-r(14),j,7+r(22));
      }
      c.globalAlpha=1;
      box(c,'#101725',0,55,900,240);box(c,'#53677c',0,55,900,2);
      for(let x=0;x<900;x+=46){
        box(c,'#0a0f1e',x,60,44,230);box(c,'#334560',x,62,44,1);
        for(let k=0;k<18;k++)box(c,'#172233',x+2+r(30),65+r(210),1+r(3),2+r(19));
      }
      for(let y=87;y<253;y+=52){
        box(c,'#030915',0,y,900,13);box(c,'#25354c',0,y,900,5);box(c,'#455976',0,y,900,1);
        for(let x=0;x<900;x+=116){box(c,'#0a1121',x,y-3,6,14);box(c,'#394e67',x+1,y-3,2,11);}
      }
      for(let x=33;x<900;x+=122){
        box(c,'#050c19',x,61,46,15);box(c,'#263651',x+1,63,44,10);
        for(let j=0;j<12;j++)box(c,'#050c19',x+4+j*3,63,2,10);
        glow(c,x+73,65,20,accent+'63');box(c,accent,x+68,64,11,2);
      }
    });
  }
  function street(ctx,n,F,layer){
    const id=n?.district;
    if(!['downtown','airport','suburbs','wooster'].includes(id)||n._v736||n._sector04||n._nightwalker)return false;
    const supplied=root.NM_BG734?.[id];
    // The legacy package duplicated a suburban rift in two ordinary streets.
    // Keep any dedicated replacement, and leave narrative rift scenes alone.
    const reused=(id==='downtown'||id==='suburbs')&&supplied?._productionPaint&&
      root.TechOpsNightProductionAssets?.DISTRICT_SOURCE?.[id]==='suburb_rift';
    if(!reused&&supplied?.complete&&supplied.naturalWidth)return false;
    const cam=round(n.cam||0),w=ctx.canvas.width,h=ctx.canvas.height;
    const accent=root.TechOpsRideRoam?.places?.[id]?.accent||themes[id][3];
    if(streetCache?.id!==id){
      const front=streetFront(id,accent);
      const far=sheet(840,160,c=>{
        c.drawImage(sky(id,themes[id]),0,0);c.drawImage(foreground(id,themes[id]),0,0);
      });
      streetCache={id,front,far,ground:streetBed(front,accent)};
    }
    const {front,far,ground}=streetCache;
    ctx.save();ctx.imageSmoothingEnabled=false;
    if(layer==='sky'){
      const scale=Math.max((F-120)/147,w/760);
      const drift=round((w-840*scale)/2+(900-w/2-cam)*.23);
      ctx.drawImage(far,drift,F-120-round(147*scale),round(840*scale),round(160*scale));
      ctx.drawImage(front,-cam,F-430,1800,430);
    }else if(layer==='road'){
      ctx.drawImage(ground,-cam,F,1800,Math.max(590,h-F));
    }else{
      for(const p of n.platforms||[]){
        const x=round(p.x-cam),y=round(p.y),len=round(p.w);
        if(x+len<0||x>w)continue;
        for(const px of [x+5,x+len-10]){
          box(ctx,'#060f1ccf',px,y+10,6,F-y-10);
          box(ctx,'#52677d',px+1,y+10,1,F-y-10);
        }
        box(ctx,'#050c18',x,y,len,15);box(ctx,'#485b74',x,y+3,len,6);
        box(ctx,accent,x,y,len,2);
        for(let k=5;k<len-6;k+=10)box(ctx,'#172031',x+k,y+4,6,4);
        box(ctx,'#ffe4b5',x+2,y+1,7,2);box(ctx,'#ffe4b5',x+len-9,y+1,7,2);
      }
    }
    ctx.restore();return true;
  }
  root.TechOpsRideArt=Object.freeze({draw,street});
})(globalThis);
