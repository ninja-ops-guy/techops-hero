'use strict';
// Exercise the production ride integrator. Only night_hooks.js takes the final
// d.t === d.dur signal, loads the district and owns any street consequences.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const roam = require('./runtime_ride_roam');
const ride = require('./runtime_ride');
const stops = Object.keys(roam.graph);
const copy = value => JSON.parse(JSON.stringify(value));
const gas = new Set(['gas']), brake = new Set(['brake']);
const test = (name, fn) => { fn(); console.log('PASS Charger ' + name); };

function street(district, to, done = {}) {
  const n = {
    district, street: 2, drive: {to, t: 0, dur: 1500}, done, cash: 125, kills: 3,
    enemies: [{alive: true, hp: 20}], _nightLifecycle: {seconds: 1.75}, clear: false
  };
  assert(ride.start(n.drive));
  return n;
}
function start(from = 'downtown', to = 'longwharf', done) {
  const n = street(from, to, done);
  assert(roam.begin(n)); assert(ride.valid(n.drive)); assert(!roam.begin(n));
  return n;
}
function streetsOnly({drive, lastRide, ...world}) { return copy(world); }

// Walk the same code path as a player with the accelerator held. The original
// per-road object remains readable at the instant a new traffic timeline starts.
function leg(n) {
  const d = n.drive, r = d.ride, approach = roam.scene(d);
  assert(approach.remaining > 0);
  let odometer = approach.odometer;
  for (let tick = 0; tick < 900; tick++) {
    ride.advance(n, .1, gas);
    assert.equal(n.drive, d);
    const scene = roam.scene(d);
    assert(scene.odometer >= odometer && scene.remaining >= 0);
    assert(scene.transition >= 0 && scene.transition <= 1);
    odometer = scene.odometer;
    if (r !== d.ride || d.t === d.dur) {
      assert.equal(r.meters, approach.legLength);
      assert.equal(odometer, approach.odometer + approach.remaining);
      assert(ride.valid(d));
      if (r !== d.ride) {
        assert.equal(d.t, 0);
        assert.equal(d.to, approach.next);
        assert.equal(scene.entryTurn, approach.turn);
        assert.equal(scene.transition, 0);
        assert.equal(d.ride.speed, r.speed); assert.equal(d.ride.lane, r.lane);
        assert.equal(d.ride.target, r.target);
        for (const key of ['meters', 'time', 'seen', 'passes']) assert.equal(d.ride[key], 0);
      }
      return r;
    }
    assert(d.t >= 0 && d.t < d.dur);
  }
  assert.fail('No junction reached from ' + approach.from + ' to ' + approach.to);
}

test('map reaches all 56 ordered pairs by shortest road count', () => {
  assert.equal(stops.length, 8);
  assert.deepEqual(stops.slice().sort(), Object.keys(ride.lengths).sort());
  const hops = {};
  for (const from of stops) {
    const exits = roam.graph[from];
    assert.equal(new Set(exits).size, exits.length);
    assert(!exits.includes(from));
    hops[from] = {};
    for (const to of stops) {
      hops[from][to] = from === to ? 0 : exits.includes(to) ? 1 : Infinity;
      if (!exits.includes(to)) continue;
      assert(roam.adjacent(to, from));
      assert.equal(roam.distance(from, to), roam.distance(to, from));
      assert(roam.distance(from, to) > 0);
    }
  }
  // Independent check against the route planner's breadth-first traversal.
  for (const via of stops) for (const a of stops) for (const b of stops)
    hops[a][b] = Math.min(hops[a][b], hops[a][via] + hops[via][b]);
  for (const a of stops) for (const b of stops) {
    const route = roam.path(a, b);
    assert.equal(route[0], a); assert.equal(route.at(-1), b);
    assert.equal(route.length - 1, hops[a][b]);
    assert.equal(new Set(route).size, route.length);
    for (let i = 1; i < route.length; i++) assert(roam.adjacent(route[i-1], route[i]));
  }
  assert.deepEqual(roam.path('constructor', 'home'), []);
  assert.deepEqual(roam.path('home', 'sector04'), []);
});

test('every origin and goal preserves the street until one final parking signal', () => {
  for (const from of stops) for (const goal of stops) {
    if (from === goal) continue;
    const route = roam.path(from, goal);
    // Waldo owns a separate social scene. Exercise its junction in transit.
    if (from === 'waldo') route.unshift('suburbs');
    const n = start(route[0], route[1]), before = streetsOnly(n);
    assert(roam.navigate(n, goal));
    let meters = 0, passes = 0, seconds = 0;
    for (let i = 1; i < route.length; i++) {
      const d = n.drive, final = i === route.length - 1;
      assert.equal(d.to, route[i]); assert.equal(d.roam.park, final);
      assert.deepEqual(roam.map(n, {}).route, route.slice(i));
      const finished = leg(n);
      meters += roam.distance(route[i-1], route[i]);
      passes += finished.passes; seconds += finished.time;
      assert.deepEqual(streetsOnly(n), before);
      if (!final) {
        assert.equal(n.lastRide, undefined);
        assert.equal(d.roam.legs, i); assert.equal(d.roam.meters, meters);
        assert.equal(d.roam.passes, passes); assert.equal(d.roam.seconds, seconds);
      }
    }
    assert.equal(n.drive.t, n.drive.dur);
    assert.deepEqual(n.lastRide, {to:goal, legs:route.length-1, meters, passes,
      seconds:Math.round(seconds), visited:[...new Set(route)]});
    const parked = copy(n);
    ride.advance(n, .1, gas); roam.cycle(n, 1); roam.navigate(n, 'home');
    assert.deepEqual(n, parked, 'extra input cannot duplicate or undo a parking result');
  }
});

test('open roads retain only unique visits until the driver commits to a stop', () => {
  const n = start(), before = streetsOnly(n);
  n.lastRide = {to:'wooster',passes:2,seconds:35};
  const prior = copy(n.lastRide);
  const visited = new Set([n.district]);
  let meters = 0;
  for (let i = 1; i <= 20; i++) {
    if (i % 3 === 0) roam.cycle(n, -1);
    visited.add(n.drive.to);
    meters += leg(n).meters;
    assert.deepEqual(n.drive.roam.visited, [...visited]);
    assert.equal(n.drive.roam.legs, i); assert.equal(n.drive.roam.meters, meters);
    assert.deepEqual(n.lastRide, prior);
  }
  assert(roam.navigate(n, n.drive.to));
  visited.add(n.drive.to);
  meters += leg(n).meters;
  assert.equal(n.lastRide.legs, 21); assert.equal(n.lastRide.meters, meters);
  assert.deepEqual(n.lastRide.visited, [...visited]);
  assert.deepEqual(streetsOnly(n), before);
});

test('manual turns, U-turns, repeated visits and the exact parking boundary', () => {
  assert.equal(roam.turn('home','downtown','suburbs'), -1);
  assert.equal(roam.turn('home','downtown','longwharf'), 1);
  assert.equal(roam.turn('suburbs','downtown','longwharf'), 0);
  assert.equal(roam.turn('home','downtown','home'), 2);
  for (const to of stops) {
    const exits = roam.graph[to];
    const n = start(exits.find(id => id !== 'waldo'), to);
    const initial = copy(n), seen = new Set();
    for (let i = 0; i < exits.length; i++) {
      seen.add(n.drive.roam.next); roam.cycle(n, 1);
    }
    assert.deepEqual(seen, new Set(exits)); assert.deepEqual(n, initial);
    roam.cycle(n, -1); roam.cycle(n, 1); assert.deepEqual(n, initial);
    assert(roam.navigate(n, to)); roam.cycle(n, -1);
    assert.equal(n.drive.roam.park, false); assert.equal(n.drive.roam.goal, null);
  }
  const n = start(), d = n.drive;
  assert(roam.navigate(n, 'downtown'));
  leg(n); assert.equal(d.roam.entryTurn, 2);
  d.ride.meters = roam.distance('longwharf','downtown') - .01;
  const approaching = copy(n);
  roam.arrive(n); assert.deepEqual(n, approaching);
  ride.advance(n, .01, gas);
  assert.equal(d.t, d.dur);
  assert.deepEqual(n.lastRide.visited, ['downtown','longwharf']);
  assert.equal(n.lastRide.legs, 2);
});

test('campaign locks stay in force while a cleared junction can be crossed', () => {
  for (const flag of ['_nightwalker','_sector04','_v736']) {
    const n = street('downtown', 'longwharf'); n[flag] = true;
    const before = copy(n);
    assert(!roam.begin(n)); assert.deepEqual(n, before);
  }
  for (const n of [street('waldo','industrial'), street('home','airport')]) {
    const before = copy(n); assert(!roam.begin(n)); assert.deepEqual(n, before);
  }
  // Airport has just two exits. Clearing both must still leave a way home.
  for (const [from,to,done] of [
    ['airport','longwharf',{industrial:true,longwharf:true}],
    ['airport','industrial',{industrial:true,longwharf:true}],
    ['suburbs','waldo',{waldoSocial:true}]
  ]) {
    const enRoute = start(from, to, done), world = streetsOnly(enRoute);
    assert(!roam.parkable(enRoute,to)); assert(!roam.navigate(enRoute,to));
    assert(roam.navigate(enRoute,'home'));
    const route = roam.path(to,'home');
    for (const stop of route) {
      assert.equal(enRoute.drive.to,stop);
      assert.equal(enRoute.drive.roam.park,stop === 'home');
      leg(enRoute);
      if (stop !== 'home') assert.equal(enRoute.lastRide,undefined);
    }
    assert.equal(enRoute.lastRide.to,'home'); assert.deepEqual(streetsOnly(enRoute),world);
  }
  const n = start('home', 'downtown', {home:true, waldoSocial:true, longwharf:true});
  const preview = roam.map(n, {});
  assert(preview.parkable.includes('home'));
  assert(!preview.parkable.includes('waldo')); assert(!preview.parkable.includes('longwharf'));
  const initial = copy(n);
  preview.visited.push('airport'); preview.route.reverse();
  for (const id of ['waldo','longwharf','__proto__','sector04',-1,undefined]) assert(!roam.navigate(n,id));
  assert.deepEqual(n, initial);
  assert(roam.navigate(n,'airport'));
  assert.equal(n.drive.roam.next, 'longwharf');
  leg(n); leg(n);
  assert.equal(n.lastRide, undefined); assert.equal(n.drive.to,'airport');
  // A stop can also lock while the driver is en route. It must not reopen.
  n.done.airport = true;
  const before = streetsOnly(n);
  leg(n);
  assert.equal(n.drive.roam.goal, null); assert.equal(n.drive.roam.park, false);
  assert.equal(n.lastRide, undefined); assert.deepEqual(streetsOnly(n), before);
});

test('braking, overtakes and restored progress agree across a junction', () => {
  const n = start();
  const unstarted = copy(n);
  for (const dt of [0,-1,NaN,Infinity]) ride.advance(n,dt,gas);
  assert.deepEqual(n, unstarted);
  assert(ride.steer(n.drive.ride, -1)); assert(roam.navigate(n,'airport'));
  const first = leg(n);
  assert(first.passes > 0); assert.equal(n.drive.roam.passes,first.passes);
  for (let i = 0; i < 35; i++) ride.advance(n,.1,brake);
  assert.equal(n.drive.ride.speed,0);
  const stopped = roam.scene(n.drive).odometer;
  ride.advance(n,.1,brake); assert.equal(roam.scene(n.drive).odometer,stopped);
  const restored = copy(n); assert(ride.valid(restored.drive));
  const final = leg(n); leg(restored);
  assert.deepEqual(restored, n);
  assert.equal(n.lastRide.passes, first.passes + final.passes);
});

test('the Night step loads only the final street and leaves campaign progress alone', () => {
  const source = fs.readFileSync(require.resolve('./night_hooks.js'), 'utf8');
  const step = source.match(/^function stepNM\(dt\) \{[\s\S]*?^\}/m);
  assert(step, 'Night street integrator must be reachable');
  const entries = [];
  const ctx = {
    window: {TechOpsRide: globalThis.TechOpsRide}, performance,
    S: {inDialog:false, clock:1250, xp:50, meta:{storyMark:'unchanged'}},
    NM: start('downtown','longwharf',{longwharf:true}),
    nmLoadDistrict(id) { assert.equal(ctx.NM.drive,null); entries.push(id); }
  };
  vm.runInNewContext(step[0],ctx);
  const campaign = copy(ctx.S), before = streetsOnly(ctx.NM);
  assert(roam.navigate(ctx.NM,'airport'));
  for (let i = 0; i < 3000 && ctx.NM.drive; i++) ctx.stepNM(.05);
  assert.deepEqual(entries,['airport']);
  assert.equal(ctx.NM.lastRide.legs,2);
  assert.deepEqual(streetsOnly(ctx.NM),before); assert.deepEqual(ctx.S,campaign);

  // Even a route invalidated between preflight and the frame must not fall
  // through to a district load after the ride integrator clears the drive.
  ctx.NM = start();
  ctx.NM.drive.roam.next = 'sector04';
  ctx.stepNM(.05);
  assert.equal(ctx.NM.drive,null);
  assert.deepEqual(entries,['airport']); assert.deepEqual(ctx.S,campaign);
});

test('damaged route snapshots cannot turn into fast travel or settle rewards', () => {
  const fresh = start();
  const malformed = [
    {version:2}, {from:'airport'}, {next:'suburbs'}, {next:'__proto__'}, {goal:'constructor'},
    {entryTurn:3}, {entryTurn:'1'}, {park:1}, {park:true}, {goal:'longwharf'},
    {goal:'airport',next:'wooster'}, {goal:'airport',park:true},
    {meters:-1}, {meters:1}, {legs:1.5}, {legs:1000001}, {seconds:NaN}, {seconds:1},
    {passes:-1}, {passes:1}, {visited:{}}, {visited:[]}, {visited:['airport']},
    {visited:['downtown','home']}, {legs:1,visited:['downtown','downtown']},
    {legs:1,visited:['downtown','bogus']}
  ];
  for (const patch of malformed) {
    const n = copy(fresh), before = streetsOnly(n);
    Object.assign(n.drive.roam,patch);
    assert(!roam.valid(n.drive), JSON.stringify(patch)); assert(!ride.valid(n.drive));
    ride.advance(n,.05);
    assert.equal(n.drive,null); assert.equal(n.lastRide,undefined);
    assert.deepEqual(streetsOnly(n),before);
  }
  for (const patch of [{ride:null}, {roam:null}, {roam:[]}, {roam:'invalid'}, {to:'sector04'}]) {
    const n = copy(fresh);
    Object.assign(n.drive, patch);
    assert(!ride.valid(n.drive));
    ride.advance(n,.05);
    assert.equal(n.drive,null); assert.equal(n.lastRide,undefined);
  }
  for (const nearEnd of [true,false]) {
    const n = copy(fresh);
    n.drive.t = n.drive.dur;
    // Neither reaching a through junction nor selecting a distant parking spot
    // authorizes the street loader until the car covers the whole final road.
    if (nearEnd) n.drive.ride.meters = roam.scene(n.drive).legLength;
    else Object.assign(n.drive.roam,{park:true,goal:n.drive.to});
    assert(!ride.valid(n.drive));
    ride.advance(n,.05);
    assert.equal(n.drive,null); assert.equal(n.lastRide,undefined);
  }
  for (const meters of [-1,Infinity,NaN,roam.scene(fresh.drive).legLength + .01]) {
    const n = copy(fresh); n.drive.ride.meters = meters;
    assert(!roam.valid(n.drive)); assert(!ride.valid(n.drive));
  }
});

test('north-up geography, directional crossings and original save distances', () => {
  const lengths={'downtown-home':210,'downtown-suburbs':240,'downtown-wooster':210,'downtown-longwharf':250,
    'home-suburbs':230,'home-longwharf':330,'suburbs-waldo':230,'waldo-wooster':220,
    'waldo-industrial':260,'wooster-industrial':230,'wooster-longwharf':260,
    'longwharf-industrial':310,'longwharf-airport':260,'industrial-airport':230};
  const directions={q:0,mill:0,ferry:0,land:0};
  for(const a of stops){
    const p=roam.places[a];
    assert(p.short && p.district && p.area && p.street && /^#[0-9a-f]{6}$/i.test(p.accent));
    for(const b of roam.graph[a]){
      assert.equal(roam.distance(a,b), lengths[a+'-'+b] ?? lengths[b+'-'+a]);
      const f=roam.course(a,b,0),end=roam.course(a,b,1);
      assert.deepEqual([f.x,f.y],[roam.points[a][0]*10,roam.points[a][1]*8]);
      assert.deepEqual([end.x,end.y],[roam.points[b][0]*10,roam.points[b][1]*8]);
      assert(roam.track(a,b).startsWith('M'+f.x+','+f.y+'L'));
      directions[f.crossing||'land']++;
      if(f.crossing){
        const r=roam.course(b,a,0);
        assert.equal(f.crossing,r.crossing);
        assert(Math.abs(f.span+r.span-1)<1e-8);
        assert.equal(roam.course(a,b,f.span).offset,0);
      }
      if(f.crossing==='q')assert.deepEqual([a,b].sort(),['airport','longwharf']);
      for(let i=0;i<=20;i++){
        const u=roam.course(a,b,i/20),v=roam.course(b,a,1-i/20);
        assert(Math.hypot(u.x-v.x,u.y-v.y)<.001);
        assert(Math.abs(Math.abs(u.heading-v.heading)-180)<.001);
        assert(u.compass && Math.abs(u.curve)<=1);
      }
    }
    for(const b of stops){
      if(a===b){assert.equal(roam.direct(a,b,.5),null);continue;}
      const first=roam.direct(a,b,0),last=roam.direct(a,b,1);
      assert.deepEqual([first.x,first.y],[roam.points[a][0]*10,roam.points[a][1]*8]);
      assert.deepEqual([last.x,last.y],[roam.points[b][0]*10,roam.points[b][1]*8]);
    }
  }
  assert.deepEqual(directions,{q:2,mill:8,ferry:2,land:16});
});
