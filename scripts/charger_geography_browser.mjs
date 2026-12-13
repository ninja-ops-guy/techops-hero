#!/usr/bin/env node
// From game/: node scripts/charger_geography_browser.mjs
// GEO_BASELINE=<commit SHA> adds a before/after sheet with the same eight drives.
// This fixture runs only Charger and street art modules on a blank page. No title, save slot,
// web server or world cheats. Use charger_roam_browser.mjs for full-game checks.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const out=resolve(process.env.GEO_OUT_DIR||'/tmp/charger-geography');
const baseline=process.env.GEO_BASELINE;
if(baseline)assert.match(baseline,/^[\da-f]{7,40}$/i);
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
const errors=[];
const writeImage=(name,url)=>writeFile(resolve(out,name+'.jpg'),Buffer.from(url.split(',')[1],'base64'));

async function localAssets(page){
  // Local requests supply the real hand-painted plates for ownership checks.
  // This fixture never visits an external site or starts the campaign.
  await page.route('**/*',route=>{
    const path=new URL(route.request().url()).pathname.slice(1);
    if(!path)return route.fulfill({contentType:'text/html',body:'<!doctype html><body></body>'});
    const plate=/^assets\/(visual-combat|good-dogs-retro)\/[a-z-]+\.(webp|png)$/.test(path);
    const pack=/^parts\/campaign_bg[2]?_[a-z_]+_p\d+\.js$/.test(path);
    if(!plate&&!pack)return route.abort();
    return route.fulfill({path:resolve(path)});
  });
  await page.goto('https://streets.invalid/');
}
async function arrivals(page){
  const authored=['home','longwharf','industrial','waldo','props'];
  await page.waitForFunction(ids=>ids.every(id=>TechOpsSceneArt.image(id)),authored,{timeout:5000});
  // Reproduce the normal production install, including the shared suburb_rift
  // backdrops that would otherwise mask the two new streets after decoding.
  await page.evaluate(async()=>{
    if(!await TechOpsNightProductionAssets.install())throw Error('Night plates failed to install');
    await Promise.all(Object.values(NM_BG734).map(im=>im.decode()));
  });
  const result=await page.evaluate(ids=>{
    const art=TechOpsSceneArt,streets=['downtown','wooster','suburbs','airport'],floor=430;
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const platforms=[[300,330,130],[560,262,110],[820,340,150],[1100,270,120],[1380,338,140]];
    function surface(w,h){
      const c=document.createElement('canvas');c.width=w;c.height=h;
      return c.getContext('2d',{willReadFrequently:true});
    }
    function frame(district,w,h,cam,flags={}){
      const ctx=surface(w,h);
      const n={district,street:1,cam,platforms:platforms.map(([x,y,w])=>({x,y,w,h:14})),...flags};
      const snap=JSON.stringify(n),label=district+' '+w+'px, cam '+cam;
      const platform=n.platforms.find(p=>p.x>=cam&&p.x<cam+w-20);
      const ledge=()=>ctx.getImageData(platform.x-cam,platform.y,20,3).data;
      const back=art.drawBackdrop(ctx,n,floor),road=art.drawGround(ctx,n,floor);
      const before=ledge(),supports=art.drawPlatforms(ctx,n,floor);
      check(JSON.stringify(n)===snap,label+' modified the street');
      if(Object.keys(flags).length){
        check(!back&&!road&&!supports,label+' took over '+JSON.stringify(flags));
        check(!ctx.getImageData(0,0,w,h).data.some(Boolean),label+' painted a reserved district');
        return;
      }
      check(back&&road&&supports,label+' missing layer '+[back,road,supports]);
      check(ledge().some((v,i)=>v!==before[i]),label+' platform does not follow camera');
      for(const y of [floor-1,floor,floor+1,h-1]){
        const row=ctx.getImageData(0,y,w,1).data;
        check(row.every((v,i)=>i%4!==3||v===255),label+' open seam at '+y);
      }
      return ctx.canvas;
    }
    for(const district of streets){
      for(const flags of [{_sector04:true},{_nightwalker:true},{_v736:{m:3}}])
        frame(district,960,540,0,flags);
      // Substitute a decoded, unaliased plate in this disposable page only.
      // Its existing owner must regain every layer.
      const original=NM_BG734[district];
      try{
        NM_BG734[district]=art.image('home');
        const ctx=surface(960,540),n={district,cam:0,platforms:[]};
        for(const hook of ['drawBackdrop','drawGround','drawPlatforms'])
          check(!art[hook](ctx,n,floor),district+' took over a supplied image');
      }finally{
        if(original)NM_BG734[district]=original;
        else delete NM_BG734[district];
      }
    }
    check(art.key({_v736:{m:1}})==='gooddogs-home'&&art.key({_v736:{m:7}})==='warden','Mission owner lost');
    const plates=ids.filter(id=>id!=='props');
    const sheets={};
    // The original districts should still paint their own decoded source in
    // both layers. Record the entire city in one overview at a shared scale.
    window.streetRenders=new Map();
    const city=surface(2*640,4*392);
    city.fillStyle='#071622';city.fillRect(0,0,1280,1568);
    city.font='bold 17px sans-serif';city.fillStyle='#a7eadd';
    for(const [i,district] of [...streets,...plates].entries()){
      const x=(i%2)*640,y=Math.floor(i/2)*392;
      city.fillText(TechOpsRideRoam.places[district].district,x+12,y+23);
      if(streets.includes(district)){
        const image=frame(district,960,540,0);
        window.streetRenders.set(district,image);
        city.drawImage(image,x,y+32,640,360);
      }
      else{
        const quiet=district==='home'||district==='waldo';
        const ctx=surface(960,540),n={district,street:1,cam:0,
          platforms:quiet?[]:platforms.map(([x,y,w])=>({x,y,w,h:14}))};
        check(art.key(n)===district&&art.ready(n),district+' missing authored art');
        const original=ctx.drawImage.bind(ctx),image=art.image(district);
        let used=false;
        ctx.drawImage=(src,...args)=>{if(src===image)used=true;original(src,...args);};
        for(const hook of ['drawBackdrop','drawGround',...(quiet?[]:['drawPlatforms'])]){
          used=false;
          check(art[hook](ctx,n,floor)&&used,district+' skipped original source in '+hook);
        }
        window.streetRenders.set(district,ctx.canvas);
        city.drawImage(ctx.canvas,x,y+32,640,360);
      }
    }
    sheets['arrivals-city']=city.canvas.toDataURL('image/jpeg',.95);
    for(const [w,h] of [[1280,720],[960,540],[390,720]]){
      const sheet=surface(w*2,(h+32)*streets.length);
      sheet.fillStyle='#071622';sheet.fillRect(0,0,sheet.canvas.width,sheet.canvas.height);
      sheet.font='bold 17px sans-serif';sheet.fillStyle='#a7eadd';
      for(const [row,district] of streets.entries()){
        for(const [col,cam] of [0,400].entries()){
          const x=col*w,y=row*(h+32),place=TechOpsRideRoam.places[district];
          sheet.fillText(place.district+' / '+place.street+' · '+cam,x+12,y+23);
          sheet.drawImage(frame(district,w,h,cam),x,y+32);
        }
      }
      sheets['arrivals-'+w]=sheet.canvas.toDataURL('image/jpeg',.95);
    }
    return {sheets,streets,plates};
  },authored);
  for(const [id,data] of Object.entries(result.sheets))await writeImage(id,data);
  return {districts:result.streets,authored:result.plates,views:24};
}
async function run(ref){
  let page=await browser.newPage({viewport:{width:1280,height:720}});
  page.on('pageerror',e=>errors.push(e.message));
  const hashes={};
  try{
    if(!ref)await localAssets(page);
    for(const file of ['runtime_ride.css','runtime_ride_roam.js','runtime_ride_art.js','runtime_ride_map.js',
      'runtime_ride_radio.js','runtime_ride.js',...(ref?[]:['runtime_scene_art.js','night_production_assets.js'])]){
      const code=ref?execFileSync('git',['show',ref+':'+file],{encoding:'utf8'}):await readFile(file,'utf8');
      hashes[file]=createHash('sha256').update(code).digest('hex');
      if(file.endsWith('.css'))await page.addStyleTag({content:code});
      else if(file==='runtime_ride.js')await page.addScriptTag({content:
        '(()=>{const module={exports:{}};\n'+code+'\nwindow.fixture=module.exports;})();'});
      else await page.addScriptTag({content:code});
    }
    const streets=ref?null:await arrivals(page);
    const result=await page.evaluate(old=>{
      const roads=window.TechOpsRideRoam,ride=window.TechOpsRide;
      const ids=Object.keys(roads.graph);
      const routes=ids.flatMap(a=>roads.graph[a].map(b=>[a,b]));
      const names={downtown:'Downtown',home:'Home Street',suburbs:'Suburbs',waldo:'Waldo’s Place',
        wooster:'Wooster Square',industrial:'Industrial District',longwharf:'Long Wharf',airport:'Airport Road'};
      const gallery=['home-downtown','downtown-wooster','suburbs-waldo','wooster-industrial',
        'downtown-longwharf','longwharf-airport','downtown-home','downtown-suburbs'];
      const views={},green={},edges=[],crossings=new Map();
      const check=(ok,msg)=>{if(!ok)throw Error(msg);};
      const canvas=(w,h)=>{
        const el=document.createElement('canvas');el.width=w;el.height=h;return el;
      };
      const survey=canvas(4*512,Math.ceil(routes.length/4)*320);
      const strip=canvas(960,gallery.length*302);
      const sample=canvas(80,45).getContext('2d',{willReadFrequently:true});
      // Compare the high rooflines above the road signs. Count vertical
      // contrast on each scanline so a camera pan can't pass as a new skyline.
      // 360 State has a broad flat crown. The church spires are much narrower.
      function roofWidth(image){
        const w=230,h=22;
        const c=canvas(w,h).getContext('2d');
        c.imageSmoothingEnabled=false;
        c.drawImage(image,2*170,2*32,2*w,2*h,0,0,w,h);
        const p=c.getImageData(0,0,w,h).data;
        let widest=0;
        for(let y=1;y<h;y++){
          let count=0;
          for(let x=0;x<w;x++){
            const i=(y*w+x)*4,j=i-w*4;
            if(Math.max(Math.abs(p[i]-p[j]),Math.abs(p[i+1]-p[j+1]),Math.abs(p[i+2]-p[j+2]))>100)count++;
          }
          widest=Math.max(widest,count);
        }
        return widest;
      }
      function panel(sheet,x,y,width,src,label){
        const c=sheet.getContext('2d');
        c.fillStyle='#061523';c.fillRect(x,y,width,32);
        c.font='bold 16px sans-serif';c.fillStyle='#b0f9ed';c.fillText(label,x+12,y+22);
        c.drawImage(src,x,y+32,width,width*9/16);
      }
      function trace(a,b){
        const line=document.createElementNS('http://www.w3.org/2000/svg','path');
        line.setAttribute('d',roads.track(a,b));
        const len=line.getTotalLength();
        check(Number.isFinite(len)&&len>0,'Empty route '+a+' to '+b);
        return t=>line.getPointAtLength(len*t);
      }
      // Compare against the actual atlas silhouette, independent of route data.
      // This catches bridges drifting onto dry land when the shore is revised.
      function coastline(){
        const n={district:'downtown',done:{},drive:{to:'longwharf'}};
        check(fixture.start(n.drive)&&roads.begin(n),'Map launch failed');
        const holder=document.body.appendChild(document.createElement('div'));
        const dispose=TechOpsRideMap.show(holder,roads.map(n,names),()=>{},()=>{});
        const land=new Path2D(holder.querySelector('#ra-land path').getAttribute('d'));
        dispose();holder.remove();
        return p=>sample.isPointInPath(land,p.x,p.y);
      }
      const onLand=old?null:coastline();
      for(const [i,[a,b]] of routes.entries()){
        const id=a+'-'+b,label=names[a]+' → '+names[b];
        check(roads.adjacent(b,a),id+' missing return');
        if(!old){
          const forward=trace(a,b),reverse=trace(b,a);
          const [x,y]=roads.points[a];
          check(Math.hypot(forward(0).x-x*10,forward(0).y-y*8)<.1,id+' misaligned origin');
          const route=roads.course(a,b,0);
          check(onLand(forward(0)),id+' origin is in water');
          if(route.crossing)check(!onLand(forward(route.span)),id+' named crossing is on land');
          else for(let k=1;k<100;k++)check(onLand(forward(k/100)),id+' crosses water without a bridge');
          for(let k=0;k<=20;k++){
            const t=k/20,p=forward(t),q=reverse(1-t);
            const f=roads.course(a,b,t),r=roads.course(b,a,1-t);
            check(Math.hypot(p.x-q.x,p.y-q.y)<.25,id+' return geometry diverges');
            check(Math.hypot(p.x-f.x,p.y-f.y)<.5,id+' road diverges from GPS');
            check(Math.abs(Math.abs(f.heading-r.heading)-180)<.01,id+' opposite headings disagree');
            check(Math.abs(f.curve)<=1&&f.compass,id+' missing bearing or bad curvature');
            check(f.road===r.road&&f.crossing===r.crossing,id+' crossing mismatch');
            if(f.crossing){
              check(Math.abs(f.span+r.span-1)<1e-8&&Math.abs(f.offset+r.offset)<1e-8,id+' misplaced crossing');
              crossings.set(f.road,f.crossing);
            }
          }
        }
        // Waldo cannot launch a drive. Reach his outgoing roads through a
        // real junction from an adjacent district, then release GPS parking.
        const via=a==='waldo';
        const n={district:via?'suburbs':a,done:{},drive:{to:via?a:b}};
        const s={nightMode:n};
        const gas=new Set(['gas']);
        check(fixture.start(n.drive)&&roads.begin(n),id+' failed to launch');
        if(via)check(roads.navigate(n,b),id+' GPS failed');
        function advanceUntil(condition){
          for(let j=0;j<1000;j++){
            if(condition())return;
            ride.advance(n,.05,gas);
          }
          throw Error(id+' stalled');
        }
        if(via){
          advanceUntil(()=>n.drive.to===b);
          check(roads.navigate(n,null),id+' GPS release failed');
        }
        const len=roads.distance(a,b),r=n.drive.ride;
        const geographic=old?null:roads.course(a,b,0);
        const edge={from:a,to:b,meters:len,crossing:geographic?.crossing,frames:[]};
        fixture.steer(r,1);
        const steps=[3,len*.28,len*.5,len-39,len-2];
        if(edge.crossing)steps.push(len*geographic.span);
        for(const meters of steps.sort((a,b)=>a-b)){
          advanceUntil(()=>r.meters>=meters);
          const snapshot=JSON.stringify(n);
          const model=roads.scene(n.drive);
          check(model.from===a&&model.to===b&&fixture.valid(n.drive),id+' bad leg');
          if(!old)check(JSON.stringify(model.course)===JSON.stringify(roads.course(a,b,r.meters/len)),
            id+' scene and map disagree');
          check(ride.present(s,n),id+' render '+window.__rideError);
          check(JSON.stringify(n)===snapshot,id+' rendering changed state');
          if(!old){
            const label=document.getElementById('ride-road').textContent;
            check(label.startsWith(model.course.compass+' '),id+' inconsistent HUD direction');
            check(document.getElementById('ride-dest').textContent===roads.places[b].district,
              id+' inconsistent district name');
            if(edge.crossing&&meters===len*geographic.span){
              const crossing={q:'Q Bridge',mill:'Mill River',ferry:'Ferry St Bridge'}[edge.crossing];
              check(label.includes(crossing),id+' missing crossing name');
            }
          }
          const image=document.querySelector('#night-ride canvas');
          sample.drawImage(image,0,0,80,45);
          const pixels=sample.getImageData(0,0,80,45).data;
          const colors=new Set(new Uint32Array(pixels.buffer)).size;
          check(colors>100,id+' low detail or blank canvas');
          edge.frames.push({meters:r.meters,colors});
          if(meters===len*.28){
            panel(survey,i%4*512,Math.floor(i/4)*320,512,image,label);
            if(gallery.includes(id))views[id]=image.toDataURL('image/jpeg',.96);
          }
          if(!old&&b==='downtown'&&(a==='home'||a==='longwharf')&&meters===len*.5){
            const width=roofWidth(image);
            green[a]=image.toDataURL('image/jpeg',.97);
            edge.roofWidth=width;
          }
          if(gallery.includes(id)&&(meters===len*.28||meters===len-39))
            panel(strip,meters===len*.28?0:480,gallery.indexOf(id)*302,480,image,label);
        }
        const next=n.drive.roam.next;
        advanceUntil(()=>n.drive.to===next);
        check(n.drive.roam.from===b&&fixture.valid(n.drive),id+' bad transition');
        check(ride.present(s,n),id+' junction '+window.__rideError);
        edges.push(edge);
        ride.release();
      }
      if(!old){
        const width=from=>edges.find(e=>e.from===from&&e.to==='downtown')?.roofWidth;
        check(width('home')>width('longwharf')+25,
          'Expected a broader 360 State roofline than the Green spires, got '+width('home')+' and '+width('longwharf'));
        check(crossings.get('longwharf-airport')==='q'&&[...crossings.values()].filter(x=>x==='q').length===1,
          'Q Bridge must appear only between Long Wharf and Airport Road');
        check(crossings.get('industrial-airport')==='ferry','Missing Ferry Street crossing');
        check([...crossings.values()].filter(x=>x==='mill').length===4,'Missing Mill River approaches');
      }
      check(Object.keys(views).length===gallery.length,'Missing district view');
      return {edges,views,green,gallery,strip:strip.toDataURL('image/jpeg',.94),survey:survey.toDataURL('image/jpeg',.94)};
    },Boolean(ref));
    if(!ref){
      await page.setViewportSize({width:390,height:844});
      for(const [a,b] of [['longwharf','airport'],['wooster','industrial'],['home','downtown']]){
        await page.evaluate(([from,to])=>{
          const n={district:from,done:{},drive:{to}},gas=new Set(['gas']);
          fixture.start(n.drive);
          TechOpsRideRoam.begin(n);
          const len=TechOpsRideRoam.distance(from,to);
          const t=TechOpsRideRoam.course(from,to,0).span;
          const target=len*(t===null ? .28 : t-(to==='airport' ? .14 : .085));
          for(let i=0;i<1000&&n.drive.ride.meters<target;i++)TechOpsRide.advance(n,.05,gas);
          if(n.drive.ride.meters<target)throw Error('Portrait drive stalled');
          if(!TechOpsRide.present({nightMode:n},n))throw Error(window.__rideError);
          for(const key of ['ride-map','ride-park','ride-turn','ride-radio','ride-pause']){
            const button=document.getElementById(key);
            const {x,y,width,height}=button.getBoundingClientRect();
            if(width<44||height<44||!button.contains(document.elementFromPoint(x+width/2,y+height/2)))
              throw Error('Unusable portrait control '+key);
          }
        },[a,b]);
        await page.screenshot({path:resolve(out,'phone-'+a+'-'+b+'.png')});
        await page.evaluate(()=>TechOpsRide.release());
      }
    }
    if(!ref){
      // Compare the actual approach and the stationary street at the same
      // scale. The two views use their own production rendering paths.
      // Drop the fixture's decoded street plates, terrain and GPS before
      // allocating the tall contact sheet. Keep the street pixels lossless.
      const gallery=await page.evaluate(()=>({
        streets:Object.fromEntries(Array.from(window.streetRenders,([id,canvas])=>[id,canvas.toDataURL('image/png')])),
        places:TechOpsRideRoam.places
      }));
      await page.close();
      page=await browser.newPage();
      page.on('pageerror',e=>errors.push(e.message));
      const sheet=await page.evaluate(async({views,green,ids,streets,places})=>{
        const out=document.createElement('canvas');out.width=1512;out.height=684+ids.length*482;
        const c=out.getContext('2d'),text=(s,x,y,size,ink,font='sans-serif')=>{
          c.fillStyle=ink;c.font='bold '+size+'px '+font;c.fillText(s,x,y);
        };
        const mint='#70ffe2',pink='#ff8ec5',white='#f4f2ff',bar='#201c46';
        const photo=async(src,x,y)=>{
          const shot=new Image();shot.src=src;await shot.decode();
          c.drawImage(shot,x,y,720,405);
        };
        c.fillStyle='#0b0921';c.fillRect(0,0,out.width,out.height);
        text('DEFIED STARS   /   TECHOPS HERO',32,40,21,mint,'monospace');
        c.textAlign='right';text('NIGHT CRAWLER   /   NEW HAVEN, CT',1480,40,21,pink,'monospace');
        c.textAlign='left';text('New Haven in Motion',32,112,60,white);
        for(const [x,key,title,landmarks,accent] of [
          [32,'home','From Home Street','CITY HALL  /  360 STATE',mint],
          [760,'longwharf','From Long Wharf','THE GREEN  /  HARKNESS',pink]
        ]){
          c.fillStyle=bar;c.fillRect(x,144,720,59);
          c.fillStyle=accent;c.fillRect(x,144,6,59);
          text(title,x+22,183,27,white);
          c.textAlign='right';text(landmarks,x+700,182,20,accent,'monospace');c.textAlign='left';
          await photo(green[key],x,203);
        }
        text('ON THE ROAD',32,650,23,mint,'monospace');
        text('AT STREET LEVEL',760,650,23,mint,'monospace');
        for(const [i,id] of ids.entries()){
          const to=id.split('-')[1],info=places[to],y=666+482*i;
          c.fillStyle=bar;c.fillRect(32,y,1448,59);
          c.fillStyle=info.accent;c.fillRect(32,y,6,59);
          text('0'+(i+1),56,y+38,25,info.accent,'monospace');
          text(info.district,116,y+39,29,white);
          text(info.street.toUpperCase()+(info.street===info.area?'':'   /   '+info.area.toUpperCase()),762,y+38,23,info.accent,'monospace');
          await photo(views[id],32,y+59);
          await photo(streets[to],760,y+59);
        }
        return out.toDataURL('image/jpeg',.95);
      },{views:result.views,green:result.green,ids:result.gallery,...gallery});
      await writeImage('approach-and-arrival',sheet);
    }
    return {...result,hashes,streets};
  }finally{await page.close();}
}
try{
  const current=await run();
  assert.equal(current.edges.length,28);
  const report={browser:browser.version(),hashes:current.hashes,edges:current.edges,streets:current.streets};
  await writeImage('roads',current.survey);
  await writeImage('approaches',current.strip);
  if(baseline){
    const prior=await run(baseline);
    report.baseline={commit:baseline,hashes:prior.hashes};
    const page=await browser.newPage();
    const url=await page.evaluate(async({ids,old,now,sha})=>{
      const sheet=document.createElement('canvas');sheet.width=1600;sheet.height=ids.length*486;
      const c=sheet.getContext('2d');
      c.fillStyle='#071622';c.fillRect(0,0,sheet.width,sheet.height);
      c.font='bold 18px sans-serif';c.fillStyle='#a7eadd';
      for(const [i,id] of ids.entries())for(const [x,src,title] of [[0,old,sha],[800,now,'Current']]){
        const image=new Image();image.src=src[id];await image.decode();
        c.fillText(title+'   /   '+id.replace('-',' → '),x+14,i*486+24);
        c.drawImage(image,x,i*486+36,800,450);
      }
      return sheet.toDataURL('image/jpeg',.94);
    },{ids:current.gallery,old:prior.views,now:current.views,sha:baseline});
    await writeImage('comparison',url);
    await page.close();
  }
  assert.deepEqual(errors,[]);
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
  console.log('PASS',current.edges.length,'directed roads,',current.edges.reduce((n,e)=>n+e.frames.length,0),
    'road views, every following junction, three portrait layouts and',current.streets.views,'street views.',out);
}finally{await browser.close();}
