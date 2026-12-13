/* Render exact K runtime transparency on contrasting backgrounds.
 * Original source assets are read only. The real runtime prepares its canvases;
 * this script inspects those surfaces and renders review evidence from them.
 * Usage: node scripts/fighting_transparency_review.mjs --out /absolute/output
 */
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import vm from 'node:vm';

const require=createRequire(import.meta.url);
const {createCanvas,loadImage}=require('@napi-rs/canvas');
const root=fileURLToPath(new URL('..',import.meta.url));
const args=process.argv.slice(2),outAt=args.indexOf('--out');
if(outAt<0||!args[outAt+1])throw Error('An explicit --out directory is required');
const out=resolve(args[outAt+1]);
const digest=value=>createHash('sha256').update(value).digest('hex');
const sourcePath='night_k_fighter.js',source=readFileSync(join(root,sourcePath));
const assetPaths=['assets/v736/k_action_atlas.png','assets/v736/k_studio_atlas.png'];
const nativeImages=new Map(),assetBytes=new Map(),surfaces=[];
for(const path of assetPaths){
  const bytes=readFileSync(join(root,path));
  assetBytes.set(path,bytes);nativeImages.set(path,await loadImage(bytes));
}

function contextBridge(context){
  return new Proxy(context,{
    get(target,key){
      if(key==='drawImage')return (image,...rest)=>target.drawImage(image.native||image,...rest);
      const value=target[key];return typeof value==='function'?value.bind(target):value;
    },
    set(target,key,value){target[key]=value;return true;}
  });
}
class ReviewImage{
  set src(value){
    this.source=value;this.native=nativeImages.get(value);
    this.complete=!!this.native;
    this.width=this.naturalWidth=this.native?.width||0;
    this.height=this.naturalHeight=this.native?.height||0;
    if(!this.native)throw Error('Unregistered review source '+value);
  }
  get src(){return this.source;}
}
class ReviewCanvas{
  constructor(width,height){this.native=createCanvas(width,height);surfaces.push(this);}
  get width(){return this.native.width;}
  set width(value){this.native.width=value;}
  get height(){return this.native.height;}
  set height(value){this.native.height=value;}
  getContext(kind){assert.equal(kind,'2d');return contextBridge(this.native.getContext('2d'));}
}
const realm={console,Image:ReviewImage,OffscreenCanvas:ReviewCanvas};
realm.globalThis=realm;
vm.runInNewContext(source.toString('utf8'),realm,{filename:sourcePath});
const rig=realm.TechOpsKFighter;
assert.equal(rig.VERSION,3,'Expected the transparent prepared-sprite renderer');
for(const atlas of ['action','studio']){
  assert(rig.ALPHA_MASKS[atlas]?.length>0,atlas+' mask is still empty');
  assert.equal(rig.ALPHA_MASKS[atlas].length%3,0);
}
assert.equal(rig.ready(),true,'Both original sheets must load and prepare');
assert.equal(rig.status(),'ready');
const prepared=new Map(surfaces.map(surface=>[surface.__spriteSource,surface]));
const sourceRecords=[],pixelRecords=[],pixels={};
for(const [atlas,asset] of Object.entries(rig.ASSETS)){
  const image=nativeImages.get(asset.src),surface=prepared.get(asset.src);
  assert(image&&surface,'Missing original/prepared '+atlas);
  assert.equal(image.width,asset.width);assert.equal(image.height,asset.height);
  assert.equal(digest(assetBytes.get(asset.src)),asset.sha256,'Original asset identity '+atlas);
  assert.equal(surface.width,asset.width);assert.equal(surface.height,asset.height);
  const original=createCanvas(asset.width,asset.height);
  original.getContext('2d').drawImage(image,0,0);
  const before=original.getContext('2d').getImageData(0,0,asset.width,asset.height).data;
  const after=surface.native.getContext('2d').getImageData(0,0,asset.width,asset.height).data;
  const mask=new Uint8Array(asset.width*asset.height),spans=rig.ALPHA_MASKS[atlas];
  let masked=0,originallyVisible=0,changed=0;
  for(let i=0;i<spans.length;i+=3){
    const [y,x,length]=[spans[i],spans[i+1],spans[i+2]];
    for(let dx=0;dx<length;dx++){
      const p=y*asset.width+x+dx;
      assert.equal(mask[p],0,'Mask spans must not overlap');mask[p]=1;masked++;
    }
  }
  for(let p=0;p<mask.length;p++){
    const offset=p*4;
    if(mask[p]){
      if(after[offset+3]!==0)throw Error('Reviewed background is not transparent in '+atlas+' at '+p);
      if(before[offset+3])originallyVisible++;
    }
    let differs=false;
    for(let channel=0;channel<4;channel++)if(before[offset+channel]!==after[offset+channel])differs=true;
    if(differs){
      if(!mask[p])throw Error(atlas+' foreground changed outside mask at '+p);
      changed++;
    }
  }
  pixels[atlas]={before,after,width:asset.width};
  sourceRecords.push({atlas,path:asset.src,bytes:assetBytes.get(asset.src).length,sha256:asset.sha256,width:asset.width,height:asset.height});
  pixelRecords.push({atlas,maskSpans:spans.length/3,maskedPixels:masked,originallyVisibleMaskedPixels:originallyVisible,
    changedPixels:changed,unmaskedPixelsCompared:mask.length-masked,unmaskedRgbaDifferences:0,allMaskedAlphaZero:true});
  const status=rig.alphaStatus()[atlas];
  assert.equal(status.preparations,1);assert.equal(status.prepared,true);assert.equal(status.failed,false);
  assert.equal(status.removedPixels,masked);
}

// Independent authored source samples, selected before mask implementation.
// Keep checks include dark boots and a WHITE impact core: white is not a key.
const samples=[
  ['remove','action',28,140,165,[230,233,240],'ready leg gap'],
  ['remove','action',6,164,162,[230,233,240],'crouch gap'],
  ['remove','action',18,110,165,[230,233,240],'reach gap'],
  ['remove','action',20,90,160,[234,236,242],'orb pose gap'],
  ['remove','action',22,80,162,[234,236,242],'guard pose gap'],
  ['remove','action',27,160,165,[230,233,240],'down pose gap'],
  ['remove','action',4,120,150,[230,233,240],'slide gap'],
  ['remove','action',28,90,182,[154,155,163],'ready painted floor'],
  ['remove','studio',18,56,252,[168,170,173],'kick painted floor'],
  ['keep','action',28,100,176,[30,33,57],'left boot'],
  ['keep','action',28,171,177,[12,13,13],'right boot'],
  ['keep','action',28,140,25,[38,40,44],'beanie'],
  ['keep','action',20,248,122,[180,243,181],'green orb'],
  ['keep','action',22,179,101,[47,96,56],'shield'],
  ['keep','studio',18,120,242,[20,25,27],'planted boot'],
  ['keep','studio',18,240,109,[157,209,146],'kick glow'],
  ['keep','studio',19,98,209,[15,25,37],'airborne boot'],
  ['keep','studio',20,137,226,[250,251,251],'WHITE impact core'],
  ['keep','studio',20,105,211,[218,188,98],'hand']
].map(([expect,atlas,cell,x,y,rgb,label])=>{
  const asset=rig.ASSETS[atlas],globalX=cell%asset.columns*asset.cell+x,globalY=Math.floor(cell/asset.columns)*asset.cellH+y;
  const offset=(globalY*asset.width+globalX)*4,{before,after}=pixels[atlas];
  const original=Array.from(before.slice(offset,offset+4)),actual=Array.from(after.slice(offset,offset+4));
  assert.deepEqual(original,[...rgb,255],'Independent source sample '+label);
  if(expect==='remove')assert.equal(actual[3],0,label+' must be transparent');
  else assert.deepEqual(actual,original,label+' must remain unchanged');
  return {expect,atlas,cell,local:[x,y],absolute:[globalX,globalY],label,original,prepared:actual,pass:true};
});

const backgrounds=[{id:'dark',label:'Dark',colors:['#0c1724']},{id:'magenta',label:'Magenta',colors:['#d72b98']},
  {id:'checker',label:'Checkerboard',colors:['#cbd7e1','#8294a5']}];
function background(ctx,rect,spec){
  const [x,y,w,h]=rect;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
  ctx.fillStyle=spec.colors[0];ctx.fillRect(x,y,w,h);
  if(spec.colors.length>1){
    ctx.fillStyle=spec.colors[1];const tile=16;
    for(let row=0;row<h/tile;row++)for(let col=0;col<w/tile;col++)if((row+col)%2)ctx.fillRect(x+col*tile,y+row*tile,tile,tile);
  }
  ctx.restore();ctx.strokeStyle='#405262';ctx.strokeRect(x+.5,y+.5,w-1,h-1);
}
function drawFrame(ctx,key,face,rect,{raw=false,zoom=1.65}={}){
  const [x,y,w,h]=rect,frame=rig.FRAMES[key],asset=rig.ASSETS[frame.atlas];
  ctx.save();ctx.beginPath();ctx.rect(x+1,y+1,w-2,h-2);ctx.clip();
  ctx.translate(x+w/2,y+h-13);ctx.scale(face*zoom,zoom);ctx.imageSmoothingEnabled=false;
  if(raw){
    const s=100/asset.referenceHeight,[sx,sy,sw,sh]=frame.source,[px,py]=frame.pivot;
    ctx.scale(frame.sourceFace,1);ctx.drawImage(nativeImages.get(asset.src),sx,sy,sw,sh,-px*s,-py*s,sw*s,sh*s);
  }else assert.equal(rig(contextBridge(ctx),key,1,face,0,{key}),true,'Exact runtime render '+key);
  ctx.restore();
}
function text(ctx,value,x,y,{size=16,color='#e8f2ed',bold=false}={}){
  ctx.fillStyle=color;ctx.font=(bold?'bold ':'')+size+'px sans-serif';ctx.fillText(value,x,y);
}
const byCel=new Map();
for(const [key,frame] of Object.entries(rig.FRAMES)){
  const id=frame.atlas+':'+frame.index;
  if(byCel.has(id))byCel.get(id).aliases.push(key);
  else byCel.set(id,{key,aliases:[key],atlas:frame.atlas,index:frame.index,face:1});
}
const frames=[...byCel.values(),{key:'kick',aliases:['kick — mirrored'],atlas:'studio',index:18,face:-1}];
const panelW=330,panelH=230,margin=24,gap=16,width=margin*2+panelW*3+gap*2;
const header=112,rowH=270,footer=64,height=header+frames.length*rowH+footer;
const contact=createCanvas(width,height),cx=contact.getContext('2d');
cx.fillStyle='#08111b';cx.fillRect(0,0,width,height);
text(cx,'K — approved sprite transparency',margin,38,{size:28,bold:true});
text(cx,'Actual prepared runtime canvases • original source grid and foreground retained',margin,64,{size:15,color:'#a6bdca'});
for(let col=0;col<3;col++)text(cx,backgrounds[col].label,margin+col*(panelW+gap),95,{size:16,bold:true,color:'#8ef4b5'});
frames.forEach((frame,row)=>{
  const top=header+row*rowH;
  text(cx,frame.aliases.join(' / ')+'  ·  '+frame.atlas+' cel '+frame.index+'  ·  facing '+(frame.face===1?'right':'left'),margin,top+21,{size:16,bold:true});
  for(let col=0;col<3;col++){
    const rect=[margin+col*(panelW+gap),top+31,panelW,panelH];
    background(cx,rect,backgrounds[col]);drawFrame(cx,frame.key,frame.face,rect);
  }
});
text(cx,'Only reviewed backdrop spans are cleared. Pale effects, hands, boots and source geometry are checked independently.',margin,height-36,{size:13,color:'#a6bdca'});
text(cx,'Native runtime fixture — no gameplay, mobile-device or frame-pacing claim.',margin,height-16,{size:13,color:'#a6bdca'});

const compareH=650,compare=createCanvas(width,compareH),bx=compare.getContext('2d');
bx.fillStyle='#08111b';bx.fillRect(0,0,width,compareH);
text(bx,'K ready pose — background removal',margin,38,{size:28,bold:true});
text(bx,'Same approved cel and placement. The prepared runtime clears the white gap between the legs.',margin,64,{size:15,color:'#a6bdca'});
for(let col=0;col<3;col++)text(bx,backgrounds[col].label,margin+col*(panelW+gap),95,{size:16,bold:true,color:'#8ef4b5'});
for(let row=0;row<2;row++){
  const top=112+row*260;
  text(bx,row===0?'Original source':'Prepared runtime',margin,top+21,{size:16,bold:true});
  for(let col=0;col<3;col++){
    const rect=[margin+col*(panelW+gap),top+30,panelW,220];
    background(bx,rect,backgrounds[col]);drawFrame(bx,'ready',1,rect,{raw:row===0,zoom:1.8});
  }
}
const finalStatus=JSON.parse(JSON.stringify(rig.alphaStatus()));
for(const status of Object.values(finalStatus))assert.equal(status.preparations,1,'Repeated rendering must reuse prepared textures');

mkdirSync(out,{recursive:true});
const outputs=[];
for(const [name,canvas] of [['K-Transparency-All-Frames.png',contact],['K-Transparency-Before-After.png',compare]]){
  const bytes=canvas.toBuffer('image/png');writeFileSync(join(out,name),bytes);
  outputs.push({name,bytes:bytes.length,sha256:digest(bytes),width:canvas.width,height:canvas.height});
}
const git=(...command)=>execFileSync('git',command,{cwd:root}).toString().trim();
const evidence={schema:'techops.k-transparency-review.v1',renderBackend:'@napi-rs/canvas',fixture:true,
  gameplayEvidence:false,physicalDeviceAcceptance:false,sourceAssetsModified:false,
  source:{commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),trackedSourceDirty:!!git('status','--porcelain','--untracked-files=no'),
    runtimePath:sourcePath,runtimeSha256:digest(source),authoringPath:'scripts/fighting_transparency_review.mjs',authoringSha256:digest(readFileSync(fileURLToPath(import.meta.url)))},
  assets:sourceRecords,maskSha256:digest(JSON.stringify(rig.ALPHA_MASKS)),alphaStatus:finalStatus,
  completePixelChecks:pixelRecords,independentSamples:samples,backgrounds,
  frames:frames.map(frame=>({...frame,source:Array.from(rig.FRAMES[frame.key].source),pivot:Array.from(rig.FRAMES[frame.key].pivot)})),outputs,
  limits:['Selected original cels do not provide full authored punch/sweep cycles.','The review renders the actual K raster adapter, without combat simulation or game-world input.']};
const receipt='K-Transparency-Pixel-Evidence.json';
writeFileSync(join(out,receipt),JSON.stringify(evidence,null,2)+'\n');
console.log(JSON.stringify({out,outputs,receipt,semanticCels:byCel.size,additionalMirroredFrames:1,
  independentSamples:samples.length,alphaStatus:finalStatus,pixelChecks:pixelRecords}));
