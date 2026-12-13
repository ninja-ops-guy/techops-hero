/* Derived Day service impact, loaded with Workplace operations.
 * Read-only projections: campaign investigations, field cases and the workplace
 * model retain evidence, completion, persistence, time and reward authority. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TechOpsDayIncidents = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var FIELD_LABELS = Object.freeze({
    meet_room_audio: 'Room microphone service',
    meet_room_camera: 'Room camera service',
    teams_room_account: 'Room sign-in service'
  });
  var PRINT_OBSERVATIONS = Object.freeze({
    shipping: Object.freeze({
      printer_self_test: ['Printer self-test', 'Recorded self-test: the label printer produced a clean local page.'],
      queue_trace: ['Clerk job trace', 'Recorded job trace: the clerk’s job reached the shared queue and was removed at authorization.'],
      compare_user: ['Lead job comparison', 'Recorded comparison: the same label printed for the approved lead from the same workstation and queue.']
    }),
    finance: Object.freeze({
      printer_self_test: ['Printer self-test', 'Recorded self-test: the paper path was clear and the local page printed normally.'],
      queue_head: ['Queue head', 'Recorded queue inspection: one malformed batch held up the later jobs.'],
      requester_access: ['Job authorization', 'Recorded authorization: the clerk’s job passed authorization and remained queued.']
    })
  });

  function own(object, key) { return Object.prototype.hasOwnProperty.call(object, key); }
  function confirmed(record) {
    return !!record && record.phase === 'complete' && record.technicalVerified === true && record.requesterVerified === true;
  }
  function dependency(id, label, state, detail, target) {
    var item = {id: id, label: label, state: state, detail: detail};
    if (target) item.target = target;
    return item;
  }
  function fieldDetail(record) {
    if (confirmed(record)) return 'Requester confirmation of the repaired workflow is recorded.';
    if (record && record.technicalVerified) return 'The technical check passed; requester confirmation is still due.';
    var count = record && Array.isArray(record.evidence) ? record.evidence.length : 0;
    return count ? count + ' field observations recorded; the service call is still open.' : 'No field observations recorded yet.';
  }
  function roomCard(model, record, context, room) {
    var def = model.ROOMS[room.id], kit = record.assets.find(function (asset) { return asset.id === record.roomAssets[room.id]; });
    var kitReady = !!kit && kit.kind === def.assetKind && kit.status === 'assigned' && kit.assignee === def.assignee;
    var caseIds = [];
    def.checks.forEach(function (check) { check.blockedBy.forEach(function (id) { if (caseIds.indexOf(id) < 0) caseIds.push(id); }); });
    var fields = context.fieldCases || {}, unresolved = caseIds.filter(function (id) { return !confirmed(fields[id]); });
    var localTotal = def.checks.filter(function (check) { return check.id !== 'cross_office'; }).length;
    var localCount = room.checks.filter(function (id) { return id !== 'cross_office'; }).length;
    var crossOffice = room.checks.indexOf('cross_office') >= 0;
    var ready = kitReady && !unresolved.length && room.ready && crossOffice;
    var dependencies = [dependency('kit', 'Commissioned room kit', kitReady ? 'available' : 'blocked',
      kit.id + ' · ' + kit.status.replace(/_/g, ' ') + ' · ' + (kit.assignee || 'unassigned'), def.stationId)];
    caseIds.forEach(function (id) { dependencies.push(dependency(id, FIELD_LABELS[id] || id.replace(/_/g, ' '),
      confirmed(fields[id]) ? 'verified' : fields[id] && fields[id].technicalVerified ? 'requester_due' : 'open', fieldDetail(fields[id]), id)); });
    dependencies.push(dependency('local_checks', 'Local room checklist', localCount === localTotal ? 'verified' : 'pending',
      localCount + ' / ' + localTotal + ' local checks recorded for this shift.', def.stationId));
    dependencies.push(dependency('cross_office', 'Cross-office task confirmation', ready ? 'verified' : 'pending',
      ready ? def.partner + ' confirmed picture, two-way sound and shared content.' :
        'Confirm picture, two-way sound and shared content with ' + def.partner + ' after the local checks.', def.stationId));
    var detail = !kitReady ? 'Room service depends on restoring or commissioning its assigned hardware.' : unresolved.length ?
      'Open field service still blocks the room’s complete meeting test.' : ready ?
        'The assigned kit and all seven checks support today’s verified meeting service.' :
        'Field repairs are verified. The current kit still needs this shift’s complete room checklist.';
    return {kind: 'room', id: room.id, label: def.label, status: ready ? 'verified' : !kitReady || unresolved.length ? 'blocked' : 'verification_due',
      detail: detail, dependencies: dependencies, assetId: kit.id, awardRecordedToday: record.roomAwards[room.id] === context.day,
      routes: [{label: 'Visit room', target: def.stationId}]};
  }
  function remoteCard(request, context) {
    var def = request.definition, terminal = request.status === 'complete' || request.status === 'handed_off';
    var priorityClear = !Number.isFinite(context.urgentLocalPriority) || context.urgentLocalPriority >= request.priority;
    var resume = request.status === 'deferred' || request.status === 'escalated';
    var time = request.remainingMinutes + (resume ? 1 : 0), timeClear = context.clock + time <= 960;
    var status = request.status === 'complete' ? 'verified' : request.status === 'handed_off' ? 'handed_off' :
      resume ? request.status : !request.admission.allowed ? 'blocked' : request.technicalVerified ? 'requester_due' : 'open';
    var detail = request.status === 'complete' ? 'Technical and requester confirmations are recorded.' :
      request.status === 'handed_off' ? 'Receiving owner: ' + request.disposition.owner + '. Restored service remains unverified.' :
      request.technicalVerified ? 'The technical path works; the requester’s real task still needs confirmation. ' + request.admission.reason : request.admission.reason;
    if (resume) detail = !timeClear ? 'There is not enough shift time to resume and verify this request. Record a handoff.' :
      'Resume the retained session before taking the next support step. ' + detail;
    var observations = request.evidence.map(function (id) {
      var item = def.evidence.find(function (clue) { return clue.id === id; });
      return {id: item.id, label: item.label, text: item.text};
    });
    return {kind: 'remote', id: request.id, label: def.title, status: status, detail: detail, priority: request.priority,
      remainingMinutes: request.remainingMinutes, resumeMinutes: resume ? 1 : 0,
      admission: {allowed: request.admission.allowed, priority: request.admission.priority, reason: request.admission.reason},
      dependencies: [
        dependency('admission', 'Current support admission', terminal ? 'recorded' : request.admission.allowed ? 'available' : 'blocked', request.admission.reason),
        dependency('priority', 'Office and remote priority', terminal ? 'recorded' : priorityClear ? 'available' : 'blocked',
          'Remote priority ' + request.priority + (Number.isFinite(context.urgentLocalPriority) ? '; open office priority ' + context.urgentLocalPriority + '.' : '; no higher-priority office work is recorded.')),
        dependency('time', 'Time for support and verification', terminal ? 'recorded' : timeClear ? 'available' : 'blocked',
          time + ' minutes needed, including remaining verification' + (resume ? ' and one minute to resume.' : '.')),
        dependency('consent', 'Scoped requester consent', request.consent ? 'recorded' : 'pending',
          request.consent ? 'Requester consent is retained with this request.' : 'Obtain consent before collecting remote observations.'),
        dependency('evidence', 'Independent remote observations', observations.length === def.evidence.length ? 'recorded' : 'pending',
          observations.length + ' / ' + def.evidence.length + ' observations recorded.'),
        dependency('task', 'Requester task confirmation', request.requesterVerified ? 'verified' : request.status === 'handed_off' ? 'unverified' : 'pending',
          request.requesterVerified ? 'The requester confirmed the real task.' : 'Technical results and handoff records do not supply requester confirmation.')
      ], evidence: observations, routes: [{label: 'Open request', tab: 'request', selected: request.id}]};
  }
  function printingCard(kind, record, ticket) {
    record = record || {};
    var shipping = kind === 'shipping', catalog = PRINT_OBSERVATIONS[kind];
    var seen = Array.isArray(record.evidence) ? record.evidence : [];
    var evidence = seen.filter(function (id) { return own(catalog, id); }).map(function (id) { return {id: id, label: catalog[id][0], text: catalog[id][1]}; });
    var status = shipping && ticket ? ticket.status === 'resolved' && ticket.technicalResolution === true && ticket.verification === 'strong' && ticket.humanOutcome === 'restored' ? 'verified' :
      ticket.verification === 'partial' && ticket.humanOutcome === 'restored' ? 'reported_recovery' : ticket.humanOutcome === 'degraded' ? 'limited_service' : 'handoff_recorded' :
      !shipping && confirmed(record) ? 'verified' : record.phase === 'workaround_verify' ? 'limited_service_pending' :
        record.technicalCheckPassed || record.technicalVerified ? 'requester_due' : record.fixApplied ? 'technical_due' : evidence.length ? 'investigating' : 'evidence_needed';
    var details = {
      verified: 'The real requester task has been witnessed and confirmed.',
      reported_recovery: 'Recovery is reported with partial verification; the next-shift recheck remains due.',
      limited_service: 'The temporary workaround has limited-service confirmation; durable repair remains due.',
      handoff_recorded: 'A campaign handoff is recorded; it does not establish witnessed restoration.',
      limited_service_pending: 'The workaround still needs the requester’s limited-service check.',
      requester_due: 'The technical check passed; the real requester task remains unverified.',
      technical_due: 'The repair was applied; its technical path still needs verification.',
      investigating: 'Compare the recorded job path before selecting a repair.',
      evidence_needed: 'A print symptom is reported. Collect this device’s observations before diagnosing its cause.'
    };
    return {kind: 'printing', id: shipping ? 'shipping_cannot_print' : 'printer_queue_blocked', label: shipping ? 'Shipping labels' : 'Finance reconciliation packet',
      status: status, detail: details[status], evidence: evidence,
      dependencies: Object.keys(catalog).map(function (id) { return dependency(id, catalog[id][0], seen.indexOf(id) >= 0 ? 'recorded' : 'pending',
        seen.indexOf(id) >= 0 ? catalog[id][1] : 'Observation not yet collected.'); }),
      routes: shipping ? [{label: 'Inspect printer', target: 'shipping_printer'}, {label: 'Trace job', target: 'shipping_workstation'}] :
        [{label: 'Open Finance work order', target: 'printer_queue_blocked'}]};
  }
  function releaseCard(release) {
    var def = release.definition, seen = release.evidence;
    var observations = def.evidence.filter(function (item) { return seen.indexOf(item.id) >= 0; }).map(function (item) {
      return {id: item.id, label: item.label, text: item.text};
    });
    var status = release.phase === 'complete' ? 'verified' : release.technicalVerified ? 'requester_due' :
      release.fixApplied ? 'technical_due' : release.authorized ? 'repair_due' : release.hypothesis ? 'authorization_due' :
        observations.length ? 'investigating' : 'evidence_needed';
    var detail = release.phase === 'complete' ? 'Quality confirmed sign-off and Assembly confirmed the traveler, including its saved notes.' :
      release.assemblyStale ? 'The published copy is verified, but Assembly still has an older traveler open with unsaved notes. Preserve those notes before reopening.' :
      release.technicalVerified ? 'The published copy is verified. Quality and Assembly retain separate requester checks.' :
      release.fixApplied ? 'The approved change is recorded. Compare the published drawing with the approved copy before calling either team.' :
      'Quality and Assembly report a revision mismatch. Compare their recorded observations before changing the publication path.';
    var dependencies = def.evidence.map(function (item) {
      return dependency(item.id, item.label, seen.indexOf(item.id) >= 0 ? 'recorded' : 'pending',
        seen.indexOf(item.id) >= 0 ? item.text : 'Observation not yet collected.');
    });
    dependencies.push(dependency('authorization', 'Release owner approval', release.authorized ? 'recorded' : 'pending',
      release.authorized ? def.steps.release_authorize.text : 'The release owner must approve a diagnosed change.'));
    dependencies.push(dependency('technical', 'Published drawing check', release.technicalVerified ? 'verified' : 'pending',
      release.technicalVerified ? def.steps.release_technical.text : 'Compare the published copy with the approved drawing after the authorized change.'));
    dependencies.push(dependency('quality', 'Quality sign-off', release.qualityVerified ? 'verified' : 'pending',
      release.qualityVerified ? def.steps.release_quality.text : 'Quality must confirm its real sign-off task.'));
    dependencies.push(dependency('assembly', 'Assembly traveler and notes', release.assemblyVerified ? 'verified' : release.assemblyStale ? 'blocked' : 'pending',
      release.assemblyVerified ? def.steps.release_assembly.text : release.assemblyStale ? def.steps.release_assembly.stale :
        release.refreshed ? def.steps.release_refresh.text : 'Assembly must confirm its traveler while retaining its working notes.'));
    return {kind: 'release', id: 'drawing_release', label: 'DT-214 drawing release', status: status, detail: detail,
      dependencies: dependencies, evidence: observations,
      dependencyGroups: [{label: 'Publication observations', ids: ['network', 'source', 'queue', 'mirror']},
        {label: 'Approved change', ids: ['authorization', 'technical']}, {label: 'Separate requester tasks', ids: ['quality', 'assembly']}],
      routes: [{label: 'Review Drawings', tab: 'release'}]};
  }
  function westCard(model, record) {
    var state = model.westState(record.west || []), events = state.events;
    function has(id) { return events.indexOf(id) >= 0; }
    function observed(id, label) { return dependency(id, label, has(id) ? 'recorded' : 'pending',
      has(id) ? model.WEST[id].message : 'Observation not yet collected.'); }
    var status = state.complete ? 'verified' : has('test') ? 'requester_due' : state.fixed ? 'technical_due' :
      state.authorized ? 'repair_due' : has('link') ? 'field_due' : events.length ? 'investigating' : 'evidence_needed';
    var detail = state.complete ? 'Receiving confirmed six unique receipts, the label desk confirmed six matching labels, and Cedar confirmed the call.' :
      has('test') ? 'The shared path works in both directions. ' + state.verified + ' / 3 workflows are confirmed; the remaining callbacks still own service completion.' :
      state.fixed ? 'Carrier is back. The two-way path and all affected workflows still need verification.' :
      has('link') ? 'The recorded comparison points to a shared path. Inspect at the rack and obtain Network Ops approval before touching the lead.' :
      'Receiving reports an uncertain scan result. Gather the related service reports before choosing a cause or retrying work.';
    var dependencies = [observed('receive', 'Receiving report')];
    var groups = [{label: 'Reported impact', ids: ['receive']}];
    // The other callers and shared path become visible after the intake step,
    // matching the owning work order. No uncollected finding is copied here.
    if (has('receive')) {
      dependencies.push(observed('labels', 'Label desk report'), observed('call', 'Cedar room report'), observed('compare', 'Cross-wing comparison'));
      groups[0].ids.push('labels', 'call', 'compare');
    }
    if (has('compare')) {
      dependencies.push(observed('trace', 'Physical cable trace'), observed('inspect', 'Connector inspection'));
      dependencies.push(dependency('authorization', 'Network Ops approval', state.authorized ? 'recorded' : 'pending',
        state.authorized ? model.WEST.authorize.message : 'Inspect the physical path and obtain approval for a bounded change.'));
      dependencies.push(dependency('technical', 'Two-way path check', has('test') ? 'verified' : 'pending',
        has('test') ? model.WEST.test.message : 'Carrier alone does not confirm traffic in both directions.'));
      groups.push({label: 'Physical change and path', ids: ['trace', 'inspect', 'authorization', 'technical']});
      ['meeting', 'scan', 'print'].forEach(function (id) {
        var labels = {meeting: 'Cedar meeting', scan: 'Receiving count', print: 'Matching carton labels'};
        dependencies.push(dependency(id, labels[id], has(id) ? 'verified' : 'pending', has(id) ? model.WEST[id].message :
          id === 'scan' && has('sync') ? model.WEST[has('reconcile') ? 'reconcile' : 'sync'].message : 'Requester confirmation is still due.'));
      });
      groups.push({label: 'Separate requester tasks', ids: ['meeting', 'scan', 'print']});
    }
    var evidenceIds = ['receive', 'labels', 'call', 'compare', 'trace', 'inspect', 'sync'];
    var observations = events.filter(function (id) { return evidenceIds.indexOf(id) >= 0; }).map(function (id) {
      return {id: id, label: model.WEST[id].label, text: model.WEST[id].message};
    });
    return {kind: 'west', id: 'west_inc307', label: 'West Wing · INC-307', status: status, detail: detail,
      dependencies: dependencies, dependencyGroups: groups, evidence: observations,
      routes: [{label: 'Review West Wing', tab: 'west'}]};
  }
  function summarize(model, record, context, campaign) {
    if (!model || typeof model.summary !== 'function') throw new Error('The workplace model is required for service impact.');
    if (!context || !Number.isInteger(context.day) || context.day < record.day || !Number.isFinite(context.clock)) throw new Error('A current shift context is required for service impact.');
    var data = model.summary(record, context), state = campaign || {}, fields = context.fieldCases || {};
    var shipping = state.investigations && state.investigations.shipping_cannot_print;
    var finance = fields.printer_queue_blocked;
    var rooms = data.rooms.map(function (room) { return roomCard(model, record, context, room); });
    var remote = data.remote.map(function (request) { return remoteCard(request, context); });
    var printing = [printingCard('shipping', shipping, state.tickets && state.tickets.shipping_cannot_print), printingCard('finance', finance)];
    var linked = [releaseCard(data.release), westCard(model, record)];
    var contrast = shipping && Array.isArray(shipping.evidence) && shipping.evidence.indexOf('queue_trace') >= 0 && finance && Array.isArray(finance.evidence) &&
      finance.evidence.indexOf('queue_head') >= 0 && finance.evidence.indexOf('requester_access') >= 0;
    return {rooms: rooms, remote: remote, printing: printing, linked: linked, cards: rooms.concat(printing, linked, remote),
      printComparison: contrast ? 'The recorded job paths differ: Shipping stopped at authorization; Finance passed authorization and waited behind a blocked batch. Each incident retains its own repair and requester verification.' :
        'Similar print symptoms do not establish a shared cause. Compare each job’s collected observations.'};
  }
  return Object.freeze({VERSION: 1, summarize: summarize});
});
