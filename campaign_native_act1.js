/* TechOps Hero - native Act I campaign integration.
 * Canonical Day 1 world + first-person workstation flow.
 * Story authority remains campaign_act1.js; this module only presents/bridges it.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TechOpsCampaignNativeAct1 = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var DEFAULT_ASSET_BASE = "assets/campaign/";
  var WORKSTATION_TABS = ["QUEUE", "TEAMS", "ALERTS", "COMPANY", "MUSIC"];
  var musicViewSerial = 0;

  var NATIVE_ASSET_BINDINGS = {
    standup: ["ui.standup.board", "ui.standup.ticket_card", "ui.standup.owner_badge"],
    workstation: ["workstation.felicia.video_frame", "workstation.orpheus.glitch_frame", "workstation.corporate_aircraft_panel"],
    shipping: ["shipping.dock_background", "shipping.clerk.idle", "shipping.label_printer", "shipping.printed_label_success"],
    plating: ["plating.line_background", "plating.operator.idle", "plating.workstation_cracked", "plating.line_stopped_display"],
    access: ["ui.standup.owner_badge"]
  };

  var CONTACTS = {
    standup: { id: "campaign_standup", name: "STANDUP BOARD", face: "BOARD", assetSlot: "ui.standup.board", fallback: { x: 34, y: 12 } },
    shipping: { id: "campaign_shipping", ticketId: "shipping_cannot_print", name: "SHIPPING CLERK", dept: "Shipping", face: "SHIP", biome: "factory", assetSlot: "shipping.clerk.idle", backgroundAssetSlot: "shipping.dock_background", fallback: { x: 8, y: 26 } },
    plating: { id: "campaign_plating", ticketId: "plating_workstation_down", name: "PLATING OPERATOR", dept: "Manufacturing", face: "LINE", biome: "factory", assetSlot: "plating.operator.idle", backgroundAssetSlot: "plating.line_background", fallback: { x: 18, y: 26 } },
    access: { id: "campaign_access", ticketId: "impossible_access_event", name: "SECURITY OPS", dept: "Security", face: "SEC", biome: "office", assetSlot: "ui.standup.owner_badge", fallback: { x: 38, y: 12 } }
  };

  var TICKET_COPY = {
    shipping_cannot_print: {
      title: "SHIPPING CANNOT PRINT",
      body: "The clerk does not have a printer issue. She has trucks waiting. The queue accepts jobs, then drops customs labels before they print.",
      verify: "The customs label prints and Shipping confirms the label is accurate.",
      assetContext: "shipping"
    },
    plating_workstation_down: {
      title: "PLATING WORKSTATION DOWN",
      body: "The operator is waiting to run the line. The workstation restarted overnight and never came back.",
      verify: "The operator completes a real production interaction and confirms the line can resume.",
      assetContext: "plating"
    },
    impossible_access_event: {
      title: "IMPOSSIBLE ACCESS EVENT",
      body: "Badge ID: M.OLIVEFIELD<br>Door: SECTOR04-EAST<br>Timestamp: 02:13<br>Controller ACK: VALID<br><br>Mike was not there.",
      verify: "The record is not closed as solved. It is documented as identity evidence.",
      assetContext: "access"
    }
  };

  function act1() {
    if (!root || !root.TechOpsCampaign) throw new Error("TechOpsCampaign is required");
    return root.TechOpsCampaign;
  }
  function runtime() { return root && root.TechOpsCampaignRuntime ? root.TechOpsCampaignRuntime : null; }
  function sector04() { return root && root.TechOpsSector04 ? root.TechOpsSector04 : null; }
  function sector04Runtime() { return root && root.TechOpsSector04Runtime ? root.TechOpsSector04Runtime : null; }
  function assetsApi() { return root && root.TechOpsCampaignAssets ? root.TechOpsCampaignAssets : null; }
  function storage() { return root && root.localStorage ? root.localStorage : null; }
  function loadState() { return act1().load(storage()); }
  function saveState(state) { act1().save(state, storage()); return state; }
  function gameState() { return root && root.S ? root.S : null; }
  function dayExperience() { return root && root.TechOpsDayExperience || null; }
  function requireDesk() { var experience = dayExperience(),gs=gameState();if(gs&&gs.room&&!(gs.room.id==="itdept"&&Math.abs(gs.room.x-.82)<=.06)){if(experience)experience.routeTo("mike_desk");return false;}return !experience || experience.requireDesk(); }
  function routeToDesk() { var experience = dayExperience(); return experience ? experience.routeTo("mike_desk") : openWorkstation(); }
  function deskRouteLabel() { return dayExperience() ? "Walk to Mike's workstation" : "Open workstation"; }
  function atContact(key) { var gs = gameState(), contact = gs && gs.meta && gs.meta.campaignAct1Native && gs.meta.campaignAct1Native[key]; return !!(gs && !gs.nightMode && !gs.room && isAdjacent({x:gs.px,y:gs.py},contact)); }
  function fieldTalk(ticketId) {
    var experience = dayExperience(); if (!experience) return false;
    var key = ticketId === "shipping_cannot_print" ? "shipping" : "plating";
    return atContact(key) ? experience.talk(ticketId) : experience.routeTo(key);
  }
  function hasGameFunction(name) { return root && typeof root[name] === "function"; }
  function callDialog(name, body, options) { musicViewSerial++; if (hasGameFunction("dlg")) { root.dlg(name, root.TechOpsDayDesktop ? "<div>"+body+"</div>" : body, options || []); if(dayExperience())dayExperience().workstationSkin(name); if(root.TechOpsDayDesktop)root.TechOpsDayDesktop.present(name,body,options||[]); return true; } return false; }
  function closeDialog() { musicViewSerial++; if (hasGameFunction("closeDlg")) root.closeDlg(); }
  function notify(message, ms) { if (hasGameFunction("toast")) root.toast(message, ms || 3600); }
  function isAdjacent(a, b) { if (!a || !b) return false; if (hasGameFunction("adjacent")) return root.adjacent(a, b); return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1; }

  function assetFilename(slotId) { var api = assetsApi(); return api && typeof api.slotFilename === "function" ? api.slotFilename(slotId) : slotId + ".png"; }
  function normalizeBasePath(basePath) { basePath = basePath || DEFAULT_ASSET_BASE; return basePath.charAt(basePath.length - 1) === "/" ? basePath : basePath + "/"; }
  function assetUrl(slotId, basePath) { return normalizeBasePath(basePath || (root && root.TECHOPS_CAMPAIGN_ASSET_BASE) || DEFAULT_ASSET_BASE) + assetFilename(slotId); }
  function assetsForContext(contextId) { return (NATIVE_ASSET_BINDINGS[contextId] || []).slice(); }
  function assetUrlsForContext(contextId, basePath) { return assetsForContext(contextId).map(function (slotId) { return { slot: slotId, url: assetUrl(slotId, basePath) }; }); }
  function setAssetContext(contextId) {
    var slots = assetsForContext(contextId);
    var context = { id: contextId, slots: slots, urls: slots.map(function (slotId) { return assetUrl(slotId); }) };
    if (root) root.__techopsCampaignNativeAct1Assets = context;
    return context;
  }

  function openTile(map, pos) { return !!(map && map[pos.y] && map[pos.y][pos.x] === 0); }
  function findSpot(map, contact, used) {
    var pos = null;
    var world = root.TechOpsDayWorld;
    if (contact.biome && world && typeof world.contactSpot === "function") pos = world.contactSpot(contact.fallback, contact.biome);
    if (!pos && contact.biome && typeof root.spotInBiome === "function") {
      try { pos = root.spotInBiome(map, contact.biome); } catch (e) { pos = null; }
    }
    if (!pos || !openTile(map, pos)) pos = { x: contact.fallback.x, y: contact.fallback.y };
    var key = pos.x + "," + pos.y;
    if (used[key] || !openTile(map, pos)) {
      var found = null;
      for (var radius=1;radius<Math.max(map.length,map[0].length)&&!found;radius++) {
        for (var dy=-radius;dy<=radius&&!found;dy++) for(var dx=-radius;dx<=radius;dx++) {
          var candidate={x:pos.x+dx,y:pos.y+dy};
          if(openTile(map,candidate)&&!used[candidate.x+","+candidate.y]){found=candidate;break;}
        }
      }
      if(!found) throw new Error("No free tile for campaign contact");
      pos=found;key=pos.x+","+pos.y;
    }
    used[key] = true;
    return pos;
  }
  function addContact(state, contact, pos) {
    if (!state.npcs) state.npcs = [];
    if (state.npcs.some(function (npc) { return npc.id === contact.id; })) return;
    state.npcs.push({ id: contact.id, name: contact.name, dept: contact.dept || "IT", face: contact.face, assetSlot: contact.assetSlot || null, backgroundAssetSlot: contact.backgroundAssetSlot || null, x: pos.x, y: pos.y, ambient: true, campaignAct1: contact.ticketId || contact.id });
  }
  function ensureWorld() {
    var state = gameState();
    if (!state || !state.map || (state.day !== 1 && state.day !== 2)) return false;
    var campaign = loadState();
    var nextShift = state.day === 2 && campaign.flags.tuesday_morning_reached;
    if ((state.day === 1 && campaign.flags.tuesday_morning_reached) || (state.day === 2 && !nextShift)) return false;
    if(nextShift)state.npcs=(state.npcs||[]).filter(function(npc){return npc.id!==CONTACTS.access.id;});
    var used = {}, native = {}, keys = nextShift ? ["standup","shipping","plating"] : Object.keys(CONTACTS);
    (state.npcs || []).forEach(function(npc){used[npc.x+","+npc.y]=true;});
    // Authored office people are rendered separately from state.npcs. Reserve
    // their tiles too, or a displaced contact can replace their interaction.
    var coworkers = typeof COWORKERS !== "undefined" && Array.isArray(COWORKERS) ? COWORKERS : [];
    var coworkerTiles = new Set(coworkers.map(function(npc){return npc.x+","+npc.y;}));
    coworkerTiles.forEach(function(tile){used[tile]=true;});
    keys.forEach(function (key) {
      var contact = CONTACTS[key], existing = (state.npcs || []).find(function(npc){return npc.id === contact.id;});
      var pos = existing && {x:existing.x,y:existing.y};
      if (!pos || coworkerTiles.has(pos.x+","+pos.y)) {
        pos = findSpot(state.map,contact,used);
        if (existing) { existing.x = pos.x; existing.y = pos.y; }
        else addContact(state,contact,pos);
      }
      native[key]=pos;
      if(key === "standup"){var board=state.npcs.find(function(npc){return npc.id === contact.id;});if(board)board.name=nextShift?"SHIFT HANDOFF":contact.name;}
    });
    native.sector04Door = state._nightObjs && state._nightObjs.door ? { x: state._nightObjs.door.x, y: state._nightObjs.door.y } : { x: 20, y: 28 };
    state.meta = state.meta || {};
    state.meta.campaignAct1Native = native;
    return true;
  }

  function withAssignedState() {
    var state = loadState();
    if (!state.flags.ticket_assignments_confirmed) {
      var rt = runtime();
      state = rt ? rt.confirmAssignments("firsthand") : state;
    }
    return state;
  }

  function openStandup(decisionOnly) {
    var experience=dayExperience(),game=gameState();
    if(!decisionOnly&&experience&&experience.standupScene&&!loadState().flags.standup_completed&&!(game&&game.meta&&game.meta.dayStandupIntroSeen===game.day))return experience.standupScene(function(){openStandup(true);});
    setAssetContext("standup");
    var state = loadState();
    if (state.flags.ticket_assignments_confirmed) {
      return callDialog("CAMPAIGN STANDUP", "Every active ticket has exactly one owner.<br><br>Shipping -> Mike<br>Plating -> Amit<br>Impossible Access -> " + (state.assignments.impossible_access_event === "security" ? "Security Ops" : "Mike"), [{ t: state.flags.day_work_unlocked ? "Back to work" : deskRouteLabel(), f: state.flags.day_work_unlocked ? closeDialog : routeToDesk }]);
    }
    return callDialog("MORNING STANDUP", "Three problems are waiting on the board. Before the team heads out, each one needs an owner.", [
      { t: "Assign queue: Mike investigates access", f: function () { var rt = runtime(); if (rt) rt.confirmAssignments("firsthand"); callDialog("OWNERSHIP CONFIRMED", "Shipping -> Mike<br>Plating -> Amit<br>Impossible Access -> Mike<br><br>Every problem belongs to someone before it can be solved.", [{ t: deskRouteLabel(), f: routeToDesk }]); } },
      { t: "Delegate Impossible Access to Security", f: function () { var rt = runtime(); if (rt) rt.confirmAssignments("delegated"); callDialog("OWNERSHIP CONFIRMED", "Shipping -> Mike<br>Plating -> Amit<br>Impossible Access -> Security Ops<br><br>Delegation changes perspective, not reality.", [{ t: deskRouteLabel(), f: routeToDesk }]); } },
      { t: "Back", f: closeDialog }
    ]);
  }

  function ensureWorkstationChecked(state) {
    if (!state.flags.workstation_checked) {
      act1().checkWorkstation(state);
      saveState(state);
    }
    return state;
  }

  function workstationStatus(state) {
    var flags = state.flags;
    var shift = "DAY SHIFT LOCKED";
    if (flags.day_work_unlocked) shift = "DAY SHIFT UNLOCKED";
    else if (flags.standup_completed && flags.workstation_checked && flags.red_in_mirror_heard && flags.felicia_video_watched) {
      shift = 'Ready to clock in. Open COMPANY and choose “CLOCK IN — START DAY SHIFT.”';
    }
    return [
      "STANDUP " + (state.flags.standup_completed ? "✓" : "—"),
      "WORKSTATION " + (state.flags.workstation_checked ? "✓" : "—"),
      "MUSIC " + (state.flags.red_in_mirror_heard ? "✓" : "—"),
      "COMPANY " + (state.flags.felicia_video_watched ? "✓" : "—"),
      shift
    ].join(" · ");
  }

  // Read-only views of canonical campaign records. Never create evidence, rewards,
  // ticket completions, or an independent memory save just by opening a screen.
  function casebookText(value) { return typeof value === "string" ? value.slice(0, 180) : ""; }
  function casebookEscape(value) {
    return (typeof value === "string" ? value : "").replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function casebookOwner(id) { var names = { mike: "Mike", amit: "Amit", security: "Security Ops" }; return Object.prototype.hasOwnProperty.call(names, id) ? names[id] : casebookText(id) || "UNASSIGNED"; }
  function badgeSources(state) {
    var fact = state && state.evidence && state.evidence.ghostIdentityEvidence;
    return fact && Array.isArray(fact.sources) ? fact.sources.filter(function (source) { return source && source.id === "badge_impossible_access"; }) : [];
  }
  function ticketRecord(state, ticketId) {
    if (!Object.prototype.hasOwnProperty.call(TICKET_COPY, ticketId)) throw new Error("Unknown casebook ticket");
    state = state || {};
    var template = act1().getTicketTemplate(ticketId), record = (state.tickets || {})[ticketId];
    var access = ticketId === "impossible_access_event", sources = access ? badgeSources(state) : [];
    var outcome = record && casebookText(record.humanOutcome) || "unrecorded";
    var summary = (state.humanOutcomes || {})[ticketId];
    var conflict = !!(record && summary && summary !== record.humanOutcome);
    var technical = !!(record && record.technicalResolution === true);
    var verification = record && casebookText(record.verification) || "unrecorded";
    var verified = !!(record && record.status === "resolved" && technical && verification === "strong" && outcome === "restored" && !conflict);
    var status = access ? (sources.length ? "DOCUMENTED / UNRESOLVED" : "AWAITING INVESTIGATION") :
      verified ? "VERIFIED / RESTORED" : record ? "FOLLOW-UP NEEDED" : "OPEN";
    var need = access ? "Security needs an accountable investigation of an access anomaly." : template.humanNeed;
    var symptom = access && !sources.length ? "No badge evidence has been documented in this record yet." : template.visibleSymptom;
    var next = access ? "Document the inconsistency; a valid identity record is not proof of physical presence." :
      verified ? "Retain the verified outcome for the next handoff." : template.verificationCondition;
    return {
      id: ticketId, title: TICKET_COPY[ticketId].title, requester: template.requester,
      humanNeed: need, symptom: symptom, status: status, needsAttention: access || !verified,
      assignedOwner: casebookOwner((state.assignments || {})[ticketId]),
      completionOwner: record ? casebookOwner(record.ownerId) : "Not recorded",
      technical: access ? "Not a solved ticket" : technical ? "Recorded" : "Not recorded",
      verification: access ? "Unresolved inconsistency" : verification,
      humanOutcome: access ? "Unresolved" : outcome, conflict: conflict, next: next,
      sources: sources.map(function (source) { return { perspective: casebookText(source.perspective) || "unrecorded", discoveredBy: casebookOwner(source.discoveredBy), at: casebookText(source.at) }; })
    };
  }
  function ticketHistory(state) {
    return Object.keys(TICKET_COPY).map(function (id) { return ticketRecord(state, id); });
  }
  function ticketFollowUp(state, ticketId) {
    var item = ticketRecord(state, ticketId), prefix = item.requester + ": ";
    var next = shiftRecord(state, ticketId);
    if (next && next.kind !== "carryover") return prefix + (next.phase === "complete" ? (next.kind === "stable" ? "The verified outcome carried forward. Thank you for checking the actual work." : "The next shift has now verified the real task. The new check is recorded separately from Day 1.") : next.kind === "recheck" ? "A next-shift check is due. Incomplete verification does not prove another failure." : next.kind === "reconcile" ? "The prior outcome records disagree. Please establish a new verified outcome without rewriting the old record." : "The previous closure left work degraded or unmet. The next shift needs a follow-up.");
    if (ticketId === "impossible_access_event") return prefix + (item.sources.length ?
      "The badge report is on file. We still have a contradiction, not a solved case." : "The access anomaly still needs documented investigation.");
    if (item.status === "OPEN") return prefix + (ticketId === "shipping_cannot_print" ?
      "The customs labels are still waiting. Please confirm the actual label, not just the queue." :
      "The line is waiting. A working desktop alone will not prove production can resume.");
    if (item.conflict) return prefix + "The closure and human-outcome records disagree. Please reconcile them before calling this restored.";
    if (item.status === "VERIFIED / RESTORED") return prefix + (ticketId === "shipping_cannot_print" ?
      "The customs label was confirmed accurate. That was the outcome we needed." :
      "The production interaction was confirmed. That was the outcome the line needed.");
    return prefix + "The closure records " + item.humanOutcome + " service with " + item.verification +
      " verification. Please follow up; a technical fix is not the same as getting our work back.";
  }
  function ticketEvents(state, ticketId) {
    ticketRecord(state, ticketId); // Reject unknown IDs before reading any history.
    var events = [];
    function add(at, text) { events.push({ at: casebookText(at), text: text, order: events.length }); }
    (Array.isArray(state.history) ? state.history : []).forEach(function (event) {
      if (event && event.type === "ticket_assigned" && event.ticketId === ticketId) add(event.at, "Assigned to " + casebookOwner(event.ownerId));
      if(event && event.ticketId === ticketId && event.type === "investigation_workaround_tested")add(event.at,"Temporary workaround tested; permanent repair still pending");
      if(event && event.ticketId === ticketId && event.type === "investigation_limited_service_verified")add(event.at,"Requester confirmed limited service; next-shift repair due");
      if(event && event.ticketId === ticketId && event.type === "investigation_reported_restoration")add(event.at,"Restoration reported; firsthand task verification deferred to a next-shift check");
    });
    if (ticketId === "impossible_access_event") {
      badgeSources(state).forEach(function (source) { add(source.at, "Badge report: " + (casebookText(source.perspective) || "unrecorded perspective") + "; source " + casebookOwner(source.discoveredBy)); });
    } else {
      (Array.isArray(state.verificationHistory) ? state.verificationHistory : []).forEach(function (event) {
        if (event && event.ticketId === ticketId) add(event.at, "Verification recorded: " + (casebookText(event.strength) || "unrecorded"));
      });
      var record = (state.tickets || {})[ticketId];
      if (record) add(record.completedAt, "Closure by " + casebookOwner(record.ownerId) + "; human outcome: " + (casebookText(record.humanOutcome) || "unrecorded"));
    }
    events.sort(function (a, b) {
      var ta = Date.parse(a.at), tb = Date.parse(b.at);
      if (!Number.isFinite(ta)) ta = Infinity;
      if (!Number.isFinite(tb)) tb = Infinity;
      return ta === tb ? a.order - b.order : ta - tb;
    });
    return { total: events.length, events: events.slice(-8).map(function (event) { return { at: event.at, text: event.text }; }) };
  }
  function readCasebook() {
    try { return loadState(); }
    catch (error) {
      callDialog("TICKET HISTORY UNAVAILABLE", "The saved campaign record could not be read. No progress was changed or replaced.", [{ t: "Close", f: closeDialog }]);
      return null;
    }
  }
  function openTicketHistory(filter) {
    var state = readCasebook(); if (!state) return false;
    setAssetContext("workstation");
    filter = filter === "attention" ? "attention" : "all";
    var records = ticketHistory(state).filter(function (item) { return filter !== "attention" || item.needsAttention; });
    var options = records.map(function (item) { return { t: item.title + " — " + item.status, f: function () { openTicketRecord(item.id, filter); } }; });
    options.push({ t: filter === "all" ? "Show needs attention" : "Show all records", f: function () { openTicketHistory(filter === "all" ? "attention" : "all"); } });
    if (act1().serviceGateComplete && act1().serviceGateComplete(state)) options.push({t:"After Hours — service-gate report",f:openServiceGateReport});
    options.push({ t: "Close history", f: closeDialog });
    return callDialog(dayExperience() && !dayExperience().desktopNearby() ? "CASEBOOK // TICKET HISTORY" : "WORKSTATION // TICKET HISTORY", "<b>DAY 1 CASEBOOK</b><br>" + (records.length ? "Choose a record to review ownership, verification, and the human outcome." : "No records in this view.") + "<br><br>This is recorded work, not a new investigation. Reading never changes evidence or completes a ticket.", options);
  }
  function openServiceGateReport() {
    var state = readCasebook(); if (!state) return false;
    var gate = state.encounters && state.encounters.serviceGate;
    if (!gate || !act1().serviceGateComplete(state)) return false;
    var body = gate.evidence.map(function (entry) { return casebookEscape(entry.text); }).join("<br><br>");
    return callDialog("CASEBOOK // AFTER HOURS", body, [{t:"Back to ticket history",f:function(){openTicketHistory();}}]);
  }
  function openTicketRecord(ticketId, filter) {
    var state = readCasebook(); if (!state) return false;
    var item = ticketRecord(state, ticketId), esc = casebookEscape;
    setAssetContext(TICKET_COPY[ticketId].assetContext);
    var body = "<b>" + esc(item.status) + "</b><br><br>" + esc(item.humanNeed) + "<br>Reported symptom: " + esc(item.symptom) +
      "<br><br>Assigned owner: " + esc(item.assignedOwner) + "<br>Completion owner: " + esc(item.completionOwner) +
      "<br>Technical resolution: " + esc(item.technical) + "<br>Verification: " + esc(item.verification) +
      "<br>Human outcome: " + esc(item.humanOutcome);
    if (item.conflict) body += "<br><b>Conflicting outcome records — follow-up required.</b>";
    if (item.sources.length) body += "<br>Recorded perspective: " + esc(item.sources[0].perspective) + " (" + esc(item.sources[0].discoveredBy) + ")";
    body += "<br><br><b>NEXT:</b> " + esc(item.next);
    return callDialog("CASEBOOK // " + item.title, body, (shiftRecord(state,ticketId) ? [{t:"Next-shift follow-up",f:function(){openWorkdayFollowup(ticketId);}}] : []).concat([
      { t: "Recorded events", f: function () { openTicketEvents(ticketId, filter); } },
      { t: "Back to history", f: function () { openTicketHistory(filter); } },
      { t: "Close record", f: closeDialog }
    ]));
  }
  function openTicketEvents(ticketId, filter) {
    var state = readCasebook(); if (!state) return false;
    var log = ticketEvents(state, ticketId), esc = casebookEscape;
    var body = log.events.map(function (event) {
      return esc(Number.isFinite(Date.parse(event.at)) ? event.at : "Time not recorded") + "<br>" + esc(event.text);
    }).join("<br><br>") || "No recorded events. Older saves are not backfilled with invented history.";
    if (log.total > 8) body = "Latest 8 of " + log.total + " recorded events.<br><br>" + body;
    return callDialog("CASEBOOK // RECORDED EVENTS", body, [{ t: "Back to record", f: function () { openTicketRecord(ticketId, filter); } }, { t: "Close", f: closeDialog }]);
  }
  function openTicketFollowUp(ticketId) {
    var state = readCasebook(); if (!state) return false;
    if (shiftRecord(state, ticketId)) return openWorkdayFollowup(ticketId);
    var item = ticketRecord(state, ticketId);
    return callDialog(item.title, casebookEscape(ticketFollowUp(state, ticketId)) + "<br><br>Recorded completion owner: " + casebookEscape(item.completionOwner) + "<br><b>" + casebookEscape(item.status) + "</b>", [
      { t: "Review ticket record", f: function () { openTicketRecord(ticketId); } },
      { t: "Back", f: closeDialog }
    ]);
  }

  function shiftRecord(state, ticketId) {
    if (!state.campaign || !state.flags || !state.flags.tuesday_morning_reached) return null;
    return act1().workdayHandoff(state).find(function (item) { return item.ticketId === ticketId; }) || null;
  }
  function shiftStatus(record) {
    return record.phase === "complete" ? (record.kind === "stable" ? "VERIFIED WORK CARRIED FORWARD" : "NEXT SHIFT VERIFIED") :
      record.kind === "carryover" ? "OPEN WORK CARRIED FORWARD" : record.kind === "restore" ? "SERVICE FOLLOW-UP" :
      record.kind === "reconcile" ? "RECONCILE OUTCOMES" : "VERIFICATION DUE";
  }
  function openWorkdayHandoff() {
    var state = readCasebook(); if (!state) return false;
    var onFloor = dayExperience() && !dayExperience().desktopNearby();
    setAssetContext(onFloor ? "standup" : "workstation");
    var records = act1().workdayHandoff(state);
    if (!records.length) return callDialog(onFloor ? "BOARD // SHIFT HANDOFF" : "WORKSTATION // SHIFT HANDOFF", "The next-shift handoff becomes available after the verified Tuesday transition.", [{t:onFloor?"Return to floor":"Back to desktop",f:onFloor?closeDialog:openWorkstation}]);
    var options = records.map(function (record) { return {t:TICKET_COPY[record.ticketId].title+" — "+shiftStatus(record),f:function(){openWorkdayFollowup(record.ticketId);}}; });
    options.push({t:"Review Day 1 casebook",f:function(){openTicketHistory();}});
    options.push({t:onFloor?"Return to floor":"Back to desktop",f:onFloor?closeDialog:openWorkstation});
    var pending = records.filter(function(record){return record.phase !== "complete";}).length;
    return callDialog(onFloor ? "BOARD // SHIFT HANDOFF" : "WORKSTATION // SHIFT HANDOFF", "<b>TUESDAY · "+pending+" FOLLOW-UP"+(pending === 1 ? "" : "S")+"</b><br><br>Verified work stays verified. Open work is not forgotten. A verification gap is not a proven recurrence.<br><br>New checks keep their own record; the original casebook stays intact.", options);
  }
  function requireFollowupLocation(ticketId, action, value) {
    var experience = dayExperience(); if (!experience) return true;
    var key = ticketId === "shipping_cannot_print" ? "shipping" : "plating";
    var needsRequester = action === "verify_requester" || action === "observe" && value === "requester";
    var station = key === "shipping" ? "shipping_workstation" : "plating_workstation";
    if(!(gameState()&&gameState().room)&&(needsRequester ? atContact(key) : root.TechOpsDayWorld && root.TechOpsDayWorld.at(station))) return true;
    experience.routeTo(needsRequester ? key : station);return false;
  }
  function commitWorkdayAction(ticketId, action, value) {
    if(!requireFollowupLocation(ticketId,action,value))return false;
    var state = readCasebook(); if (!state) return false;
    try {
      var record = act1().performWorkdayFollowup(state,ticketId,action,value);
      saveState(state);
      if (action === "observe") {
        var evidence = act1().followupDefinition(record).evidence.find(function(item){return item.id === value;});
        return callDialog("OBSERVATION // "+TICKET_COPY[ticketId].title,casebookEscape(evidence.text),[{t:"Continue follow-up",f:function(){openWorkdayFollowup(ticketId);}}]);
      }
      if (action === "hypothesis" && record.ruledOut.indexOf(value) >= 0) return callDialog("FOLLOW-UP // NOT SUPPORTED","The observations do not support that conclusion. A status indicator is not the requester's outcome, and incomplete verification does not prove a new failure.",[{t:"Review the evidence",f:function(){openWorkdayFollowup(ticketId);}}]);
      return openWorkdayFollowup(ticketId);
    } catch (_) {
      return callDialog("FOLLOW-UP // ACTION UNAVAILABLE","This step is no longer available, or the record could not be saved. Review the current record before continuing. No replacement save was created.",[{t:"Review current follow-up",f:function(){openWorkdayFollowup(ticketId);}},{t:"Close",f:closeDialog}]);
    }
  }
  function openWorkdayFollowup(ticketId, review) {
    var state = readCasebook(); if (!state) return false;
    var record = shiftRecord(state,ticketId); if (!record) return openTicketRecord(ticketId);
    setAssetContext(TICKET_COPY[ticketId].assetContext);
    var def = act1().followupDefinition(record), esc = casebookEscape, options = [];
    var body = "<b>"+shiftStatus(record)+"</b><br><br>"+esc(def.reason);
    if (record.phase === "complete") {
      if (record.result) body += record.result.fromCarryover ? "<br><br>The carried investigation is now complete. Recorded completion owner: "+esc(casebookOwner(record.result.ownerId))+". See the original record for its verification history." : "<br><br>Next-shift task: verified firsthand by "+esc(casebookOwner(record.result.ownerId))+". Human outcome: restored.";
      body += "<br><br>No repeat reward or duplicate closure is generated by revisiting this record.";
    } else if (record.kind === "carryover") {
      options.push({t:"Resume original investigation",f:function(){if(root.TechOpsCampaignInvestigations)root.TechOpsCampaignInvestigations.openInvestigation(ticketId);else callDialog("INVESTIGATION UNAVAILABLE","The investigation module has not loaded. The ticket has not been closed.",[{t:"Back",f:closeDialog}]);}});
    } else if (record.phase === "gather" || review) {
      body += "<br><br><b>RECORDED OBSERVATIONS</b><br>"+(record.evidence.map(function(id){var item=def.evidence.find(function(e){return e.id === id;});return item?esc(item.text):"";}).filter(Boolean).join("<br><br>") || "No new observations yet.");
      def.evidence.filter(function(item){return record.evidence.indexOf(item.id) < 0;}).forEach(function(item){options.push({t:item.label,f:function(){commitWorkdayAction(ticketId,"observe",item.id);}});});
      if (record.phase === "gather" && record.evidence.indexOf("requester") >= 0 && record.evidence.indexOf("technical") >= 0) {
        def.hypotheses.filter(function(item){return record.ruledOut.indexOf(item.id) < 0;}).forEach(function(item){options.push({t:item.label,f:function(){commitWorkdayAction(ticketId,"hypothesis",item.id);}});});
      }
      if (record.phase !== "gather") options.push({t:"Resume current step",f:function(){openWorkdayFollowup(ticketId);}});
    } else if (record.phase === "remediate") {
      body += "<br><br>"+esc(def.remediation);
      options.push({t:"Apply the supported remediation",f:function(){commitWorkdayAction(ticketId,"remediate");}});
    } else if (record.phase === "technical_check") {
      body += "<br><br>Test the changed path again. Applying a fix is not a technical pass.";
      options.push({t:"Run the technical recheck",f:function(){commitWorkdayAction(ticketId,"technical_check");}});
    } else if (record.phase === "human_verify") {
      body += "<br><br><b>TECHNICAL CHECK PASSED</b><br>"+esc(def.technicalCheck)+"<br><br>"+esc(def.humanVerification);
      options.push({t:"Requester performs and confirms the task",f:function(){commitWorkdayAction(ticketId,"verify_requester");}});
    }
    if (record.phase !== "gather" && record.phase !== "carryover" && record.phase !== "complete" && !review) options.push({t:"Review observations",f:function(){openWorkdayFollowup(ticketId,true);}});
    options.push({t:"Original Day 1 record",f:function(){openTicketRecord(ticketId);}});
    options.push({t:"Back to shift handoff",f:openWorkdayHandoff});
    options.push({t:"Return to work",f:closeDialog});
    return callDialog(def.title,body,options);
  }
  // Presentation may show the newly verified service without rewriting history.
  function currentServiceRecord(state, ticketId) {
    var item = ticketRecord(state,ticketId), record = shiftRecord(state,ticketId);
    if (record && record.phase === "complete" && record.result && record.result.verification === "strong" && record.result.humanOutcome === "restored") {
      item.status="VERIFIED / RESTORED"; item.humanOutcome="restored"; item.verification="strong"; item.technical="CONFIRMED"; item.needsAttention=false; item.conflict=false;
    }
    return item;
  }

  var QUEUE_STAGES = {
    briefing: "Awaiting briefing", inspect: "Inspection due", investigate: "Investigating",
    evidence: "Evidence review", diagnose: "Diagnosis due", coordinate: "Awaiting operator hold",
    repair: "Repair due", technical: "Technical check due",
    verify: "Requester verification due"
  };
  var QUEUE_NAMES = { shipping_cannot_print: "Shipping", plating_workstation_down: "Plating", impossible_access_event: "Security" };

  function dayQueue(state) {
    var world = root.TechOpsDayWorld, flags = state.flags || {}, unlocked = flags.day_work_unlocked;
    return Object.keys(TICKET_COPY).map(function (id) {
      var item = currentServiceRecord(state, id), access = id === "impossible_access_event";
      var investigation = (state.investigations || {})[id] || {};
      var objective = unlocked && world && world.ticketObjective && world.ticketObjective(id, state);
      var status = "Queued", tone = "pending", verification = "Requester task pending.", next = "Clock in at Mike’s desk to begin.", detail = "";
      if (unlocked) {
        status = objective && QUEUE_STAGES[objective.phase] || "Open";
        next = objective && objective.label || item.next;
        detail = objective && objective.detail || "";
        tone = "active";
      }
      if (investigation.technicalCheckPassed) verification = "Technical check passed. Requester task pending.";
      if (investigation.workaroundTestPassed) verification = "Workaround tested. Limited service awaits requester confirmation.";
      if (item.status === "VERIFIED / RESTORED") {
        status = "Verified / restored"; tone = "verified"; verification = "Requester task verified.";
      } else if (item.status === "FOLLOW-UP NEEDED") {
        if (flags.tuesday_morning_reached && objective) {
          var followup = shiftRecord(state, id);
          verification = followup && followup.technicalCheckPassed ? "Next-shift technical check passed. Requester task pending." : "Next-shift verification pending.";
        } else {
          status = "Follow-up needed"; tone = "attention";
          verification = item.conflict ? "The recorded outcomes disagree." : "Recorded verification was " + item.verification + ". Service was " + item.humanOutcome + ".";
        }
      }
      if (access) {
        verification = "Badge evidence pending review.";
        if (item.sources.length) {
          var source = item.sources[0];
          var sourceLabel = source.perspective.indexOf("delegated_") === 0 ? "Delegated badge report from " : "Badge report recorded by ";
          status = "Documented / unresolved"; tone = "attention";
          verification = sourceLabel + source.discoveredBy + ". Physical presence remains unverified.";
          detail = item.symptom;
        }
      }
      return { id: id, title: item.title, requester: item.requester, owner: item.assignedOwner, impact: item.humanNeed,
        status: status, tone: tone, verification: verification, nextAction: next, detail: detail,
        target: objective && objective.target || null };
    });
  }

  function markQueueRoute(id, target) {
    var state = readCasebook(); if (!state) return false;
    var experience = dayExperience();
    if (!experience || !requireDesk()) return false;
    var current = dayQueue(state).find(function (item) { return item.id === id; });
    if (state.flags.tuesday_morning_reached || !current || current.target !== target) return openWorkstationTab("QUEUE");
    return experience.routeTo(target);
  }

  function openDayQueue(state) {
    var esc = casebookEscape, experience = dayExperience(), options = [];
    var cards = dayQueue(state).map(function (item) {
      var route = item.target && experience;
      if (route) options.push({ t: "Mark " + QUEUE_NAMES[item.id] + " route", slot: item.id, f: function () { return markQueueRoute(item.id, item.target); } });
      return '<li class="doors-queue__card" data-tone="' + item.tone + '"><header><p class="doors-queue__status">' + esc(item.status) + '</p><h2>' + esc(item.title) + '</h2><p class="doors-queue__owner">' +
        esc(item.requester) + ' · Assigned to ' + esc(item.owner) + '</p></header><p class="doors-queue__impact">' + esc(item.impact) + '</p><dl>' +
        '<div><dt>Next action</dt><dd>' + esc(item.nextAction) + (item.detail ? '<span>' + esc(item.detail) + '</span>' : '') + '</dd></div>' +
        '<div><dt>Verification</dt><dd>' + esc(item.verification) + '</dd></div></dl>' +
        (route ? '<div class="doors-queue__route" data-os-action-slot="' + item.id + '"></div>' : '') + '</li>';
    });
    options.push({ t: "Review ticket history", f: function () { openTicketHistory(); } }, { t: "Back to desktop", f: openWorkstation });
    return callDialog("WORKSTATION // QUEUE", '<section class="doors-queue" aria-label="Day 1 service queue"><p class="doors-queue__clock"><span>Day 1</span><strong>' +
      (state.flags.day_work_unlocked ? "Ticket clocks running" : "Ticket clocks paused until clock-in") + '</strong></p><ul>' + cards.join("") + '</ul></section>', options);
  }

  function workstationOptions() {
    return WORKSTATION_TABS.map(function (tab) { return { t: tab, f: function () { openWorkstationTab(tab); } }; }).concat(root.TechOpsCombatAudio ? [{t:"Combat sound & captions",f:function(){root.TechOpsCombatAudio.openSettings(openWorkstation);}}] : []).concat([{ t: "Exit workstation", f: closeDialog }]);
  }

  function openWorkstation() {
    if (!requireDesk()) return false;
    setAssetContext("workstation");
    var state = loadState();
    if (!state.flags.ticket_assignments_confirmed) return openStandup();
    state = ensureWorkstationChecked(state);
    var experience = dayExperience();
    if (experience && typeof experience.clearRoute === "function") experience.clearRoute("mike_desk");
    return callDialog("MIKE // WORKSTATION", "The shift is waiting on the other side of the screen: tickets in the queue, messages from the team, and alerts that need a closer look.<br><br><b>" + workstationStatus(state) + "</b>", workstationOptions());
  }

  function openWorkstationTab(tab) {
    if (!requireDesk()) return false;
    setAssetContext("workstation");
    var state = ensureWorkstationChecked(loadState());
    if (tab === "QUEUE" && state.flags.tuesday_morning_reached) return openWorkdayHandoff();
    if (tab === "QUEUE") return openDayQueue(state);
    if (tab === "TEAMS") {
      var messages = Object.keys(TICKET_COPY).map(function (id) { return casebookEscape(ticketFollowUp(state, id)); }).join("<br><br>");
      return callDialog("WORKSTATION // TEAMS", messages, (state.flags.tuesday_morning_reached ? [{t:"Review shift handoff",f:openWorkdayHandoff}] : []).concat([{ t: "Review ticket history", f: function () { openTicketHistory(); } }, { t: "Back to desktop", f: openWorkstation }]));
    }
    if (tab === "ALERTS") {
      return callDialog("WORKSTATION // ALERTS", "02:13  SECTOR04-EAST  ACCESS GRANTED<br>05:42  PLATING-WS07  SERVICE RECOVERY FAILED<br>07:18  SHIP-LBL02  QUEUE RETRY LIMIT<br><br>Three alerts, three people waiting to get back to work.", [{ t: "Back to desktop", f: openWorkstation }]);
    }
    if (tab === "PROMPT" && root.TechOpsDayDesktop) return callDialog("WORKSTATION // PROMPT", "", [{t:"Back to desktop",f:openWorkstation}]);
    if (tab === "MUSIC") return openMusicTab();
    if (tab === "COMPANY") return openCompanyTab();
    return openWorkstation();
  }

  function commitMorningListening(skipped, playback) {
    if(!requireDesk())return false;
    var state=loadState(),hear=act1().hearRedInMirror;
    // The audio owner has already confirmed playback. The legacy wrapper must
    // not start the same song again when recording the narrative beat.
    if(hear.__techopsDiegeticRed&&typeof hear.__base==="function")hear=hear.__base;
    if(!state.flags.red_in_mirror_heard)hear.call(act1(),state);
    state.morningListening={userSkipped:!!skipped,status:skipped?"user_skipped":"playing",trackId:skipped?null:playback&&playback.trackId||null,title:skipped?null:playback&&playback.title||"Red in the Mirror",source:skipped?"accessibility_choice":playback&&playback.source||"confirmed_audio",at:new Date().toISOString()};
    if(skipped){var event=state.history[state.history.length-1];if(event&&event.type==="red_in_mirror_heard"){event.context="accessibility_skip";event.userSkipped=true;}}
    saveState(state);notify(skipped?"Morning music skipped by choice — continue the opening":"RED IN THE MIRROR — playback confirmed");
    if(!skipped&&root.TechOpsDayDesktop)return callDialog("MORNING LISTENING","RED IN THE MIRROR",[{t:"Return to music",f:openMusicTab},{t:"Back to desktop",f:openWorkstation}]);
    return openMusicTab();
  }
  function continueMusicMuted() {
    if(!requireDesk())return false;
    // Use the existing global audio owner: it pauses an already-playing widget
    // and makes any delayed playlist callback observe the user's mute choice.
    if(typeof root.setMusic==="function")root.setMusic(false,{musicOnly:true});
    if(root.TechOpsDayAudio&&typeof root.TechOpsDayAudio.silence==="function")root.TechOpsDayAudio.silence();
    return commitMorningListening(true);
  }
  function musicFailure(status) {
    var explanation=status==="save_failed"?"Playback was confirmed, but the morning progress could not be saved. Retry before leaving the workstation.":status==="muted"?"Music is muted. No playback has been recorded.":status==="not-found"?"Red in the Mirror was not found in the playlist. No playback has been recorded.":status==="timeout"?"The music service did not confirm playback in time. No playback has been recorded.":"The music service could not confirm this track. No playback has been recorded.";
    return callDialog("WORKSTATION // MUSIC",explanation+"<br><br>You can retry or explicitly continue the opening without music.",[
      {t:"Retry Red in the Mirror",f:playMorningMusic},{t:"Continue with music muted",f:continueMusicMuted},{t:"Back to desktop",f:openWorkstation}
    ]);
  }
  function playMorningMusic() {
    if(!requireDesk())return false;
    var audio=root.TechOpsDayAudio;
    if(!audio||typeof audio.playMorningTrack!=="function"){
      if(dayExperience())return musicFailure("unavailable");
      var legacy=loadState();act1().hearRedInMirror(legacy);saveState(legacy);notify("RED IN THE MIRROR — added to listening history");return openMusicTab();
    }
    callDialog("WORKSTATION // MUSIC","Connecting to your soundtrack…<br><br><b>RED IN THE MIRROR</b><br>Waiting for the music player to confirm playback. Your opening progress has not changed.",[{t:"Continue with music muted",f:continueMusicMuted},{t:"Back to desktop",f:openWorkstation}]);
    var serial=musicViewSerial,game=gameState(),map=game&&game.map,day=game&&game.day,epoch=game&&game._modeEpoch;
    function current(){
      var currentGame=gameState(),experience=dayExperience(),name=root.document&&root.document.getElementById("dlg-name");
      return serial===musicViewSerial&&currentGame===game&&(!game||game.map===map&&game.day===day&&game._modeEpoch===epoch&&!game.nightMode&&(!game.room||experience&&experience.sideDeskNearby&&experience.sideDeskNearby())&&game.inDialog)&&(!experience||experience.desktopNearby())&&(!name||name.textContent==="WORKSTATION // MUSIC");
    }
    var pending;try{pending=audio.playMorningTrack({userGesture:true,enableAudio:true});}catch(_){return musicFailure("unavailable");}
    return Promise.resolve(pending).then(function(result){
      if(!current())return false;
      if(!result||result.status!=="playing")return musicFailure(result&&result.status);
      try{return commitMorningListening(false,result);}catch(_){return musicFailure("save_failed");}
    },function(){if(current())return musicFailure("unavailable");return false;});
  }
  function openMusicTab() {
    if (!requireDesk()) return false;
    var state = ensureWorkstationChecked(loadState());
    if (state.flags.red_in_mirror_heard) {
      var skipped=state.morningListening&&state.morningListening.userSkipped;
      return callDialog("WORKSTATION // MUSIC", skipped?"<b>RED IN THE MIRROR</b><br><br>You chose to continue with music muted. The morning beat is complete; playback was not claimed.":"Listening history: <b>RED IN THE MIRROR</b><br><br>Mike leaves the track in his history and turns back to the morning.", [{t:"Play Red in the Mirror",f:playMorningMusic},{ t: "Back to desktop", f: openWorkstation }]);
    }
    return callDialog("WORKSTATION // MUSIC", "A saved track sits in the player: <b>RED IN THE MIRROR</b>.<br><br>The shift has not started yet. Mike can listen before the queue begins to move.", [
      { t: "Play Red in the Mirror", f: playMorningMusic },
      { t: "Continue with music muted", f: continueMusicMuted },
      { t: "Back to desktop", f: openWorkstation }
    ]);
  }

  function openCompanyTab() {
    if (!requireDesk()) return false;
    var state = ensureWorkstationChecked(loadState());
    if (!state.flags.felicia_blog_found) {
      return callDialog("WORKSTATION // COMPANY", "Internal company blog.<br><br><b>PEOPLE BEHIND THE FLIGHT</b><br>Field systems profile: Felicia — Security Research / Systems Integrations.<br><br>A thumbnail shows an aircraft interior, antenna racks, and a violin case.", [
        { t: "Open Felicia profile", f: function () { if(!requireDesk())return false;var s = loadState(); act1().findFeliciaBlog(s); saveState(s); openCompanyTab(); } },
        { t: "Back to desktop", f: openWorkstation }
      ]);
    }
    if (!state.flags.felicia_video_watched) {
      return callDialog("COMPANY // FELICIA", "Felicia — Security Research / Systems Integrations.<br><br>A short profile follows her work in the field. Mike has not met her yet.", [
        { t: "Play People Behind the Flight", f: playFeliciaVideo },
        { t: "Back to desktop", f: openWorkstation }
      ]);
    }
    if (!state.flags.day_work_unlocked) {
      var blockers = [];
      if (!state.flags.red_in_mirror_heard) blockers.push("listen to Red in the Mirror in MUSIC");
      if (blockers.length) return callDialog("WORKSTATION // COMPANY", "Company video complete.<br><br>Before clocking in, Mike still wants to " + blockers.join(" and ") + " before the queue starts moving.", [{ t: "Go to MUSIC", f: openMusicTab }, { t: "Back to desktop", f: openWorkstation }]);
      return callDialog("WORKSTATION // COMPANY", "Company video complete. The team knows who owns each ticket, and the workstation is ready.<br><br><b>The ticket clock can begin now.</b>", [
        { t: "CLOCK IN — START DAY SHIFT", f: unlockDayShift },
        { t: "Back to desktop", f: openWorkstation }
      ]);
    }
    return callDialog("WORKSTATION // COMPANY", "PEOPLE BEHIND THE FLIGHT — viewed.<br><br>The shift is underway. Felicia's profile is saved here if Mike wants to revisit it.", [{ t: "Back to desktop", f: openWorkstation }]);
  }

  function playFeliciaVideo() {
    if (!requireDesk()) return false;
    return callDialog("PEOPLE BEHIND THE FLIGHT", "Factories. Aircraft. Fluorescent smiles.<br><br>Felicia plays violin aboard the aircraft. Behind her: antennas, racks, drones.<br><br>A telemetry graphic corrupts for less than a second:<br><b>ORPHEUS</b><br><br>Then the corporate edit continues normally.", [
      { t: "Finish video", f: function () { completeFeliciaVideo(false); } },
      { t: "Skip video", f: function () { completeFeliciaVideo(true); } }
    ]);
  }

  function completeFeliciaVideo(skipped) {
    if (!requireDesk()) return false;
    var state = loadState();
    act1().completeFeliciaVideo(state, { started: true, skipped: !!skipped });
    saveState(state);
    notify(skipped ? "Company video skipped" : "Company video complete");
    return openCompanyTab();
  }

  function unlockDayShift() {
    if (!requireDesk()) return false;
    var state = loadState();
    if (!state.flags.red_in_mirror_heard || !state.flags.felicia_video_watched || !state.flags.workstation_checked || !state.flags.standup_completed) {
      return callDialog("OPENING INCOMPLETE", "Finish the standup, workstation check, morning track, and company profile before clocking in.", [{ t: "Back to desktop", f: openWorkstation }]);
    }
    act1().unlockDayWork(state);
    saveState(state);
    var gs = gameState();
    if (gs) { gs.meta = gs.meta || {}; gs.meta.dayWorkUnlocked = true; gs.meta.ticketTimersActive = true; }
    notify("DAY SHIFT UNLOCKED — ticket clocks are now active");
    return callDialog("09:00 // DAY SHIFT", "The desktop recedes back into the room.<br><br>Shipping is waiting. Plating is waiting. Security has a contradiction.<br><br><b>Now the clock begins.</b>", [{ t: "Stand up", f: closeDialog }]);
  }

  function openFieldTicket(ticketId) {
    if(dayExperience())return fieldTalk(ticketId);
    var state=readCasebook();if(!state)return false;
    if(!state.flags.day_work_unlocked || state.tickets[ticketId])return resolveTicket(ticketId);
    if(root.TechOpsCampaignInvestigations && typeof root.TechOpsCampaignInvestigations.openInvestigation === "function")return root.TechOpsCampaignInvestigations.openInvestigation(ticketId);
    return callDialog("INVESTIGATION UNAVAILABLE","The field investigation module has not loaded. No ticket was closed. Return to the contact after the module is available.",[{t:"Back",f:closeDialog}]);
  }
  function resolveTicket(ticketId) {
    if(dayExperience())return ticketId==="impossible_access_event"?recordAccessEvidence():fieldTalk(ticketId);
    setAssetContext(TICKET_COPY[ticketId] && TICKET_COPY[ticketId].assetContext);
    var campaign = withAssignedState();
    if (!campaign.flags.day_work_unlocked) return callDialog("DAY WORK LOCKED", "The queue exists, but its timer has not started. Complete the workstation opening before treating Day 1 tickets.", [{ t: deskRouteLabel(), f: routeToDesk }, { t: "Back", f: closeDialog }]);
    if (campaign.tickets[ticketId]) return openTicketFollowUp(ticketId);
    act1().resolveTicket(campaign, ticketId, { technicalResolution: true, verification: "strong", humanOutcome: "restored" });
    saveState(campaign);
    return callDialog(TICKET_COPY[ticketId].title, TICKET_COPY[ticketId].body + "<br><br><b>VERIFY:</b> " + TICKET_COPY[ticketId].verify, [{ t: "Document closure", f: closeDialog }]);
  }

  function recordAccessEvidence(reviewedOnScreen) {
    if(dayExperience()&&(gameState()&&gameState().room||!(root.TechOpsDayWorld&&root.TechOpsDayWorld.at("security_workstation")))){
      return callDialog("SECURITY OPS","Security has a badge record that needs review against physical presence. The access log is on the Security workstation; review it there before documenting a conclusion.",[{t:"Walk to Security workstation",f:function(){dayExperience().routeTo("security_workstation");}},{t:"Back to floor",f:closeDialog}]);
    }
    if(dayExperience()&&dayExperience().openDevice&&reviewedOnScreen!==true)return dayExperience().openDevice("security_workstation");
    setAssetContext("access");
    var campaign = withAssignedState();
    if (!campaign.flags.day_work_unlocked) return callDialog("DAY WORK LOCKED", "Mike needs the complete workstation context before he can investigate access control responsibly.", [{ t: deskRouteLabel(), f: routeToDesk }, { t: "Back", f: closeDialog }]);
    if (badgeSources(campaign).length) return openTicketFollowUp("impossible_access_event");
    var perspective = campaign.assignments.impossible_access_event === "security" ? "delegated_verified" : "firsthand";
    act1().recordGhostEvidence(campaign, { id: "badge_impossible_access", perspective: perspective, reliability: "high", completeness: "partial", discoveredBy: perspective === "firsthand" ? "mike" : "security", authority: "access_control" });
    saveState(campaign);
    return callDialog(TICKET_COPY.impossible_access_event.title, TICKET_COPY.impossible_access_event.body + "<br><br><b>VALID IDENTITY != VERIFIED PRESENCE</b><br><br>Perspective: " + perspective + ". Documentation is what remains when memory becomes unreliable.", [{ t: "Continue", f: closeDialog }]);
  }

  function sector04Door() {
    var campaign = loadState();
    if (!campaign.flags.day_work_unlocked) return callDialog("SECTOR 04 LOCKED", "Finish the morning check-in at your workstation before taking on Sector 04.", [{ t: "Back", f: closeDialog }]);
    return callDialog("SECTOR 04 - NIGHT WALKER", "Rain strikes the hangar roof. Interfaces become physical. Permissions become doors.<br><br>Damage can suppress the Access Guard. Understanding can defeat it.", [
      { t: "Enter Sector 04", f: function () {
        var sxRuntime = sector04Runtime();
        if (sxRuntime && typeof sxRuntime.enterBrowser === "function" && root.document) { sxRuntime.enterBrowser(); return; }
        var sx = sector04();
        if (sx) { var campaign = loadState(); sx.enter(campaign); saveState(campaign); } else { var rt = runtime(); if (rt) rt.enterSector04(); }
        insightSector04();
      } },
      { t: "Use normal night crawl", f: function () { closeDialog(); if (typeof root.enterNight === "function") root.enterNight(); } },
      { t: "Back", f: closeDialog }
    ]);
  }

  function insightSector04() {
    var sx = sector04(), result;
    if (sx) { var campaign = loadState(); result = sx.insight(campaign); saveState(campaign); }
    else { var rt = runtime(); result = rt ? rt.insightAccessGuard() : act1().insightAccessGuard(loadState()); }
    if (!result.success) return callDialog("SECTOR 04 INSIGHT", result.message + "<br><br>The player can still fight, but Mike cannot yet understand the controller dependency.", [{ t: "Retreat", f: closeDialog }]);
    if (sx) { var clueState = loadState(); sx.inspect(clueState, "purple_damage"); saveState(clueState); }
    return callDialog("ACCESS GUARD", result.message + "<br><br>An enemy collapses with purple damage already burned through its body. Mike did not cause it.", [{ t: "Suppress manifestation", f: suppressSector04 }, { t: "Retreat", f: closeDialog }]);
  }

  function suppressSector04() {
    var campaign = loadState(), sx = sector04();
    if (sx) { sx.suppress(campaign); sx.insight(campaign); }
    else { act1().suppressAccessGuard(campaign, 15000); act1().insightAccessGuard(campaign); }
    saveState(campaign);
    return callDialog("ACCESS GUARD SUPPRESSED", "The body falls. The incident remains.<br><br>Damage created time. It did not solve the dependency.", [{ t: "Sever identity controller", f: completeSector04 }]);
  }

  function completeSector04() {
    var campaign = loadState(), sx = sector04();
    if (sx) { sx.severController(campaign); sx.terminal(campaign); }
    else { act1().severAccessController(campaign); }
    if (sx && root.TechOpsServiceGate) root.TechOpsServiceGate.begin(campaign);
    saveState(campaign);
    if (!sx) return callDialog("ANNEX ISOLATED", "The annex isolation is saved. Reopen Night Walker and read the annex terminal before following the perimeter route.", [{t:"Close",f:closeDialog}]);
    return callDialog("SECTOR 04 // ANNEX ISOLATED", "<b>YOU ARE FIXING THE SYMPTOMS.</b><br><br>Mike: Then show me the problem.<br><br>The annex is dark. A service-gate reader is still lit outside.", [{ t: "Continue to the service gate", f: function () {
      var runtime = sector04Runtime();
      if (runtime) return runtime.enterBrowser();
      return callDialog("SERVICE GATE", "The annex result is saved. Reopen Night Walker to continue the rescue.", [{t:"Close",f:closeDialog}]);
    } }]);
  }

  function currentWorldProgress() {
    var campaign = loadState();
    return {
      phase: campaign.campaign.phase,
      day: campaign.campaign.day,
      assigned: campaign.flags.ticket_assignments_confirmed,
      workstation: campaign.flags.workstation_checked,
      redInMirror: campaign.flags.red_in_mirror_heard,
      feliciaBlog: campaign.flags.felicia_blog_found,
      feliciaVideo: campaign.flags.felicia_video_watched,
      dayWorkUnlocked: campaign.flags.day_work_unlocked,
      shipping: !!campaign.tickets.shipping_cannot_print,
      plating: !!campaign.tickets.plating_workstation_down,
      accessEvidence: campaign.evidence.ghostIdentityEvidence.status,
      sector04: campaign.flags.sector04_completed,
      serviceGate: !!(act1().serviceGateComplete && act1().serviceGateComplete(campaign)),
      tuesday: campaign.flags.tuesday_morning_reached
    };
  }

  function dayWorkLocked() {
    var gs = gameState();
    if (!gs || gs.day !== 1 || gs.nightMode) return false;
    var campaign = loadState();
    return campaign.campaign.day === 1 && !campaign.flags.day_work_unlocked && !campaign.flags.tuesday_morning_reached;
  }

  function blockedBaseWorkAtPlayer() {
    var gs = gameState();
    if (!gs) return null;
    var p = { x: gs.px, y: gs.py };
    var npc = (gs.npcs || []).find(function (n) { return isAdjacent(p, n) && !n.ambient && !n.campaignAct1; });
    if (npc) return { kind: "ticket", target: npc };
    var portal = (gs.portals || []).find(function (item) { return isAdjacent(p, item); });
    if (portal) return { kind: "portal", target: portal };
    var device = (gs.devices || []).find(function (item) { return isAdjacent(p, item) && !item.fixed; });
    if (device) return { kind: "device", target: device };
    return null;
  }

  function pauseBaseWorkDialog() {
    var campaign = loadState();
    return callDialog("SHIFT PAUSED", "The queue is waiting. Confirm the standup assignments, check the workstation, and finish the morning listening and company profile before clocking in. Ticket clocks remain paused.", [
      { t: campaign.flags.standup_completed ? deskRouteLabel() : "Go to standup", f: campaign.flags.standup_completed ? routeToDesk : function(){return dayExperience()?dayExperience().routeTo("standup"):openStandup();} },
      { t: "Back", f: closeDialog }
    ]);
  }

  function syncDayWorkMeta() {
    var gs = gameState();
    if (!gs) return false;
    var campaign = loadState();
    gs.meta = gs.meta || {};
    gs.meta.dayWorkUnlocked = !!campaign.flags.day_work_unlocked;
    gs.meta.ticketTimersActive = !!campaign.flags.day_work_unlocked;
    return true;
  }

  function install() {
    if (root.__techopsCampaignNativeAct1Installed) return false;
    root.__techopsCampaignNativeAct1Installed = true;
    if (typeof root.setupDay === "function") {
      var originalSetupDay = root.setupDay;
      root.setupDay = function () { originalSetupDay.apply(this, arguments); ensureWorld(); syncDayWorkMeta(); };
    }
    if (typeof root.advanceClock === "function") {
      var originalAdvanceClock = root.advanceClock;
      root.advanceClock = function (minutes) {
        if (dayWorkLocked() && Number(minutes) > 0) {
          syncDayWorkMeta();
          return gameState() ? gameState().clock : undefined;
        }
        return originalAdvanceClock.apply(this, arguments);
      };
    }
    if (typeof root.interact === "function") {
      var originalInteract = root.interact;
      root.interact = function () {
        var state = gameState(), native = state && state.meta && state.meta.campaignAct1Native;
        // Side-view interiors own their own position and visible interactables.
        // S.px/py are only their frozen floor entry tile, never device proximity.
        if(state&&state.room&&!state.nightMode)return originalInteract.apply(this,arguments);
        if(state&&!state.inDialog&&!state.inBattle&&!state.nightMode&&dayExperience()&&dayExperience().interact())return true;
        if (state && !state.inDialog && !state.inBattle && !state.nightMode && native) {
          var p = { x: state.px, y: state.py };
          if (isAdjacent(p, native.standup)) return state.day >= 2 ? (dayExperience()?openWorkdayHandoff():openWorkstation()) : openStandup();
          if (isAdjacent(p, native.shipping)) return openFieldTicket("shipping_cannot_print");
          if (isAdjacent(p, native.plating)) return openFieldTicket("plating_workstation_down");
          if (isAdjacent(p, native.access)) return recordAccessEvidence();
        }
        if (state && !state.nightMode && dayWorkLocked() && blockedBaseWorkAtPlayer()) return pauseBaseWorkDialog();
        return originalInteract.apply(this, arguments);
      };
    }
    if (typeof root.nightDoorDialog === "function") {
      var originalNightDoorDialog = root.nightDoorDialog;
      root.nightDoorDialog = function () { var campaign = loadState(); if (campaign.flags.day_work_unlocked && campaign.campaign.day === 1 && !campaign.flags.tuesday_morning_reached) return sector04Door(); return originalNightDoorDialog.apply(this, arguments); };
    }
    try{ensureWorld();}catch(error){root.__techopsCampaignNativeAct1WorldError=String(error&&error.message||error);}
    syncDayWorkMeta();
    return true;
  }

  var api = {
    CONTACTS: CONTACTS,
    WORKSTATION_TABS: WORKSTATION_TABS.slice(),
    NATIVE_ASSET_BINDINGS: NATIVE_ASSET_BINDINGS,
    assetFilename: assetFilename,
    assetUrl: assetUrl,
    assetsForContext: assetsForContext,
    assetUrlsForContext: assetUrlsForContext,
    setAssetContext: setAssetContext,
    ensureWorld: ensureWorld,
    openStandup: openStandup,
    openWorkstation: openWorkstation,
    openWorkstationTab: openWorkstationTab,
    dayQueue: dayQueue,
    ticketRecord: ticketRecord,
    currentServiceRecord: currentServiceRecord,
    openWorkdayHandoff: openWorkdayHandoff,
    openWorkdayFollowup: openWorkdayFollowup,
    ticketHistory: ticketHistory,
    ticketFollowUp: ticketFollowUp,
    ticketEvents: ticketEvents,
    openTicketHistory: openTicketHistory,
    openTicketRecord: openTicketRecord,
    openTicketEvents: openTicketEvents,
    openTicketFollowUp: openTicketFollowUp,
    openMusicTab: openMusicTab,
    openCompanyTab: openCompanyTab,
    playFeliciaVideo: playFeliciaVideo,
    completeFeliciaVideo: completeFeliciaVideo,
    unlockDayShift: unlockDayShift,
    resolveTicket: resolveTicket,
    openFieldTicket: openFieldTicket,
    recordAccessEvidence: recordAccessEvidence,
    sector04Door: sector04Door,
    insightSector04: insightSector04,
    completeSector04: completeSector04,
    currentWorldProgress: currentWorldProgress,
    dayWorkLocked: dayWorkLocked,
    blockedBaseWorkAtPlayer: blockedBaseWorkAtPlayer,
    syncDayWorkMeta: syncDayWorkMeta,
    install: install
  };

  if (root && root.document) {
    if (root.document.readyState === "loading" && root.document.addEventListener) root.document.addEventListener("DOMContentLoaded", install);
    else install();
  }
  return api;
});
