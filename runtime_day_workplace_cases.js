/* Optional workplace service calls, loaded when the Day expansion opens.
 * Definitions only. The existing Day case and world owners control progression,
 * proximity, persistence and presentation; loading this file changes no state.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.TechOpsDayWorkplaceCases = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function freeze(value) {
    Object.keys(value).forEach(function (key) {
      if (value[key] && typeof value[key] === 'object') freeze(value[key]);
    });
    return Object.freeze(value);
  }
  function evidence(id, label, text, surface, x, y, w, h) {
    return { id: id, label: label, text: text, surface: surface, hotspot: { x: x, y: y, w: w, h: h } };
  }
  function hypothesis(id, label, reason) {
    return { id: id, label: label, reason: reason };
  }
  var CASES = {
    meet_room_audio: {
      id: 'meet_room_audio', repairSurface: 'physical', title: 'We Can See You. We Cannot Hear You.',
      deviceKind: 'meeting_room', deviceLabel: 'Harbor Google Meet room kit', roomId: 'office', zoneId: 'exec', requester: 'Harbor meeting host',
      humanNeed: 'The New Haven team must speak and listen to its London teammates during the scheduled design review.',
      symptom: 'The Google Meet room joins the call and receives sound, but nobody in London can hear the room.',
      evidence: [
        evidence('room_mic_lead', 'Inspect the labeled microphone lead', 'The tabletop microphone has no power indicator. Its labeled USB lead is half-seated at the room hub; the speaker and camera leads remain seated.', 'physical', 44, 68, 23, 17),
        evidence('meet_audio_devices', 'Read room audio devices', 'Google Meet hardware lists the room speaker, but the assigned tabletop microphone is absent. The room is unmuted and its input meter stays flat.', 'screen', 10, 20, 80, 23),
        evidence('meet_peer_check', 'Check the other end of the call', 'The London host hears a second remote participant and New Haven hears London clearly. The failure is confined to sound leaving this room, not the whole meeting.', 'screen', 10, 55, 80, 24)
      ],
      hypotheses: [
        hypothesis('disconnected_microphone', 'Disconnected room microphone', 'The loose microphone lead, missing device and one-way audio all point to the room input path.'),
        hypothesis('speaker_failure', 'Failed room speakers', 'New Haven can hear London. Working output does not explain the missing microphone.'),
        hypothesis('global_meeting_outage', 'Global meeting service outage', 'Remote participants can speak to each other and incoming room audio works; the evidence identifies a local input fault.')
      ],
      correctHypothesis: 'disconnected_microphone', requiredEvidence: ['room_mic_lead', 'meet_audio_devices', 'meet_peer_check'],
      authorization: 'Ask the host to pause the discussion and agree to reconnect only the identified microphone lead.',
      remediation: 'Seat the labeled tabletop microphone connector at the room hub, preserving the other room connections and current meeting.',
      technicalCheck: 'Confirm the assigned microphone appears, its input meter responds to a spoken test, and the room speaker still plays the remote test phrase.',
      requesterCheck: 'The host speaks from the table and London repeats the test phrase back. Both teams confirm clear two-way audio before the review resumes.',
      notifications: ['Your microphone is attending in spirit.', 'A meeting is not connected until the other end can hear it.']
    },
    meet_room_camera: {
      id: 'meet_room_camera', repairSurface: 'screen', title: 'A Meeting with the Ceiling',
      deviceKind: 'meeting_room', deviceLabel: 'Harbor Google Meet camera console', roomId: 'office', zoneId: 'exec', requester: 'Harbor meeting host',
      humanNeed: 'Remote colleagues need a clear view of the people speaking in the room, rather than the presenter cart.',
      symptom: 'The Google Meet room sends a live ceiling view even though the fixed room camera faces the table.',
      evidence: [
        evidence('camera_identity', 'Inspect camera labels and shutter', 'The fixed camera is labeled HARBOR-CAM, its privacy shutter is open, and it faces the table. A second, labeled CART-CAM is connected to the presenter cart and points upward.', 'physical', 34, 17, 34, 20),
        evidence('camera_selection', 'Read the selected camera', 'The room settings select CART-CAM. Both named cameras are detected; the selected preview is live and shows the ceiling.', 'screen', 10, 20, 80, 23),
        evidence('approved_camera_preview', 'Preview the assigned room camera', 'The authorized local device preview for HARBOR-CAM shows the table clearly. The room asset record identifies that fixed camera as the assigned meeting input.', 'screen', 10, 55, 80, 24)
      ],
      hypotheses: [
        hypothesis('camera_hardware_dead', 'Fixed camera hardware failure', 'The fixed camera produces a clear local preview. Replacing it would not correct which camera the meeting selects.'),
        hypothesis('wrong_camera_selected', 'Wrong camera selected', 'The active device identity and ceiling preview match the cart camera; the assigned fixed camera is working.'),
        hypothesis('network_video_loss', 'Network video loss', 'A stable live ceiling image and a correct local table preview show a source-selection issue, not lost video packets.')
      ],
      correctHypothesis: 'wrong_camera_selected', requiredEvidence: ['camera_identity', 'camera_selection', 'approved_camera_preview'],
      authorization: 'Confirm the meeting host wants the assigned room view shared and approve changing only this room’s selected camera.',
      remediation: 'Select the asset-recorded HARBOR-CAM through the approved Google Meet room controls, keeping privacy settings and other room devices unchanged.',
      technicalCheck: 'Confirm the selected camera identity persists, the local preview frames the table, and the ongoing call sends that view without disturbing audio.',
      requesterCheck: 'A remote teammate identifies the host at the table and confirms the framing is usable. The host confirms everyone in the room knows the camera is live.',
      notifications: ['The ceiling has the floor.', 'Two working cameras still require one correct choice.']
    },
    teams_room_account: {
      id: 'teams_room_account', repairSurface: 'screen', title: 'The Room Forgot Who It Was',
      deviceKind: 'meeting_room', deviceLabel: 'Orchard Microsoft Teams room kit', roomId: 'office', zoneId: 'sales', requester: 'Orchard collaboration coordinator',
      humanNeed: 'The coordinator must join the scheduled cross-office call using the approved room identity and calendar.',
      symptom: 'The touch controller is awake but the Teams room calendar is empty and its account banner requests sign-in.',
      evidence: [
        evidence('controller_link', 'Inspect the room controller', 'The controller, display and room compute unit are powered. Their labeled connections are seated, and the controller responds normally.', 'physical', 67, 63, 23, 23),
        evidence('room_network', 'Read room connectivity diagnostics', 'The managed room reaches the approved meeting service and has the correct time. The local camera, microphone and speaker checks pass.', 'screen', 10, 20, 80, 23),
        evidence('room_account_status', 'Read the approved room-account status', 'The room-admin record shows the correct Orchard resource account and an active room entitlement. Its session was invalidated during a planned credential rotation and has not been renewed.', 'screen', 10, 55, 80, 24)
      ],
      hypotheses: [
        hypothesis('expired_room_session', 'Room session needs managed renewal', 'The valid account entitlement and healthy room hardware narrow the fault to the invalidated sign-in session.'),
        hypothesis('replace_controller', 'Failed touch controller', 'The responsive controller and explicit session error do not support a controller replacement.'),
        hypothesis('personal_account', 'Use the host’s personal account', 'A personal sign-in would not restore the approved room identity or shared calendar and would create an unrelated ownership problem.')
      ],
      correctHypothesis: 'expired_room_session', requiredEvidence: ['controller_link', 'room_network', 'room_account_status'],
      authorization: 'Coordinate with the room-account owner and obtain authorization to renew the existing resource-account session in a brief meeting window.',
      remediation: 'Use the approved room-management sign-in workflow to renew the Orchard resource session; keep the resource account and assigned calendar intact.',
      technicalCheck: 'Confirm the resource identity, current calendar, controller pairing and an authenticated test join; verify camera, microphone, speaker and shared display in that call.',
      requesterCheck: 'The coordinator uses the room’s scheduled Join control. A teammate in the other office confirms usable video, two-way audio and the shared presentation.',
      notifications: ['The room is available. Its identity is temporarily elsewhere.', 'An empty calendar can be an account problem with excellent interior design.']
    },
    shared_display_input: {
      id: 'shared_display_input', repairSurface: 'physical', title: 'No Signal from the Wrong Place',
      deviceKind: 'desktop', deviceLabel: 'Reception shared collaboration display', roomId: 'office', zoneId: 'lobby', requester: 'Visiting-team presenter',
      humanNeed: 'The presenter needs the approved deck visible to the local team without disrupting the remote meeting on the laptop.',
      symptom: 'The shared display says No Signal while the connected laptop continues the remote call normally.',
      evidence: [
        evidence('display_port_label', 'Trace the labeled display cable', 'The known-good presentation cable is seated in the display port labeled HDMI 1. No adapter or loose connector is in the path.', 'physical', 60, 55, 25, 23),
        evidence('display_input', 'Inspect the display’s selected input', 'The display’s own input menu selects HDMI 2. Its menu and built-in test pattern appear normally, showing the panel is working.', 'physical', 20, 22, 38, 27),
        evidence('laptop_output', 'Read laptop display settings', 'The laptop detects the attached display and is sending a supported picture. The selected presentation mode is correct for the approved deck.', 'screen', 10, 25, 80, 30)
      ],
      hypotheses: [
        hypothesis('wrong_display_input', 'Display is listening to the wrong input', 'The cable terminates at HDMI 1 while the display listens to HDMI 2; both endpoints otherwise work.'),
        hypothesis('replace_panel', 'Failed display panel', 'The display renders its own menu and test pattern correctly, so a dead panel does not fit the evidence.'),
        hypothesis('reinstall_graphics', 'Broken laptop graphics driver', 'The laptop detects the display and emits a supported signal; reinstalling software would not change the selected physical input.')
      ],
      correctHypothesis: 'wrong_display_input', requiredEvidence: ['display_port_label', 'display_input', 'laptop_output'],
      authorization: 'Confirm the presenter is ready for the approved deck to appear and approve changing the shared display input.',
      remediation: 'Use the display’s physical controls to select the traced HDMI 1 connection. Leave the laptop’s active remote call running.',
      technicalCheck: 'Confirm the display shows the laptop picture at a supported resolution and the presentation remains stable while the presenter advances a slide.',
      requesterCheck: 'The presenter reads the intended slide on the shared display, advances the deck, and confirms both the room and remote meeting can continue.',
      notifications: ['No signal. Plenty of opinions.', 'Before replacing the screen, ask what it is listening to.']
    },
    desk_keyboard_pairing: {
      id: 'desk_keyboard_pairing', repairSurface: 'physical', title: 'Typing to the Other Desk',
      deviceKind: 'keyboard', deviceLabel: 'Finance multi-device keyboard', roomId: 'office', zoneId: 'finance', requester: 'Finance reporting analyst',
      humanNeed: 'The analyst needs reliable input on the assigned workstation to finish the month-end report.',
      symptom: 'The external keyboard lights up but sends no input to the Finance workstation after a shared-desk handoff.',
      evidence: [
        evidence('keyboard_channel', 'Inspect the selected keyboard channel', 'The keyboard has healthy power and its channel 2 indicator is lit. The asset label marks channel 1 for this assigned workstation.', 'physical', 13, 28, 30, 22),
        evidence('safe_input_test', 'Test the workstation’s built-in keyboard', 'The built-in keyboard types normally in an empty local test document. The reporting application and desktop remain responsive; no passwords are entered.', 'screen', 10, 20, 80, 23),
        evidence('paired_keyboard', 'Read the assigned pairing record', 'The approved device list retains this keyboard’s identity on channel 1 but reports it disconnected. Channel 2 is recorded for the shared training station.', 'screen', 10, 55, 80, 24)
      ],
      hypotheses: [
        hypothesis('wrong_keyboard_channel', 'Wrong paired device channel', 'The physical channel indicator and approved pairing record agree that the keyboard is addressing the other workstation.'),
        hypothesis('frozen_app', 'Reporting application is frozen', 'Successful built-in input and a responsive desktop rule against a frozen application.'),
        hypothesis('replace_keyboard', 'Failed keyboard hardware', 'Healthy power and the wrong selected channel provide a specific reversible cause before replacement is justified.')
      ],
      correctHypothesis: 'wrong_keyboard_channel', requiredEvidence: ['keyboard_channel', 'safe_input_test', 'paired_keyboard'],
      authorization: 'Ask the analyst to pause typing and confirm the assigned workstation before changing the keyboard channel.',
      remediation: 'Select the existing approved channel 1 on the keyboard. Keep its pairing record intact and avoid pairing it with an unknown device.',
      technicalCheck: 'Confirm the assigned keyboard reconnects and test letters, modifiers and navigation in the empty local document without entering sensitive text.',
      requesterCheck: 'The analyst enters a harmless test note in the reporting workflow and confirms reliable typing on the correct workstation.',
      notifications: ['Your keyboard is loyal. To a different computer.', 'Sometimes the shortest repair is a numbered button.']
    },
    desk_mouse_receiver: {
      id: 'desk_mouse_receiver', repairSurface: 'physical', title: 'The Missing Half of Wireless',
      deviceKind: 'mouse', deviceLabel: 'Sales wireless mouse and receiver', roomId: 'office', zoneId: 'sales', requester: 'Sales operations coordinator',
      humanNeed: 'The coordinator needs dependable pointer control for the customer handoff dashboard.',
      symptom: 'The assigned wireless mouse has power, but its pointer stopped after the employee moved to a different dock.',
      evidence: [
        evidence('mouse_receiver_location', 'Inspect the mouse and labeled receiver pouch', 'The mouse power indicator is healthy. Its paired USB receiver is still in the labeled transfer pouch rather than in the new workstation or dock.', 'physical', 52, 55, 29, 24),
        evidence('known_good_pointer', 'Test the approved service mouse', 'A known-good service mouse works in the intended accessible USB port. The workstation and that port respond normally.', 'physical', 14, 29, 29, 23),
        evidence('mouse_assignment', 'Compare device and asset identity', 'The assigned mouse and receiver are the matched set in the asset record. The current device list has no instance of that receiver.', 'screen', 10, 25, 80, 30)
      ],
      hypotheses: [
        hypothesis('missing_receiver', 'Paired receiver was not transferred', 'The receiver is physically in the pouch and absent from the device list; the destination port and workstation are healthy.'),
        hypothesis('dock_usb_failure', 'Failed dock USB port', 'The known-good service mouse works in the same intended port, so the port is not the supported cause.'),
        hypothesis('replace_battery', 'Empty mouse battery', 'The healthy power indicator and missing receiver explain the failure without discarding the battery.')
      ],
      correctHypothesis: 'missing_receiver', requiredEvidence: ['mouse_receiver_location', 'known_good_pointer', 'mouse_assignment'],
      authorization: 'Confirm the matched receiver belongs to this employee’s approved mouse and agree to a brief reconnect.',
      remediation: 'Connect the identified paired receiver to the tested accessible port, return the service mouse, and retain the assigned mouse and receiver together.',
      technicalCheck: 'Confirm the matching receiver appears and test pointer movement, primary click and scrolling in a harmless local window.',
      requesterCheck: 'The coordinator selects the correct customer handoff, scrolls its details and confirms reliable pointer control without accidental duplicate actions.',
      notifications: ['Wireless still has a small piece you can lose.', 'A receiver in a pouch receives mainly lint.']
    },
    apple_laptop_enrollment: {
      id: 'apple_laptop_enrollment', repairSurface: 'screen', title: 'A MacBook Waiting for Its Assignment',
      deviceKind: 'apple_laptop', deviceLabel: 'IT staging Apple MacBook', roomId: 'office', zoneId: 'office', requester: 'New engineering teammate',
      humanNeed: 'The new teammate needs the assigned Apple laptop managed, equipped with approved software and ready for the first collaboration session.',
      symptom: 'The MacBook boots and joins the staging network, but its approved work applications are missing and device setup remains pending.',
      evidence: [
        evidence('mac_asset_identity', 'Check the MacBook asset tag and serial', 'The physical asset tag and displayed serial agree with the approved assignment to the new engineer. The enclosure, charger and startup checks show no hardware fault.', 'physical', 21, 57, 43, 24),
        evidence('mac_management_record', 'Read the managed device record', 'The management console recognizes that same serial but still places it in the unassigned staging group. Its assigned-user deployment profile has not been applied.', 'screen', 10, 20, 80, 23),
        evidence('mac_service_path', 'Check setup connectivity and approved profile', 'The staging network reaches the organization’s management service. The approved engineering profile exists and includes the required applications and security baseline.', 'screen', 10, 55, 80, 24)
      ],
      hypotheses: [
        hypothesis('stale_deployment_assignment', 'Deployment assignment still points to staging', 'Matching asset identity, healthy connectivity and an unassigned staging group explain the missing work profile.'),
        hypothesis('replace_laptop', 'Defective Apple laptop', 'The healthy startup, matching serial and reachable management service do not support replacing the laptop.'),
        hypothesis('bypass_management', 'Install work software outside management', 'Unmanaged installs would leave the assignment and required baseline incomplete; they would hide the setup fault rather than finish it.')
      ],
      correctHypothesis: 'stale_deployment_assignment', requiredEvidence: ['mac_asset_identity', 'mac_management_record', 'mac_service_path'],
      authorization: 'Confirm the approved employee assignment and ask the endpoint-management owner to authorize the existing engineering deployment profile for this serial.',
      remediation: 'Apply the approved assignment through device management and let the managed setup finish. Preserve existing employee data and keep enrollment and security controls enabled.',
      technicalCheck: 'Confirm the expected owner and serial, current managed status, required security baseline and approved application installation; test organization sign-in and meeting access.',
      requesterCheck: 'The engineer signs in using their own account, opens the approved work application and joins a test meeting. Record the handoff against the same laptop asset.',
      notifications: ['Your laptop is ready to receive its job description.', 'A working computer and a ready teammate are different milestones.']
    }
  };
  var STATIONS = [
    { id: 'meet_room_audio', caseId: 'meet_room_audio', label: 'Harbor Google Meet audio', kind: 'device', deviceType: 'meeting_room', roomId: 'office', zoneId: 'exec', surface: 'both', art: 21, x: 3, y: 4 },
    { id: 'meet_room_camera', caseId: 'meet_room_camera', label: 'Harbor Google Meet camera', kind: 'device', deviceType: 'meeting_room', roomId: 'office', zoneId: 'exec', surface: 'both', art: 21, x: 8, y: 4 },
    { id: 'teams_room_account', caseId: 'teams_room_account', label: 'Orchard Teams room', kind: 'device', deviceType: 'meeting_room', roomId: 'office', zoneId: 'sales', surface: 'both', art: 21, x: 23, y: 3 },
    { id: 'shared_display_input', caseId: 'shared_display_input', label: 'Shared collaboration display', kind: 'device', deviceType: 'desktop', roomId: 'office', zoneId: 'lobby', surface: 'both', art: 21, x: 23, y: 17 },
    { id: 'desk_keyboard_pairing', caseId: 'desk_keyboard_pairing', label: 'Finance keyboard', kind: 'device', deviceType: 'keyboard', roomId: 'office', zoneId: 'finance', surface: 'both', art: 2, x: 15, y: 6 },
    { id: 'desk_mouse_receiver', caseId: 'desk_mouse_receiver', label: 'Sales mouse and receiver', kind: 'device', deviceType: 'mouse', roomId: 'office', zoneId: 'sales', surface: 'both', art: 2, x: 26, y: 5 },
    { id: 'apple_laptop_enrollment', caseId: 'apple_laptop_enrollment', label: 'Apple laptop staging bench', kind: 'device', deviceType: 'apple_laptop', roomId: 'office', zoneId: 'office', surface: 'both', art: 2, x: 35, y: 16 }
  ];
  var BENCHES = {
    meet_room_audio: ['Meet Room Diagnostics', 'services', 'Harbor room audio', '', 'Test room microphone and speaker'],
    meet_room_camera: ['Meet Camera Settings', 'display', 'Harbor room camera', 'Select the assigned room camera', 'Verify camera identity and framing'],
    teams_room_account: ['Room Account Console', 'key', 'Orchard room resource account', 'Renew the approved room session', 'Test calendar, join and room AV'],
    shared_display_input: ['Display Settings', 'display', 'Reception presentation laptop', '', 'Test shared display and deck'],
    desk_keyboard_pairing: ['Keyboard Settings', 'services', 'Finance assigned keyboard', '', 'Test assigned keyboard input'],
    desk_mouse_receiver: ['Connected Devices', 'link', 'Sales mouse receiver', '', 'Test pointer, click and scroll'],
    apple_laptop_enrollment: ['Managed Setup', 'services', 'Assigned engineering MacBook', 'Apply approved deployment assignment', 'Verify managed setup and meeting access']
  };
  return freeze({ CASES: CASES, STATIONS: STATIONS, BENCHES: BENCHES });
});
