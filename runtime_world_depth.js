/* Decorative world layers. Existing simulation and renderer own all calls.
 * No collision, story writes, timers, listeners, or additional render loop. */
(function(root){
 'use strict';
 const themes={garden:['#b9d985','#182d2a'],foundry:['#efad64','#252c34'],orbit:['#97bbef','#182638'],detention:['#73cadd','#182b38'],core:['#81d8a3','#152b29'],surveillance:['#d88795','#282332'],city:['#86bfd7','#192935'],wharf:['#7fcbbd','#142d35'],square:['#dca6be','#272935'],airfield:['#b4d39a','#202e32']};
 const missions={1:'garden',2:'foundry',3:'orbit',4:'detention',5:'core',6:'surveillance'};
 const districts={home:'garden',suburbs:'garden',suburb_rift:'garden',waldo:'garden',industrial:'foundry',downtown:'city',longwharf:'wharf',wooster:'square',airport:'airfield',orbital:'orbit',sector04:'city',orpheus_eye:'core',noc:'core'};
 let current=null,identity='',time=0,backDraws=0,frontDraws=0;
 const quiet=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 function profile(n){if(!n||n.drive)return null;return n._v736?missions[Number(n._v736.m)]||null:districts[n.district]||null;}
 function update(n,dt){
  const id=n?(n._v736?'mission:'+n._v736.m:'district:'+n.district):'';
  if(n!==current||id!==identity){current=n;identity=id;time=0;}
  if(!n||root.S?.paused||root.S?.inDialog||root.S?.gameOver||root.document?.hidden||n._v736&&root.TechOpsGoodDogsCoop?.blocked())return;
  time+=Math.max(0,Math.min(.05,Number(dt)||0));
 }
 function clock(){return quiet()?0:time;}
 function repeat(W,cam,depth,spacing,fn){const start=Math.floor(cam*depth/spacing)-1;for(let i=start;i<Math.ceil((cam*depth+W)/spacing)+1;i++)fn(Math.round(i*spacing-cam*depth),i);}
 function rect(x,c,a,px,py,w,h){x.fillStyle=c;x.globalAlpha=a;x.fillRect(Math.round(px),Math.round(py),w,h);}
 function line(x,c,a,points,width=1){x.strokeStyle=c;x.globalAlpha=a;x.lineWidth=width;x.beginPath();points.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();}
 function drawBack(x,n,F=430){
  const p=profile(n);if(!p||!x)return false;
  const W=x.canvas.width,cam=Number(n.cam)||0,t=clock(),[accent,dark]=themes[p];
  x.save();x.imageSmoothingEnabled=false;x.beginPath();x.rect(0,0,W,F);x.clip();
  if(p==='garden'||p==='square'){
   // Distant crowns, then separate swaying branches; all behind live actors.
   repeat(W,cam,.24,300,(px,i)=>{
    const top=F-260-(Math.abs(i)%3)*18,sway=Math.sin(t*.6+i)*3;
    rect(x,dark,.35,px+48,top+15,9,F-top-48);
    for(let k=0;k<4;k++){const cy=top+k*17;rect(x,p==='square'?'#5b3c56':'#304b40',.24,px+18+sway-k*5,cy,70+k*9,24);}
    line(x,'#839a85',.19,[[px+52,F-65],[px+52,top+36],[px+82+sway,top+12]],2);
   });
   repeat(W,cam,.58,430,(px,i)=>{
    const sway=Math.sin(t*.7+i)*4;
    line(x,dark,.55,[[px-20,0],[px+18,65],[px+58+sway,96]],5);
    for(let k=0;k<4;k++)rect(x,p==='square'?'#bd809e':'#456650',.32,px+22+k*13+sway,60+k*7,15,6);
   });
   for(let i=0;i<14;i++){const span=W+60,px=((i*157-cam*.35+t*5)%span+span)%span-30,py=F-35-((i*47+t*6)%(F-100));rect(x,p==='square'?'#d69bb4':accent,.26,px+Math.sin(t+i)*4,py,3,2);}
  }else if(p==='foundry'){
   repeat(W,cam,.28,410,(px,i)=>{
    rect(x,dark,.48,px+58,F-232,25,167);rect(x,'#5a6465',.22,px+58,F-232,25,3);
    for(let k=0;k<7;k++){const rise=(t*12+k*17+i*5)%115;rect(x,'#89989a',.09*(1-rise/115),px+57+Math.sin(rise/30+i)*13,F-238-rise,27+rise*.25,13);}
   });
   repeat(W,cam,.62,490,(px,i)=>{
    line(x,'#253d46',.65,[[px,0],[px,72],[px+135,72],[px+155,92]],5);
    const y=91+Math.sin(t*.65+i)*4;line(x,'#647b80',.38,[[px+135,73],[px+135,y+48]],2);rect(x,'#394a50',.6,px+130,y+47,11,12);
    rect(x,accent,.4+Math.sin(t*1.2+i)*.07,px+16,80,37,3);
   });
  }else if(p==='orbit'){
   repeat(W,cam,.10,420,(px,i)=>{
    for(let k=0;k<9;k++)rect(x,'#bfd8e9',.25+(k%3)*.08,px+k*43,F-300+(k*37+Math.abs(i)*13)%180,k%3?1:2,1);
    line(x,'#48687c',.28,[[px+20,F-230],[px+20,F-100],[px+150,F-100]],3);
   });
   repeat(W,cam,.48,420,(px,i)=>{
    rect(x,dark,.65,px,0,12,F-45);rect(x,'#55758a',.27,px+10,0,2,F-45);
    line(x,'#567e96',.28,[[px+12,95],[px+104,95],[px+142,134]],2);
    const phase=(t*.09+i*.23)%1;rect(x,accent,.26,px+26+phase*70,98,9,2);
   });
   for(let i=0;i<14;i++){const px=((i*173-cam*.22+t*3)%(W+40)+W+40)%(W+40)-20;rect(x,accent,.25,px,F-80-(i*29+t*4)%(F-140),2,2);}
  }else if(['detention','core','surveillance'].includes(p)){
   repeat(W,cam,.32,340,(px,i)=>{
    const y=F-220;rect(x,'#07121c',.62,px+65,y,106,62);rect(x,'#4f6d78',.27,px+65,y,106,2);
    for(let k=0;k<5;k++){rect(x,accent,.12,px+74,y+10+k*9,80-(k*17%37),2);rect(x,accent,.30,px+74+((t*13+k*19+i*7)%75),y+10+k*9,5,2);}
    // Soft inspection light stays within the recessed service bay.
    const scan=y+6+(t*8+i*13)%48;rect(x,accent,.08,px+69,scan,98,5);
   });
   repeat(W,cam,.68,520,(px,i)=>{
    rect(x,dark,.55,px+15,0,7,F-40);line(x,'#69818a',.24,[[px+18,0],[px+18,110],[px+52,126]],2);
    rect(x,accent,.35+Math.sin(t+i)*.06,px+48,126,12,3);
   });
  }else if(p==='wharf'){
   repeat(W,cam,.20,420,(px,i)=>{
    line(x,'#41616c',.33,[[px+40,F-70],[px+40,F-250],[px+180,F-250],[px+180,F-170]],3);
    line(x,'#41616c',.24,[[px+40,F-250],[px+95,F-290],[px+180,F-250]],2);
    for(let k=0;k<9;k++)rect(x,accent,.14,px+k*29+Math.sin(t*.6+k)*5,F-48+(k%3)*6,17+(k%2)*11,1);
   });
   repeat(W,cam,.60,470,(px,i)=>{line(x,'#677477',.4,[[px,0],[px+Math.sin(t*.5+i)*5,150]],2);rect(x,dark,.65,px-4,149,9,16);});
  }else if(p==='airfield'){
   repeat(W,cam,.22,480,(px,i)=>{
    rect(x,dark,.45,px+70,F-220,37,150);rect(x,'#53707a',.30,px+57,F-228,63,20);
    rect(x,accent,.35+Math.sin(t*.8+i)*.08,px+64,F-221,49,3);
    line(x,'#82928f',.35,[[px+220,F-240],[px+220,F-90]],2);
    const sway=Math.sin(t*1.4+i)*5;line(x,'#b99972',.45,[[px+220,F-237],[px+253,F-231+sway],[px+270,F-234+sway]],6);
   });
  }else{
   repeat(W,cam,.23,300,(px,i)=>{
    const top=F-240-Math.abs(i%3)*22;rect(x,dark,.42,px+40,top,65,F-top-70);
    for(let k=0;k<4;k++)rect(x,accent,.12+.03*Math.sin(t*.4+i+k),px+49,top+17+k*24,9,6);
   });
   repeat(W,cam,.6,450,(px,i)=>{
    line(x,'#334f5c',.55,[[px,0],[px,95],[px+84,95]],3);
    rect(x,accent,.22+.04*Math.sin(t+i),px+25,97,45,3);
   });
  }
  x.restore();backDraws++;return true;
 }
 function drawFront(x,n,F=430){
  const p=profile(n);if(!p||!x)return false;
  const W=x.canvas.width,H=x.canvas.height,cam=Number(n.cam)||0,t=clock(),[accent,dark]=themes[p];
  x.save();x.beginPath();x.rect(0,F+20,W,Math.max(0,H-F-20));x.clip();
  const garden=p==='garden'||p==='square';
  if(!garden){
   // Perspective joints recede below the gameplay floor, adding volume without
   // advertising extra platforms. Camera-relative seams move with the near plane.
   const vanishing=W*.52-cam*.08,depth=Math.max(0,H-F-20);
   repeat(W,cam,1.08,190,(px,i)=>{
    const far=vanishing+(px-vanishing)*.16;
    line(x,'#010911',.20,[[far,F+20],[px,H]],2);
    line(x,'#718792',.065,[[far+2,F+20],[px+2,H]],1);
   });
   for(let k=1;k<7;k++){
    const y=F+20+depth*(k/7)**2;
    rect(x,'#010911',.17,0,y,W,2);rect(x,'#697d89',.055,0,y+2,W,1);
   }
  }
  repeat(W,cam,1.14,180,(px,i)=>{
   if(garden){for(let k=0;k<5;k++){const y=H-6;line(x,dark,.8,[[px+k*7,y+6],[px+k*7+Math.sin(t*.9+i+k)*2,y-6-k%3*3]],2);}}
   else{rect(x,'#06101b',.78,px,H-12,98,12);rect(x,'#44606a',.38,px,H-12,98,1);rect(x,accent,.21,px+8,H-7,22,2);}
  });
  if(p==='wharf'||p==='city'||p==='airfield'||p==='foundry')repeat(W,cam,.86,270,(px,i)=>{for(let k=0;k<5;k++)rect(x,accent,.055,px+Math.sin(t*.7+i+k)*5,F+24+k*4,36-k*5,1);});
  x.restore();frontDraws++;return true;
 }
 root.TechOpsWorldDepth={profile,update,clock,drawBack,drawFront,status:()=>({profile:profile(current),time:clock(),backDraws,frontDraws,ownsCollision:false})};
})(typeof globalThis!=='undefined'?globalThis:this);
