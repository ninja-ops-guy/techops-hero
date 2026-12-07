"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

let dialog, minutes = 0, xp = 0;
const session = {
  S: { map: [], devices: [], portals: [] },
  diagnose: null, conclude: null,
  dlg(name, body, options) { dialog = { name, body, options }; },
  advanceClock(value) { minutes += value; },
  addXP(value) { xp += value; },
  freeSpot() { return { x: 1, y: 1 }; },
  toast() {}, closeDlg() {}, updateHUD() {},
};
session.window = session;
vm.createContext(session);
for (const filename of ["v714_hooks.js", "v718_hooks.js"]) {
  vm.runInContext(fs.readFileSync(filename, "utf8"), session, { filename });
}

function printer() {
  return { name: "Caller", id: 7, type: { id: "printer", label: "Printer stopped", diag: {
    best: "Repair the spooler", okay: "Restart the service", wrong: [
      "Reinstall the printer driver", "Replace the toner cartridge", "Power-cycle the network switch", "Update the printer firmware",
    ],
  } } };
}

const { DT, interviewNotes } = session.v714;
for (const [type, nodes] of Object.entries(DT)) {
  for (const node of nodes) {
    assert.ok(node.answers[session.v718.TRUTH[type + ":" + node.id]], type + "/" + node.id);
  }
}

const ticket = printer();
session.diagnose(ticket);
assert.doesNotMatch(dialog.body.split("<details")[0], /Reinstall|Nobody can print|Replace the toner/);
const firstQuestion = dialog.options[0];
firstQuestion.f();
firstQuestion.f();
assert.equal(minutes, 5);
assert.equal(ticket.preConf, 5);
assert.equal(ticket._stepsDone, 1);
assert.match(dialog.body.split("<details")[0], /Nobody can print/);
assert.doesNotMatch(dialog.body.split("<details")[0], /Just me|Reinstall the printer driver/);
assert.match(dialog.body, /<s>Reinstall the printer driver<\/s>/);
assert.doesNotMatch(interviewNotes(ticket), /Jobs pile up|Just me/);
dialog.options[0].f();
assert.equal(minutes, 10);
assert.equal(ticket._stepsDone, 2);
assert.match(interviewNotes(ticket), /Nobody can print[\s\S]*Jobs pile up/);
dialog.options.find(o => o.t === "Form a working diagnosis").f();
assert.ok(dialog.options.some(o => o.t === "Return to questions"));
dialog.options.find(o => o.t.includes("Repair the spooler")).f();
assert.equal(xp, 11);
assert.equal(session.S.portals.length, 1);
assert.equal(session.S.portals[0].weak, true);
assert.equal(interviewNotes(printer()), "");

const resumed = printer();
session.diagnose(resumed);
delete resumed._path;
resumed._clues = ["<small>Observation from the previous shift</small>"];
session.diagnose(resumed);
dialog.options[0].f();
assert.match(interviewNotes(resumed), /Observation from the previous shift[\s\S]*Nobody can print/);
resumed._path.push("<discarded markup>");
assert.match(interviewNotes(resumed), /&lt;discarded markup&gt;/);

for (const method of ["draw", "renderBattle", "startBattle", "enemyPhase", "workflowAction"]) session[method] = () => {};
vm.runInContext(fs.readFileSync("v62_hooks.js", "utf8"), session);
session.B = { hp: 40, confidence: 59, uncertainty: 20 };
assert.equal(session.v62Phase().n, 1);
session.B.confidence = 60;
session.B.uncertainty = 90;
assert.equal(session.v62Phase().n, 2);
session.B.hypFailed = true;
assert.equal(session.v62Phase().n, 3);
session.B.stabilized = true;
assert.equal(session.v62Phase().n, 4);
session.B.verified = true;
assert.equal(session.v62Phase().n, 5);

console.log("Day interview: all authored observations, focused prompts, case notes, portal handoff, prior saves and rewards passed.");
