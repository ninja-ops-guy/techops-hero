#!/usr/bin/env node
// node scripts/charger_motion_browser.mjs
// MOTION_SHOTS='{"wooster":{"time":8.2,"meters":68}}' changes gallery shots only.
// This fixture renders the production art with the car held at known poses.
// Use charger_roam_browser.mjs for live driving, controls and save integrity.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const out=resolve(process.env.MOTION_OUT_DIR||'/tmp/charger-motion');
const overrides=JSON.parse(process.env.MOTION_SHOTS||'{}');
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH||undefined});
const report={browser:browser.version(),hashes:{},errors:[],status:'running'};
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true});
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',request=>report.errors.push('Unexpected request '+request.url().slice(0,100)));
  for(const file of ['runtime_ride_roam.js','runtime_ride_art.js']){
    const code=await readFile(new URL('../'+file,import.meta.url),'utf8');
    report.hashes[file]=createHash('sha256').update(code).digest('hex');
    await page.addScriptTag({content:code});
  }
  const result=await page.evaluate(overrides=>{
    const roads=window.TechOpsRideRoam,art=window.TechOpsRideArt;
    const shots={
      downtown:{from:'longwharf',time:1,meters:37},
      wooster:{from:'downtown',time:1.2,meters:62},
      longwharf:{from:'downtown',time:1.6,meters:38},
      industrial:{from:'wooster',time:2,meters:43},
      suburbs:{from:'downtown',time:9,meters:64},
      waldo:{from:'suburbs',time:5.3,meters:70},
      home:{from:'downtown',time:6,meters:58},
      airport:{from:'longwharf',time:.65,meters:65}
    };
    function check(ok,reason){if(!ok)throw new Error(reason);}
    for(const key of Object.keys(overrides))check(Object.hasOwn(shots,key),'Unknown shot '+key);
    function surface(w,h){
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const c=canvas.getContext('2d',{willReadFrequently:true});
      c.imageSmoothingEnabled=false;return c;
    }
    const world=surface(1280,720),probe=surface(640,360);
    const W=probe.canvas.width,H=probe.canvas.height;
    const samples=[],failures=[];
    let count=0;
    function pose(to,{from,time,meters,lane=0,speed=0}){
      const length=roads.distance(from,to),progress=meters/length;
      check(length>0&&progress>=0&&progress<=1&&Number.isFinite(time)&&time>=0&&
        Math.abs(lane)<=1&&speed>=0&&speed<=100,'Invalid shot for '+to);
      const course=Object.freeze(roads.course(from,to,progress));
      return {from,to,course,time,meters,progress,length,speed,lane,curve:0,aspect:16/9,
        traffic:Object.freeze([]),brake:false,impact:0,reduced:false};
    }
    function render(scene){
      const before=JSON.stringify(scene);
      world.clearRect(0,0,1280,720);
      art.draw(world,Object.freeze(scene));
      check(JSON.stringify(scene)===before,'Renderer changed telemetry for '+scene.to);
      count++;
      // Compare the native pixel grid, before JPEG encoding or gallery labels.
      probe.clearRect(0,0,W,H);probe.drawImage(world.canvas,0,0,W,H);
      const raw=probe.getImageData(0,0,W,H).data;
      const pixels=new Uint32Array(raw.buffer);
      for(let i=3;i<raw.length;i+=4){
        if(raw[i]!==255)throw new Error(scene.to+' uncovered pixel '+((i-3)/4)+' at curve '+scene.curve);
      }
      for(const x of [0,W-1]){
        const edge=new Set();
        for(let y=0;y<H;y++)edge.add(pixels[y*W+x]);
        check(edge.size>12,scene.to+' blank vertical edge at '+x);
      }
      for(const y of [0,H-8]){
        const edge=new Set(pixels.subarray(y*W,(y+8)*W));
        check(edge.size>3,scene.to+' blank horizontal edge at '+y);
      }
      return pixels;
    }
    function delta(a,b,top=0,bottom=H){
      let diff=0;
      for(let i=top*W;i<bottom*W;i++)if(a[i]!==b[i])diff++;
      return diff;
    }
    for(const [to,{from}] of Object.entries(shots)){
      // A stationary camera isolates independent environmental animation.
      // Keep the empty traffic array and all road inputs identical.
      const scene=pose(to,{from,time:3.1,meters:57}),later={...scene,time:5.25};
      const first=render(scene),repeat=delta(first,render(scene));
      const advance=render(later);
      const sky=delta(first,advance,0,54),skyline=delta(first,advance,54,144);
      const street=delta(first,advance,144,226);
      const still=render({...scene,reduced:true});
      const reduced=delta(still,render({...later,reduced:true}));
      const left=render({...scene,lane:-1}),right=render({...scene,lane:1});
      // Compare only the backdrop, well above car, road paint and wheel spray.
      const laneLandmarks=delta(left,right,65,132),laneSky=delta(left,right,0,32);
      for(const curve of [-.9,.9])render({...scene,curve});
      // A long stop reverses the signed offset of the left sidewalk.
      // It must still wrap into a valid sprite and preserve a stable pose.
      for(const time of [325.2,14630.5,85821.25])render({...scene,time});
      const seek=delta(first,render(scene));
      samples.push({from,to,repeat,seek,sky,skyline,street,reduced,laneLandmarks,laneSky});
      if(repeat||seek)failures.push(to+' is sensitive to frame history');
      if(sky<8)failures.push(to+' sky appears static');
      if(skyline+street<24)failures.push(to+' skyline and street appear static');
      if(reduced)failures.push(to+' moved while reduced motion was enabled');
      if(laneLandmarks<=laneSky)failures.push(to+' far sky should drift less than landmarks');
      if(laneLandmarks<100)failures.push(to+' has no visible lane response in the landmark band');
    }

    const margin=32,gutter=16,header=142,label=54,row=H+label+20;
    const w=W*2+margin*2+gutter,h=header+4*row+margin-20;
    const gallery=surface(w,h),mint='#7af8da',ice='#f6f6ff',violet='#beb6e0';
    const mono='ui-monospace, "DejaVu Sans Mono", monospace';
    function text(value,x,y,size,ink,font=mono,align='left'){
      gallery.textAlign=align;gallery.fillStyle=ink;
      gallery.font='bold '+size+'px '+font;gallery.fillText(value,x,y);
    }
    gallery.fillStyle='#0c0b20';gallery.fillRect(0,0,w,h);
    text('DEFIED STARS   /   TECHOPS HERO',margin,42,19,mint);
    text('NIGHT CRAWLER',w-margin,42,19,violet,mono,'right');
    text('New Haven in Motion',margin,109,58,ice,'sans-serif');
    text('CONNECTICUT    /    AFTER DARK',w-margin,106,18,violet,mono,'right');
    const selected={};
    for(const [i,to] of Object.keys(shots).entries()){
      const shot={speed:52,...shots[to],...overrides[to]};
      const scene=pose(to,shot);
      scene.curve=shot.curve??scene.course.curve*.73;
      check(Number.isFinite(scene.curve)&&Math.abs(scene.curve)<=1,'Invalid bend for '+to);
      render(scene);
      selected[to]={...shot,curve:scene.curve};
      const x=margin+(i%2)*(W+gutter),y=header+Math.floor(i/2)*row;
      const info=roads.places[to];
      gallery.fillStyle='#201e40';gallery.fillRect(x,y,W,label);
      gallery.fillStyle=info.accent;gallery.fillRect(x,y,5,label);
      text('0'+(i+1),x+20,y+35,21,mint);
      text(info.district,x+67,y+36,25,ice,'sans-serif');
      text(info.street.toUpperCase(),x+W-18,y+34,18,violet,mono,'right');
      gallery.drawImage(probe.canvas,x,y+label);
    }
    return {count,samples,failures,selected,jpeg:gallery.canvas.toDataURL('image/jpeg',.96)};
  },overrides);
  const {jpeg,...summary}=result;
  Object.assign(report,summary);
  await writeFile(resolve(out,'motion.jpg'),Buffer.from(jpeg.split(',')[1],'base64'));
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.failures,[],JSON.stringify(report.samples));
  report.status='passed';
  console.log('PASS',report.samples.length,'districts,',report.count,'frames, ambient animation, lane parallax, reduced motion and deterministic replay.',out);
}catch(error){
  report.status='failed';report.failure=error.message;throw error;
}finally{
  await browser.close();
  await writeFile(resolve(out,'report.json'),JSON.stringify(report,null,2));
}
