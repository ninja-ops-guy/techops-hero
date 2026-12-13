'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cases = require('./runtime_day_cases.js');
const investigations = require('./campaign_act1_investigations.js');
require('./runtime_day_doors.js');
const doors = globalThis.TechOpsDayDoors;

function rig(station, record, def, app) {
  const session = {surface: 'screen'};
  // The Day screen maps canonical hypothesis keys to the same list shape
  // as the optional devices before invoking the desktop.
  if (station.ticketId) def = {...def, hypotheses: Object.keys(def.hypotheses).map(id => ({id}))};
  const data = {def, record, canonical: !!station.ticketId};
  function input(action, value, commit = () => assert.fail('Desktop navigation must not change a case')) {
    doors.handle(action, value, station, data, session, commit);
  }
  input('doors-open', app);
  function view() {
    const before = JSON.stringify(record);
    const html = doors.view(station, data, session, '');
    assert.equal(JSON.stringify(record), before, 'Rendering cannot write evidence');
    return html;
  }
  return {input, view, session};
}

{
  const ticketId = 'shipping_cannot_print';
  const record = {evidence: [], ruledOut: []};
  const def = investigations.definition(ticketId);
  const {input, view, session} = rig({ticketId, id: 'shipping_workstation'}, record, def, 'print');
  const observe = (type, id) => {
    assert.equal(type, 'observe');
    record.evidence.push(id);
    return true;
  };
  input('doors-print', '', () => false);
  assert.match(view(), /No test jobs/);
  input('doors-print', '', observe);
  assert.match(view(), /authorization denied, printer not reached/);
  assert.match(view(), /data-result="pass"><\/i><i data-result="fail"><\/i><i data-result="skip"/);
  input('doors-user', 'lead');
  input('doors-print', '', observe);
  assert.match(view(), /authorized and delivered[\s\S]*authorization denied/);
  input('doors-user', 'clerk');
  input('doors-print');
  assert.match(view(), /day-latest[\s\S]*?Print Center · clerk job/);
  assert.equal(session.notice, def.evidence.find(e => e.id === 'queue_trace').text);
  assert.deepEqual(record.evidence, ['queue_trace','compare_user']);
  record.fixApplied = true;
  input('doors-user', 'lead');
  input('doors-print');
  input('doors-user', 'clerk');
  input('doors-print', '', type => {assert.equal(type, 'technical'); return true;});
  assert.match(view(), /Shipping clerk<\/span><span class="doors-path" role="img" aria-label="Job accepted, authorized and delivered/);
  assert.match(view(), /Removed · access denied/, 'A repair must not rewrite the earlier test trace');
}

{
  const caseId = 'printer_queue_blocked';
  const record = cases.create(caseId);
  const {view} = rig({caseId}, record, cases.definition(caseId), 'device');
  assert.equal(view().match(/>Unchecked</g).length, 3);
  cases.observe(record, 'queue_head', 'screen');
  assert.match(view(), /Queue head<\/dt><dd>Malformed/);
  assert.doesNotMatch(view(), />Authorized<|>Printed</);
  cases.observe(record, 'requester_access', 'screen');
  assert.match(view(), /Clerk access<\/dt><dd>Authorized/);
  cases.observe(record, 'printer_self_test', 'physical');
  cases.hypothesize(record, 'blocked_job');
  cases.authorize(record);
  cases.remediate(record);
  assert.match(view(), /Queue head<\/dt><dd>Retest/);
  cases.verifyTechnical(record);
  assert.match(view(), /Queue head<\/dt><dd>Advancing/);
  assert.equal(record.requesterVerified, false);
}

{
  const ticketId = 'plating_workstation_down';
  const record = {evidence: ['controller_reachability']};
  const {input, view} = rig({id: 'plating_workstation', ticketId}, record, investigations.definition(ticketId), 'link');
  assert.match(view(), /Controller<\/dt><dd>Reachable/);
  assert.match(view(), /Dependency<\/dt><dd>Unchecked/);
  assert.match(view(), /Disconnected/);
  input('doors-open', 'services');
  record.evidence.push('integration_service');
  assert.match(view(), /Dependency<\/dt><dd>Stopped/);
  input('doors-open', 'link');
  assert.match(view(), /Dependency<\/dt><dd>Stopped/);
  record.workaroundTestPassed = true;
  assert.match(view(), /Temporary reconnect/);
  assert.match(view(), /Manual start/);
  record.workaroundTestPassed = false;
  record.fixApplied = true;
  assert.match(view(), /Ready to test/);
  record.technicalCheckPassed = true;
  assert.match(view(), /Integration session<\/dt><dd>Connected/);
}

for (const name of ['doors-harbor','doors-apps']) {
  const path = 'assets/day/' + name + '.svg';
  assert.ok(fs.readFileSync('runtime_day_doors.css','utf8').includes(path));
  assert.match(fs.readFileSync(path,'utf8'), /<svg .*shape-rendering='crispEdges'/);
}
console.log('Doors diagnostics: job traces, observed queue status, service reachability and local artwork passed.');
