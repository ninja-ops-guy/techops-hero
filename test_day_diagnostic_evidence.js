'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const SHIPPING = 'shipping_cannot_print';
let passed = 0;
function test(name, run) { run(); passed++; console.log('PASS ' + name); }
function copy(value) { return JSON.parse(JSON.stringify(value)); }

function boot() {
  const entries = new Map();
  const storage = {
    getItem(key) { return entries.get(key) || null; },
    setItem(key, value) { entries.set(key, String(value)); }
  };
  const context = vm.createContext({console, localStorage: storage, setTimeout: null});
  for (const name of ['campaign_act1.js', 'campaign_act1_investigations.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, name), 'utf8'), context, {filename: name});
  }
  const C = context.TechOpsCampaign, I = context.TechOpsCampaignInvestigations;
  const state = C.createInitialState();
  C.assignTicket(state, SHIPPING, 'mike');
  C.assignTicket(state, 'plating_workstation_down', 'amit');
  C.assignTicket(state, 'impossible_access_event', 'mike');
  C.completeStandup(state);
  C.completeWorkstation(state, {feliciaVideoSkipped: true});
  return {C, I, state, storage};
}

function gather(b, ids) {
  for (const id of ids) b.I.recordEvidence(b.state, SHIPPING, id);
}

const scenarios = [
  {cause: 'driver_issue', observed: ['printer_self_test', 'queue_trace'], missing: 'compare_user'},
  {cause: 'spooler_queue', observed: ['printer_self_test', 'compare_user'], missing: 'queue_trace'},
  {cause: 'network_path', observed: ['compare_user', 'printer_self_test'], missing: 'queue_trace'}
];

for (const scenario of scenarios) {
  test(scenario.cause + ' remains available until its discriminating check is observed', () => {
    const b = boot();
    gather(b, scenario.observed);
    const before = JSON.stringify(b.state);
    const result = b.I.chooseHypothesis(b.state, SHIPPING, scenario.cause);
    assert.equal(result.correct, false);
    assert.equal(result.needsEvidence, true);
    assert.deepEqual(copy(result.missingEvidence), [scenario.missing]);
    assert.match(result.reason, /^Check .+ before ruling on this cause\.$/);
    assert.equal(JSON.stringify(b.state), before, 'An inconclusive check cannot change evidence, phase, history, tickets or progression');
    assert.deepEqual(copy(b.I.getRecord(b.state, SHIPPING).evidence), scenario.observed);
    assert.equal(b.state.tickets[SHIPPING], undefined);
  });

  test(scenario.cause + ' can be ruled out once and only after the missing check', () => {
    const b = boot();
    gather(b, scenario.observed);
    b.I.chooseHypothesis(b.state, SHIPPING, scenario.cause);
    b.I.recordEvidence(b.state, SHIPPING, scenario.missing);
    const result = b.I.chooseHypothesis(b.state, SHIPPING, scenario.cause);
    assert.equal(result.correct, false);
    assert.equal(result.needsEvidence, undefined);
    assert.deepEqual(copy(b.I.getRecord(b.state, SHIPPING).ruledOut), [scenario.cause]);
    assert.deepEqual(copy(b.I.getRecord(b.state, SHIPPING).evidence), [...scenario.observed, scenario.missing]);
    const after = JSON.stringify(b.state);
    b.I.chooseHypothesis(b.state, SHIPPING, scenario.cause);
    assert.equal(JSON.stringify(b.state), after, 'A repeated rejected hypothesis cannot add history or mutate the record');
    assert.equal(b.state.history.filter(item => item.type === 'investigation_hypothesis_rejected' && item.hypothesis === scenario.cause).length, 1);
    assert.equal(b.state.tickets[SHIPPING], undefined);
  });
}

test('network feedback cites the observed queue trace without inventing a successful comparison', () => {
  const b = boot();
  gather(b, ['printer_self_test', 'queue_trace']);
  const result = b.I.chooseHypothesis(b.state, SHIPPING, 'network_path');
  assert.equal(result.needsEvidence, undefined);
  assert.match(result.reason, /reaches the shared queue.*rejected at authorization/);
  assert.doesNotMatch(result.reason, /both users|another.*user|lead.*print/i);
  assert.ok(!b.I.getRecord(b.state, SHIPPING).evidence.includes('compare_user'));
});

test('Continue preserves the inconclusive check without manufacturing an observation or rejection', () => {
  const b = boot();
  gather(b, ['queue_trace', 'printer_self_test']);
  b.I.chooseHypothesis(b.state, SHIPPING, 'driver_issue');
  assert.notEqual(b.C.save(b.state, b.storage), false);
  const resumed = b.C.load(b.storage);
  const record = b.I.getRecord(resumed, SHIPPING);
  assert.deepEqual(copy(record.evidence), ['queue_trace', 'printer_self_test']);
  assert.deepEqual(copy(record.ruledOut), []);
  assert.equal(record.phase, 'gather');
  assert.equal(record.hypothesis, null);
  assert.equal(record.fixApplied, false);
  assert.equal(resumed.tickets[SHIPPING], undefined);
  const before = JSON.stringify(resumed);
  const result = b.I.chooseHypothesis(resumed, SHIPPING, 'driver_issue');
  assert.equal(result.needsEvidence, true);
  assert.equal(JSON.stringify(resumed), before);
});

test('diagnostic hardening retains the canonical repair and requester-verification authority', () => {
  const b = boot();
  gather(b, ['printer_self_test', 'queue_trace']);
  b.I.chooseHypothesis(b.state, SHIPPING, 'driver_issue');
  assert.throws(() => b.I.applyFix(b.state, SHIPPING), /Supported hypothesis/);
  const supported = b.I.chooseHypothesis(b.state, SHIPPING, 'permissions');
  assert.equal(supported.correct, true);
  assert.throws(() => b.I.verifyHumanOutcome(b.state, SHIPPING), /Technical check/);
  b.I.applyFix(b.state, SHIPPING);
  b.I.runTechnicalCheck(b.state, SHIPPING);
  assert.equal(b.state.tickets[SHIPPING], undefined);
  const original = b.C.resolveTicket;
  let calls = 0;
  b.C.resolveTicket = function (...args) { calls++; return original.apply(this, args); };
  const closed = b.I.verifyHumanOutcome(b.state, SHIPPING);
  assert.equal(calls, 1);
  assert.equal(closed.verification, 'strong');
  assert.equal(closed.humanOutcome, 'restored');
  assert.equal(b.state.tickets.plating_workstation_down, undefined);
  assert.equal(b.state.tickets.impossible_access_event, undefined);
});

test('unknown and one-observation diagnoses still fail closed', () => {
  const b = boot();
  gather(b, ['queue_trace']);
  const before = JSON.stringify(b.state);
  assert.throws(() => b.I.chooseHypothesis(b.state, SHIPPING, 'driver_issue'), /at least two/);
  assert.throws(() => b.I.chooseHypothesis(b.state, SHIPPING, 'invented'), /Unknown hypothesis/);
  assert.equal(JSON.stringify(b.state), before);
});

console.log('Day diagnostic evidence: ' + passed + ' tests passed');
