/* Iona's band-reference appearance for her earned linked Night Walker sections.
 * Presentation only: no actor flags are persisted, and combat owns its clock. */
(function (root) {
  'use strict';
  const SRC = 'assets/iona-nightwalker/iona-band-v1.webp';
  const BICYCLE_SRC = 'assets/iona-nightwalker/iona-bicycle-v1.webp';
  const CELLS = Object.freeze({
    idle: 0, jump: 5, block: 6, jab: 7, cross: 8, uppercut: 9,
    low: 10, kick: 11, 'rising-kick': 12, sweep: 13, launcher: 14,
    air: 15, 'air-kick': 16, 'air-slam': 17, 'air-down': 17, dash: 18, grab: 19,
    throw: 20, 'throw-up': 21, 'throw-down': 20, hurt: 22, down: 23
  });
  let image = null, bicycleImage = null, failed = false;
  function warmBicycle() {
    if (!bicycleImage && root.Image) { bicycleImage = new root.Image(); bicycleImage.decoding = 'async'; bicycleImage.src = BICYCLE_SRC; }
    return bicycleImage && bicycleImage.complete && bicycleImage.naturalWidth === 1254 && bicycleImage.naturalHeight === 1254 ? bicycleImage : null;
  }
  function frame(cell) {
    // The generated down pose crosses the nominal final column boundary.
    // Measured blank gutters keep its head out of hurt and retain the full body.
    if (cell === 22) return {rect: [1008, 768, 240, 256], pivot: [144, 240]};
    if (cell === 23) return {rect: [1248, 768, 288, 256], pivot: [160, 224]};
    return {rect: [(cell % 6) * 256, Math.floor(cell / 6) * 256, 256, 256], pivot: [128, 240]};
  }
  function warm() {
    if (!image && root.Image) {
      image = new root.Image();
      image.decoding = 'async';
      image.onerror = function () { failed = true; };
      image.src = SRC;
    }
    return image && image.complete && image.naturalWidth === 1536 && image.naturalHeight === 1024 ? image : null;
  }
  function owns(n) {
    return !!(root.TechOpsNightCombat && root.TechOpsNightCombat.actor(n) === 'iona');
  }
  function sample(n, now) {
    const pose = root.TechOpsNightMoves && root.TechOpsNightMoves.sample(n, now);
    const motion = pose?.motion || root.TechOpsNightMoves?.motion?.(n, now);
    let cell = 0, kind = 'idle', face = n.face || 1;
    if (pose) {
      kind = pose.kind; face = pose.face;
      if (kind === 'bicycle-kick') {
        const contacts=root.TechOpsNightCombat?.MOVES[kind]?.contacts||[75,145,215];
        const contact=Number.isInteger(pose.contactIndex)?pose.contactIndex:contacts.filter(at=>pose.age>=at).length-1;
        const cell=contact<0||pose.frame===3||pose.phase==='anticipation'?0:Math.min(3,contact+1);
        return {kind, cell, face, motion, bicycle: true, rect: [cell % 2 * 627, Math.floor(cell / 2) * 627, 627, 627], pivot: [260, 596], standingHeight: 520};
      }
      if (kind === 'get-up') cell = [23, 10, 6, 0][pose.frame];
      else {
        const visual=root.TechOpsNightCombat?.MOVES[kind]?.visual||kind;cell = CELLS[visual] === undefined ? 6 : CELLS[visual];
        // One distinct action key pose, with guard anticipation/recovery.
        // Injury, defense, grabs, dashes and grounded defeat keep their own pose.
        if (!['down', 'hurt', 'block', 'grab', 'dash'].includes(kind) &&
            (pose.frame === 0 || pose.frame === 3)) cell = n.onGround ? 6 : 5;
      }
    } else if (!n.onGround) { kind = 'jump'; cell = 5; }
    else if (Math.abs(n.vx || 0) > .45) {
      kind = 'walk';
      const time = n._nightCombat ? n._nightCombat.time : now || 0;
      cell = 1 + Math.floor(time / 125) % 4;
    }
    return {kind, cell, face, motion, ...frame(cell)};
  }
  function draw(ctx, n, px, py, now, height) {
    if (!owns(n)) return false;
    return drawFigure(ctx,n,px,py,now,height,sample(n,now));
  }
  function drawCompanion(ctx, position, now, height) {
    const n={x:position.x,y:396,w:22,h:34,face:position.face<0?-1:1,vx:position.vx||0,onGround:true,ifr:0};
    const cell=Math.abs(n.vx)>.45?1+Math.floor((now||0)/125)%4:0;
    return drawFigure(ctx,n,n.x,396,now,height,{face:n.face,...frame(cell)});
  }
  function drawFigure(ctx,n,px,py,now,height,selectedPose) {
    const img = warm(), cx = px + (n.w || 22) / 2, base = py + (n.h || 34) + 3;
    if (!img) {
      // Never silently substitute Mike while an Iona asset is unavailable.
      ctx.save(); ctx.fillStyle = '#eee'; ctx.font = '11px monospace';
      ctx.fillText(failed ? 'Iona · sprite unavailable' : 'Iona · loading', cx - 42, base - 45);
      ctx.restore(); return true;
    }
    let pose = selectedPose, drawnImage = img;
    if (pose.bicycle) {
      const bicycle = warmBicycle();
      if (bicycle) drawnImage = bicycle;
      else pose = {...pose, ...frame(16), standingHeight: 220};
    }
    const scale = (height || 75) / (pose.standingHeight || 220);
    ctx.save(); ctx.imageSmoothingEnabled = false;
    if (n.onGround) {
      ctx.fillStyle = '#0005'; ctx.beginPath();
      ctx.ellipse(cx, base - 1, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    const time = n._nightCombat ? n._nightCombat.time : now || 0;
    if (n.ifr > 0 && Math.floor(time / 80) % 2) ctx.globalAlpha = .55;
    ctx.translate(Math.round(cx), Math.round(base)); ctx.scale(pose.face < 0 ? -1 : 1, 1);
    if (pose.motion && root.TechOpsNightMoves?.apply) root.TechOpsNightMoves.apply(ctx, pose.motion, (height || 75) / 75);
    ctx.drawImage(drawnImage, ...pose.rect, -pose.pivot[0] * scale, -pose.pivot[1] * scale, pose.rect[2] * scale, pose.rect[3] * scale);
    ctx.restore(); return true;
  }
  root.TechOpsIonaNightwalker = {VERSION: 3, SRC, BICYCLE_SRC, CELLS, owns, warm, warmBicycle, frame, sample, draw, drawCompanion};
  warm(); warmBicycle();
})(typeof globalThis !== 'undefined' ? globalThis : this);
