/* New Haven after rain. One 640 × 360 pixel plane, projected from the
   driver's lane. Art consumes a read-only snapshot of the ride. */
(function(root){
  'use strict';
  const W=640,H=360;
  const sides=[-1,1];
  const themes={
    downtown:   ['DOWNTOWN',   '#263d79','#e27fb1','#b5ecff'],
    industrial: ['INDUSTRIAL', '#223964','#d68863','#ffb24e'],
    longwharf:  ['LONG WHARF', '#184777','#78a6bf','#56fbea'],
    airport:    ['AIRPORT RD', '#313b7a','#db8b91','#c4ff97'],
    suburbs:    ['SUBURBS',    '#273b6d','#bd82ac','#f6be69'],
    wooster:    ['WOOSTER SQ', '#313b7a','#df89ac','#ffc3a1'],
    home:       ['HOME ST',    '#183768','#697dba','#f4ce8a'],
    waldo:      ['WALDO',      '#23386b','#9c81bd','#ffb65f']
  };
  const round=Math.round,clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  let frame,backdrop,landmark,landId,hero,vehicles,lamps;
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
    V:'9999952',W:'9999FF9',X:'9996999',Y:'9996222',Z:'F11248F','7':'F112444','4':'99F1111'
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
  function tower(c,x,base,w,h,r,face,side,warm){
    const y=base-h;
    box(c,face,x,y,w,h);box(c,side,x,y,Math.ceil(w/4),h);
    box(c,'#88b0d137',x,y,w);box(c,'#abc3ec29',x+w-1,y,1,h);
    if(h>23){
      box(c,side,x+2,y-3,Math.floor(w*.55),3);
      box(c,side,x+w-3,y-6,1,6);
      if(h>59)beacon(c,x+w-3,y-6);
    }
    for(let i=2;i<w-2;i+=4){
      const light=r(3);
      for(let j=3;j<h-2;j+=5){
        const n=r(10);
        if(n<3)continue;
        box(c,n<7?'#819cd536':n===9&&light?'#7bd4ffb0':warm,x+i,y+j,2,2);
      }
    }
  }
  function sky(to,theme){
    return sheet(840,184,c=>{
      const r=rand(108),hue=theme[1],sun=theme[2],edge=theme[3];
      box(c,gradient(c,0,158,['#04081a','#0b1c42',hue,sun]),0,0,840,184);
      for(let i=0;i<200;i++)box(c,i%6?'#cbe1ff54':'#ede8ef',r(840),r(112));
      const moon=470;
      glow(c,moon,74,63,'#9edcff66');glow(c,moon,74,24,'#a9dfff9a');
      for(let i=-13;i<=13;i++){
        const n=round(Math.sqrt(178-i*i));
        box(c,i>8?'#d6e1ff':'#f1fcff',moon-n,74+i,n*2);
      }
      for(let i=0;i<18;i++)box(c,'#83c4e764',moon-8+r(15),65+r(18),r(4)+1,r(2)+1);
      for(let i=0;i<20;i++){
        const x=r(850),y=37+r(74);
        for(let j=0;j<18;j++)box(c,j%3?'#0b1e4e35':'#778fc72b',x-r(67),y+r(8),15+r(68),1+r(3));
      }
      for(let i=0;i<132;i++)box(c,'#90aade3c',r(850),112+r(24),r(35));
      for(let x=0;x<840;){
        const w=5+r(16),h=8+r(to==='downtown'?62:30);
        tower(c,x,146,w,h,r,'#304571','#344d7d','#fcdabc8b');x+=w-1;
      }
      for(const x of [280,534,674]){
        const y=to==='downtown'?71:98;
        box(c,'#273859',x+11,y-17,1,18);
        beacon(c,x+11,y-17);
        for(let k=0;k<3;k++)tower(c,x+4*k,146,23-8*k,146-y+4*k,r,'#213661','#2b4974','#ffc897ba');
      }
      box(c,gradient(c,95,151,['#869cdf00','#7e94c56c']),0,95,840,56);
      for(let x=0;x<840;){
        const w=12+r(23),h=8+r(to==='downtown'?64:22);
        tower(c,x,149,w,h,r,'#122448','#203861','#ffc88ba8');x+=w-1;
      }
      box(c,gradient(c,142,178,['#51679c','#192945','#101b34']),0,142,840,46);
      for(let i=0;i<130;i++){
        const x=r(840),color=i%4?'#ffc06f':edge;
        box(c,color,x,141,2);glow(c,x,141,7,color+'88');
        for(let j=0;j<10;j++)box(c,color+'68',x+r(5)-3,143+r(24),1+r(6));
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
  function trees(c,x,y,r){
    const h=r(20)+16;
    box(c,'#080f1e',x,y-h,3,h);
    for(let i=0;i<28;i++){
      const a=r(19)-9,b=r(18)-9;
      if(a*a+b*b>100)continue;
      box(c,i%3?'#0a1b2b':'#162f3c',x+a-3,y-h+b-3,9,9);
    }
  }
  function houses(c,x,y,r){
    const color=['#172746','#192b40','#2b263b','#28303c'][r(4)];
    box(c,color,x,y-28,37,32);
    for(let j=0;j<13;j++)box(c,'#0e1628',x-2+j,y-28-j,41-j*2);
    box(c,'#4d5472',x,y-28,37);box(c,'#0c1427',x+27,y-39,4,14);
    for(let i=0;i<3;i++)for(let k=0;k<2;k++){
      const xx=x+4+i*11,yy=y-23+13*k;
      box(c,'#061326',xx-1,yy-1,8,10);
      if(r(5)<2)continue;
      glow(c,xx+2,yy+3,11,'#e7692186');box(c,'#ffb24f',xx,yy,6,7);
      box(c,'#874225',xx+3,yy,1,7);box(c,'#874225',xx,yy+3,6);
    }
  }
  function foreground(to,theme){
    return sheet(840,184,c=>{
      const r=rand(261),edge=theme[3],steel='#0b162e',trim='#334e71';
      if(to==='longwharf'){
        crane(c,173,148,1,.84);crane(c,307,145,-1,1);crane(c,526,145,1,.64);crane(c,619,149,-1,1.24);
        for(let i=0;i<8;i++){
          const x=54+i*98;
          box(c,steel,x,150,61,8);box(c,'#90513f',x,152,60,2);
          box(c,steel,x+5,141,12,11);box(c,steel,x+9,131,1,14);box(c,'#fff6bd',x+6,143,9);
        }
      }else if(to==='industrial'){
        for(const x of [117,205,297,506,611,704]){
          const h=40+r(42);
          box(c,steel,x,150-h,12,h);box(c,trim,x+8,150-h,3,h);
          for(let j=0;j<3;j++)box(c,'#82493e',x,155-h+j*8,12,4);
          for(let j=0;j<36;j++)box(c,'#61709a24',x+4+j,143-h-j*.68-r(6),8+r(18),10);
          beacon(c,x+5,150-h);
          for(let i=0;i<3;i++){
            const a=x+15+i*19,b=124-r(9);
            box(c,trim,a,b,17,32);box(c,steel,a,b+2,13,30);
            box(c,'#cd7e48',a,b+8,17);glow(c,a,b+8,8,'#ff9c448c');
          }
        }
        for(let i=0;i<2;i++){
          box(c,steel,0,134+i*6,840,5);box(c,'#a36846',0,134+i*6,840,1);
        }
      }else if(to==='airport'){
        for(const x of [256,568]){
          box(c,steel,x-8,102,16,48);box(c,trim,x+3,102,4,48);
          for(let j=0;j<11;j++)box(c,steel,x-9-j,104-j,18+j*2);
          box(c,steel,x-23,85,46,9);box(c,steel,x-12,80,24,6);
          box(c,'#b9deff',x-19,88,38,3);box(c,steel,x,68,1,16);
          beacon(c,x,68);
          for(let k=-17;k<=18;k+=5)box(c,steel,x+k,86,1,7);
        }
        for(let k=0;k<21;k++){box(c,steel,k*44,128,42,19);box(c,'#83eaff',k*44,133,41);}
      }else if(to==='wooster'||to==='home'||to==='suburbs'||to==='waldo'){
        if(to==='wooster')for(const x of [276,573]){
          box(c,steel,x-10,98,20,49);box(c,'#eda75b',x-4,102,8,9);
          for(let i=0;i<31;i++)box(c,steel,x-i/3,68+i,1+2*i/3);
          box(c,'#ffe18d',x,65,1,4);
        }
        for(let i=0;i<20;i++){
          const x=42*i;
          if(to==='suburbs'&&i%2===0){
            trees(c,x+8,142,r);trees(c,x+23,151,r);
          }else{
            houses(c,x,147-r(5),r);
            if(to==='waldo'||to==='wooster')houses(c,x,118-r(9),r);
            if(i%3!==1)trees(c,x+38,152,r);
          }
        }
      }else{
        for(const x of [133,258,557,692]){
          const h=70+r(29);
          tower(c,x,154,44,h,r,steel,'#1d3958','#f5bd6a');
          box(c,edge,x+1,154-h,42,1);box(c,edge,x+41,154-h,1,h);
          const name=x<420?'HOTEL':'MART';
          box(c,'#110d24',x-5,167-h,10,52);
          for(let i=0;i<name.length;i++){
            glow(c,x,172-h+i*10,10,'#ff498352');word(c,name[i],x-2,169-h+i*10,'#fd7c9b');
          }
        }
      }
    });
  }
  // The viaduct looks down on the harbor. Reflect the actual skyline in
  // irregular strips to keep each shoreline readable in a different light.
  function reflection(to,theme){
    const r=rand(784);
    const front=sheet(840,160,c=>{c.drawImage(backdrop,0,0);c.drawImage(landmark,0,0);});
    return sheet(840,207,c=>{
      for(let i=0;i<207;i++){
        const wobble=round(2+i*.062);
        c.drawImage(front,0,round(151-i*.57),840,1,r(wobble)-wobble/2,i,840,1);
      }
      box(c,gradient(c,0,207,['#09153569','#03091eb7','#03071bf1']),0,0,840,207);
      for(let i=0;i<1750;i++){
        const x=r(840),y=r(207);
        box(c,i%4?'#060d214f':'#628bca33',x,y,round((1+y/125)*r(16)));
      }
      for(let x=0;x<840;x+=16+r(40)){
        const color=r(3)?'#ffb060':theme[3],h=r(63)+10;
        for(let y=0;y<h;y++){
          c.globalAlpha=(1-y/h)*r(64)/100;
          const w=1+r(5+y/4);
          box(c,color,x-w/2+r(8)-4,y,w);
        }
        c.globalAlpha=1;
      }
      if(to==='longwharf'||to==='industrial'){
        for(let i=0;i<10;i++){
          const x=16+i*87,y=45+r(26);
          box(c,'#091326',x,y,7,35);box(c,'#32507a',x,y,6);
          box(c,'#bb663b',x,y+11,7,4);box(c,'#040d20',x+8,y+4,5,29);
          for(let j=0;j<18;j++)box(c,'#060c1bab',x+r(8)-3,y+36+r(34),r(17)+1);
        }
      }else{
        const f='#091226';
        // Lower service road, evenly spaced posts and reflected lights.
        box(c,f,0,23,840,12);box(c,'#4c5b78',0,22,840);
        box(c,'#293e5e',0,29,840);box(c,'#071427',0,35,840,3);
        for(let x=0;x<840;x+=11)box(c,f,x,18,1,7);
        box(c,f,0,18,840);
        for(let x=0;x<840;x+=72){
          box(c,f,x,35,7,33);box(c,f,x-3,37,13,6);
          box(c,'#53668d',x+6,38,1,27);
          glow(c,x,23,15,'#f999458e');box(c,'#ffdd89',x-2,22,4);
          for(let j=0;j<35;j++)box(c,'#0b0c1b99',x-4+r(11),68+r(40),r(10)+1);
        }
      }
    });
  }
  function charger(brake){
    return sheet(116,58,c=>{
      const dark='#040713',belt='#283550',lamp=brake?'#fff7a6':'#ff654b';
      // Tires, muscular shoulders and a stepped greenhouse. Paint the
      // reflected sky and the two street edges symmetrically in one pass.
      box(c,dark,57,1,2,4);
      for(let i=0;i<19;i++){
        const w=27+round(i*.63);
        box(c,dark,58-w,4+i,2*w);
        if(i<15)box(c,['#697cad','#424e71','#1f2f4a','#101b2b'][Math.min(3,i)],59-w,4+i,2*w-2);
        if(i>=4&&i<=14)box(c,gradient(c,8,19,['#243a52','#0d1725','#070914']),64-w,4+i,2*w-12);
      }
      box(c,'#090d1b',12,20,92,26);
      box(c,dark,15,40,86,10);
      box(c,'#051218',19,48,78,4);
      for(let side=0;side<2;side++){
        c.save();if(side){c.translate(116,0);c.scale(-1,1);}
        const rim=side?'#ffb577':'#8ccbf0',shade=side?'#6c4536':'#354968';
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
        box(c,'#151e31',18,23,40,11);box(c,rim,12,23,1,7);
        box(c,dark,16,20,42,4);box(c,'#657698',17,20,41);
        box(c,'#172336',19,21,39);box(c,shade,20,24,38);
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
        // Green ghost flames wrap onto the two bumper corners.
        line(c,'#078062',21,40,29,42);line(c,'#078062',29,42,35,43);
        line(c,'#13b777',24,41,33,44);line(c,'#62fcba',33,44,42,43);
        line(c,'#0ab674',33,42,38,40);line(c,'#02724e',36,41,44,41);
        line(c,'#17a570',38,40,34,39);line(c,'#55eebb',30,45,35,45);
        line(c,'#075144',35,45,44,44);
        box(c,'#8393a7',22,47,13,4);box(c,'#0b0c17',23,48,11,2);
        box(c,'#38405a',28,48,1,2);
        box(c,'#1b2737',39,48,3,3);box(c,'#1b2737',45,48,3,3);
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
    const text={longwharf:'PIER 7',industrial:'FOUNDRY',downtown:'NOODLE BAR',airport:'CARGO',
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
  let gantry,harbor,board,road,roadAspect;
  function draw(ctx,scene){
    if(!frame){
      frame=sheet(W,H);hero=[charger(false),charger(true)];
      vehicles=[0,1,2,3].map(vehicle);
    }
    const c=frame.getContext('2d');
    const {to,speed,lane,curve,meters,brake,traffic,reduced,impact}=scene;
    const theme=Object.hasOwn(themes,to)?themes[to]:themes.downtown;
    if(landId!==to||!backdrop){
      backdrop=sky(to,theme);landmark=foreground(to,theme);landId=to;
      lamps=lamp(theme);gantry=sign(theme);harbor=reflection(to,theme);board=billboard(to,theme);
    }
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
    const tone=theme[3];
    const driver=xAt(1,lane);
    const phase=meters*.07;
    c.save();c.translate(0,offset);
    c.drawImage(backdrop,round(-78+curve*30-phase*.6),0);
    c.drawImage(landmark,round(-64+curve*54-phase*1.85),0);
    c.drawImage(harbor,round(-64+curve*54-phase*1.85),153);
    if(to==='airport'){
      const x=round(599-meters*.68),y=round(74+meters*.06);
      box(c,'#0a162c',x,y,40,3);line(c,'#0a162c',x+22,y,x+34,y-6,2);
      line(c,'#0a162c',x+20,y+2,x+31,y+8,2);line(c,'#0a162c',x+38,y,x+41,y-6,2);
      beacon(c,x,y+1,'#fff3cc');beacon(c,x+31,y+8);
    }
    glow(c,center(0),145,78,theme[2]+'9a');
    c.restore();
    if(roadAspect!==aspect||!road){
      roadAspect=aspect;road=paving(depth,pitch,H-skyline);
    }
    const r=rand(241),ref=rand(196);
    // Every dash, wet seam and reflector advances with the odometer.
    for(let y=skyline+1;y<H;y++){
      const z=(y-skyline)/depth,x=round(center(z)),unit=pitch*z,half=1.76*unit;
      const d=eye/z-eye+meters;
      const noise=(Math.imul(Math.floor(d*17),1597334677)>>>0)/4294967296;
      c.drawImage(road,0,y-skyline,W,1,x-320,y,W,1);
      const shine=noise>.87;
      box(c,shine?'#7f9ece17':noise>.35?'#060b1821':'#3949661c',x-half,y,2*half);
      for(const side of sides){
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
    }
    // A pair of cable-stayed spans passes through the middle of a trip.
    // Cable endpoints stay on the same road projection as the traffic.
    for(const d of [219-meters,156-meters]){
      if(d>144||d< -eye*.85)continue;
      const z=project(d),y=yAt(z),top=y-z*(depth+204*width);
      for(const side of sides){
        const x=xAt(z,side*2.17);
        for(let j=0;j<7;j++){
          const anchor=project(Math.max(-eye*.78,d+11+5*j)),end=xAt(anchor,side*1.86);
          cable(c,'#57728a',x,top+(104-j*14)*z,end,yAt(anchor),Math.max(1,round(z)));
          const near=project(Math.max(-eye*.78,d-11-4*j));
          cable(c,'#7192ad',x,top+(104-j*14)*z,xAt(near,side*1.86),yAt(near),Math.max(1,round(z)));
        }
        box(c,'#0d203d',x-11*z,top,22*z,(depth+234*width)*z);
        box(c,'#416084',x-10*z,top,15*z,(depth+222*width)*z);
        box(c,'#8090ad',x-8*z,top,4*z,(depth+220*width)*z);
        box(c,tone,x+4*z,top,2*z,(depth+181*width)*z);
        box(c,'#eff9fd',x-10*z,top,21*z,3*z);
        beacon(c,x,top-2);
      }
    }
    const near=47+115*Math.floor(meters/115)-meters;
    const side=(Math.floor(meters/115)%2?1:-1);
    for(const offset of [115,0]){
      const d=near+offset;
      if(d< -eye*.66||d>124)continue;
      const z=project(d),w=round(150*z*width),h=round(127*z*width),x=round(xAt(z,(offset?-side:side)*2.61));
      c.imageSmoothingEnabled=z<.65;
      c.drawImage(board,x-round(w/2),round(yAt(z))-h,w,h);
      c.imageSmoothingEnabled=false;
    }
    // Low rails, inset seams, sodium lamps and their broken reflections.
    for(const side of sides){
      for(let n=8;n>=0;n--){
        const d=n*21+12-meters%21;
        if(d< -eye*.67)continue;
        const z=project(d),x=round(xAt(z,side*1.88)),y=round(yAt(z)),k=z*(depth+74*width)/190;
        c.save();c.translate(x,y);c.scale(-side,1);
        c.drawImage(lamps,round(-14*k),round(-190*k),round(100*k),round(190*k));
        c.restore();
      }
    }
    for(let i=1;i>=0;i--){
      const d=99+i*115-meters%115;
      if(d< -eye*.72||d>155)continue;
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
      const sw=round(gantry.width*z*2.5),sh=round(gantry.height*z*2.5);
      c.imageSmoothingEnabled=z<.7;
      c.drawImage(gantry,x-round(sw/2),y-round(sh*.53),sw,sh);
      c.imageSmoothingEnabled=false;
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
        const spray=rand(Math.floor(meters*8));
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
        const sign=i%2?1:-1,u=(r(919)+round(meters*19))%919/919;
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
  root.TechOpsRideArt=Object.freeze({draw});
})(globalThis);
