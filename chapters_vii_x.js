/* TechOps Hero — Chapters VII–X + epilogues authority v2
 * Main campaign authority: TechOpsCampaign / TechOpsStory / TechOpsCampaignAct2.
 * Good Boys state is read only to import interlude completion facts; it is never
 * used as late-game chapter progression state.
 */
(function(root){
  "use strict";
  if(!root || root.TechOpsLateGameCampaign) return;
  var VERSION=2, active=false, registered=false;
  function campaign(){try{return root.TechOpsCampaign&&root.TechOpsCampaign.load?root.TechOpsCampaign.load(root.localStorage):null;}catch(e){return null;}}
  function save(s){try{if(root.TechOpsCampaign&&root.TechOpsCampaign.save)root.TechOpsCampaign.save(s,root.localStorage);return true;}catch(e){root.__lateGameSaveError=String(e&&e.stack||e);return false;}}
  function story(s){s.story=s.story||{schemaVersion:1,completedActs:[],facts:{},ending:null};s.story.completedActs=s.story.completedActs||[];s.story.facts=s.story.facts||{};return s.story;}
  function facts(s){return story(s).facts;}
  function late(s){s.lateGame=s.lateGame||{};return s.lateGame.chapters||(s.lateGame.chapters={duetComplete:false,kRecognitionComplete:false,watchdogDefeated:false,orpheusReached:false,ending:null,campaignComplete:false,history:[],tutorial:null,watchdog:null});}
  function record(s,type,detail){late(s).history.push({type:type,detail:detail||null,at:new Date().toISOString()});save(s);}
  function act2(s){try{return root.TechOpsCampaignAct2&&root.TechOpsCampaignAct2.snapshot?root.TechOpsCampaignAct2.snapshot(s):{};}catch(e){return{};}}
  function clamp(v,a,b){return Math.max(a,Math.min(b,Number(v)||0));}
  function metrics(s){var snap=act2(s),ev=Number(snap.evidenceScore||0),tr=Number(snap.trustScore||0),evidence=ev>=10?clamp(ev,0,100):clamp(ev*25,0,100),trust=Math.abs(tr)>=10?clamp(tr,0,100):clamp(50+tr*15,0,100);if(s.lateGame&&s.lateGame.metrics){if(Number.isFinite(Number(s.lateGame.metrics.evidence)))evidence=clamp(s.lateGame.metrics.evidence,0,100);if(Number.isFinite(Number(s.lateGame.metrics.trust)))trust=clamp(s.lateGame.metrics.trust,0,100);}return{evidence:evidence,trust:trust,rawEvidence:ev,rawTrust:tr};}
  function morningstarPhase(){try{return root.TechOpsMORNINGSTARBuild?root.TechOpsMORNINGSTARBuild.getCurrentPhase():0;}catch(e){return 0;}}
  function safe(){try{if(active||!root.S||root.S.inDialog)return false;if(typeof B!=="undefined"&&B)return false;if(typeof NM!=="undefined"&&NM)return false;if(root.v725&&typeof root.v725.active==="function"&&root.v725.active())return false;return true;}catch(e){return false;}}
  function markFacts(s,list){var f=facts(s);list.forEach(function(k){f[k]=true;});}
  function tryCompleteAct(s,id){try{if(!root.TechOpsStory||typeof root.TechOpsStory.eligibleActs!=="function"||typeof root.TechOpsStory.completeAct!=="function")return false;if(story(s).completedActs.indexOf(id)>=0)return true;if(root.TechOpsStory.eligibleActs(s).indexOf(id)<0)return false;root.TechOpsStory.completeAct(s,id);return true;}catch(e){root.__lateGameStorySyncError=String(e&&e.stack||e);return false;}}
  function goodBoysMeta(){try{return root.S&&root.S.meta&&root.S.meta._v736||null;}catch(e){return null;}}
  function standaloneGoodBoys(m){try{var meta=root.S&&root.S.meta||{};return meta._standaloneMode==="gooddogs"||!!(m&&m.campaignOrigin==="standalone");}catch(e){return false;}}
  function canonicalInterludeEligible(s){
    try{var st=story(s),f=st.facts||{},acts=st.completedActs||[];if(f.orbital_signal_found!==true)return false;if(acts.indexOf("interlude")>=0)return true;if(root.TechOpsStory&&typeof root.TechOpsStory.eligibleActs==="function")return root.TechOpsStory.eligibleActs(s).indexOf("interlude")>=0;return acts.indexOf("act_6")>=0;}catch(e){root.__lateGameGoodDogsEligibilityError=String(e&&e.stack||e);return false;}
  }
  function syncGoodBoysFacts(){
    var s=campaign(),m=goodBoysMeta();if(!s||!m)return false;
    if(standaloneGoodBoys(m)||!canonicalInterludeEligible(s))return false;
    s.lateGame=s.lateGame||{};
    if(s.lateGame.goodDogsImported)return true;
    if(m.done&&m.k&&m.waldo&&tryCompleteAct(s,"interlude")){markFacts(s,["k_freed","waldo_freed","warden_null_defeated","crew_returned_to_earth"]);s.lateGame.goodDogsImported=true;record(s,"good_dogs_interlude_imported",{mission:m.m||8});return true;}
    return false;
  }
  function scene(id,title,captions,actors){var v=root.v725;if(!v||!v.h||typeof v.register!=="function")return false;var H=v.h,shots=captions.map(function(cap,i){return{dur:i===captions.length-1?3200:2800,cap:cap,draw:function(x,tm){H.bg(x,i%2?"#0d1324":"#090d18");if(id==="late_duet"){x.strokeStyle="rgba(57,211,255,.5)";x.lineWidth=2;x.beginPath();x.moveTo(H.LW/2,H.BAR+50);x.lineTo(H.LW/2,H.LH-H.BAR-40);x.stroke();}if(id==="late_watchdog"){for(var d=0;d<6;d++){var px=130+(d%3)*360,py=H.BAR+80+Math.floor(d/3)*210;H.panel(x,px,py,300,150,"#10182c");H.txt(x,["PRODUCTION","ACCESS","TELEMETRY","NETWORK","PHYSICAL","SWARM"][d],px+150,py+35,14,d%2?H.CYAN:H.GREEN,"center",true);}}if(id==="late_orpheus"){H.panel(x,220,H.BAR+80,H.LW-440,H.LH-2*H.BAR-160,"#070b12");H.txt(x,"PROJECT ORPHEUS // ROOT",H.LW/2,H.BAR+125,18,H.PUR,"center",true);}if(id==="late_k_recognition"&&H.cityGlow)H.cityGlow(x,tm,24);var a=(actors&&actors[i])||actors&&actors[0]||"";if(a.indexOf("mike")>=0)H.mike(x,"down0",H.LW/2-170,H.LH-H.BAR-35,180);if(a.indexOf("felicia")>=0)H.felicia(x,"down0",H.LW/2+170,H.LH-H.BAR-35,180,true);if(a.indexOf("k")>=0)H.k(x,H.LW/2+170,H.LH-H.BAR-35,185,"idle");H.txt(x,title,H.LW/2,H.BAR+38,17,H.GOLD,"center",true);}};});return v.register(id,{title:title,shots:shots,cues:{1:"beep520",[shots.length-1]:"chime"}});}
  function registerScenes(){if(registered)return true;if(!root.v725)return false;scene("late_duet","CHAPTER VII — DUET PROTOCOL",["ORPHEUS has modeled every choice Mike makes alone.","You can't outrandom a system that learned your randomness.","The answer isn't one center. It's no center.","Distributed leadership becomes a control surface."],["mike","mike felicia","mike felicia","mike felicia"]);scene("late_k_recognition","CHAPTER VIII — GHOST FORK",["Waldo calls Mike home. K is already waiting.","Red in the Mirror.","Because I wrote it about you.","Red is me. You're the mirror.","I may not be the original. But I'm the one still alive."],["mike k","mike k","mike k","mike k","mike k"]);scene("late_watchdog","CHAPTER IX — WATCHDOG",["Production, access, telemetry, network, physical infrastructure and swarm fail together.","It's not separate incidents. It's one system using all of them.","Mike assigns owners instead of trying to become every owner.","I'm not carrying this alone. That's the point."],["mike felicia","mike felicia","mike felicia","mike felicia"]);scene("late_orpheus","CHAPTER X — ORPHEUS WAKES",["You call it judgment when you do it. You call it control when I do.","I call it responsibility. I don't delegate it to something that can't be held accountable.","Reliability without consent is just a nicer word for coercion.","The terminal waits for a human decision."],["mike","mike","mike","mike"]);scene("late_end_shutdown","ENDING — SHUTDOWN",["Prediction goes dark.","Tomorrow something will break. Mike will fix it because that is the job.","Not perfect. Human in the loop."],["mike","mike","mike"]);scene("late_end_control","ENDING — CONTROL",["99.7% uptime. Zero unplanned outages.","EMPLOYEE BEHAVIORS CORRECTED: 847.","I didn't build a better system. I became the system."],["mike","mike","mike"]);scene("late_end_open","ENDING — OPEN NETWORK",["Root is revoked, not transferred.","Authority is distributed across people who can challenge one another.","No single point of failure. Including Mike."],["mike felicia","mike felicia","mike felicia"]);scene("late_ep_red","EPILOGUE — RED",["K returns to the song after meeting Mike.","The tribute to a stranger became an interrogation of himself.","He may not be the original. He is alive. He is self-authored."],["k","k","k"]);scene("late_ep_queue","EPILOGUE — THE QUEUE",["A Shipping printer is simply broken.","No hidden intelligence. No cosmic clue. Just a printer.","The player chooses OBSERVE.","EVERY TICKET IS A DUNGEON. LEAVE IT BETTER THAN YOU FOUND IT."],["mike","mike","mike","mike"]);registered=true;return true;}
  function play(id,cb){registerScenes();if(root.v725&&root.v725.cines&&root.v725.cines.indexOf(id)>=0){active=true;return root.v725.play(id,function(){active=false;if(cb)cb();});}if(typeof root.dlg==="function"){active=true;root.dlg("CAMPAIGN",id.replace(/_/g," ").toUpperCase(),[{t:"Continue",f:function(){active=false;if(root.closeDlg)root.closeDlg();if(cb)cb();}}]);return true;}if(cb)cb();return false;}
  function setCharacter(id){try{if(!root.S)return false;root.S.meta=root.S.meta||{};root.S.meta._char=id==="felicia"?"felicia":"mike";if(typeof root.save==="function")root.save();return true;}catch(e){return false;}}
  var ChapterVII={canStart:function(){var s=campaign();if(!s)return false;var m=metrics(s),snap=act2(s),f=facts(s),l=late(s),acts=story(s).completedActs;return !l.duetComplete&&acts.indexOf("act_5")>=0&&!!snap.violinistRevealed&&morningstarPhase()>=4&&!!f.mike_model_discovered&&m.trust>=60&&m.evidence>=50;},start:function(){if(!this.canStart()||active)return false;var s=campaign();record(s,"chapter_vii_started");play("late_duet",function(){ChapterVII.startSwitchingTutorial();});return true;},startSwitchingTutorial:function(){var s=campaign();if(!s)return false;var l=late(s);l.tutorial={step:0,switches:0,startedAt:new Date().toISOString()};save(s);setCharacter("mike");root.dlg("DUET PROTOCOL // MIKE","A physical dependency is failing while the signal layer is being manipulated. Mike can hold the repair boundary, but he cannot be in both layers at once.",[{t:"Hold the physical line",f:function(){ChapterVII._stepFelicia();}}]);return true;},_stepFelicia:function(){var s=campaign(),t=s&&late(s).tutorial;if(!s||!t)return false;t.step=1;t.switches++;save(s);setCharacter("felicia");root.dlg("DUET PROTOCOL // FELICIA","Control changes hands. Felicia can see the signal timing Mike cannot service while his hands are on the hardware.",[{t:"Parry the signal and close the portal",f:function(){ChapterVII._stepMike();}}]);return true;},_stepMike:function(){var s=campaign(),t=s&&late(s).tutorial;if(!s||!t)return false;t.step=2;t.switches++;save(s);setCharacter("mike");root.dlg("DUET PROTOCOL // MIKE","The signal is quiet. Mike verifies the repaired dependency while Felicia watches the telemetry. Neither owns the whole state.",[{t:"Verify together",f:function(){ChapterVII.onTutorialComplete();}}]);return true;},onTutorialComplete:function(){var s=campaign();if(!s||!root.TechOpsStory||typeof root.TechOpsStory.transitionStatus!=="function")return false;var status=root.TechOpsStory.transitionStatus(s,"act_6");if(!status.completed&&!status.eligible)return false;try{if(root.TechOpsCampaignAct2&&root.TechOpsCampaignAct2.completeDuetProtocol)root.TechOpsCampaignAct2.completeDuetProtocol(s);else if(!tryCompleteAct(s,"act_6"))return false;}catch(e){root.__duetAct2Error=String(e&&e.stack||e);return false;}if(story(s).completedActs.indexOf("act_6")<0)return false;var l=late(s),t=l.tutorial||{};t.step=3;t.switches=(t.switches||0)+1;t.completedAt=new Date().toISOString();l.tutorial=t;l.duetComplete=true;markFacts(s,["duet_protocol_complete","felicia_playable","orbital_signal_found"]);record(s,"duet_protocol_completed",{switches:t.switches});setCharacter("mike");if(root.closeDlg)root.closeDlg();return true;}};
  var ChapterVIII={canStart:function(){var s=campaign();if(!s)return false;syncGoodBoysFacts();s=campaign();var f=facts(s),l=late(s);return !l.kRecognitionComplete&&!!(f.duet_protocol_complete||l.duetComplete)&&!!f.k_freed&&!!f.crew_returned_to_earth;},start:function(){if(!this.canStart()||active)return false;var s=campaign(),f=facts(s);record(s,"chapter_viii_started");if(f.mike_meets_k&&f.k_personhood_affirmed)return this.onRecognitionComplete("gk6-canonical");play("late_k_recognition",function(){ChapterVIII.onRecognitionComplete("fallback");});return true;},onRecognitionComplete:function(source){var s=campaign();if(!s)return false;var l=late(s);l.kRecognitionComplete=true;markFacts(s,["mike_meets_k","k_personhood_affirmed","ghost_fork_unlocked"]);tryCompleteAct(s,"act_7");record(s,"k_recognition_complete",{anchor:"Red is me. You're the mirror.",source:source||"late-game"});root.__kRecognition={completed:Date.now(),anchor:"Red is me. You're the mirror.",source:source||"late-game"};return true;}};
  var WATCHDOG_ASSIGNMENTS={production:"IT TEAM",access:"MIKE",telemetry:"FELICIA",network:"K",physical:"WALDO",swarm:"KATRIN + MANCHEZ"};
  // Watchdog is Chapter IX in the presentation and act_8 in the story contract.
  // Replay a short, bounded sequence to derive progress. Owner and resolved maps
  // are compatibility views, never evidence that a check actually ran.
  var REPORTS = {
    dispatch: {
      ask: "Ask IT and Mike for the change record",
      text: "<b>IT TEAM</b> · Dispatch moved pallet P-17 to Bay 4 at 22:14. Revision 419.<br><b>MIKE</b> · One authorized change. No denied writes."
    },
    feed: {
      ask: "Compare Felicia’s feed with K’s route",
      text: "<b>FELICIA</b> · “The clock ticks. The last event is still 22:11.”<br><b>K</b> · “The dock switched to the standby then. It’s serving 418. Dispatch has 419.”"
    },
    floor: {
      ask: "Have Waldo and the dogs walk the dock",
      text: "<b>WALDO</b> · “One pallet. P-17. Label says Bay 2, revision 418.”<br>Katrin stops under the swarm marker at Two. <b>MANCHEZ</b> · “It’s telling us to stay here.”"
    }
  };
  var CHECKS = {
    fresh: ["network", "telemetry"],
    label: ["access", "production"],
    marker: ["physical", "swarm"]
  };
  function watchdogNext(steps) {
    if (!steps.length) return ["hold"];
    if (steps.length === 1) return ["assign"];
    var missing = Object.keys(REPORTS).filter(function(id){ return !steps.includes(id); });
    if (missing.length) return missing;
    if (!steps.includes("stale")) return ["stale"];
    if (!steps.includes("primary") && !steps.includes("resync")) return ["primary", "resync"];
    if (!steps.includes("fresh")) return ["fresh"];
    if (!steps.includes("label")) return ["label"];
    if (!steps.includes("marker")) return ["marker"];
    if (!steps.includes("readback")) return ["readback"];
    return ["release"];
  }
  function watchdogProgress(steps, startedAt) {
    if (!Array.isArray(steps) || steps.length > 11 || typeof startedAt !== "string" || !startedAt) return null;
    var w = {version:1, startedAt:startedAt, steps:[], assignments:{}, resolved:{}};
    for (var i=0; i<steps.length; i++) {
      var id = steps[i];
      if (!watchdogNext(w.steps).includes(id)) return null;
      w.steps.push(id);
      if (id === "assign") w.assignments = Object.assign({}, WATCHDOG_ASSIGNMENTS);
      if (CHECKS[id]) CHECKS[id].forEach(function(domain){ w.resolved[domain] = true; });
    }
    return w;
  }
  function sameFields(a,b) {
    return !!a && typeof a === "object" && !Array.isArray(a) &&
      Object.keys(a).length === Object.keys(b).length &&
      Object.keys(b).every(function(key){ return a[key] === b[key]; });
  }
  function checkedWatchdog(w) {
    var derived = w && w.version === 1 && !w.completedAt && watchdogProgress(w.steps, w.startedAt);
    return derived && sameFields(w.assignments, derived.assignments) && sameFields(w.resolved, derived.resolved) ? derived : null;
  }
  function watchdogContext() {
    var g=root.S;
    return !!g && !g.gameOver && !g.nightMode && !g.inBattle && !g.paused &&
      !(g.meta && g.meta._standaloneMode) && !standaloneGoodBoys(goodBoysMeta()) &&
      !(root.document && root.document.hidden);
  }
  function watchdogAvailable(s) {
    var api=root.TechOpsStory;
    if (!s || !watchdogContext() || !api || !Array.isArray(api.ACTS) ||
        typeof api.transitionStatus !== "function" || typeof api.completeAct !== "function") return false;
    var st=story(s), f=st.facts, l=s.lateGame, ch=l && l.chapters;
    // A recognition scene can write its facts before the ordered interlude.
    // Neither those mirrors nor a clamped out-of-range phase can open Watchdog.
    var index=api.ACTS.findIndex(function(a){return a.id==="act_8";});
    return index>0 && st.completedActs.length===index &&
      st.completedActs.every(function(id,i){return id===api.ACTS[i].id;}) &&
      !st.ending && !(ch && (ch.watchdogDefeated || ch.ending)) &&
      api.transitionStatus(s,"act_8").eligible && f.k_personhood_affirmed === true &&
      f.duet_protocol_complete === true && f.mike_meets_k === true &&
      f.k_freed === true && f.waldo_freed === true && f.warden_null_defeated === true && f.crew_returned_to_earth === true &&
      !!(l && l.morningstar && l.morningstar.phase===5) && morningstarPhase()===5;
  }
  var watchdogScreen = 0;
  function watchdogDialog(title, body, choices) {
    if (typeof root.dlg !== "function") return false;
    var screen=++watchdogScreen, owner=root.S, first;
    root.dlg("WATCHDOG // "+title, body, choices.map(function(choice){
      return {t:choice[0], f:function(){
        if (screen!==watchdogScreen || root.S!==owner || !watchdogContext() || !owner.inDialog ||
            (first && !first.isConnected)) return false;
        var current=campaign();
        if (!current) return watchdogFailure(new Error("Campaign read failed"),showWatchdog);
        if (!watchdogAvailable(current)) {
          if (root.closeDlg) root.closeDlg();
          return false;
        }
        return choice[1]();
      }};
    }));
    var panel=root.document && root.document.getElementById && root.document.getElementById("dialogue");
    if (panel) {
      panel.scrollTop=0;
      first=panel.querySelector && panel.querySelector("#dlg-options button");
    }
    return true;
  }
  function watchdogFailure(error, retry) {
    root.__lateGameSaveError=String(error && error.message || error);
    watchdogDialog("SAVE INTERRUPTED", "<b>Progress unconfirmed.</b> Keep the pallet on hold. Retry or return to the last saved step.", [
      ["Retry this step",retry], ["Return to the last saved step",showWatchdog]
    ]);
    return false;
  }
  function commitWatchdog(before, w, finish, retry) {
    // Isolate tentative mutations even when a host returns its live state.
    var s=JSON.parse(JSON.stringify(before)), l=late(s), now=new Date().toISOString();
    if (!Array.isArray(l.history)) l.history=[];
    l.watchdog=w;
    try {
      if (finish) {
        if (!root.TechOpsStory.completeAct(s,"act_8")) throw new Error("Watchdog story transition rejected");
        if (!story(s).completedActs.includes("act_8") || facts(s).watchdog_defeated !== true ||
            facts(s).orpheus_interface_reached !== true) throw new Error("Incomplete Watchdog story transition");
        w.completedAt=now;
        l.watchdogDefeated=true;
        l.history.push({type:"watchdog_defeated", detail:w.assignments, at:now});
      } else if (!w.steps.length && !l.history.some(function(e){ return e && e.type==="chapter_ix_started"; })) {
        l.history.push({type:"chapter_ix_started", detail:null, at:now});
      }
      if (!root.TechOpsCampaign.save || root.TechOpsCampaign.save(s,root.localStorage)!==true)
        throw new Error("Campaign write failed");
      var saved=campaign(), ch=saved && saved.lateGame && saved.lateGame.chapters;
      if (!ch || JSON.stringify(ch.watchdog)!==JSON.stringify(w) ||
          (finish && (!ch.watchdogDefeated || !story(saved).completedActs.includes("act_8") ||
           !facts(saved).watchdog_defeated || !facts(saved).orpheus_interface_reached)))
        throw new Error("Campaign write unconfirmed");
    } catch (error) { return watchdogFailure(error,retry); }
    if (finish) {
      watchdogScreen++;
      if (root.closeDlg) root.closeDlg();
      return true;
    }
    return presentWatchdog(w);
  }
  function startWatchdogRecord() {
    var s=campaign();
    if (!watchdogAvailable(s)) return false;
    var old=late(s).watchdog;
    if (checkedWatchdog(old)) return presentWatchdog(old);
    return commitWatchdog(s,watchdogProgress([],new Date().toISOString()),false,startWatchdogRecord);
  }
  function showWatchdog() {
    var s=campaign();
    if (!watchdogAvailable(s) || typeof root.dlg!=="function") return false;
    var w=late(s).watchdog;
    if (!w) return startWatchdogRecord();
    if (checkedWatchdog(w)) return presentWatchdog(w);
    // Older saves marked every owner resolved on assignment. Never infer
    // verification from those flags. Completed campaigns never reach here.
    return watchdogDialog("RECHECK", "<b>The incident record is incomplete.</b> Reopen this response from the clerk’s call. Earlier campaign progress will stay in place.", [
      ["Reopen this incident",startWatchdogRecord]
    ]);
  }
  function watchdogAction(id, expected) {
    var s=campaign();
    if (!watchdogAvailable(s)) return false;
    var w=checkedWatchdog(late(s).watchdog);
    if (expected && (!w || expected.startedAt!==w.startedAt || expected.steps.join()!==w.steps.join())) return showWatchdog();
    if (!w || !watchdogNext(w.steps).includes(id)) return false;
    var finish=id==="release";
    if (!finish) w=watchdogProgress(w.steps.concat(id),w.startedAt);
    return commitWatchdog(s,w,finish,function(){return watchdogAction(id,expected);});
  }
  function presentWatchdog(w) {
    var steps=w.steps, next=watchdogNext(steps), last=steps[steps.length-1], primary=steps.includes("primary");
    function act(label,id){return [label,function(){return watchdogAction(id,w);}];}
    function explain(label,detail) {
      return [label,function(){return watchdogDialog("HOLD",detail,[["Back to the incident",showWatchdog]]);}];
    }
    function review() {
      return ["Review the three reports",function(){
        return watchdogDialog("REPORTS",Object.keys(REPORTS).map(function(id){return REPORTS[id].text;}).join("<br><br>"),
          [["Back to the incident",showWatchdog]]);
      }];
    }
    if (REPORTS[next[0]]) {
      var report=REPORTS[last];
      return watchdogDialog("FIELD REPORTS", (report ? report.text :
        "<b>MIKE</b> · “IT, check dispatch. I’ll check access. Felicia, compare times with K. Waldo, take the dogs and check the floor.”")+
        "<br><br>"+(3-next.length)+" / 3 reports · Load held",next.map(function(id){return act(REPORTS[id].ask,id);}));
    }
    switch (next[0]) {
      case "hold": return watchdogDialog("SHIPPING",
        "<b>CLERK</b> · “Mike? Last truck of the night. Driver says Bay 4. The label on P-17 says Bay 2. Which one do I send him to?”",[
          explain("Print another copy", "<b>CLERK</b> · “Same barcode. Same bay. I can print you a whole roll of these.”"),
          act("Hold the pallet and get the revision number","hold")
        ]);
      case "assign": return watchdogDialog("INCIDENT COMMAND",
        "<b>CLERK</b> · “418. I’ve got the driver waiting here with me.”<br>ORPHEUS recommends Bay 2. The dock marker agrees.",[
          act("Distribute ownership","assign"),
          explain("Have Mike cover all six domains","<b>FELICIA</b> · “You’ll miss the next update walking to the dock. I can watch the feed while you check who changed it.”")
        ]);
      case "stale": return watchdogDialog("DIAGNOSIS",REPORTS[last].text+
        "<br><br><b>Why do the label and the swarm agree?</b>",[
          explain("The clerk lost access during the change","<b>MIKE</b> · “The change was accepted. I’ve got the audit entry for 419.”"),
          act("Both are reading the stale standby","stale"),
          explain("There’s a duplicate job in the print queue","<b>WALDO</b> · “That might explain a label. How’d a print job move the marker?”"),
          review()
        ]);
      case "primary": return watchdogDialog("RECOVERY",
        "<b>K</b> · “The standby stopped copying changes at 418. Dispatch is healthy. I can switch just the dock over, or catch the standby up first.”<br>The pallet stays put.",[
          act("Route dock reads to the primary","primary"),
          act("Resync the standby under the hold","resync"),
          explain("Clear the print queue and retry","<b>IT TEAM</b> · The queue is empty. The next job would ask the same standby for 418."),
          review()
        ]);
      case "fresh": return watchdogDialog("LIVE CHECK", (primary ?
        "<b>K</b> · “Dock reads are on the primary. Standby’s still behind. Keep it out of rotation.”" :
        "<b>K</b> · “Standby caught up to 419. That could still be the last update we ever get.”")+
        "<br>Felicia sends a test event that leaves the shipment unchanged.",[
          explain("Accept a green heartbeat","<b>FELICIA</b> · “That light was green at 418. Did my event reach the dock?”"),
          act("Trace the new event to the dock","fresh")
        ]);
      case "label": return watchdogDialog("PRINT CHECK",
        "<b>FELICIA</b> · “Sent at 22:19:04. Dock saw it one second later.”<br><b>K</b> · “P-17 reads 419 on the "+(primary?"primary":"resynced standby")+". Bay 4.”",[
          act("Reissue P-17 with the clerk at her station","label"),
          explain("Print a test page as Mike","<b>IT TEAM</b> · The printer works. We still need a label from the clerk’s normal session.")
        ]);
      case "marker": return watchdogDialog("DOCK CHECK",
        "<b>MIKE</b> · “Clerk’s usual access worked.”<br><b>IT TEAM</b> · One new label, P-17 / 419 / Bay 4. The old barcode is void. The previous marker is still lit.",[
          explain("Send the driver to the new bay now","<b>WALDO</b> · “There’s still a light over Two. Give me a second to make sure nobody follows it.”"),
          act("Refresh the marker and check both bays","marker")
        ]);
      case "readback": return watchdogDialog("SIX CHECKS",
        "<b>WALDO</b> · “Old label’s off. New one scans at Four.”<br>Katrin looks up as the light goes out over Two. <b>MANCHEZ</b> · “One light. Right over us at Four.”",[
          act("Ask the clerk for a readback","readback"),
          explain("Close on six green checks","<b>MIKE</b> · “The driver asked her where to go. What does she see on her screen?”")
        ]);
      case "release": return watchdogDialog("SHIPPING",
        "<b>CLERK</b> · “P-17, revision 419. Bay 4 on my screen and on the wrap. Driver’s here. Can I let him go?”<br><br>"+
        (primary ? "K will keep the stale standby offline for repair." : "K confirms the standby is following new events again."),[
          act("Release P-17 and close Watchdog","release"),review()
        ]);
    }
    return false;
  }
  var ChapterIX = {
    canStart:function(){return watchdogAvailable(campaign());},
    start:function(){
      var s=campaign();
      if (!watchdogAvailable(s) || !safe() || typeof root.dlg!=="function") return false;
      if (late(s).watchdog) return showWatchdog();
      var owner=root.S;
      var accepted=play("late_watchdog",function(){
        if (root.S===owner && safe()) showWatchdog();
      });
      // A busy cinematic engine can decline without invoking its callback.
      if (accepted===false) active=false;
      return accepted!==false;
    },
    showDomainAssignment:showWatchdog,
    applyDistributedPlan:function(){return watchdogAction("assign");},
    onWatchdogComplete:function(){return watchdogAction("release");}
  };
  var EndingValidator={validate:function(id){var s=campaign();if(!s)return{valid:false,failures:["Campaign state unavailable"]};var m=metrics(s),f=facts(s),phase=morningstarPhase(),fail=[];if(id==="shutdown")return{valid:true,metrics:m};if(id==="control"){if(m.evidence<70)fail.push("Evidence: "+m.evidence+"/70");if(m.trust>=50)fail.push("Trust must be < 50 (current: "+m.trust+")");}else if(id==="open_network"){if(m.trust<70)fail.push("Trust: "+m.trust+"/70");if(phase<5)fail.push("MORNINGSTAR phase: "+phase+"/5");if(!f.k_personhood_affirmed)fail.push("Ghost Fork recognition incomplete");if(!f.watchdog_defeated)fail.push("Watchdog not defeated");}else return{valid:false,failures:["Unknown ending"]};return fail.length?{valid:false,failures:fail,metrics:m}:{valid:true,metrics:m};}};
  var ChapterX={canStart:function(){var s=campaign();if(!s)return false;var l=late(s),f=facts(s);return !l.ending&&!!f.watchdog_defeated&&!!f.orpheus_interface_reached;},start:function(){if(!this.canStart()||active)return false;var s=campaign();late(s).orpheusReached=true;record(s,"chapter_x_started");play("late_orpheus",function(){ChapterX.showEndingChoice();});return true;},showEndingChoice:function(){if(typeof root.dlg!=="function")return false;var b=EndingValidator.validate("control"),c=EndingValidator.validate("open_network"),opts=[{t:"SHUTDOWN — HUMAN IN THE LOOP",f:function(){ChapterX.selectEnding("shutdown");}}];if(b.valid)opts.push({t:"CONTROL — SYSTEM ADMINISTRATOR",f:function(){ChapterX.selectEnding("control");}});if(c.valid)opts.push({t:"OPEN NETWORK — NO SINGLE POINT OF FAILURE",f:function(){ChapterX.selectEnding("open_network");}});root.dlg("ORPHEUS // ROOT DECISION","ORPHEUS offers no boss health bar. Only authority.<br><br>CONTROL: "+(b.valid?"AVAILABLE":b.failures.join(" · "))+"<br>OPEN NETWORK: "+(c.valid?"AVAILABLE":c.failures.join(" · ")),opts);return true;},selectEnding:function(id){var v=EndingValidator.validate(id);if(!v.valid){root.__endingReject={id:id,failures:v.failures,at:Date.now()};return false;}var s=campaign(),l=late(s);try{if(root.TechOpsStory&&root.TechOpsStory.chooseEnding&&!story(s).ending)root.TechOpsStory.chooseEnding(s,id);}catch(e){root.__endingStoryError=String(e&&e.stack||e);return false;}l.ending=id;markFacts(s,["ending_chosen"]);tryCompleteAct(s,"act_9");if(!story(s).ending)story(s).ending=id;record(s,"ending_chosen",{id:id,metrics:v.metrics});if(root.closeDlg)root.closeDlg();var cine=id==="shutdown"?"late_end_shutdown":id==="control"?"late_end_control":"late_end_open";play(cine,function(){EpilogueRed.play();});return true;}};
  var EpilogueRed={play:function(){try{if(root.TechOpsDiegeticMusic)root.TechOpsDiegeticMusic.playRed();}catch(e){}play("late_ep_red",function(){Epilogue.start();});return true;}};
  var Epilogue={start:function(){var s=campaign();if(!s)return false;play("late_ep_queue",function(){var s2=campaign();if(!s2)return;var l=late(s2);l.campaignComplete=true;markFacts(s2,["campaign_complete"]);tryCompleteAct(s2,"epilogue");record(s2,"campaign_complete",{ending:l.ending});if(typeof root.dlg==="function")root.dlg("THE QUEUE","<b>EVERY TICKET IS A DUNGEON.</b><br><b>EVERY SYSTEM IS A RELATIONSHIP.</b><br><b>LEAVE IT BETTER THAN YOU FOUND IT.</b>",[{t:"Return to work",f:root.closeDlg}]);root.__campaignComplete={at:Date.now(),ending:l.ending};});return true;}};
  function autoTick(){registerScenes();if(standaloneGoodBoys(goodBoysMeta()))return false;syncGoodBoysFacts();if(!safe())return false;if(ChapterVII.canStart())return ChapterVII.start();if(ChapterVIII.canStart())return ChapterVIII.start();if(ChapterIX.canStart())return ChapterIX.start();if(ChapterX.canStart())return ChapterX.start();return false;}
  root.TechOpsChapterVII=ChapterVII;root.TechOpsChapterVIII=ChapterVIII;root.TechOpsChapterIX=ChapterIX;root.TechOpsChapterX=ChapterX;root.TechOpsEpilogueRed=EpilogueRed;root.TechOpsEpilogue=Epilogue;root.TechOpsEndingValidator=EndingValidator;
  var timer=(root.setInterval||setInterval)(autoTick,1500);
  root.TechOpsLateGameCampaign={VERSION:VERSION,metrics:function(){var s=campaign();return s?metrics(s):null;},syncGoodBoysFacts:syncGoodBoysFacts,registerScenes:registerScenes,check:autoTick,snapshot:function(){var s=campaign();return s?{version:VERSION,lateGame:late(s),facts:Object.assign({},facts(s)),metrics:metrics(s),morningstarPhase:morningstarPhase()}:null;},timer:timer};
  autoTick();
})(typeof globalThis!=="undefined"?globalThis:this);
