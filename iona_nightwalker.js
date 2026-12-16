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
  const COMBINATIONS = {
    'bicycle-kick': [1, 2, 3],
    'iona-flurry': [CELLS.jab, CELLS.cross, CELLS.uppercut],
    'iona-burst': [CELLS.jab, CELLS.cross, CELLS.jab]
  };
  // Reserve a short chamber between contacts. Hold each extension through
  // the longest simulation step so a slower device still shows each hit.
  function combination(n, pose, move, motion, rest) {
    const a = n._nightCombat.attack, beats = move.contacts;
    const i = motion?.contact ?? beats.reduce((last, t, index) => pose.age >= t ? index : last, -1);
    if (i < 0 || pose.age < beats[i] || (a.finished && i >= a.contactIndex)) return rest;
    const between = i + 1 < beats.length && !a.finished;
    const end = between ? (motion?.calm ? beats[i + 1] : beats[i] + 50) :
      Math.min(a.duration - 1, beats[i] + 65);
    return pose.age < end ? COMBINATIONS[pose.kind][i] : rest;
  }
  function actionCell(n, pose, move, motion) {
    const {kind, frame, age} = pose;
    const rest = n.onGround ? CELLS.block : CELLS.jump;
    if (kind === 'get-up') return [CELLS.down, CELLS.low, CELLS.block, CELLS.idle][frame];
    if (kind === 'iona-flurry' || kind === 'iona-burst') return combination(n, pose, move, motion, rest);
    const visual = move?.visual || kind;
    const cell = CELLS[visual] ?? CELLS.block;
    if (['down', 'hurt', 'block', 'grab', 'dash'].includes(kind)) return cell;
    if (motion?.kind === 'slide') return motion.progress < .78 ? CELLS.sweep : CELLS.low;
    if (motion && !motion.calm && n.onGround) {
      // The launcher cell is a raised knee. Fold the heel back under the
      // knee on both sides of the extension before returning to guard.
      const chamber = visual === 'kick' || visual === 'rising-kick' ? CELLS.launcher :
        visual === 'sweep' ? CELLS.low : null;
      if (chamber !== null &&
          (frame === 0 && age > motion.windup * .38 ||
           frame === 2 && age > motion.windup + 75)) return chamber;
    }
    return frame === 0 || frame === 3 ? rest : cell;
  }
  function sample(n, now) {
    const moves = root.TechOpsNightMoves;
    const pose = moves?.sample(n, now), motion = moves?.motion?.(n);
    let cell = 0, kind = 'idle', face = motion?.face || n.face || 1;
    if (pose) {
      kind = pose.kind; face = motion?.face || pose.face;
      const move = root.TechOpsNightCombat?.MOVES[kind];
      if (kind === 'bicycle-kick') {
        cell = combination(n, pose, move, motion, 0);
        // The folded knee drawing sits further right on its sheet. Register
        // all four poses at the hip to keep the head steady as the legs cycle.
        return {kind, cell, face, motion, bicycle: true,
          rect: [cell % 2 * 627, Math.floor(cell / 2) * 627, 627, 627],
          pivot: [cell === 0 ? 290 : 250, 596], standingHeight: 520};
      }
      cell = actionCell(n, pose, move, motion);
    } else if (!n.onGround) {
      kind = 'jump';
      // Unfold one leg on the way out of a double jump.
      cell = !motion?.calm && motion?.spin > .63 && motion.spin < .86 ? CELLS['air-kick'] : CELLS.jump;
    } else if (motion?.landing > .3 && !motion.calm) cell = CELLS.block;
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
  // Work in facing-local coordinates, scaled to the caller's figure height.
  // Ground strikes pivot at the planted foot, airborne turns at the hips.
  function articulate(ctx, pose, height) {
    const m = pose.motion;
    if (!m || m.calm || pose.kind === 'down' || pose.kind === 'get-up') return;
    const {air, load, strike, landing, spin} = m;
    const pursuit = Math.sin(Math.PI * m.pursuit), dive = Math.sin(Math.PI * m.dive);
    let angle = .09 * strike - .055 * load;
    let x = .045 * strike - .03 * load, y = 0;
    if (pose.bicycle) {
      // High, low, high. The centre pedal rolls the hips forward so the
      // alternating feet trace different paths even at street scale.
      const forward = pose.cell === 2;
      angle = .13 * load + (forward ? .12 : -.19) * strike;
      x = .08 * strike;
      y = -.045 * strike;
    } else if (air) {
      if (pose.kind === 'jump') angle = spin ? spin * spin * (3 - 2 * spin) * Math.PI * 2 : .18 * pursuit + .24 * dive;
      else if (pose.kind === 'air-slam' || pose.kind === 'air-down') angle = .42 * strike - .18 * load + .24 * dive;
      else if (pose.kind === 'air-kick') angle = -.22 * strike + .14 * load;
      else angle += .11 * strike;
      x += .05 * strike;
      y = .08 * dive - .04 * pursuit;
    } else if (pose.kind === 'rising-kick' || pose.kind === 'kick' || pose.kind === 'launcher') {
      angle = .085 * load - .11 * strike;
      // The weight-bearing foot lies 20–28 source pixels behind centre in
      // these three cells. Keep it planted as the free leg swings through.
      x = pose.cell === CELLS.kick ? 28 / 220 :
        pose.cell === CELLS.launcher || pose.cell === CELLS['rising-kick'] ? 21 / 220 : 0;
    } else if (m.kind === 'slide' || m.kind === 'dash') {
      angle = (m.kind === 'slide' ? -.07 : .15) * Math.sin(Math.PI * m.progress);
    } else if (pose.kind === 'sweep') {
      angle = .06 * load;
      x = .12 * strike;
    } else if (pose.kind === 'uppercut' || pose.cell === CELLS.uppercut) {
      angle = .12 * load - .09 * strike;
      x = .09 * strike;
    }
    const pivot = air ? height * .51 : 0;
    ctx.translate(x * height, y * height - pivot);
    if (angle) ctx.rotate(angle);
    if (air) ctx.translate(0, pivot);
    else if (landing || load) ctx.scale(1, 1 - .10 * landing - .055 * load);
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
      else pose = {...pose, ...frame(pose.cell ? CELLS['air-kick'] : CELLS.jump), standingHeight: 220};
    }
    const scale = (height || 75) / (pose.standingHeight || 220);
    // Downsampling the large sheets without filtering makes eyes, outlines
    // and stripes flicker during subpixel turns.
    ctx.save(); ctx.imageSmoothingEnabled = scale < 1;
    if (n.onGround) {
      ctx.fillStyle = '#0005'; ctx.beginPath();
      ctx.ellipse(cx, base - 1, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    const time = n._nightCombat?.time ?? now ?? 0;
    if (n.ifr > 0 && Math.floor(time / 80) % 2) ctx.globalAlpha = .55;
    ctx.translate(cx, base); ctx.scale(pose.face < 0 ? -1 : 1, 1);
    articulate(ctx,pose,height || 75);
    ctx.drawImage(drawnImage, ...pose.rect, -pose.pivot[0] * scale, -pose.pivot[1] * scale, pose.rect[2] * scale, pose.rect[3] * scale);
    ctx.restore(); return true;
  }
  root.TechOpsIonaNightwalker = {VERSION: 3, SRC, BICYCLE_SRC, CELLS, owns, warm, warmBicycle, frame, sample, draw, drawCompanion};
  warm(); warmBicycle();
})(typeof globalThis !== 'undefined' ? globalThis : this);
