/* Build a portable, source-bound sprite comparison. This is an animation
 * fixture: it does not exercise combat collisions, input, or device timing.
 * Usage: node scripts/fighting_animation_review.mjs --out /absolute/output
 *        node scripts/fighting_animation_review.mjs --out /absolute/output --capture
 *        node --expose-gc scripts/fighting_animation_review.mjs --out /absolute/output --native-video
 *        node scripts/fighting_animation_review.mjs --out /absolute/output --native-video --k-only
 */
import {readFileSync, writeFileSync, mkdirSync, existsSync, renameSync} from 'node:fs';
import {resolve, join, extname} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2), arg = name => args.includes(name) ? args[args.indexOf(name) + 1] : null;
const out = resolve(arg('--out') || join(root, 'art-review/fighting-flow-k-approved'));
const baseline = arg('--baseline') || '1fc90dee66513801599e4fe4dedde5b5bc1e126e';
const kOnly = args.includes('--k-only');
const alphaReview = args.includes('--alpha-review');
const nativeCapture = {fps: 24, framesPerSegment: 144, simulationPlaybackSpeed: .7,
  backgrounds: alphaReview ? ['dark','magenta','checker'] : ['dark'],
  segments: kOnly ? [{actor: 'k', face: 1}, {actor: 'k', face: -1}]
    : ['mike', 'k', 'iona', 'felicia'].map(actor => ({actor, face: 1}))};
const sourcePaths = ['night_walker_reference_v1.js', 'night_combat.js', 'night_k_fighter.js', 'night_move_atlas.js', 'night_move_visuals.js', 'iona_nightwalker.js', 'night_reference_visuals.js'];
const digest = value => createHash('sha256').update(value).digest('hex');
const read = path => readFileSync(join(root, path));
const before = path => execFileSync('git', ['show', baseline + ':' + path], {cwd: root, maxBuffer: 10 * 1024 * 1024});
const handoffMarker = '/* Handoff art and shared staging: passive consumers, no gameplay timers/hooks. */';
const extractHandoff = source => {
  const at = source.indexOf(handoffMarker);
  if (at < 0) throw Error('Passive handoff renderer marker not found');
  return source.slice(at);
};
const sourceReceipt = [];
const variants = {};
for (const [variant, load] of [['baseline', before], ['candidate', read]]) {
  const paths = sourcePaths.slice();
  // Character renderers may be introduced by the current pass. Include only
  // the named supported optional module, never all repository JS files.
  if (variant === 'candidate' && existsSync(join(root, 'night_felicia_fighter.js'))) paths.splice(paths.indexOf('night_reference_visuals.js'), 0, 'night_felicia_fighter.js');
  variants[variant] = paths.map(path => {
    const bytes = load(path); sourceReceipt.push({variant, path, sha256: digest(bytes)});
    return {path, code: bytes.toString('utf8')};
  });
  const passive = extractHandoff(load('cinematic_systems.js').toString('utf8'));
  sourceReceipt.push({variant, path: 'cinematic_systems.js#passive-handoff', sha256: digest(passive)});
  variants[variant].unshift({path: 'cinematic_systems.js#passive-handoff', code: passive});
}
const assetPaths = ['assets/visual-combat/mike-moves.png', 'assets/iona-nightwalker/iona-band-v1.webp', 'assets/iona-nightwalker/iona-bicycle-v1.webp', 'assets/handoff/mike.png', 'assets/v736/k_action_atlas.png', 'assets/v736/k_studio_atlas.png'];
const assets = {}, assetReceipt = [];
for (const path of assetPaths) {
  const bytes = read(path);
  assets[path] = 'data:image/' + (extname(path) === '.webp' ? 'webp' : 'png') + ';base64,' + bytes.toString('base64');
  assetReceipt.push({path, sha256: digest(bytes), bytes: bytes.length});
}
const felicia = Array.from({length: 12}, (_, i) => read('felicia_p' + (i + 1) + '.js').toString('utf8')).join('\n') + '\n' + read('felicia.js').toString('utf8');
sourceReceipt.push({variant: 'shared-original', path: 'felicia_p1..p12.js + felicia.js', sha256: digest(felicia)});
const manifest = JSON.parse(read('assets/handoff/atlas.json'));
const data = {baseline, variants, assets, manifest, felicia, nativeCapture, kOnly, alphaReview};
const encoded = JSON.stringify(data).replace(/</g, '\\u003c');
const html = `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TechOps Hero · Fighting Flow</title>
<style>
:root{color-scheme:dark;--bg:#090e17;--panel:#111c29;--text:#eaf0ed;--muted:#93a9b6;--green:#8effbd;--gold:#efc576}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,sans-serif}main{max-width:1300px;margin:auto;padding:22px 26px 18px}header{display:flex;justify-content:space-between;gap:16px;align-items:center}.eyebrow{color:var(--green);font:700 11px ui-monospace,monospace;letter-spacing:.18em}h1{font-size:32px;line-height:1.15;margin:7px 0 6px;font-weight:760;letter-spacing:-.04em}p{margin:6px 0;color:var(--muted);font-size:13px;line-height:1.5}.status{font:700 10px ui-monospace,monospace;letter-spacing:.08em;color:var(--gold);border:1px solid #6a5836;padding:10px 13px;white-space:nowrap;border-radius:999px}.controls{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:20px 0 16px;padding:14px;background:var(--panel);border:1px solid #253744;border-radius:12px}label{font-size:10px;letter-spacing:.09em;color:var(--muted);display:flex;flex-direction:column;gap:6px;text-transform:uppercase}select,button{background:#192938;color:var(--text);border:1px solid #3b5262;border-radius:7px;font:600 13px system-ui;padding:9px 12px;min-height:38px}button{cursor:pointer}button.primary{color:#092116;background:var(--green);border-color:var(--green);min-width:88px}button:hover{filter:brightness(1.13)}.toggle{display:flex;flex-direction:row;align-items:center;text-transform:none;letter-spacing:0;font-size:12px;margin-bottom:10px}input[type=checkbox]{accent-color:var(--green)}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.card{background:#0d1722;border:1px solid #2c3d49;border-radius:12px;overflow:hidden}.head{padding:12px 16px;display:flex;justify-content:space-between;gap:12px;border-bottom:1px solid #263b49;font-size:12px;font-weight:700}.head span:last-child{color:var(--muted);font-weight:500;font-family:ui-monospace,monospace}.candidate{border-color:#3b6b56}.candidate .head{color:var(--green)}canvas{display:block;width:100%;height:auto;background:#0d1722;image-rendering:pixelated}.timeline{margin:14px 0 8px;display:flex;gap:14px;align-items:center}input[type=range]{flex:1;accent-color:var(--green)}output{font:12px ui-monospace,monospace;color:var(--muted);min-width:100px;text-align:right}.notes{display:grid;grid-template-columns:2fr 1fr;gap:20px;margin:12px 0 0}.notes p{font-size:11px;margin:4px 0}.notes strong{font-weight:650;color:#c9d9de}.pill{color:var(--green)}a{color:#9ed6ff}.error{color:#ffab9d}details{font-size:11px;color:var(--muted);margin-top:12px}summary{cursor:pointer}.loading{color:var(--gold)}@media(max-width:680px){main{padding:16px 14px}header{display:block}h1{font-size:28px}.status{display:inline-block;margin-top:8px}.grid{grid-template-columns:1fr}.notes{grid-template-columns:1fr;gap:4px}.controls{gap:9px}select,button{font-size:12px;padding:8px}.head{font-size:11px}.controls label{flex:1}canvas{height:auto}}
</style>
<main><header><div><div class="eyebrow">DEFIED STARS / ANIMATION REVIEW</div><h1>Fighting Flow</h1><p>Shared timing. Connected motion. Original character art.</p></div><div class="status">REVIEW CANDIDATE · RELEASE HELD</div></header>
<div class="controls"><label>Fighter<select id="actor"><option value="mike">Mike</option><option value="k" selected>K</option><option value="iona">Iona</option><option value="felicia">Felicia</option></select></label><label>Sequence<select id="sequence"><option value="combo">Connected combat phrase</option><option value="single">Inspect one move</option><option value="locomotion">Run, jump & land</option></select></label><label>Move<select id="move"></select></label><label>Speed<select id="speed"><option value="1">1× real time</option><option value="0.5" selected>½× slow motion</option><option value="0.25">¼× frame study</option></select></label><label>Background<select id="background"><option value="dark">Dark stage</option><option value="magenta">Magenta</option><option value="checker">Checkerboard</option></select></label><button class="primary" id="play">Pause</button><button id="restart">Restart</button><button id="step">+16 ms</button><button id="face">Face left</button><label class="toggle"><input type="checkbox" id="reduced">Reduced motion</label></div>
<div class="grid"><section class="card"><div class="head"><span>PREVIOUS REVIEW</span><span>${baseline.slice(0, 8)}</span></div><canvas id="baseline" width="560" height="370" aria-label="Previous review fighter animation"></canvas></section><section class="card candidate"><div class="head"><span>SPRITE CORRECTION</span><span>Candidate source snapshot</span></div><canvas id="candidate" width="560" height="370" aria-label="Candidate fighter animation"></canvas></section></div>
<div class="timeline"><input id="time" aria-label="Simulation time" type="range" min="0" max="4000" step="1" value="0"><output id="clock">0 / 4000 ms</output></div>
<div class="notes"><div><p><strong>What this shows:</strong> the game's actual player renderers, driven by a declared animation fixture. Both sides receive identical move timings and state. Characters are enlarged 3× to make poses readable.</p><p><strong>Evidence boundary:</strong> this is a staged sprite comparison, not recorded gameplay, combat-balance proof, or physical-device acceptance. Damage, hitboxes, and input behavior require the separate runtime tests.</p></div><div><p id="ready" class="loading">Loading original sprites…</p><p><strong>Focus:</strong> anticipation → contact → follow-through → recovery. Pause or scrub to inspect feet, hands, facing, and transitions.</p></div></div>
<details><summary>Source and visual-review notes</summary><p>Previous local review: <code>${baseline}</code>. The accompanying JSON receipt records the exact candidate source and asset hashes used to build this file.</p><p>K reuses the original action and studio sprite sheets registered as approved production art in <a href="https://github.com/ninja-ops-guy/techops-hero/commit/b16a77b5ebb03cb7b48ab3f7e38f95a36d236d74">b16a77b5</a>. The original files and foreground pixels are preserved. Reviewed per-cel transparency masks remove background matte pockets and isolated floor strips during one-time texture preparation. Dark lenses remain part of the approved design. The sheets have incomplete jab/cross and transition coverage.</p><p>The displayed game art retains its original pixels; generated cleanup previews were excluded because they changed scale and shading. Existing Mike and Iona sheets and Felicia's original atlas are embedded unchanged. Eased movement does not add authored in-between artwork. Playback loops and controls belong to this review page only; runtime animation remains a passive consumer of the combat clock.</p></details></main>
<script id="data" type="application/json">${encoded}</script>
<script>
'use strict';
const DATA=JSON.parse(document.getElementById('data').textContent);
const childFunction=${childRuntime.toString()};
const runtimes={};
let config={actor:'k',sequence:'combo',move:'jab',time:0,speed:.5,playing:true,face:1,reduced:false,background:'dark'},last=0,total=4000;
const controls=Object.fromEntries(['actor','sequence','move','speed','play','restart','step','face','reduced','time','clock','ready','background'].map(id=>[id,document.getElementById(id)]));
const moves=['jab','cross','launcher','uppercut','low','kick','rising-kick','sweep','air','air-kick','air-slam','air-down','bicycle-kick','grab','throw','throw-up','throw-down','dash','block','hurt','down','get-up','mike-breaker','mike-sweep','k-rise','k-descent','iona-flurry','iona-burst','felicia-notes','felicia-missile','felicia-sweep','felicia-precision'];
for(const move of moves){const o=document.createElement('option');o.value=move;o.textContent=move.replaceAll('-',' ');controls.move.append(o);}
function send(){for(const runtime of Object.values(runtimes)){const result=runtime.render(config);total=result.duration;}controls.time.max=total;controls.time.value=config.time;controls.clock.value=Math.round(config.time)+' / '+Math.round(total)+' ms';controls.play.textContent=config.playing?'Pause':'Play';controls.face.textContent=config.face===1?'Face left':'Face right';controls.move.disabled=config.sequence!=='single';}
function setReview(changes){const reset=['actor','sequence','move'].some(k=>changes[k]!==undefined&&changes[k]!==config[k]);Object.assign(config,changes);if(reset&&changes.time===undefined)config.time=0;for(const option of controls.move.options){const owner=/^(mike|k|iona|felicia)-/.exec(option.value)?.[1];option.disabled=!!(owner&&owner!==config.actor)||(option.value==='bicycle-kick'&&config.actor!=='iona');}if(controls.move.querySelector('option[value="'+config.move+'"]')?.disabled)config.move='jab';controls.actor.value=config.actor;controls.sequence.value=config.sequence;controls.move.value=config.move;controls.speed.value=String(config.speed);controls.reduced.checked=config.reduced;controls.background.value=config.background;send();return {...config};}
window.setReview=setReview;window.reviewReady=false;window.getReview=()=>({...config,total});
try{
 if(DATA.kOnly){for(const option of controls.actor.options)option.disabled=option.value!=='k';}
 for(const variant of ['baseline','candidate']){
  const payload={variant,assets:DATA.assets,manifest:DATA.manifest,felicia:DATA.felicia,sources:DATA.variants[variant],kOnly:DATA.kOnly};
  runtimes[variant]=childFunction(payload,document.getElementById(variant));
 }
 window.reviewRuntimes=runtimes;
 Promise.all(Object.values(runtimes).map(runtime=>runtime.ready())).then(()=>{window.reviewReady=true;controls.ready.textContent='Original sprites loaded · offline comparison ready';controls.ready.className='pill';send();}).catch(showError);
}catch(error){showError(error);}
function showError(error){controls.ready.textContent=String(error.stack||error);controls.ready.className='error';window.reviewError=String(error.stack||error);}
controls.background.onchange=()=>setReview({background:controls.background.value});controls.actor.onchange=()=>setReview({actor:controls.actor.value});controls.sequence.onchange=()=>setReview({sequence:controls.sequence.value});controls.move.onchange=()=>setReview({move:controls.move.value});controls.speed.onchange=()=>setReview({speed:Number(controls.speed.value)});controls.play.onclick=()=>setReview({playing:!config.playing});controls.restart.onclick=()=>setReview({time:0});controls.step.onclick=()=>setReview({playing:false,time:Math.min(total-1,config.time+16)});controls.face.onclick=()=>setReview({face:-config.face});controls.reduced.onchange=()=>setReview({reduced:controls.reduced.checked});controls.time.oninput=()=>setReview({playing:false,time:Number(controls.time.value)});
function loop(stamp){if(last&&config.playing&&window.reviewReady){config.time=(config.time+Math.min(50,stamp-last)*config.speed)%total;send();}last=stamp;requestAnimationFrame(loop);}requestAnimationFrame(loop);
</script></html>`;

mkdirSync(out, {recursive: true});
const htmlPath = join(out, 'TechOps-Hero-Fighting-Flow.html');
writeFileSync(htmlPath, html);
const receipt = {schema: 'techops.sprite-review.v1', baseline, sourceReceipt, assetReceipt, defaultActor: 'k', nativeCapture, fixture: true, gameplayEvidence: false, physicalDeviceAcceptance: false, sourceTree: execFileSync('git', ['rev-parse', 'HEAD^{tree}'], {cwd: root}).toString().trim(), candidateHasUncommittedEdits: !!execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {cwd: root}).toString().trim(), html: {name: 'TechOps-Hero-Fighting-Flow.html', bytes: Buffer.byteLength(html), sha256: digest(html)}};
writeFileSync(join(out, 'TechOps-Hero-Fighting-Flow-Source-Receipt.json'), JSON.stringify(receipt, null, 2) + '\n');
console.log(JSON.stringify({html: htmlPath, bytes: Buffer.byteLength(html), sources: sourceReceipt.length, assets: assetReceipt.length}));
if (args.includes('--capture')) await capture();
if (args.includes('--native-video')) await nativeVideo();

function childRuntime(payload, canvas) {
  'use strict';
  const images=[], NativeImage=window.Image, descriptor=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');
  let lastConfig=null;
  const realm={console,performance:window.performance,S:{nightMode:null,meta:{}}};
  // Supply canvas construction without exposing a document to DOM installers.
  // K prepares the original pixels once using its reviewed transparency spans.
  realm.OffscreenCanvas=window.OffscreenCanvas||(typeof document!=='undefined'?class {constructor(width,height){const surface=document.createElement('canvas');surface.width=width;surface.height=height;return surface;}}:undefined);
  realm.Image=function(width,height){const image=new NativeImage(width,height);Object.defineProperty(image,'src',{get(){return descriptor.get.call(image);},set(value){image.reviewSource=String(value).startsWith('data:')?'embedded original sprite':String(value).split('?')[0];descriptor.set.call(image,payload.assets[String(value).split('?')[0]]||value);}});image.addEventListener('load',()=>{if(lastConfig)render(lastConfig);});images.push(image);return image;};
  let reduced=false;
  realm.matchMedia=()=>({get matches(){return reduced;}});
  realm.fetch=async()=>({ok:true,json:async()=>payload.manifest});
  // Pass only the tiny host surface needed by these passive runtime modules.
  // Original source remains unchanged; DOM installers see no document.
  new Function('globalThis','window','S',payload.felicia+'\n'+payload.sources.map(source=>source.code).join('\n'))(realm,realm,realm.S);
  const {TechOpsNightCombat,TechOpsNightMoves,TechOpsNightReferenceVisuals,TechOpsArtHandoff,S}=realm;
  const ctx=canvas.getContext('2d');
  let n=null,lastKey=null,lastTime=-1,actor='mike';
  TechOpsNightCombat.actor=()=>actor;
  const labels={jab:'Jab',cross:'Cross',launcher:'Rising finisher',uppercut:'Uppercut',kick:'Step kick','air-kick':'Air kick','air-slam':'Downward finish','bicycle-kick':'Bicycle kick',idle:'Ready',run:'Footwork',jump:'Jump',land:'Landing recovery'};
  const moveSpec=kind=>TechOpsNightCombat.MOVES[kind]||{windup:0,recovery:kind==='block'?450:kind==='down'?500:260};
  function phrase(config){
    if(config.sequence==='single'){const m=moveSpec(config.move);return [{kind:'idle',duration:250},{kind:config.move,duration:m.recovery},{kind:'idle',duration:500}];}
    if(config.sequence==='locomotion')return [{kind:'idle',duration:400},{kind:'run',duration:1000},{kind:'jump',duration:700},{kind:'land',duration:240},{kind:'idle',duration:500}];
    const aerial=config.actor==='iona'?'bicycle-kick':'air-kick',special={mike:'mike-breaker',k:'k-rise',iona:'iona-flurry',felicia:'felicia-notes'}[config.actor];
    return [{kind:'idle',duration:350},{kind:'jab',duration:230},{kind:'cross',duration:230},{kind:'launcher',duration:230},{kind:'idle',duration:220},{kind:'uppercut',duration:270},{kind:'jump',duration:220},{kind:'air',duration:230},{kind:aerial,duration:moveSpec(aerial).recovery},{kind:'air-slam',duration:260},{kind:'land',duration:240},{kind:'sweep',duration:300},{kind:special,duration:moveSpec(special).recovery},{kind:'idle',duration:500}];
  }
  function render(config){
    lastConfig=config;
    actor=config.actor;reduced=config.reduced;
    const sequence=phrase(config),duration=sequence.reduce((sum,p)=>sum+p.duration,0);
    const time=Math.min(config.time,duration-1);let start=0,index=0;for(;index<sequence.length-1&&time>=start+sequence[index].duration;index++)start+=sequence[index].duration;
    const segment=sequence[index],age=time-start,kind=segment.kind,key=actor+'|'+config.sequence+'|'+config.move;
    if(!n||key!==lastKey||time<lastTime){n={x:0,y:0,w:22,h:34,district:'industrial',hp:100,face:config.face,onGround:true,enemies:[],ifr:0,down:0,hitT:0,_combatLab:{actor},_nightCombat:{time:0,attack:null,stunUntil:0,fx:[]}};S.nightMode=n;lastKey=key;}
    lastTime=time;n.face=config.face;n.vx=0;n.vy=0;n.hp=100;n.down=0;n.block=false;n.dashT=0;n.onGround=true;n._nightCombat.time=time+1000;
    const c=n._nightCombat,entry=key+'|'+index;
    if(c.fixtureEntry!==entry){c.attack=null;c.grab=null;c.slide=null;c.stunUntil=0;c.fixtureEntry=entry;}
    let raise=0;
    if(['idle','run','jump','land'].includes(kind)){c.attack=null;n.vx=kind==='run'?3.2:0;if(kind==='jump'){n.onGround=false;n.vy=age<segment.duration/2?-3:3;raise=Math.sin(age/segment.duration*Math.PI)*32;}if(kind==='land')n.vy=0;}
    else if(kind==='block')n.block=true;
    else if(kind==='dash'){n.dashT=Math.max(1,10-age/(1000/60));c.dash={at:start+1000};}
    else if(kind==='hurt')c.stunUntil=start+1000+segment.duration;
    else if(kind==='down'){n.hp=0;n.down=1;}
    else if(kind==='get-up'){if(c.fixtureGetUp!==entry){const current=c.time;n.hp=0;n.down=1;c.time=start+999;TechOpsNightMoves.sample(n,c.time);n.hp=100;n.down=0;c.time=start+1000;TechOpsNightMoves.sample(n,c.time);c.time=current;c.fixtureGetUp=entry;}n.hp=100;n.down=0;}
    else if(kind==='grab')c.grab={at:start+1000};
    else {const move=moveSpec(kind);if(!c.attack)c.attack={kind,at:start+1000,windup:move.windup,duration:segment.duration,face:config.face,stage:kind==='cross'?1:kind==='launcher'?2:0,connected:true,hit:age>=move.windup};c.attack.face=config.face;if(kind.startsWith('air')||kind==='bicycle-kick'||kind==='k-descent'){n.onGround=false;raise=32;n.vy=0;}}
    ctx.clearRect(0,0,560,370);const backdrop=config.background||'dark';ctx.fillStyle=backdrop==='magenta'?'#df00bc':'#0d1722';ctx.fillRect(0,0,560,370);
    if(backdrop==='checker'){for(let y=45;y<322;y+=18)for(let x=0;x<560;x+=18){ctx.fillStyle=((x/18+y/18)%2<1)?'#99a2ae':'#d8dce2';ctx.fillRect(x,y,18,18);}}
    if(backdrop==='dark'){ctx.strokeStyle='#192c3a';ctx.lineWidth=1;for(let x=0;x<560;x+=28){ctx.beginPath();ctx.moveTo(x,45);ctx.lineTo(x,321);ctx.stroke();}for(let y=69;y<322;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(560,y);ctx.stroke();}}
    ctx.fillStyle='#0d1722';ctx.fillRect(0,0,560,45);
    ctx.fillStyle='#142433';ctx.fillRect(0,322,560,48);ctx.strokeStyle='#405b68';ctx.beginPath();ctx.moveTo(0,322);ctx.lineTo(560,322);ctx.stroke();
    ctx.save();ctx.translate(247,211-raise);ctx.scale(3,3);TechOpsNightReferenceVisuals.drawReferenceNightWalker(ctx,n,0,0,c.time);ctx.restore();
    const pose=TechOpsNightMoves.sample(n,c.time),phase=pose?.phase||(pose?['anticipation','contact','follow-through','recovery'][pose.frame]:kind);
    ctx.fillStyle=payload.variant==='candidate'?'#8effbd':'#b4c5cf';ctx.font='bold 13px ui-monospace,monospace';ctx.fillText((labels[kind]||kind.replaceAll('-',' ')).toUpperCase(),20,27);
    ctx.fillStyle='#839dad';ctx.font='11px ui-monospace,monospace';ctx.textAlign='right';ctx.fillText(actor.toUpperCase()+' · '+phase,540,27);ctx.textAlign='left';
    const spec=moveSpec(kind),contacts=spec.contacts||[spec.windup],left=22,width=516;
    ctx.fillStyle='#2b414f';ctx.fillRect(left,344,width,3);for(const contact of contacts){if(contact>0&&contact<segment.duration){const x=left+width*contact/segment.duration;ctx.fillStyle='#efc576';ctx.fillRect(x-1,340,2,11);}}
    ctx.fillStyle='#b9d9ed';ctx.fillRect(left+width*Math.min(1,age/segment.duration)-1,339,3,12);
    return {actor,kind,age,phase,frame:pose?.frame,motion:pose?.motion,duration,source:payload.variant};
  }
  function status(){return {variant:payload.variant,images:images.length,k:typeof realm.TechOpsKFighter?.status==='function'?realm.TechOpsKFighter.status():'previous renderer',alpha:typeof realm.TechOpsKFighter?.alphaStatus==='function'?realm.TechOpsKFighter.alphaStatus():null};}
  async function ready(){
    const k=realm.TechOpsKFighter;
    if(payload.variant==='candidate'&&(typeof k?.ready!=='function'||typeof k?.status!=='function'))throw Error('Candidate K renderer must expose ready() and status()');
    // ready() starts both atlas requests; false here means loading, not failure.
    if(typeof k?.ready==='function')k.ready();
    if(!payload.kOnly){
      TechOpsArtHandoff.load();
      // The local fetch fixture resolves a manifest and then its JSON body.
      // load() is fire-and-forget, so await the explicit readiness signal.
      for(let turn=0;turn<8&&TechOpsArtHandoff.health().status==='loading';turn++)await Promise.resolve();
      if(TechOpsArtHandoff.health().status!=='ready')throw Error('Fixture handoff manifest did not become ready');
      TechOpsArtHandoff.image('mike');
      render({actor:'mike',sequence:'combo',move:'jab',time:0,face:1,reduced:false});
    }
    let decoded=0;
    while(decoded<images.length){
      const pending=images.slice(decoded);decoded=images.length;
      await Promise.all(pending.map(async image=>{
        try{await image.decode();}catch(error){throw Error(payload.variant+' sprite decode failed: '+image.reviewSource+' ('+error.message+')');}
        if(!image.naturalWidth||!image.naturalHeight)throw Error(payload.variant+' decoded an empty sprite: '+image.reviewSource);
      }));
    }
    if(payload.variant==='candidate'){
      for(const path of ['assets/v736/k_action_atlas.png','assets/v736/k_studio_atlas.png'])if(!images.some(image=>image.reviewSource===path))throw Error('Candidate K did not request '+path);
      if(k.status()!=='ready')throw Error('Candidate K atlas readiness failed: '+k.status());
    }
    render({actor:'k',sequence:'combo',move:'jab',time:0,face:1,reduced:false});
    return status();
  }
  return {render,ready,status};
}

async function capture() {
  const require = createRequire(import.meta.url);
  const {chromium} = require('playwright');
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE,
    args: ['--disable-gpu', '--disable-dev-shm-usage', '--renderer-process-limit=1', '--num-raster-threads=1', '--enable-low-end-device-mode']});
  const evidence=[];
  try {
    const context = await browser.newContext({viewport: {width: 1280, height: 820}, deviceScaleFactor: 1});
    const page = await context.newPage();
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto(pathToFileURL(htmlPath).href);
    await page.waitForFunction(()=>window.reviewReady||window.reviewError);
    if(await page.evaluate(()=>window.reviewError))throw Error(await page.evaluate(()=>window.reviewError));
    const shots=kOnly ? [['k','kick',350,1,'k-kick-right'],['k','kick',350,-1,'k-kick-left'],['k','jab',315,1,'k-jab'],['k','block',400,1,'k-guard'],['k','down',650,1,'k-down'],['k','k-descent',370,1,'k-descent']]
      : [['mike','cross',320,1,'mike'],['k','kick',350,1,'k'],['iona','bicycle-kick',395,1,'iona'],['felicia','felicia-notes',480,1,'felicia']];
    for(const [actor,move,at,face,name] of shots) {
      await page.evaluate(({actor,move,at,face})=>setReview({actor,sequence:'single',move,time:at,face,playing:false}),{actor,move,at,face});
      await page.waitForTimeout(80);
      const file=join(out,'fighting-flow-'+name+'.png');await page.screenshot({path:file});
      evidence.push({actor,move,face,fixtureTime:at,file: fileURLToPath(pathToFileURL(file)),sha256:digest(readFileSync(file))});
    }
    const readiness=await page.evaluate(()=>Object.fromEntries(Object.entries(window.reviewRuntimes).map(([key,runtime])=>[key,runtime.status()])));
    await context.close();
    if(errors.length)throw Error(errors.join('\n'));
    if(args.includes('--stills-only')) {
      const result={fixture:true,gameplayEvidence:false,physicalDeviceAcceptance:false,htmlSha256:digest(html),sourceReceipt,assetReceipt,readiness,screenshots:evidence,browserErrors:errors};
      writeFileSync(join(out,'fighting-flow-capture.json'),JSON.stringify(result,null,2)+'\n');
      writeFileSync(join(out,'TechOps-Hero-Fighting-Flow-Browser-Receipt.json'),JSON.stringify(result,null,2)+'\n');
      console.log(JSON.stringify({screenshots:evidence.length,readiness,browserErrors:errors}));return;
    }
    const videoContext=await browser.newContext({viewport:{width:1280,height:820},recordVideo:{dir:join(out,'video-work'),size:{width:1280,height:820}}});
    const videoPage=await videoContext.newPage();videoPage.on('pageerror',error=>errors.push(error.message));await videoPage.goto(pathToFileURL(htmlPath).href);await videoPage.waitForFunction(()=>window.reviewReady);
    for(const segment of nativeCapture.segments) {await videoPage.evaluate(segment=>setReview({...segment,sequence:'combo',time:0,speed:.7,playing:true}),segment);await videoPage.waitForTimeout(6000);}
    const video=videoPage.video();await videoContext.close();
    const webm=await video.path(),mp4=join(out,'TechOps-Hero-Fighting-Flow.mp4');
    execFileSync('ffmpeg',['-y','-loglevel','error','-ss','0.04','-i',webm,'-an','-c:v','libx264','-preset','fast','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',mp4],{maxBuffer:1024*1024});
    if(errors.length)throw Error(errors.join('\n'));
    const result={fixture:true,gameplayEvidence:false,physicalDeviceAcceptance:false,htmlSha256:digest(html),sourceReceipt,assetReceipt,readiness,screenshots:evidence,video:{path:mp4,bytes:readFileSync(mp4).length,sha256:digest(readFileSync(mp4))},browserErrors:errors};
    writeFileSync(join(out,'fighting-flow-capture.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
  } finally {await browser.close();}
}

async function nativeVideo() {
  const frames=join(out,'frames'),worker=join(root,'scripts/fighting_animation_frames.cjs');
  const snapshot=join(out,'TechOps-Hero-Fighting-Flow-Video-Snapshot.html');
  const frameCount=nativeCapture.framesPerSegment*nativeCapture.segments.length;
  let readiness;
  mkdirSync(frames,{recursive:true});
  writeFileSync(snapshot,html);
  // Each short process releases native image buffers before the next batch.
  // All workers read the same embedded source snapshot, not changing live files.
  for(let start=0;start<frameCount;start+=24){
    const output=execFileSync(process.execPath,['--expose-gc',worker,out,String(start),String(Math.min(start+24,frameCount)),snapshot],{cwd:root,maxBuffer:1024*1024}).toString().trim().split('\n').at(-1);
    const batch=JSON.parse(output);readiness=batch.readiness;
    if((start+24)%nativeCapture.framesPerSegment===0){const segment=nativeCapture.segments[(start+24)/nativeCapture.framesPerSegment-1];console.log('Native animation sequence rendered: '+segment.actor+' facing '+(segment.face===1?'right':'left'));}
  }
  const pending=join(out,'TechOps-Hero-Fighting-Flow.pending.mp4'),mp4=join(out,'TechOps-Hero-Fighting-Flow.mp4');
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(nativeCapture.fps),'-i',join(frames,'%05d.png'),'-frames:v',String(frameCount),'-an','-c:v','libx264','-threads','1','-preset','fast','-tune','zerolatency','-crf','20','-pix_fmt','yuv420p','-movflags','+faststart',pending],{maxBuffer:1024*1024});
  renameSync(pending,mp4);
  const frameHashes=Array.from({length:frameCount},(_,i)=>{const name=String(i).padStart(5,'0')+'.png';return name+':'+digest(readFileSync(join(frames,name)));});
  const result={fixture:true,gameplayEvidence:false,physicalDeviceAcceptance:false,renderBackend:'@napi-rs/canvas in bounded 24-frame processes',htmlSha256:digest(html),sourceReceipt,assetReceipt,readiness,nativeCapture,
    snapshot:{path:snapshot,sha256:digest(readFileSync(snapshot))},
    authoring:{scriptSha256:digest(readFileSync(fileURLToPath(import.meta.url))),workerSha256:digest(readFileSync(worker))},
    video:{path:mp4,bytes:readFileSync(mp4).length,sha256:digest(readFileSync(mp4)),width:960,height:616,fps:nativeCapture.fps,durationSeconds:frameCount/nativeCapture.fps,frames:frameCount,simulationPlaybackSpeed:nativeCapture.simulationPlaybackSpeed},
    frameSetDigest:digest(frameHashes.join('\n')),limitation:'Staged animation states; this does not exercise input, collisions, balance, or physical devices.'};
  writeFileSync(join(out,'fighting-flow-capture.json'),JSON.stringify(result,null,2)+'\n');
  writeFileSync(join(out,'TechOps-Hero-Fighting-Flow-Video-Receipt.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({video:result.video,htmlSha256:result.htmlSha256,renderBackend:result.renderBackend}));
}
