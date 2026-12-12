/* Day workplace operations. Pure deterministic records; the caller owns the
 * Day checkpoint, location checks, clock, budget and reward transaction. */
(function(root,factory){
  var api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.TechOpsDayWorkplaceModel=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // Clear Head starts the production Day shift at 08:30 (v733_hooks.js).
  // Requests age across this office window, even when the board opens later.
  var VERSION=1, OPEN=8*60+30, CLOSE=16*60;
  function copy(value){return JSON.parse(JSON.stringify(value));}
  function freeze(value){Object.keys(value).forEach(function(key){if(value[key]&&typeof value[key]==='object')freeze(value[key]);});return Object.freeze(value);}
  function assert(ok,message){if(!ok)throw new Error(message);}
  function own(object,key){return Object.prototype.hasOwnProperty.call(object,key);}
  function plain(object){return object&&typeof object==='object'&&!Array.isArray(object);}
  function text(value,max){return typeof value==='string'&&value.trim().length>0&&value.length<=(max||100)&&!/[\u0000-\u001f]/.test(value);}
  function integer(value,min){return Number.isInteger(value)&&value>=(min||0);}
  var CATALOG=freeze({
    apple_laptop:{id:'apple_laptop',label:'Managed Apple laptop',model:'Apple MacBook',price:350,limit:2,warrantyDays:365},
    google_meet_kit:{id:'google_meet_kit',label:'Google Meet room kit',model:'Managed Google Meet hardware kit',price:300,limit:1,warrantyDays:365},
    teams_room_kit:{id:'teams_room_kit',label:'Teams room kit',model:'Managed Teams room hardware kit',price:300,limit:1,warrantyDays:365},
    display:{id:'display',label:'Office display',model:'Office display',price:100,limit:2,warrantyDays:365},
    keyboard:{id:'keyboard',label:'Keyboard',model:'Managed wireless keyboard',price:25,limit:4,warrantyDays:180},
    mouse:{id:'mouse',label:'Mouse',model:'USB wireless mouse',price:20,limit:4,warrantyDays:180},
    usb_c_dock:{id:'usb_c_dock',label:'USB-C dock',model:'USB-C display and Ethernet dock',price:75,limit:2,warrantyDays:365},
    printer:{id:'printer',label:'Office printer',model:'Department laser printer',price:200,limit:1,warrantyDays:365}
  });
  var REPAIR=freeze({cost:40,minutes:20});
  var FIELD_IDS=freeze(['meet_room_audio','meet_room_camera','teams_room_account','shared_display_input','desk_keyboard_pairing','desk_mouse_receiver','apple_laptop_enrollment','laptop_dock_link','printer_queue_blocked']);
  function check(id,label,detail,cases){return {id:id,label:label,detail:detail,blockedBy:cases||[]};}
  var ROOMS=freeze({
    harbor_meet:{id:'harbor_meet',label:'Harbor · Google Meet',stationId:'meet_room_audio',assetId:'OPS-MEET-001',assetKind:'google_meet_kit',assignee:'Harbor room',partner:'London office',checks:[
      check('power','Power and connections','Inspect the powered room kit, labeled leads and safe accessible connections.'),
      check('network_account','Network and room account','Confirm the managed room account, correct calendar and approved network are connected.'),
      check('camera','Camera preview','Check the live camera preview and framing on the room controller.',['meet_room_camera']),
      check('microphone','Microphone capture','Speak at the table and verify the room microphone meter and test recording.',['meet_room_audio']),
      check('speakers','Speaker playback','Play the test tone through the room speakers and confirm it is audible in the room.'),
      check('display_controller','Display and controller','Share the test slide, select the intended display and join from the paired controller.'),
      check('cross_office','Cross-office meeting test','The London partner confirms picture, two-way sound and the shared slide.',['meet_room_audio','meet_room_camera'])
    ]},
    orchard_teams:{id:'orchard_teams',label:'Orchard · Teams',stationId:'teams_room_account',assetId:'OPS-TEAMS-001',assetKind:'teams_room_kit',assignee:'Orchard room',partner:'Singapore office',checks:[
      check('power','Power and connections','Inspect the room kit and visible cable labels without disturbing neighboring equipment.'),
      check('network_account','Network and room account','Confirm the managed room resource signs in and shows the approved meeting.',['teams_room_account']),
      check('camera','Camera preview','Confirm a live preview with the intended room camera.'),
      check('microphone','Microphone capture','Verify the table microphone meter with speech from the meeting seats.'),
      check('speakers','Speaker playback','Confirm the room speakers play a clear test tone at an appropriate level.'),
      check('display_controller','Display and controller','Confirm the paired touch controller can join and share the approved test slide.',['teams_room_account']),
      check('cross_office','Cross-office meeting test','The Singapore partner confirms picture, two-way sound and the shared slide.',['teams_room_account'])
    ]}
  });
  function clue(id,label,body){return {id:id,label:label,text:body};}
  function cause(id,label,reason){return {id:id,label:label,reason:reason};}
  // Two applications consume one published copy. Their callers have distinct
  // success criteria, even after the shared publisher catches up.
  var RELEASE=freeze({
    title:'The missing revision',
    quality:'I can see C on the release notice for DT-214. My sign-off form still offers B.',
    assembly:'The traveler has DT-214 B open. We’re holding the job until the drawing matches.',
    evidence:[
      clue('network','Compare both connections','Both apps can open a known-good drawing from the release mirror. Neither reports a connection error.'),
      clue('source','Check the vault record','DT-214 · C approved at 08:12. The vault handed it to publication job 418.'),
      clue('mirror','Read the published copy','A fresh read from the mirror returns DT-214 B. Both apps read this copy.'),
      clue('queue','Read the publication log','Storage cutover complete at 08:05. Drawing publisher still paused. Job 418 is first in line.')
    ],
    hypotheses:[
      cause('cache','Stale copies in both viewers','A fresh mirror read also returned B. Refreshing the viewers alone would fetch B again.'),
      cause('publisher','Publication paused during cutover','The vault released C, but job 418 never ran. Both callers still get B from the mirror.'),
      cause('approval','Approval still pending in the vault','The vault already recorded approval and queued C for publication at 08:12.')
    ],
    correctHypothesis:'publisher',
    steps:{
      release_observe:{minutes:2},release_hypothesis:{minutes:2},
      release_authorize:{label:'Call the release owner',minutes:2,text:'The release owner confirms the cutover checks passed and approves resuming the drawing publisher. The production hold stays in place.'},
      release_repair:{label:'Resume the drawing publisher',minutes:4,text:'Job 418 finished. Check the published drawing against the approved vault copy.'},
      release_technical:{label:'Compare both copies of DT-214',minutes:2,text:'The mirror now serves C. Its checksum matches the approved vault copy. Both callers still need to check their work.'},
      release_quality:{label:'Ask Quality to check sign-off',minutes:2,text:'Quality · “C is on the form now. I’ve signed off the right drawing.”'},
      release_assembly:{label:'Ask Assembly to check the traveler',minutes:2,
        stale:'Assembly · “I still see B in the open traveler. I’ve got unsaved notes in here.”',
        text:'Assembly · “The traveler shows C and all my notes are here. I can use this copy.”'},
      release_refresh:{label:'Ask Assembly to save notes and reopen',minutes:2,text:'Assembly saved the job notes and reopened the traveler. Ask them to compare the revision with the release notice.'}
    }
  });
  function newRelease(){
    return {phase:'inspect',evidence:[],ruledOut:[],hypothesis:null,authorized:false,fixApplied:false,technicalVerified:false,
      qualityVerified:false,assemblyStale:false,refreshed:false,assemblyVerified:false,completedDay:null};
  }
  function releasePhase(r){
    if(r.evidence.length<RELEASE.evidence.length)return 'inspect';
    if(!r.hypothesis)return 'diagnose';
    if(!r.authorized)return 'authorize';
    if(!r.fixApplied)return 'repair';
    if(!r.technicalVerified)return 'technical';
    return r.qualityVerified&&r.assemblyVerified?'complete':'requester';
  }
  function validateRelease(r,day){
    function unique(ids,choices){
      return Array.isArray(ids)&&new Set(ids).size===ids.length&&ids.every(function(id){return choices.some(function(choice){return choice.id===id;});});
    }
    assert(plain(r)&&unique(r.evidence,RELEASE.evidence),'Invalid drawing observations.');
    assert(unique(r.ruledOut,RELEASE.hypotheses)&&!r.ruledOut.includes(RELEASE.correctHypothesis),'Invalid drawing alternatives.');
    assert(r.hypothesis===null||r.hypothesis===RELEASE.correctHypothesis,'Unknown drawing diagnosis.');
    assert((!r.hypothesis&&!r.ruledOut.length)||r.evidence.length===RELEASE.evidence.length,'Missing drawing evidence.');
    ['authorized','fixApplied','technicalVerified','qualityVerified','assemblyStale','refreshed','assemblyVerified'].forEach(function(key){
      assert(typeof r[key]==='boolean','Invalid drawing step.');
    });
    assert((!r.authorized||r.hypothesis)&&(!r.fixApplied||r.authorized)&&(!r.technicalVerified||r.fixApplied),'Invalid publisher change.');
    assert((!r.qualityVerified&&!r.assemblyStale&&!r.refreshed&&!r.assemblyVerified)||r.technicalVerified,'Published copy not verified.');
    assert(!(r.assemblyStale&&r.refreshed)&&(!r.assemblyVerified||r.refreshed),'Invalid traveler verification.');
    assert(r.phase===releasePhase(r),'Drawing phase disagrees with the recorded work.');
    assert(r.phase==='complete'?integer(r.completedDay,1)&&r.completedDay<=day:r.completedDay===null,'Invalid drawing completion day.');
  }
  function applyRelease(next,action,payload,context,result){
    // Legacy V1 records have no release property. Install it only when this
    // transaction succeeds, never when opening the board or reading a save.
    var r=next.release||(next.release=newRelease()),step=RELEASE.steps[action];
    var message=step.text;
    function repeat(text){result.message='Earlier finding · '+text;}
    switch(action){
      case 'release_observe':{
        var e=RELEASE.evidence.find(function(item){return item.id===payload.evidenceId;});
        assert(e,'Unknown drawing observation.');
        if(r.evidence.includes(e.id))return repeat(e.text);
        r.evidence.push(e.id);message=e.text;break;
      }
      case 'release_hypothesis':{
        var h=RELEASE.hypotheses.find(function(item){return item.id===payload.hypothesisId;});
        assert(h,'Unknown drawing explanation.');
        if(r.ruledOut.includes(h.id)||r.hypothesis===h.id)return repeat(h.reason);
        assert(r.phase==='diagnose','Compare the four observations before selecting the cause.');
        if(h.id===RELEASE.correctHypothesis)r.hypothesis=h.id;
        else r.ruledOut.push(h.id);
        message=h.reason;break;
      }
      case 'release_authorize':
        if(r.authorized)return repeat(message);
        assert(r.phase==='authorize','Identify the publication fault before requesting approval.');
        r.authorized=true;break;
      case 'release_repair':
        if(r.fixApplied)return repeat(message);
        assert(r.phase==='repair','Get the release owner’s approval first.');
        assert(context.atDesk===true,'Return to Mike’s workstation to resume publication.');
        r.fixApplied=true;break;
      case 'release_technical':
        if(r.technicalVerified)return repeat(message);
        assert(r.phase==='technical','Resume the drawing publisher before comparing copies.');
        r.technicalVerified=true;break;
      case 'release_quality':
        assert(r.technicalVerified,'Verify the published copy before contacting Quality.');
        if(r.qualityVerified)return repeat(message);
        r.qualityVerified=true;break;
      case 'release_assembly':
        assert(r.technicalVerified,'Verify the published copy before contacting Assembly.');
        if(r.assemblyVerified)return repeat(message);
        if(r.assemblyStale)return repeat(step.stale);
        if(r.refreshed)r.assemblyVerified=true;
        else {r.assemblyStale=true;message=step.stale;}
        break;
      case 'release_refresh':
        if(r.refreshed)return repeat(message);
        assert(r.assemblyStale,'Check Assembly’s open traveler before asking for a refresh.');
        r.assemblyStale=false;r.refreshed=true;break;
      default:throw new Error('Unknown publication action.');
    }
    r.phase=releasePhase(r);
    if(r.phase==='complete'){
      r.completedDay=context.day;result.xp=25;result.rep=1;
      message+=' Both teams confirmed DT-214 C.';
    }
    result.changed=true;result.minutes=step.minutes;result.message=message;
  }
  var REMOTE_DEFINITIONS=freeze({
    remote_vpn_profile:{id:'remote_vpn_profile',title:'VPN stops before the tunnel opens',requester:'Nadia · remote design engineer',office:'London / remote',priority:2,slaMinutes:90,remoteAllowed:true,
      impact:'The engineer cannot retrieve the approved drawing for a customer review.',
      consent:'Nadia agrees to a scoped support session and keeps control of her device. No password or MFA code is requested.',
      evidence:[clue('public_access','Check ordinary connectivity','The approved public connectivity test succeeds; the local connection remains usable.'),clue('profile_version','Compare managed VPN profile','The device still uses the retired gateway profile. Device management offers its approved replacement.'),clue('gateway_status','Check gateway and sign-in logs','The current gateway is healthy and sign-in succeeds. The old profile attempts the retired address before tunnel setup.')],
      hypotheses:[cause('profile','Retired VPN profile','The old gateway address explains a failed tunnel despite healthy connectivity and sign-in.'),cause('password','Reset the user password','Sign-in succeeds. A password reset would not change the retired gateway address.'),cause('wifi','Replace the home router','The approved public test succeeds and the mismatch is in the managed VPN profile.')],correctHypothesis:'profile',
      authorization:'Nadia saves her work and approves refreshing only the managed VPN profile.',
      remediation:'Install the approved replacement VPN profile through device management and reconnect once.',
      technicalCheck:'Confirm the tunnel reaches the current gateway and the approved drawing service is reachable.',
      requesterCheck:'Nadia opens the correct drawing revision and confirms she can continue the review.',owner:'Network support'},
    remote_software_session:{id:'remote_software_session',title:'The remote workspace keeps asking for sign-in',requester:'Luis · remote coordinator',office:'Toronto / remote',priority:3,slaMinutes:180,remoteAllowed:true,
      impact:'The coordinator cannot open the approved team workspace to prepare tomorrow’s handoff.',
      consent:'Luis approves a limited application-support session and performs sign-in himself.',
      evidence:[clue('service_health','Check service health','The approved workspace service is healthy and colleagues can open the same project.'),clue('entitlement','Check assigned access','Luis still has the correct workspace entitlement and group membership.'),clue('session_log','Read application session log','The application reports an expired cached session after a policy refresh; the browser session succeeds.')],
      hypotheses:[cause('session','Expired application session','The entitlement and service remain valid; only this application’s cached session has expired.'),cause('permission','Grant administrator rights','The approved entitlement is already present; administrator rights would not repair the cached session.'),cause('outage','Declare a global service outage','The service and peer access are healthy, so the evidence does not support a global outage.')],correctHypothesis:'session',
      authorization:'Luis saves local edits and approves renewing only the affected application session.',
      remediation:'Use the application’s supported sign-out and managed sign-in flow; Luis completes authentication locally.',
      technicalCheck:'Confirm the managed application session is valid and the approved workspace opens.',
      requesterCheck:'Luis opens the assigned project, saves a test update and confirms the handoff work is usable.',owner:'Application support'},
    remote_display_damage:{id:'remote_display_damage',title:'A remote teammate’s display has a broken socket',requester:'Yuki · remote analyst',office:'Berlin / remote',priority:2,slaMinutes:120,remoteAllowed:false,
      impact:'The analyst has one usable laptop screen but cannot use the external display for a scheduled review.',
      consent:'Yuki agrees to show the fault with a scoped camera view and run safe external checks.',
      evidence:[clue('laptop_screen','Check built-in screen','The built-in screen and approved application work normally.'),clue('known_good','Compare a known-good lead','The same approved lead works with another display; reconnecting it gently does not restore this one.'),clue('socket_photo','Inspect the user-provided socket view','The display input socket is visibly damaged. No software setting can repair that physical connector.')],
      hypotheses:[cause('socket','Damaged display connector','The good lead and visible damaged socket identify a physical repair or replacement need.'),cause('driver','Reinstall the display driver','A driver change cannot repair a damaged connector.'),cause('account','Reset the user account','The account and built-in screen work; an account reset has no relation to the damaged socket.')],correctHypothesis:'socket',
      authorization:'Arrange a replacement with the local service owner; preserve the temporary built-in-screen workflow.',
      remediation:'Physical service is required. Record the device, evidence, temporary workaround and receiving owner.',
      technicalCheck:'A local technician must verify replacement hardware after delivery.',
      requesterCheck:'Yuki must confirm the replacement display supports the real task after local service.',owner:'Berlin hardware support'}
  });
  var ASSET_STATUS=['available','assigned','inspection','needs_repair','retired'];
  var PHASES=['queued','inspect','authorize','repair','technical','requester','complete'];
  var REQUEST_STATUS=['open','deferred','escalated','handed_off','complete'];
  function roomState(day){return {day:day,checks:[],verified:false,rewarded:false};}
  function create(day){
    assert(integer(day,1),'A valid shift day is required.');
    var items=[
      ['OPS-MAC-001','apple_laptop','needs_repair','Design engineer','Engineering'],
      ['OPS-MAC-002','apple_laptop','available','','IT stockroom'],
      ['OPS-MAC-003','apple_laptop','assigned','New starter','IT onboarding desk'],
      ['OPS-MEET-001','google_meet_kit','assigned','Harbor room','Harbor room'],
      ['OPS-TEAMS-001','teams_room_kit','assigned','Orchard room','Orchard room'],
      ['OPS-DSP-001','display','assigned','Reception coordinator','Reception'],
      ['OPS-DSP-002','display','available','','IT stockroom'],
      ['OPS-KBD-001','keyboard','available','','IT stockroom'],
      ['OPS-KBD-002','keyboard','assigned','Finance analyst','Finance'],
      ['OPS-MSE-001','mouse','available','','IT stockroom'],
      ['OPS-DOCK-001','usb_c_dock','assigned','Design engineer','Engineering'],
      ['OPS-PRN-001','printer','assigned','Accounts payable','Finance']
    ];
    var assets=items.map(function(row,i){var type=CATALOG[row[1]];return {id:row[0],serial:'TH-SIM-'+String(i+1).padStart(4,'0'),kind:row[1],model:type.model,status:row[2],assignee:row[3],location:row[4],acquiredDay:day,warrantyUntilDay:day+type.warrantyDays,lastVerifiedDay:0};});
    var remote={};
    Object.keys(REMOTE_DEFINITIONS).forEach(function(id){remote[id]={id:id,openedDay:day,openedClock:OPEN,phase:'queued',status:'open',consent:false,evidence:[],ruledOut:[],hypothesis:null,authorized:false,fixApplied:false,technicalVerified:false,requesterVerified:false,disposition:null,completedDay:null};});
    return {version:VERSION,revision:0,day:day,nextOrder:1,assets:assets,orders:[],rooms:{harbor_meet:roomState(day),orchard_teams:roomState(day)},roomAssets:{harbor_meet:'OPS-MEET-001',orchard_teams:'OPS-TEAMS-001'},roomAwards:{harbor_meet:0,orchard_teams:0},remote:remote,release:newRelease(),fieldAwards:{},ledger:[],stats:{assetMoves:0,remoteResolved:0,remoteHandedOff:0,roomChecks:0,roomsReady:0,spent:0}};
  }
  // INC-307 is a saved sequence of decisions. Replaying the sequence derives
  // every light, piece of evidence and work outcome, including after Continue.
  function step(label,minutes,requires,message,sound,physical){
    return {label,minutes,requires:requires?requires.split(' '):[],message,sound,physical:!!physical};
  }
  const WEST=freeze({
    receive:step('Ask what happened after the beep',2,'','Receiving · “The beep was good. Then the circle spun. I have six cartons here and no receipt.”','callback'),
    labels:step('Check the label desk',2,'receive','Label desk · “It still prints a test page. My last carton was 615. There’s nothing new in the list.”','callback'),
    call:step('Call Cedar room by phone',2,'receive','Cedar room · “The whole call dropped. We rang them back from East and got straight through.”','callback'),
    compare:step('Compare the two wings',2,'labels call','East can reach Receiving and the call service. West still has power. All three feeds stopped when SW-2 lost carrier on port 7.','clue'),
    app:step('Receiving service is down',2,'compare','An outage there would affect both wings. It also wouldn’t account for the call dropping.','reject'),
    power:step('The West Wing lost power',2,'compare','The scanner and printer still work locally. The floor switch is on backup power and its local ports are up.','reject'),
    link:step('One shared uplink is down',2,'compare','The wiring register maps the West Wing uplink to W-07. Inspect the path before requesting a change.','clue'),
    trace:step('Trace W-07',1,'link','W-07 runs to SW-2 port 7. The other three circuits have carrier.','trace',true),
    inspect:step('Inspect the connector',1,'trace','The plug sits short of the latch. The lead is intact. The port has no carrier.','inspect',true),
    authorize:step('Get clearance from Network Ops',1,'inspect','Network Ops confirms the maintenance crew is clear and approves reseating W-07 only. Receiving will hold new scans.','callback',true),
    seat:step('Seat the loose lead',2,'authorize','The latch clicks. Port 7 lights up. Keep the batch on hold until you check both directions.','seat',true),
    test:step('Verify the path in both directions',2,'seat','Carrier steady. The West test station reached the service and received its reply. Three callbacks are still open.','linkup'),
    meeting:step('Rejoin from Cedar room',2,'test','Cedar room · “We’re back in our own room. They can see the sample and hear us.”','callback'),
    sync:step('Read the pending scanner batch',2,'test','Six pending scans, but the server has a receipt for carton 616. The acknowledgement was lost when the link dropped.','clue'),
    resend:step('Replay all six scans',2,'sync','Preview stopped. Carton 616 is already on the order. Sending all six would count it twice.','reject'),
    reconcile:step('Match 616 and send only 617–621',2,'sync','Receipt matched to 616. Five new receipts returned. Nothing remains in the retry queue.','repair'),
    scan:step('Confirm the count with Receiving',2,'reconcile','Receiving · “Six on the pallet, six on the order. I’ve released them to the label desk.”','callback'),
    print:step('Check the six printed labels',2,'scan','Label desk · “Six labels. I checked them against the cartons. One of each.”','callback')
  });
  function westAllowed(a,id){
    return own(WEST,id)&&!a.includes(id)&&WEST[id].requires.every(x=>a.includes(x))&&
      !(['app','power'].includes(id)&&a.includes('link'))&&!(id==='resend'&&a.includes('reconcile'));
  }
  function westState(a){
    assert(Array.isArray(a)&&a.length<=Object.keys(WEST).length,'Invalid West Wing history.');
    const seen=[];
    for(const id of a){
      assert(typeof id==='string'&&westAllowed(seen,id),'Invalid West Wing sequence. The existing save is unchanged.');
      seen.push(id);
    }
    const has=id=>seen.includes(id);
    const verified=['meeting','scan','print'].filter(has).length;
    return {events:seen,verified,complete:verified===3,traced:has('trace'),inspected:has('inspect'),authorized:has('authorize'),fixed:has('seat')};
  }
  function applyWest(next,id,context,result){
    const a=next.west||(next.west=[]);
    assert(own(WEST,id),'Unknown West Wing action.');
    const task=WEST[id];
    if(task.physical)assert(context.atRack===true,'Return to the West Wing patch rack for this step.');
    if(a.includes(id)){result.message=task.message;return;}
    assert(westAllowed(a,id),'Check the current work order before taking this action.');
    a.push(id);
    const done=westState(a).complete;
    Object.assign(result,{changed:true,minutes:task.minutes,message:task.message,xp:done?30:0,rep:done?1:0,sound:done?'restored':task.sound});
  }
  // The cart is a temporary conference endpoint, independent of the two
  // installed room kits. Each shift starts a fresh, deterministic call.
  const PROBE=freeze({
    choices:{
      duplicate:'Disconnect guest laptop audio only',
      input:'Select the table microphone',
      output:'Route playback to the cart speakers'
    },
    faults:[
      {id:'duplicate',symptom:'“I hear the end of my own sentence twice.”',local:'One clean pair at the cart. The room microphone is selected.',remote:'Two copies, 368 ms apart. The guest laptop and the cart both joined with audio.',localCue:'probe',farCue:'reverb',fix:'The laptop stays in the call for slides only. The cart now handles all room audio.'},
      {id:'input',symptom:'“You sound like you’re at the far end of a hallway.”',local:'Both notes are clear at the table. Speaker output is on the cart.',remote:'Quiet, muffled pair. The camera microphone is active across the room. The table microphone is idle.',localCue:'probe',farCue:'faint',fix:'The table microphone now feeds the call. The camera still provides video.'},
      {id:'output',symptom:'“I can hear you, but nobody turns when I speak.”',local:'Faint pair at the display. The screen took over playback when the slides were connected.',remote:'Clean pair at the other office. The table microphone is sending normally.',localCue:'faint',farCue:'probe',fix:'Playback is back on the cart speakers. Slides still appear on the display.'}
    ]
  });
  function probeState(record,day){
    const fault=PROBE.faults[(day-1)%PROBE.faults.length], log=record.soundcheck;
    const events=log?.day===day?log.events:[];
    const has=x=>events.includes(x);
    return {day,fault,events:events.slice(),tested:has('local')&&has('return'),fixed:has(fault.id),retested:has('retest'),done:has('confirm'),bridge:has('bridge')};
  }
  function probeAllowed(state,id){
    if(state.events.includes(id))return false;
    if(['local','return'].includes(id))return true;
    if(own(PROBE.choices,id))return state.tested&&!state.fixed;
    if(id==='retest')return state.fixed;
    if(id==='confirm')return state.retested;
    return id==='bridge'&&state.done;
  }
  function validateProbe(record){
    const log=record.soundcheck;
    assert(plain(log)&&integer(log.day,1)&&log.day<=record.day&&Array.isArray(log.events)&&log.events.length>0&&log.events.length<=8,'Invalid sound check record.');
    const history={soundcheck:{day:log.day,events:[]}};
    for(const id of log.events){
      assert(typeof id==='string'&&probeAllowed(probeState(history,log.day),id),'Invalid sound check sequence.');
      history.soundcheck.events.push(id);
    }
    if(log.events.includes('bridge'))assert(record.west?.includes('call'),'Missing Cedar room request.');
  }
  function applyProbe(next,id,ctx,result){
    const state=probeState(next,ctx.day), f=state.fault;
    assert(id==='bridge'||ctx.atCart===true,'Walk to the training bay AV cart first.');
    if(state.events.includes(id)){result.message='Already recorded this shift.';return;}
    assert(probeAllowed(state,id),'Compare both ends of the call, make one supported change and retest before sign-off.');
    let sound='switch',minutes=2,message;
    if(id==='bridge'){
      assert(next.west?.includes('call')&&!next.west.includes('test'),'Cedar needs a fallback only while the West Wing link is down.');
      message='Cedar rejoined from the East cart. Check the original room again after the repair.';
      sound='phone'; minutes=1;
    }else if(id==='local'){sound=f.localCue;message=f.local;}
    else if(id==='return'){sound=f.farCue;message=f.remote;}
    else if(id==='retest'){sound='probe';message='One clear pair at each end. The guest can still present. Ask the host to confirm a real exchange.';}
    else if(id==='confirm'){
      message='Host · “I asked about slide three. They answered straight away. The crew at the back heard every word.”';
      sound='ready';result.xp=15;
    }else if(id===f.id){message=f.fix;minutes=3;}
    else{
      message={duplicate:'Only the cart has joined with audio. There is no second path to remove.',input:'The table microphone is already selected. Changing its gain would affect the outgoing signal.',output:'Playback is already on the cart speakers. The room heard the test clearly.'}[id]+' No change made.';
      sound='error';
    }
    next.soundcheck={day:ctx.day,events:state.events.concat(id)};
    Object.assign(result,{changed:true,message,sound,minutes});
  }
  function validate(record){
    assert(plain(record)&&record.version===VERSION,'Unsupported workplace record.');
    assert(integer(record.revision)&&integer(record.day,1)&&integer(record.nextOrder,1),'Malformed workplace revision or day.');
    if(own(record,'west'))westState(record.west);
    if(own(record,'soundcheck'))validateProbe(record);
    if(own(record,'release'))validateRelease(record.release,record.day);
    assert(Array.isArray(record.assets)&&record.assets.length<=40&&Array.isArray(record.orders)&&record.orders.length<=17,'Malformed asset or purchase register.');
    var tags=new Set(),serials=new Set();
    record.assets.forEach(function(asset){
      assert(plain(asset)&&text(asset.id,40)&&text(asset.serial,60)&&own(CATALOG,asset.kind),'Malformed asset identity.');
      assert(!tags.has(asset.id)&&!serials.has(asset.serial),'Duplicate asset tag or serial.');tags.add(asset.id);serials.add(asset.serial);
      assert(asset.model===CATALOG[asset.kind].model&&ASSET_STATUS.includes(asset.status),'Unknown asset model or status.');
      assert(typeof asset.assignee==='string'&&asset.assignee.length<=100&&text(asset.location,100),'Malformed asset assignment.');
      assert(asset.status!=='assigned'||text(asset.assignee),'Assigned asset needs a named owner.');
      assert(asset.status!=='available'||asset.assignee==='','Available stock cannot remain assigned.');
      assert(integer(asset.acquiredDay,1)&&integer(asset.warrantyUntilDay,asset.acquiredDay)&&integer(asset.lastVerifiedDay)&&asset.lastVerifiedDay<=record.day,'Malformed asset lifecycle dates.');
    });
    var orderIds=new Set(),counts={};
    record.orders.forEach(function(order,index){
      assert(plain(order)&&order.id==='PO-'+String(index+1).padStart(4,'0')&&!orderIds.has(order.id)&&own(CATALOG,order.catalogId),'Malformed or duplicate purchase order.');orderIds.add(order.id);
      assert(integer(order.createdDay,1)&&order.dueDay===order.createdDay+1&&['ordered','received'].includes(order.status),'Malformed delivery state.');
      assert(order.cost===CATALOG[order.catalogId].price,'Purchase cost disagrees with the catalog.');
      counts[order.catalogId]=(counts[order.catalogId]||0)+1;assert(counts[order.catalogId]<=CATALOG[order.catalogId].limit,'Catalog allocation exceeded.');
      if(order.status==='received')assert(text(order.assetId,40)&&record.assets.some(function(a){return a.id===order.assetId&&a.kind===order.catalogId;})&&integer(order.receivedDay,order.dueDay),'Received order is missing its delivered asset.');
      else assert(order.assetId===null&&order.receivedDay===null,'Undelivered order cannot contain a received asset.');
    });
    assert(record.nextOrder===record.orders.length+1,'Purchase sequence is invalid.');
    assert(plain(record.rooms)&&Object.keys(record.rooms).length===Object.keys(ROOMS).length,'Malformed room checklist register.');
    assert(plain(record.roomAssets)&&Object.keys(record.roomAssets).length===2&&plain(record.roomAwards)&&Object.keys(record.roomAwards).length===2,'Malformed room equipment or reward register.');
    Object.keys(ROOMS).forEach(function(id){
      var room=record.rooms[id],def=ROOMS[id];
      assert(record.assets.some(function(a){return a.id===record.roomAssets[id]&&a.kind===def.assetKind;}),'Room equipment reference is invalid.');
      assert(integer(record.roomAwards[id])&&record.roomAwards[id]<=record.day,'Malformed room reward day.');
      assert(plain(room)&&room.day===record.day&&Array.isArray(room.checks),'Malformed room checklist.');
      assert(room.checks.every(function(key,i,all){return def.checks.some(function(c){return c.id===key;})&&all.indexOf(key)===i;}),'Unknown or duplicate room check.');
      assert(typeof room.verified==='boolean'&&typeof room.rewarded==='boolean'&&room.verified===(room.checks.length===def.checks.length)&&room.rewarded===room.verified,'Room verification flags disagree.');
      if(room.checks.includes('cross_office'))assert(room.verified,'Cross-office confirmation requires every local check.');
    });
    assert(plain(record.remote)&&Object.keys(record.remote).length===Object.keys(REMOTE_DEFINITIONS).length,'Malformed remote request register.');
    Object.keys(REMOTE_DEFINITIONS).forEach(function(id){
      var req=record.remote[id],def=REMOTE_DEFINITIONS[id];
      assert(plain(req)&&req.id===id&&integer(req.openedDay,1)&&integer(req.openedClock)&&req.openedClock<CLOSE,'Malformed remote request.');
      assert(PHASES.includes(req.phase)&&REQUEST_STATUS.includes(req.status),'Unknown remote phase or status.');
      assert(Array.isArray(req.evidence)&&req.evidence.every(function(key,i,all){return def.evidence.some(function(e){return e.id===key;})&&all.indexOf(key)===i;}),'Unknown or duplicate remote observation.');
      assert(Array.isArray(req.ruledOut)&&req.ruledOut.every(function(key,i,all){return key!==def.correctHypothesis&&def.hypotheses.some(function(h){return h.id===key;})&&all.indexOf(key)===i;}),'Invalid remote rejected hypothesis.');
      var phase=PHASES.indexOf(req.phase);
      assert(req.consent===(phase>=1)&&req.authorized===(phase>=3)&&req.fixApplied===(phase>=4)&&req.technicalVerified===(phase>=5)&&req.requesterVerified===(phase>=6),'Remote phase and verification flags disagree.');
      assert(req.hypothesis===(phase>=2?def.correctHypothesis:null),'Unsupported remote diagnosis.');
      if(phase>=2)assert(req.evidence.length===def.evidence.length,'Remote diagnosis is missing evidence.');
      if(phase===0)assert(!req.evidence.length&&!req.ruledOut.length,'Observations require requester consent.');
      assert(def.remoteAllowed||phase<3,'A physical fault cannot receive a remote repair.');
      assert((req.status==='complete')===(phase===6),'Remote completion does not match verification.');
      assert(req.completedDay===(phase===6?req.completedDay:null)&&(phase!==6||integer(req.completedDay,req.openedDay)),'Malformed remote completion day.');
      if(['deferred','escalated','handed_off'].includes(req.status))assert(plain(req.disposition)&&text(req.disposition.reason,220)&&text(req.disposition.owner,100)&&integer(req.disposition.day,req.openedDay),'A support handoff needs its reason and receiving owner.');
      if(req.status==='handed_off')assert(!req.requesterVerified,'Handoff cannot claim requester restoration.');
    });
    assert(plain(record.fieldAwards)&&Object.keys(record.fieldAwards).every(function(id){return FIELD_IDS.includes(id)&&integer(record.fieldAwards[id],1)&&record.fieldAwards[id]<=record.day;}),'Malformed field reward register.');
    assert(Array.isArray(record.ledger)&&record.ledger.length<=80,'Malformed workplace log.');
    record.ledger.forEach(function(event){assert(plain(event)&&integer(event.revision,1)&&event.revision<=record.revision&&integer(event.day,1)&&text(event.action,60)&&text(event.message,500),'Malformed workplace log event.');});
    assert(plain(record.stats)&&['assetMoves','remoteResolved','remoteHandedOff','roomChecks','roomsReady','spent'].every(function(key){return integer(record.stats[key]);}),'Malformed workplace counters.');
    assert(record.stats.spent===record.orders.reduce(function(total,order){return total+order.cost;},0),'Purchase spending does not match the orders.');
    assert(record.stats.remoteResolved===Object.keys(record.remote).filter(function(id){return record.remote[id].status==='complete';}).length&&record.stats.remoteHandedOff===Object.keys(record.remote).filter(function(id){return record.remote[id].status==='handed_off';}).length,'Remote counters disagree with recorded outcomes.');
    return record;
  }
  function available(record,kind){validate(record);return record.assets.filter(function(a){return a.status==='available'&&(!kind||a.kind===kind);}).map(copy);}
  function priority(request,context){
    var def=REMOTE_DEFINITIONS[request&&request.id];assert(def,'Unknown remote request.');
    var day=Number(context&&context.day)||request.openedDay,clock=Number(context&&context.clock)||OPEN;
    var elapsed=Math.max(0,(day-request.openedDay)*(CLOSE-OPEN)+clock-request.openedClock);
    return Math.max(1,def.priority-Math.floor(elapsed/def.slaMinutes));
  }
  function remainingMinutes(req){
    var def=REMOTE_DEFINITIONS[req.id],phase=PHASES.indexOf(req.phase);
    if(req.phase==='complete'||req.status==='handed_off')return 0;
    if(!def.remoteAllowed)return (phase===0?2:0)+Math.max(0,3-req.evidence.length)*2+(phase<2?2:0)+2;
    return (phase===0?2:0)+Math.max(0,3-req.evidence.length)*2+(phase<2?2:0)+(phase<3?1:0)+(phase<4?5:0)+(phase<5?3:0)+(phase<6?3:0);
  }
  function admission(record,requestId,context){
    var req=record.remote[requestId];assert(req,'Unknown remote request.');
    var p=priority(req,context),local=context.urgentLocalPriority;
    if(req.status==='complete'||req.status==='handed_off')return {allowed:false,priority:p,reason:req.status==='complete'?'The requester already verified this task.':'The receiving team owns the physical handoff.'};
    if(req.phase==='queued'&&p>1&&record.west?.includes('link')&&!record.west.includes('test')){
      return {allowed:false,priority:p,reason:'Three West Wing teams are offline. Verify the uplink before starting lower-priority support.'};
    }
    if(Number.isFinite(local)&&local<p)return {allowed:false,priority:p,reason:'A higher-priority office incident needs attention first. Defer or hand off this request with an owner.'};
    if(context.clock+remainingMinutes(req)>CLOSE)return {allowed:false,priority:p,reason:'There is not enough shift time for the remaining support and verification. Record a handoff.'};
    return {allowed:true,priority:p,reason:'Support can proceed within the remaining shift.'};
  }
  function summary(record,context){
    validate(record);context=context||{day:record.day,clock:OPEN};
    var stock={};Object.keys(CATALOG).forEach(function(id){stock[id]=record.assets.filter(function(a){return a.kind===id&&a.status==='available';}).length;});
    var rooms=Object.keys(ROOMS).map(function(id){var current=record.rooms[id],checks=current.day===context.day?current.checks:[];return {id:id,label:ROOMS[id].label,stationId:ROOMS[id].stationId,checks:checks.slice(),ready:checks.length===ROOMS[id].checks.length,total:ROOMS[id].checks.length};});
    var remote=Object.keys(REMOTE_DEFINITIONS).map(function(id){var req=record.remote[id];return Object.assign(copy(req),{definition:REMOTE_DEFINITIONS[id],priority:priority(req,context),admission:admission(record,id,context),remainingMinutes:remainingMinutes(req)});});
    remote.sort(function(a,b){return a.priority-b.priority||a.openedDay-b.openedDay||a.openedClock-b.openedClock||a.id.localeCompare(b.id);});
    var release=Object.assign(copy(record.release||newRelease()),{definition:RELEASE});
    return {revision:record.revision,day:context.day,release:release,stock:stock,assets:record.assets.map(copy),orders:record.orders.map(copy),rooms:rooms,remote:remote,stats:copy(record.stats),fieldCompleted:Object.keys(record.fieldAwards).length,remoteResolved:remote.filter(function(r){return r.status==='complete';}).length,remoteOpen:remote.filter(function(r){return !['complete','handed_off'].includes(r.status);}).length,remoteHandedOff:remote.filter(function(r){return r.status==='handed_off';}).length};
  }
  function apply(record,action,payload,context){
    validate(record);payload=payload||{};context=context||{};
    assert(plain(payload)&&payload.expectedRevision===record.revision,'This workplace view is stale. Reopen it before changing the record.');
    assert(integer(context.day,record.day)&&Number.isFinite(context.clock)&&context.clock>=OPEN&&context.clock<=CLOSE&&Number.isFinite(context.budget)&&context.budget>=0,'A valid active shift, clock and budget are required.');
    var next=copy(record),result={changed:false,minutes:0,cost:0,xp:0,rep:0,message:''};
    if(context.day>next.day){next.day=context.day;Object.keys(ROOMS).forEach(function(id){next.rooms[id]=roomState(context.day);});}
    function changed(message,minutes){result.changed=true;result.message=message;result.minutes=minutes||0;}
    function asset(id){var a=next.assets.find(function(item){return item.id===id;});assert(a,'Unknown asset tag.');return a;}
    function remote(id){assert(own(REMOTE_DEFINITIONS,id),'Unknown remote request.');return next.remote[id];}
    function openRequest(req){assert(req.status==='open','Resume or review the recorded handoff before continuing this request.');var allowed=admission(next,req.id,context);assert(allowed.allowed,allowed.reason);}
    function roomAssetChanged(id,replacementId){Object.keys(ROOMS).forEach(function(roomId){if(next.roomAssets[roomId]===id){var r=next.rooms[roomId];r.checks=[];r.verified=false;r.rewarded=false;if(replacementId)next.roomAssets[roomId]=replacementId;}});}
    switch(action){
      case 'checkout':{
        var a=asset(payload.assetId);assert(a.status==='available','That asset is not available stock.');assert(text(payload.assignee,100),'Name the assigned teammate or room.');
        var location=payload.location||payload.assignee+' desk';assert(text(location,100),'Record a valid destination.');
        a.status='assigned';a.assignee=payload.assignee.trim();a.location=location.trim();next.stats.assetMoves++;changed(a.id+' checked out to '+a.assignee+'.',4);break;
      }
      case 'return':{
        var a=asset(payload.assetId);assert(a.status==='assigned','Only an assigned asset can be returned.');
        a.status='inspection';a.assignee='';a.location='IT inspection bench';roomAssetChanged(a.id);next.stats.assetMoves++;changed(a.id+' returned for inspection; it is not available stock yet.',4);break;
      }
      case 'inspect':{
        var a=asset(payload.assetId);assert(a.status==='inspection','Only a returned asset awaiting inspection can enter available stock.');
        a.status='available';a.assignee='';a.location='IT stockroom';a.lastVerifiedDay=context.day;changed(a.id+' passes the inventory condition and managed-data check; ready for checkout.',5);break;
      }
      case 'reconcile':{
        var a=asset(payload.assetId);assert(a.status!=='retired','Retired equipment is preserved in the lifecycle record.');assert(payload.serial===a.serial,'The scanned serial does not match this asset tag. Investigate the discrepancy.');
        if(a.lastVerifiedDay===context.day){result.message='This asset was already reconciled today.';break;}
        a.lastVerifiedDay=context.day;changed(a.id+' tag, serial, assignment and location reconciled.',2);break;
      }
      case 'mark_repair':{
        var a=asset(payload.assetId);assert(['available','assigned','inspection'].includes(a.status),'This asset cannot enter repair from its current status.');
        a.status='needs_repair';roomAssetChanged(a.id);changed(a.id+' removed from service and marked for repair or replacement.',2);break;
      }
      case 'repair_asset':{
        var a=asset(payload.assetId);assert(a.status==='needs_repair','Only equipment marked for repair can receive a bench repair.');
        assert(context.budget>=REPAIR.cost,'The workplace budget cannot cover this bench repair.');
        a.status='inspection';a.location='IT inspection bench';a.lastVerifiedDay=0;roomAssetChanged(a.id);result.cost=REPAIR.cost;
        changed(a.id+' completed its approved bench repair ($'+REPAIR.cost+' / '+REPAIR.minutes+' min). Inspect the returned hardware before checkout'+(a.assignee?' for '+a.assignee:'')+'.',REPAIR.minutes);break;
      }
      case 'retire':{
        var a=asset(payload.assetId);assert(a.status==='needs_repair','Inspect and mark a failed device before retiring it.');
        if(Object.keys(ROOMS).some(function(id){return ROOMS[id].assetKind===a.kind;})){
          var recoverable=next.assets.some(function(other){return other.id!==a.id&&other.kind===a.kind&&other.status!=='retired';});
          var pending=next.orders.some(function(order){return order.catalogId===a.kind&&order.status==='ordered';});
          var remaining=next.orders.filter(function(order){return order.catalogId===a.kind;}).length<CATALOG[a.kind].limit;
          assert(recoverable||pending||remaining,'This is the last recoverable room kit and its procurement allocation is exhausted. Use the bench repair path instead of retiring it.');
        }
        a.status='retired';a.location='IT retirement hold';a.assignee='';roomAssetChanged(a.id);next.stats.assetMoves++;changed(a.id+' retired. Its tag and serial remain in the asset history.',4);break;
      }
      case 'replace':{
        var a=asset(payload.assetId),spare=asset(payload.spareId);assert(a.id!==spare.id&&a.status==='needs_repair','Choose a failed asset and a different replacement.');
        assert(spare.kind===a.kind&&spare.status==='available','A matching available spare is required.');assert(text(a.assignee,100),'The failed asset must have an assigned owner to receive the replacement.');
        spare.status='assigned';spare.assignee=a.assignee;spare.location=a.location;spare.lastVerifiedDay=context.day;a.status='retired';a.assignee='';a.location='IT retirement hold';roomAssetChanged(a.id,spare.id);next.stats.assetMoves+=2;
        changed(spare.id+' replaces '+a.id+' for '+spare.assignee+'; the old serial is retained as retired.',8);break;
      }
      case 'order':{
        assert(own(CATALOG,payload.catalogId),'Unknown procurement item.');var item=CATALOG[payload.catalogId],count=next.orders.filter(function(o){return o.catalogId===item.id;}).length;
        assert(count<item.limit,'The approved procurement allocation for this item is exhausted.');assert(context.budget>=item.price,'The workplace budget cannot cover this order.');
        var id='PO-'+String(next.nextOrder++).padStart(4,'0');next.orders.push({id:id,catalogId:item.id,cost:item.price,createdDay:context.day,dueDay:context.day+1,status:'ordered',assetId:null,receivedDay:null});result.cost=item.price;next.stats.spent+=item.price;
        changed(id+' ordered: '+item.label+'. Delivery is available next shift.',3);break;
      }
      case 'receive':{
        var order=next.orders.find(function(o){return o.id===payload.orderId;});assert(order&&order.status==='ordered','That order is not awaiting delivery.');assert(context.day>=order.dueDay,'This delivery has not reached the site yet.');
        var item=CATALOG[order.catalogId],id='OPS-NEW-'+order.id.slice(3);assert(!next.assets.some(function(a){return a.id===id||a.serial==='TH-DELIVERY-'+order.id;}),'Delivery identity already exists.');
        next.assets.push({id:id,serial:'TH-DELIVERY-'+order.id,kind:item.id,model:item.model,status:'inspection',assignee:'',location:'IT inspection bench',acquiredDay:context.day,warrantyUntilDay:context.day+item.warrantyDays,lastVerifiedDay:0});
        order.status='received';order.assetId=id;order.receivedDay=context.day;changed(order.id+' received. Inspect '+id+' before checkout.',4);break;
      }
      case 'commission_room':{
        assert(own(ROOMS,payload.roomId),'Unknown meeting room.');var def=ROOMS[payload.roomId],kit=asset(payload.assetId),previous=asset(next.roomAssets[payload.roomId]);
        assert(context.atRoom===payload.roomId,'Visit this meeting room to commission its hardware.');
        assert(kit.kind===def.assetKind&&kit.status==='assigned'&&kit.assignee===def.assignee,'Commission a matching inspected kit checked out to '+def.assignee+'.');
        if(kit.id===previous.id){result.message='This kit is already commissioned to the room; run the readiness checks.';break;}
        assert(previous.status!=='assigned'||previous.assignee!==def.assignee,'Return or mark the current room kit out of service before commissioning its replacement.');
        roomAssetChanged(previous.id,kit.id);kit.location=def.assignee;kit.lastVerifiedDay=context.day;next.stats.assetMoves++;
        changed(kit.id+' commissioned to '+def.assignee+'. Complete every readiness check before the room is reported ready.',5);break;
      }
      case 'room_check':{
        assert(own(ROOMS,payload.roomId),'Unknown meeting room.');var def=ROOMS[payload.roomId],r=next.rooms[payload.roomId],item=def.checks.find(function(c){return c.id===payload.checkId;});assert(item,'Unknown room readiness check.');
        assert(context.atRoom===payload.roomId,'Visit this meeting room to perform its readiness check.');var kit=asset(next.roomAssets[payload.roomId]);assert(kit.status==='assigned'&&kit.assignee===def.assignee,'The room kit is out of service; restore its assigned hardware first.');
        if(r.checks.includes(item.id)){result.message='This room check is already recorded for today.';break;}
        item.blockedBy.forEach(function(id){assert(context.fieldCases&&context.fieldCases[id]&&context.fieldCases[id].phase==='complete','Resolve and verify '+id.replace(/_/g,' ')+' before passing this room check.');});
        if(item.id==='cross_office')assert(r.checks.length===def.checks.length-1,'Complete the local room checks before the cross-office call.');
        r.checks.push(item.id);next.stats.roomChecks++;changed(item.detail,item.id==='cross_office'?3:2);
        if(r.checks.length===def.checks.length){r.verified=true;r.rewarded=true;if(next.roomAwards[payload.roomId]!==context.day){next.roomAwards[payload.roomId]=context.day;next.stats.roomsReady++;result.xp=10;result.rep=1;}result.message=def.label+' ready: '+def.partner+' confirmed a working meeting.';}
        break;
      }
      case 'field_complete':{
        assert(FIELD_IDS.includes(payload.caseId),'Unknown workplace field case.');assert(context.fieldCases&&context.fieldCases[payload.caseId]&&context.fieldCases[payload.caseId].phase==='complete','Requester verification is required before the field-service reward.');
        if(own(next.fieldAwards,payload.caseId)){result.message='This field-service outcome was already credited.';break;}
        next.fieldAwards[payload.caseId]=context.day;result.xp=15;result.rep=1;changed('Verified field-service outcome recorded in the shift report.',0);break;
      }
      case 'remote_consent':{
        var req=remote(payload.requestId);openRequest(req);assert(req.phase==='queued','Requester consent was already recorded.');req.consent=true;req.phase='inspect';changed(REMOTE_DEFINITIONS[req.id].consent,2);break;
      }
      case 'remote_observe':{
        var req=remote(payload.requestId);openRequest(req);assert(req.phase==='inspect'&&req.consent,'Obtain requester consent before remote inspection.');var def=REMOTE_DEFINITIONS[req.id],e=def.evidence.find(function(c){return c.id===payload.evidenceId;});assert(e,'Unknown observation for this remote request.');
        if(req.evidence.includes(e.id)){result.message=e.text;break;}req.evidence.push(e.id);changed(e.text,2);break;
      }
      case 'remote_hypothesis':{
        var req=remote(payload.requestId);openRequest(req);assert(req.phase==='inspect'&&req.evidence.length===3,'Gather the independent remote observations before choosing a cause.');var def=REMOTE_DEFINITIONS[req.id],h=def.hypotheses.find(function(c){return c.id===payload.hypothesisId;});assert(h,'Unknown remote hypothesis.');
        if(h.id!==def.correctHypothesis){if(req.ruledOut.includes(h.id)){result.message=h.reason;break;}req.ruledOut.push(h.id);changed(h.reason,2);break;}
        req.hypothesis=h.id;req.phase='authorize';changed(h.reason,2);break;
      }
      case 'remote_authorize':{
        var req=remote(payload.requestId);openRequest(req);var def=REMOTE_DEFINITIONS[req.id];assert(def.remoteAllowed,'This physical fault requires a named local handoff, not a remote repair.');assert(req.phase==='authorize','Support the remote cause before authorizing a change.');req.authorized=true;req.phase='repair';changed(def.authorization,1);break;
      }
      case 'remote_repair':{
        var req=remote(payload.requestId);openRequest(req);var def=REMOTE_DEFINITIONS[req.id];assert(def.remoteAllowed,'This physical fault cannot be repaired remotely.');assert(req.phase==='repair'&&req.authorized,'Approve the bounded remote change before applying it.');req.fixApplied=true;req.phase='technical';changed(def.remediation,5);break;
      }
      case 'remote_technical':{
        var req=remote(payload.requestId);openRequest(req);assert(req.phase==='technical'&&req.fixApplied,'Apply the authorized repair before technical verification.');req.technicalVerified=true;req.phase='requester';changed(REMOTE_DEFINITIONS[req.id].technicalCheck,3);break;
      }
      case 'remote_requester':{
        var req=remote(payload.requestId);openRequest(req);assert(req.phase==='requester'&&req.technicalVerified,'Technical verification is required before the requester confirms the task.');req.requesterVerified=true;req.phase='complete';req.status='complete';req.completedDay=context.day;next.stats.remoteResolved++;result.xp=20;result.rep=1;changed(REMOTE_DEFINITIONS[req.id].requesterCheck,3);break;
      }
      case 'remote_defer':case 'remote_escalate':case 'remote_handoff':{
        var req=remote(payload.requestId);assert(!['complete','handed_off'].includes(req.status),'A completed or handed-off request cannot be reassigned here.');assert(text(payload.reason,220)&&text(payload.owner,100),'Record a reason and the receiving owner.');
        var status=action==='remote_defer'?'deferred':action==='remote_escalate'?'escalated':'handed_off';
        if(req.status===status&&req.disposition&&req.disposition.reason===payload.reason.trim()&&req.disposition.owner===payload.owner.trim()){result.message='This handoff is already recorded.';break;}
        req.status=status;req.disposition={reason:payload.reason.trim(),owner:payload.owner.trim(),day:context.day,clock:context.clock};if(status==='handed_off')next.stats.remoteHandedOff++;
        changed('Request '+status.replace('_',' ')+' to '+req.disposition.owner+'. '+req.disposition.reason+' Restoration remains unverified.',2);break;
      }
      case 'remote_resume':{
        var req=remote(payload.requestId);assert(['deferred','escalated'].includes(req.status),'Only a deferred or escalated request can be resumed here.');var allowed=admission(next,req.id,context);assert(allowed.allowed&&context.clock+remainingMinutes(req)+1<=CLOSE,allowed.allowed?'There is not enough shift time to resume and verify this request.':allowed.reason);req.status='open';req.disposition=null;changed('Support resumed at the last verified step; requester consent and observations are retained.',1);break;
      }
      default:
        if(typeof action==='string'&&action.startsWith('probe_')){
          const key=action.slice(6);
          assert(['local','return','fix','retest','confirm','bridge'].includes(key),'Unknown sound check action.');
          if(key==='fix')assert(typeof payload.choice==='string'&&own(PROBE.choices,payload.choice),'Unknown audio setting.');
          applyProbe(next,key==='fix'?payload.choice:key,context,result);break;
        }
        if(typeof action==='string'&&action.startsWith('west_')){applyWest(next,action.slice(5),context,result);break;}
        assert(typeof action==='string'&&own(RELEASE.steps,action),'Unknown workplace action.');
        applyRelease(next,action,payload,context,result);
    }
    assert(context.clock+result.minutes<=CLOSE,'There is not enough shift time for this action. Record it next shift.');
    if(!result.changed)return result;
    next.revision=record.revision+1;next.ledger.push({revision:next.revision,day:context.day,action:action,message:result.message});next.ledger=next.ledger.slice(-80);validate(next);
    Object.keys(record).forEach(function(key){delete record[key];});Object.keys(next).forEach(function(key){record[key]=next[key];});return result;
  }
  return freeze({VERSION:VERSION,CATALOG:CATALOG,REPAIR:REPAIR,ROOMS:ROOMS,RELEASE:RELEASE,WEST,westState,PROBE,probeState,REMOTE_DEFINITIONS:REMOTE_DEFINITIONS,FIELD_IDS:FIELD_IDS,create:create,validate:validate,apply:apply,summary:summary,priority:priority,admission:admission,available:available});
});
