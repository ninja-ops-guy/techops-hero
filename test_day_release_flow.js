'use strict';
const assert = require('node:assert/strict');
const model = require('./runtime_day_workplace_model.js');
const clone = value => JSON.parse(JSON.stringify(value));
let scenarios = 0;
function test(name, run) {
  run();
  console.log('PASS ' + name);
  scenarios++;
}

function shift() {
  const s = {
    record: model.create(1),
    context: { day: 1, clock: 510, budget: 80, atDesk: false },
    xp: 0, rep: 0
  };
  s.act = (action, payload = {}) => {
    const result = model.apply(s.record, action, { expectedRevision: s.record.revision, ...payload }, s.context);
    s.context.clock += result.minutes;
    s.context.budget -= result.cost;
    s.xp += result.xp;
    s.rep += result.rep;
    return result;
  };
  s.reject = (action, payload, reason) => {
    const before = clone(s);
    assert.throws(() => s.act(action, payload), reason);
    assert.deepEqual(clone(s), before, 'rejection changed checkpoint, time or rewards');
  };
  s.repeat = (action, payload) => {
    const before = clone(s);
    const result = s.act(action, payload);
    assert.equal(result.changed, false);
    assert.deepEqual(clone(s), before, 'replay changed checkpoint, time or rewards');
  };
  s.observe = (order = ['source','mirror','network','queue']) => {
    for (const evidenceId of order) s.act('release_observe', { evidenceId });
  };
  s.publish = () => {
    s.act('release_hypothesis', { hypothesisId:'publisher' });
    s.act('release_authorize');
    s.context.atDesk = true;
    s.act('release_repair');
    s.context.atDesk = false;
    s.act('release_technical');
  };
  return s;
}

test('Existing saves gain no progress from opening the board', () => {
  const s = shift();
  delete s.record.release;
  const original = clone(s.record);
  const view = model.summary(s.record, s.context).release;
  assert.equal(view.phase, 'inspect');
  assert.equal(view.definition, model.RELEASE);
  assert(Object.isFrozen(view.definition.steps.release_assembly));
  view.evidence.push('source');
  assert.deepEqual(model.summary(s.record, s.context).release.evidence, []);
  s.reject('release_technical', {}, /Resume/);
  assert.deepEqual(s.record, original);
  s.act('release_observe', { evidenceId:'source' });
  assert.deepEqual(s.record.release.evidence, ['source']);
  const current = model.summary(s.record, s.context).release;
  current.evidence.pop();
  assert.deepEqual(s.record.release.evidence, ['source']);
});

test('Distinct evidence supports a shared diagnosis, wrong guesses take time just once', () => {
  const s = shift();
  s.reject('release_observe', { evidenceId:'__proto__' }, /Unknown drawing/);
  s.reject('release_complete', {}, /Unknown workplace/);
  s.observe(['mirror','source','queue']);
  s.repeat('release_observe', { evidenceId:'mirror' });
  s.reject('release_hypothesis', { hypothesisId:'publisher' }, /four observations/);
  s.reject('release_authorize', {}, /Identify/);
  s.reject('release_observe', { evidenceId:'network', expectedRevision:1 }, /stale/);
  s.observe(['network']);
  assert.equal(s.record.release.phase, 'diagnose');
  s.reject('release_hypothesis', { hypothesisId:'unknown' }, /Unknown drawing/);
  for (const hypothesisId of ['cache', 'approval']) {
    const wrong = s.act('release_hypothesis', { hypothesisId });
    assert.equal(wrong.minutes, 2);
    assert.equal(s.record.release.phase, 'diagnose');
    assert.equal(s.record.release.hypothesis, null);
    s.repeat('release_hypothesis', { hypothesisId });
  }
  assert.deepEqual(s.record.release.ruledOut, ['cache','approval']);
  assert.equal(s.context.clock, 522);
  s.act('release_hypothesis', { hypothesisId:'publisher' });
  assert.equal(s.record.release.phase, 'authorize');
  s.repeat('release_hypothesis', { hypothesisId:'publisher' });
  s.reject('release_repair', {}, /approval/);
  s.act('release_authorize');
  s.repeat('release_authorize');
  assert.equal(s.record.release.phase, 'repair');
  s.reject('release_repair', { atDesk:true }, /workstation/);
  s.context.atDesk = 'true';
  s.reject('release_repair', {}, /workstation/);
  s.context.atDesk = true;
  s.act('release_repair');
  s.repeat('release_repair');
  assert.equal(s.record.release.phase, 'technical');
  s.reject('release_quality', {}, /Verify the published/);
  s.reject('release_assembly', {}, /Verify the published/);
  s.act('release_technical');
  s.repeat('release_technical');
  assert.equal(s.record.release.phase, 'requester');
  assert.equal(s.record.release.qualityVerified, false);
  assert.equal(s.record.release.assemblyVerified, false);
  assert.equal(s.xp, 0);
});

test('Every evidence order and callback order preserves two separate confirmations and one award', () => {
  function permutations(items) {
    return items.length ? items.flatMap(id => permutations(items.filter(x => x !== id)).map(rest => [id, ...rest])) : [[]];
  }
  for (const order of permutations(['network','queue','source','mirror'])) {
    for (let qualityIndex = 0; qualityIndex < 4; qualityIndex++) {
      const s = shift(), original = clone(s.record);
      s.observe(order);
      s.publish();
      s.reject('release_refresh', {}, /traveler/);
      const actions = ['release_assembly','release_refresh','release_assembly'];
      actions.splice(qualityIndex, 0, 'release_quality');
      for (const [index, action] of actions.entries()) {
        const result = s.act(action);
        const incident = s.record.release;
        if (action === 'release_assembly' && !incident.refreshed) {
          assert.equal(incident.assemblyStale, true);
          assert.equal(incident.assemblyVerified, false);
          assert.match(result.message, /unsaved notes/);
        }
        if (action === 'release_refresh') {
          assert.equal(incident.refreshed, true);
          assert.equal(incident.assemblyStale, false);
          assert.equal(incident.assemblyVerified, false, 'reopening is not verification');
        }
        assert.equal(incident.phase, index === 3 ? 'complete' : 'requester');
        assert.equal(s.xp, index === 3 ? 25 : 0);
        assert.equal(s.rep, index === 3 ? 1 : 0);
        s.record = clone(s.record);
        s.repeat(action);
      }
      const done = model.summary(s.record, s.context).release;
      assert(done.qualityVerified && done.assemblyVerified);
      assert.equal(done.completedDay, 1);
      assert.equal(s.context.clock, 536);
      assert.equal(s.context.budget, 80);
      assert.equal(s.record.ledger.length, 12);
      assert.match(s.record.ledger.at(-1).message, /Both teams/);
      for (const key of ['assets','remote','rooms','stats','fieldAwards']) assert.deepEqual(s.record[key], original[key]);
    }
  }
});

test('An interrupted callback can resume next shift without rewriting the earlier verification', () => {
  const s = shift();
  s.observe();
  s.publish();
  s.act('release_quality');
  s.act('release_assembly');
  s.context.clock = 959;
  s.reject('release_refresh', {}, /not enough shift time/);
  s.record = clone(s.record);
  s.context.day = 2;
  s.context.clock = 510;
  s.repeat('release_quality');
  s.act('release_refresh');
  s.act('release_assembly');
  assert.equal(s.record.release.completedDay, 2);
  assert.equal(s.context.clock, 514);
  s.repeat('release_quality');
  s.repeat('release_assembly');
  assert.equal(s.xp, 25);
});

test('Malformed evidence, contradictory publication flags and false closures fail closed', () => {
  const s = shift();
  function invalid(changes) {
    const bad = clone(s.record);
    Object.assign(bad.release, changes);
    assert.throws(() => model.validate(bad));
    assert.throws(() => model.summary(bad, s.context));
  }
  invalid({evidence:['queue','queue']});
  invalid({evidence:['fake']});
  invalid({ruledOut:['publisher']});
  invalid({hypothesis:'publisher'});
  invalid({authorized:true});
  invalid({phase:'requester',technicalVerified:true});
  invalid({assemblyStale:true});
  s.observe();
  s.publish();
  invalid({fixApplied:false});
  invalid({assemblyStale:true,refreshed:true});
  invalid({assemblyVerified:true});
  invalid({phase:'complete',completedDay:1});
  invalid({completedDay:1});
  s.act('release_quality');
  s.act('release_assembly');
  s.act('release_refresh');
  s.act('release_assembly');
  invalid({completedDay:2});
  invalid({qualityVerified:false});
  invalid({refreshed:false});
});

console.log('Day drawing release: PASS ('+scenarios+' scenarios including 96 investigation and callback orders)');
