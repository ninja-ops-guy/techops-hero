'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const model = require('./runtime_day_workplace_model.js');
const cases = require('./runtime_day_cases.js');
const source = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const tests = [];
const test = (name, run) => tests.push({name, run});

function boot(options = {}) {
  const state = {day:1, clock:510, map:[[0]], inDialog:false, inBattle:false, meta:{}};
  if (own(options, 'record')) state.meta.workplace = options.record;
  const campaign = {flags:{day_work_unlocked:true}};
  const scripts = [], nodes = new Map();
  let view, html = '';
  const doc = {activeElement:null, addEventListener(){}};
  function node(id = '') {
    const classes = new Set();
    return {id, isConnected:true, dataset:{}, classList:{
      add(...names){names.forEach(name => classes.add(name));},
      remove(...names){names.forEach(name => classes.delete(name));}
    }, setAttribute(){}, removeAttribute(){}, remove(){this.isConnected = false;},
    focus(){doc.activeElement = this;}};
  }
  const box = node('dlg-text');
  Object.defineProperty(box, 'innerHTML', {
    get(){return html;},
    set(value){
      if (view) view.buttons.forEach(button => button.isConnected = false);
      html = value;
      const buttons = [...value.matchAll(/<button\b([^>]*)>[\s\S]*?<\/button>/g)].map(match => {
        const button = node();
        for (const attr of match[1].matchAll(/data-([\w-]+)="([^"]*)"/g)) button.dataset[attr[1]] = attr[2];
        return button;
      });
      const heading = node();
      view = {buttons, querySelectorAll(){return buttons;}, querySelector(){return heading;}};
    }
  });
  Object.defineProperty(box, 'firstElementChild', {get(){return view;}});
  nodes.set('dlg-text', box);
  nodes.set('dialogue', node('dialogue'));
  doc.body = node('body');
  doc.head = {appendChild(element){if (element.src) scripts.push(element); if (element.id) nodes.set(element.id, element);}};
  doc.createElement = () => node();
  doc.getElementById = id => nodes.get(id) || null;
  doc.querySelectorAll = () => view ? view.buttons : [];
  const root = vm.createContext({console, document:doc, S:state, setTimeout, clearTimeout,
    TechOpsDayWorkplaceModel:own(options, 'model') ? options.model : model,
    TechOpsDayCases:cases,
    TechOpsDayWorld:{nextObjective(){return null;}, stations(){return options.stations || []; }},
    TechOpsCampaign:{load(){return campaign;}},
    TechOpsCampaignNativeAct1:{dayQueue(){return [];}}
  });
  root.dlg = (title, body, actions) => {root.dialog = {title, body, actions}; root.S.inDialog = true; box.innerHTML = body;};
  root.closeDlg = () => {root.S.inDialog = false; box.innerHTML = '';};
  vm.runInContext(source('runtime_day.js'), root, {filename:'runtime_day.js'});
  function evaluate(file){vm.runInContext(source(file), root, {filename:file});}
  if (options.board !== false) evaluate('runtime_day_board.js');
  function readOnly(run) {
    const before = JSON.stringify(root.S), keys = Object.keys(root.S.meta);
    run();
    assert.equal(JSON.stringify(root.S), before, 'presentation changed the saved state');
    assert.deepEqual(Object.keys(root.S.meta), keys, 'presentation installed save properties');
  }
  function render(){readOnly(() => root.TechOpsDayBoard.open(root.S, campaign, () => true)); return html;}
  function link(){let status; readOnly(() => {status = root.TechOpsDayLink.status(root.S);}); return status;}
  function click(panel){
    const button = view.buttons.find(item => item.dataset.panel === panel);
    assert(button, 'missing panel ' + panel);
    readOnly(() => button.onclick());
    return html;
  }
  return {root, state, scripts, evaluate, render, link, click, html:() => html};
}

function shift() {
  const record = model.create(1), context = {day:1, clock:510, budget:80, atDesk:true, atRack:true, urgentLocalPriority:Infinity};
  const act = (action, payload = {}) => {
    const result = model.apply(record, action, {expectedRevision:record.revision, ...payload}, context);
    context.clock += result.minutes;
    context.budget -= result.cost;
    return result;
  };
  return {record, context, act};
}
const westPlan = ['receive','labels','call','compare','link','trace','inspect','authorize','seat','test','meeting','sync','reconcile','scan','print'];
function westComplete(s) {westPlan.forEach(id => s.act('west_' + id)); return s;}
function publish(s) {
  ['source','mirror','network','queue'].forEach(evidenceId => s.act('release_observe', {evidenceId}));
  s.act('release_hypothesis', {hypothesisId:'publisher'});
  ['release_authorize','release_repair','release_technical'].forEach(action => s.act(action));
  return s;
}
function releaseComplete(s) {
  publish(s);
  ['release_quality','release_assembly','release_refresh','release_assembly'].forEach(action => s.act(action));
  return s;
}
function assertUnverified(b) {
  const html = b.render();
  assert.match(html, /West Wing progress unverified/);
  assert.match(html, /Drawing progress could not be verified/);
  assert.equal((html.match(/<strong>Unverified/g) || []).length, 2);
  assert.doesNotMatch(html, /West Wing back online|All three workflows verified|Link up · callbacks due|Verify the West Wing link|[012] \/ 2 verified/);
  assert.equal(b.link(), 'unverified');
}

test('Fresh and legacy board reads do not install workplace, release or West records', () => {
  const fresh = boot();
  assert.match(fresh.render(), /<strong>New →/);
  assert.match(fresh.render(), /0 \/ 2 verified/);
  assert.equal(fresh.link(), 'idle');
  assert(!own(fresh.state.meta, 'workplace'));
  const record = model.create(1);
  delete record.release;
  const legacy = boot({record});
  assert.match(legacy.render(), /0 \/ 2 verified/);
  assert.equal(legacy.link(), 'idle');
  assert(!own(record, 'release') && !own(record, 'west'));
});

test('Validated West transitions separate reported, carrier, restored and all requester confirmations', () => {
  const s = shift(), b = boot({record:s.record});
  assert.equal(b.link(), 'idle');
  for (const [index, id] of westPlan.entries()) {
    s.act('west_' + id);
    const last = index === westPlan.length - 1;
    const expected = last ? 'complete' : index >= 9 ? 'restored' : id === 'seat' ? 'carrier' : 'reported';
    assert.equal(b.link(), expected, id);
    const html = b.render();
    if (last) {
      assert.match(html, /West Wing back online/);
      assert.match(html, /All three workflows verified/);
      assert.match(html, /3 \/ 3/);
    } else {
      assert.doesNotMatch(html, /West Wing back online|All three workflows verified/);
      if (id === 'seat') assert.match(html, /Verify the West Wing link/);
      if (index >= 9) assert.match(html, /Link up · callbacks due/);
    }
  }
});

test('Scans and labels cannot stand in for the separate meeting-room callback', () => {
  const s = shift(), b = boot({record:s.record});
  westPlan.filter(id => id !== 'meeting').forEach(id => s.act('west_' + id));
  assert.equal(b.link(), 'restored');
  assert.match(b.render(), /2 \/ 3/);
  assert.doesNotMatch(b.render(), /All three workflows verified/);
  s.act('west_meeting');
  assert.equal(b.link(), 'complete');
});

test('Drawing totals require both actual callbacks, preserving the stale traveler and saved notes path', () => {
  const s = publish(shift()), b = boot({record:s.record});
  assert.match(b.render(), /0 \/ 2 verified/);
  s.act('release_quality');
  assert.match(b.render(), /1 \/ 2 verified/);
  s.act('release_assembly');
  assert(s.record.release.assemblyStale);
  assert.match(b.render(), /1 \/ 2 verified/);
  s.act('release_refresh');
  assert(!s.record.release.assemblyVerified);
  assert.match(b.render(), /1 \/ 2 verified/);
  s.act('release_assembly');
  assert.match(b.render(), /2 \/ 2 verified/);
  assert.equal(s.record.release.phase, 'complete');
});

test('Corrupt West history hides all linked completion claims without rewriting valid drawing evidence', () => {
  const s = releaseComplete(shift());
  s.record.west = ['meeting','scan','print'];
  assert.throws(() => model.validate(s.record), /West Wing sequence/);
  assertUnverified(boot({record:s.record}));
});

test('Corrupt drawing flags hide all linked completion claims even with a valid completed West incident', () => {
  const s = westComplete(shift());
  s.record.release.qualityVerified = true;
  s.record.release.assemblyVerified = true;
  assert.throws(() => model.validate(s.record), /Published copy not verified/);
  assertUnverified(boot({record:s.record}));
});

test('The original combined forged-completion fixture is unverified and byte-preserved', () => {
  const record = model.create(1);
  record.west = ['meeting','scan','print'];
  record.release.qualityVerified = true;
  record.release.assemblyVerified = true;
  assertUnverified(boot({record}));
});

test('Truncated repair and callback tokens never produce a healthy floor indicator', () => {
  for (const west of [['meeting','print'], ['seat'], ['test'], ['receive','seat'], ['receive','test']]) {
    const record = model.create(1);
    record.west = west;
    assert.throws(() => model.validate(record), /West Wing sequence/);
    assertUnverified(boot({record}));
  }
});

test('Invalid record containers and unrelated workplace corruption remain unverified without recovery writes', () => {
  for (const record of [null, undefined, false, [], {west:['meeting','print']}]) assertUnverified(boot({record}));
  const s = westComplete(releaseComplete(shift()));
  s.record.revision = -1;
  assertUnverified(boot({record:s.record}));
});

test('Unavailable or incomplete validation APIs cannot assert restored or completed progress', () => {
  const record = westComplete(releaseComplete(shift())).record;
  for (const api of [undefined, {}, {summary:model.summary, westState:model.westState}, {validate:model.validate, summary:model.summary}]) {
    assertUnverified(boot({record:clone(record), model:api}));
  }
});

test('A previously valid view immediately loses its healthy state after record corruption', () => {
  const s = westComplete(releaseComplete(shift())), b = boot({record:s.record});
  assert.equal(b.link(), 'complete');
  assert.match(b.render(), /2 \/ 2 verified/);
  s.record.west.pop();
  s.record.west.push('seat');
  assertUnverified(b);
});

function completedCase() {
  const record = cases.create('laptop_dock_link'), definition = cases.definition(record.caseId);
  definition.evidence.forEach(item => cases.observe(record, item.id, item.surface));
  cases.hypothesize(record, definition.correctHypothesis);
  cases.authorize(record); cases.remediate(record); cases.verifyTechnical(record); cases.verifyRequester(record);
  return record;
}
const dock = {id:'dock', caseId:'laptop_dock_link', label:'Engineering dock', available:true};
test('Other service calls use the case validator for completion and retain unstarted records as projections', () => {
  const fresh = boot({stations:[dock]});
  fresh.render();
  assert.match(fresh.click('calls'), /<small>Open<\/small>/);
  assert(!own(fresh.state.meta, 'dayCases'));
  const b = boot({stations:[dock]});
  b.state.meta.dayCases = {[dock.caseId]:completedCase()};
  b.render();
  assert.match(b.click('calls'), /<small>Verified<\/small>/);
  const forged = cases.create(dock.caseId);
  forged.phase = 'complete';
  b.state.meta.dayCases[dock.caseId] = forged;
  b.render();
  assert.match(b.click('calls'), /<small>Unverified<\/small>/);
  assert.doesNotMatch(b.html(), /<small>Verified<\/small>/);
});

test('Missing case validation and mismatched case identity cannot claim verified service calls', () => {
  const b = boot({stations:[dock]});
  b.state.meta.dayCases = {[dock.caseId]:completedCase()};
  b.root.TechOpsDayCases = undefined;
  b.render();
  assert.match(b.click('calls'), /<small>Unverified<\/small>/);
  b.root.TechOpsDayCases = cases;
  b.state.meta.dayCases[dock.caseId] = cases.create('printer_queue_blocked');
  b.render();
  assert.match(b.click('calls'), /<small>Unverified<\/small>/);
});

const settle = () => new Promise(resolve => setImmediate(resolve));
function loaded(b, file) {
  const script = b.scripts.find(item => item.src.startsWith(file + '?') && item.isConnected);
  assert(script, 'missing dependency ' + file);
  b.evaluate(file);
  script.onload();
}
test('A cold Continue floor loads only its pure validator before showing saved restoration', async () => {
  const b = boot({model:undefined, board:false, record:clone(westComplete(shift()).record)});
  const before = JSON.stringify(b.state);
  assert.equal(b.link(), 'unverified');
  assert.equal(b.link(), 'unverified');
  assert.deepEqual(b.scripts.map(script => script.src.split('?')[0]), ['runtime_day_workplace_model.js']);
  loaded(b, 'runtime_day_workplace_model.js');
  await settle();
  assert.equal(b.link(), 'complete');
  assert.equal(JSON.stringify(b.state), before);
  assert.equal(b.html(), '');
});

test('An unavailable Continue validator stays unverified without a per-frame retry loop', async () => {
  const b = boot({model:undefined, board:false, record:clone(westComplete(shift()).record)});
  assert.equal(b.link(), 'unverified');
  b.scripts[0].onerror();
  await settle();
  for (let frame = 0; frame < 10; frame++) assert.equal(b.link(), 'unverified');
  assert.equal(b.scripts.length, 1);
  b.root.TechOpsDayExperience.openBoard();
  loaded(b, 'runtime_day_board.js'); loaded(b, 'runtime_day_workplace_model.js');
  await settle();
  assert.equal(b.link(), 'complete');
  assert.match(b.html(), /All three workflows verified/);
});

for (const continued of [false, true]) test((continued ? 'Continued save' : 'First Jobs opening') + ' waits for both pure dependencies without modifying the workplace checkpoint', async () => {
  const options = {model:undefined, board:false};
  if (continued) options.record = clone(westComplete(releaseComplete(shift())).record);
  const b = boot(options), before = JSON.stringify(b.state.meta);
  b.root.TechOpsDayExperience.openBoard();
  assert.deepEqual(b.scripts.map(item => item.src.split('?')[0]).sort(), ['runtime_day_board.js','runtime_day_workplace_model.js']);
  const first = continued ? 'runtime_day_workplace_model.js' : 'runtime_day_board.js';
  const second = continued ? 'runtime_day_board.js' : 'runtime_day_workplace_model.js';
  loaded(b, first);
  await settle();
  assert.match(b.html(), /Opening the shift queue/);
  loaded(b, second);
  await settle();
  assert.match(b.html(), /Field service board/);
  assert.equal(b.state.dayInteraction, 'board');
  assert.equal(JSON.stringify(b.state.meta), before);
  if (continued) {
    assert.match(b.html(), /All three workflows verified/);
    assert.match(b.html(), /2 \/ 2 verified/);
  } else assert(!own(b.state.meta, 'workplace'));
});

test('Closing a pending board prevents late dependency loads from reopening it', async () => {
  const b = boot({model:undefined, board:false, record:westComplete(shift()).record});
  const before = JSON.stringify(b.state.meta);
  b.root.TechOpsDayExperience.openBoard();
  b.root.TechOpsDayExperience.exit();
  loaded(b, 'runtime_day_board.js'); loaded(b, 'runtime_day_workplace_model.js');
  await settle();
  assert.equal(b.state.inDialog, false);
  assert.equal(b.state.dayInteraction, null);
  assert.equal(b.html(), '');
  assert.equal(JSON.stringify(b.state.meta), before);
});

test('A failed model load offers retry without rendering unvalidated progress or changing the save', async () => {
  const b = boot({model:undefined, board:false, record:westComplete(shift()).record});
  const before = JSON.stringify(b.state.meta);
  b.root.TechOpsDayExperience.openBoard();
  loaded(b, 'runtime_day_board.js');
  b.scripts.find(script => script.src.startsWith('runtime_day_workplace_model.js?')).onerror();
  await settle();
  assert.match(b.html(), /queue could not open/);
  assert.doesNotMatch(b.html(), /All three workflows verified/);
  b.root.dialog.actions.find(action => action.t === 'Retry').f();
  loaded(b, 'runtime_day_workplace_model.js');
  await settle();
  assert.match(b.html(), /All three workflows verified/);
  assert.equal(JSON.stringify(b.state.meta), before);
  assert.equal(b.scripts.filter(script => script.src.startsWith('runtime_day_board.js?')).length, 1);
});

test('Replacing the active save or entering Night while loading cannot render a stale board', async () => {
  for (const replaceSave of [false, true]) {
    const b = boot({model:undefined, board:false});
    b.root.TechOpsDayExperience.openBoard();
    if (replaceSave) b.root.S = {...b.state, meta:{}};
    else b.state.nightMode = true;
    loaded(b, 'runtime_day_board.js'); loaded(b, 'runtime_day_workplace_model.js');
    await settle();
    assert.match(b.html(), /Opening the shift queue/);
    assert.doesNotMatch(b.html(), /class="dispatch"/);
  }
});

(async () => {
  for (const {name, run} of tests) {
    await run();
    console.log('PASS ' + name);
  }
  console.log(tests.length + ' Day service-board scenarios passed.');
})().catch(error => {console.error(error); process.exitCode = 1;});
