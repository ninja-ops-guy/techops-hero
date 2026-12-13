/* Bounded native fixture worker. Invoked by fighting_animation_review.mjs.
 * Sources, assets, fixture code and capture plan come from one HTML snapshot.
 * Earlier ticks in each segment are replayed so batch boundaries preserve
 * identical render history. No source image pixels are edited. */
const fs = require('fs'), vm = require('vm'), path = require('path');
const {createCanvas, loadImage} = require('@napi-rs/canvas');
const out = path.resolve(process.argv[2]);
const snapshot = process.argv[5] || path.join(out, 'TechOps-Hero-Fighting-Flow.html');
const html = fs.readFileSync(snapshot, 'utf8');
const data = JSON.parse(html.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const marker = 'const childFunction=', from = html.indexOf(marker), to = html.indexOf(';\nconst runtimes={};', from);
if (from < 0 || to < 0) throw Error('Embedded runtime fixture is missing from snapshot');
const code = html.slice(from + marker.length, to);
const plan = data.nativeCapture || {fps: 24, framesPerSegment: 144, simulationPlaybackSpeed: .7,
  segments: ['mike', 'k', 'iona', 'felicia'].map(actor => ({actor, face: 1}))};
const [start, end] = process.argv.slice(3, 5).map(Number);
const frameCount = plan.framesPerSegment * plan.segments.length;
if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > frameCount || end <= start || end - start > 24) {
  throw Error('Expected a bounded frame interval within 0..' + frameCount);
}
function configForFrame(frame) {
  const backgrounds=plan.backgrounds||['dark'];
  return {...plan.segments[Math.floor(frame / plan.framesPerSegment)], sequence: 'combo', move: 'jab',
    time: (frame % plan.framesPerSegment) / plan.fps * 1000 * plan.simulationPlaybackSpeed, reduced: false,
    background: backgrounds[Math.min(backgrounds.length-1,Math.floor((frame%plan.framesPerSegment)/plan.framesPerSegment*backgrounds.length))]};
}

(async () => {
  // Decode every original asset before executing a runtime. A failed K atlas
  // rejects the batch; no procedural or different-character fallback is used.
  const cache = new Map();
  for (const value of Object.values(data.assets)) cache.set(value, await loadImage(value));
  const orig = {}; orig.globalThis = orig;
  vm.runInNewContext(data.felicia + ';globalThis.fd=TO_FELICIA;', orig);
  cache.set(orig.fd, await loadImage(orig.fd));
  for (const variant of ['baseline', 'candidate']) {
    vm.runInNewContext(data.variants[variant].find(source => source.path === 'night_walker_reference_v1.js').code, orig);
    const value = orig.NIGHT_WALKER_REFERENCE_V1.src;
    if (!cache.has(value)) cache.set(value, await loadImage(value));
  }
  class Img {
    constructor() { this.listeners = {}; }
    set src(value) {
      this.value = value; this.native = cache.get(value); this.complete = !!this.native;
      this.width = this.naturalWidth = this.native?.width || 0;
      this.height = this.naturalHeight = this.native?.height || 0;
      queueMicrotask(() => {
        const type = this.complete ? 'load' : 'error', event = {type, target: this};
        if (typeof this['on' + type] === 'function') this['on' + type](event);
        for (const listener of this.listeners[type] || []) listener(event);
      });
    }
    get src() { return this.value; }
    addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
    decode() { return this.complete ? Promise.resolve() : Promise.reject(Error('Original image was not decoded')); }
  }
  class Surface {
    constructor(width,height) {
      const canvas=createCanvas(width,height),getContext=canvas.getContext.bind(canvas);
      canvas.getContext=(type,...options)=>{
        const ctx=getContext(type,...options);
        return new Proxy(ctx,{get(target,key){
          if(key==='drawImage')return(image,...args)=>target.drawImage(image.native||image,...args);
          const value=target[key];return typeof value==='function'?value.bind(target):value;
        },set(target,key,value){target[key]=value;return true;}});
      };
      return canvas;
    }
  }
  const factory = vm.runInNewContext('(' + code + ')', {
    console, setTimeout, window: {Image: Img, OffscreenCanvas: Surface, performance: {now: () => 0}}, HTMLImageElement: Img
  });
  const lanes = {}, readiness = {};
  for (const variant of ['baseline', 'candidate']) {
    const canvas = createCanvas(560, 370), context = canvas.getContext('2d');
    const proxy = new Proxy(context, {
      get(target, key) {
        if (key === 'drawImage') return (image, ...args) => target.drawImage(image.native || image, ...args);
        const value = target[key]; return typeof value === 'function' ? value.bind(target) : value;
      },
      set(target, key, value) { target[key] = value; return true; }
    });
    const runtime = factory({variant, assets: data.assets, manifest: data.manifest,
      felicia: data.felicia, sources: data.variants[variant], kOnly: data.kOnly}, {getContext: () => proxy});
    readiness[variant] = await runtime.ready();
    lanes[variant] = {canvas, runtime};
  }
  // Each segment starts at simulation time zero, including the mirrored K pass.
  const segmentStart = Math.floor(start / plan.framesPerSegment) * plan.framesPerSegment;
  for (let frame = segmentStart; frame < start; frame++) {
    for (const lane of Object.values(lanes)) lane.runtime.render(configForFrame(frame));
  }
  fs.mkdirSync(path.join(out, 'frames'), {recursive: true});
  for (let frame = start; frame < end; frame++) {
    const config = configForFrame(frame);
    for (const lane of Object.values(lanes)) lane.runtime.render(config);
    const canvas = createCanvas(960, 616), x = canvas.getContext('2d');
    x.scale(.75, .75); x.fillStyle = '#090e17'; x.fillRect(0, 0, 1280, 822);
    x.fillStyle = '#8effbd'; x.font = 'bold 12px sans-serif'; x.fillText('DEFIED STARS / ANIMATION REVIEW', 28, 33);
    x.fillStyle = '#eaf0ed'; x.font = 'bold 38px sans-serif'; x.fillText('Fighting Flow', 28, 80);
    x.fillStyle = '#93a9b6'; x.font = '17px sans-serif';
    x.fillText(config.actor.toUpperCase() + ' · facing ' + (config.face === 1 ? 'right' : 'left') + ' · ' + config.background + ' background · ' + plan.simulationPlaybackSpeed + '× source clock', 29, 116);
    x.fillStyle = '#efc576'; x.font = 'bold 12px sans-serif'; x.fillText('REVIEW CANDIDATE · RELEASE HELD', 938, 42);
    x.fillStyle = '#111c29'; x.fillRect(26, 153, 606, 466); x.fillRect(648, 153, 606, 466);
    x.strokeStyle = '#2c3d49'; x.strokeRect(26, 153, 606, 466);
    x.strokeStyle = '#3b6b56'; x.strokeRect(648, 153, 606, 466);
    x.fillStyle = '#c9d9de'; x.font = 'bold 14px sans-serif'; x.fillText('PREVIOUS REVIEW', 46, 182);
    x.fillStyle = '#93a9b6'; x.font = '12px monospace'; x.fillText(data.baseline.slice(0, 12), 480, 182);
    x.fillStyle = '#8effbd'; x.font = 'bold 14px sans-serif'; x.fillText('SPRITE CORRECTION', 668, 182);
    x.fillStyle = '#93a9b6'; x.font = '12px monospace'; x.fillText('Candidate source snapshot', 1048, 182);
    x.imageSmoothingEnabled = false;
    x.drawImage(lanes.baseline.canvas, 27, 200, 604, 399);
    x.drawImage(lanes.candidate.canvas, 649, 200, 604, 399);
    x.fillStyle = '#233b48'; x.fillRect(28, 648, 1224, 4);
    x.fillStyle = '#8effbd'; x.fillRect(28, 648, 1224 * frame / frameCount, 4);
    x.fillStyle = '#eaf0ed'; x.font = 'bold 16px sans-serif';
    x.fillText('Actual runtime renderers · original character pixels · reviewed transparency masks', 28, 695);
    x.fillStyle = '#93a9b6'; x.font = '14px sans-serif';
    x.fillText('Empty gaps show the scene. Boots, clothing, hands and green/white effect highlights retain their original pixels.', 28, 722);
    x.fillText('Native-canvas fixture. Not gameplay footage, input validation, balance proof, or device acceptance.', 28, 748);
    x.fillStyle = '#6d8999'; x.font = '12px monospace';
    x.fillText('Baseline ' + data.baseline.slice(0, 12) + ' · candidate source and asset hashes in accompanying receipt', 28, 791);
    fs.writeFileSync(path.join(out, 'frames', String(frame).padStart(5, '0') + '.png'), canvas.toBuffer('image/png'));
    if (global.gc) global.gc();
  }
  console.log(JSON.stringify({rendered: [start, end], readiness}));
})().catch(error => { console.error(error); process.exit(1); });
