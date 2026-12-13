/* Scene presentation for the five real-frame overpaints. No story state,
 * collision changes, listeners, timers or renderer wrappers. Existing owners
 * call these layer hooks; unavailable art returns to their established fallback. */
(function(root){
  'use strict';
  const images={},specs=Object.freeze({
    warden:{src:'assets/good-dogs-retro/arena.png',ground:668/852,accent:'#ffc36b'},
    industrial:{src:'assets/visual-combat/industrial.webp',ground:.60,accent:'#ffba55'},
    longwharf:{src:'assets/visual-combat/longwharf.webp',ground:.60,accent:'#5ae0d1'},
    home:{src:'assets/visual-combat/home.webp',ground:490/793,doorSourceX:1368,accent:'#ffd395'},
    waldo:{src:'assets/visual-combat/waldo.webp',ground:500/793,worldWidth:1800,accent:'#ffd395'},
    'gooddogs-home':{src:'assets/visual-combat/gooddogs-home.webp',ground:.61,accent:'#ffd395'}
  });
  function key(n){if(!n||n._sector04)return null;if(n._v736)return Number(n._v736.m)===1?'gooddogs-home':Number(n._v736.m)===7?'warden':null;return specs[n.district]?n.district:null;}
  function image(id){
    if(!images[id]&&root.Image){const im=new root.Image();images[id]=im;im.decoding='async';im.src=specs[id]?.src||(id==='props'?'assets/visual-combat/waldo-props.png':'');im.onerror=()=>{root.__sceneArtError=im.src;};}
    const im=images[id];return im&&im.complete&&im.naturalWidth?im:null;
  }
  // The property owner suppresses its legacy building and dish together.
  // Swap only when both authored layers have decoded, preserving visible
  // interaction targets if the separate prop atlas is slow or fails to load.
  function ready(n){const id=key(n);return !!(id&&image(id)&&(id!=='waldo'||image('props')));}
  function clip(x,y,h){x.beginPath();x.rect(0,y,x.canvas.width,h);x.clip();}
  function architecture(x,im,sw,sy,cam,F){
    const W=x.canvas.width,travel=Math.max(0,1800-W),scale=Math.max((W+travel*.18)/sw,F/sy),width=sw*scale;
    x.drawImage(im,0,0,sw,sy,-cam*.18,F-sy*scale,width,sy*scale);
  }
  function panoramaWidth(id,im){
    const spec=specs[id];
    return spec.doorSourceX?(root.TechOpsNightRuntime?.HOME_X||1560)*im.naturalWidth/spec.doorSourceX:spec.worldWidth;
  }
  // Separate camera planes make the hangar read as a deep mechanical space.
  // Use the gameplay-owned clock: no extra loop, and menus freeze the scene.
  function drawHangarDepth(x,n,F,foreground){
    const W=x.canvas.width,H=x.canvas.height,cam=Number(n.cam)||0;
    const t=root.TechOpsGoodDogsRetro?.sceneTime()||0;
    x.save();
    if(foreground){
      clip(x,F+30,Math.max(0,H-F-30));
      // Near-camera steel sill and cable housings stay below the combat plane.
      const y=H-22;
      x.fillStyle='#040d17';x.fillRect(0,y,W,22);
      x.fillStyle='#244854';x.fillRect(0,y,W,2);
      for(let i=Math.floor(cam*1.22/320)-1;i<(cam*1.22+W)/320+1;i++){
        const px=Math.round(i*320-cam*1.22);
        x.fillStyle='#06121e';x.fillRect(px,y-18,76,38);
        x.fillStyle='#31515c';x.fillRect(px+3,y-18,70,2);
        x.fillStyle='#97642c';for(let k=0;k<4;k++)x.fillRect(px+12+k*12,y-10,5,7);
      }
    }else{
      clip(x,0,F);
      // Fans and service lights inhabit the middle distance, ahead of the plate.
      for(let i=Math.floor(cam*.38/340)-1;i<(cam*.38+W)/340+1;i++){
        const px=Math.round(i*340+170-cam*.38),cy=F-205;
        x.fillStyle='rgba(2,12,23,.65)';x.fillRect(px-48,cy-48,96,96);
        x.strokeStyle='#244b59';x.lineWidth=3;x.strokeRect(px-48,cy-48,96,96);
        x.save();x.translate(px,cy);x.rotate(t*.45+i);
        x.fillStyle='#193b49';
        for(let k=0;k<4;k++){x.rotate(Math.PI/2);x.beginPath();x.moveTo(5,-4);x.lineTo(35,-17);x.lineTo(29,9);x.lineTo(6,7);x.fill();}
        x.restore();x.fillStyle='#427080';x.fillRect(px-4,cy-4,8,8);
        x.fillStyle='#071924';for(let k=-32;k<=32;k+=16)x.fillRect(px-43,cy+k,86,2);
        const pulse=.75+Math.sin(t*1.4+i)*.15;
        x.fillStyle=`rgba(66,211,234,${pulse})`;x.fillRect(px-23,cy+59,46,3);
        x.fillStyle='rgba(59,192,214,.045)';x.beginPath();x.moveTo(px-22,cy+62);x.lineTo(px+22,cy+62);x.lineTo(px+88,F);x.lineTo(px-88,F);x.fill();
      }
      // Thin service uprights have their own parallax and end behind the actors.
      for(let i=Math.floor(cam*.65/510)-1;i<(cam*.65+W)/510+1;i++){
        const px=Math.round(i*510+70-cam*.65);
        x.fillStyle='rgba(3,14,25,.72)';x.fillRect(px,0,16,F);
        x.fillStyle='rgba(75,123,139,.45)';x.fillRect(px+13,0,2,F);
        for(let y=75;y<F-25;y+=85){x.fillStyle='#203942';x.fillRect(px-2,y,20,5);}
      }
      // Sparse drifting dust and segmented steam, deliberately low contrast.
      for(let i=0;i<26;i++){
        const px=((i*137.3-cam*.28+t*(2+i%3))% (W+40)+W+40)%(W+40)-20;
        const py=F-35-((i*53+t*(3+i%2))%Math.max(1,F-90));
        x.fillStyle=i%3?'rgba(121,183,193,.24)':'rgba(255,205,131,.35)';x.fillRect(Math.round(px),Math.round(py),2,2);
      }
      for(let i=0;i<5;i++){
        const px=i*410+255-cam*.52;
        for(let k=0;k<5;k++){
          const rise=(t*19+k*13+i*11)%68;
          x.fillStyle=`rgba(129,187,195,${.07*(1-rise/68)})`;
          x.fillRect(Math.round(px+Math.sin(t*.7+k)*7-rise*.12),Math.round(F-18-rise),12+rise*.35,6);
        }
      }
    }
    x.restore();
  }
  // Keep the light and its reflection on one projection, even where the
  // painted floor scrolls faster than the distant harbor.
  function nightLights(x,n,id,im,sy,F){
    if(!['industrial','longwharf','home','waldo'].includes(id))return;
    const house=id==='home'||id==='waldo',w=x.canvas.width,cam=Math.max(0,Number(n.cam)||0);
    const scale=house?panoramaWidth(id,im)/im.naturalWidth:Math.max((w+Math.max(0,1800-w)*.18)/im.naturalWidth,F/sy);
    root.TechOpsRideArt?.nightLights?.(x,n,id,house?-cam:-cam*.18,F-sy*scale,im.naturalWidth*scale,im.naturalHeight*scale);
  }
  function drawBackdrop(x,n,F=430){
    if(!ready(n))return root.TechOpsRideArt?.street?.(x,n,F,'sky')||false;
    const id=key(n),im=image(id);
    const sy=Math.round(im.naturalHeight*specs[id].ground),cam=Math.max(0,Number(n.cam)||0),sw=im.naturalWidth;
    x.save();x.imageSmoothingEnabled=false;clip(x,0,F);
    if(id==='home'||id==='waldo'){
      // A continuous panorama shares the interaction plane and ground scale.
      // Home's authored APT 4B door is anchored at HOME_X. Waldo's full property
      // spans the existing world, with its porch and garage over their hotspots.
      const width=panoramaWidth(id,im),scale=width/sw;
      x.drawImage(im,0,0,sw,sy,-cam,F-sy*scale,width,sy*scale);
    }else if(id==='gooddogs-home'){
      // The new house/yard plate must still lead to the established garage and
      // false-wall location. Share that source with the third prologue shot.
      const blend=Math.max(0,Math.min(1,(cam-280)/380)),home=root.TechOpsGoodDogsHomeScene;
      const garage=blend>0&&home&&home.drawWorldBack(x,n,F,true);
      x.globalAlpha=garage?1-blend:1;architecture(x,im,sw,sy,cam,F);x.globalAlpha=1;
    }else architecture(x,im,sw,sy,cam,F);
    nightLights(x,n,id,im,sy,F);
    if(id==='warden')drawHangarDepth(x,n,F,false);
    x.restore();return true;
  }
  function drawGround(x,n,F=430){
    if(!ready(n))return root.TechOpsRideArt?.street?.(x,n,F,'road')||false;
    const id=key(n),im=image(id);
    const sy=Math.round(im.naturalHeight*specs[id].ground),sh=im.naturalHeight-sy,H=x.canvas.height;
    x.save();x.imageSmoothingEnabled=false;clip(x,F,H-F);
    if(id==='home'||id==='waldo'){
      const width=panoramaWidth(id,im),height=Math.max(H-F,sh*width/im.naturalWidth);
      x.drawImage(im,0,sy,im.naturalWidth,sh,-(Number(n.cam)||0),F,width,height);
    }else{
      const scale=Math.max(.64,(H-F)/sh),width=im.naturalWidth*scale,offset=-((Number(n.cam)||0)%width);
      for(let dx=offset;dx<x.canvas.width;dx+=width)x.drawImage(im,0,sy,im.naturalWidth,sh,dx,F,width,sh*scale);
    }
    nightLights(x,n,id,im,sy,F);
    if(id==='warden')drawHangarDepth(x,n,F,true);
    x.restore();return true;
  }
  function drawPlatforms(x,n,F=430){
    if(!ready(n))return root.TechOpsRideArt?.street?.(x,n,F,'platforms')||false;
    const id=key(n),im=image(id),cam=n.cam||0,accent=specs[id].accent;
    x.save();x.imageSmoothingEnabled=false;
    for(const p of n.platforms||[]){
      const px=Math.round(p.x-cam);if(px+p.w<0||px>x.canvas.width)continue;
      if(id==='industrial'||id==='longwharf'){
        const rect=id==='industrial'?[280,142,790,36]:[10,706,1200,36];
        // Textured fascia and full-height structural posts, behind live actors.
        for(const sx of [px+7,px+p.w-12]){
          x.fillStyle='#0a141b';x.fillRect(sx,p.y+10,7,Math.max(0,F-p.y-10));
          x.fillStyle='#52676c';x.fillRect(sx+1,p.y+10,1,Math.max(0,F-p.y-10));
        }
        x.drawImage(im,...rect,px,p.y,p.w,17);
      }else if(id==='gooddogs-home'){
        // Reuse the authored porch's wooden posts and stair fascia. Supports
        // register every climbable surface to the yard, including tall ledges.
        const height=Math.max(0,F-p.y-8);
        if(height)for(const sx of [px+7,px+p.w-17])x.drawImage(im,927,390,17,140,sx,p.y+8,10,height);
        x.drawImage(im,740,588,145,18,px,p.y,p.w,14);
      }else{
        const sy=Math.round(im.naturalHeight*specs[id].ground);
        x.drawImage(im,420,sy,360,30,px,p.y,p.w,14);
      }
      x.fillStyle=accent;x.globalAlpha=.8;x.fillRect(px,p.y,p.w,2);x.globalAlpha=1;
    }
    x.restore();return true;
  }
  function drawProp(x,name,cx,base,height){
    const im=image('props'),i={mower:0,grill:1,dish:2,chest:3}[name];if(!im||i===undefined)return false;
    const sourceHeights=[106,94,102,77],scale=height/sourceHeights[i];
    x.save();x.imageSmoothingEnabled=false;x.drawImage(im,i*160,0,160,144,cx-80*scale,base-138*scale,160*scale,144*scale);x.restore();return true;
  }
  function drawPropertyProps(x,n,F=430){
    if(n.district!=='waldo'||!ready(n)||!image('props'))return false;
    const cam=n.cam||0;drawProp(x,'mower',340-cam,F,66);drawProp(x,'grill',560-cam,F,66);drawProp(x,'dish',1420-cam,F,94);drawProp(x,'chest',1252-cam,F,62);return true;
  }
  function drawDomesticCinematic(x,pan=0){
    const n={_v736:{m:1},cam:pan};return drawBackdrop(x,n,351)&&drawGround(x,n,351);
  }
  root.TechOpsSceneArt={VERSION:2,specs,key,image,ready,drawBackdrop,drawGround,drawPlatforms,drawProp,drawPropertyProps,drawDomesticCinematic};
  Object.keys(specs).forEach(image);image('props');
})(typeof globalThis!=='undefined'?globalThis:this);
