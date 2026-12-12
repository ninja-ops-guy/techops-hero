'use strict';
// Exercise the browser events against the game’s real lexical save and Continue
// functions. There is deliberately no independent checkpoint writer here.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const guard = fs.readFileSync(require.resolve('./runtime_shift_guard.js'), 'utf8');
const source = fs.readFileSync(require.resolve('./game.js'), 'utf8');
const saveCode = source.slice(source.indexOf('const PROFILE_SAVE_SCHEMA_VERSION'), source.indexOf('const rank = ()'));
const profile = 'techops_save', checkpoint = 'techops_day_checkpoint_v1';
const campaign = 'techops_hero_campaign_v1', night = 'techops_nightcrawler_session_v1', dogs = 'techops_good_dogs_session_v1';
function harness() {
  const handlers = {}, data = new Map([[campaign, 'story'], [night, 'street'], [dogs, 'crew']]);
  const notices = [], writes = [], visible = new Set(), heldClass = new Set(['held']);
  const button = {classList:{remove: cls => heldClass.delete(cls)}};
  const register = (type, fn) => (handlers[type] ||= []).push(fn);
  const fire = (type, event = {}) => handlers[type]?.forEach(fn => fn(event));
  const doc = {
    addEventListener: register, hidden: false, visibilityState: 'visible',
    getElementById(id) { return {classList:{contains: cls => cls === 'hidden' && !visible.has(id)}}; }
  };
  const env = {
    S: {
      day: 1, clock: 540, xp: 10, budget: 80, stress: 10, hp: 40, maxHp: 40,
      px: 0, py: 0, map:[[0, 0, 0]], npcs:[], tickets:[], meta:{_v736:{m:1}},
      inDialog:false, inBattle:false, gameOver:false, moving:false
    },
    document:doc, addEventListener:register, toast: text => notices.push(text),
    DAY_CHECKPOINT_KEY:checkpoint, NIGHT_CRAWLER_SAVE_KEY:night, GOOD_DOGS_SAVE_KEY:dogs,
    TechOpsSaveKeys:{day:profile, dayCheckpoint:checkpoint},
    localStorage: {
      getItem: key => data.get(key) ?? null,
      setItem(key, value) {
        writes.push(key);
        if (key === env.fail) throw Error('QuotaExceededError');
        data.set(key, String(value));
        if (env.reenter) fire('pagehide');
      }
    },
    keys:{w:true}, held:new Set([button]), joy:{x:1,y:-1}, moveAcc:0.8,
    panelOpen:false, eodOpen:false
  };
  env.window = env;
  vm.createContext(env);
  vm.runInContext(saveCode+';this.nativeSave = save; this.restore = () => loadDayCheckpoint(load());', env);
  assert(env.nativeSave());
  writes.length = 0;
  notices.length = 0;
  // Executing a deferred script twice must never install duplicate listeners.
  vm.runInContext(guard, env);
  vm.runInContext(guard, env);
  for (const list of Object.values(handlers)) assert.equal(list.length, 1);
  const hide = hidden => {
    doc.hidden = hidden;
    doc.visibilityState = hidden ? 'hidden' : 'visible';
    fire('visibilitychange');
  };
  return {env, data, writes, notices, visible, fire, heldClass, hide, stats:env.TechOpsShiftGuard.diagnostics};
}

vm.runInNewContext(guard, {});
{
  const {env, data, writes, notices, fire, heldClass, hide, stats} = harness();
  const old = data.get(profile);
  env.reenter = true;
  Object.assign(env.S,{px:2, clock:578, moving:true});
  env.S.meta.dayRouteTarget = 'av_cart';
  fire('blur');
  assert(!env.keys.w && env.held.size === 0 && !heldClass.has('held') && !env.S.moving);
  assert.equal(env.joy.x,0); assert.equal(env.joy.y,0); assert.equal(env.moveAcc,0);
  assert.deepEqual(writes, []);
  hide(true); fire('pagehide'); hide(true);
  assert.equal(stats().saved,1); assert.equal(stats().attempts,1);
  assert.equal(data.get('techops_save_bak'),old);
  const scene = env.restore();
  assert.equal(scene.px,2); assert.equal(scene.clock,578);
  assert.equal(scene.meta.dayRouteTarget,'av_cart'); assert.equal(scene.moving,false);
  assert.equal(data.get(campaign),'story'); assert.equal(data.get(night),'street'); assert.equal(data.get(dogs),'crew');
  fire('pageshow'); fire('pagehide'); assert.equal(stats().saved,1,'hidden pageshow cannot rearm');
  hide(false); fire('pagehide'); assert.equal(stats().saved,2);
  fire('pageshow'); fire('pagehide'); assert.equal(stats().saved,3);
  assert(!notices.length);
}
for (const mutation of [
  b => b.env.S = null,
  b => b.env.S = {map:null,meta:{}},
  b => b.env.S.meta._standaloneMode = 'gooddogs',
  b => b.env.S.meta._standaloneMode = 'nightcrawler',
  b => b.env.S.nightMode = {district:'home'},
  b => b.env.S.meta.nightVisit = {active:true},
  b => b.env.__productionDesiredMode = 'goodboys',
  b => b.env.__productionActiveMode = 'nightcrawler',
  b => b.env.__techopsAlternateStartMode = 'nightcrawler',
  b => b.env.TechOpsPresentationDirector = {isBlocking:()=>true},
  b => b.env.S.map = [[]],
  b => b.env.S.px = -1,
  b => b.env.S.room = {id:'itdept'},
  ...['inDialog','inBattle','paused','gameOver','won'].map(k => b => b.env.S[k] = true),
  ...['panelOpen','eodOpen'].map(k => b => b.env[k] = true),
  ...['title-screen','dialogue','battle','panel','eod','v67-settings'].map(k => b => b.visible.add(k))
]) {
  const b = harness(); mutation(b); b.hide(true); b.fire('pagehide'); b.hide(false);
  assert.equal(b.stats().last,'blocked',String(mutation));
  assert.deepEqual(b.writes, []); assert.deepEqual(b.notices, []);
}
for (const loseOwnership of [
  b => b.data.delete(profile),
  b => b.data.set(profile,'{'),
  b => b.data.set(profile,JSON.stringify({...b.env.S,_profileSchemaVersion:999})),
  b => b.data.set(profile,JSON.stringify({...b.env.S,meta:null,_profileSchemaVersion:1})),
  b => b.data.set(profile,JSON.stringify({...b.env.S,_saveRevision:b.env.S._saveRevision + 1})),
  b => b.env.S.meta.seeWorldLink = {profileId:'other',runId:'other'},
  b => b.fire('storage', {key:profile}),
  b => b.fire('storage', {key:checkpoint}),
  b => b.fire('storage', {key:null})
]) {
  const b = harness(); loseOwnership(b); const raw = b.data.get(profile);
  b.hide(true); b.fire('pagehide'); assert.deepEqual(b.writes, []);
  assert.equal(b.stats().conflicts,1); assert.equal(b.data.get(profile),raw);
  assert.deepEqual(b.notices, []); b.hide(false); b.fire('pageshow');
  assert.equal(b.notices.length,1); assert.match(b.notices[0],/elsewhere/);
}
{
  const b = harness();
  b.fire('storage',{key:night}); b.hide(true); assert.equal(b.stats().saved,1);
  b.hide(false); b.fire('storage',{key:profile}); b.hide(true);
  b.env.S = null; b.hide(false); assert.deepEqual(b.notices,[]);
}
{
  const b = harness();
  b.env.fail = 'techops_save_bak';
  b.hide(true); assert.equal(b.stats().last,'failed');
  b.env.fail = null; b.fire('pagehide');
  assert.equal(b.stats().saved,1,'rejected checkpoint retries on pagehide');
  assert.equal(b.stats().attempts,2);
}
{
  const b = harness();
  const baseline = b.data.get(profile);
  b.env.fail = checkpoint;
  b.hide(true); b.fire('pagehide');
  assert.equal(b.stats().last,'partial');
  assert.equal(b.stats().attempts,1,'partial commit must not rotate its backup twice');
  assert.equal(b.data.get('techops_save_bak'),baseline);
  assert.equal(b.env.restore(),null,'a stale scene cannot overwrite the newer profile');
  assert.deepEqual(b.notices,[]);
  b.hide(false); b.fire('pageshow');
  assert.equal(b.notices.length,1); assert.match(b.notices[0],/profile saved/i);
  b.env.fail = null;
  b.hide(true); assert.equal(b.stats().last,'saved'); assert(b.env.restore());
}
{
  const b = harness();
  delete b.env.S._saveRevision;
  b.hide(true); b.fire('pagehide'); b.hide(false);
  assert.equal(b.stats().last,'failed'); assert.equal(b.notices.length,1);
  assert(!b.writes.length);
}
{
  const b = harness();
  b.env.localStorage.getItem = () => { throw Error('Storage denied'); };
  b.hide(true); b.fire('pagehide'); assert.deepEqual(b.writes, []);
  assert.equal(b.stats().last,'unavailable');
  b.hide(false); b.fire('pageshow'); assert.equal(b.notices.length,1);
  assert.match(b.notices[0],/storage is unavailable/);
}
console.log('PASS Day suspension, input release, reentry, recovery, mode isolation and stale-tab protection');
