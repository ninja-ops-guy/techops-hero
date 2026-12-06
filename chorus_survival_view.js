(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const view = $('view');
  const ctx = view.getContext('2d', {alpha:false});
  const mapView = $('map');
  const practice = new URLSearchParams(location.search).get('practice') === '1';
  const entry = practice ? null : window.ChorusCampaignEntry?.read();
  const world = window.TechOpsChorusWorld;
  const audio = window.TechOpsChorusAudio?.attach($('sound'));
  const storageKey = practice ? 'techops.chorus.survival.practice.v1' : entry &&
    'techops.chorus.survival.v1.' + JSON.stringify([entry.profileId, entry.runId, entry.ending, entry.outcome]);
  const held = new Set();
  const touchHeld = new Map();
  const taps = new Set();
  let drag = null, dragTurn = 0, pointerFire = false, sprintLatch = false;
  let saved = null, paused = false, lastTime = 0, lastSave = 0, savedRevision = -1;
  let session = null, overlay = '', action = null, storageFailed = false;
  let storedBytes=null, saveBlocked='', memoryOnly=false;
  let previousAmmo = 0, previousHealth = 0, flash = 0, hurt = 0, elapsed = 0;
  let mapShown = false, renderedPhase = '', recentMessage = '', messageTime = 0;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const keyActions = {
    KeyW:'forward', ArrowUp:'forward', KeyS:'back', ArrowDown:'back',
    KeyA:'left', KeyD:'right', ArrowLeft:'turnLeft', ArrowRight:'turnRight',
    ShiftLeft:'sprint', ShiftRight:'sprint', Space:'jump', KeyE:'interact', KeyF:'fire'
  };
  function status(el, value) {
    const text = String(value);
    if (el.textContent !== text) el.textContent = text;
  }
  function setAction(label, fn) {
    $('primary').textContent = label;
    action = fn;
  }
  function dialog(type, title, text, label, fn) {
    overlay = type;
    $('overlay').hidden = false;
    $('screen-title').textContent = title;
    $('screen-desc').textContent = text;
    $('screen-kicker').textContent = practice ? 'Practice • The Cylinder' : 'TechOps Hero • Chorus';
    setAction(label, fn);
    if (document.pointerLockElement) document.exitPointerLock();
    clearControls();
    $('primary').focus({preventScroll:true});
  }
  function closeDialog() {
    overlay = '';
    $('overlay').hidden = true;
    lastTime = 0;
    view.focus({preventScroll:true});
  }
  function readSave() {
    try {storedBytes=localStorage.getItem(storageKey);}
    catch (_) {
      if(practice){
        memoryOnly=true;storageFailed=true;
        status($('storage'),'Practice · saving unavailable');
      } else saveBlocked='The campaign checkpoint could not be read';
      return null;
    }
    if(storedBytes===null)return null;
    try {
      const record=JSON.parse(storedBytes);
      if(record?.version!==1 || record.world?.version!==1){
        saveBlocked='Saved run uses a different version';
        return null;
      }
      if(!world.isValidSnapshot(record.world)){
        saveBlocked='The saved run could not be validated';
        return null;
      }
      return record.world;
    } catch (_) {saveBlocked='Saved run could not be read';return null;}
  }
  function save() {
    if (!storageKey || !session || saveBlocked || memoryOnly) return false;
    try {
      if(localStorage.getItem(storageKey)!==storedBytes){
        saveBlocked='Another session updated this run';
        storageFailed=true;status($('storage'),saveBlocked);return false;
      }
      const bytes=JSON.stringify({version:1,world:world.snapshot(session)});
      localStorage.setItem(storageKey,bytes);
      storedBytes=bytes;savedRevision=session.revision;storageFailed=false;
      status($('storage'),'Checkpoint saved');
      return true;
    } catch (_) {
      storageFailed=true;
      status($('storage'),'Saving unavailable');
      return false;
    }
  }
  function clearControls() {
    held.clear(); taps.clear(); touchHeld.clear(); pointerFire = false; drag = null; dragTurn = 0;
    sprintLatch = false;
    document.querySelectorAll('[data-action]').forEach(b => {
      b.classList.remove('on'); if (b.dataset.action === 'sprint') b.setAttribute('aria-pressed', 'false');
    });
  }
  function pause() {
    if (!session || overlay || session.phase === 'escaped' || session.phase === 'down') return;
    paused = true; save();
    dialog('pause', 'Paused', 'Your position, supplies and round progress are saved here.', 'Resume', () => {
      paused = false; closeDialog();
    });
    if (storageFailed) $('screen-desc').textContent = saveBlocked ? saveBlocked+'. The stored checkpoint is preserved.' : 'Your session is paused. Saving is unavailable on this device.';
  }
  function openWeaponRack() {
    if (overlay || paused || !world.atRack(session)) return;
    overlay='arms';
    if(document.pointerLockElement)document.exitPointerLock();
    clearControls();
    const close=()=>{overlay='';lastTime=0;clearControls();view.focus({preventScroll:true});};
    const shown=window.TechOpsSafehouseArmsDialog.open({
      player:session,site:'simulacrum',
      available:()=>overlay==='arms' && world.atRack(session),
      persist:save,
      equippedHint:'F, click or Fire to use it in a round. Hold to repeat with a submachine gun or heavy machine gun.',
      stats:item=>{
        const result=world.weaponStats(item);
        return [['Damage',result.damage+' HP'],['Recovery',result.recovery+' s'],['Reach',result.reach+' tiles']];
      }
    },close);
    if(!shown)close();
  }
  $('primary').addEventListener('click', () => action?.());
  $('pause').addEventListener('click', pause);
  $('back').addEventListener('click', save);
  $('secondary').addEventListener('click', save);
  window.addEventListener('pagehide', save);
  window.addEventListener('storage', event => {
    if(!memoryOnly && session && (event.key===storageKey || event.key===null) && event.newValue!==storedBytes){
      saveBlocked='Another session changed your checkpoint';storageFailed=true;
      status($('storage'),saveBlocked);
    }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('blur', () => { clearControls(); pause(); });
  function toggleMap() {
    mapShown = !mapShown;
    mapView.hidden = !mapShown;
    $('map-button').setAttribute('aria-expanded', String(mapShown));
  }
  $('map-button').addEventListener('click', toggleMap);
  document.addEventListener('keydown', e => {
    if (!session || overlay==='arms' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat && overlay === 'pause') action();
      else if (!e.repeat && !overlay) pause();
      return;
    }
    if (overlay) return;
    if (e.code === 'KeyM' && !e.repeat) { toggleMap(); return; }
    const name = keyActions[e.code];
    if (name) {
      e.preventDefault(); held.add(e.code);
      if (!e.repeat) taps.add(name);
    }
  });
  document.addEventListener('keyup', e => held.delete(e.code));
  function pressed(name) {
    for (const code of held) if (keyActions[code] === name) return true;
    for (const value of touchHeld.values()) if (value === name) return true;
    return taps.has(name);
  }
  function capture(element, id) {
    try {element.setPointerCapture?.(id);}
    catch (_) { /* An interrupted contact can finish before capture is granted. */ }
  }
  document.querySelectorAll('[data-action]').forEach(b => {
    const name = b.dataset.action;
    b.addEventListener('pointerdown', e => {
      if (overlay || !session) return;
      e.preventDefault(); capture(b,e.pointerId);
      if (name === 'sprint') {
        sprintLatch = !sprintLatch;
        b.setAttribute('aria-pressed', String(sprintLatch)); b.classList.toggle('on', sprintLatch);
        return;
      }
      touchHeld.set(e.pointerId, name); taps.add(name); b.classList.add('on');
    });
    const release = e => {
      touchHeld.delete(e.pointerId);
      if (name !== 'sprint' && !Array.from(touchHeld.values()).includes(name)) b.classList.remove('on');
    };
    b.addEventListener('pointerup', release); b.addEventListener('pointercancel', release);
    b.addEventListener('lostpointercapture', release);
  });
  window.addEventListener('pointerup', e=>{
    const buttonName=touchHeld.get(e.pointerId);
    if(buttonName){
      touchHeld.delete(e.pointerId);
      if(!Array.from(touchHeld.values()).includes(buttonName))
        document.querySelector('[data-action="'+buttonName+'"]')?.classList.remove('on');
    }
    releaseView(e);
  });
  view.addEventListener('pointerdown', e => {
    if (overlay || !session || e.button !== 0) return;
    e.preventDefault(); view.focus({preventScroll:true});
    capture(view,e.pointerId);
    drag = {id:e.pointerId, x:e.clientX};
    if (e.pointerType === 'mouse') { pointerFire = true; taps.add('fire'); }
  });
  view.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || overlay) return;
    dragTurn += (e.clientX - drag.x) * (e.pointerType === 'touch' ? .007 : .004);
    drag.x = e.clientX;
  });
  function releaseView(e) {
    if (drag?.id === e.pointerId) { drag = null; pointerFire = false; }
  }
  view.addEventListener('pointerup', releaseView); view.addEventListener('pointercancel', releaseView);
  view.addEventListener('lostpointercapture', releaseView);
  function canvas(w,h) {
    const c = document.createElement('canvas'); c.width=w; c.height=h; return c;
  }
  const textures = new Map();
  function wallTexture(kind, shade) {
    const key = kind + shade;
    if (textures.has(key)) return textures.get(key);
    const tile = canvas(64,96), g=tile.getContext('2d');
    const paint=(c,x,y,w,h) => {g.fillStyle=c;g.fillRect(x,y,w,h);};
    const brick = kind === 'brick' || kind === 'storefront', shelter = kind === 'shop';
    paint(brick ? '#745349' : shelter ? '#50645a' : '#424d51',0,0,64,96);
    if (kind === 'vault' || kind === 'mantle') {
      paint(kind === 'vault' ? '#907454' : '#596b62',0,0,64,96);
      for(let y=4;y<96;y+=12){paint('#39443e',0,y,64,2);paint('#778878',0,y+2,64,1);}
      paint('#242f28',0,2,64,15);
      for(let i=-16;i<74;i+=20) {
        g.fillStyle='#dbad64'; g.beginPath();g.moveTo(i,3);g.lineTo(i+10,3);g.lineTo(i+4,14);g.lineTo(i-6,14);g.fill();
      }
      paint('#c5cbb5',0,0,64,2);paint('#26312b',0,91,64,5);
    } else if (brick) {
      for(let y=0;y<96;y+=9){
        paint('#443c39',0,y,64,2); paint('#806459',0,y+2,64,1);
        for(let x=(y%18?7:22);x<64;x+=27) paint('#4c413c',x,y,2,9);
      }
      paint('#414944',8,12,48,39);paint('#19282b',11,15,42,33);
      for(let i=0;i<3;i++) paint(i===1?'#a48b66':'#647f7c',13+i*13,17,9,23);
      paint('#344846',8,48,48,4);
      if(kind==='storefront'){
        paint('#304337',4,54,56,16);paint('#ac9170',5,55,54,12);g.fillStyle='#332f25';g.textAlign='center';g.font='bold 7px monospace';g.fillText('SERVICE 04',32,64);
        for(let i=0;i<8;i++){paint('#212925',7+i*6,73,5,18);paint('#5f6d5e',9+i*6,75,1,14);}
      }
    } else if(shelter || kind==='pegboard' || kind==='parts') {
      paint('#525d4e',0,0,64,96);
      for(let i=0;i<64;i+=8){paint('#3c463a',i,0,1,96);paint('#697363',i+1,0,1,96);}
      paint('#a4a887',0,5,64,2);paint('#39493e',0,8,64,3);
      if(kind==='pegboard'){
        paint('#322f26',3,23,58,42);paint('#887659',5,25,54,38);
        for(let y=27;y<62;y+=4)for(let x=7;x<58;x+=4)paint('#5a513d',x,y,1,1);
        for(let i=0;i<5;i++){const x=8+i*10,y=31+(i%2)*4;paint('#37392e',x+1,y+1,3,18);paint('#87998f',x,y,3,12);paint('#bec3ab',x,y,1,10);paint('#535e51',x-2,y-2,7,5);paint('#bc8756',x-1,y+11,4,8);}
      }else if(kind==='parts'){
        for(let y=23;y<81;y+=18){
          paint('#2d352f',3,y-1,58,16);
          for(let x=6;x<57;x+=9){paint((x+y)%3?'#9d886b':'#c1ab7e',x,y+3,7,9);paint('#c4bb93',x+1,y+6,4,2);paint('#746145',x+1,y+3,1,8);}
          paint('#b69d76',2,y+12,60,2);paint('#514d3e',2,y+14,60,2);
        }
      }else{
        paint('#2d3d32',5,17,54,18);paint('#c9b58d',6,18,52,15);
        g.fillStyle='#273e30';g.font='bold 8px monospace';g.textAlign='center';g.fillText('CYLINDER',32,28);
        paint('#3b4840',7,44,48,36);paint('#819189',10,46,42,29);
        paint('#34483b',30,47,3,27);paint('#25372e',10,67,42,3);
      }
      paint('#2a382f',0,84,64,4);paint('#7d795e',0,88,64,1);
    } else {
      for(let i=0;i<64;i+=8){paint('#344045',i,0,2,96);paint('#5a6869',i+2,0,1,96);}
      paint('#252e31',6,19,52,28);paint('#516163',8,21,48,24);
      for(let y=23;y<44;y+=4)paint('#263637',11,y,42,2);
      paint('#303e40',0,62,64,4);paint('#6e7770',0,63,64,1);
      paint('#df9662',8,9,8,3);paint('#8f6646',17,9,7,3);
      if(kind==='conduit'){
        for(let i=0;i<2;i++){const x=8+i*17;paint('#242d2e',x+2,0,7,95);paint('#5b7270',x,0,6,95);paint('#8d9280',x,0,2,95);
          for(let y=11;y<96;y+=24){paint('#2e3c37',x-1,y,8,4);paint('#a5a68e',x-1,y,8,1);}}
        paint('#2f3932',39,48,21,29);paint('#9b8b71',40,49,19,25);
        g.textAlign='center';g.fillStyle='#50483e';g.font='bold 11px monospace';g.fillText('04',50,65);
      }
      if(kind==='growth'){
        // Cable and tissue follow the same service channels.
        for(let i=0;i<7;i++){g.beginPath();g.moveTo(56-i*3,0);g.bezierCurveTo(12+i*4,29,66-i*4,41,22+i*3,66);g.bezierCurveTo(8+i*4,79,34+i*2,82,12+i*3,96);g.strokeStyle=i%2?'#674c61':'#483c4c';g.lineWidth=i%3+1;g.stroke();}
        for(let i=0;i<9;i++)paint('#88677a',22+(i*7)%28,17+(i*8)%72,2,1);
      }
    }
    // Fixed grain stays attached to the surface as the camera moves.
    for(let i=0;i<120;i++)paint(i%2?'#171f1a30':'#d1c4a824',(i*37)%64,(i*47+Math.floor(i/3))%96,i%3+1,1);
    if(shade){paint('rgba(9,19,19,'+(shade*.073)+')',0,0,64,96);}
    textures.set(key,tile); return tile;
  }
  function sprite(path, rect) {
    const obj = {rect, image:new Image()}; obj.image.src=path; return obj;
  }
  const art = {
    guard:sprite('assets/campaign/sector04.access_guard.idle.png',[34,23,123,219]),
    worker:sprite('assets/campaign/plating.operator.idle.png',[66,218,60,152]),
    mass:sprite('assets/campaign/sector04.purple_damage.enemy.png',[20,40,280,170])
  };
  const markerArt = new Map();
  function markerSprite(kind, label='') {
    const type = /clock/i.test(label)?'clock':/shelf/i.test(label)?'supply':/chime/i.test(label)?'chime':kind;
    if(markerArt.has(type)) return markerArt.get(type);
    const c=canvas(96,128),g=c.getContext('2d');
    const box=(col,x,y,w,h)=>{g.fillStyle=col;g.fillRect(x,y,w,h);};
    function letters(str,x,y,size,color){g.fillStyle=color;g.font='bold '+size+'px monospace';g.textAlign='center';g.fillText(str,x,y);}
    function line(col,x,y,ex,ey,lw=1){g.strokeStyle=col;g.lineWidth=lw;g.beginPath();g.moveTo(x,y);g.lineTo(ex,ey);g.stroke();}
    if(type==='door' || type==='escape' || type==='chime'){
      // A partly open metal leaf leaves the street visible through the right half.
      box('#26382f',1,4,94,4);box('#839185',2,5,90,2);
      box('#27342e',1,7,4,118);box('#8d9b8b',1,7,1,118);
      box('#304339',90,8,4,117);box('#809386',92,8,1,117);
      g.fillStyle='#263b34';g.beginPath();g.moveTo(4,8);g.lineTo(49,23);g.lineTo(49,111);g.lineTo(4,125);g.fill();
      g.fillStyle='#617468';g.beginPath();g.moveTo(7,12);g.lineTo(46,24);g.lineTo(46,110);g.lineTo(7,120);g.fill();
      line('#9daa92',7,13,45,25,1.5);line('#34463b',45,26,45,109,2);
      for(let i=0;i<22;i++){const x=9+(i*7)%33,y=31+(i*13)%68;line('#718375',x,y,x+2,y-1);}
      box('#384a40',13,28,21,24);box('#a1aea0',14,29,18,21);box('#3a5150',16,31,14,17);
      line('#667f76',16,44,28,33,2);line('#546d64',16,47,29,36);
      box('#39453a',11,68,29,8);line('#576254',9,66,42,64,6);line('#c2c8b0',10,64,40,62,3);
      line('#e5debd',12,62,39,60,1);box('#28392e',34,59,5,5);
      letters('PUSH',25,79,6,'#c6caaf');
      box('#5b6258',14,12,19,5);line('#a1a398',30,13,38,8,2);line('#4b584f',38,8,45,7,2);
      box('#3b483a',53,1,31,12);box('#b4c69b',55,3,27,8);letters('EXIT',68,10,7,'#324934');
      box('#9a805f',4,124,88,2);box('#536555',5,126,84,1);
    }else if(type==='clock'){
      box('#283731',42,53,12,70);box('#776950',33,120,31,6);
      g.fillStyle='#404a43';g.beginPath();g.arc(48,39,22,0,Math.PI*2);g.fill();
      g.fillStyle='#d6cba8';g.beginPath();g.arc(48,39,18,0,Math.PI*2);g.fill();
      for(let i=0;i<12;i++){const a=i*Math.PI/6;box('#6c6954',47+Math.cos(a)*15,38+Math.sin(a)*15,2,2);}
      line('#403e34',48,39,42,30,2);line('#403e34',48,39,58,39,2);box('#7b4c3d',47,38,3,3);
    }else if(type==='arms'){
      box('#202e29',6,18,83,105);box('#50645a',9,20,77,99);box('#293b34',12,23,71,92);
      for(let y=38;y<108;y+=7)for(let x=17;x<80;x+=8)box('#48574e',x,y,1,1);
      for(let i=0;i<3;i++){
        const y=45+i*21;line('#a5b0a3',20,y,65-i*4,y-6,3);line('#928367',19,y+2,28,y-1,4);
        line('#566555',37,y+1,40,y+5);box('#a09979',67,y-5,8,4);
      }
      box('#a5a890',11,23,73,11);letters('WEAPONS',48,31,8,'#2f4439');
      box('#182c23',8,110,79,8);box('#a0845f',8,109,79,2);
    }else if(type==='supply'){
      box('#28372e',1,61,94,63);box('#8b7558',3,64,89,55);
      for(let i=0;i<7;i++)box(i%2?'#7d694f':'#9f8561',7+i*12,68,9,46);
      box('#354638',0,59,96,10);box('#c2aa7d',0,57,96,4);box('#9b9a80',5,58,83,1);
      for(let i=0;i<4;i++){box('#474f42',8+i*10,45-i%2*3,7,12+i%2*3);box('#c6ab77',9+i*10,50,5,3);}
      box('#3d5044',60,32,25,24);box('#a4ad94',62,34,21,17);box('#506c5c',65,37,15,10);
      box('#455348',69,51,7,5);box('#9ca28d',64,55,18,2);
      box('#c8b38a',15,76,64,14);letters('HARDWARE',47,86,9,'#3a4439');
      box('#384034',0,120,95,6);box('#a99e77',3,120,89,2);
    }else{
      const accent = type==='clue'?'#ba9fbc':'#dbaa78';
      box('#39433b',29,32,41,88);box('#6d7a69',32,35,35,77);
      box('#9ea28b',32,35,1,75);box('#899886',62,36,2,75);
      box('#313f3a',36,41,26,28);box('#829989',38,43,22,23);
      box('#354c43',40,45,18,16);box('#afc195',42,49,8,2);box('#7b9e80',42,54,13,1);
      box('#4b5a4e',36,75,26,17);for(let i=0;i<3;i++){box('#b2b59f',39+i*7,78,3,7);box(i===2?accent:'#819283',40+i*7,78,2,3);}
      box('#b6a487',37,97,21,5);box('#3b493f',26,115,46,7);box('#909580',29,116,40,2);
    }
    const obj={image:c,rect:[0,0,96,128]};markerArt.set(type,obj);return obj;
  }
  function markerList() {return world.markers(session);}
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

  function sizeView() {
    const ratio = view.clientWidth/Math.max(view.clientHeight,1);
    const w = Math.min(540,Math.max(220,Math.round(view.clientWidth*.72)));
    const h = Math.max(114,Math.round(w/ratio));
    if(view.width!==w || view.height!==h) {view.width=w;view.height=h;ctx.imageSmoothingEnabled=false;}
  }
  function backdrop(w,h,horizon,p) {
    const g=ctx.createLinearGradient(0,0,0,horizon);g.addColorStop(0,'#182931');g.addColorStop(.66,'#394947');g.addColorStop(1,'#95786b');
    ctx.fillStyle=g;ctx.fillRect(0,0,w,horizon);
    const period=620;const shift=((p.angle/(2*Math.PI)*period*3)%period+period)%period;
    for(let band=-1;band<Math.ceil(w/period)+1;band++){
      const origin=band*period-shift;
      for(let i=0;i<17;i++){
        const bw=17+(i*13)%33, x=origin+i*37, height=h*(.12+((i*13)%31)/100);
        const top=horizon-height;ctx.fillStyle=i%3===0?'#364344':'#303b40';ctx.fillRect(x,top,bw,height+2);
        if(i%4===0){ctx.fillRect(x+3,top-8,2,9);ctx.fillRect(x+4,top-6,9,1);}
        for(let k=0;k<6;k++){ctx.fillStyle=k%4?'#50615a':'#a18e6f';ctx.fillRect(x+4+(k*11)%Math.max(5,bw-8),top+5+(k*7)%21,2,1);}
      }
      const tankX=origin+455,tankY=horizon-h*.40;
      ctx.fillStyle='#374344';ctx.fillRect(tankX,tankY,19,14);ctx.fillRect(tankX-2,tankY-2,23,3);ctx.fillRect(tankX+3,tankY-4,13,3);
      ctx.fillRect(tankX+3,tankY+10,2,28);ctx.fillRect(tankX+15,tankY+10,2,28);
    }
    ctx.fillStyle='#506460';ctx.fillRect(0,horizon-5,w,2);
    const floor=ctx.createLinearGradient(0,horizon,0,h);floor.addColorStop(0,'#554e43');floor.addColorStop(.18,'#3b433d');floor.addColorStop(1,'#262e2a');
    ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
  }
  function drawFloor(w,h,mid,projection,eye,p) {
    // World-space grid seams and wet patches slide with foot movement.
    const ca=Math.cos(p.angle), sa=Math.sin(p.angle);
    const image=ctx.getImageData(0,mid,w,h-mid);
    const pix=image.data;
    for(let y=mid+2;y<h;y+=2){
      const d=projection*eye/(y-mid);
      if(d>22)continue;
      const stepX=-sa*d/projection, stepY=ca*d/projection;
      let xw=p.x+ca*d-stepX*w*.5, yw=p.y+sa*d-stepY*w*.5;
      for(let x=0;x<w;x+=2,xw+=stepX*2,yw+=stepY*2){
        const fx=xw-Math.floor(xw),fy=yw-Math.floor(yw);
        const cx=Math.floor(xw),cy=Math.floor(yw);
        const seam=fx<.018 || fy<.018,mark=((cx*13+cy*17)%11===3 && fx>.41 && fx<.48 && fy<.80);
        const wet=(Math.sin(xw*2.5+yw*.4)+Math.cos(yw*5.2+xw*.3)>1.38);
        const fleck=(Math.floor(xw*19)*17+Math.floor(yw*19)*29)%23;
        const shade=seam?-12:wet?7:fleck===5?-7:fleck===10?5:0;
        if(!shade && !mark)continue;
        const row=(y-mid)*w+x, base=row*4;
        const r=mark?132:pix[base]+shade, gr=mark?111:pix[base+1]+shade, b=mark?70:pix[base+2]+shade;
        for(const offset of [0,1,w,w+1]){
          if((offset>=w && y+1>=h)||(offset%w===1 && x+1>=w))continue;
          const j=(row+offset)*4;pix[j]=r;pix[j+1]=gr;pix[j+2]=b;
        }
      }
    }
    ctx.putImageData(image,0,mid);
  }
  function projectSprites(p,w,projection) {
    const listed=markerList().map(m=>({...m,kind:m.kind,art:markerSprite(m.kind,m.label),height:m.kind==='door'||m.kind==='escape'?1.76:m.kind==='supply'?1.25:1.08}));
    const staticProps = [
      {kind:'supply',x:2.5,y:4.5,height:1.25},
      {kind:'clue',label:'Stopped clock',x:2.5,y:2.5,height:1.4},
      {kind:'door',x:5.5,y:6.5,height:1.76}
    ];
    staticProps.forEach(m=>{if(!listed.some(t=>t.x===m.x&&t.y===m.y))listed.push({...m,art:markerSprite(m.kind,m.label)});});
    if(session.ally && session.ally.active!==false) {
      const ally=session.ally;
      listed.push({...ally,art:art.worker,height:ally.state==='pinned'?.84:1.45});
    }
    session.enemies.forEach(e=>{
      if(e.health<=0)return;
      const large=e.kind==='binder';
      listed.push({...e,art:large?art.mass:art.guard,height:large?1.45:1.52});
    });
    const ca=Math.cos(p.angle),sa=Math.sin(p.angle), set=[];
    listed.forEach(item=>{
      const dx=item.x-p.x,dy=item.y-p.y,d=dx*ca+dy*sa;
      if(d<=.14 || !item.art.image.width) return;
      const x=w*.5+(-dx*sa+dy*ca)*projection/d;
      const h=item.height*projection/d;
      const spriteW=h*item.art.rect[2]/item.art.rect[3];
      if(x+spriteW/2<0 || x-spriteW/2>=w)return;
      set.push({...item,d,h,x0:x-spriteW/2,x1:x+spriteW/2});
    });
    return set.sort((a,b)=>b.d-a.d);
  }
  function slices(p,rayX,rayY) {
    let x=Math.floor(p.x),y=Math.floor(p.y);
    const sx=rayX<0?-1:1,sy=rayY<0?-1:1;
    const dx=1/Math.max(Math.abs(rayX),.000001),dy=1/Math.max(Math.abs(rayY),.000001);
    let edgeX=(rayX<0?p.x-x:x+1-p.x)*dx,edgeY=(rayY<0?p.y-y:y+1-p.y)*dy;
    const list=[];
    for(let i=0;i<64;i++){
      const side=edgeX>edgeY;
      const d=side?edgeY:edgeX;
      if(side){y+=sy;edgeY+=dy;}else{x+=sx;edgeX+=dx;}
      if(d>34)break;
      const tile=world.tileAt(x,y),height=world.wallHeight(tile);
      if(!height)continue;
      const u=side?p.x+d*rayX:p.y+d*rayY;
      const kind=tile==='v'?'vault':tile==='m'?'mantle':(x<=5 && (y===0 || y===12 || x===0 || x===5))?['parts','pegboard','shop'][(Math.abs(x*2+y))%3]:['brick','conduit','steel','growth','storefront','steel'][Math.abs(x*7+y*11)%6];
      list.push({d:Math.max(d,.035),far:Math.min(edgeX,edgeY),side,height,kind,u:u-Math.floor(u)});
      if(tile==='#')break;
    }
    // Include platform tops under the player when standing on them.
    const under=world.tileAt(Math.floor(p.x),Math.floor(p.y));
    if(under==='m' || under==='v'){
      const ox=(rayX<0?p.x-Math.floor(p.x):Math.floor(p.x)+1-p.x)*dx;
      const oy=(rayY<0?p.y-Math.floor(p.y):Math.floor(p.y)+1-p.y)*dy;
      list.unshift({d:.035,far:Math.min(ox,oy),side:false,height:world.wallHeight(under),kind:under==='m'?'mantle':'vault',topOnly:true,u:0});
    }
    return list;
  }
  function drawWorld() {
    sizeView();
    const p=session.player,w=view.width,h=view.height;
    const mid=Math.floor(h*.46),projection=Math.min(w/(2*Math.tan(Math.PI*38/180)),h*.96),eye=.83+(p.z||0);
    backdrop(w,h,mid,p);drawFloor(w,h,mid,projection,eye,p);
    const sprites=projectSprites(p,w,projection),ca=Math.cos(p.angle),sa=Math.sin(p.angle);
    for(let x=0;x<w;x++){
      const lens=(x+.5-w*.5)/projection,rayX=ca-lens*sa,rayY=sa+lens*ca;
      const walls=slices(p,rayX,rayY).reverse(); let wi=0,si=0;
      while(wi<walls.length || si<sprites.length) {
        const wall=walls[wi],s=sprites[si];
        if(s && (!wall || s.d>wall.d)) {
          si++;
          if(x<s.x0 || x>=s.x1)continue;
          const [sx,sy,sw,sh]=s.art.rect,strip=clamp(Math.floor((x-s.x0)/(s.x1-s.x0)*sw),0,sw-1);
          const targetTop=mid+eye*projection/s.d-s.h;
          ctx.drawImage(s.art.image,sx+strip,sy,1,sh,x,targetTop,1,s.h);
          continue;
        }
        wi++;
        const top=mid+(eye-wall.height)*projection/wall.d, bottom=mid+eye*projection/wall.d;
        const farTop=mid+(eye-wall.height)*projection/Math.max(wall.far,.035);
        if(eye>wall.height && top>farTop){
          ctx.fillStyle=wall.kind==='vault'?'#ac9d76':'#788c79';
          ctx.fillRect(x,farTop,1,Math.max(1,top-farTop+1));
          if(top<h){ctx.fillStyle='#c7c49c';ctx.fillRect(x,top-1,1,2);}
        }
        if(wall.topOnly || bottom<=0 || top>=h)continue;
        const shade=clamp(Math.floor(wall.d*.54)+(wall.side?2:0),0,10);
        const texture=wallTexture(wall.kind,shade);
        ctx.drawImage(texture,Math.floor(wall.u*64),0,1,96,x,top,1,Math.max(1,bottom-top));
      }
    }
    const vignette=ctx.createRadialGradient(w*.48,h*.45,h*.17,w*.5,h*.52,Math.max(w*.6,h*.68));
    vignette.addColorStop(0,'rgba(21,17,27,0)');vignette.addColorStop(.65,'rgba(23,19,31,.07)');vignette.addColorStop(1,'rgba(10,12,20,.53)');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
    drawTool(w,h);
    if(hurt>0 && !reduced) {ctx.fillStyle='rgba(203,62,43,'+(hurt*.27)+')';ctx.fillRect(0,0,w,h);}
    if(mapShown) drawMap(p);
  }
  function drawTool(w,h) {
    const s=Math.max(.75,Math.min(1.5,h/245));
    ctx.save();ctx.translate(Math.round(w*.68),h);ctx.scale(s,s);
    const family=window.TechOpsSafehouseArms.equipped(session)?.family;
    if(family==='bow' || family==='crossbow'){
      const cross=family==='crossbow',x=cross?-24:-12,y=cross?-38:-70;
      ctx.lineCap='round';ctx.lineWidth=4;ctx.strokeStyle=cross?'#8e998c':'#a88862';
      ctx.beginPath();ctx.moveTo(x-35,y-11);ctx.quadraticCurveTo(x,y+22,x+38,y-17);ctx.stroke();
      ctx.lineWidth=1;ctx.strokeStyle='#d5c8a5';ctx.beginPath();ctx.moveTo(x-35,y-11);ctx.lineTo(x+(flash>0?1:7),y+13);ctx.lineTo(x+38,y-17);ctx.stroke();
      ctx.lineWidth=cross?8:5;ctx.strokeStyle='#665d46';ctx.beginPath();ctx.moveTo(x,y+5);ctx.lineTo(15,0);ctx.stroke();
      if(!flash){ctx.strokeStyle='#c0c3ad';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+6,y+11);ctx.lineTo(x-9,y-15);ctx.stroke();}
      ctx.restore();return;
    }
    if(family==='shotgun'||family==='hmg'||family==='smg'){
      const wide=family==='hmg'?18:9,long=family==='smg'?18:33;
      ctx.fillStyle='#29322f';ctx.fillRect(-28,-48-long,wide,long+15);
      ctx.fillStyle='#758177';ctx.fillRect(-27,-49-long,wide-2,3);
      ctx.fillStyle=family==='shotgun'?'#8e7458':'#4e5e52';ctx.fillRect(-28,-57,wide+3,11);
    }
    ctx.fillStyle='#141b19';ctx.beginPath();ctx.moveTo(-8,0);ctx.lineTo(-28,-38);ctx.lineTo(-24,-51);ctx.lineTo(-12,-54);ctx.lineTo(14,-43);ctx.lineTo(42,0);ctx.fill();
    ctx.fillStyle='#38443f';ctx.beginPath();ctx.moveTo(-23,-50);ctx.lineTo(-12,-51);ctx.lineTo(8,-43);ctx.lineTo(-3,-41);ctx.fill();
    ctx.fillStyle='#768578';ctx.fillRect(-21,-48,9,2);ctx.fillStyle='#abbe95';ctx.fillRect(-17,-54,3,3);ctx.fillStyle='#725b47';ctx.fillRect(-1,-25,14,25);
    if(flash>0 && !reduced){ctx.fillStyle='#f6d090';ctx.fillRect(-25,-67,10,14);ctx.fillStyle='#fff3bd';ctx.fillRect(-24,-61,5,7);}
    ctx.restore();
  }
  function drawMap(p) {
    const map=world.map,cell=8;
    if(mapView.width!==map[0].length*cell || mapView.height!==map.length*cell) {
      mapView.width=map[0].length*cell;mapView.height=map.length*cell;
    }
    const g=mapView.getContext('2d');g.fillStyle='#112019';g.fillRect(0,0,mapView.width,mapView.height);
    map.forEach((row,y)=>Array.from(row).forEach((t,x)=>{
      if(t==='.')return;
      g.fillStyle=t==='#'?'#526358':t==='v'?'#ba995e':'#87a598';g.fillRect(x*cell,y*cell,cell-1,cell-1);
    }));
    markerList().forEach(m=>{g.fillStyle=m.active?'#ffca79':'#7a977e';g.fillRect(m.x*cell-2,m.y*cell-2,4,4);});
    if(session.ally && session.ally.active!==false){g.fillStyle='#8ccaee';g.fillRect(session.ally.x*cell-2,session.ally.y*cell-2,4,4);}
    g.save();g.translate(p.x*cell,p.y*cell);g.rotate(p.angle);g.fillStyle='#eaf8d7';g.beginPath();g.moveTo(5,0);g.lineTo(-3,-3);g.lineTo(-3,3);g.fill();g.restore();
  }
  function display() {
    const p=session.player;
    status($('phase'), session.phase==='safehouse'?'The Cylinder • Safehouse':'The Cylinder • Round '+session.round);
    status($('objective'), world.objective(session));const prompt=world.prompt(session);status($('prompt'),prompt?('E / Use · '+prompt):'');
    if(session.message!==recentMessage) {recentMessage=session.message;messageTime=elapsed+5;}
    status($('message'), elapsed<messageTime ? (recentMessage||'') : '');
    status($('health'),Math.ceil(p.health));status($('stamina'),Math.ceil(p.stamina));status($('ammo'),p.ammo);
    status($('salvage'),session.salvage);status($('partner'),session.ally?.state||'—');
    $('health-bar').style.width=clamp(p.health,0,100)+'%';$('stamina-bar').style.width=clamp(p.stamina,0,100)+'%';
    if(session.phase!==renderedPhase){
      renderedPhase=session.phase;
      if(renderedPhase==='down' || renderedPhase==='escaped'){
        const done=renderedPhase==='escaped';save();
        dialog(done?'won':'lost',done?'The door opens':'The Chorus closes in',
          done?'You found the service exit. The Cylinder run is complete.':'Start a new run at The Cylinder with the clues you learned.',
          done?'Replay the loop':'Retry from the safehouse',()=>{
            world.step(session,{interact:false},1/60);world.step(session,{interact:true},1/60);
            renderedPhase='';save();closeDialog();
          });
      }
    }
  }
  function frame(time) {
    requestAnimationFrame(frame);
    if(!session)return;
    if(!lastTime)lastTime=time;
    const dt=Math.min((time-lastTime)/1000,.09);lastTime=time;
    if(!overlay && !paused){
      elapsed+=dt;
      const input={forward:Number(pressed('forward'))-Number(pressed('back')),
        strafe:Number(pressed('right'))-Number(pressed('left')),
        turn:(Number(pressed('turnRight'))-Number(pressed('turnLeft')))*2.05+dragTurn/Math.max(dt,.001),
        sprint:sprintLatch||pressed('sprint'),jump:pressed('jump'),interact:pressed('interact'),fire:pointerFire||pressed('fire')};
      if(input.interact && !session.input.interact && world.atRack(session))openWeaponRack();
      else world.step(session,input,dt);
      if(session.player.ammo<previousAmmo)flash=1;
      if(session.player.health<previousHealth)hurt=1;
      previousAmmo=session.player.ammo;previousHealth=session.player.health;
      flash=Math.max(0,flash-dt*10);hurt=Math.max(0,hurt-dt*3);
      taps.clear();dragTurn=0;
      if(session.revision!==savedRevision || time-lastSave>4000){save();lastSave=time;}
    }
    drawWorld();display();audio?.update(session, Boolean(overlay || paused));
  }
  function start(){
    if(!world){
      dialog('error','Unable to load the district','Reopen this page to load the survival world.','Reload',()=>location.reload());return;
    }
    if(!practice && !entry){
      dialog('locked','Complete the siege','Continue your campaign through the final siege mission to enter The Cylinder. Practice starts an independent run.','Play practice',()=>{location.href='chorus-survival.html?practice=1';});return;
    }
    saved=readSave();
    if(saveBlocked){
      dialog('save-unavailable','Checkpoint unavailable',saveBlocked+'. Your checkpoint is preserved.','Return to campaign',()=>{location.href='index.html';});
      return;
    }
    session=world.create(saved);
    previousHealth=session.player.health;previousAmmo=session.player.ammo;
    status($('mode'),practice?'Practice':'Post-siege');
    $('pause').hidden=false;$('touch').hidden=false;$('hud').hidden=false;
    closeDialog();display();save();requestAnimationFrame(frame);
  }
  start();
})();
