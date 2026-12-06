/* The FPS reads the native campaign result. Its run never owns a siege write. */
(function (root) {
  'use strict';

  function read() {
    const meta = root.S && root.S.meta;
    if (meta && (meta._standaloneMode || (meta._v736 && meta._v736.campaignOrigin === 'standalone'))) return null;
    if (root.TechOpsLinkedSaveCore && root.TechOpsLinkedSaveCore.standalone()) return null;

    try {
      const state = root.TechOpsCampaign.load(root.localStorage);
      // The independent FPS page reads the same active identity as the native
      // writer in dogs.js without installing a second primary-save writer.
      const active = JSON.parse(root.localStorage.getItem('techops:linked:active:v1'));
      const binding = state.seeWorldLink;
      if (active || binding) {
        if (!active || !binding || typeof binding.runId !== 'string' || typeof binding.profileId !== 'string' ||
            !/^[a-zA-Z0-9-]{8,80}$/.test(binding.runId) ||
            !/^[a-zA-Z0-9-]{3,80}$/.test(binding.profileId) ||
            active.runId !== binding.runId || active.profileId !== binding.profileId) return null;
      }
      const rescue = state.lowQuarter;
      const mission = state.lowQuarterMission;
      const content = root.TechOpsLowQuarterScenario;
      if (!state.story || !state.story.facts || !state.story.facts.campaign_complete ||
          !rescue || rescue.phase !== 'closed' || !mission || !content ||
          rescue.scenario !== content.id || rescue.revision !== content.revision ||
          mission.runId !== rescue.runId) return null;

      const world = root.TechOpsLowQuarterMission.validate(state);
      const verified = root.TechOpsLowQuarter.status(state);
      if (!world.valid || world.continuationBlocked || verified.phase !== 'closed' ||
          root.TechOpsChorusSiege.status(state).phase !== 'complete') return null;

      // Old missions used a local elapsed tick in the siege ID. Add the campaign's
      // persisted start to distinguish equivalent siege attempts in different games.
      const first = state.history.find(event => event && event.type === 'campaign_started' && event.at) ||
        state.history.find(event => event && event.at);
      const profileId = binding ? binding.profileId + '/' + binding.runId :
        (first ? String(first.at) : 'legacy-' + rescue.runId);
      return {profileId, runId: rescue.runId, ending: rescue.endingAtStart, outcome: verified.result.outcome};
    } catch (_) {
      return null;
    }
  }

  function enter() {
    if (!read()) return false;
    try {
      root.location.assign('chorus-survival.html');
      return true;
    } catch (_) {
      if (root.toast) root.toast('The siege is saved. Continue Chorus survival from the Low Quarter board.', 5000);
      return false;
    }
  }

  root.ChorusCampaignEntry = {read, enter};
})(typeof globalThis !== 'undefined' ? globalThis : this);
