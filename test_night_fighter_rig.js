'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),zlib=require('node:zlib');
let passed=0;
function test(name,fn){fn();passed++;console.log('PASS '+name);}
// Independent byte identities of the production K sheets. A renderer change
// must not quietly replace the approved source art with a new interpretation.
const APPROVED={
  action:{src:'assets/v736/k_action_atlas.png',width:2016,height:920,cell:288,cellH:184,columns:7,count:30,sha256:'6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb'},
  studio:{src:'assets/v736/k_studio_atlas.png',width:1632,height:1024,cell:272,cellH:256,columns:6,count:24,sha256:'6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667'}
};
const json=value=>JSON.stringify(value);
const plain=value=>JSON.parse(json(value));
function freeze(value){if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;}
// Independent image probes selected from the original sheets during visual
// review. In particular the pale impact core must survive background cleanup.
const PIXEL_PROBES={
  action:{
    remove:[
      [140,901,230,233,240],[1892,162,230,233,240],[1262,533,230,233,240],[1818,528,234,236,242],
      [368,714,234,236,242],[1888,717,230,233,240],[1272,150,230,233,240],[90,918,154,155,163],
      // Secondary crouch, locomotion and down-pose pockets found in R2 review.
      [1856,150,249,250,254],[1920,175,240,241,247],[1888,125,239,251,243],
      [188,112,226,228,235],[442,137,249,250,254],[1830,728,240,241,247],
      [150,179,137,139,148],[438,179,113,114,128],[676,179,146,147,156],[984,179,146,147,156],
      [1825,176,249,250,254],[1823,175,154,155,163],[1858,174,249,250,254],[1948,179,71,74,77]
    ],
    keep:[[100,912,30,33,57],[171,913,12,13,13],[140,761,38,40,44],[1976,490,180,243,181],[467,653,47,96,56],[1822,175,1,1,2],[1828,175,84,86,91]]
  },
  studio:{
    remove:[[56,1020,168,170,173],[671,958,254,254,254],[1465,758,161,162,172]],
    keep:[[120,1010,20,25,27],[240,877,157,209,146],[370,977,15,25,37],[681,994,250,251,251],[649,979,218,188,98]]
  }
};
const decoded=new Map();
function decodeApproved(src){
  if(decoded.has(src))return decoded.get(src);
  const data=fs.readFileSync(src),chunks=[];let width=0,height=0,colorType=0,palette=null,alpha=null,ended=false;
  assert.equal(data.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  for(let at=8;at<data.length;){
    const length=data.readUInt32BE(at),type=data.toString('ascii',at+4,at+8),start=at+8,end=start+length;
    assert(end+4<=data.length,'complete PNG chunk');
    if(type==='IHDR'){
      width=data.readUInt32BE(start);height=data.readUInt32BE(start+4);
      assert.equal(data[start+8],8,'8-bit source');colorType=data[start+9];assert([3,6].includes(colorType),'indexed or RGBA source');
      assert.equal(data[start+10],0);assert.equal(data[start+11],0);assert.equal(data[start+12],0,'noninterlaced source');
    }else if(type==='PLTE')palette=data.subarray(start,end);
    else if(type==='tRNS')alpha=data.subarray(start,end);
    else if(type==='IDAT')chunks.push(data.subarray(start,end));
    else if(type==='IEND'){ended=true;break;}
    at=end+4;
  }
  assert(ended&&width>0&&height>0&&chunks.length>0,'complete source image');
  const raw=zlib.inflateSync(Buffer.concat(chunks)),channels=colorType===3?1:4,stride=width*channels,filtered=Buffer.alloc(height*stride);
  assert.equal(raw.length,height*(stride+1),'exact decoded scanline length');
  for(let y=0;y<height;y++){
    const source=y*(stride+1),filter=raw[source],row=y*stride;
    assert(filter>=0&&filter<=4,'valid PNG row filter');
    for(let x=0;x<stride;x++){
      const left=x>=channels?filtered[row+x-channels]:0,up=y?filtered[row+x-stride]:0,upperLeft=y&&x>=channels?filtered[row+x-stride-channels]:0;
      let prediction=0;
      if(filter===1)prediction=left;
      else if(filter===2)prediction=up;
      else if(filter===3)prediction=Math.floor((left+up)/2);
      else if(filter===4){
        const p=left+up-upperLeft,a=Math.abs(p-left),b=Math.abs(p-up),c=Math.abs(p-upperLeft);
        prediction=a<=b&&a<=c?left:b<=c?up:upperLeft;
      }
      filtered[row+x]=(raw[source+1+x]+prediction)&255;
    }
  }
  let pixels=filtered;
  if(colorType===3){
    assert(palette&&palette.length>0&&palette.length%3===0,'indexed source has a complete palette');
    pixels=Buffer.alloc(width*height*4);
    for(let i=0;i<filtered.length;i++){
      const index=filtered[i],entry=index*3,target=i*4;assert(entry+2<palette.length,'source index belongs to palette');
      pixels[target]=palette[entry];pixels[target+1]=palette[entry+1];pixels[target+2]=palette[entry+2];
      pixels[target+3]=alpha&&index<alpha.length?alpha[index]:255;
    }
  }
  const result={width,height,pixels};decoded.set(src,result);return result;
}
function setup({pendingK=false,dimensions={},canvasMode='offscreen',canvasFailure=null,pixelCanvas=false}={}){
  const images=[],canvases=[],r={console,performance:{now:()=>0},TechOpsCombatLab:{ROSTER:{k:{},felicia:{},iona:{},mike:{}}}};
  r.globalThis=r;r.S={};
  class Canvas{
    constructor(width=0,height=0){
      if(canvasFailure==='constructor')throw Error('fixture canvas construction failure');
      this.width=width;this.height=height;this.calls=[];canvases.push(this);
      this.context={
        drawImage:(image,...args)=>{
          this.calls.push(['drawImage',image,...args]);
          if(canvasFailure==='draw')throw Error('fixture source draw failure');
          assert.deepEqual(args,[0,0],'the source sheet is copied 1:1 without resampling');
          this.original=image;
          if(pixelCanvas){
            const source=decodeApproved(image.src);
            assert.equal(this.width,source.width);assert.equal(this.height,source.height);
            this.pixels=Buffer.from(source.pixels);
          }
        },
        clearRect:(x,y,w,h)=>{
          this.calls.push(['clearRect',x,y,w,h]);
          if(canvasFailure==='clear')throw Error('fixture alpha clear failure');
          assert([x,y,w,h].every(Number.isInteger));assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=this.width&&y+h<=this.height);
          if(pixelCanvas)for(let row=y;row<y+h;row++)this.pixels.fill(0,(row*this.width+x)*4,(row*this.width+x+w)*4);
        },
        getImageData:()=>{throw Error('runtime must not read back source pixels');}
      };
      if(canvasFailure==='missing-clear')delete this.context.clearRect;
      if(canvasFailure==='missing-draw')delete this.context.drawImage;
    }
    getContext(kind){assert.equal(kind,'2d');return canvasFailure==='context'?null:this.context;}
  }
  if(canvasMode==='offscreen'||canvasMode==='both')r.OffscreenCanvas=canvasFailure==='offscreen-constructor'?class{constructor(){throw Error('fixture offscreen unavailable');}}:Canvas;
  if(canvasMode==='dom'||canvasMode==='both')r.document={createElement:tag=>{assert.equal(tag,'canvas');return new Canvas();}};
  r.Image=class{
    constructor(){this.complete=false;this.naturalWidth=0;this.naturalHeight=0;images.push(this);}
    set src(value){
      this.source=value;
      const asset=Object.values(APPROVED).find(a=>a.src===value);
      this.expected=asset?[asset.width,asset.height]:value.includes('bicycle')?[1254,1254]:value.includes('iona')?[1536,1024]:[704,1024];
      if(!asset||!pendingK)this.load();
    }
    get src(){return this.source;}
    load(){this.complete=true;[this.naturalWidth,this.naturalHeight]=dimensions[this.source]||this.expected;if(this.onload)this.onload();}
    fail(){this.complete=true;this.naturalWidth=0;this.naturalHeight=0;if(this.onerror)this.onerror(new Error('fixture image unavailable'));}
  };
  for(const f of ['night_combat.js','night_move_atlas.js','night_move_visuals.js','night_k_fighter.js','iona_nightwalker.js','night_reference_visuals.js'])vm.runInNewContext(fs.readFileSync(f,'utf8'),r);
  const n={x:600,y:396,w:22,h:34,district:'industrial',hp:100,face:1,onGround:true,enemies:[],_combatLab:{actor:'k'},_nightCombat:{time:0}};
  r.S.nightMode=n;return {r,n,rig:r.TechOpsKFighter,images,canvases};
}
function recording({rasterOnly=false}={}){
  const calls=[],draws=[],stack=[];let mirror=1;
  const allowed=new Set(['save','restore','translate','scale','rotate','drawImage']);
  const ctx=new Proxy({}, {
    get:(_,name)=>(...args)=>{
      if(rasterOnly)assert(allowed.has(name),'approved K renderer cannot draw a replacement design with '+String(name));
      calls.push([name,...args]);
      if(name==='save')stack.push(mirror);
      else if(name==='restore')mirror=stack.pop()??1;
      else if(name==='scale')mirror*=Math.sign(args[0]);
      else if(name==='drawImage')draws.push({image:args[0],source:args.slice(1,5),destination:args.slice(5),mirror});
      for(const value of args)if(typeof value==='number')assert(Number.isFinite(value),'finite canvas '+String(name));
    },set:()=>true
  });
  return {ctx,calls,draws};
}
function attack(r,n,kind,time,face=1){
  const move=r.TechOpsNightCombat.MOVES[kind];
  n._nightCombat={time,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face}};
  return r.TechOpsNightMoves.sample(n,999999);
}
function validSample(rig,sample){
  const frame=rig.FRAMES[sample.key],asset=rig.ASSETS[sample.atlas];
  assert(frame&&asset,'sample selects an approved semantic frame');
  assert.equal(sample.atlas,frame.atlas);assert.equal(sample.sourceFace,frame.sourceFace);
  assert.deepEqual(plain(sample.source),plain(frame.source));assert.deepEqual(plain(sample.pivot),plain(frame.pivot));
  assert(Number.isFinite(sample.clock));assert(Number.isFinite(sample.scale)&&sample.scale>0);
  assert(Object.isFrozen(sample));assert(Object.isFrozen(sample.source));assert(Object.isFrozen(sample.pivot));
}

test('K binds only the unchanged approved production PNGs with exact decoded dimensions',()=>{
  const {rig,images}=setup();assert.equal(rig.VERSION,3);assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
  assert.deepEqual(Object.keys(rig.ASSETS).sort(),['action','studio']);assert(Object.isFrozen(rig.ASSETS));
  for(const [key,expected] of Object.entries(APPROVED)){
    const asset=rig.ASSETS[key],bytes=fs.readFileSync(expected.src);assert(Object.isFrozen(asset));
    for(const [field,value] of Object.entries(expected))assert.equal(asset[field],value,key+' '+field);
    assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16),expected.width);assert.equal(bytes.readUInt32BE(20),expected.height);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),expected.sha256);
    assert(Number.isFinite(asset.referenceHeight)&&asset.referenceHeight>0&&asset.referenceHeight<=asset.height);
  }
  assert.deepEqual(images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).map(im=>im.src).sort(),Object.values(APPROVED).map(a=>a.src).sort(),'both sheets are warmed once');
});
test('Every K semantic rectangle belongs to the approved atlas and uses frozen metadata',()=>{
  const {rig}=setup();assert(Object.isFrozen(rig.FRAMES));
  for(const key of ['ready','run0','run1','run2','dash','slide','crouch','punch','kick','rise','slam','hurt','down','guard','orb','reach'])assert(rig.FRAMES[key],'missing K pose '+key);
  for(const [key,frame] of Object.entries(rig.FRAMES)){
    const asset=rig.ASSETS[frame.atlas];assert(asset,'known atlas for '+key);assert(Object.isFrozen(frame));
    assert(Number.isInteger(frame.index)&&frame.index>=0&&frame.index<asset.count,key+' valid source cell');
    assert(Object.isFrozen(frame.source));assert(Object.isFrozen(frame.pivot));
    assert.equal(frame.source.length,4);assert.equal(frame.pivot.length,2);
    const [x,y,w,h]=frame.source;assert([x,y,w,h,...frame.pivot].every(Number.isFinite),key+' finite geometry');
    assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=asset.width&&y+h<=asset.height,key+' rectangle within source PNG');
    assert([-1,1].includes(frame.sourceFace),key+' explicit source facing');
  }
  assert.equal(rig.FRAMES.kick.sourceFace,1,'the approved back-kick cel strikes right with its raised boot, despite the leftward head pose');
});
test('K selects authored contact poses using the shared paused combat timeline',()=>{
  const {r,n,rig}=setup();
  for(const [kind,key] of [['jab','punch'],['cross','punch'],['kick','kick'],['k-rise','rise'],['k-descent','slam']]){
    n.onGround=kind!=='k-descent';const move=r.TechOpsNightCombat.MOVES[kind];
    const pose=attack(r,n,kind,move.windup),selected=rig.sample(n,pose,999999);validSample(rig,selected);
    assert.equal(selected.key,key,kind+' authored contact pose');assert.equal(selected.clock,move.windup);
  }
  n.onGround=true;
  const windup=rig.sample(n,attack(r,n,'jab',0),999999);
  const contact=rig.sample(n,attack(r,n,'jab',70),999999);
  const recovery=rig.sample(n,attack(r,n,'jab',229),999999);
  assert.notEqual(windup.key,contact.key,'anticipation does not show the strike early');
  assert.notEqual(recovery.key,contact.key,'recovery returns from the strike pose');
});
test('A real slide uses approved action cel 4 while a deliberate sweep retains the kick cel when paused',()=>{
  const {r,n,rig}=setup(),combat=r.TechOpsNightCombat;delete n._nightCombat;
  assert(combat.slide(n,1));
  for(const dt of [.05,.05,.02])combat.tick(n,dt,{});
  const slidePose=r.TechOpsNightMoves.sample(n,1000),slide=rig.sample(n,slidePose,1000);validSample(rig,slide);
  assert.equal(slidePose.kind,'sweep','shared timeline represents the movement slide as sweep');
  assert.equal(slidePose.phase,'hold');assert.equal(slide.key,'slide');assert.equal(slide.atlas,'action');
  assert.equal(rig.FRAMES[slide.key].index,4);
  r.S.paused=true;const frozenSlide=json(n);combat.tick(n,.05,{});
  assert.equal(json(n),frozenSlide);assert.equal(json(rig.sample(n,r.TechOpsNightMoves.sample(n,999999),999999)),json(slide));
  r.S.paused=false;assert(combat.kick(n,{s:true}),'down + kick deliberately cancels the mature slide into a sweep');
  assert.equal(n._nightCombat.slide,null);assert.equal(n._nightCombat.attack.kind,'sweep');
  for(const dt of [.05,.04])combat.tick(n,dt,{});
  const sweep=rig.sample(n,r.TechOpsNightMoves.sample(n,1000),1000);validSample(rig,sweep);
  assert.equal(sweep.key,'kick','an actual sweep attack still uses the approved striking cel');
  r.S.paused=true;const frozenSweep=json(n);combat.tick(n,.05,{});
  assert.equal(json(n),frozenSweep);assert.equal(json(rig.sample(n,r.TechOpsNightMoves.sample(n,999999),999999)),json(sweep));
});
test('K sampling and raster drawing are immutable, clock-bound and free of procedural likeness drawing',()=>{
  const {r,n,rig}=setup(),pose=attack(r,n,'kick',120,-1);freeze(n);freeze(pose);
  const before=json(n),poseBefore=json(pose),sample=rig.sample(n,pose,1000);validSample(rig,sample);
  assert.equal(json(rig.sample(n,pose,999999)),json(sample),'wall clock cannot animate a paused fight');
  assert.throws(()=>{sample.source[0]=-1;},TypeError);
  const {ctx,draws}=recording({rasterOnly:true});
  assert.equal(rig(ctx,pose.kind,pose.frame,pose.face,999999,sample),true);
  assert.equal(draws.length,1,'one authored raster cel, with no ghosted replacement');
  assert.equal(draws[0].image.__spriteSource,rig.ASSETS[sample.atlas].src);
  assert.equal(draws[0].image.src,undefined,'the original opaque sheet is never drawn directly');
  assert.deepEqual(draws[0].source,plain(sample.source));assert.equal(draws[0].destination.length,4);
  assert(draws[0].destination[2]>0&&draws[0].destination[3]>0);
  assert.equal(json(n),before);assert.equal(json(pose),poseBefore);
});
test('K back-kick boot follows the locked strike direction in either direction',()=>{
  for(const face of [-1,1]){
    const {r,n,rig}=setup();n.face=-face;const pose=attack(r,n,'kick',110,face),sample=rig.sample(n,pose,0);
    const before=json(n),{ctx,draws}=recording();
    assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,600,396,999999));
    assert.equal(draws.length,1);assert.equal(draws[0].image.__spriteSource,rig.ASSETS[sample.atlas].src);
    assert.equal(draws[0].mirror,face,'the raised striking boot follows attack facing, not head gaze or a later turn');
    assert.equal(json(n),before);
  }
});
test('All K combat, locomotion and recovery samples draw finite approved source geometry',()=>{
  const {r,n,rig}=setup();
  for(const kind of ['jab','cross','launcher','uppercut','low','kick','rising-kick','sweep','air','air-kick','air-slam','air-down','k-rise','k-descent']){
    const move=r.TechOpsNightCombat.MOVES[kind];n.onGround=!kind.startsWith('air')&&kind!=='k-descent';
    for(const time of [0,Math.max(0,move.windup-1),move.windup,move.recovery-1]){
      const pose=attack(r,n,kind,time),sample=rig.sample(n,pose,time);validSample(rig,sample);
      const {ctx,draws}=recording({rasterOnly:true});assert(rig(ctx,kind,pose.frame,pose.face,time,sample));
      assert.equal(draws.length,1);assert.equal(draws[0].image.__spriteSource,rig.ASSETS[sample.atlas].src);
    }
  }
  // Grab/throw are separate core state transitions, not MOVES entries.
  for(const kind of ['idle','walk','run','jump','dash','block','hurt','down','get-up','grab','throw','throw-up','throw-down']){
    const pose=freeze({kind,frame:2,face:1,age:120,phase:kind.startsWith('throw')?'contact':'recovery',progress:.5,motion:{}});
    const sample=rig.sample(n,pose,1000);validSample(rig,sample);
    const {ctx,draws}=recording({rasterOnly:true});assert(rig(ctx,kind,2,1,1000,sample));assert.equal(draws.length,1);
  }
});
test('K clock replacement and retry cannot retain a previous down or attack sample',()=>{
  const {r,n,rig}=setup();n.hp=0;n._nightCombat.time=2000;
  const down=rig.sample(n,r.TechOpsNightMoves.sample(n),2000);assert.equal(down.key,'down');
  n.hp=100;n._nightCombat={time:0};n.face=-1;
  const recovered=rig.sample(n,r.TechOpsNightMoves.sample(n),4000);validSample(rig,recovered);
  const fresh=setup();fresh.n.face=-1;
  assert.equal(json(recovered),json(fresh.rig.sample(fresh.n,fresh.r.TechOpsNightMoves.sample(fresh.n),4000)));
  assert.equal(recovered.clock,0);assert.notEqual(recovered.key,'down');
});
test('Selecting K warms both sheets, waits for exact-size decoding and reports an explicit unavailable state on error',()=>{
  const {rig,images,n}=setup({pendingK:true}),pending=recording({rasterOnly:true});
  assert.equal(rig(pending.ctx,'idle',0,1,0,rig.sample(n,null,0)),false);assert.equal(pending.draws.length,0);
  const sheets=images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src));assert.equal(sheets.length,2,'initial K draw warms both sheets before an attack');
  assert.equal(rig.ready(),false);assert.equal(rig.status(),'loading');
  sheets[0].load();assert.equal(rig.ready(),false,'one loaded sheet is not complete readiness');
  sheets[1].load();assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
  const broken=setup({pendingK:true});broken.rig.ready();
  broken.images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).forEach(im=>im.fail());
  assert.equal(broken.rig.ready(),false);assert.equal(broken.rig.status(),'unavailable');
});
test('Missing K art remains owned by K and cannot fall through to Mike or a drawn replacement',()=>{
  const {r,n,rig,images}=setup({pendingK:true}),pose=attack(r,n,'jab',70),sample=rig.sample(n,pose,0);
  rig.ready();images.filter(im=>Object.values(APPROVED).some(a=>a.src===im.src)).forEach(im=>im.fail());
  const direct=recording({rasterOnly:true});assert.equal(rig(direct.ctx,'jab',1,1,70,sample),false);assert.equal(direct.draws.length,0);
  const bound=recording();assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(bound.ctx,n,600,396,70));
  assert.equal(bound.draws.length,0,'neither Mike nor another character can stand in for K');
  assert(bound.calls.some(([name,text])=>name==='fillText'&&/K.*(?:unavailable|loading)/i.test(text)),'visible K asset status');
});
test('A decoded K image with different dimensions is rejected before drawing',()=>{
  const {r,n,rig}=setup({dimensions:{[APPROVED.action.src]:[2015,920],[APPROVED.studio.src]:[1632,1023]}});
  assert.equal(rig.ready(),false);assert.equal(rig.status(),'unavailable');
  const pose=attack(r,n,'kick',110),sample=rig.sample(n,pose,0),{ctx,draws}=recording({rasterOnly:true});
  assert.equal(rig(ctx,'kick',1,1,110,sample),false);assert.equal(draws.length,0);
});
test('Reviewed K alpha spans are immutable, ordered and bounded by their original sheets',()=>{
  const {rig}=setup();assert(Object.isFrozen(rig.ALPHA_MASKS));
  assert.deepEqual(Object.keys(rig.ALPHA_MASKS).sort(),['action','studio']);
  for(const [key,spans] of Object.entries(rig.ALPHA_MASKS)){
    const asset=APPROVED[key];assert(Object.isFrozen(spans));assert(spans.length>0,key+' has reviewed background removals');
    assert.equal(spans.length%3,0,'complete [y,x,length] triples');
    let priorY=-1,priorEnd=0;
    for(let i=0;i<spans.length;i+=3){
      const [y,x,length]=spans.slice(i,i+3);
      assert([y,x,length].every(Number.isInteger));
      assert(y>=0&&y<asset.height&&x>=0&&length>0&&x+length<=asset.width,key+' mask stays within original PNG');
      assert(y>priorY||(y===priorY&&x>=priorEnd),key+' mask is ordered without overlaps');
      priorY=y;priorEnd=x+length;
    }
    assert.throws(()=>{spans[0]=-1;},TypeError);
  }
});
test('K prepares each transparent sheet once and renders only the cached source-bound surface',()=>{
  const {rig,images,canvases,n}=setup();
  const empty=rig.alphaStatus();assert(Object.isFrozen(empty));
  for(const status of Object.values(empty)){
    assert(Object.isFrozen(status));assert.equal(status.prepared,false);assert.equal(status.preparations,0);assert.equal(status.removedPixels,0);assert.equal(status.failed,false);
  }
  assert.equal(canvases.length,0,'diagnostics cannot trigger preparation');
  assert.equal(rig.ready(),true);assert.equal(canvases.length,2);
  const initial=rig.alphaStatus();
  for(const [key,asset] of Object.entries(APPROVED)){
    const surface=canvases.find(canvas=>canvas.__spriteSource===asset.src),status=initial[key];
    assert(surface);assert.equal(surface.width,asset.width);assert.equal(surface.height,asset.height);
    assert.equal(surface.original,images.find(image=>image.src===asset.src),'prepared pixels come from the registered image');
    assert.equal(surface.context.imageSmoothingEnabled,false);
    assert.equal(surface.calls.filter(([name])=>name==='drawImage').length,1);
    assert.equal(surface.calls.filter(([name])=>name==='clearRect').length,rig.ALPHA_MASKS[key].length/3);
    assert.equal(status.prepared,true);assert.equal(status.preparations,1);assert.equal(status.failed,false);
    assert.equal(status.removedPixels,rig.ALPHA_MASKS[key].reduce((sum,value,index)=>sum+(index%3===2?value:0),0));
  }
  const callCounts=canvases.map(canvas=>canvas.calls.length),draw=recording({rasterOnly:true});
  for(let frame=0;frame<100;frame++){
    assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
    assert(rig(draw.ctx,'idle',frame%4,1,frame*16,rig.sample(n,null,frame*16)));
  }
  assert.equal(canvases.length,2);assert.deepEqual(canvases.map(canvas=>canvas.calls.length),callCounts,'playback cannot redraw or remask an atlas');
  assert.equal(json(rig.alphaStatus()),json(initial));assert.equal(draw.draws.length,100);
  assert(draw.draws.every(entry=>entry.image===canvases.find(canvas=>canvas.__spriteSource===APPROVED.action.src)));
});
test('K transparency preparation supports DOM canvas and a failed OffscreenCanvas constructor',()=>{
  for(const options of [{canvasMode:'dom'},{canvasMode:'both',canvasFailure:'offscreen-constructor'}]){
    const {rig,canvases,n}=setup(options);assert.equal(rig.ready(),true);assert.equal(rig.status(),'ready');
    assert.equal(canvases.length,2);const draw=recording({rasterOnly:true});
    assert(rig(draw.ctx,'idle',0,1,0,rig.sample(n,null,0)));
    assert.equal(draw.draws[0].image.__spriteSource,APPROVED.action.src);
    for(const state of Object.values(rig.alphaStatus()))assert.equal(state.preparations,1);
  }
});
test('Canvas construction, context, drawing or clearing failure cannot expose an unclean K sheet',()=>{
  const cases=[{canvasMode:'none'},...['constructor','context','missing-draw','missing-clear','draw','clear'].map(canvasFailure=>({canvasFailure}))];
  for(const options of cases){
    const {r,n,rig,canvases}=setup(options);assert.equal(rig.ready(),false,json(options));assert.equal(rig.status(),'unavailable');
    const first=json(rig.alphaStatus()),calls=canvases.map(canvas=>canvas.calls.length);
    for(const state of Object.values(rig.alphaStatus())){
      assert.equal(state.prepared,false);assert.equal(state.preparations,1);assert.equal(state.failed,true);assert.equal(state.removedPixels,0);
    }
    const direct=recording({rasterOnly:true});assert.equal(rig(direct.ctx,'idle',0,1,0,rig.sample(n,null,0)),false);assert.equal(direct.draws.length,0);
    const bound=recording();assert(r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(bound.ctx,n,600,396,0));
    assert.equal(bound.draws.length,0,'failed preparation cannot draw raw K, Mike, or another replacement');
    assert(bound.calls.some(([name,text])=>name==='fillText'&&/K.*unavailable/i.test(text)));
    assert.equal(json(rig.alphaStatus()),first,'failed preparations are not retried every frame');
    assert.deepEqual(canvases.map(canvas=>canvas.calls.length),calls);
  }
});
test('Real approved pixels lose only reviewed background, including leg holes, while boots and pale effects survive',()=>{
  const {rig,canvases}=setup({pixelCanvas:true});assert.equal(rig.ready(),true);
  for(const [key,asset] of Object.entries(APPROVED)){
    const source=decodeApproved(asset.src),surface=canvases.find(canvas=>canvas.__spriteSource===asset.src),coverage=new Uint8Array(asset.width*asset.height),spans=rig.ALPHA_MASKS[key];
    for(let i=0;i<spans.length;i+=3)coverage.fill(1,spans[i]*asset.width+spans[i+1],spans[i]*asset.width+spans[i+1]+spans[i+2]);
    let cleared=0,unchanged=0;
    for(let pixel=0;pixel<coverage.length;pixel++){
      const at=pixel*4;
      if(coverage[pixel]){
        cleared++;
        if(surface.pixels[at]||surface.pixels[at+1]||surface.pixels[at+2]||surface.pixels[at+3])assert.fail(key+' mask pixel is not transparent at '+pixel);
      }else{
        unchanged++;
        if(surface.pixels[at]!==source.pixels[at]||surface.pixels[at+1]!==source.pixels[at+1]||surface.pixels[at+2]!==source.pixels[at+2]||surface.pixels[at+3]!==source.pixels[at+3])assert.fail(key+' unmasked RGBA changed at '+pixel);
      }
    }
    assert(cleared>0&&unchanged>cleared,'cleanup retains the character sheet');assert.equal(cleared,rig.alphaStatus()[key].removedPixels);
    for(const [mode,probes] of Object.entries(PIXEL_PROBES[key]))for(const [x,y,red,green,blue] of probes){
      const index=y*asset.width+x,at=index*4,original=[red,green,blue,255];
      assert.deepEqual([...source.pixels.subarray(at,at+4)],original,key+' independent source probe '+x+','+y);
      assert.equal(coverage[index],mode==='remove'?1:0,key+' independently reviewed '+mode+' point '+x+','+y);
      assert.deepEqual([...surface.pixels.subarray(at,at+4)],mode==='remove'?[0,0,0,0]:original,key+' prepared '+mode+' point '+x+','+y);
    }
  }
});
test('Iona bicycle returns to a chamber before accelerated recovery ends',()=>{
  const {r,n}=setup();n._combatLab.actor='iona';n.onGround=false;
  n._nightCombat.attack={kind:'bicycle-kick',at:0,windup:75,duration:260,face:1};
  for(const [time,cell] of [[75,1],[145,2],[215,3],[259,0]]){
    n._nightCombat.time=time;assert.equal(r.TechOpsIonaNightwalker.sample(n,time).cell,cell);
  }
});
test('Felicia uses her own violin cel only for her music special',()=>{
  const {r,n}=setup();n._combatLab.actor='felicia';vm.runInNewContext('const TO_FELICIA="data:image/png;base64,original-felicia-fixture";',r);
  const calls=[],ctx=new Proxy({}, {get:(_,key)=>(...args)=>calls.push([key,...args]),set:()=>true});
  for(const [kind,cell] of [['felicia-notes',3],['felicia-precision',1]]){
    const move=r.TechOpsNightCombat.MOVES[kind];n._nightCombat={time:move.windup,attack:{kind,at:0,windup:move.windup,duration:move.recovery,face:1}};calls.length=0;
    r.TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,600,396,0);
    const draws=calls.filter(([name])=>name==='drawImage');assert.equal(draws.length,1);
    assert.equal(draws[0][1].source,'data:image/png;base64,original-felicia-fixture');assert.equal(draws[0][2],cell*128);
  }
});
console.log(JSON.stringify({suite:'night-fighter-rig',passed,failed:0}));
