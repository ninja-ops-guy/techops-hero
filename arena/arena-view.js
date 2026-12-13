// Private Arena presentation. Snapshots in, pixels out. No campaign script,
// save access, prediction, or changes to server-owned contacts and movement.
(function () {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const lobby = $('#lobby'), select = $('#character'), board = $('#board');
  if (location.protocol==='https:') {
    $('.tag').textContent='Private LAN';
    $('#status').textContent='Create a room and share the code with a second enrolled device.';
  }
  const pilots = [...document.querySelectorAll('.pilot')];
  const colors = ['#65f9d7', '#ffb16e'];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const kits = {
    mike: ['Breaker (ground)', 'Sweep (ground)'],
    k: ['Rise (ground)', 'Descent (air)'],
    iona: ['Flurry', 'Burst'],
    felicia: ['Violin notes', 'Missile call (ground)']
  };
  // Classified assets/visual-combat/mike-moves.json, never MIKE_ACTIONS.
  const mikeRows = ['jab','cross','uppercut','low','kick','rising-kick','sweep','launcher',
    'air','air-kick','air-slam','dash','grab','throw','throw-up','throw-down','block','hurt','down'];
  const ionaCells = {idle:0,jump:5,block:6,jab:7,cross:8,uppercut:9,low:10,kick:11,
    'rising-kick':12,sweep:13,launcher:14,air:15,'air-kick':16,'air-slam':17,
    dash:18,grab:19,throw:20,'throw-up':21,'throw-down':20,hurt:22,down:23};
  const substitutions = {'air-down':'air-slam','mike-breaker':'uppercut','mike-sweep':'sweep',
    'k-rise':'uppercut','k-descent':'air-slam','iona-flurry':'cross','iona-burst':'throw',
    'up-throw':'throw-up','down-throw':'throw-down','back-throw':'throw','air-throw':'throw-down'};
  let latest = null, context, lastKit, copyTimer;
  const art = {};
  for (const [id, url] of Object.entries({pier:'/pier.webp', mike:'/mike.png', iona:'/iona.webp', felicia:'/felicia.png'})) {
    const im = art[id] = new Image();
    im.onload = im.onerror = () => { if (context) draw(context, latest); };
    im.src = url;
  }
  function set(node, value) { if (node.textContent !== value) node.textContent = value; }
  function describe(id) {
    if (id === lastKit) return;
    lastKit = id;
    const [a,b] = kits[id];
    set($('#kit'), 'H · '+a+'\nY · '+b);
    set($('#specials'), 'H activates '+a+' and Y activates '+b+'.');
    for (const [key,name] of [['special1',a],['special2',b]]) {
      const el = $('[data-key="'+key+'"]');
      el.title = name;
      el.setAttribute('aria-label', 'Special '+key.slice(-1)+', '+name);
    }
  }
  select.addEventListener('change', () => { if (!lobby.hidden) draw(context, null); });
  $('#code').addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && !e.repeat) $('#join').click();
  });
  const code = () => /^Room ([A-F0-9]{8})\b/.exec($('#status').textContent)?.[1];
  const copy = $('#copy');
  new MutationObserver(() => {
    copy.hidden = !document.body.classList.contains('waiting') || !code() || !navigator.clipboard;
  }).observe($('#status'), {subtree:true,childList:true});
  copy.onclick = async () => {
    const invite = code();
    if (!invite || !lobby.hidden) return;
    try {
      await navigator.clipboard.writeText(invite);
      set(copy, 'Copied');
    } catch { set(copy, 'Select code manually'); }
    copy.blur();
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => set(copy, 'Copy code'), 1600);
  };
  // Room creation, join and reload can leave the viewport scrolled to a lobby
  // button. Return to the playfield once on entry, never on every snapshot.
  function alignPlayfield() {
    if (document.body.classList.contains('playing')) window.scrollTo(0,0);
  }
  window.addEventListener('orientationchange',()=>requestAnimationFrame(alignPlayfield));
  function hud(s) {
    const waiting = !s && lobby.hidden;
    const entering = !!s && !document.body.classList.contains('playing');
    document.body.classList.toggle('waiting', waiting);
    document.body.classList.toggle('playing', !!s);
    board.hidden = !s;
    if (entering) requestAnimationFrame(alignPlayfield);
    if (!waiting) copy.hidden = true;
    const title = s ? 'Private match at Long Wharf' : select.selectedOptions[0].textContent+' at Long Wharf';
    if ($('#arena').getAttribute('aria-label') !== title) $('#arena').setAttribute('aria-label', title);
    if (!s) { describe(select.value); return; }
    const slot = /You are player ([12])/.exec($('#status').textContent)?.[1];
    if (slot) describe(s.players[Number(slot)-1].character);
    set($('#clock span'), 'RD '+s.round);
    set($('#clock b'), String(Math.ceil(s.roundTicks / 60)));
    s.players.forEach((p,i) => {
      const box = pilots[i];
      set(box.querySelector('.name'), 'P'+(i+1)+' '+p.character.toUpperCase());
      set(box.querySelector('.hp'), p.hp+' HP');
      set(box.querySelector('.focus'), p.focus+' Focus');
      set(box.querySelector('.won'), s.scores[i]+(s.scores[i]===1?' win':' wins'));
      box.querySelector('i').style.width = p.hp+'%';
    });
  }

  function oval(c,x,y,w,h,color) {
    c.beginPath(); c.ellipse(x,y,w,h,0,0,Math.PI*2);
    c.fillStyle=color; c.fill();
  }
  function stroke(c,color,width,...points) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function text(c,word,x,y,size,color) {
    c.fillStyle=color; c.font='bold '+size+'px monospace';
    c.textAlign='center'; c.textBaseline='middle'; c.fillText(word,x,y);
  }
  function pose(p,t) {
    if (!p.hp) return ['down',3];
    if (p.stunUntil>t) return ['hurt',2];
    if (p.attack) {
      const id=p.attack.moveId, move=window.ArenaAdvancedMoves.MOVES[id];
      const age=t-p.attack.start+1;
      const frame=age<move.contactTick?0:age<=move.contactTick+2?1:age<move.durationTicks-3?2:3;
      const kind=move.grab&&frame===0?'grab':substitutions[id]||id;
      return [kind,frame];
    }
    if (p.slideUntil>t) return ['sweep',2];
    if (p.dashUntil>t) return ['dash',1];
    if (p.blocking) return ['block',2];
    if (p.y<360) return ['jump',1];
    return [p.vx?'walk':'idle',0];
  }
  function actor(c,p,t,size) {
    const [kind,frame]=pose(p,t), face=p.face, image=art[p.character];
    c.save(); c.translate(p.x,p.y); c.scale(face*size/96,size/96);
    const bob=reduced.matches?0:kind==='walk'?2*Math.abs(Math.sin(t/5)):0;
    c.translate(0,-bob);
    c.shadowColor='#020916'; c.shadowBlur=5;
    if (p.character==='k') window.TechOpsKFighter(c,kind,frame,face,t);
    else if (!image?.naturalWidth) {
      c.scale(face,1); text(c,image?.complete?'Art unavailable':'Loading…',0,-52,14,'#fff');
    } else if (p.character==='mike') {
      const row=mikeRows.indexOf(kind);
      c.drawImage(image,(row<0?0:frame)*176,Math.max(0,row)*144,176,144,-88,-138,176,144);
    } else if (p.character==='iona') {
      const cell=kind==='walk'?1+Math.floor(t/8)%4:
        p.attack&&(frame===0||frame===3)&&kind!=='grab'?(p.y<360?5:6):ionaCells[kind]??0;
      const [x,y,w,h,px,py]=cell===22?[1008,768,240,256,144,240]:
        cell===23?[1248,768,288,256,160,224]:[cell%6*256,Math.floor(cell/6)*256,256,256,128,240];
      c.drawImage(image,x,y,w,h,-px*.44,-py*.44,w*.44,h*.44);
    } else {
      // The source contains one right-facing stance and one violin performance.
      const violin=kind==='felicia-notes';
      if (kind==='down') { c.translate(-36,-24); c.rotate(Math.PI/2); }
      c.drawImage(image,violin?384:128,0,128,128,-51,-101,102,102);
    }
    c.restore();
  }
  function effects(c,p,t,color) {
    const a=p.attack;
    c.save(); c.translate(p.x,p.y); c.scale(p.face,1); c.lineCap='round';
    if (p.blocking || p.floatUntil>t) {
      c.strokeStyle=color;c.lineWidth=5;c.beginPath();
      if (p.blocking) c.arc(-12,-56,62,-1,1);
      else c.ellipse(0,0,36,7,0,0,Math.PI*2);
      c.stroke();
    }
    if (a) {
      const move=window.ArenaAdvancedMoves.MOVES[a.moveId];
      const age=t-a.start+1, windup=age<move.contactTick;
      const y=move.low?-12:-50;
      // Show the entire forward threat lane during the call. There is no
      // fixed impact coordinate in the simulation and no homing projectile.
      if (a.moveId==='felicia-missile' && windup) {
        c.fillStyle='#ff572c45';c.fillRect(0,-18,move.reach,26);
        stroke(c,'#ffe18b',3,0,-18,move.reach,-18);
        c.save();c.translate(move.reach/2,-39);c.scale(p.face,1);
        text(c,'!  DANGER',0,0,25,'#ffdc94');c.restore();
      }
      if (windup || age<move.contactTick+5) {
        const reach=move.reach*(windup?age/move.contactTick:1);
        const tone=p.character==='mike'?'#ff9942':p.character==='k'?'#88ffc2':color;
        c.globalAlpha=windup ? .7 : 1;
        if (a.moveId==='felicia-notes') {
          for(let i=0;i<3;i++) text(c,'♫',reach-i*26,y+12*Math.sin(i*2),28,'#fff');
        } else if (a.moveId!=='felicia-missile'||!windup) {
          stroke(c,'#080c17',7,20,y+8,reach,y);stroke(c,tone,4,20,y+8,reach,y);
        }
      }
    }
    c.restore();
    if (p.stunUntil>t) {
      const x=p.x,y=p.y-55;
      stroke(c,'#ffd59f',4,x-25,y-6,x-41,y-12);
      stroke(c,'#fff5d8',4,x+21,y-4,x+33,y-11);
    }
  }
  function paint(c,s) {
    const field=art.pier;
    c.fillStyle='#122a43'; c.fillRect(0,0,960,420);
    if (field.naturalWidth) c.drawImage(field,0,-61,960,659);
    c.fillStyle='#03091a32'; c.fillRect(0,0,960,420);
    if (!s) {
      oval(c,644,360,92,11,'#02050cd9');
      actor(c,{character:select.value,x:644,y:360,hp:100,face:1},0,226);
      return;
    }
    const airTop=Math.min(...s.players.map(p=>p.y));
    const scale=Math.min(1,334/Math.max(1,360-airTop+108));
    c.save(); c.translate(480,360); c.scale(scale,scale); c.translate(-480,-360);
    for (const p of s.players) oval(c,p.x,361,38,7,'#02050ccc');
    // Keep both numbers visible even if players cross or share a wall.
    const [a,b]=s.players;
    const crowded=Math.abs(a.x-b.x)<76;
    const center=Math.min(884,Math.max(76,(a.x+b.x)/2));
    for (const [i,p] of s.players.entries()) {
      actor(c,p,s.tick,104); effects(c,p,s.tick,colors[i]);
      const left=(a.x<=b.x?0:1)===i;
      const x=crowded ? center+(left?-40:40) : Math.min(925,Math.max(35,p.x));
      const y=p.y-128;
      c.fillStyle=colors[i]; c.fillRect(x-29,y-17,58,34);
      text(c,'P'+(i+1),x,y+1,27,'#061121');
      stroke(c,colors[i],3,x,y+17,p.x,y+27);
    }
    c.restore();
    if(s.phase!=='fight') {
      const label=s.phase==='countdown'?String(Math.ceil(s.remaining/60)):
        s.phase==='disconnected'?'SESSION ENDED':s.winner===null?'DRAW':'P'+(s.winner+1)+' WINS';
      c.fillStyle='#030a16dd'; c.fillRect(262,54,436,72);
      text(c,label,480,93,44,'#f7fbff');
    }
  }
  function draw(c,state) {
    context=c; latest=state;
    hud(state); paint(c,state);
  }
  window.ArenaView=Object.freeze({draw});
})();
