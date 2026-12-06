'use strict';

const assert = require('node:assert/strict');
const Campaign = require('./campaign_act1.js');
const Rescue = require('./campaign_low_quarter.js');
const {driver} = require('./test_campaign_low_quarter_mission.js');
require('./chorus_campaign_entry.js');
require('./campaign_low_quarter_runtime.js');

let bytes = null;
let active = null;
let writes = 0;
let failedWrites = false;
global.localStorage = {
  getItem(key) {
    if (key === 'techops:linked:active:v1') return active;
    assert.equal(key, Campaign.SAVE_KEY); return bytes;
  },
  setItem(key, value) {
    assert.equal(key, Campaign.SAVE_KEY);
    if (failedWrites) throw Error('storage full');
    bytes = value;
    writes++;
  }
};
const redirects = [];
global.location = {assign(url) { redirects.push(url); }};
global.S = {meta:{}};
let options;
global.dlg = (title, body, choices) => { options = choices; };
function choose(label) {
  const action = options.find(option => option.t === label);
  assert.ok(action, 'expected ' + label);
  action.f();
}

const entry = global.ChorusCampaignEntry;
assert.equal(entry.read(), null);
assert.equal(bytes, null);
const d = driver();
d.prepare('declined');
Campaign.save(d.state, global.localStorage);
assert.equal(entry.enter(), false);
function closed(state) {
  return Rescue.closeout(state, {rescue:state.lowQuarter.events.length, siege:state.lowQuarter.siege.events.length}, true);
}
Campaign.save(closed(d.state), global.localStorage);
assert.equal(entry.enter(), false, 'early permanent rescue closeout is not a beaten siege');

const hold = d.finish(true, true);
Campaign.save(hold, global.localStorage);
assert.equal(entry.enter(), false, 'the final hold precedes irreversible confirmation');
global.TechOpsLowQuarterRuntime.open();
choose('Review irreversible closeout');
const activeBytes = bytes;
failedWrites = true;
choose('Confirm permanent closeout');
failedWrites = false;
assert.equal(bytes, activeBytes);
assert.equal(redirects.length, 0);
global.TechOpsLowQuarterRuntime.open();
choose('Review irreversible closeout');
choose('Confirm permanent closeout');
assert.deepEqual(redirects, ['chorus-survival.html']);
const confirmed = Campaign.load(global.localStorage);
const writeCount = writes;
assert.equal(confirmed.lowQuarter.result.safe.length, 0);
assert.deepEqual(entry.read(), {
  runId:confirmed.lowQuarter.runId, ending:'shutdown',
  profileId:confirmed.history[0].at, outcome:confirmed.lowQuarter.result.outcome
});
const original = bytes;
global.TechOpsLowQuarterRuntime.open();
assert.equal(redirects.length, 1, 'returning to the board stays in the campaign');
choose('Continue Chorus survival');
assert.equal(redirects.length, 2);
global.S.meta._standaloneMode = true;
assert.equal(entry.enter(), false);
global.S.meta = {};
confirmed.lowQuarter.result.safe.push('unearned');
bytes = JSON.stringify(confirmed);
assert.equal(entry.read(), null, 'a mismatched stored outcome fails closed');
bytes = original;
confirmed.lowQuarter.result.safe.pop();
confirmed.lowQuarterMission.schema = 99;
bytes = JSON.stringify(confirmed);
assert.equal(entry.read(), null, 'unsupported future mission state is preserved');
const linked = JSON.parse(original);
linked.seeWorldLink = {profileId:'local-primary', runId:'example-run-123'};
bytes = JSON.stringify(linked);
assert.equal(entry.read(), null, 'orphaned linked campaign');
active = JSON.stringify({profileId:'local-primary', runId:'different-run-456'});
assert.equal(entry.read(), null, 'another playthrough was selected');
active = JSON.stringify(linked.seeWorldLink);
assert.equal(entry.read().profileId, 'local-primary/example-run-123');
linked.seeWorldLink = {};
bytes = JSON.stringify(linked);
active = '{}';
assert.equal(entry.read(), null, 'incomplete identities never own a survival session');
assert.equal(writes, writeCount);
console.log('PASS canonical siege closeout, partial rescue, legacy continuation, isolation, failed persistence and independent FPS ownership');
