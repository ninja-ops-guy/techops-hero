'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = require('node:fs').readFileSync(require.resolve('./runtime_day_film.js'), 'utf8');
const profile = 'PEOPLE BEHIND THE FLIGHT';

function fixture(name = profile) {
  let clock = 0, id = 0, active = true;
  const events = new Map(), timers = new Map(), mix = [], cues = [], buttons = [];
  const handlers = {
    addEventListener(type, fn) { events.set(type, fn); },
    removeEventListener(type, fn) { if (events.get(type) === fn) events.delete(type); }
  };
  const doc = { ...handlers, hidden: false, body: {}, createElement() {
    return { dataset: {}, setAttribute() {}, isConnected: true,
      focus() { doc.activeElement = this; },
      remove() { this.isConnected = false; buttons.splice(buttons.indexOf(this), 1); } };
  } };
  const art = {}, picture = {};
  const content = {dataset: {}, setAttribute() {}, removeAttribute() {}, querySelector: sel => sel === 'img' ? art : picture};
  const box = {querySelector: () => content, contains: target => buttons.includes(target)};
  const actions = {querySelectorAll: () => buttons.slice(), prepend: (...nodes) => buttons.unshift(...nodes)};
  const finish = doc.createElement(), skip = doc.createElement();
  finish.textContent = 'Finish video';
  skip.textContent = 'Skip video';
  if (name === profile) buttons.push(finish, skip);
  doc.activeElement = name === profile ? skip : doc.body;
  const root = {
    document: doc, ...handlers, performance: {now: () => clock},
    setTimeout(fn, ms) { timers.set(++id, {fn, at: clock + ms}); return id; },
    clearTimeout(key) { timers.delete(key); },
    TechOpsDaySound: {film: (...args) => cues.push(args)},
    TechOpsDayAudio: {duck: (...args) => mix.push(['duck', ...args]), resume: (...args) => mix.push(['resume', ...args])}
  };
  vm.runInNewContext(source, root);
  const film = root.TechOpsDayFilm;
  assert(film.start(name, box, actions, () => active));
  function tick(ms) {
    const end = clock + ms;
    while (timers.size) {
      assert.equal(timers.size, 1, 'overlapping shot timers');
      const [key, {fn, at}] = timers.entries().next().value;
      if (at > end) break;
      clock = at;
      timers.delete(key);
      fn();
    }
    clock = end;
  }
  function key(key, repeat = false) {
    events.get('keydown')({key, repeat, target: doc.activeElement, preventDefault() {}, stopImmediatePropagation() {}});
  }
  return {events, timers, mix, cues, doc, buttons, content, art, picture, film, finish, skip,
    pause: buttons[0], next: buttons[1], key, tick, invalidate() { active = false; }};
}

{
  const f = fixture();
  assert.equal(f.doc.activeElement, f.pause);
  assert.equal(f.finish.disabled, true);
  assert.deepEqual(f.mix, [['duck', 'opening-film', .22]]);
  const stale = f.timers.values().next().value.fn;
  f.tick(3929);
  f.pause.onclick();
  stale();
  f.tick(3600000);
  assert.match(f.content.innerHTML, /FIELD SYSTEMS/);
  assert.equal(f.pause.textContent, 'Resume');
  f.key('p');
  f.tick(270);
  assert.match(f.content.innerHTML, /FIELD SYSTEMS/);
  f.tick(1);
  assert.match(f.content.innerHTML, /SECURITY RESEARCH/);
  f.tick(4200);
  assert.match(f.content.innerHTML, /Felicia Cruz · Violin/);
  f.tick(4200 + 649);
  assert.match(f.content.innerHTML, /ORPHEUS/);
  assert.equal(f.finish.disabled, true);
  f.tick(1);
  assert.match(f.content.innerHTML, /PROFILE ENDS/);
  assert.equal(f.finish.disabled, false);
  assert.equal(f.doc.activeElement, f.finish);
  assert.equal(f.timers.size, 0);
  assert.deepEqual(f.cues, [['profile', 0], ['pause'], ['profile', 1], ['profile', 2], ['profile', 3], ['profile', 4]]);
  assert.equal(f.next.textContent, 'Replay scene');
  f.next.focus();
  f.next.onclick();
  assert.equal(f.finish.disabled, true);
  const old = f.content.innerHTML;
  f.film.release();
  f.film.release();
  f.next.onclick();
  f.tick(50000);
  assert.equal(f.content.innerHTML, old);
  assert.deepEqual(f.buttons, [f.finish, f.skip]);
  assert.equal(f.doc.activeElement, f.skip);
  assert.equal(f.timers.size + f.events.size, 0);
  assert.deepEqual(f.mix, [['duck', 'opening-film', .22], ['resume', 'opening-film']]);
}

{
  const f = fixture();
  f.doc.hidden = true;
  f.events.get('visibilitychange')();
  f.key('p');
  f.key('ArrowRight');
  f.doc.hidden = false;
  f.events.get('visibilitychange')();
  f.tick(90000);
  assert.equal(f.content.dataset.filmPaused, 'true');
  assert.match(f.content.innerHTML, /FIELD SYSTEMS/);
  f.key('ArrowRight');
  f.key('ArrowRight', true);
  f.tick(90000);
  assert.match(f.content.innerHTML, /SECURITY RESEARCH/);
  assert.deepEqual(f.cues, [['profile', 0], ['pause']]);
  f.key('p');
  f.events.get('pagehide')();
  assert.equal(f.timers.size, 0);
  f.pause.onclick();
  f.invalidate();
  f.tick(4200);
  assert.equal(f.events.size + f.timers.size, 0);
  assert.equal(f.mix.length, 2);
}

{
  const f = fixture('DAY SHIFT');
  f.art.onerror();
  assert.match(f.picture.textContent, /Captions continue/);
  assert.match(f.content.innerHTML, /customs labels/);
  f.tick(4200);
  assert.match(f.content.innerHTML, /Plating/);
  assert.deepEqual(f.cues, [['opening', 0], ['opening', 1]]);
  f.film.release();
  assert.deepEqual(f.mix, []);
}
{
  const f = fixture('MORNING LISTENING');
  assert.match(f.content.innerHTML, /RED IN THE MIRROR/);
  assert.deepEqual(f.cues, [['music', 0]]);
  assert.equal(f.buttons.length + f.timers.size + f.events.size, 0);
  f.film.release();
  assert.deepEqual(f.mix, []);
}
console.log('Day film passed · 3 reels · timing, interruption, focus, cue and release checks');
