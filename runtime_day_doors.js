/* Doors field desktop. Loaded on the first local screen visit. All ticket writes
 * go through the Day transaction owner; open windows and test jobs are ephemeral. */
(function (root) {
  'use strict';

  const tools = {
    order: ['Work Order', 'notes'],
    print: ['Print Center', 'print'],
    access: ['Queue Security', 'key'],
    services: ['Services', 'services'],
    link: ['Connection Test', 'link'],
    log: ['Badge Log', 'key']
  };
  // Each optional station exposes the tools actually attached to that device.
  // The case definition supplies its observations, consent and verification rules.
  const benches = {
    laptop_dock_link: ['Device Manager', 'display', 'USB-C dock', '', 'Rescan dock and test drawing share'],
    desktop_restart_window: ['Update Manager', 'services', 'Finance export host', 'Restart after saved export', 'Check saved export and restart status'],
    signage_player_session: ['Signage Player', 'display', 'Lobby player', 'Renew managed player session', 'Refresh live playlist'],
    printer_queue_blocked: ['Print Center', 'print', 'Finance batch queue', 'Remove the blocked job', 'Send the approved test page'],
    plc_hmi_dependency: ['HMI Services', 'services', 'Packaging HMI host', 'Start approved HMI dependency', 'Read fresh controller telemetry'],
    industrial_scanner_vlan: ['Network Settings', 'link', 'Traceability station port', 'Apply assigned port profile', 'Renew lease and test scan service'],
    access_point_poe: ['Port Monitor', 'link', 'Engineering AP uplink', '', 'Test link, power and controller join'],
    timeclock_time_sync: ['Time Settings', 'services', 'HR attendance terminal', 'Apply approved time source', 'Sync and test collector']
  };
  const paths = {
    print: 'M7 8V3h10v5 M7 16H4V9h16v7h-3 M7 13h10v8H7z M16 11h1',
    key: 'M14 10a5 5 0 1 0-4 4l2 2h3v3h4v-4l-5-5z M7 8h1',
    notes: 'M5 4h14v17H5z M8 8h8 M8 12h8 M8 16h5',
    services: 'M4 4h16v6H4z M4 14h16v6H4z M7 7h1 M7 17h1 M12 7h5 M12 17h5',
    link: 'M3 3h8v6H3z M13 15h8v6h-8z M7 9v8h6 M11 6h6v9',
    display: 'M3 3h18v13H3z M8 21h8 M12 16v5'
  };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  }
  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="' + paths[name] + '"/></svg>';
  }
  function button(label, action, value, attrs) {
    return '<button type="button" data-day-action="' + action + '"' +
      (value ? ' data-value="' + esc(value) + '"' : '') + (attrs || '') + '>' + label + '</button>';
  }
  const shippingId = 'shipping_cannot_print';
  function isPilot(station) {
    return station.ticketId === shippingId || station.caseId === 'printer_queue_blocked';
  }

  // Every entry is reached through the existing record's evidence IDs in collection order.
  // The body of each note comes from the original observation on its actual surface.
  const findings = {
    shipping: {
      printer_self_test: ['Printer self-test', 'The local self-test printed cleanly.'],
      queue_trace: ['Print Center · clerk job', 'The clerk’s label reached the queue and was denied at authorization.'],
      compare_user: ['Print Center · lead job', 'The same label printed for the lead on this workstation.']
    },
    finance: {
      printer_self_test: ['Printer self-test', 'The paper path is clear. The local test page printed.'],
      queue_head: ['Finance queue · job order', 'One malformed batch is at the head of the queue. Later jobs are waiting.'],
      requester_access: ['Finance queue · authorization', 'The clerk’s job passed authorization and is waiting in the queue.']
    }
  };

  function reason(station, record, guess, result) {
    const has = id => record.evidence.includes(id);
    if (result.needsEvidence) {
      if (station.ticketId === shippingId) return (result.missingEvidence || []).includes('compare_user') ? 'Compare the authorized lead’s print from this workstation before ruling on its driver.' : 'Follow the clerk’s label through Print Center to locate the failed step.';
      if (!has('printer_self_test')) return 'Inspect the printer itself to test whether it can produce a local page.';
      if (!has('requester_access')) return 'Read the clerk’s authorization result before deciding what held the job.';
      return 'Inspect the head of the queue to identify what is holding the packet.';
    }
    if (result.correct) return station.ticketId === shippingId ? 'The clerk’s label fails at authorization.' : 'The malformed batch holds up later jobs.';
    if (station.ticketId === shippingId) {
      if (has('queue_trace')) return 'The clerk’s job reached the queue and stopped at authorization. Compare that step with your explanation.';
      if (has('compare_user')) return 'The lead printed the same label on this workstation. Trace the clerk’s job to find where it stops.';
    } else if (guess === 'permissions') {
      return has('requester_access') ? 'The clerk’s job passed authorization and is waiting. Look at the jobs ahead of it.' :
        'The job order alone cannot establish who can print. Check job authorization.';
    } else if (guess === 'paper_jam') {
      return has('printer_self_test') ? 'The local test page came out clean. Inspect where the submitted jobs are waiting.' :
        'Check the paper path and run the local test page before ruling on a jam.';
    }
    return 'Run another check that separates these explanations.';
  }

  const shippingCauses = {
    driver_issue: 'Faulty printer driver',
    spooler_queue: 'Jobs stuck in the spooler',
    permissions: 'Clerk lacks Print access',
    network_path: 'Printer network path is down'
  };

  function evidenceView(station, data, session) {
    const {record, def} = data, shipping = station.ticketId === shippingId;
    const labels = shipping ? findings.shipping : findings.finance;
    const observations = record.evidence.flatMap(id => {
      const item = def.evidence.find(e => e.id === id);
      return item && labels[id] ? [{id, source: labels[id][0], summary: labels[id][1], raw: item.text, observation: true}] : [];
    });
    const log = observations.slice();
    function add(id, source, summary, raw) {
      log.push({id, source, summary, raw: raw || summary});
    }
    if (record.hypothesis) {
      const hypothesis = def.hypotheses.find(h => h.id === record.hypothesis);
      add('diagnosis', 'Work Order · supported cause', shipping && shippingCauses[record.hypothesis] || (hypothesis ? hypothesis.label : record.hypothesis));
    }
    if (record.authorized) add('authorized', 'Accounts payable clerk', 'The clerk confirmed ownership and can resend the batch.', def.authorization);
    if (record.workaroundTestPassed) add('workaround', 'Shipping lead', 'The urgent batch printed under the lead’s own account.');
    if (record.fixApplied) add('repair', shipping ? 'Queue Security' : 'Finance queue',
      shipping ? 'Approved group Print access restored. Session token refreshed.' : 'The identified job was removed. Its owner sent one clean copy.', def.remediation);
    if (record.technicalCheckPassed || record.technicalVerified) add('technical', shipping ? 'Print Center · clerk retest' : 'Finance queue · retest',
      shipping ? 'A new clerk job reached the printer.' : 'Later jobs advanced and one replacement packet printed.', shipping ? def.technicalCheck : undefined);
    if (data.complete) {
      const ticket = shipping && data.state.tickets[station.ticketId];
      add('handoff', 'Work Order · handoff', fullyRestored(ticket) ? def.requesterCheck :
        'Recorded outcome: ' + (ticket.humanOutcome || 'unrecorded') + ' · verification: ' + (ticket.verification || 'unrecorded'));
    }
    const history = log.map(n => '<li tabindex="-1" data-note-id="' + esc(n.id) + '"' +
      (n.observation ? ' class="day-evidence-item" data-evidence-id="' + esc(n.id) + '"' : '') +
      '><strong>' + esc(n.source) + '</strong> <span>' + esc(n.raw) + '</span></li>');
    const last = observations.find(n => n.raw === session.notice) || log[log.length - 1];
    const latest = last ? '<div class="day-latest day-observation"><strong>' +
      button(esc(last.source), 'case-source', last.id, ' title="Open the source in Case notes"') + '</strong><p>' + esc(last.summary) + '</p></div>' : '';
    const message = session.notice && !log.some(n => n.raw === session.notice || n.summary === session.notice) ?
      '<p class="doors-message" role="status" data-error="' + !!session.error + '">' + esc(session.notice) + '</p>' : '';
    return {latest, message, notes: '<details class="day-case-notes"><summary>Case notes</summary>' +
      (history.length ? '<ol>' + history.join('') + '</ol>' : '<p>No checks recorded yet.</p>') + '</details>'};
  }

  function fullyRestored(ticket) {
    return !ticket || (ticket.verification === 'strong' && ticket.humanOutcome === 'restored');
  }

  function openSource(box, id) {
    const notes = box.querySelector('.day-case-notes');
    const row = Array.from(notes.querySelectorAll('[data-note-id]')).find(node => node.dataset.noteId === id);
    if (row) {
      notes.open = true;
      row.focus();
      row.scrollIntoView({block:'nearest'});
    }
  }

  function pilotStep(station, data, session) {
    const shipping = station.ticketId === shippingId, rec = data.record;
    const screen = session.surface === 'screen', shippingPrinter = station.id === 'shipping_printer';
    const work = (label, action, app) => screen ? button(label, action, app) :
      shippingPrinter ? button('Walk to Shipping workstation', 'route', 'shipping_workstation') : button('02 · Open Doors', 'screen');
    const has = id => rec.evidence.includes(id);
    if (data.complete) {
      const ticket = shipping && data.state.tickets[station.ticketId];
      const partial = !fullyRestored(ticket);
      return [partial ? 'Handoff recorded' : 'Service restored. Task verified.', partial ?
        esc('Recorded outcome: ' + ticket.humanOutcome + ' · verification: ' + ticket.verification) : esc(data.def.requesterCheck)];
    }
    if (rec.phase === 'workaround_verify') return ['Can the urgent batch ship using the lead’s labels?',
      button('Return to requester to verify limited service', 'requester-route', station.ticketId)];
    if (rec.technicalCheckPassed || rec.technicalVerified) return [shipping ? 'Can the clerk use the actual customs label?' : 'Is the reconciliation packet complete?',
      shipping ? button('Return to requester for verification', 'requester-route', station.ticketId) :
        button('Ask the clerk to check the pages and reconciliation details', 'requester')];
    if (rec.fixApplied) return [shipping ? 'Will a test label print under the clerk’s account?' : 'Did the waiting jobs advance and one replacement packet print?',
      work('Open verification tool', 'doors-test-tool')];
    if (rec.hypothesis) {
      if (!shipping && !rec.authorized) return ['Does the clerk own the blocked batch and have a copy to resend?',
        button('Confirm ownership and permission with the clerk', 'authorize')];
      return [shipping ? 'How will you restore label printing?' : 'Which job has the clerk approved for replacement?',
        work('Open repair tool', 'doors-repair-tool') + (screen && shipping ?
          button('Have the lead print this batch · temporary workaround', 'workaround') : '')];
    }
    if (rec.evidence.length >= 2 && (screen || !shippingPrinter)) {
      const choices = data.def.hypotheses.filter(h => !rec.ruledOut.includes(h.id)).map(h => button(esc(shipping ? shippingCauses[h.id] || h.label : h.label), 'hypothesis', h.id)).join('');
      let another = '';
      if (!has('printer_self_test')) another = shipping ? button('Walk to label printer', 'route', 'shipping_printer') : screen ? button('Inspect equipment', 'physical') : '';
      if (data.def.evidence.some(e => e.surface === 'screen' && !has(e.id))) another += work('Check another clue', 'doors-open', shipping ? 'print' : 'device');
      return ['Which cause fits your observations?', choices + another];
    }
    if (shippingPrinter) return [has('printer_self_test') ? 'Where does the clerk’s label stop?' : 'Can the printer produce a local test page?',
      button('Walk to Shipping workstation', 'route', 'shipping_workstation')];
    const prompt = shipping ? has('queue_trace') ? 'What happens when the lead sends the same label?' : 'Where does the clerk’s label stop?' :
      !screen && !has('printer_self_test') ? 'Can the Finance printer produce a local page?' : 'What happened to the clerk’s print job?';
    return [prompt, work(shipping ? 'Trace a test label' : 'Inspect the Finance queue', 'doors-open', shipping ? 'print' : 'device')];
  }

  function pilotPanel(station, data, session, visual, canScreen) {
    const physical = session.surface === 'physical', shipping = station.ticketId === shippingId;
    const [question, actions] = pilotStep(station, data, session);
    const info = evidenceView(station, data, session), rec = data.record;
    const phase = data.complete ? 'Handoff' : rec.technicalVerified || rec.technicalCheckPassed || rec.fixApplied || rec.phase === 'workaround_verify' ? 'Verify' :
      rec.hypothesis ? 'Repair' : rec.evidence.length >= 2 ? 'Diagnose' : 'Observe';
    const questionHtml = '<small class="day-eyebrow">' + (shipping ? 'Shipping' : 'Finance') + ' · ' + phase + '</small><h3 class="day-question">' + esc(question) + '</h3>';
    const facts = info.latest || '<p class="day-pilot-report"><strong>' + (shipping ? 'Shipping clerk' : 'Accounts payable clerk') + '</strong> ' +
      (shipping ? '“My customs labels vanish. The cartons are waiting.”' : '“The printer says Ready, but my reconciliation packet hasn’t come out.”') + '</p>';
    const controls = '<div class="day-actions day-pilot-actions">' + actions + '</div>';
    if (!physical) return '<section class="day-pilot">' + questionHtml + facts + info.message + controls + info.notes + '</section>';
    const marks = [rec.evidence.length > 0, !!rec.hypothesis, !!rec.fixApplied, data.complete];
    const progress = '<ol class="day-progress">' + ['Observe','Diagnose','Repair','Verify'].map((name,i) => '<li data-done="' + marks[i] + '">' + name + '</li>').join('') + '</ol>';
    return '<section class="day-console day-pilot" aria-labelledby="day-device-title"><header class="day-console-header"><h2 id="day-device-title">' + esc(station.label) +
      '</h2>' + button('Return to floor','exit','',' class="day-close"') + '</header><nav class="day-stage-nav" aria-label="Device views">' +
      button('01 · Inspect equipment','physical','',' aria-pressed="true"') + (canScreen ? button('02 · Open Doors','screen') : '') +
      '</nav><div class="day-workspace"><main class="day-main">' + questionHtml + visual + '</main><aside class="day-evidence">' + facts + info.message +
      '<div class="day-actions day-pilot-actions">' + (canScreen && actions === button('02 · Open Doors','screen') ? '' : actions) + '</div>' +
      info.notes.replace('</details>', progress + '</details>') + '</aside></div></section>';
  }

  function apps(station) {
    if (station.id === 'security_workstation') return ['log'];
    if (station.id === 'shipping_workstation') return ['print', 'access', 'order'];
    if (station.id === 'plating_workstation') return ['services', 'link', 'order'];
    return ['device', 'order'];
  }
  function details(station, id) {
    return id === 'device' ? bench(station) || ['Device tools unavailable', 'services'] : tools[id];
  }
  function bench(station) {
    const added = root.TechOpsDayWorkplaceCases && root.TechOpsDayWorkplaceCases.BENCHES;
    const id = station.caseId, value = Object.prototype.hasOwnProperty.call(benches, id) ? benches[id] : added && Object.prototype.hasOwnProperty.call(added, id) ? added[id] : null;
    return Array.isArray(value) && value.length === 5 && value.every(x => typeof x === 'string') && Object.prototype.hasOwnProperty.call(paths, value[1]) ? value : null;
  }
  function state(session) {
    if (!session.doors) session.doors = { app: '', minimized: false, maximized: false, user: 'clerk', grant: '', startup: '', jobs: [] };
    return session.doors;
  }
  function rows(entries) {
    return '<dl class="doors-properties">' + entries.map(([key, value]) =>
      '<div><dt>' + esc(key) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>';
  }
  function choices(label, action, selected, entries) {
    return '<fieldset class="doors-choices"><legend>' + esc(label) + '</legend>' +
      entries.map(([id, title]) => button(esc(title), action, id, ' aria-pressed="' + (selected === id) + '"')).join('') + '</fieldset>';
  }
  function notice(session) {
    if (!session.notice) return '';
    return '<p class="doors-message" role="status" data-error="' + Boolean(session.error) + '">' + esc(session.notice) + '</p>';
  }
  function printApp(ui, record) {
    const jobs = ui.jobs.map(job => '<li><span>' + esc(job.user) + '</span><strong>' + esc(job.status) + '</strong></li>').join('');
    return rows([['Printer', 'SHIP-LBL02'], ['Document', 'Customs label · test copy']]) +
      choices('Test print identity', 'doors-user', ui.user, [['clerk', 'Shipping clerk'], ['lead', 'Authorized lead']]) +
      button('Send test label', 'doors-print', '', ' class="doors-primary"') +
      '<h3>Job history</h3>' + (jobs ? '<ol class="doors-jobs">' + jobs + '</ol>' : '<p>No test jobs in this session.</p>') +
      (record.fixApplied && !record.technicalCheckPassed ? '<p>Test the repaired path using the clerk’s identity.</p>' : '');
  }
  function accessApp(ui, record, complete) {
    if (!record.hypothesis && !complete) {
      return rows([['Queue', 'SHIP-LBL02'], ['Approved scope', 'Print']]) +
        '<p>Trace the affected job in Print Center before planning a change.</p>' + button('Trace a test label', 'doors-open', 'print');
    }
    const base = rows([['Queue', 'SHIP-LBL02'], ['Shipping lead', 'Print'], ['Shipping clerk', record.fixApplied ? 'Print' : 'No effective Print permission']]);
    if (record.fixApplied || complete) return base;
    return base + choices('Permission change', 'doors-grant', ui.grant, [
      ['print', 'Approved Shipping group · Print'], ['manage', 'Shipping clerk · Manage queue'], ['everyone', 'Everyone · Full control']
    ]) + button('Apply and refresh token', 'doors-apply', '', ' class="doors-primary"');
  }
  function servicesApp(ui, record, complete) {
    let html = rows([['Host', 'PLATING-WS07'], ['Service', 'Production Integration'], ['Dependency status', record.fixApplied ? 'Running' : record.evidence.includes('integration_service') ? 'Stopped' : 'Query required']]);
    if (record.fixApplied || complete) return html;
    html += button('Inspect dependency chain', 'observe', 'integration_service');
    return html + choices('Dependency startup', 'doors-startup', ui.startup, [['manual', 'Manual'], ['auto', 'Automatic']]) +
      button('Apply startup and start service', 'doors-apply', '', ' class="doors-primary"');
  }
  function connectionApp(record, complete) {
    let html = rows([['Source', 'PLATING-WS07'], ['Target', 'Line controller'], ['Integration session', record.technicalCheckPassed ? 'Connected' : record.fixApplied ? 'Ready to test' : 'Disconnected']]);
    if (complete || record.technicalCheckPassed) return html;
    if (record.fixApplied) return html + button('Reconnect and test session', 'technical', '', ' class="doors-primary"');
    return html + button('Check local sign-in', 'observe', 'local_login') + button('Ping line controller', 'observe', 'controller_reachability');
  }
  function deviceApp(station, data) {
    const config = bench(station);
    if (!config) return '<p role="alert">This device’s diagnostic tools are unavailable. Return to the field board and reopen its service call.</p>';
    const [, , device, repair, verify] = config;
    const rec = data.record, def = data.def;
    let html = rows([['Device', device], ['Service record', data.complete ? 'Closed' : rec.technicalVerified ? 'Awaiting requester' : rec.fixApplied ? 'Repair applied' : 'Under investigation']]);
    if (data.complete || rec.technicalVerified) return html + '<p>' + esc(def.technicalCheck) + '</p>';
    if (rec.fixApplied) return html + button(esc(verify), 'technical', '', ' class="doors-primary"');
    html += def.evidence.filter(e => e.surface === 'screen').map(e => button(esc(e.label), 'observe', e.id)).join('');
    if (rec.authorized && repair) html += button(esc(repair), 'repair', '', ' class="doors-primary"');
    return html;
  }
  function badgeApp() {
    return rows([['Log', 'Sector 04 / East door'], ['02:13', 'ACCESS GRANTED'], ['Source', 'Badge reader']]) +
      button('Review access event', 'doors-badge', '', ' class="doors-primary"');
  }
  function appBody(id, station, data, session, notes) {
    const ui = state(session);
    if (id === 'order') return isPilot(station) ? notes : notice(session) + notes;
    if (id === 'log') return badgeApp();
    const renderTool = {
      print: () => printApp(ui, data.record),
      access: () => accessApp(ui, data.record, data.complete),
      services: () => servicesApp(ui, data.record, data.complete),
      link: () => connectionApp(data.record, data.complete),
      device: () => deviceApp(station, data)
    };
    const tool = renderTool[id]();
    if (!isPilot(station)) return tool + notice(session);
    const info = evidenceView(station, data, session);
    let question = pilotStep(station, data, session)[0];
    if (id === 'print' && !data.record.hypothesis) {
      const tested = data.record.evidence;
      if (tested.includes('queue_trace') && tested.includes('compare_user')) question = 'What changes between the two print jobs?';
      else if (tested.includes('queue_trace')) question = 'Does this label print for the lead on the same workstation?';
      else question = 'Where does the clerk’s label stop?';
    }
    if (id === 'device' && !data.record.hypothesis) question = 'Where are the waiting Finance jobs held?';
    return '<section class="day-pilot"><h3 class="day-question">' + esc(question) + '</h3>' +
      tool + info.message + info.latest + info.notes + '</section>';
  }
  function nextSteps(id, station, data) {
    if (!data || id === 'order' || (!isPilot(station) && !data.record.evidence.length)) return '';
    let links = button('Open work order', 'doors-open', 'order');
    if (data.canonical && data.record.technicalCheckPassed && !data.complete) {
      links += button('Return to requester for verification', 'requester-route', station.ticketId);
    }
    return '<footer class="doors-next">' + links + '</footer>';
  }
  function view(station, data, session, notes) {
    const ui = state(session), list = apps(station), app = ui.app && details(station, ui.app);
    const visible = Boolean(app && !ui.minimized);
    const shortcuts = list.map(id => {
      const [label, art] = details(station, id);
      return button(icon(art) + '<span>' + esc(label) + '</span>', 'doors-open', id, ' class="doors-shortcut" aria-label="' + esc(label) + '"');
    }).join('');
    const window = visible ? '<section class="doors-window" aria-label="' + esc(app[0]) + '"><header><h2 tabindex="-1" data-doors-heading>' + icon(app[1]) + esc(app[0]) + '</h2><div>' +
      button('—', 'doors-min', '', ' aria-label="Minimize window"') +
      button(ui.maximized ? '❐' : '□', 'doors-max', '', ' aria-label="' + (ui.maximized ? 'Restore window size' : 'Maximize window') + '"') +
      button('×', 'doors-close', '', ' aria-label="Close window"') + '</div></header><div class="doors-pane">' +
      appBody(ui.app, station, data, session, notes) + nextSteps(ui.app, station, data) + '</div></section>' : '';
    const device = station.supportComputer ? station.supportComputer.label : station.label;
    const alert = !visible && data && !data.complete && !data.record.fixApplied && data.def.notifications[0];
    let notification = '';
    if (!visible && isPilot(station)) {
      const [question] = pilotStep(station, data, session);
      notification = '<aside class="doors-notification"><b>Work Order</b><p class="day-question">' + esc(question) + '</p></aside>';
    } else if (alert) {
      notification = '<aside class="doors-notification"><b>Doors notification</b><p>' + esc(alert) + '</p></aside>';
    }
    return '<section class="day-console doors-field" aria-label="Doors desktop" data-window="' + visible + '" data-max="' + (visible && ui.maximized) + '">' +
      '<header class="doors-host"><strong id="day-device-title">' + esc(device) + '</strong><nav aria-label="Workstation">' +
      (station.id === 'security_workstation' ? '' : button('Inspect equipment', 'physical')) + button('Return to floor', 'exit') + '</nav></header>' +
      '<div class="doors-workarea"><div class="doors-wallpaper" aria-hidden="true"><i></i><b>Doors</b><small>Workstation Edition</small></div>' +
      '<nav class="doors-shortcuts" aria-label="Installed applications">' + shortcuts + '</nav>' + notification + window + '</div>' +
      '<footer class="doors-bar">' + button('<i class="doors-mark" aria-hidden="true"></i> Doors', 'doors-home', '', ' aria-label="Show desktop"') +
      (app ? button(esc(app[0]), 'doors-task', '', ' aria-label="' + (ui.minimized ? 'Restore ' : 'Minimize ') + esc(app[0]) + '" aria-pressed="' + visible + '"') : '') +
      '<span>LOCAL SESSION</span></footer></section>';
  }
  // Navigation changes this session only. The transaction callback owns durable
  // evidence, save failures, operator holds and independent requester closure.
  function handle(action, value, station, data, session, commit, reviewBadge) {
    const ui = state(session);
    function feedback(message, error) {
      session.notice = message;
      session.error = Boolean(error);
    }
    function open(id) {
      if (!apps(station).includes(id)) return;
      ui.app = id;
      ui.minimized = false;
      ui.maximized = false;
      feedback('');
    }
    function sendLabel() {
      const clerk = ui.user === 'clerk', record = data.record;
      const passed = !clerk || record.fixApplied;
      // A post-repair lead print never verifies the clerk's path. Reprints can
      // still appear in the spooler without changing an already recorded case.
      const evidence = clerk ? 'queue_trace' : 'compare_user';
      if (clerk && record.fixApplied && !record.technicalCheckPassed && !data.complete) {
        if (!commit('technical')) return;
      } else if (!record.fixApplied && !data.complete && !record.evidence.includes(evidence)) {
        if (!commit('observe', evidence)) return;
      }
      ui.jobs.unshift({ user: clerk ? 'Shipping clerk' : 'Authorized lead', status: passed ? 'Delivered to SHIP-LBL02' : 'Removed · access denied' });
      ui.jobs.length = Math.min(ui.jobs.length, 6);
      feedback('');
    }
    switch (action) {
      case 'doors-open': open(value); break;
      case 'doors-repair-tool': open(station.id === 'shipping_workstation' ? 'access' : station.id === 'plating_workstation' ? 'services' : 'device'); break;
      case 'doors-test-tool': open(station.id === 'shipping_workstation' ? 'print' : station.id === 'plating_workstation' ? 'link' : 'device'); break;
      case 'doors-min':
      case 'doors-home': ui.minimized = true; break;
      case 'doors-task': ui.minimized = !ui.minimized; break;
      case 'doors-max': ui.maximized = !ui.maximized; break;
      case 'doors-close': ui.app = ''; ui.minimized = false; ui.maximized = false; feedback(''); break;
      case 'doors-user': ui.user = value; break;
      case 'doors-grant': ui.grant = value; break;
      case 'doors-startup': ui.startup = value; break;
      case 'doors-badge': reviewBadge(); break;
      case 'doors-print': sendLabel(); break;
      case 'doors-apply':
        if (ui.app === 'access' && ui.grant !== 'print') {
          feedback('The work order authorizes Print through the approved Shipping group. Select that scope to apply the change.', true);
        } else if (ui.app === 'services' && ui.startup !== 'auto') {
          feedback('The dependency must come back after a reboot. Select its persistent startup setting.', true);
        } else if (!data.record.hypothesis) {
          feedback('Record the supported cause in Work Order before changing this machine.', true);
        } else {
          commit('repair');
        }
        break;
    }
  }
  root.TechOpsDayDoors = { view, handle, pilotPanel, reason, openSource };
})(globalThis);
