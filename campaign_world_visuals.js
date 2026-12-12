/* TechOps Hero — production playable-world presentation. */
(function(root,factory){var api=factory(root);if(typeof module==="object"&&module.exports)module.exports=api;if(root)root.TechOpsCampaignWorldVisuals=api;})(typeof globalThis!=="undefined"?globalThis:this,function(root){"use strict";
var VERSION=11,INTERACT_RANGE=2.15,PLAYER_DRAW_SIZE=46,SAFE_WALK_FRAME_MS=135;
var SAFE_WALK_FRAMES=Object.freeze({down:Object.freeze(["down0","down1","down0","down2"]),up:Object.freeze(["up0","up1","up0","up2"]),right:Object.freeze(["right0","right1","right0","right2"]),left:Object.freeze(["right0","right1","right0","right2"])});
var MOBILE_SAFE_AREA_CSS="#hud-top{padding-top:max(8px,env(safe-area-inset-top));padding-left:max(10px,env(safe-area-inset-left));padding-right:max(10px,env(safe-area-inset-right))}#dialogue{left:max(8px,env(safe-area-inset-left));right:max(8px,env(safe-area-inset-right));bottom:max(8px,env(safe-area-inset-bottom))}#dpad{left:max(16px,env(safe-area-inset-left));bottom:max(20px,env(safe-area-inset-bottom))}#touch-buttons{right:max(18px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom))}@media(pointer:coarse){#dlg-options button,#battle-actions button,#eod-rewards button{min-height:44px}}";
function installMobileSafeArea(){try{if(!root||!root.document||root.document.getElementById("production-mobile-safe-area"))return false;var style=root.document.createElement("style");style.id="production-mobile-safe-area";style.textContent=MOBILE_SAFE_AREA_CSS;(root.document.head||root.document.documentElement).appendChild(style);return true;}catch(e){return false;}}
function loadNightReference(){try{if(!root||!root.document)return false;if(root.TechOpsNightReferenceVisuals){root.TechOpsNightReferenceVisuals.install();return true;}if(root.document.getElementById("production-night-reference-atlas"))return true;var atlas=root.document.createElement("script");atlas.id="production-night-reference-atlas";atlas.src="night_walker_reference_v1.js";atlas.onload=function(){var visual=root.document.createElement("script");visual.id="production-night-reference-visuals";visual.src="night_reference_visuals.js?v=20260913-production-v38-visual-combat-r2";(root.document.head||root.document.documentElement).appendChild(visual);};(root.document.head||root.document.documentElement).appendChild(atlas);return true;}catch(e){return false;}}
function loadGoodBoysGameplayLoop(){try{if(!root||!root.document)return false;if(root.TechOpsGoodBoysGameplayLoop){root.TechOpsGoodBoysGameplayLoop.tick();return true;}if(root.document.getElementById("production-good-boys-loop"))return true;var g=root.document.createElement("script");g.id="production-good-boys-loop";g.src="good_boys_gameplay_loop.js";(root.document.head||root.document.documentElement).appendChild(g);return true;}catch(e){return false;}}
function loadGoodBoysCanon(){try{if(!root||!root.document)return false;if(root.TechOpsGoodBoysCanon){root.TechOpsGoodBoysCanon.tick();loadGoodBoysGameplayLoop();return true;}if(root.document.getElementById("production-good-boys-canon")){loadGoodBoysGameplayLoop();return true;}var c=root.document.createElement("script");c.id="production-good-boys-canon";c.src="good_boys_canon_runtime.js";c.onload=loadGoodBoysGameplayLoop;(root.document.head||root.document.documentElement).appendChild(c);return true;}catch(e){return false;}}
function loadGoodBoysMechanics(){try{if(!root||!root.document)return false;if(root.TechOpsGoodBoysReferenceMechanics){root.TechOpsGoodBoysReferenceMechanics.tick();loadGoodBoysCanon();return true;}if(root.document.getElementById("production-good-boys-mechanics")){loadGoodBoysCanon();return true;}var m=root.document.createElement("script");m.id="production-good-boys-mechanics";m.src="good_boys_reference_mechanics.js";m.onload=loadGoodBoysCanon;(root.document.head||root.document.documentElement).appendChild(m);return true;}catch(e){return false;}}
function loadGoodDogsProduction(){try{if(!root||!root.document)return false;if(root.TechOpsGoodDogsProduction){root.TechOpsGoodDogsProduction.tick();loadGoodBoysMechanics();return true;}if(root.document.getElementById("production-good-dogs-runtime")){loadGoodBoysMechanics();return true;}var s=root.document.createElement("script");s.id="production-good-dogs-runtime";s.src="good_dogs_production_runtime.js";s.onload=loadGoodBoysMechanics;(root.document.head||root.document.documentElement).appendChild(s);return true;}catch(e){return false;}}
function animations(){return root&&root.TechOpsMikeAnimations?root.TechOpsMikeAnimations:null;}
function distance(ax,ay,bx,by){var dx=Number(ax||0)-Number(bx||0),dy=Number(ay||0)-Number(by||0);return Math.sqrt(dx*dx+dy*dy);}
function candidates(state){state=state||{};var out=[];(state.npcs||[]).forEach(function(n){if(n&&!n.done)out.push({kind:"npc",x:n.x,y:n.y,source:n,priority:n.ambient?1:4});});(state.devices||[]).forEach(function(d){if(d&&!d.fixed)out.push({kind:"device",x:d.x,y:d.y,source:d,priority:3});});(state.portals||[]).forEach(function(p){if(p)out.push({kind:"portal",x:p.x,y:p.y,source:p,priority:2});});return out;}
function nearestInteractable(state,range){state=state||{};range=typeof range==="number"?range:INTERACT_RANGE;var best=null;candidates(state).forEach(function(c){var d=distance(state.px,state.py,c.x,c.y);if(d>range)return;if(!best||d<best.distance-.001||(Math.abs(d-best.distance)<.001&&c.priority>best.priority))best={kind:c.kind,x:c.x,y:c.y,source:c.source,priority:c.priority,distance:d};});return best;}
function lightProfile(state){state=state||{};var zone="default";try{if(typeof root.zoneAt==="function")zone=String(root.zoneAt(state.px,state.py)||"default").toLowerCase();}catch(e){}var profiles={factory:{vignette:.17,warm:.10,cool:.02},engineering:{vignette:.14,warm:.07,cool:.07},server:{vignette:.20,warm:.01,cool:.13},office:{vignette:.11,warm:.08,cool:.03},lobby:{vignette:.10,warm:.05,cool:.05}},p=profiles[zone]||{vignette:.12,warm:.05,cool:.04};return{zone:zone,vignette:p.vignette,warm:p.warm,cool:p.cool};}
function canRender(){try{return typeof cv!=="undefined"&&typeof ctx!=="undefined"&&typeof S!=="undefined"&&!!cv&&!!ctx&&!!S;}catch(e){return false;}}
function worldToScreen(tx,ty){if(!canRender())return null;var ts=cv.height/14,sc=ts/TILE;return{x:(tx*TILE+TILE/2-camX)*sc,y:(ty*TILE+TILE/2-camY)*sc,scale:sc};}
function safePlayerFrame(state,tm){state=state||{};tm=Number(tm||0);var facing=["up","down","left","right"].indexOf(state.fx)>=0?state.fx:"down";if(state.inDialog&&state.dayInteraction==="workstation")return{key:"laptop",flip:false,state:"workstation",semantic:"workstation",index:0};if(state.inDialog)return{key:facing==="left"?"right0":facing+"0",flip:facing==="left",state:"idle",semantic:"idle_"+facing,index:0};if(state.partyUntil&&tm<state.partyUntil)return{key:"party",flip:false,state:"party",semantic:"party",index:0};if(state.thumbsUntil&&tm<state.thumbsUntil)return{key:"thumbs",flip:false,state:"thumbs",semantic:"thumbs",index:0};if(!state.moving)return{key:facing==="left"?"right0":facing+"0",flip:facing==="left",state:"idle",semantic:"idle_"+facing,index:0};var frames=SAFE_WALK_FRAMES[facing]||SAFE_WALK_FRAMES.down,index=Math.floor(tm/SAFE_WALK_FRAME_MS)%frames.length;return{key:frames[index],flip:facing==="left",state:"walk",semantic:"walk_"+facing,index:index};}
function playerFrame(state,tm){var api=animations();if(api&&typeof api.resolveDayShift==="function")return api.resolveDayShift(state,tm);return safePlayerFrame(state,tm);}
function drawProductionPlayer(state,tm){try{if(!state||typeof PLAYER_ATLAS==="undefined"||typeof playerImg==="undefined"||!PLAYER_ATLAS.frames)return false;var plan=playerFrame(state,tm),frame=PLAYER_ATLAS.frames[plan.key]||PLAYER_ATLAS.frames.down0;if(!frame)return false;var C=PLAYER_ATLAS.cell,dw=PLAYER_DRAW_SIZE,dh=PLAYER_DRAW_SIZE,dx=state.px*TILE+(TILE-dw)/2,dy=state.py*TILE+TILE-dh+3,cx=state.px*TILE+TILE/2,cy=state.py*TILE+TILE-2;ctx.save();ctx.globalAlpha=plan.state==="walk"?.22:.28;ctx.fillStyle="#000";ctx.beginPath();ctx.ellipse(cx,cy,plan.state==="walk"?13:11,plan.state==="walk"?4.2:3.8,0,0,Math.PI*2);ctx.fill();ctx.restore();ctx.save();ctx.imageSmoothingEnabled=false;if(plan.flip){ctx.translate(dx+dw,0);ctx.scale(-1,1);ctx.drawImage(playerImg,frame[0]*C,frame[1]*C,C,C,0,dy,dw,dh);}else ctx.drawImage(playerImg,frame[0]*C,frame[1]*C,C,C,dx,dy,dw,dh);ctx.restore();return true;}catch(e){return false;}}
// Day Shift is composed in the engine's existing 32 px tile cache. This pass
// owns pixels only. It never registers stations, edits map cells or opens UI.
var motionQuery = root.matchMedia && root.matchMedia("(prefers-reduced-motion: reduce)");
function dayMotion() {
  return !(motionQuery && motionQuery.matches || root.V67SET && root.V67SET.anims === false);
}
function dayFloor(s) {
  return !!(s && s.map && !s.nightMode && !s.room && !(s.meta && s.meta._standaloneMode));
}

// v715 owns interpolation. Keep the camera on the moving feet, with a small
// lead only while walking. The actor and every interaction stay in tile space.
function floorView(s, tm) {
  var x = s.px, y = s.py, enabled = dayMotion() && !s.inDialog && !s.inBattle;
  if (enabled && s.moving && Number.isFinite(s.rx) && Number.isFinite(s.ry) &&
      Math.hypot(x-s.rx, y-s.ry) <= 1.31) {
    x = s.rx; y = s.ry;
  }
  var view = { x:x, y:y, cameraX:x, cameraY:y };
  var director = root.TechOpsCameraDirector;
  if (director && enabled) {
    var v = director.offset("day", {
      profile:"day.grid", nowMs:tm, targetX:x, targetY:y,
      facingX:s.moving ? (s.fx==="left" ? -1 : s.fx==="right" ? 1 : 0) : 0,
      facingY:s.moving ? (s.fx==="up" ? -1 : s.fx==="down" ? 1 : 0) : 0,
      viewportW:1, viewportH:1, worldW:100000, worldH:100000, enabled:true
    });
    if (v) { view.cameraX += v.x * .56; view.cameraY += v.y * .56; }
  }
  return view;
}

var ink="#102532", baseMetal="#2b4859", steel="#587580", lightMetal="#a5bdc3",
    glass="#123c51", blue="#4eb0c5", ice="#9bf5f9", signal="#f7b850", paper="#f8ebc8";

function paintDayTile(px, tile, tx, ty, district, station, now, map) {
  var x = tx*32, y = ty*32;
  function r(c,a,b,w,h) { px(c, x+a, y+b, w, h); }
  function screen(a,b,w,h,accent) {
    r(ink,a,b,w,h); r(steel,a+1,b,w-2,1);
    r(glass,a+2,b+2,w-4,h-4); r(blue,a+2,b+2,w-4,1);
    r(accent,a+3,b+4,w-7,1);
    r("#80b7c2",a+3,b+6,w-9,1);
    if (h>10) r("#508899",a+3,b+8,w-10,1);
  }
  function keyboard(a,b) {
    r(ink,a,b,12,4); r(lightMetal,a+1,b,10,2);
    r(steel,a+3,b+1,2,1); r(steel,a+7,b+1,2,1);
  }
  function cargo(a,b) {
    r(ink,a,b,16,13);r("#9d643d",a+1,b+1,14,10);
    r("#d79354",a+1,b+1,14,4);r("#f0ba74",a+2,b+1,12,1);
    r("#6c4630",a+4,b+1,2,10);r(paper,a+9,b+6,5,3);
    r("#885c37",a+10,b+7,3,1);
  }
  var factory = district==="factory" || district==="shipping" || district==="plating";
  var beat = Math.floor(now/800)+tx+ty;
  // Slab wear, angled clerestory light and contact shadows share a world
  // origin so the shafts and seams do not swim as the camera follows Mike.
  if (tile!==1) {
    var seed = (tx*13+ty*73)%37;
    r(factory?"#00273735":"#00233625",0,0,32,32);
    var shaft = (tx+Math.floor(ty/2)) % 8;
    if (shaft===1 || shaft===2) {
      for (var j=0; j<8; j++) {
        var edge = (ty%2)*16+j*2;
        r(factory?"#ffd2881b":"#ffe7af20",shaft===1?32-edge:0,j*4,shaft===1?edge:32-edge,4);
        if (shaft===2) r("#0f263b21",30-edge,j*4,2,4);
      }
    }
    if (!factory) {
      r("#19334242",0,31,32,1); r("#cbf4f312",0,2,32,1);
      if (district==="lobby") {
        r("#9ddbdd3b",2,3,1,27);r("#8fe3ed44",3,28,3,1);
        if (ty===18) {r("#182f3b",0,26,32,4);r("#78c6c8",0,27,32,1);}
      }
    } else {
      r("#14283361",0,0,1,32);
      r("#091d29aa",2,2,2,2);r("#95a9a479",2,4,2,1);
      r("#b9cbc820",seed%24,6+seed%15,5,1);
      if (ty===23 || ty===30) {
        r("#1d2f38",0,1,32,6);
        for (var h=0;h<4;h++) for(var a=0;a<4;a++) r("#efb34e",h*8+4-a,a+2,4,1);
      }
    }
    if (map[ty-1] && map[ty-1][tx]) {
      r("#0c1e2c44",0,0,32,3);r("#1124331e",1,3,31,2);
    }
    if (tx && map[ty][tx-1]===1) r("#091c2947",0,1,4,31);
    if (tile===0) return true;
    r("#08192365",3,26,29,5);r("#04101955",5,28,25,3);
  }
  if (tile===1) {
    r(ink,0,0,32,32);
    r("#7f9194",0,0,32,4);r("#b2c5c2",1,0,30,1);r("#4b6471",0,4,32,2);
    r("#2a4451",0,7,32,20);r("#455f6d",1,8,30,17);
    if (factory) {
      for(var slat=0;slat<5;slat++) {
        r("#1d3444",3,10+slat*3,26,1); r("#647a83",3,11+slat*3,26,1);
      }
      if (tx%4===0) {r(ink,23,9,6,13);r(signal,25,11,2,8);}
    } else {
      r("#172f40",3,10,26,13);r("#316178",4,11,24,10);r("#72a9b5",4,11,24,1);
      r("#5293a7",4,12,3,8);r("#193948",15,10,2,12);
      for (var g=0;g<4;g++) r("#caeefa39",12-g*2,12+g*2,3,2);
      if (tx%4===0) {r("#a7e7e2",4,5,23,1);r("#60ebee30",3,6,25,2);}
    }
    r("#59747a",0,26,32,2);r("#233846",0,28,32,2);
    return true;
  }
  if (station==="av_cart") {
    // Mobile display, lens, level meter, soundbar and locking casters.
    r(ink,4,27,25,3);r(steel,13,16,6,12);r(lightMetal,14,18,2,9);
    r(ink,1,3,30,16);r(lightMetal,2,3,28,1);r("#14394d",3,5,26,12);
    r(ink,12,1,8,3);r(ice,15,1,2,2);r(ink,5,19,22,3);
    r("#6a8392",7,20,18,1);r(signal,24,20,2,1);
    for(var i=0;i<8;i++){var peak=2+(i*3+beat)%7;r(i===6?signal:ice,5+3*i,15-peak,2,peak);}
    r(steel,6,30,4,2);r(steel,22,30,4,2);return true;
  }
  if (station==="west_rack") {
    // Recessed cabinet with two rows of sockets, slack loops and link LEDs.
    r(ink,2,0,28,31); r(steel,3,1,26,28); r(lightMetal,3,1,26,2);
    r("#091f2f",5,4,22,24); r("#9cb1b8",6,5,20,5);r(steel,6,17,20,6);
    for(var port=0;port<5;port++) {
      r(ink,7+4*port,7,3,2);r(ink,7+4*port,19,3,2);
      r((beat+port)%3?ice:"#377586",7+4*port,17,2,1);
    }
    var wire=function(color,top,bottom,row) {
      r(color,top,8,2,row-7);r(color,Math.min(top,bottom),row,Math.abs(top-bottom)+2,2);
      r(color,bottom,row+1,2,20-row);
    };
    wire("#4c9cdd",7,11,14); wire(signal,15,7,11);
    wire("#69cab6",19,23,12);wire("#e2755b",23,19,15);
    r("#667f90",6,24,20,3);r("#f5e9bc",8,25,7,1);
    for(var slit=0;slit<3;slit++) r(ink,17+2*slit,24,1,3);
    return true;
  }
  if (station==="shipping_printer" || station==="printer_queue_blocked") {
    // The two queues have different physical equipment. The administration
    // laptop is part of Finance's station, never a second point of interaction.
    var batch = station==="printer_queue_blocked";
    r(ink,3,8,26,21);r("#637780",4,9,24,17);r("#c1c8b7",5,8,22,6);
    r(ink,8,3,16,6);r(paper,10,2,12,6);r(lightMetal,11,4,9,1);
    r("#dce0ce",6,8,20,2);r(ink,5,15,22,7);
    r("#20505a",20,11,5,2);r(ice,21,11,3,1);
    r("#384856",5,23,22,2);r("#0e2231",5,27,22,2);
    if (batch) {
      r("#8c9ea6",9,16,14,4);r(lightMetal,8,22,16,1);
      screen(1,18,14,11,ice);r(lightMetal,0,29,16,2);
    } else {
      r("#978c70",10,17,12,10);r(paper,10,17,12,9);
      for(var i=0;i<5;i++) r(ink,11+i*2,20,i===1?2:1,3);
    }
    return true;
  }
  if (station==="access_point_poe" || station==="timeclock_time_sync") {
    var ap = station==="access_point_poe";
    r(ink,8,4,17,25);r(steel,9,5,15,22);r(lightMetal,10,6,13,19);
    if(ap) {
      r(ink,14,1,4,10); r("#dddccc",7,7,19,12);r("#f6f0d8",9,5,15,11);
      r("#556b70",14,9,5,5);r("#899895",15,10,3,3);
      screen(1,18,14,11,ice);r(lightMetal,0,29,16,2);
    } else {
      screen(9,7,15,10,signal);r(ink,12,19,9,4);r("#5ab8be",13,21,7,1);
      r(paper,21,21,7,9);r(signal,21,22,7,2);
    }
    return true;
  }
  if (station==="industrial_scanner_vlan") {
    r(ink,3,24,26,5);r(steel,4,24,24,2);r(ink,6,3,5,22);r("#9cbdc2",7,4,2,19);
    r(ink,9,3,14,7);r(signal,10,4,12,4);r("#a65a35",12,8,9,1);r(ice,16,9,3,1);
    cargo(12,11);return true;
  }
  if (tile===6 || station==="plating_workstation") {
    r(ink,2,3,28,27);r(steel,3,3,26,23);r(lightMetal,3,3,26,2);r("#263946",4,6,24,18);
    if(station) {
      screen(5,7,17,14,signal);
      r("#1e5767",8,17,10,2);r("#7bd9d8",12,16,2,3);
      r(signal,23,9,3,3);r("#84bbb3",23,14,3,2);r("#7b999b",23,18,3,2);
      r("#1e2a36",3,23,26,3);r("#f3ab42",4,23,24,1);
    } else {
      r("#356173",5,7,16,15);r("#6c9198",6,8,14,2);r("#a8bfba",7,18,12,3);
      r(ink,11,7,4,6);r(signal,12,11,2,5);r("#5a908e",23,8,3,7);r("#e1a757",23,17,3,2);
    }
    for(var vent=0;vent<4;vent++) r("#4b636a",5+vent*6,27,4,1);
    return true;
  }
  if (tile===2 || tile===18 || tile===15 || station) {
    var wallScreen = /signage|room|display/.test(station||"");
    var laptop = /laptop/.test(station||"");
    var triple = station==="security_workstation", personal=station==="mike_desk";
    r(ink,1,15,30,12);r(ink,3,26,3,4);r(ink,25,26,3,4);
    r(factory?"#87867a":"#a67654",2,15,28,9);r(factory?"#c7c3aa":"#ebbc82",2,16,28,4);
    r("#3a4144",3,23,26,2);r("#d6ad7f",3,22,26,1);r("#604c42",20,24,7,3);
    r(ink,12,12,7,6);r("#263846",9,17,14,1);
    if (wallScreen) {
      screen(2,1,28,16,ice);
      r("#79bfc9",5,5,9,8); r("#466f84",6,6,7,7);r(ice,17,9,7,1);
      if (/room/.test(station)) {r(ink,12,0,8,3);r("#5ec7cc",15,0,2,2);}
      r(ink,11,18,10,4);r(blue,12,18,8,2);
    } else {
      screen(6,3,20,13,station ? ice : "#77a8af");
      if(beat%3===0) r(paper,18,11,3,1);
      if(triple || personal) {
        r(ink,0,5,7,11);r("#327186",1,6,5,8);r(ice,2,7,3,1);
        r(ink,25,5,7,11);r("#22677a",26,6,5,8);r(signal,27,9,3,2);
      } else {
        r(ink,25,8,6,13);r(steel,26,9,4,9);r(ice,27,11,2,1);
      }
      keyboard(9,18);
      if(laptop) {r("#9bafb0",6,15,20,2);r(paper,5,21,22,1);}
      if(station==="desk_mouse_receiver") {r(ink,21,16,7,7);r(paper,23,17,3,4);}
      if(station==="desk_keyboard_pairing") {r(paper,6,18,16,4);r(steel,7,19,14,1);}
      if(!triple && !personal && (station || ty%2===0)) {r(ink,3,15,4,5);r("#d3975d",4,15,2,4);}
    }
    return true;
  }
  if (tile===3) {
    r(ink,3,0,26,31);r(steel,5,1,22,27);r(ink,6,2,20,26);
    for (var k=0; k<5; k++) {
      r(baseMetal,7,3+k*5,17,3);
      r("#698a95",9,4+k*5,6,1);
      r((beat+k)%3===0?signal:blue,20,4+k*5,2,1);
    }
    return true;
  }
  if (tile===4) {
    r(ink,9,18,14,12); r("#ae6240",10,20,12,8);r("#d99152",11,21,3,5);
    r(ink,7,18,18,3); r("#d99a5c",8,18,16,2);
    for(var leaf=0;leaf<6;leaf++) {
      var a0=[5,19,12,2,14,10][leaf], b0=[6,4,1,11,10,8][leaf];
      r("#163634",a0,b0+1,9,7);
      r(leaf%2?"#387759":"#4d9364",a0+1,b0,7,5);
      r("#90bb75",a0+1,b0,4,1);
    }
    return true;
  }
  if (tile===7) {
    cargo(1,14);cargo(15,15);cargo(8,3);r(ink,1,28,30,2);r("#c58359",2,28,28,1);
    return true;
  }
  if (tile===8) {
    r(ink,8,10,16,20); r("#c0cbc5",9,11,14,17);r("#7297a2",10,20,12,6);
    r(ink,10,2,12,10);r("#4d94aa",11,3,10,8);r("#a3e0e8",12,3,2,6);
    r(ink,11,14,10,5);r(signal,12,14,2,2);r(blue,17,14,2,2);
    return true;
  }
  if (tile===9) {
    r(ink,0,9,32,21);r("#426879",0,14,32,13);r("#285061",1,19,29,7);
    r("#acd2c8",0,11,32,4);r("#6a8b8e",0,15,32,2);r("#dce9d8",0,11,32,1);
    r(ice,0,26,32,1);
    if (tx%2) {screen(7,3,18,11,ice);r(ink,12,13,8,3);}
    else {r(ink,6,8,6,6);r("#bc7541",7,8,4,5);r(paper,18,10,10,4);}
    return true;
  }
  if (tile===10) {
    r(ink,1,9,30,20);r("#335264",2,10,28,15);r("#678da0",3,10,26,6);
    r("#8ca9ac",4,10,24,1); r("#466e81",4,18,11,6);r("#466e81",17,18,11,6);
    r("#9bb5b4",5,18,9,1);r("#9bb5b4",18,18,9,1);
    return true;
  }
  return false;
}

// Repeating roller strips fixed to a run of adjacent physical tiles. A halted
// line retains visible interlocked rollers and loses all movement.
function paintConveyor(c, tx, ty, now, halted) {
  var x=tx*32,y=ty*32, offset = halted ? 0 : Math.floor(now/90)%8;
  function r(color,a,b,w,h) { c.fillStyle=color; c.fillRect(x+a,y+b,w,h); }
  r(ink,0,3,32,27);r("#597580",0,4,32,3);r("#b3c4c0",0,4,32,1);
  r("#314858",0,8,32,15);
  for (var a=0;a<32;a+=8) {
    r("#617884",a+1,8,6,15);r("#99aaa7",a+2,8,2,15);
    r("#405665",a+1,8,6,2);r("#445f68",a+1,21,6,2);
    r("#96adab",a+offset,8,1,15);
  }
  r("#83948e",0,24,32,3);r("#283e49",0,27,32,2);
  r("#192c39",2,24,4,3);r("#192c39",26,24,4,3);
  r(halted?"#f4a34c":"#abc6c6",10,24,12,1);
  if (halted && tx%5===0) {r(ink,11,10,10,10);r(signal,13,12,2,6);r(signal,17,12,2,6);}
}

// The route model has already checked collisions and reachability. Draw its
// exact corners, terminating on the approach tile rather than the equipment.
function drawFloorPath(c, route, tm) {
  if (!route || !route.ok || route.path.length<2) return;
  var path=route.path;
  c.beginPath();
  path.forEach(function(p,i){
    if(!i)c.moveTo(p.x*32+16,p.y*32+16); else c.lineTo(p.x*32+16,p.y*32+16);
  });
  c.lineJoin="round";c.lineCap="round";c.lineWidth=5;c.strokeStyle="#092733c9";c.stroke();
  c.lineWidth=1.5;c.strokeStyle="#70ddd6";c.stroke();
  for (var i=1;i<path.length-1;i++) {
    var p=path[i], next=path[i+1], prev=path[i-1], dx=next.x-p.x, dy=next.y-p.y;
    if (i%2===0 && dx===p.x-prev.x && dy===p.y-prev.y) continue;
    var x=p.x*32+16, y=p.y*32+16;
    c.beginPath();
    c.moveTo(x-dx*3-dy*4,y-dy*3+dx*4);c.lineTo(x+dx*2,y+dy*2);
    c.lineTo(x-dx*3+dy*4,y-dy*3-dx*4);
    c.strokeStyle="#072231";c.lineWidth=5;c.stroke();
    c.strokeStyle=((Math.floor(tm/300)-i)%5===0)?"#ffebac":"#c7ffff";c.lineWidth=2;c.stroke();
  }
  var end=path[path.length-1];
  c.fillStyle=ink;c.fillRect(end.x*32+12,end.y*32+12,8,8);
  c.fillStyle=ice;c.fillRect(end.x*32+14,end.y*32+14,4,4);
}

// Load only on an actual Day floor. A missing visual layer cannot block work.
var lifeLoading=false, lifeRetryAt=0;
function dayLife(tm) {
  if(!root.TechOpsDayLife && !lifeLoading && tm>=lifeRetryAt && root.document?.head) {
    var script=root.document.createElement('script');
    lifeLoading=true;
    script.src='runtime_day_life.js?v=20261212-living-shift';
    script.onerror=function(){ lifeLoading=false;lifeRetryAt=tm+30000;script.remove(); };
    root.document.head.appendChild(script);
  }
  return root.TechOpsDayLife;
}
function drawDayFloorPolish(c,s,items,route,tm) {
  if (!dayFloor(s)) return false;
  c.save();
  try {
    dayLife(tm)?.render(c,s,items,route,tm,dayMotion());
    drawFloorPath(c,route,dayMotion()?tm:0);
    // Small service tabs identify actionable devices among the scenery.
    // The check requires the requester's verified outcome.
    var records=s.meta && s.meta.dayCases;
    for (var i=0;i<items.length;i++) {
      var item=items[i];
      if (!item.available) continue;
      var x=item.x*32+23,y=item.y*32+23;
      if (item.id==="av_cart") {
        var log=s.meta?.workplace?.soundcheck;
        c.fillStyle=ink;c.fillRect(x,y,8,8);
        c.fillStyle=log?.day===s.day&&log.events?.includes?.('confirm')?ice:signal;
        c.fillRect(x+2,y+2,4,4);continue;
      }
      if (item.id==="west_rack") {
        var status=root.TechOpsDayLink?.status?.(s);
        c.fillStyle="#072335";c.fillRect(x,y,8,8);
        c.fillStyle=status==="complete"||status==="restored"||status==="carrier"?ice:signal;
        c.fillRect(x+2,y+2,4,4);
        continue;
      }
      var rec=records && item.caseId && records[item.caseId];
      c.fillStyle="#072335";c.fillRect(x,y,9,8);
      if (rec && rec.phase==="complete" && rec.requesterVerified && rec.technicalVerified) {
        c.fillStyle=ice;c.fillRect(x+1,y+3,2,2);c.fillRect(x+3,y+5,2,2);
        c.fillRect(x+4,y+4,2,2);c.fillRect(x+5,y+3,2,2);c.fillRect(x+6,y+2,2,2);
      } else {
        c.fillStyle=item.kind==="desk"?ice:signal;
        c.fillRect(x+2,y+2,5,2);c.fillRect(x+2,y+5,3,1);
      }
    }
    return true;
  } finally {c.restore();}
}

function focusCorners(c,p,color) {
  var x=Math.round(p.x),y=Math.round(p.y),r=Math.round(16*p.scale),arm=Math.ceil(r*.40);
  c.beginPath();
  for (var sx=-1;sx<=1;sx+=2) for (var sy=-1;sy<=1;sy+=2) {
    c.moveTo(x+sx*(r-arm),y+sy*r);c.lineTo(x+sx*r,y+sy*r);c.lineTo(x+sx*r,y+sy*(r-arm));
  }
  c.strokeStyle="#06202b";c.lineWidth=5;c.stroke();c.strokeStyle=color;c.lineWidth=2;c.stroke();
}

// Use the same resolver as E / A. One label for the active target, or one
// choice prompt for a shared approach. The old proximity circle could mark
// a different NPC across a diagonal, even through a workstation.
function drawFloorFocus(c,s,route,resolution) {
  if (!dayFloor(s) || s.inDialog || s.inBattle) return false;
  var active=resolution && resolution.target, choose=resolution && resolution.choose;
  var destination=route && route.ok && route.target;
  var focus=choose ? {x:s.px,y:s.py,label:"Choose nearby"} : active || destination;
  if (!focus) return false;
  var p=worldToScreen(focus.x,focus.y);
  if (!p || p.x<0 || p.x>cv.width || p.y<0 || p.y>cv.height) return false;
  c.save();
  try {
    var color=active || choose? "#ffe098" : "#89fff0";
    if (choose) resolution.options.forEach(function(o){focusCorners(c,worldToScreen(o.x,o.y),color);});
    else focusCorners(c,p,color);
    var label=focus.label || "Destination";
    var size=Math.max(11,Math.min(14,Math.round(p.scale*8)));
    c.font="bold "+size+"px monospace";c.textAlign="left";c.textBaseline="middle";
    var prompt=active || choose?"E / A":"ROUTE";
    var badge=Math.ceil(c.measureText(prompt).width)+12;
    var w=Math.min(cv.width-12,badge+Math.ceil(c.measureText(label).width)+18);
    var h=size+11, x=Math.max(6,Math.min(cv.width-w-6,Math.round(p.x-w/2)));
    // A narrow viewport already carries the full action in the touch HUD.
    // Keep the in-world brackets and the route clear of the crew.
    if (cv.width<cv.height*.8 || s.twin) return true;
    var candidates=[p.y-27*p.scale-h,p.y+22*p.scale,p.y-49*p.scale-h];
    var actors=(s.npcs||[]).concat([{x:s.px,y:s.py}]);
    var y=candidates.find(function(top){
      return top>=9 && top+h<cv.height-8 && !actors.some(function(a){
        var q=worldToScreen(a.x,a.y);
        return q.x+12*q.scale>=x && q.x-12*q.scale<=x+w &&
          q.y+17*q.scale>=top && q.y-26*q.scale<=top+h;
      });
    });
    if (y===undefined) return true;
    y=Math.round(y);
    c.fillStyle="#06141e70";c.fillRect(x+2,y+3,w,h);
    c.fillStyle="#061d2cf5";c.fillRect(x,y,w,h);
    c.fillStyle=color;c.fillRect(x+2,y+2,badge,h-4);
    c.fillStyle=ink;c.fillText(prompt,x+8,y+h/2+1);
    c.fillStyle="#f0f8f6";c.fillText(label,x+badge+9,y+h/2+1,w-badge-14);
    return true;
  } finally {c.restore();}
}

// Building 7 wayfinding is painted into the floor, below scenery and people.
// The aircraft silhouette spans the central lobby axis, with the wings split
// into pixels like the rest of the environment.
function lobbyInlay(c,x,y) {
  c.save();
  c.translate(x,y);
  c.fillStyle="#0e364258";c.fillRect(-70,-28,140,71);
  function stripe(color,a,b,w,h){c.fillStyle=color;c.fillRect(a,b,w,h);}
  stripe("#9bdad955",-70,-28,140,1);stripe("#9bdad955",-70,42,140,1);
  for (var side=-1;side<=1;side+=2) {
    c.save(); c.scale(side,1);
    for (var i=0;i<9;i++) stripe("#a2e0d67f",4+i*5,-10+i*2,5,13-i);
    stripe("#badcc877",0,-19,5,42);stripe("#b7ede477",0,-23,3,4);
    stripe("#b7ede477",0,-26,1,3);stripe("#b7ede477",5,-14,1,30);
    stripe("#d4e9d877",12,-8,5,12);stripe("#d4e9d877",25,-4,4,11);
    for(var j=0;j<3;j++) stripe("#b7ede477",4+j*4,14+j*2,4,5);
    stripe("#4f8485",0,-14,4,3);stripe("#fed987aa",55,1,9,2);
    c.restore();
  }
  c.restore();
}

function travelProps(c,s) {
  var o=s._nightObjs;
  if (!o) return;
  c.save();
  function icon(p,draw) {
    c.save(); c.translate(p.x*32,p.y*32);
    if (s.day<p.nextDay) c.globalAlpha=.4;
    draw(); c.restore();
  }
  function r(color,a,b,w,h){c.fillStyle=color;c.fillRect(a,b,w,h);}
  if(o.door) icon(o.door,function(){
    r(ink,4,0,24,32);r(steel,5,1,22,29);r("#233947",7,3,18,27);
    r("#49877c",8,3,16,6);r(ice,10,5,12,2);r("#6a8a93",15,10,1,20);
    r(signal,9,19,14,2);r("#94a7a0",3,30,26,2);
  });
  (o.ramps||[]).forEach(function(p){icon(p,function(){
    for(var i=0;i<7;i++){
      r(ink,2+i*4,23-i*3,4,6+i*3);r(steel,2+i*4,24-i*3,4,3+i*3);
      r(signal,2+i*4,24-i*3,4,2); r("#233849",2+i*4,26-i*3,1,1+i*3);
    }
    r(paper,5,9,7,2);r(paper,8,6,7,2);r(paper,11,3,7,2);r(paper,16,3,2,7);
  });});
  (o.shortcuts||[]).forEach(function(p){icon(p,function(){
    if (p.needs==="skate") {
      r(ink,5,18,22,4);r(signal,6,18,20,2);r(signal,4,16,4,2);r(signal,24,16,4,2);
      r(ink,7,22,4,4);r(ink,21,22,4,4);
    } else {
      c.strokeStyle=ink;c.lineWidth=3;c.beginPath();
      c.arc(8,21,6,0,Math.PI*2);c.moveTo(30,21);c.arc(24,21,6,0,Math.PI*2);c.stroke();
      c.beginPath();c.moveTo(8,21);c.lineTo(12,12);c.lineTo(20,12);c.lineTo(24,21);c.moveTo(21,12);c.lineTo(19,7);
      c.moveTo(12,12);c.lineTo(16,21);c.lineTo(8,21);c.strokeStyle=ice;c.lineWidth=2;c.stroke();
      r(ink,8,9,6,3);r(ink,18,6,6,2);
    }
  });});
  c.restore();
}

function coffee(c,p,now) {
  c.save();
  c.translate(p.x*32,p.y*32);
  if(p.used)c.globalAlpha=.5;
  function r(color,a,b,w,h){c.fillStyle=color;c.fillRect(a,b,w,h);}
  r(ink,4,5,23,24);r(steel,5,6,21,20);r("#213743",7,12,17,13);
  r("#b67d50",6,7,18,4);r(signal,8,8,9,1);r("#72c7bf",20,8,3,2);
  r(paper,10,18,8,6);r("#cfbfa3",11,24,6,1);r(paper,18,19,3,3);
  r("#234256",18,20,2,1);r("#cf9548",11,19,6,2);
  if(!p.used) {
    var d=Math.floor(now/520)%2;
    r("#faead499",12+d,15,1,2);r("#faead499",15,14-d,1,2);
  }
  c.restore();
}

function drawInteractionCue(tm){var target=nearestInteractable(S);if(!target)return;var pt=worldToScreen(target.x,target.y);if(!pt)return;var pulse=.5+Math.sin(tm/220)*.18,radius=Math.max(15,19*pt.scale)+Math.sin(tm/250)*2;ctx.save();ctx.globalAlpha=pulse;ctx.strokeStyle=target.kind==="npc"?"#f2d46b":target.kind==="device"?"#7effcd":"#b388ff";ctx.lineWidth=2;ctx.beginPath();ctx.arc(pt.x,pt.y,radius,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=.88;ctx.font="bold 9px monospace";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillStyle="rgba(4,10,14,.82)";ctx.fillRect(pt.x-18,pt.y-radius-18,36,14);ctx.fillStyle="#f3f7f8";ctx.fillText("E / A",pt.x,pt.y-radius-11);ctx.restore();}
function drawGrade(tm){var p=lightProfile(S),w=cv.width,h=cv.height;ctx.save();
  if(dayFloor(S)){
    p.vignette=.34;p.warm=.025;p.cool=.12;
    // Directional daylight balances the amber work lights on the production floor.
    var sky=ctx.createLinearGradient(w*.2,0,w*.72,h);
    sky.addColorStop(0,"#397dc629");sky.addColorStop(.48,"#299aa60c");sky.addColorStop(1,"#08162829");
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  }var vignette=ctx.createRadialGradient(w*.5,h*.48,Math.min(w,h)*.12,w*.5,h*.48,Math.max(w,h)*.72);vignette.addColorStop(0,"rgba(0,0,0,0)");vignette.addColorStop(1,"rgba(0,0,0,"+p.vignette+")");ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);var drift=(Math.sin(tm/2600)+1)/2,warm=ctx.createLinearGradient(0,0,w,h);warm.addColorStop(0,"rgba(255,196,116,"+(p.warm*(.65+drift*.35))+")");warm.addColorStop(.55,"rgba(255,196,116,0)");ctx.fillStyle=warm;ctx.fillRect(0,0,w,h);var cool=ctx.createLinearGradient(w,0,0,h);cool.addColorStop(0,"rgba(102,187,255,"+p.cool+")");cool.addColorStop(.6,"rgba(102,187,255,0)");ctx.fillStyle=cool;ctx.fillRect(0,0,w,h);ctx.restore();}
function installPlayerRenderer(){try{if(typeof drawPlayer!=="function"||drawPlayer.__productionLocomotion)return false;var base=drawPlayer;drawPlayer=function(s,tm){if(!(s&&s.nightMode)&&drawProductionPlayer(s,tm||0))return true;return base.apply(this,arguments);};drawPlayer.__productionLocomotion=true;return true;}catch(e){return false;}}
function installDrawPolish(){try{if(typeof draw!=="function"||draw.__productionWorldPolish)return false;var base=draw;draw=function(){var result=base.apply(this,arguments);try{if(canRender()&&!(S&&S.nightMode)){var tm=typeof performance!=="undefined"&&performance.now?performance.now():Date.now();drawGrade(dayMotion()?tm:0);
  var experience=root.TechOpsDayExperience, world=root.TechOpsDayWorld;
  if(dayFloor(S) && experience && experience.targetResolution && world) {
    if(!S.inDialog && !S.inBattle) {
      var resolution=experience.targetResolution(), route=world.currentRoute();
      root.TechOpsDayLife?.remark(ctx,S,cv,worldToScreen,route,resolution);
      drawFloorFocus(ctx,S,route,resolution);
    }
  } else if(!S.inDialog && !S.room) drawInteractionCue(tm);}}catch(e){}return result;};draw.__productionWorldPolish=true;return true;}catch(e){return false;}}
function install(){return{mobileSafeArea:installMobileSafeArea(),nightReference:loadNightReference(),goodDogsProduction:loadGoodDogsProduction(),goodBoysCanon:loadGoodBoysCanon(),goodBoysGameplayLoop:loadGoodBoysGameplayLoop(),playerRenderer:installPlayerRenderer(),drawPolish:installDrawPolish()};}
var installed=install();return{lobbyInlay:lobbyInlay,travelProps:travelProps,coffee:coffee,dayMotion:dayMotion,dayFloor:dayFloor,floorView:floorView,paintDayTile:paintDayTile,paintConveyor:paintConveyor,drawDayFloorPolish:drawDayFloorPolish,drawFloorFocus:drawFloorFocus,VERSION:VERSION,INTERACT_RANGE:INTERACT_RANGE,PLAYER_DRAW_SIZE:PLAYER_DRAW_SIZE,SAFE_WALK_FRAME_MS:SAFE_WALK_FRAME_MS,SAFE_WALK_FRAMES:SAFE_WALK_FRAMES,MOBILE_SAFE_AREA_CSS:MOBILE_SAFE_AREA_CSS,installMobileSafeArea:installMobileSafeArea,loadNightReference:loadNightReference,loadGoodBoysMechanics:loadGoodBoysMechanics,loadGoodBoysCanon:loadGoodBoysCanon,loadGoodBoysGameplayLoop:loadGoodBoysGameplayLoop,loadGoodDogsProduction:loadGoodDogsProduction,animations:animations,distance:distance,candidates:candidates,nearestInteractable:nearestInteractable,lightProfile:lightProfile,safePlayerFrame:safePlayerFrame,playerFrame:playerFrame,drawProductionPlayer:drawProductionPlayer,installPlayerRenderer:installPlayerRenderer,installDrawPolish:installDrawPolish,install:install,installed:installed};
});
