'use strict';
const assert = require('node:assert/strict');
const world = require('./chorus_survival_world.js');
const arms = require('./safehouse_arms.js');
const DT = 1 / 30;
const tick = (s, input = {}, duration = DT) => {
  for (let i = 0; i < Math.ceil(duration / DT); i++) world.step(s, input, DT);
};
const use = s => { tick(s); tick(s, { interact: true }); tick(s); };
const point = o => [Math.floor(o.x), Math.floor(o.y)];
const delta = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const distance = (p, dest) => Math.hypot(p.x - dest.x, p.y - dest.y);

function nextTile(player, target) {
  const [x, y] = point(player), [tx, ty] = point(target);
  if (x === tx && y === ty) return target;
  const queue = [[x, y, null]], seen = new Set([x + ',' + y]);
  for (let i = 0; i < queue.length; i++) {
    const [ox, oy, step] = queue[i];
    for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      const nx = ox + dx, ny = oy + dy;
      const key = nx + ',' + ny;
      if (seen.has(key) || world.tileAt(nx, ny) !== '.') continue;
      const first = step || { x: nx + 0.5, y: ny + 0.5 };
      if (nx === tx && ny === ty) return first;
      seen.add(key); queue.push([nx, ny, first]);
    }
  }
  throw Error('No floor route');
}
function settledAt(s, dest, range = 0.28) {
  for (let t = 0; t < 1500; t++) {
    if (distance(s.player, dest) < range) return;
    assert.notEqual(s.phase, 'down', 'player fell at ' + JSON.stringify(dest));
    const wp = nextTile(s.player, dest);
    const want = Math.atan2(wp.y - s.player.y, wp.x - s.player.x);
    const nearest = s.enemies.filter(e => distance(s.player, e) < 3.5).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    const aim = nearest ? Math.atan2(nearest.y - s.player.y, nearest.x - s.player.x) : want;
    const move = want - s.player.angle;
    world.step(s, { turn: delta(aim, s.player.angle) / DT, forward: Math.cos(move), strafe: Math.sin(move), fire: !!nearest }, DT);
    if (world.prompt(s) === 'Help your partner') use(s);
  }
  assert.fail('Walk timed out at ' + JSON.stringify({ x:s.player.x, y:s.player.y, dest }));
}
function finishRound(s) {
  use(s);
  assert.equal(s.phase, 'round');
  for (let n = 0; n < 4 && (s.stage === 0 || !world.objective(s).startsWith('Bring your')); n++) {
    const item = world.markers(s).find(m => m.active);
    if (item.kind === 'door') break;
    settledAt(s, item);
    use(s);
    if (s.hold > 0) {
      for (let i = 0; i < 400 && s.hold > 0; i++) {
        const e = s.enemies.filter(e => distance(s.player, e) < 5).sort((a,b) => distance(s.player,a) - distance(s.player,b))[0];
        const aim = e ? Math.atan2(e.y-s.player.y, e.x-s.player.x) : s.player.angle;
        world.step(s,{turn: delta(aim,s.player.angle)/DT, fire:true},DT);
        if (world.prompt(s) === 'Help your partner') use(s);
      }
    }
  }
  const exit = world.markers(s).find(m => m.active);
  assert.equal(exit.kind,'door', world.objective(s));
  if (s.ally.state === 'down' || s.ally.state === 'pinned') { settledAt(s,s.ally); use(s); }
  settledAt(s,exit);
  for(let i=0;i<250 && s.phase === 'round';i++) {
    if (s.ally.state === 'pinned' || s.ally.state === 'down') { settledAt(s,s.ally); use(s); settledAt(s,exit); }
    use(s);
  }
  assert.equal(s.phase,'safehouse', JSON.stringify({p:s.player,ally:s.ally,msg:s.message}));
}

{
  const s=world.create();
  assert.equal(world.prompt(s),'Open door for round 1');
  assert.equal(world.tileAt(-0.2,6),'#');
  use(s);
  assert.equal(s.phase,'round');
  assert.equal(s.completed,0);
  assert.equal(s.round,1);
  assert.equal(s.stage,0);
  assert.equal(world.create(world.snapshot(s)).phase,'round');
  assert.equal(world.create({version:5}).phase,'safehouse');
  const saved = world.snapshot(s);
  assert.equal(world.isValidSnapshot(saved),true);
  for (const invalid of [
    null, [], {...saved,version:2}, {...saved,stage:99}, {...saved,player:null},
    {...saved,player:{...saved.player,x:0.5,y:0.5}},
    {...saved,player:{...saved.player,x:10.5,y:6.5,z:0}},
    {...saved,ally:{...saved.ally,health:-1}}, {...saved,enemies:[{}]}, {...saved,message:{}}
  ]) assert.equal(world.isValidSnapshot(invalid),false);
}
{
  const s=world.create();
  Object.assign(s.player,{x:9.35,y:4.5,angle:0});
  tick(s,{forward:1},2);
  assert(s.player.x<10);
  tick(s,{jump:true},0.6); assert(s.player.x>11 && s.player.z===0,'vault');
  Object.assign(s.player,{x:9.55,y:6.5,angle:0}); tick(s);
  tick(s,{jump:true},0.2);
  assert(s.player.traverse && s.player.z>0,'mantle animation');
  const checkpoint=world.create(world.snapshot(s));
  assert.equal(checkpoint.player.x,9.55);
  tick(s,{},0.6);
  assert.equal(s.player.z,1);
  tick(s,{forward:1},0.8);
  assert(s.player.z<0.10 && s.player.x>12,'safe drop');
  Object.assign(s.player,{x:7.5,y:2.5,angle:0,z:0}); tick(s,{sprint:true,forward:1},2);
  assert(s.player.x<8 && s.player.stamina<100,'continuous wall collision while sprinting');
}
// Reproduce the high-refresh-rate browser case. Approaching, mantling, walking off,
// falling, and then turning all use the same inputs as the first-person view.
{
  const cases = [
    {x: 9.05, y: 6.5, angle: 0, axis: 'x', edge: 11, sign: 1},
    {x: 11.95, y: 6.5, angle: Math.PI, axis: 'x', edge: 10, sign: -1},
    {x: 12.5, y: 6.05, angle: Math.PI / 2, axis: 'y', edge: 9, sign: 1},
    {x: 12.5, y: 9.95, angle: -Math.PI / 2, axis: 'y', edge: 7, sign: -1}
  ];
  for (const c of cases) for (const fps of [30, 60, 144]) {
    const s = world.create();
    Object.assign(s.player, {x:c.x, y:c.y, angle:c.angle});
    const advance = (input, seconds) => {
      for (let i = 0; i < Math.ceil(seconds * fps); i++) world.step(s, input, 1 / fps);
    };
    advance({forward:1}, 0.4);
    advance({jump:true}, 0.65);
    assert.equal(s.player.z,1,'mantle from approach');
    let sawSupport = false, sawFall = false;
    for (let i = 0; i < fps * 2; i++) {
      world.step(s,{forward:1},1 / fps);
      const pastEdge = (s.player[c.axis] - c.edge) * c.sign;
      if (pastEdge > 0 && pastEdge < 0.16) {
        assert.equal(s.player.z,1,'feet still overlap the ledge');
        sawSupport = true;
      }
      if (pastEdge > 0.17 && s.player.z > 0 && s.player.z < 1) {
        assert(s.player.vz < 0,'ballistic descent');
        const checkpoint = world.snapshot(s);
        assert(world.isValidSnapshot(checkpoint),'airborne checkpoint validates');
        const resumed = world.create(checkpoint);
        assert.equal(resumed.player.vz,s.player.vz);
        assert.equal(resumed.player.z,s.player.z);
        sawFall = true;
      }
      if (pastEdge > 1 && s.player.z === 0) break;
    }
    assert(sawSupport && sawFall && s.player.z === 0,'walk fully away in ' + c.axis + '@' + fps);
    assert((s.player[c.axis] - c.edge) * c.sign > 1,'clear the ledge by a full tile');
    const prev = {...s.player};
    advance({turn:Math.PI},0.5); advance({forward:1},0.12);
    assert(distance(prev,s.player)>0.15,'turn and keep moving on the floor');
  }
}
{
  const s=world.create(); use(s);
  Object.assign(s.player,{x:6.5,y:3.5,angle:0});
  s.ally.state='waiting';
  s.enemies=[{x:9,y:3.5,health:64,kind:'pursuer',id:1,cooldown:4,pin:false}];
  tick(s,{fire:true}); assert.equal(s.hits,1); assert.equal(s.enemies[0].health,20);
  s.enemies[0].x=12.5; tick(s,{fire:true},0.5); assert.equal(s.hits,1,'cover blocks hits');
  Object.assign(s.ally,{x:6.6,y:3.5,state:'following',cooldown:4});
  s.enemies=[{x:6.8,y:3.5,health:86,kind:'binder',id:2,cooldown:0,pin:false}];
  tick(s); assert.equal(s.ally.state,'pinned'); use(s); assert.equal(s.ally.state,'following');
  s.puzzle=['clock']; s.player.health=0; tick(s); assert.equal(s.phase,'down'); use(s);
  assert.equal(s.phase,'safehouse'); assert.equal(s.round,0); assert.deepEqual(s.puzzle,['clock']); assert.equal(s.salvage,0);
}
{
  let s=world.create();
  for(let n=1;n<=5;n++) {
    settledAt(s,{x:5.5,y:6.5});
    finishRound(s);
    assert.equal(s.completed,n);
    for(const clue of world.markers(s).filter(m=>m.kind==='clue')) {
      settledAt(s,clue); use(s); assert(s.puzzle.includes(clue.id));
    }
    const counter=world.markers(s).find(m=>m.kind==='supply');
    settledAt(s,counter); use(s);
    s=world.create(world.snapshot(s));
    assert.equal(s.completed,n,'save retains cleared round');
  }
  assert.equal(s.puzzle.length,4);
  const checkpoint=world.snapshot(s);
  const exit=world.markers(s).find(m=>m.kind==='escape');
  settledAt(s,exit); use(s); assert.equal(s.phase,'escaped');
  const endless=world.create(checkpoint);
  settledAt(endless,{x:5.5,y:6.5}); use(endless);
  assert.equal(endless.phase,'round'); assert.equal(endless.round,6);
}
{
  const site='simulacrum',s=world.create(),first=arms.offers(s,site),visit=arms.visit(s).number;
  const commonShelf=world.snapshot(s);
  commonShelf.meta.safehouseArms.shelves[site]=first.map(item=>item.family+'_common');
  const starter=world.weaponStats(null);
  for(const model of arms.offers(commonShelf,site)){
    const stats=world.weaponStats(model);
    assert(stats.damage>starter.damage||stats.recovery<starter.recovery||stats.reach>starter.reach,
      model.name+' should improve at least one combat stat on the starter');
    if(model.family==='pistol')assert.equal(stats.recovery,.28,'Quay pistol gains a quicker second shot in a corridor');
  }
  assert.equal(first.length,6);assert(!world.atRack(s),'spawn starts at push bar');
  const rack=world.markers(s).find(item=>item.kind==='arms');
  Object.assign(s.player,{x:rack.x,y:rack.y});assert(world.atRack(s));
  const item=first.find(offer=>offer.price<=s.budget);
  assert(item,'opening credit affords a standard weapon');
  const write=()=>world.isValidSnapshot(world.snapshot(s));
  assert(!arms.purchase(s,site,visit,item.id,()=>false));assert.equal(s.budget,80);
  assert(arms.purchase(s,site,visit,item.id,write));assert.equal(s.budget,80-item.price);
  assert.deepEqual(arms.offers(world.create(world.snapshot(s)),site),first);
  assert.equal(arms.equipped(world.create(world.snapshot(s))).id,item.id);
  Object.assign(s.player,{x:4.45,y:6.5,angle:0});use(s);
  assert.equal(s.phase,'round');assert.equal(arms.visit(s),null);assert(!world.atRack(s));
  const stats=world.weaponStats(item);
  Object.assign(s.player,{x:6.5,y:3.5,angle:0});s.ally.state='waiting';
  s.enemies=[{x:8.5,y:3.5,health:100,kind:'pursuer',id:1,cooldown:4,pin:false}];
  tick(s,{fire:true});assert.equal(s.hits,1);assert.equal(s.fireIn,stats.recovery);
  assert.equal(s.enemies[0]?.health||0,Math.max(0,100-stats.damage));
  s.stage=1;s.enemies=[];Object.assign(s.player,{x:4.45,y:6.5});
  Object.assign(s.ally,{x:4.3,y:6.5,state:'following'});use(s);
  assert.equal(s.budget,80-item.price+25);assert.equal(arms.visit(s).number,visit+1);
  const second=arms.offers(s,site);
  assert(second.every((offer,i)=>offer.id!==first[i].id),'all six families reroll on round return');
  use(s);s.player.health=0;tick(s);assert.equal(s.phase,'down');use(s);
  assert.equal(s.budget,80-item.price+25);assert.equal(arms.equipped(s).id,item.id);
  assert(arms.offers(s,site).every((offer,i)=>offer.id!==second[i].id),'retry is another real visit');
  const bad=world.snapshot(s);bad.meta.safehouseArms.equipped='missing';
  assert(!world.isValidSnapshot(bad));
  const legacy=world.snapshot(s);delete legacy.budget;delete legacy.meta;
  const resumed=world.create(legacy);assert.equal(resumed.budget,80);assert.equal(arms.offers(resumed,site).length,6);
}
console.log('PASS · movement, collision, parkour, save, assisted combat, five objective rounds, clues, escape/endless and safehouse purchases on return and retry');
