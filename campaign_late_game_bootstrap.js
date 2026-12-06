/* TechOps Hero — Story Bible gaps 4–7 browser bootstrap v4.
 * Sole browser owner for the late-game completion layer. Loads only after the
 * canonical campaign/native Act II authorities exist, then starts one shared
 * maintenance runtime. Good Boys _v736 remains read-only interlude state.
 */
(function(root){
  "use strict";
  if(!root||!root.document||root.TechOpsLateGameBootstrap)return;
  var VERSION=4,started=false,ready=false,tries=0;
  var FILES=[
    {src:"morningstar_build.js",global:"TechOpsMORNINGSTARBuild"},
    {src:"swarm_doctrine.js",global:"TechOpsSwarmDoctrine"},
    {src:"morningstar_swarm_runtime.js",global:"TechOpsMORNINGSTARRuntime"},
    {src:"campaign_low_quarter.js",global:"TechOpsLowQuarter",revision:"20261122-hold-r1"},
    {src:"campaign_chorus_siege.js",global:"TechOpsChorusSiege",revision:"20261122-hold-r1"},
    {src:"campaign_low_quarter_scenario.js",global:"TechOpsLowQuarterScenario",revision:"20261122-hold-r1",optional:true},
    {src:"campaign_living_archive.js",global:"TechOpsLivingArchive",revision:"20261125-stigmergy-r1",optional:true},
    {src:"campaign_low_quarter_mission.js",global:"TechOpsLowQuarterMission",revision:"20261125-stigmergy-r1",optional:true},
    {src:"campaign_low_quarter_motion.js",global:"TechOpsLowQuarterMotion",revision:"20261123-art-motion-r1",optional:true},
    {src:"campaign_low_quarter_art.js",global:"TechOpsLowQuarterArt",revision:"20261123-art-motion-r1",optional:true},
    {src:"chorus_campaign_entry.js",global:"ChorusCampaignEntry",revision:"20261206-survival-r1",optional:true},
    {src:"campaign_low_quarter_play.js",global:"TechOpsLowQuarterPlay",revision:"20261206-survival-r1",optional:true},
    {src:"campaign_low_quarter_runtime.js",global:"TechOpsLowQuarterRuntime",revision:"20261206-survival-r1"},
    {src:"chapters_vii_x.js",global:"TechOpsLateGameCampaign",revision:"20261122-hold-r1"},
    {src:"felicia_first_office.js",global:"TechOpsFeliciaFirstOfficeDialogue"},
    {src:"campaign_completion_runtime.js",global:"TechOpsCampaignCompletionRuntime",revision:"20261122-hold-r1"}
  ];
  function dependenciesReady(){
    return !!(root.TechOpsCampaign&&root.TechOpsCampaignAct2&&root.TechOpsStory&&root.TechOpsCampaignNativeAct2&&root.interact);
  }
  function loadOne(def){
    return new Promise(function(resolve){
      try{
        if(root[def.global]){resolve(true);return;}
        var existing=root.document.querySelector('script[data-techops-late-game="'+def.src+'"]');
        if(existing){
          var n=0,t=(root.setInterval||setInterval)(function(){if(root[def.global]||n++>100){(root.clearInterval||clearInterval)(t);resolve(!!root[def.global]);}},25);return;
        }
        var s=root.document.createElement("script");
        s.src=def.revision?def.src+"?v="+def.revision:def.src+"?v=20260920-revision-r1";
        s.async=false;s.dataset.techopsLateGame=def.src;
        s.onload=function(){resolve(!!root[def.global]);};
        s.onerror=function(){root.__lateGameBootstrapError="load-failed:"+def.src;resolve(false);};
        (root.document.head||root.document.documentElement).appendChild(s);
      }catch(e){root.__lateGameBootstrapError=String(e&&e.stack||e);resolve(false);}
    });
  }
  async function start(){
    if(started)return;started=true;
    while(!dependenciesReady()&&tries++<400)await new Promise(function(r){(root.setTimeout||setTimeout)(r,25);});
    if(!dependenciesReady()){root.__lateGameBootstrapError="canonical-dependencies-timeout";return;}
    var results=[];
    for(var i=0;i<FILES.length;i++)results.push(await loadOne(FILES[i]));
    ready=results.every(function(loaded,i){return loaded||FILES[i].optional===true;});
    if(ready&&root.TechOpsCampaignCompletionRuntime&&typeof root.TechOpsCampaignCompletionRuntime.tick==="function")root.TechOpsCampaignCompletionRuntime.tick();
    root.__lateGameBootstrapAcceptance={version:VERSION,ready:ready,files:FILES.map(function(f,i){return{src:f.src,loaded:!!results[i]};}),goodBoysWrites:false,canonicalDependencies:true,singleMaintenanceOwner:!!root.TechOpsCampaignCompletionRuntime,playerFacingMorningstar:!!root.TechOpsMORNINGSTARRuntime,at:Date.now()};
    try{root.dispatchEvent(new CustomEvent("techops:late-game-ready",{detail:root.__lateGameBootstrapAcceptance}));}catch(_){}
  }
  root.TechOpsLateGameBootstrap={VERSION:VERSION,FILES:FILES.slice(),start:start,ready:function(){return ready;},acceptance:function(){return root.__lateGameBootstrapAcceptance||{version:VERSION,ready:false};}};
  if(root.document.readyState==="loading")root.addEventListener("DOMContentLoaded",start,{once:true});else (root.setTimeout||setTimeout)(start,0);
})(typeof globalThis!=="undefined"?globalThis:this);
