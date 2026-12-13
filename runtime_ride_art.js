/* New Haven after rain. One 640 × 360 pixel plane, projected from the
   driver's lane. Art consumes a read-only snapshot of the ride. */
(function(root){
  'use strict';
  const W=640,H=360;
  const sides=[-1,1];
  const themes={
    downtown:   ['DOWNTOWN',   '#673473','#fb739b','#8bceff'],
    industrial: ['INDUSTRIAL', '#694167','#ff9966','#ffba55'],
    longwharf:  ['LONG WHARF', '#27558a','#69d7dc','#5ae7d8'],
    airport:    ['AIRPORT RD', '#28517a','#95d6b3','#bdef8f'],
    suburbs:    ['SUBURBS',    '#533f74','#d791bc','#f6be69'],
    wooster:    ['WOOSTER SQ', '#813c73','#ff9684','#ffa8c3'],
    home:       ['HOME ST',    '#433a71','#ac77b2','#ffd395'],
    waldo:      ['WALDO',      '#284572','#88abc3','#ffd395']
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
    '0':'699B996','1':'2622227','3':'E11611E','5':'F88E11E','6':'688E996','8':'6996996','-':'000F000',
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
    // The wooded ridge falls away from a sheer left face. Vertical columns
    // of red trap rock catch the last warm light beneath a cool tree line.
    const edge=[[0,119],[224,115],[272,107],[287,85],[293,80],[315,79],[337,72],[379,71],[408,76],[423,82],[454,89],[502,97],[556,114],[840,120]];
    for(let i=1;i<edge.length;i++){
      const [a,h]=edge[i-1],[b,k]=edge[i];
      for(let x=a;x<b;){
        const w=2+r(6),y=round(h+(k-h)*(x-a)/(b-a)),d=clamp((110-y)*.8,0,29);
        box(c,'#282749',x,y,w,141-y);
        if(d>3){
          box(c,['#643852','#824356','#754052','#482e50'][r(4)],x,y+2,w,d-2+r(6));
          box(c,'#ff9a647a',x,y+2,1,4+r(d*.64));
          box(c,'#1b234888',x+w-2,y+6,2,d);
          for(let j=0;j<4;j++)box(c,'#ffbd8b47',x+r(w),y+3+r(d*.6),1+r(2),1+r(4));
        }
        box(c,'#1f2343',x,y-r(3),w+1,4);
        box(c,'#cb689478',x,y-2,r(w)+1);
        x+=w;
      }
    }
    for(let x=0;x<840;x+=3){
      const y=round(114+Math.sin(.051*x)*3+Math.sin(x*.024)*5)-r(6);
      box(c,'#21284a',x,y,6,128-y);box(c,'#37335a',x,y,4,2);
    }
    const x=380;
    glow(c,x,65,21,'#ff9e8766');
    box(c,'#624655',x-6,66,13,7);box(c,'#f9bb72',x-6,66,13);
    box(c,'#bc7961',x-4,62,9,5);box(c,'#ffe1a1',x-4,62,2,6);
    box(c,'#c47967',x-2,49,5,15);box(c,'#ffe7ac',x-2,49,2,15);
    box(c,'#5d4961',x+2,49,1,14);box(c,'#fff0b3',x-3,48,7,2);
    box(c,'#44324a',x-1,42,3,6);
    for(const side of sides)line(c,'#f5cc93',x,45,x+side*3,42);
    box(c,'#ffe3a0',x,41,1,6);
  }
  // The weather stays in the same air mass as the driver crosses a junction.
  // Tiled banks have different drift rates. All noise is baked into the tiles.
  let weather;
  function atmosphere(){
    if(weather)return weather;
    const r=rand(6204);
    function bank(near){
      return sheet(896,119,c=>{
        for(let i=0;i<(near?8:17);i++){
          const start=round(i*896/(near?8:17))+r(39),y=(near?15:21)+r(69);
          const len=near?120+r(150):36+r(140);
          for(const x of [start-896,start]){
            for(let j=0;j<43;j++){
              const u=r(100)*.01,s=Math.sin(u*Math.PI);
              const h=1+round((near?16:8)*s*s*(.35+r(65)*.01));
              const a=x+len*u,w=(5+r(37))*s+3;
              box(c,near?'#10123350':'#32235a4d',a,y-h,w,h+1);
              if(j%4===0)box(c,near?'#d9679e54':'#ae72a06b',a,y,w);
            }
            for(let k=0;k<6;k++){
              const d=r(len),w=r(36)+9;
              box(c,near?'#9b7cb540':'#ab91e332',x+d,y+r(9),w);
            }
          }
        }
      });
    }
    const stars=Array.from({length:30},()=>[r(840),6+r(80),r(188)]);
    const glint=sheet(11,11,c=>{
      glow(c,5,5,5,'#80dfff99');box(c,'#adf9ff',3,5,5);box(c,'#faf8ff',5,3,1,5);
    });
    weather={far:bank(false),near:bank(true),stars,glint};
    return weather;
  }
  function cloudRun(c,tile,shift){
    const x=round(((shift%tile.width)+tile.width)%tile.width);
    c.drawImage(tile,x-tile.width,0);
    if(x<W)c.drawImage(tile,x,0);
  }
  // Tiny silhouettes have their own glide and bank. Never cross the road.
  function shoreBirds(c,t,offset){
    const lead=round((t*19+114)%1030)-49;
    for(let i=0;i<6;i++){
      const x=lead-i*11+offset,y=63+Math.sin(t*.64+i*.74)*5+(i%2?-1:1)*i*2;
      if(x<0||x>W)continue;
      const lift=round(2*Math.sin(t*5.6-i*.7));
      line(c,'#151434',x-3,y-lift,x,y);line(c,'#151434',x,y,x+3,y-lift);
      box(c,'#daabc0',x-1,y,2);
    }
  }
  function weatherSky(c,place,t,bearing,far){
    const w=atmosphere(),x=round(-78+bearing*7);
    c.drawImage(place.backdrop,x,0);
    for(const [a,b,p] of w.stars){
      const glint=Math.cos(t*1.65+p);
      if(glint<.58)continue;
      c.globalAlpha=(glint-.58)*1.7;
      c.drawImage(w.glint,x+a-5,b-5);
    }
    c.globalAlpha=1;
    cloudRun(c,w.far,1.7*t+bearing*12);
    cloudRun(c,w.near,4.7*t+bearing*16-49);
    if(place.harborKit)shoreBirds(c,t,bearing*15);
    c.drawImage(place.roofs,far,0);
  }
  function moonDisc(c,x){
    // Pale ice in a warm evening sky. The dark rim and broken basalt
    // patches stay fixed even when cloud wisps move across the disc.
    glow(c,x,67,77,'#5896ff69');glow(c,x,67,40,'#67cdff92');
    for(let j=-16;j<=16;j++){
      const n=round(Math.sqrt(269-j*j));
      box(c,j>10?'#cfedff':j>4?'#e4f4ff':'#f6ffff',x-n,67+j,2*n);
      if(n>1)box(c,'#a1d6ef',x-n,67+j,1);
    }
    const r=rand(2999);
    for(let i=0;i<87;i++){
      const a=r(29)-15,b=r(28)-14;
      if(a*a+b*b>161||a+b>9)continue;
      box(c,i%3?'#a6d9ef63':'#83c6de73',x+a,67+b,1+r(4),1+r(2));
    }
    box(c,'#e8fbff57',x-27,77,42);box(c,'#e8fbff42',x+10,79,33);
  }
  function sky(to,theme){
    return sheet(840,184,c=>{
      const r=rand(108),coast=to==='longwharf'||to==='industrial';
      // The moon has a fixed bearing. Clouds drift independently above the skyline.
      const middle={industrial:'#863658',longwharf:'#214e88',wooster:'#903775',downtown:'#662578',
        suburbs:'#48417d',airport:'#28497a',home:'#3f407b',waldo:'#343478'};
      box(c,gradient(c,0,156,['#050429',coast?'#10204b':'#251c56',middle[to],theme[1],theme[2]]),0,0,840,184);
      for(let i=0;i<202;i++)box(c,i%7?'#cbe1ff53':'#ede8ef',r(840),r(112));
      // City light above a marine layer. Keep the high silhouettes dark.
      glow(c,326,128,128,coast?'#fa634b57':'#ff21795d');
      glow(c,529,130,130,'#29cdff54');
      for(let j=0;j<27;j++){
        const x=r(840),y=43+r(65),w=r(70)+9;
        box(c,'#642c712c',x,y,w,3);
        box(c,j%3?'#ff96aa33':'#94bfff4a',x+12,y+3,w*.54);
      }
      const moon={downtown:470,home:398,waldo:267,suburbs:534,airport:568,industrial:278,wooster:475,longwharf:241};
      moonDisc(c,moon[to]||470);
    });
  }
  function horizon(to,theme){
    return sheet(840,184,c=>{
      const r=rand(1954),urban=to==='downtown',north=to==='suburbs';
      const coast=to==='longwharf'||to==='industrial';
      for(let x=0;x<840;x+=4){
        const y=round(114+Math.sin(.032*x)*5+Math.sin(.009*x)*9+r(3));
        box(c,'#162855ad',x,y,5,148-y);
      }
      if(north)eastRock(c,r);
      const treeLine=to==='waldo'||north||to==='airport';
      for(let x=0;x<840;){
        const w=6+r(18),h=5+r(urban?36:treeLine?10:25);
        tower(c,x,146,w,h,r,'#233b65','#2d4973','#fcdabc7a');x+=w-1;
      }
      // Vary the bearing and apparent size of the central high-rise cluster
      // so a suburban road never fills the horizon with a downtown canyon.
      const origin={home:475,wooster:265,waldo:627,longwharf:178,industrial:617}[to];
      if(origin){
        const s=coast ? .52 : .67;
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
          const w=13+r(22),h=7+r(urban?25:18);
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
  function nhTv(c,x,y){
    box(c,'#111429',x,y-14,1,15);
    for(let j=0;j<3;j++)line(c,'#14172c',x-6+j,y-12+j*3,x+6-j,y-14+j*3);
    box(c,'#b594ce',x-6,y-12,4);
  }
  function nhLight(c,x,y,r,lit=false){
    const tone=lit?1:r(10),tv=tone===0;
    const tint=tv?'#58e8fd':tone<3?'#ffb466':tone<5?'#d97756':tone===5?'#e587b4':null;
    box(c,'#0e1327',x-1,y-1,8,10);
    box(c,tint||'#252749',x,y,6,8);
    if(tint){
      glow(c,x+3,y+4,tv?11:7,tint+'4b');
      box(c,'#2c183783',x,y,6,1+r(4));
      box(c,'#31133796',x+5,y,1,8);
      if(tv)for(let j=1;j<8;j+=2)box(c,'#38409372',x,y+j,6);
    }
    box(c,'#14132a',x+3,y,1,8);box(c,'#15162e',x,y+3,6);
    box(c,tint?tint+'8a':'#464460',x-1,y+9,8);
  }
  function nhRoof(c,x,y,w,h,face,rim){
    for(let j=0;j<h;j++){
      const inset=round(j*w/h/2);
      box(c,face,x+inset,y-j,w-2*inset);
      box(c,rim,x+inset-1,y-j,2);
      box(c,'#0b1021',x+w-inset-1,y-j,3);
    }
  }
  function nhBricks(c,x,y,w,h,r,wall){
    box(c,wall,x,y,w,h);box(c,'#10152b88',x,y,6,h);
    for(let j=0;j<h;j+=3)for(let i=r(5);i<w-5;i+=6+r(6))box(c,r(2)?'#f0aaa515':'#000c272a',x+i,y+j,4);
    box(c,'#78c4de52',x+w-1,y,1,h);
  }
  function nhCornice(c,x,y,w){
    box(c,'#111428',x-2,y-4,w+4,6);
    box(c,'#a27b97',x-2,y-4,w+4);
    box(c,'#604962',x-1,y-2,w+2);
    for(let j=1;j<w;j+=5)box(c,'#73586d',x+j,y,2,3);
  }
  function houses(c,x,y,r,style){
    const row=style==='home',villa=style==='wooster',garage=style==='waldo';
    const w=garage?56:row?44:villa?46:39,stories=row?3+r(2):villa?2+Math.floor(x/58)%2:2;
    const h=stories*15+4,top=y-h,m=x+Math.floor(w/2);
    const wall=row||villa?['#563044','#46314a','#633847','#3e3552'][r(4)]:['#253659','#223c4a','#46304b','#373651'][r(4)];
    nhBricks(c,x,top,w,h,r,wall);
    box(c,'#231c34',x+5,top-12,5,13);box(c,'#654160',x+4,top-12,7,2);
    if(row||villa){
      nhCornice(c,x,top,w);
      if(villa){
        const bx=stories===2?(r(2)?x+3:m-9):m-9;
        if(stories===2){
          nhBricks(c,bx,top-18,18,14,r,wall);
          for(let j=0;j<3;j++){
            box(c,'#18152a',bx+2+5*j,top-14,4,8);
            box(c,'#ffaf6f',bx+3+5*j,top-13,2,6);
          }
          nhRoof(c,bx-3,top-18,24,7,'#28213b','#d98092');nhCornice(c,bx,top-17,18);
        }else nhRoof(c,m-12,top-4,24,6,'#422c48','#d07b8e');
      }else if(r(3))nhTv(c,x+25,top-4);
    }else{
      for(let j=1;j<h;j+=3)box(c,'#b5b6e114',x,top+j,w);
      for(let j=0;j<14;j++)box(c,j%3?'#161932':'#27213d',x-2+j,top-j,w+4-j*2);
      box(c,'#747198',x,top,w);
      const bay=garage?m:x+15+r(10);
      nhRoof(c,bay-14,top,29,garage?17:21,wall,'#dc8fa8');
      for(const s of sides)line(c,'#141531',bay,top-17,bay+s*12,top,2);
      nhLight(c,bay-3,top-11,r,garage);
      if(!garage&&r(3)===0){
        const t=x+31;
        box(c,'#2d314d',t-6,top-10,14,25);
        nhRoof(c,t-9,top-10,19,21,'#131932','#90c4e1');
        box(c,'#9d8eb1',t-8,top-10,17);
        for(let j=0;j<3;j++)box(c,j===1?'#ffc57d':'#bd6b55',t-4+4*j,top-7,2,6);
      }else if(!garage&&r(2))nhTv(c,x+6,top-12);
    }
    for(let i=0;i<3;i++)for(let k=0;k<stories;k++){
      if(i===1&&k===stories-1)continue;
      const xx=m-3+(i-1)*(garage?18:villa?14:12),yy=top+5+15*k;
      if(villa){
        box(c,'#b58280',xx-1,yy-2,8);
        box(c,'#c49b89',xx+2,yy-3,2);
        for(const s of sides)box(c,'#251f38',xx+2+s*5,yy,2,8);
      }
      nhLight(c,xx,yy,r,garage);
    }
    box(c,'#11142c',m-5,y-14,11,14);box(c,'#d27e5b',m-2,y-12,5,3);
    box(c,'#ffffc5',m+3,y-5);glow(c,m,y-13,10,'#ff963960');
    for(let j=0;j<3;j++)box(c,j===1?'#1b1932':'#665071',m-6-j,y-3+j,13+j*2);
    if(row){
      const fx=x+(r(2)?0:27);
      for(let j=1;j<stories;j++){
        const yy=top+15*j;
        box(c,'#080d1c',fx,yy,17,2);
        for(let k=0;k<17;k+=4)box(c,'#0b0e22',fx+k,yy-4,1,5);
        box(c,'#12162b',fx,yy-4,17);
        line(c,'#0d1023',fx,yy,fx+13,yy+15,2);
        line(c,'#0e1226',fx,yy-4,fx+13,yy+11);
      }
    }else{
      const pw=villa?17:w+4,p=m-Math.floor(pw/2);
      box(c,'#131427',p,y-18,pw,4);box(c,'#947895',p,y-18,pw);
      for(let j=1;j<pw;j+=villa?13:garage?14:10){
        box(c,'#121228',p+j,y-15,3,15);box(c,'#886575',p+j,y-15,1,15);
      }
      if(villa)nhRoof(c,p,y-18,pw,4,'#51344a','#d08e8e');
    }
    if(garage){
      for(let j=0;j<8;j++){glow(c,x+3+j*7,y-15,6,'#ff863baa');box(c,'#ffe5a6',x+3+j*7,y-16,2,2);}
      const g=x+w;
      box(c,'#342c46',g,y-24,34,24);box(c,'#101328',g,y-26,35,4);
      box(c,'#706489',g+2,y-19,29,18);
      for(let j=0;j<6;j++)box(c,'#242037',g+2,y-19+3*j,29);
      box(c,'#090f21',g+15,y-39,2,13);
      for(let j=0;j<11;j++)box(c,'#8492b4',g+7+j,y-49+j,j<5?j+1:2*(11-j),2);
      line(c,'#b9edfc',g+8,y-50,g+24,y-42);
      line(c,'#b9edfc',g+16,y-45,g+20,y-52);
      glow(c,g+15,y-21,21,'#5feafeb3');box(c,'#beffff',g+11,y-22,10,2);
    }
  }
  // Temple Street divides the Green. Preserve the sightlines across the lawn
  // by swapping the entire skyline when arriving from the opposite side.
  function downtownGreen(c,r,approach){
    const east=approach==='home'||approach==='suburbs';
    for(const [x,w,h] of [[50,48,89],[91,54,71],[138,66,97],[197,54,72],[556,47,63],[589,68,91],[650,42,113],[688,56,78],[740,80,102]]){
      tower(c,x,151,w,h,r,'#221939','#382651','#ffa66a');
      const y=151-h;
      box(c,'#875479',x,y-1,w,2);
      for(let j=y+10;j<146;j+=15)box(c,'#604270',x,j,w);
      for(let i=x+2;i<x+w;i+=12)box(c,'#120f2d',i,y+1,2,h-1);
      box(c,'#54dbff',x+1,y+2,w-2);box(c,'#3880a9',x+w-1,y+2,1,h-2);
    }
    for(const [x,y,s] of [[198,61,'HOTEL'],[592,72,'RADIO']]){
      box(c,'#140c29',x-5,y,11,56);
      for(const d of sides)box(c,'#ea367b',x+d*5,y+2,1,52);
      for(let i=0;i<s.length;i++){
        glow(c,x,y+8+i*10,14,'#ff206354');word(c,s[i],x-2,y+5+i*10,'#ffafc9');
      }
      box(c,'#ff89b2',x-4,y+1,9);box(c,'#ff89b2',x-4,y+54,9);
    }
    if(east)greenChurchStreet(c,r);
    else greenTempleStreet(c,r);

    // Low pools of light under a canopy of elms. Leave the entrances visible.
    box(c,'#14122a',0,143,840,10);
    for(const x of (east?[233,263,285,338,367,423,454,480,548,572]:[235,258,273,336,362,450,472,550,570]))trees(c,x,148,r);
    for(const x of [259,342,379,439,477,550]){
      box(c,'#0b0a22',x-1,124,3,25);
      box(c,'#715270',x,127,1,19);
      box(c,'#180f2e',x-3,120,7,5);
      glow(c,x,123,15,'#ff8637a8');box(c,'#ffbf76',x-2,121,5,3);box(c,'#fff6bd',x-1,121,3,2);
      glow(c,x,146,10,'#ffa65666');box(c,'#f59371',x-4,147,8);
    }
    box(c,'#09091e',0,149,840,5);box(c,'#4c497c',0,148,840);
    for(let x=0;x<840;x+=19)box(c,'#3bdff4',x,148,7);
  }
  function greenClock(c,x,y){
    glow(c,x,y,11,'#ffbb6373');
    box(c,'#332340',x-5,y-3,11,7);box(c,'#332340',x-3,y-5,7,11);
    box(c,'#ffda85',x-4,y-2,9,5);box(c,'#ffefb2',x-2,y-4,5,9);box(c,'#ffe4a3',x-3,y-3,7,7);
    box(c,'#251734',x,y-3,1,4);line(c,'#251734',x,y,x+2,y+1);
  }
  function greenArch(c,x,y,h,lit){
    for(let j=0;j<=3;j++){
      const color=j===3?'#ffda86':j===2?'#130f2d':j===1?'#271837':'#cc886c';
      box(c,color,x-j,y+j,1,h-j);box(c,color,x+j,y+j,1,h-j);
    }
    if(lit){
      box(c,'#ffa75d',x-1,y+3,3,h-4);box(c,'#ffedb9',x-1,y+3,1,h-4);
      box(c,'#72354a',x,y+6,1,h-6);box(c,'#72354a',x-2,y+7,5);
    }
  }
  function greenChurchStreet(c,r){
    // Three visible round brick service cores and the dark ribbons of glass
    // slung between them on the Knights of Columbus tower.
    box(c,'#150f29',494,53,66,92);
    for(let j=0;j<23;j++){
      const y=54+j*4;
      box(c,'#684268',494,y,66);box(c,'#33284e',495,y+1,63,2);
      box(c,'#251634',532,y,27,3);
      for(let x=496;x<555;x+=3)if(!r(5))box(c,r(3)?'#ffb674':'#79d7ee',x,y+1,2,2);
    }
    for(const [x,y] of [[496,49],[556,49],[533,52]]){
      box(c,'#3d1f3e',x-6,y,13,144-y);
      for(const [i,w,col] of [[-6,1,'#ff7e8f'],[-5,2,'#b75467'],[-3,3,'#8e4162'],[2,3,'#241333'],[5,1,'#12102b'],[6,1,'#855aa5']])box(c,col,x+i,y+1,w,143-y);
      for(let j=y+4;j<142;j+=3)box(c,'#290e262d',x-5,j,9);
      box(c,'#23172e',x-5,y-1,11,3);box(c,'#ff4f90',x-5,y-1,10);
      box(c,'#ffada8',x-6,y,3);
    }
    box(c,'#52eff5',503,54,24);box(c,'#db568c',540,54,10);
    beacon(c,495,47);
    // 360 State's stepped glass crown, brick piers and deep blue curtain wall.
    box(c,'#211432',350,40,87,96);box(c,'#192340',357,35,73,5);
    box(c,'#274268',368,31,40,5);box(c,'#1e1433',374,27,24,4);
    box(c,'#fa548f',373,27,26);box(c,'#ff6995',366,31,43);
    box(c,'#56cceb',356,35,74);box(c,'#ff4686',350,39,87);
    box(c,'#1a557f',367,36,45,96);
    for(let x=352;x<=432;x+=4){
      const glass=x>=368&&x<412,shade=x>=416;
      for(let j=0;j<29;j++){
        const y=41+j*3;
        const cold=glass?(x<380?'#2797b2':x<392?'#17628e':'#183f6b'):shade?'#301c45':'#723557';
        box(c,cold,x,y,4,3);
        box(c,r(6)?glass?(r(3)?'#15385c':'#479bbc'):'#141431':r(4)?'#ffb369':'#fffaca',x,y,3,2);
      }
    }
    for(const x of [350,366,378,390,412,415,436]){
      const y=x===378||x===390?32:40;
      box(c,'#121a37',x,y,2,129-y);
      box(c,x===350||x===415?'#ff5785':'#51dbff',x,y,1,128-y);
    }
    for(let y=42;y<121;y+=12)box(c,'#88ddff99',367,y+1,46);
    box(c,'#334063',380,32,10,4);box(c,'#99faff',380,33,10);
    glow(c,387,38,29,'#32deff62');glow(c,354,39,22,'#ff216651');beacon(c,398,25);
    box(c,'#291c39',345,119,100,24);box(c,'#fc599b',345,119,100);
    for(let x=348;x<444;x+=6)for(let j=122;j<=141;j+=5)box(c,r(5)?'#120e28':'#44c7ce',x,j,4,3);
    // High Victorian City Hall with contrasting masonry, dormers and clock.
    box(c,'#40203b',242,96,119,49);box(c,'#18132e',246,85,110,14);
    for(let j=0;j<13;j++)box(c,'#292348',246-j/3,85+j,110+j*2/3);
    for(let x=249;x<360;x+=11){
      greenArch(c,x,100,13,r(4));greenArch(c,x,119,21,r(3));
      if(x%2){
        for(let j=0;j<10;j++)box(c,'#8b5262',x-j,88+j,j*2+1);
        greenArch(c,x,90,8,true);
      }
    }
    for(const y of [97,115,118,141])box(c,'#e59372',241,y,121);
    const x=309;
    box(c,'#a15a59',x-10,73,22,71);box(c,'#512739',x-8,75,17,69);
    for(let j=0;j<29;j++){
      const w=round(j*.41);
      box(c,'#130e2b',x-w,44+j,w*2+1);box(c,'#735071',x-w,44+j,w);
      box(c,'#ffaf7b',x-w,44+j);box(c,'#678bce',x+w,44+j);
    }
    box(c,'#ffb45f',x,40,1,5);
    for(const y of [73,87,99,116,120])box(c,'#ffc384',x-12,y,25);
    greenClock(c,x,80);
    for(const dx of [-4,4])for(const [y,h] of [[89,8],[102,12],[123,19]])greenArch(c,x+dx,y,h,true);
    glow(c,x,108,26,'#ff85372e');
  }
  function greenTempleStreet(c,r){
    // Harkness rises behind the roofline of Old Campus. The open crown
    // narrows above the belfry, framed by tiers of projecting pinnacles.
    const x=349;
    box(c,'#322443',x-11,66,23,76);
    for(const dx of [-9,-5,-2,2,5,9]){
      const y=dx===-9||dx===9?54:45;
      box(c,'#161125',x+dx-1,y,3,30);
      box(c,dx<0?'#ed947b':'#786ca1',x+dx-1,y,1,30);
      box(c,'#f7be8e',x+dx,y-4,1,6);
    }
    for(const y of [50,62,65,79,82])box(c,'#de927c',x-(y===50?6:12),y,y===50?13:25);
    for(const dx of [-10,-7,6,9]){
      box(c,'#15102e',x+dx,67,3,48);
      box(c,dx>0?'#695d91':'#cd756e',x+dx,67,1,48);
    }
    for(const dx of [-4,4]){
      greenArch(c,x+dx,67,11,true);greenArch(c,x+dx,87,17,false);
      box(c,'#372139',x+dx,70,1,8);
    }
    glow(c,x,69,22,'#ff745336');
    for(let i=230;i<553;i+=19){
      const y=107+r(6);
      box(c,'#34203c',i,y,19,145-y);
      for(let j=0;j<10;j++)box(c,'#1b1836',i+j,y-j,19-2*j);
      box(c,'#986079',i,y,19);box(c,'#37233e',i+2,y-13,3,13);
      for(let j=0;j<3;j++)box(c,r(3)?'#140f27':'#f4985f',i+2+j*6,y+2,3,7);
    }
    // Trinity's single central square tower, battlements and lancets.
    box(c,'#522b40',272,111,63,33);
    for(let j=0;j<20;j++)box(c,'#1b1430',271+j*1.6,111-j,65-j*3.2);
    for(const i of [273,333]){
      box(c,'#48213b',i-2,104,5,40);box(c,'#ffa570',i-1,100,1,42);
    }
    for(const i of [282,324])greenArch(c,i,114,23,true);
    box(c,'#663047',290,78,27,66);box(c,'#2c1935',293,81,21,63);
    for(let i=291;i<317;i+=5)box(c,'#7a3d50',i,74,3,6);
    for(const i of [291,315]){
      box(c,'#4b2841',i-1,70,4,74);box(c,i<303?'#ff9875':'#9673a9',i-1,69,1,75);
      box(c,'#ffb981',i,65,1,6);
    }
    box(c,'#ffcd82',303,62,1,17);box(c,'#ffcd82',300,66,7);
    for(const y of [79,98,117])box(c,'#dc8567',289,y,29);
    for(const i of [299,307]){
      greenArch(c,i,82,14,true);
      for(let j=88;j<95;j+=2)box(c,'#321832',i-2,j,5);
      greenArch(c,i,101,14,true);
    }
    greenArch(c,303,122,22,true);glow(c,303,132,22,'#ff783528');

    // Center's needle spire and four-column portico. United Church, to
    // the right, has a shorter rounded cupola and a projecting entry.
    for(const [i,center] of [[406,true],[508,false]]){
      const bell=center?75:85;
      box(c,'#692e43',i-25,117,51,28);
      for(let j=0;j<14;j++){
        const w=27-2*j;
        box(c,'#321831',i-w,117-j,w*2+1);box(c,'#d59481',i-w,117-j,2);
        box(c,'#8979a4',i+w-1,117-j,2);
      }
      box(c,'#fcbb8f',i-26,117,53,2);
      for(const j of [-19,-9,0,9,19])greenArch(c,i+j,122,19,!!j);
      box(c,'#7b6080',i-10,bell+11,21,100-bell);box(c,'#d69982',i-9,bell+11,16,100-bell);
      greenClock(c,i,bell+18);
      box(c,'#251831',i-7,bell,15,13);
      for(const j of [-7,-3,2,6])box(c,'#ffebba',i+j,bell,2,12);
      if(center){
        for(let j=0;j<33;j++){
          const w=Math.floor(j*j/141);
          box(c,'#ffe7c0',i-w,42+j,2*w+1);box(c,'#917f9b',i+1,42+j,w);
        }
        box(c,'#fea458',i,35,1,8);box(c,'#ffd188',i-3,37,7);
        for(const y of [62,67])box(c,'#dba782',i-5,y,11);
        for(const j of [-20,-7,6,19]){
          box(c,'#a7858d',i+j-1,120,4,23);box(c,'#ffd8a6',i+j-1,120,2,23);
          box(c,'#ffeabe',i+j-2,120,6,2);
        }
        for(let j=0;j<11;j++)box(c,'#a47375',i-22+2*j,115-j,45-4*j);
        box(c,'#ffe7b9',i-23,116,47);
      }else{
        for(let j=0;j<8;j++){
          const w=round(Math.sqrt(64-j*j));
          box(c,'#51335a',i-w,84-j,2*w+1);box(c,'#f1a971',i-w,84-j,2);
        }
        box(c,'#ffce79',i,71,1,7);
        box(c,'#7c556b',i-10,113,21,31);box(c,'#dda385',i-9,113,17,31);
        greenArch(c,i,120,21,true);
        for(const j of [-9,-5,5,9])box(c,'#ffdbb2',i+j,117,1,26);
      }
      for(const y of [bell,bell+11,bell+25])box(c,'#ffe4ad',i-10,y,21);
      box(c,'#ffda9d',i-24,143,49);
      glow(c,i,bell+6,13,'#ffbf666b');glow(c,i,135,28,'#ff7d4a35');
    }
  }
  // Broadside views of the harbor. These are pre-rendered into the district
  // plane so that the actual facade and its broken reflection stay registered.
  function wharfTube(c,x,y,w,color){
    for(let i=0;i<w;i+=7)glow(c,x+i,y,9,color+'6e');
    box(c,color,x,y,w);box(c,'#faffffae',x+1,y,w-2);
  }
  function wharfWire(c,a,b,y,pitch,hue){
    for(let x=a;x<=b;x++){
      const t=(x-a)/(b-a),h=y+pitch*t*(1-t)*4;
      box(c,'#080c21',x,h);
      if(hue&&x%14===2){box(c,hue,x,h+1,2,2);glow(c,x,h+2,6,hue+'8a');}
    }
  }
  // The Marcel's five office floors float above two exposed concrete cores.
  // The fluted, sloping precast panels are part of the silhouette at dusk.
  function wharfMarcel(c,r){
    const x=344,y=54,w=126;
    box(c,'#1f243e',x-17,125,w+26,25);
    box(c,'#837593',x-17,125,w+26,2);
    for(let j=0;j<2;j++)for(let i=0;i<19;i++){
      const a=x-15+8*i,b=129+9*j;
      box(c,'#070f26',a,b,7,8);
      box(c,i===0||i===18?'#215271':r(4)?'#7c4350':'#ffb16e',a+1,b+1,5,5);
      if(i>4&&i<14)box(c,j?'#ffce7c':'#37a4c8',a+1,b+1,5,2);
      box(c,'#89748a',a+6,b,2,10);
    }
    for(const a of [x+13,x+81]){
      box(c,'#11152e',a-2,106,24,20);box(c,'#3d4264',a+3,107,15,18);
      box(c,'#647296',a+3,109,2,16);box(c,'#d46f88',a+17,109,1,16);
      for(let i=0;i<5;i++)box(c,'#1f2942',a+6+2*i,110,1,14);
    }
    // Western edge in shadow. The bottom of the cantilever stays open.
    for(let i=0;i<20;i++){
      const rise=round(i*.28);
      box(c,'#343856',x-20+i,y+5-rise,1,46+rise*2);
      box(c,'#8886a2',x-20+i,y+5-rise);
      if(i%3===0)box(c,'#242944',x-20+i,y+7-rise,1,42+rise*2);
      box(c,'#12152d',x-20+i,y+50+rise,1,3);
    }
    box(c,'#383650',x,y,w,55);box(c,'#998ba1',x,y,w,3);
    box(c,'#d3c4c0',x,y,w);box(c,'#090f25',x,y+54,w,4);
    for(let j=0;j<5;j++)for(let i=0;i<14;i++){
      const a=x+i*9,b=y+4+j*10;
      // Alternate planes face sodium and cold harbor light.
      box(c,'#738098',a,b,9,10);
      for(let k=0;k<4;k++){
        box(c,'#b0a6aa',a+1,b+k,7-k);
        box(c,'#444463',a+6-k,b+9-k,k+2);
      }
      box(c,'#dad1c6',a,b,1,8);
      box(c,'#161c36',a+1,b+2,7,7);box(c,'#080f21',a+2,b+3,5,5);
      const n=r(13);
      if(n>4){
        const col=n>10?'#ffad65':n>7?'#ffdf9d':n>6?'#7ad3e7':'#334567';
        box(c,col,a+2,b+3,5,4);
        box(c,'#13162d',a+5,b+3,1,5);
        if(n>7)glow(c,a+4,b+4,6,col+'7e');
      }
      box(c,'#ac96a8',a+1,b+9,6);
    }
    for(let i=0;i<4;i++)box(c,'#9796ab',x-14+i*4,74,1,18);
    for(let i=0;i<5;i++)box(c,'#202945',x+15+i*19,y-2,15,2);
    box(c,'#252842',x+108,y-12,1,12);beacon(c,x+108,y-12);
    wharfTube(c,x-1,109,w+1,'#6cf4ff');
    wharfTube(c,x+13,127,100,'#ff598d');
    glow(c,x+2,117,22,'#22ceff9c');
    glow(c,x+125,120,19,'#fc498b88');
  }
  // Canal Dock: timber screen walls, metal roof, deep cantilever, tall glass
  // stair lantern and the stone arch salvaged from the old Adee boathouse.
  function wharfBoathouse(c){
    const x=171;
    box(c,'#141730',x,111,146,39);
    for(let i=0;i<2;i++){
      const a=x+6+i*68;
      for(let k=0;k<9;k++){
        box(c,'#243150',a+3*k,108-k,68-5*k);
        box(c,'#182a47',a+4*k,108-k,2);
      }
      box(c,'#85a1bb',a,108,68);box(c,'#050e24',a,109,68,3);
      for(let j=0;j<9;j++){
        const b=a+7*j;
        box(c,'#5e3d44',b,112,6,19);box(c,'#b47858',b,112,2,19);
        if(j%4===1||i===1)box(c,gradient(c,112,128,['#ffc179','#a0574b','#3b3549']),b,112,6,14);
      }
      box(c,'#101328',a,121,63);box(c,'#101328',a,127,63);
      for(let j=0;j<3;j++){
        const b=a+21*j;
        box(c,'#394862',b,134,19,15);box(c,'#060f21',b+1,134,16,15);
        for(let k=0;k<5;k++)box(c,'#36516b',b+2,135+k*3,14);
      }
    }
    const a=226;
    box(c,'#131936',a,90,32,59);box(c,'#bb8650',a+2,93,27,35);
    box(c,gradient(c,94,124,['#ffe29b','#df7448','#6b2c46']),a+3,94,25,34);
    for(let i=0;i<5;i++)box(c,'#3b2c3b',a+3+6*i,93,1,36);
    for(let i=0;i<6;i++)box(c,'#55334a',a,94+6*i,30);
    box(c,'#080f26',a-3,89,38,4);wharfTube(c,a-3,89,38,'#48ecfa');
    box(c,'#ab7b64',a+4,125,22,24);box(c,'#18182c',a+8,134,14,15);
    for(let i=0;i<7;i++)box(c,'#18182c',a+15-i,134-round(Math.sqrt(46-i*i)),2*i+1,9);
    box(c,'#efbb70',a+10,136,10,11);box(c,'#1f1c2e',a+14,134,2,15);
    for(let k=0;k<2;k++)wharfTube(c,x+3+k*90,130,52,'#73dcea');
    for(let i=0;i<14;i++)box(c,'#170e2a',x+3+11*i,146,2,6);
    for(let i=0;i<2;i++)glow(c,a+2+i*27,125,18,'#ff7b458a');
  }
  function port(c,r){
    // From the Long Wharf approach, the port and Q span are on the
    // water side. The concrete hotel is inland of the low boathouse.
    for(const x of [49,147]){
      for(let i=0;i<7;i++)for(const side of sides)
        line(c,'#6bafcf',x,107-i,x+side*(15+i*5),132);
      box(c,'#233768',x-4,98,9,49);box(c,'#8ab6dc',x-3,98,4,38);
      glow(c,x,112,23,'#317cfdaa');beacon(c,x,97);
    }
    box(c,'#141f45',0,132,199,4);wharfTube(c,0,133,197,'#42bdfa');
    for(const [x,s] of [[64,.48],[178,.53],[755,.62]])crane(c,x,148,-1,s);
    wharfMarcel(c,r);wharfBoathouse(c);
    for(const a of [325,473,484,645,685])trees(c,a,151,r);
    const x=548;
    box(c,'#081326',x,92,83,57);box(c,'#334569',x-3,90,87,4);
    for(let i=0;i<20;i++)box(c,'#19364c',x+2+i*4,95,2,52);
    for(const a of [x+2,x+73])box(c,'#42627d',a,94,3,55);
    box(c,'#14213c',x+7,97,68,22);box(c,'#0a1826',x+8,98,65,20);
    c.save();c.translate(x+12,101);c.scale(2,2);word(c,'PIER 7',0,0,'#c1fff9');c.restore();
    wharfTube(c,x,92,83,'#22f8e6');wharfTube(c,x+8,120,65,'#fc4f94');
    box(c,'#090b20',x+18,128,44,21);
    for(let i=0;i<5;i++)box(c,'#213554',x+19,128+i*4,42);
    for(const a of [x+10,x+70]){glow(c,a,127,18,'#ff9846cf');box(c,'#ffdb8e',a-2,126,5,2);}
    crane(c,667,151,1,1.03);
    for(const a of [482,523]){box(c,'#0c122a',a,102,2,48);beacon(c,a,102,'#66f7fc');}
    wharfWire(c,482,523,106,6,'#ff975d');wharfWire(c,523,548,106,2);
    for(let i=0;i<15;i++){
      const a=11+i*57,y=145+r(4);
      box(c,'#080d1d',a,y,55,6);box(c,'#38415b',a,y,54);
      box(c,'#0e1026',a-2,y-4,5,11);
      glow(c,a,y-4,8,'#6bfbea6a');box(c,'#98ffff',a-1,y-4,3);
      if(i%3===2)box(c,'#fb9055',a+9,y+1,17);
    }
    // Moored harbor tug with a high white wheelhouse.
    for(const a of [92,775]){
      box(c,'#0a1027',a-23,145,49,5);box(c,'#bb5357',a-21,149,44,2);
      box(c,'#bdcacc',a-7,137,16,8);box(c,'#183257',a-6,138,14,4);
      box(c,'#d1e5e9',a,127,1,11);box(c,'#d1e5e9',a-3,130,8);
      box(c,'#071427',a+12,135,6,10);beacon(c,a,127);
    }
  }
  // River Street's segmental arches, recessed brick bays and iron sash.
  function wharfBays(c,x,y,n,h,r){
    for(let i=0;i<n;i++){
      const a=x+17*i,k=r(12);
      box(c,'#65343e',a,y,17,h);box(c,'#3e2537',a,y,2,h);
      box(c,'#c2644d',a+2,y,1,h);box(c,'#2c1829',a+4,y+4,12,h-6);
      box(c,'#bc6552',a+5,y+2,10,3);box(c,'#a46059',a+7,y+1,6);
      box(c,'#211631',a+5,y+4,10,h-7);box(c,'#211631',a+7,y+3,6);
      const pane=k>8?'#ffb867':k>5?'#e46843':k>1?'#573048':'#64d9eb';
      box(c,pane,a+6,y+5,8,h-9);box(c,pane,a+8,y+4,4);
      box(c,'#29142b',a+9,y+4,2,h-7);
      for(let b=y+8;b<y+h-4;b+=5)box(c,'#371927',a+5,b,10);
      box(c,'#b96353',a+4,y+h-3,12);
      if(k>7)glow(c,a+9,y+7,10,'#ff632f92');
    }
  }
  function foundry(c,r){
    const steel='#0b1026';
    for(const [x,y] of [[152,64],[372,35],[398,54],[692,72]]){
      // Preserve the art seed for the bays below the moving plume.
      for(let i=0;i<42;i++){r(5);r(16);r(6);}
      box(c,'#532c41',x,y,14,105);box(c,'#261e36',x,y,4,105);
      box(c,'#bd604f',x+11,y,2,105);
      for(let b=y+4;b<112;b+=5)box(c,'#2a183550',x,b,14);
      for(let b=y;b<103;b+=19){
        box(c,steel,x-1,b,16,3);box(c,'#c4786f',x+3,b,12);
      }
      beacon(c,x+7,y-1);
    }
    for(const x of [36,636]){
      for(let i=0;i<6;i++){
        const a=x+i*29;
        for(let k=0;k<16;k++)box(c,'#142343',a+round(k*1.66),111-k,29-round(k*1.66));
        line(c,'#a98689',a,111,a+25,96);box(c,'#66c7d8',a+25,98,2,12);
        box(c,steel,a,112,29,38);box(c,'#344362',a+1,115,27,30);
        for(let j=0;j<4;j++)box(c,j===2?'#d88a50':'#613d46',a+3+6*j,117,5,11);
      }
    }
    // The stacked bays and stepped parapet of the old brewery.
    const bx=537;
    for(let j=0;j<4;j++)wharfBays(c,bx,78+j*18,6,18,r);
    box(c,'#462438',bx-2,70,106,8);box(c,'#d87057',bx-2,70,106);
    for(let i=0;i<7;i++){
      const a=bx+17*i;
      box(c,'#572d3e',a-1,66,5,83);box(c,'#a74c43',a,66,2,83);
      box(c,'#d67559',a-2,65,7,2);
      box(c,steel,a+6,73,9,3);
    }
    wharfTube(c,bx,77,102,'#ff515e');
    // Low rolling mill with the Bigelow works' projecting gabled entrance.
    box(c,'#552f42',197,102,291,49);wharfBays(c,197,108,17,39,r);
    box(c,steel,195,100,295,4);box(c,'#a76663',195,100,295);
    for(let i=0;i<12;i++){
      const a=201+i*24;
      box(c,'#151a31',a,94,12,6);box(c,'#815469',a-2,94,16);
      box(c,'#914355',a+2,96,9);
    }
    const x=293;
    box(c,'#7d3c40',x,90,74,60);box(c,'#382035',x+74,90,7,60);
    for(let i=0;i<=21;i++)box(c,'#8c4342',x+i*1.7,90-i,74-i*3.4);
    for(const d of sides){
      line(c,steel,x+37,67,x+37+d*40,89,3);
      line(c,'#e5855e',x+37,66,x+37+d*40,88);
      const a=x+35+31*d;
      box(c,'#492735',a,89,7,59);box(c,'#ac5645',a,89,3,59);
    }
    box(c,steel,x+26,79,23,7);
    for(let i=0;i<3;i++)box(c,'#f19f68',x+27,80+i*2,21);
    box(c,steel,x-2,90,79,23);
    word(c,'RIVER ST',x+17,92,'#68fcff');
    word(c,'FOUNDRY',x+20,103,'#ffcca3');
    wharfTube(c,x-1,89,77,'#4de5ff');wharfTube(c,x-1,112,77,'#ff386e');
    for(let i=0;i<14;i++)box(c,'#251528',x+16+i,127-round(Math.sqrt(182-i*i)),43-2*i,22+i);
    box(c,gradient(c,124,150,['#76233a','#ff7947','#ffd889']),x+20,125,35,25);
    for(let i=0;i<4;i++)box(c,'#502035',x+20,125+i*3,35);
    for(const a of [x+13,x+56])for(let i=0;i<5;i++)line(c,'#ffb338',a,129+i*5,a+4,126+i*5,2);
    glow(c,x+37,142,30,'#ff803caf');
    for(const a of [184,465,522,659]){
      box(c,steel,a,83,3,67);box(c,steel,a-4,85,11,2);
      beacon(c,a+1,82,'#7cfbff');
    }
    wharfWire(c,184,292,87,13);wharfWire(c,373,465,88,10,'#ff734f');
    wharfWire(c,465,522,84,7);wharfWire(c,465,522,87,9);
    for(const x of [485,511,661,687]){
      box(c,'#56637e',x,117,23,33);box(c,'#1c2441',x+7,117,14,33);
      box(c,'#9895a0',x+2,117,2,33);box(c,'#942f3d',x,122,23,5);
      box(c,steel,x+10,111,6,5);wharfTube(c,x,116,23,'#54eaff');
    }
    for(const y of [139,145]){
      box(c,steel,0,y,840,5);box(c,'#92655b',0,y,840);
      for(let a=1;a<840;a+=31)box(c,'#314060',a,y-1,3,6);
    }
    for(let a=7;a<840;a+=42){
      box(c,steel,a,136,4,17);glow(c,a,137,10,'#ff801fa0');box(c,'#ffcd6c',a,136,4);
    }
  }
  // Tweed's low terminal has a glazed control cab built up from its
  // roof. Reuse this elevation at both the runway and curbside scales.
  function tweedTerminal(c,x,y,s){
    const r=rand(113),iron='#110f2d';
    c.save();c.translate(x,y);c.scale(s,s);
    box(c,iron,-95,-38,190,38);
    for(let i=-92;i<92;i+=22){
      box(c,'#574556',i,-36,22,36);
      box(c,'#968483',i,-36,2,36);
      box(c,'#282338',i+2,-34,20,32);
      for(let j=i+4;j<i+20;j+=5){
        box(c,r(4)?'#80bcbb':'#ffd985',j,-30,4,10);
        box(c,'#375276',j,-17,4,16);
      }
    }
    box(c,iron,-97,-40,194,4);box(c,'#7cebff',-96,-39,191);
    box(c,'#9c7067',-59,-57,118,57);
    box(c,'#503853',-62,-56,6,55);
    for(let i=0;i<360;i++)box(c,r(2)?'#421d363b':'#ffd7ae47',r(114)-57,r(53)-54,3);
    for(const pos of [-56,43])for(let j=0;j<4;j++){
      const a=pos+j*4;
      box(c,'#33213c',a,-54,2,48);box(c,'#ffb97c',a,-54,1,48);
    }
    box(c,iron,-62,-60,124,4);box(c,'#efd2b2',-60,-59,120);
    box(c,'#432736',-41,-55,82,55);
    for(let a=-39;a<39;a+=8){
      box(c,gradient(c,-53,-1,['#316d94','#b5fff5','#478da4','#2a3456','#ffbd71']),a,-53,6,52);
      line(c,'#d5e9ff70',a,-37,a+5,-43);
    }
    for(const j of [-36,-27,-13])box(c,iron,-43,j,86,2);
    box(c,iron,-65,-32,130,14);box(c,'#24355a',-63,-31,126,11);
    glow(c,0,-22,51,'#52eff651');
    word(c,'TWEED NEW HAVEN AIRPORT',-57,-29,'#e5ffff');
    box(c,'#8bfff2',-63,-19,126);box(c,'#fd3d80',-62,-18,124);
    for(let i=-80;i<=80;i+=16){box(c,'#ffbd66',i,-2,10,2);glow(c,i,-2,10,'#f67c4b6b');}
    // Set-back cab, sloped glass, wraparound handrail and radio aerials.
    box(c,iron,-17,-83,34,24);box(c,'#885666',-14,-77,28,17);
    for(let a=-13;a<14;a+=5)box(c,'#321d3b',a,-74,3,12);
    for(let i=0;i<14;i++){
      const a=22-i*.29;
      box(c,iron,-a-2,-94+i,a*2+4);
      box(c,i<9?'#79fdfc':'#5783aa',-a,-94+i,a*2);
    }
    for(const a of [-21,-13,-4,4,13,21])line(c,iron,a,-94,a*.77,-81,2);
    box(c,iron,-26,-98,52,4);box(c,'#ff9eaf',-25,-96,50);
    box(c,iron,-24,-80,48,4);box(c,'#60e7fe',-23,-78,46);
    for(let a=-24;a<=24;a+=4)box(c,iron,a,-85,1,7);
    box(c,iron,-24,-85,49);box(c,iron,-14,-101,28,4);
    for(const [a,h] of [[-17,7],[-5,15],[7,10],[12,5]])box(c,iron,a,-99-h,1,h+3);
    glow(c,0,-87,37,'#1de0ff68');beacon(c,-5,-115);
    box(c,'#9ba4bc',-78,-81,1,42);
    for(let i=0;i<6;i++)box(c,i%2?'#d23a5a':'#ffc29f',-77,-80+2*i,20-i,2);
    box(c,'#121c49',-77,-80,9,7);beacon(c,-78,-82);
    c.restore();
  }
  function airfield(c,street){
    const steel='#091327';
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
    if(!street)tweedTerminal(c,391,149,1);
    // A windsock and perimeter beacons anchor the runway edge.
    box(c,steel,580,85,2,64);beacon(c,581,84);
    for(let j=0;j<6;j++)box(c,j%2?'#ecdaba':'#d86447',583+4*j,86+j,4,8-j);
    for(let i=0;i<840;i+=17){glow(c,i,149,6,'#6ebdff72');box(c,'#b9efff',i,148,2);}
  }
  function nhShop(c,x,w,r,label,awning=false){
    const top=82+r(14),neon=awning?'#ff8eaa':'#67f3ff';
    nhBricks(c,x,top,w,149-top,r,awning?'#5b3241':'#49304c');
    nhCornice(c,x,top,w);
    if(!awning)nhTv(c,x+11,top-4);
    for(let j=top+5;j<104;j+=14){
      for(let i=7;i<w-6;i+=12)nhLight(c,x+i,j,r);
    }
    box(c,'#17142d',x,113,w,36);
    for(let i=4;i<w-13;i+=13){
      box(c,awning?'#f7a061':'#6ebdd0',x+i,130,11,15);
      for(let j=0;j<9;j++)box(c,'#351736ae',x+i+r(10),138+r(6),2,5);
      box(c,'#261732',x+i,134,11);
    }
    if(awning){
      for(let j=0;j<w;j+=4)box(c,j%8?'#ffbe92':'#be3252',x+j,124,4,7);
    }else{
      box(c,'#ce508d',x,124,w,4);box(c,'#ff99be',x,124,w);
    }
    glow(c,x+w/2,119,26,neon+'50');
    word(c,label,x+round((w-label.length*5)/2),115,neon);
  }
  function neighborhood(c,to,r){
    const waldo=to==='waldo',cherry=to==='wooster',row=to==='home';
    for(let x=0;x<840;x+=24)trees(c,x,146,r);
    if(waldo){
      for(const x of [4,58,202,271,515,572,736,796])houses(c,x,147,r,'suburbs');
      nhShop(c,109,77,r,'RADIO TV');
      nhShop(c,445,62,r,'VIDEO');
      nhShop(c,633,87,r,'MARKET');
      houses(c,346,146,r,'waldo');
    }else if(cherry){
      for(const x of [7,65,117,236,296,420,480,602,657,717,778])houses(c,x,148,r,to);
      nhShop(c,169,60,r,'BAKERY',true);
      nhShop(c,351,64,r,'APIZZA',true);
      nhShop(c,532,64,r,'CAFFE',true);
    }else{
      for(let x=0;x<840;x+=row?46:70){
        houses(c,!row&&x===350?x-22:x,148-r(3),r,to);
        if(!row)trees(c,x+(x===280?42:58),150,r);
      }
    }
    box(c,'#080f21',0,149,840,5);box(c,'#77617a',0,148,840);
    for(let x=0;x<840;x+=5)box(c,'#080e1c',x,144,2,6);
    box(c,'#171c2a',0,145,840);
    for(const x of cherry?[4,59,111,159,238,285,338,441,513,601,656,707,766,817]:Array.from({length:10},(_,j)=>4+j*89)){
      if(waldo&&x>320&&x<500)continue;
      if(cherry){
        const h=115+r(12);
        box(c,'#17132b',x,h,3,153-h);
        for(const side of sides)line(c,'#16142d',x,h+14,x+9*side,h,2);
        for(const [dx,dy] of [[-8,0],[7,2],[0,-7]]){
          const cx=x+dx,cy=h+dy;
          for(let j=-7;j<=7;j++){
            const half=round(Math.sqrt(55-j*j))+r(3);
            box(c,j<-2?'#a2436a':j<2?'#773059':'#421f44',cx-half,cy+j,2*half);
            for(let k=0;k<4;k++)box(c,j<-3?'#ffacc7':j<2?'#e66997':'#93436f',cx-half+r(half*2),cy+j,r(3)+1);
          }
        }
        for(let j=0;j<12;j++)box(c,'#ec749f',x-16+r(32),h+8+r(15),2);
      }else trees(c,x,153,r);
    }
    const stride=cherry?120:waldo?130:154;
    for(let x=cherry?-6:waldo?-76:4;x<840;x+=stride){
      const y=111+r(7),pole=waldo||row;
      box(c,'#080f21',x,pole?77:cherry?95:y,3,pole?75:cherry?57:152-y);
      box(c,'#697494',x,y,1,151-y);
      line(c,'#16142e',x,y+3,x+7,y-4,2);box(c,'#101626',x+7,y-4,7,3);
      glow(c,x+10,y,20,'#fa773db2');box(c,'#ffde91',x+8,y-1,5,2);
      if(pole){
        box(c,'#13142b',x-6,81,16,2);box(c,'#231b34',x-5,88,6,10);
        box(c,'#716582',x-5,89,1,8);
        for(const offset of [-4,6])box(c,'#18142a',x+offset,78,2,4);
      }
      if(pole||cherry)for(let i=0;i<stride;i++){
        const sag=Math.sin(Math.PI*i/stride),sy=round((cherry?95:79)+sag*10);
        box(c,'#101329',x+i,sy);
        if(pole)box(c,'#11112aab',x+i,sy+4+4*sag);
        if(cherry&&i%9===4){glow(c,x+i,sy,6,'#fb9d6899');box(c,'#ffdfac',x+i,sy+1,2,2);}
      }
    }
  }
  function foreground(to,theme,approach){
    return sheet(840,184,c=>{
      const r=rand(261);
      if(to==='longwharf')port(c,r);
      else if(to==='industrial')foundry(c,r);
      else if(to==='airport')airfield(c,approach==='street');
      else if(to==='downtown')downtownGreen(c,r,approach);
      else neighborhood(c,to,r);
    });
  }
  // Keep broad broken reflections at the waterfront. Inland, the reflected
  // lights end at a curb, runway edge or a planted retaining wall.
  function reflection(to,theme,backdrop,roofs,landmark){
    const r=rand(784),portside=to==='longwharf'||to==='industrial',airport=to==='airport';
    const front=sheet(840,160,c=>{c.drawImage(backdrop,0,0);c.drawImage(roofs,0,0);c.drawImage(landmark,0,0);});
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
      if(portside)return;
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
    const text={longwharf:'BAIT SHOP',industrial:'DEPOT 9',downtown:'CHAPEL ST',airport:'TWEED HVN',
      suburbs:'WHITNEY AV',home:'APT 4B',wooster:'APIZZA',waldo:'GRAND AVE'}[to]||'NEW HAVEN';
    return sheet(132,112,c=>{
      const neon=theme[3];
      box(c,'#081224',57,29,15,83);box(c,'#284866',65,29,5,83);
      for(let x=0;x<120;x+=30)line(c,'#0d182d',5+x,30,63,63,3);
      box(c,'#071121',1,1,130,41);box(c,neon,3,3,126,35);box(c,'#161439',5,5,122,31);
      box(c,gradient(c,4,36,['#0b1737','#42183e']),5,5,122,31);
      for(let i=0;i<6;i++)box(c,'#ff4b9988',6,6+4*i,12-i*2,2);
      for(let i=0;i<6;i++)box(c,'#50faff88',113+i*2,33-4*i,12-i*2,2);
      for(let i=0;i<13;i++)box(c,'#090c2169',6,6+2*i,120);
      box(c,'#fe4185',5,36,62,2);box(c,'#83effe',67,36,60,2);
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
      band(-1.8,1.8,gradient(c,0,rows,['#8b749c','#32315a','#201f40','#111126','#13152f']));
      for(const side of sides){
        const edge=(n,half,color)=>band(side*n-half,side*n+half,color);
        edge(1.53,.017,side>0?'#adc8d8':'#e4ac5d');
        edge(1.65,.07,'#070e1e');
        edge(1.975,.205,'#17253d');
        edge(2.18,.036,'#455979');
        edge(2.18,.014,side<0?'#ff789e':'#79e5f8');
        edge(1.41,.105,side<0?'#fa37841d':'#20deff19');
        edge(1.47,.012,side<0?'#e75c962b':'#55ebf832');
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
  // Wooster Street's ironwork has a repeating elm motif. Project the
  // gateway in lane space so it passes over the car at driving speed.
  function woosterGate(){
    return sheet(440,283,c=>{
      const bronze='#39213c',iron='#0c0a21',r=rand(201);
      function elm(x,y,s){
        c.save();c.translate(x,y);c.scale(s,s);
        for(const dir of sides){
          line(c,'#a8ffd3',0,0,dir*8,-9,2);
          line(c,'#68cfaa',dir*3,-3,dir*3,-10);
          line(c,'#68cfaa',dir*6,-6,dir*9,-6);
        }
        box(c,'#fff2bb',0,-13,2,17);line(c,'#e4ffd5',-4,-13,5,-13);
        c.restore();
      }
      const shoulder=x=>47+68*((x-220)/192)**2;
      for(let i=28;i<412;i++){
        const y=shoulder(i);
        for(const j of [0,22]){
          box(c,iron,i,y+j-4,1,9);box(c,bronze,i,y+j-3,1,7);
          box(c,j?'#0ada89':'#ff2b4f',i,y+j-2,1,5);
          box(c,j?'#d1fff0':'#ffddc5',i,y+j-1,1,2);
        }
        if(i%24===4){
          glow(c,i,y,22,'#ff224249');glow(c,i,y+23,22,'#18ff9b46');
          box(c,bronze,i,y,3,23);elm(i+12,shoulder(i+12)+16,1);
        }
      }
      for(const x of [26,414]){
        box(c,iron,x-16,90,32,193);
        for(let i=0;i<27;i++){
          for(let j=0;j<3;j++){
            box(c,['#873745','#662947','#934248','#6e2942'][r(4)],x-14+j*10,94+7*i,9,6);
          }
        }
        box(c,'#0d092b84',x-15,94,7,188);box(c,'#ffad88',x+13,93,2,190);
        for(const y of [85,92,128,255,264]){
          box(c,iron,x-20,y,40,7);box(c,'#815265',x-19,y,38,4);
          box(c,y===128?'#67ffd2':'#ff936e',x-18,y,36,2);
        }
        box(c,'#090c21',x-10,150,21,54);box(c,'#c08458',x-8,152,17,50);
        box(c,'#412733',x-7,153,15,48);
        for(let k=0;k<12;k++)box(c,'#a8734e',x-5,158+k*3,11);
        box(c,bronze,x-9,65,18,20);box(c,'#ffeab2',x-6,67,12,15);
        glow(c,x,75,39,'#ff883baf');
        for(let i=0;i<10;i++)box(c,iron,x-i,55+i,2*i+2);
      }
      glow(c,220,43,68,'#ff1b4d6e');
      for(const [radius,color] of [[39,iron],[36,'#ff2b53'],[34,'#ffe7ba'],[33,bronze],[30,'#63ffbf'],[28,'#091b2b']]){
        for(let i=-radius;i<=radius;i++){
          const w=Math.sqrt(radius*radius-i*i);
          box(c,color,220-w,43+i,w*2+1);
        }
      }
      elm(220,56,2.35);glow(c,220,47,33,'#02ff8c52');
    });
  }
  // A few close buildings on the inland streets give the driver a sense
  // of scale. Keep the view ahead open, especially at the bridges.
  // Pedestrians keep to the sidewalk. Pair each walk cycle with a little
  // reflected light at the feet and carry the umbrella with the shoulder.
  let walkers;
  function walkCycle(){
    if(walkers)return walkers;
    walkers=['#dd466f','#2aa9bd','#de9855','#6969c8'].map((coat,i)=>
      Array.from({length:6},(_,frame)=>sheet(42,70,c=>{
        const p=Math.sin(frame*Math.PI/3),h=round(Math.abs(p)*1.3);
        const outline='#0b0a22',rim=i%2?'#ff9abd':'#63fbf2';
        box(c,'#060b1cbf',5,62,32,3);
        for(const s of sides){
          const foot=round(19+8*p*s),knee=round(18+p*s*4),y=round(59-Math.max(0,Math.cos(frame*Math.PI/3)*s)*3);
          line(c,outline,18+s*2,40+h,knee,51,4);line(c,outline,knee,51,foot,y,4);
          box(c,'#27334d',foot,y,7,3);box(c,rim,foot+1,y+3,5);
        }
        c.save();c.translate(0,h);
        box(c,outline,14,18,12,14);box(c,'#e3a07a',21,20,5,8);box(c,'#ffd297',25,23,2,3);
        box(c,outline,14,16,12,6);box(c,outline,13,19,6,9);
        box(c,rim,15,16,9);box(c,coat,12,28,15,17);box(c,'#15142e',11,29,8,15);
        box(c,outline,11,43,17,3);box(c,rim,11,28,12,2);
        line(c,coat,18,29,21,38,4);line(c,coat,22,38,28,34,3);
        box(c,'#ffbd85',28,34,3,3);
        if(i===0||i===3){
          box(c,'#84607b',28,9,1,26);box(c,outline,22,1,2,4);
          for(let j=0;j<13;j++){
            const w=round(Math.sqrt(1-((j-12)/12)**2)*19);
            box(c,j<3?rim:coat,22-w,3+j,w*2);
            box(c,'#21173584',22-w,3+j,w*.75);
          }
          box(c,rim,4,15,35);
        }else{
          box(c,'#131b38',27,30,6,6);box(c,'#8effff',28,30,3,4);
          glow(c,28,30,11,'#5effff8d');
          box(c,'#44314a',9,32,7,11);box(c,rim,9,33,2,8);
        }
        c.restore();
      })));
    return walkers;
  }
  function footTraffic(c,to,project,xAt,yAt,m,t,width,remaining,opacity){
    const people=walkCycle();
    for(const dir of sides){
      // Space groups in street coordinates so a lane change can't move
      // them across the curb. Walk direction and speed vary by block.
      const spacing=to==='downtown'||to==='wooster'?24:39;
      const road=m+t*dir*1.05+dir*6+spacing;
      const block=Math.floor(road/spacing);
      const offset=road-block*spacing;
      for(let k=1;k>=0;k--){
        const d=spacing*(k+1)-offset-6;
        if(d< -5||d>40||d>remaining-25)continue;
        const variant=((block+k+(dir===1?2:0))%4+4)%4;
        const z=project(d),u=width*z,x=xAt(z,dir*(2.34+.12*Math.sin(d*.1))),y=yAt(z);
        const alpha=opacity*ease((40-d)/14)*ease((remaining-d-25)/10);
        if(x< -22*u||x>W+22*u)continue;
        c.save();c.translate(round(x),round(y));c.scale(dir,1);
        c.globalAlpha=alpha;
        const idx=Math.floor(t*(6.4+variant*.3)+variant)%6;
        c.drawImage(people[variant][idx],-round(21*u),-round(64*u),round(42*u),round(70*u));
        c.globalAlpha*=.28;
        for(let j=0;j<4;j++)box(c,variant%2?'#54f6ff':'#ff6698',-7*u+j,round(u*j*3),round(9*u));
        c.restore();
      }
    }
  }
  // A few petals catch the light near the lens. The tree line stays out
  // of the driver's sightline and the particles never cover the lane arrows.
  function petals(c,t,meters,framing,offset){
    for(let i=0;i<34;i++){
      const a=i*4.71,p=(i*.671+meters*.012+t*.084)%1;
      const dir=i%2?1:-1;
      const x=320+dir*framing*(126+p*237+Math.sin(a+t*.79)*63);
      const y=offset+38+((i*67+t*(14+i%7))%142)+p*p*107+9*Math.cos(a+p*7);
      const color=i%3?'#ff94bcbd':'#ffd4d7ce';
      box(c,color,x,y,1+round(p*3),1+p);
      if(p>.63)box(c,'#f647858f',x+1,y+Math.sin(a+t*3)*2,2);
    }
  }
  function streetCorners(to){
    const chapel=to==='downtown',square=to==='wooster';
    if(!chapel&&!square&&!['home','waldo','suburbs'].includes(to))return;
    const r=rand(2014);
    return [0,1,2,3,4,5].map(i=>sheet(154,160,c=>{
      if(chapel||square){
        storefront(c,18,157,116,(square?['BAKERY','CAFFE','APIZZA','GROCERY','PASTRY','ESPRESSO']:['VIDEO','RECORDS','ARCADE','RADIO TV','PHONES','THEATER'])[i],
          !square&&i%2===0?'#61fff1':'#ff90aa',r,square);
      }else{
        c.save();c.translate(15,157);c.scale(2.2,2.2);houses(c,0,0,r,to==='waldo'?'suburbs':to);c.restore();
      }
    }));
  }
  // Draw the receding side wall between the near and far corners of
  // the block. Perspective comes from the same projection as the curb.
  function shopDepth(c,side,z,v,xAt,yAt,width,square){
    const x=xAt(z,side*3.12),xx=xAt(v,side*3.12);
    const y=yAt(z),yy=yAt(v);
    const height=square?268:350;
    const neon=side<0?'#34e6ef':'#ff4c90';
    function band(top,bottom,color,a=0,b=1){
      c.fillStyle=color;c.beginPath();
      for(const [u,h] of [[a,top],[b,top],[b,bottom],[a,bottom]]){
        c.lineTo(round(x+(xx-x)*u),round(y+(yy-y)*u-(z+(v-z)*u)*h*width));
      }
      c.closePath();c.fill();
    }
    band(height,0,'#140f25');band(height-9,146,square?'#402038':'#2b1730');
    band(height-10,height-15,neon);band(140,136,neon);
    for(let f=0;f<(square?1:2);f++){
      for(let j=0;j<6;j++){
        const a=j/6;
        band(229+f*80,172+f*80,'#0b0c20',a+.02,a+.13);
        band(215+f*80,178+f*80,(f+j)%3?'#573456':'#c9775e',a+.04,a+.11);
      }
    }
    for(let j=0;j<8;j++)band(80,10,side<0?'#115275':'#693353',j/8,(j+.7)/8);
    band(91,88,neon);band(17,13,'#ea8a69');
  }
  function corners(c,cards,project,xAt,yAt,odometer,width,remaining,opacity,to){
    for(const side of sides){
      const d=20+side*8-odometer%37;
      for(let k=1;k>=0;k--){
        const away=d+k*37;
        if(away< -5||away>remaining-35||away>49)continue;
        const z=project(away),scale=z*width,x=xAt(z,side*4.28);
        const w=round(394*scale),h=round(410*scale);
        c.globalAlpha=opacity*ease((49-away)/17)*ease((remaining-away-35)/18)*ease((away+5)/5);
        if(to==='wooster'||to==='downtown')shopDepth(c,side,z,project(away+12),xAt,yAt,width,to==='wooster');
        if(x+w*.5<0||x-w*.5>W)continue;
        c.imageSmoothingEnabled=z<.52;
        const block=(Math.floor(odometer/37)+k)%3;
        c.drawImage(cards[block*2+(side<0?0:1)],round(x-w*.5),round(yAt(z))-h,w,h);
      }
    }
    c.imageSmoothingEnabled=false;c.globalAlpha=1;
  }
  // The rail cut and local traffic run behind the highway deck. Lighting,
  // glass, passengers and broken reflections are baked once at pixel scale.
  function urbanSprite(w,h,paint){
    const art=sheet(w,h,paint);
    return sheet(w,h+9,c=>{
      c.drawImage(art,0,0);
      for(let j=0;j<9;j++){
        c.globalAlpha=(10-j)*.028;
        c.drawImage(art,0,Math.max(0,h-2-j),w,1,(j*7)%5-2,h+j,w,1);
      }
    });
  }
  function urbanHeadlight(c,x,y,n){
    for(let i=0;i<5;i++)box(c,'#ffdd9b16',x,y-i*.5,n*(5-i)/5,2+i);
    glow(c,x,y,n*.58,'#ffc55c88');box(c,'#fff8cc',x-2,y,4,2);
  }
  function urbanTrain(){
    const r=rand(167),dark='#11132c';
    return urbanSprite(436,29,c=>{
      for(let car=0;car<4;car++){
        const a=18+car*95;
        box(c,dark,a-2,14,96,11);
        for(const x of [a+6,a+73]){
          box(c,dark,x,25,14,4);
          box(c,'#55546d',x+2,26,3,2);box(c,'#53536c',x+10,26,3,2);
        }
        box(c,dark,a+23,25,45,2);
        box(c,'#1f223c',a+10,10,67,2);
        for(let j=0;j<6;j++)box(c,'#63516a',a+14+j*6,10,4);
        if(car%2===0){
          line(c,dark,a+68,10,a+60,6);line(c,'#83728a',a+60,6,a+70,2);
          box(c,dark,a+66,2,10);box(c,'#47e2ff',a+70,1,2);
        }
        // Fluted stainless cars with a red window band and paired doors.
        box(c,'#636887',a,13,92,12);box(c,'#b6bfd4',a+2,12,88);
        box(c,'#ab304b',a,14,92,8);box(c,'#ff7c88',a+1,13,90);
        box(c,'#a7becd',a,22,92);box(c,'#273252',a,24,92);
        box(c,'#192038',a+3,15,86,6);
        for(let i=0;i<11;i++){
          const x=a+13+i*6;
          box(c,r(5)?'#ffcd7e':'#76ccd8',x,16,5,4);
          box(c,'#fff2ce',x,16,5);
          if(r(3)){
            const p=x+r(3)+1;
            box(c,'#4f3960',p,18,2,2);box(c,'#35243d',p-1,19,4);
          }
        }
        for(const x of [a+5,a+80]){
          box(c,'#8f98b4',x,14,7,11);box(c,'#343453',x+3,14,1,11);
          for(const dx of [1,4])box(c,'#172942',x+dx,16,2,4);
          box(c,'#6ffaf5',x+1,23,5);
        }
        for(const dx of [2,89])box(c,'#8fc6ed',a+dx,16,1,4);
        if(car===3){
          box(c,'#6c203e',a+91,15,2,9);
          box(c,dark,a+93,20,1,5);urbanHeadlight(c,a+93,21,27);
        }
      }
      beacon(c,18,20,'#ec376e');glow(c,20,24,15,'#ee306752');
    });
  }
  function urbanTransit(kind){
    const bus=kind===0,taxi=kind===1,w=bus?60:taxi?25:30,dark='#090c20';
    return urbanSprite(w+42,24,c=>{
      c.translate(15,0);
      box(c,'#070a1ed8',-2,22,w+5,2);
      if(bus){
        // High-floor city bus with a split folding door and amber route box.
        box(c,dark,1,6,57,15);box(c,'#6d8fb3',4,5,50);
        box(c,'#c1d6df',1,7,57,2);box(c,'#15152b',2,9,55,7);
        for(let i=0;i<8;i++){
          const x=3+i*6;
          box(c,i%3?'#f2a953':'#90cecc',x,10,5,5);box(c,'#ffe5ac',x,10,5);
          box(c,'#423350',x+1+(i%2),12,2,3);box(c,dark,x,14,4);
        }
        box(c,'#a5bece',1,16,57,5);box(c,'#265584',1,18,58,3);
        box(c,'#35e9de',2,18,55);
        for(let j=0;j<3;j++)line(c,'#e27c58',8+4*j,20,12+4*j,16);
        for(const x of [28,49]){
          box(c,dark,x,9,6,12);box(c,'#587090',x+1,10,2,9);box(c,'#487296',x+4,10,1,9);
        }
        box(c,dark,40,7,15,3);for(let j=0;j<6;j++)box(c,'#ffcd64',41+j*2,8,1+j%2);
        box(c,'#64c9ef',55,11,2,4);box(c,'#12192a',58,12,2,3);
      }else{
        const paint=taxi?'#e19c45':'#505584';
        box(c,dark,1,16,w-2,6);box(c,paint,1,17,w-2,3);
        box(c,'#97a7c4',5,12,w-13,1);
        box(c,'#121527',4,13,w-10,4);box(c,'#457397',6,13,5,3);
        box(c,'#74a4b0',13,13,3,3);line(c,'#89b4da',16,13,19,16);
        box(c,'#ffc172',14,15);box(c,'#e1d3ce',w-6,16,5);
        if(taxi){
          box(c,'#ffffba',9,10,5,2);glow(c,11,11,7,'#ffd9536f');
          for(let j=2;j<w-2;j+=2)box(c,dark,j,18);
        }else box(c,'#76bfc9',2,13,3,3);
      }
      for(const x of [bus?12:5,w-(bus?16:7)]){
        box(c,dark,x-2,19,5,5);box(c,'#535777',x-1,20,3,3);box(c,'#13162d',x,21);
      }
      box(c,'#ff3249',0,18,2,2);glow(c,1,19,10,'#ff1e5d96');
      urbanHeadlight(c,w-1,18,bus?22:17);
      glow(c,w,23,7,'#fba35b4d');
    });
  }
  function urbanTrack(){
    return sheet(840,36,c=>{
      // Catenary and a pair of steel rails on a shallow stone bed.
      box(c,'#11122ac9',0,27,840,6);box(c,'#6f6589',0,28,840);
      box(c,'#4d526d',0,32,840);box(c,'#15112cbe',0,1,840);
      for(let i=0;i<840;i+=7)box(c,'#38415b',i,29,2,3);
      for(let a=28;a<840;a+=136){
        box(c,'#11132e',a,0,2,29);box(c,'#817087',a,3,1,23);
        box(c,'#13152f',a-3,0,9);line(c,'#212137',a,7,a+9,1);
        glow(c,a+4,29,7,'#48bdff54');box(c,'#9be3f9',a+2,29,5);
      }
    });
  }
  const urbanCache={};
  function urbanKit(to){
    if(!['downtown','home','waldo','suburbs','wooster'].includes(to))return null;
    if(!urbanCache.bus){
      urbanCache.bus=urbanTransit(0);urbanCache.cab=urbanTransit(1);urbanCache.wagon=urbanTransit(2);
      urbanCache.pool=sheet(48,16,c=>{glow(c,24,8,18,'#83faff72');box(c,'#ccffffad',14,8,19);});
    }
    if((to==='downtown'||to==='wooster')&&!urbanCache.train){
      urbanCache.train=urbanTrain();urbanCache.track=urbanTrack();
    }
    return urbanCache;
  }
  function urbanLife(c,place,t){
    const kit=place.urbanKit;
    if(!kit)return;
    const id=place.to;
    const rail=id==='wooster'||(id==='downtown'&&place.approach!=='home'&&place.approach!=='suburbs');
    c.save();
    if(rail){
      // The deck in front masks the center of the rail cut. A spill from
      // the leading cab travels across the wet rail ahead of the consist.
      c.save();
      if(id==='downtown'){c.translate(840,0);c.scale(-1,1);}
      const lead=round((t*90+(id==='downtown'?650:270))%1260);
      c.drawImage(kit.track,0,141);c.drawImage(kit.train,lead-396,140);
      c.drawImage(kit.pool,lead-21,161);
      c.restore();
    }
    // Two separate lanes sit at the far and near edges of the cross street.
    const shift={downtown:96,wooster:313,waldo:534,suburbs:194,home:708}[id];
    if(!rail){
      c.save();c.translate(840,0);c.scale(-1,1);
      c.drawImage(kit.bus,round((t*44+shift+15)%1050)-100,146);
      c.drawImage(kit.wagon,round((t*44+shift+560)%1050)-80,146);
      c.restore();
    }
    const x=round((t*64+shift)%1090);
    c.drawImage(kit.cab,x-70,161);
    c.drawImage(rail?kit.bus:kit.wagon,(x+506)%1090-100,161);
    c.restore();
  }
  // River Street and the harbor share a tide, but the traffic and the
  // height of the waterline differ. All sprite work happens on district entry.
  function motionHarborKit(to){
    if(to!=='longwharf'&&to!=='industrial')return null;
    const iron='#090e23',rim='#627595',r=rand(620);
    const lamp=sheet(22,22,c=>{
      glow(c,11,11,11,'#ff434ab9');box(c,'#ff533d',9,10,5,2);box(c,'#ffe2a1',10,10,3);
    });
    if(to==='industrial'){
      // Soft-edged, pixel-stepped wisps with a warm underside where the
      // mill lights catch them. Variants prevent identical adjacent plumes.
      const steam=sheet(144,18,c=>{
        for(let n=0;n<6;n++){
          const x=n*24+12;
          for(let k=0;k<24;k++){
            const y=r(12),width=10-Math.abs(y-6);
            box(c,k%3?'#ada6d82c':'#c991a22c',x-width+r(width),y+3,width+r(3),1+r(3));
          }
          for(let i=0;i<5;i++)box(c,'#e7c7da34',x-7+r(9),4+r(4),4+r(4));
        }
      });
      // A switcher and three ribbed containers creep along the quay.
      const freight=sheet(222,28,c=>{
        for(let i=0;i<3;i++){
          const x=i*53,wall=['#8a3047','#186279','#be573c'][i];
          box(c,iron,x,7,50,17);box(c,wall,x+1,8,48,13);
          box(c,'#fea085',x+1,8,48);
          for(let j=3;j<47;j+=3){box(c,'#120d2b88',x+j,10,2,11);box(c,'#ede9d127',x+j+2,10,1,10);}
          box(c,'#fbdaac',x+5,11,8,3);box(c,iron,x+5,12,6);
          for(let k=0;k<2;k++)box(c,'#dcd6bb',x+41+k*4,9,1,12);
        }
        box(c,iron,159,10,51,14);box(c,'#1c4056',160,11,48,9);
        for(let i=0;i<5;i++)box(c,iron,163+i*4,12,2,6);
        box(c,iron,166,6,4,4);box(c,iron,176,7,5,3);
        box(c,iron,185,3,16,16);box(c,iron,183,2,20,2);
        box(c,'#fdb451',184,3,18);
        box(c,'#ffe399',187,5,12,6);box(c,iron,192,5,2,6);
        box(c,'#e88942',159,17,50,2);
        box(c,'#fff2c5',208,11,2,2);glow(c,210,12,11,'#ffaf4ecd');
        box(c,iron,2,21,208,3);
        for(let x=4;x<210;x+=53){
          for(const dx of [0,34]){
            box(c,iron,x+dx,23,11,4);box(c,rim,x+dx,24,9);
          }
          box(c,'#ffb270',x,21,3);
        }
        beacon(c,3,18);
      });
      const stacks=[[159,64],[379,35],[405,54],[699,72]];
      return {lamp,steam,stacks,freight};
    }
    const tug=sheet(87,47,c=>{
      // Tiered wheelhouse, starboard lamp, tow mast, low open work deck.
      box(c,iron,39,5,2,12);box(c,rim,39,6,1,10);
      box(c,iron,34,9,14,2);box(c,'#ccdcdd',35,9,12);
      box(c,iron,46,11,1,6);box(c,iron,51,6,1,12);
      box(c,'#ffe9b2',39,4,2,2);glow(c,39,5,5,'#ffcf756f');
      for(const x of [21,27]){
        box(c,iron,x,20,5,15);box(c,'#ad4144',x+1,21,4,9);
        box(c,'#ff9c58',x+1,23,4,2);box(c,iron,x-1,19,7,2);
      }
      box(c,iron,34,16,26,18);box(c,'#fff4c9',32,15,30,2);
      box(c,iron,32,17,30,2);box(c,'#9bb7cb',35,18,24,13);
      for(let i=0;i<4;i++){
        const x=36+i*6;
        box(c,iron,x,18,5,6);box(c,i<2?'#67e7f1':'#ffc867',x,19,4,4);
        box(c,'#fff6c7',x,19,3);
      }
      glow(c,53,21,11,'#ff915164');
      box(c,iron,30,25,33,2);box(c,'#cc5950',32,27,29,8);
      box(c,'#ffb96d',32,27,29,1);box(c,iron,36,28,5,6);
      for(let x=44;x<59;x+=5)box(c,iron,x,29,3,3);
      box(c,'#4effa9',59,24,3,2);glow(c,61,24,8,'#25f5aeac');
      for(const x of [6,11,16,64,69,74])box(c,rim,x,30,1,6);
      box(c,rim,6,30,11);box(c,rim,64,30,11);
      box(c,iron,11,30,5,5);box(c,iron,9,30,9,2);
      // A high flared bow, vermilion boot stripe and hanging tire fenders.
      box(c,iron,4,34,68,7);box(c,rim,5,34,57);
      for(let i=0;i<16;i++)box(c,iron,62+i,34-(i>>2),1,7+(i>>2)-Math.max(i-11,0));
      line(c,'#c1a9a6',62,34,76,31);
      for(let i=0;i<5;i++)box(c,i<2?'#af3945':'#48183a',5+i,41+i,68-2*i);
      for(const x of [9,25,45,62]){
        box(c,iron,x,36,6,7);box(c,'#425875',x+1,36,4);
        box(c,'#661e36',x+2,39,2,2);
      }
      box(c,'#fff1c2',5,32,2,2);glow(c,6,33,7,'#ffb3418a');
      box(c,'#a2fffb',71,30,3,2);glow(c,73,31,11,'#57ecff9d');
      box(c,'#91fff6',10,45,57);
    });
    const wake=sheet(146,20,c=>{
      for(let j=0;j<105;j++){
        const x=r(137),spread=2+round((1-x/137)*8);
        const y=10+r(spread*2)-spread;
        box(c,j%4?'#72ceff58':'#9cfbf6a5',x,y,2+r(7));
      }
      box(c,gradient(c,0,20,['#05142c00','#05142c6b','#05142c00']),0,0,146,20);
    });
    return {lamp,tug,wake};
  }
  function harborDistant(c,place,t){
    const kit=place.harborKit;
    if(!kit?.steam)return;
    const alpha=c.globalAlpha;
    for(const [x,y] of kit.stacks){
      for(let i=0;i<10;i++){
        const u=(t*.21+i*.1+x*.009)%1;
        const a=x+67*u*u+u*8,b=y-3-46*u+Math.sin(u*12+t*1.2+x)*u*5;
        const w=12+round(u*32),h=10+round(u*14);
        c.globalAlpha=alpha*.87*(1-u)*Math.min(1,u*18);
        c.drawImage(kit.steam,((i+x)%6)*24,0,24,18,round(a-w/2),round(b-h/2),w,h);
      }
    }
    c.globalAlpha=alpha;
  }
  function harborLife(c,place,t){
    const kit=place.harborKit;
    if(!kit)return;
    const alpha=c.globalAlpha;
    if(kit.freight){
      const x=round((t*28+268)%1100)-230;
      c.drawImage(kit.freight,x,119);
      // Keep the wheels behind the near lip of the quayside tracks.
      box(c,'#110e23',Math.max(0,x+2),145,Math.max(0,Math.min(208,838-x,210+x)),2);
      for(let i=0;i<5;i++){
        c.globalAlpha=alpha*(.37-i*.057);
        c.drawImage(kit.freight,0,19-i*3,222,2,x+round(3*Math.sin(t*4+i)),157+i*4,222,2);
      }
      for(const [a,b] of kit.stacks){
        c.globalAlpha=alpha*(.5+.5*Math.cos(t*2.8+a*.03));
        c.drawImage(kit.lamp,a-11,b-12);
      }
    }else{
      // The tug sits well off the seawall, in front of the moored boats.
      // The transom, bow wave and reflected lights follow the swell together.
      const x=round((t*27+272)%1080)-100;
      const y=187+round(Math.sin(t*2.7)+Math.sin(t*1.6)*.45);
      c.drawImage(kit.wake,x-129,y-10);
      c.drawImage(kit.tug,x,y-46);
      for(let j=0;j<10;j++){
        const d=round((1+j*.42)*Math.sin(t*3.2+j*1.62));
        c.globalAlpha=alpha*(.55-.042*j);
        c.drawImage(kit.tug,0,43-4*j,87,3,x+d,y+2+3*j,87,2);
      }
      c.globalAlpha=alpha;
      for(let j=0;j<14;j++){
        const p=(t*1.45+j/14)%1;
        box(c,j%3?'#91faf88f':'#e9ffffd4',x+72-48*p,y+Math.sin(j+t*2)+3*p,2+5*p);
        box(c,'#7be0ec84',x+7-83*p,y+Math.sin(j*4+t*3)*p*7,1+4*p);
      }
      // Sidelights on the Q span, well behind the harbor channel.
      for(let i=0;i<4;i++){
        const a=i%2?(t*24+i*57)%164:164-(t*29+i*47)%164;
        box(c,'#090e23',a,129,8,3);box(c,i%2?'#ff6b46':'#a3f7fe',a,130,2);
      }
      c.globalAlpha=alpha*(.5+.5*Math.cos(t*2.8));
      c.drawImage(kit.lamp,659,64);
    }
    c.globalAlpha=alpha;
  }
  // Regional arrival over Tweed. The cab, windsock and hangars occlude
  // the jet as it descends. All three lights are cached with the airframe.
  function flightKit(to){
    if(to!=='airport')return null;
    const ink='#090e27',plum='#482451',foam='#ffe6c4',teal='#16bebc';
    const jet=sheet(144,53,c=>{
      // Far wing and swept fin, with the landing gear down.
      for(let j=0;j<11;j++)box(c,ink,94-3*j,13+j,6+j);
      line(c,'#64cbc7',94,13,64,23);
      for(let j=0;j<19;j++){
        const a=116-j*.72,w=7+j*.65;
        box(c,ink,a-1,4+j,w+2);
        box(c,j<3?foam:j<8?plum:j<12?teal:'#1a5267',a,4+j,w);
      }
      line(c,'#91e9e0',116,4,103,22);
      line(c,ink,114,19,130,21,2);line(c,'#f6ad94',115,19,131,21);
      for(const a of [46,77,82]){
        box(c,ink,a,32,2,8);box(c,'#b57c89',a,34,1,4);
        box(c,ink,a-1,39,4,3);box(c,ink,a,38,2,5);
      }
      // The roof and belly taper separately toward the empennage.
      for(let j=0;j<13;j++){
        const start=29+round((j-7)**2*.26),end=124-Math.max(0,j-5)*4;
        box(c,ink,start-1,21+j,end-start+2,3);
        const color=j<2?foam:j<4?'#c7cfd9':j<7?plum:j===7?'#ff9b48':j<10?teal:'#284267';
        box(c,color,start,22+j,end-start);
      }
      for(let i=0;i<14;i++)box(c,i%4?'#ffca73':'#fffae3',49+i*4,26,2,2);
      box(c,ink,36,25,6,3);line(c,ink,36,25,32,27,2);
      box(c,'#82eafb',36,25,4);box(c,'#a7e4dd',44,25,2,6);
      // Near wing casts a violet shadow on the engine cowling.
      for(let j=0;j<13;j++){
        const x=65+j*2.8;
        box(c,ink,x,31+j,19-j);
        box(c,j<5?'#55436e':'#776786',x+1,31+j,15-j);
      }
      line(c,'#c1d4df',65,31,99,43);line(c,ink,104,43,107,40,2);
      box(c,ink,62,34,17,7);box(c,'#12637b',63,35,13,4);box(c,'#92ffef',63,35,12);
      box(c,ink,63,35,3,5);box(c,foam,62,35,1,4);
      // Pool of light below the nose and a sliver of haze ahead of it.
      for(let i=0;i<34;i++)box(c,'#ffce7841',36-i,32+round(i*.08),1,1+round(i*.16));
      glow(c,36,32,15,'#ffb356c5');box(c,'#fffad8',34,31,4,2);
      glow(c,66,32,9,'#ffd9a891');box(c,'#fffadd',64,31,3);
      glow(c,106,41,5,'#ff2656c7');box(c,'#ff6459',105,40,3,2);
    });
    const light=(color,core)=>sheet(19,19,c=>{
      glow(c,9,9,9,color);box(c,core,8,8,3,2);
    });
    return {jet,beacon:light('#ff1347dd','#ff9c7b'),lamp:light('#74cbffd4','#e4fbff')};
  }
  function flightLife(c,place,t){
    if(!place.flightKit)return;
    const {jet,beacon}=place.flightKit;
    // Keep the loop join out of frame, including the widest steering pan.
    const u=((t+3.5)%10.8)/10.8,scale=.63+.54*u;
    const x=round(936-1048*u-76*scale),y=round(32+74*u-27*scale);
    c.drawImage(jet,x,y,round(144*scale),round(53*scale));
    const pulse=Math.max(0,Math.cos(t*5.1))**10;
    if(pulse>.03){
      c.save();c.globalAlpha*=pulse;
      c.drawImage(beacon,x+round(75*scale)-9,y+round(21*scale)-9);
      c.restore();
    }
  }
  function flightRunway(c,place,t){
    if(!place.flightKit)return;
    // A soft travelling pool of light on the existing wet runway markers.
    const k=(t*9)%23;
    c.save();
    const opacity=c.globalAlpha;
    for(let j=0;j<3;j++){
      const a=(Math.floor(k)+23-j)%23,x=1+a*46;
      c.globalAlpha=opacity*(j===0?k%1:j===1?.8:.8*(1-k%1));
      c.drawImage(place.flightKit.lamp,x-9,169);
      box(c,'#81d9ff88',x-1,182,3,3);box(c,'#91c9fc66',x-2,188,5);
    }
    c.restore();
  }
  // A low embankment runs behind the sidewalks. Setting these courses in
  // a closer plane keeps the rail cut dimensional at the edge of a turn.
  function embankment(to){
    const leafy=to==='suburbs'||to==='home'||to==='waldo';
    const tint=to==='wooster'?'#ff709e':leafy?'#fbc372':'#50e5e2';
    return sheet(970,170,c=>{
      const r=rand(128);
      box(c,gradient(c,24,170,['#1e1d37','#080d20','#08091c']),0,24,970,146);
      for(let k=0;k<8;k++){
        for(let i=k%2?0:-28;i<970;i+=56){
          const b=26+k*13;
          box(c,r(2)?'#080a1d88':'#17132f88',i,b,54,12);
          box(c,'#47375763',i+2,b,50);
          for(let j=0;j<4;j++)box(c,'#110e2169',i+r(54),b+r(11),4+r(11));
        }
      }
      box(c,'#090c1e',0,18,970,9);box(c,'#515074',0,18,970);
      for(let x=8;x<970;x+=68){
        box(c,'#090c1c',x,17,9,126);box(c,'#343149',x+2,23,2,74);
        if(leafy){
          const y=6+r(13);
          for(let i=0;i<90;i++){
            const k=x-38+r(77),a=y+r(20);
            box(c,a<y+6?'#172b3c':'#091628',k,a,5+r(9),6);
            if(i%3===1)box(c,'#3f5e5b66',k,a,4);
          }
        }else{
          for(let i=0;i<65;i+=6)box(c,'#0d0d1e',x+i,4,2,14);
          box(c,'#3b3e5a',x,3,68);box(c,'#12152a',x,4,68,2);
          box(c,'#0a0c17',x+17,36,42,33);box(c,'#48405a',x+17,35,42,1);
          for(let i=0;i<8;i++)box(c,'#1d2238',x+20+i*5,39,2,27);
        }
        const color=(x%3===0?'#ff9159':tint);
        glow(c,x+4,42,16,color+'47');box(c,color,x-2,38,13,2);
        box(c,'#0a0b19',x-3,35,16,3);box(c,'#47405a',x-3,35,16);
      }
      for(const y of [87,96]){
        box(c,'#070a15',0,y,970,8);box(c,'#21243c',0,y+1,970,2);
        for(let x=22;x<970;x+=87)box(c,'#33334d',x,y-1,3,9);
      }
      box(c,gradient(c,65,144,['#080b1d00','#060817e3']),0,65,970,105);
    });
  }
  function district(to,approach) {
    const base=Object.hasOwn(themes,to)?themes[to]:themes.downtown;
    const name=root.TechOpsRideRoam?.places?.[to]?.short;
    const theme=name?[name,...base.slice(1)]:base;
    const backdrop=sky(to,theme),roofs=horizon(to,theme),landmark=foreground(to,theme,approach);
    const harborKit=motionHarborKit(to);
    return {to,approach,theme,backdrop,roofs,landmark,harbor:reflection(to,theme,backdrop,roofs,landmark),
      lower:!harborKit&&to!=='airport'?embankment(to):null,
      harborKit,posts:harborKit?dockside():null,flightKit:flightKit(to),urbanKit:urbanKit(to),
      corners:streetCorners(to),gate:to==='wooster'?woosterGate():null,trees:roadside(to),lamps:lamp(theme),gantry:sign(theme),board:billboard(to,theme)};
  }
  function ease(v){
    const t=clamp(v,0,1);
    return t*t*(3-2*t);
  }
  // Keep the buildings and their reflections on one optical axis. Only
  // the water moves. Refracted strips grow towards the camera, while the
  // posts on the wharf are separate and remain fixed to the dock.
  function water(c,place,t){
    const image=place.harbor;
    c.drawImage(image,0,153);
    if(!place.harborKit)return;
    for(let y=1;y<207;){
      const h=y<45?2:y<110?4:6;
      const u=1+y*.033;
      const wave=(Math.sin(t*2.9+y*1.48)+Math.cos(y*.11+t*1.8)*.85)*u;
      c.drawImage(image,0,y,840,h,round(wave),153+y,840,h);
      y+=h;
    }
    for(let j=0;j<64;j++){
      const y=(j*73)%186,x=(j*97+5*Math.sin(t*1.5+j))%840;
      const a=Math.sin(t*2.7+j*6.8);
      if(a>0){
        c.globalAlpha=a*.68;
        box(c,j%3?'#7df5fd9c':'#ffad9199',x,160+y,2+(y*.066));
      }
    }
    c.globalAlpha=1;
  }
  function dockside(){
    return sheet(910,164,c=>{
      const r=rand(441);
      for(let x=14;x<900;x+=68+r(24)){
        const a=r(31);
        box(c,'#070d20',x,a,9,39);box(c,'#454363',x+2,a,3,38);
        box(c,'#142746',x+5,a,4,39);box(c,'#875975',x,a,9);
        box(c,'#090c18',x-1,a+4,11,5);box(c,'#d57b4d',x,a+5,8,2);
        for(let j=0;j<17;j++)box(c,j%5?'#080e25bb':'#cd674040',x+r(7)-3,a+39+r(23),r(10)+1);
      }
    });
  }
  // Different depth planes use the same camera bearing and lane offset.
  // Perspective expands as we approach a district. Keep all edges inside
  // the source panoramas, including on wide displays and tight hairpins.
  function city(c,place,pose,progress){
    const {bearing,lean,t,framing,x,reduced}=pose;
    const travel=reduced?0:(ease(clamp(progress||0,0,1))-.5)*2;
    const far=round(-81+22*bearing-(8*travel+3*lean)*framing);
    const scale=1+(.075*travel+.025)*framing;
    const radius=420*scale-320-4;
    const shift=clamp((18-31*travel-12*lean)*framing+52*bearing,-radius,radius);
    const anchor=round(320+shift-420*scale);
    // One opaque base also prevents the previous junction leaking into a
    // shorter composition when a landscape frame follows a portrait frame.
    box(c,'#070d20',0,0,W,H);
    weatherSky(c,place,t,bearing,far);
    c.save();
    c.translate(anchor,round(153*(1-scale)));c.scale(scale,scale);
    harborDistant(c,place,t);
    flightLife(c,place,t);
    // Filter just the rescaled planes at the native pixel resolution.
    // This keeps narrow lit windows visible between adjacent scale steps.
    c.imageSmoothingEnabled=true;
    c.drawImage(place.landmark,0,0);
    water(c,place,t);
    c.imageSmoothingEnabled=false;
    harborLife(c,place,t);
    flightRunway(c,place,t);
    c.restore();
    // Cars on the cross street sit in front of the neighborhood. Their
    // apparent velocity includes our lane movement and the approaching bend.
    const cross=round(clamp(-80+74*bearing-(46*travel+23*lean)*framing,-198,-2));
    c.save();c.translate(cross,0);
    urbanLife(c,place,t);
    c.restore();
    if(place.posts){
      const front=round(clamp(-110+104*bearing-(84*travel+43*lean)*framing,-268,-1));
      c.drawImage(place.posts,front,200);
    }
    if(place.lower){
      const edge=round(clamp(-145+113*bearing-(89*travel+48*lean)*framing,-328,-1));
      c.drawImage(place.lower,edge,196);
    }
    glow(c,x,145,78,place.theme[2]+'85');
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
    // The route's last leg is the bearing. The original departure district
    // can be several neighborhoods behind us while free roaming.
    const approach=to==='downtown'?(roam?.from||scene.from):undefined;
    if(place?.to!==to||place.approach!==approach){
      const reuse=former?.to===to&&former.approach===approach?former:null;
      former=place;place=reuse||district(to,approach);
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
    const t=reduced?0:Math.max(0,scene.time||0);
    const pose={bearing:curve*framing,lean:reduced?0:lane,t,framing,x:center(0),reduced};
    const course=roam?.course||scene.course;
    const length=roam?.legLength??scene.length;
    const bridgeCenter=course?.offset*length;
    const vergeOpacity=place.corners?ease((transition-.26)*2.2)*
      (course?.crossing?ease((Math.abs(bridgeCenter)-13)/19):1):0;
    c.save();c.translate(0,offset);
    if(entering&&roam.from!==to){
      if(former?.to!==roam.from||!former)former=district(roam.from);
      city(c,former,pose,1);
      fade=fade||sheet(W,H);
      const f=fade.getContext('2d');
      city(f,place,pose,scene.progress);
      c.globalAlpha=ease(transition);
      c.drawImage(fade,0,0);
      c.globalAlpha=1;
    }else city(c,place,pose,scene.progress);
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
        if(z>.085&&d%21<6.5){
          box(c,side<0?'#ff6499':'#32e6fe',x+side*unit*1.75-z*2,y,z*4+1);
        }
        if(noise>.39){
          const wet=x+side*unit*(1.24+ref(15)/100);
          const spec=side<0?(shine?'#ff9d988f':'#ff458742'):(shine?'#8deaff88':'#18dff832');
          box(c,spec,wet-unit*.09,y,unit*(.09+ref(14)/100));
        }
      }
      for(let k=0;k<2;k++)box(c,k?'#090d1866':'#aec9e423',x-half+noise*half+r(90)/100*half,y,z*(1+r(8)));
      if(junction)ramp(c,y,x,unit,ahead-remaining+26,fork,rampOpacity);
    }
    if(junction&&!entering)arrowPaint(c,roam,project,xAt,yAt,pitch,depth);
    if(vergeOpacity){
      corners(c,place.corners,project,xAt,yAt,odometer,width,remaining,vergeOpacity,to);
      c.globalAlpha=vergeOpacity;
      avenue(c,place.trees,project,xAt,yAt,odometer,width,remaining);
      c.globalAlpha=1;
      footTraffic(c,to,project,xAt,yAt,odometer,t,width,remaining,vergeOpacity);
    }
    if(course?.crossing&&course.crossing!=='q')riverRail(c,course,length,project,xAt,yAt,pitch,depth);
    if(place.gate&&meters<87+eye*.65){
      const z=project(87-meters),w=round(pitch*z*4.91),h=round((depth+204*width)*z);
      c.globalAlpha=entering?ease(transition*1.45):1;
      c.imageSmoothingEnabled=z<.6;
      c.drawImage(place.gate,round(center(z)-w/2),round(yAt(z))-h,w,h);
      c.imageSmoothingEnabled=false;c.globalAlpha=1;
    }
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
      if(place.gate&&!active&&d+meters<115)continue;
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
      if(player&&!reduced){
        // The Charger passes under the same sodium lamps as the roadway.
        const t=clamp(1-Math.abs(((odometer+19.5)%21)-10.5)/7,0,1);
        const hue=to==='longwharf'?'#68fff4':'#ffd997';
        c.globalAlpha=.51*t*t;
        box(c,hue,-w*.21,-h*.88,w*.42,1);
        for(const dir of sides){
          box(c,hue,dir*w*.33-w*.06,-h*.54,w*.12,2);
          box(c,hue,dir*w*.25-w*.03,-h*.78,w*.06,h*.18);
        }
        c.globalAlpha=1;
      }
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
    if(!reduced&&to==='wooster'&&vergeOpacity>.7)petals(c,t,meters,framing,offset);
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
  // Red and brown masonry, corbelled parapets, cast-iron shop bays and
  // bracketed blade signs. Shared by the walking and driving cameras.
  function storefront(c,x,y,w,title,accent,r,cafe){
    const floors=cafe?1:2,roof=y-65-floors*32,iron='#110e23';
    const stone=cafe?'#c1816c':'#b68ea1',brick=cafe?'#743645':'#592a40';
    const cool=accent==='#61fff1',neon=cool?'#70fafe':'#ff5899';
    box(c,iron,x-3,roof-8,w+6,y-roof+8);
    box(c,gradient(c,roof,y,[brick,cafe?'#462039':'#35203a','#170f23']),x,roof,w,y-roof);
    for(let j=roof;j<y;j+=3){
      box(c,'#0b071536',x,j,w);
      for(let i=x+j%2*4;i<x+w-4;i+=8)box(c,r(4)?'#1108182b':'#ff8c6b36',i,j+1,6,2);
    }
    box(c,iron,x+11,roof-15,13,10);box(c,'#a94862',x+10,roof-15,15);
    box(c,iron,x+w-21,roof-26,1,22);
    for(let k=0;k<3;k++)box(c,iron,x+w-28,roof-23+3*k,15-k*3);
    for(let j=0;j<4;j++){
      box(c,j%2?iron:stone,x-4+j,roof-8+j*2,w+8-2*j,2);
    }
    for(let i=0;i<w;i+=6){
      box(c,iron,x+i,roof,3,4);box(c,stone,x+i,roof,2,3);
    }
    box(c,neon,x,roof+4,w);glow(c,x+w*.4,roof+4,34,neon+'3f');
    for(let f=0;f<floors;f++){
      const b=roof+10+32*f;
      for(let i=x+10;i<x+w-13;i+=18){
        for(let j=-7;j<=7;j++){
          const a=b+5-Math.sqrt(50-j*j);
          box(c,stone,i+4+j,a,1,4);box(c,iron,i+4+j,a+2,1,b+22-a);
        }
        box(c,'#f3c29d',i+3,b-4,3,5);
        panes(c,i,b+5,9,15,r(3)?'#efac61':'#33547a');
        box(c,iron,i+4,b+4,1,17);box(c,iron,i,b+11,10,2);
        if(r(3))box(c,'#222040b3',i,b+4,9,r(5)+1);
        box(c,stone,i-3,b+22,15,2);box(c,iron,i-3,b+24,15,2);
      }
      box(c,'#e68c6966',x+1,b+27,w-2);
    }
    if(!cafe){
      const a=x+w-40;
      for(let j=0;j<2;j++){
        const b=roof+31+j*32;
        for(let i=0;i<31;i+=3)box(c,iron,a+i,b-9,1,10);
        box(c,iron,a-2,b-10,35,2);box(c,iron,a-2,b,35,4);
        box(c,'#83526e',a-2,b,35);
        if(j===0)for(const k of [0,6])line(c,iron,a+24+k,b+2,a+1+k,b+31,2);
      }
    }
    // Individual panes hold bread racks or a wall of CRTs with test bars.
    box(c,iron,x+3,y-46,w-6,46);
    for(let i=x+8;i<x+w-38;i+=16){
      const pane=cool?['#00bab1','#115576','#170d26']:['#ffbc51','#80353b','#170d26'];
      box(c,gradient(c,y-30,y,pane),i,y-32,14,30);
      for(let k=0;k<3;k++){
        box(c,iron,i,y-4-k*8,14,2);
        if(cool){
          box(c,'#0d0e20',i+1,y-10-k*8,12,7);box(c,'#68fff5',i+2,y-9-k*8,8,5);
          for(let j=0;j<4;j++)box(c,['#f8eb85','#ff657f','#52bebd','#74519a'][j],i+2+j*2,y-9-k*8,2,4);
        }else for(let b=0;b<3;b++)box(c,r(2)?'#ffe482':'#c07f48',i+1+b*4,y-7-k*8,3,3);
      }
      line(c,'#d8ebff51',i,y-12,i+12,y-24);
    }
    const door=x+w-24;
    box(c,stone,door,y-33,19,33);box(c,iron,door+1,y-32,17,32);
    box(c,cool?'#316b78':'#884332',door+3,y-28,13,22);box(c,accent,door+3,y-28,13,2);
    box(c,'#ffd490',door+5,y-15,2,4);
    box(c,iron,x-1,y-55,w+2,17);
    for(const j of [55,40])box(c,neon,x+1,y-j,w-2,1);
    glow(c,x+w/2,y-46,w/2,neon+'6c');
    const label=x+round((w-title.length*5)/2);
    word(c,title,label,y-50,neon);word(c,title,label,y-51,cool?'#d4fff6':'#ffecbd');
    for(let j=0;j<w-3;j+=5){
      const hue=j%10?(cafe?'#ffcba5':'#75609c'):(cafe?'#c42d51':'#2c284e');
      box(c,hue,x+j,y-38,5,8);box(c,'#130d2091',x+j,y-33,5,2);
    }
    // Neon edge light traces the face of the brick.
    for(const dx of [2,w-5]){
      box(c,iron,x+dx,roof+5,3,y-roof-5);
      box(c,neon,x+dx+1,roof+5,1,y-roof-60);
      box(c,accent,x+dx+1,y-30,1,28);
      glow(c,x+dx+1,y-26,16,neon+'6b');
    }
    const blade=({BAKERY:'BREAD',CAFFE:'CAFE',APIZZA:'PIZZA',GROCERY:'DELI',PASTRY:'CAKES',ESPRESSO:'CAFE',
      VIDEO:'TAPES',RECORDS:'MUSIC',ARCADE:'PLAY','RADIO TV':'RADIO',PHONES:'PHONE',THEATER:'FILM'})[title]||'OPEN';
    const left=x>300&&x<600,a=left?x-12:x+w+12,b=roof+10,h=blade.length*9+8;
    for(const j of [b+5,b+h-7])box(c,iron,left?a:a-16,j,16,3);
    box(c,iron,a-9,b-2,19,h+4);box(c,neon,a-7,b,15,h);box(c,'#170d2b',a-6,b+1,13,h-2);
    for(let i=0;i<blade.length;i++){
      glow(c,a,b+7+i*9,14,neon+'7d');word(c,blade[i],a-2,b+5+i*9,'#ffe6e4');
    }
  }
  function stopSign(c,a,b,name){
    const w=name.length*5+12;
    box(c,'#08091f',a,b,3,204-b);box(c,'#7587a1',a,b,1,204-b);
    box(c,'#090720',a-5,b-2,w+4,16);box(c,'#63fff2',a-3,b,w,12);
    box(c,'#003b44',a-2,b+1,w-2,10);word(c,name,a+3,b+2,'#ebfcff');
    glow(c,a+5,b+11,21,'#48ffd835');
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
    tweedTerminal(c,275,190,1);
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
        const titles=square?['BAKERY','CAFFE','PASTRY']:['VIDEO','RECORDS','ARCADE'];
        const plots=square?[[32,102],[427,105],[714,109]]:[[5,114],[418,103],[747,120]];
        for(const [i,[x,w]] of plots.entries())storefront(c,x,203,w,titles[i],!square&&i!==1?'#61fff1':accent,r,square);
        for(const x of [202,340,602,680]){
          for(let j=0;j<3;j++){box(c,'#08131d',x+j*4,189,2,15);box(c,'#396055',x+j*4-5,182-r(7),10,11);}
          box(c,'#161e2c',x-6,194,23,10);box(c,'#8e6461',x-7,193,25,2);
        }
        if(square){
          for(const x of [-38,178,336,564,855])c.drawImage(roadside(id)[r(3)],x-44,52+r(9),110,151);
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
            box(c,'#12132d',x-5,136,88,13);box(c,'#a9fff8',x-3,149,82,2);
            word(c,'NEW HAVEN',x+16,139,'#60fff0');
            glow(c,x+37,149,39,'#17fedf3d');
            box(c,'#101626',x+9,188,59,4);box(c,'#84a4ab',x+9,188,59);
            for(const i of [10,60])box(c,'#040c19',x+i,190,4,14);
            box(c,'#85cad4',x+5,157,14,21);box(c,'#35528b',x+7,161,10,8);
            for(let i=0;i<3;i++)line(c,'#d3efff38',x+21+i*4,178,x+36+i*4,157,2);
          }
        }
      }
      const name={downtown:'CHAPEL ST',wooster:'WOOSTER ST',suburbs:'WHITNEY AV',airport:'BURR ST'}[id];
      for(const x of [elm?97:139,529])stopSign(c,x,136,name);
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
  function streetBed(front,accent,id){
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
      if(id==='downtown'||id==='wooster'){
        for(const x of [78,145,405,474,530,808]){
          const col=id==='wooster'||(x>=405&&x<=530)?'#ff4a88':'#3deee6';
          glow(c,x,17,42,col+'32');
          for(let j=1;j<53;j++){
            c.globalAlpha=r(70)/100;
            box(c,col,x-17+r(22),j,2+r(19));
          }
          c.globalAlpha=1;
        }
      }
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
        c.drawImage(sky(id,themes[id]),0,0);c.drawImage(horizon(id,themes[id]),0,0);
        c.drawImage(foreground(id,themes[id],'street'),0,0);
      });
      streetCache={id,front,far,ground:streetBed(front,accent,id)};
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
  // Additional light sources stay registered to the underlying painted
  // architecture. Use a single cached transparent plane per active street.
  const tubes={
    industrial:[[81,103,116,103],[204,108,231,108],[404,195,427,195],[699,192,747,192],[178,81,258,81]],
    longwharf:[[22,128,158,128],[211,139,211,175],[658,145,736,145],[775,219,815,219],[45,192,96,192]],
    home:[[28,158,55,158],[465,196,481,196],[662,139,699,139],[892,146,924,146]],
    waldo:[[407,149,443,149],[507,149,562,149],[584,174,672,174]]
  };
  let lighting;
  function nightLights(ctx,n,id,x,y,w,h){
    if(!tubes[id]||n._nightwalker||n._sector04||n._v736)return;
    if(lighting?.id!==id){
      const home=id==='home'||id==='waldo',height=home?400:584;
      const art=sheet(home?984:850,height,c=>{
        const f={home:247,waldo:252,industrial:350,longwharf:350}[id],r=rand(13);
        const pink='#ff3179',blue='#17edff';
        box(c,gradient(c,0,f,['#6522ab36','#bd186423','#26104f0b']),0,0,984,f);
        for(const [i,[a,b,u,v]] of tubes[id].entries()){
          const color=i%2?blue:pink,mid=(a+u)*.5;
          for(let k=0;k<=4;k++){
            glow(c,a+(u-a)*k/4,b+(v-b)*k/4,home?18:27,color+'47');
          }
          line(c,color,a,b,u,v,2);line(c,i%2?'#aeffff':'#ffb6c8',a,b,u,v);
          glow(c,mid,f-4,home?26:46,color+'4b');
          for(let j=0;j<38;j++){
            c.globalAlpha=r(70)*.01*(1-j/50);
            box(c,color,mid-18+r(24),f+j,2+r(18));
          }
          c.globalAlpha=1;
        }
        if(id==='industrial'){
          for(const x of [98,803])for(let k=0;k<6;k++){
            box(c,k<4?'#ffcf80':'#40ffef',x,156+5*k,5,2);
          }
        }
        if(id==='longwharf'){
          // Red aircraft beacons over the operating port, mirrored in water.
          for(const x of [408,465,568]){
            glow(c,x,239,12,pink+'a8');box(c,'#ffe1bf',x,237,3,2);
            for(let j=0;j<28;j++)box(c,pink+'7e',x-4+r(7),259+2*j,1+r(7));
          }
        }
      });
      lighting={id,art};
    }
    ctx.save();ctx.globalAlpha=id==='waldo'?.58:id==='home'?.72:.95;
    ctx.drawImage(lighting.art,x,y,w,h);ctx.restore();
  }
  root.TechOpsRideArt=Object.freeze({draw,street,nightLights});
})(globalThis);
