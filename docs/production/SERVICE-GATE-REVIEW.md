# Night Walker — service-gate rescue review

Status: implementation candidate for creator review. This document does not certify a public release or approve new art.

## Player experience

After Mike isolates the West Annex and reads its terminal, the player continues onto the public perimeter path in New Haven, after midnight. A shipping worker remains inside a yard while its separately powered reader says `EXIT RECORDED`.

The player inspects the contradiction and calls the AeroTech Security desk. The desk authorizes the manual release and dispatches its night patrol: AeroTech's overnight mobile security staff. The player then uses the manual release. The worker visibly moves through the gate before the game confirms she is out. Opening the latch leaves the power supply and one violet manifestation active. Mike escorts her right to a closed passage. Trying its door produces the violin clue; when the controls are released, the passage opens remotely and the same gate dependency goes dark. The unseen operator is never identified. The escort objective names Security at the street exit. A visible, unarmed AeroTech Security responder waits there; the responder's ‘Stay with me’ acknowledgment waits for the worker to physically reach the handoff. The responding patrol and the desk voice have distinct speaker labels. ‘Not from this desk’ denies only that desk's operation of the passage. The player records the report before continuing to Tuesday.

The source is the user-directed four-page Chapter One revision, frozen manuscript SHA-256 `a25e8c0b90bf26f68b0e00a29295c136a0ed11e2a2b1f935341cc9aa70444c06`. It adds one human rescue and a bounded clue to the existing first-night campaign. The subsequent creator-approved patrol clarification defines the same rescue's responder and dispatch order; it does not change the unknown operator or the witness's limited account. It does not change the identities, later revelations, music permissions or licensing of the surrounding campaign.

## State and runtime ownership

| Concern | Owner | Contract |
| --- | --- | --- |
| Ordered rescue facts | `campaign_service_gate.js` | `encounters.serviceGate` lives in the existing canonical campaign save, outside the resettable `night` object. |
| Spatial execution | `campaign_service_gate_runtime.js` | Uses the current Sector 04 Night session, movement, input, dialogue and camera. No second frame loop or storage key. |
| Annex result | `campaign_sector04.js` | Isolation stays resolved; the old automatic violin/Tuesday handoff is retired. |
| Calendar boundary | `campaign_act1.js` | New first-night completions require verified egress, remote release, patrol handoff and the keyed evidence report. Historical Tuesday saves remain usable without invented rescue facts. |
| Presentation bridge | `campaign_sector04_runtime.js`, `night_hooks.js` | Actual terminal continuation, contextual interactions, bounded physical movement, scene geometry behind Mike and the existing HUD. |
| Reviewable report | `runtime_night.js`, `campaign_native_act1.js` | Night journal and next-day casebook expose the completed report without changing it. |

Manual release and power interruption are separate facts. Egress and handoff depend on the worker's actual position. The remote opening, gate-power change and manifestation removal form one recoverable state transition. Repeated input, scene entry and reload cannot duplicate the worker, intervention, report or reward. No rescue reward or new character unlock is added.

The passage prompt reads the same model-owned worker-position predicate used by the canonical action. While the worker is catching up, it shows a waiting hint instead of advertising the door action. Waiting-only interactions stay nonmodal, so they cannot stop the worker from reaching Mike; actual conversations still own and pause input normally.

The three evidence records explicitly distinguish direct observation, the worker's account of earlier midnight failures and closed reports, and the unknown source of the remote release. Shared color or a violin note does not establish the operator's identity or a citywide mechanism.

## Presentation qualification

| Content | Source and use | Review boundary |
| --- | --- | --- |
| Mike | Existing Night Mike renderer and approved game assets | Unchanged identity and gameplay actor. |
| Shipping worker | `assets/campaign/shipping.clerk.idle.png`, existing game clerk | Navy cap and orange safety vest retain the game's existing identity. Feet and visible-body anchors are measured. Current movement uses the standing pose; a dedicated walk/push animation remains an art-polish item. |
| AeroTech Security responder | One unarmed procedural human in the existing staff pixel-rectangle idiom, with an AeroTech Security nameplate | New anonymous review art, not a creator-approved final likeness. No named NPC, municipal uniform, or armed manifestation sprite is reused. Dispatch establishes the role before the remote event; acknowledgment retains the worker-position gate. |
| Gate, latch, fence, live lamp, cables, plain passage | Native pixel-aligned scene geometry in the new adapter | New review composition with matching collision and state changes. No concept sheet or developer image is placed in the world. |
| Manifestation | One procedural, faceless, unarmed circuit silhouette with a missing shoulder | New review VFX, visually distinct from the existing armed annex guard. Creator approval remains necessary before final art promotion. |
| Violin clue | One short synthesized bowed-tone cue with a written caption | Respects the existing mute/master SFX settings. No new music recording or performer likeness. Caption is present even when audio is unavailable. |

The existing locked-violin-door image is not used for this continuation because it visibly displays an instrument; the new passage remains empty. The comic page images are not being promoted into gameplay sprites.

The [worker animation handoff](SERVICE-GATE-ANIMATION-HANDOFF.md) pins the existing source image and specifies the missing walk, turn and push frames, their physical bindings and acceptance evidence. It does not claim those frames are already produced or approved.

## Verification and review route

Run the normal repository gate with `npm test`. Targeted suites are `test_campaign_service_gate.js`, `test_campaign_service_gate_runtime.js` and `test_campaign_service_gate_integration.js`; existing opening, Sector 04, casebook, save/reload and later-act fixtures now perform the real ordered rescue before advancing new runs to Tuesday.

A browser review must use the actual production entrypoint and exercise keyboard and touch interaction, a reload during the rescue, the muted clue, the physical handoff and Tuesday's casebook. Test fixtures may prepare the preceding Day/annex prerequisites, but must not substitute flags for the rescue itself. Browser/device results and visual acceptance must be reported separately from Node contract passes. Physical-device approval and the repository's existing merge/release checks remain in force.

The new `Service gate review` workflow runs that fixture-assisted browser route against the exact PR head on desktop and touch-landscape profiles. It retains screenshots, the tested commit, source hashes and a machine-readable result. This is browser evidence, not physical-phone certification.

The structural startup budget names exactly the two new model/runtime modules and limits their combined size to 48 KiB. The pre-existing script baseline remains limited to 274; these two modules bring the candidate total to 276. The 40 MiB total startup-JavaScript ceiling, single-file limits, and independent measured performance workflow remain unchanged. This candidate allowance is not measured startup certification.

## Local review results — 2026-12-09

- `npm test`: all 125 production-gate suites passed; JavaScript syntax passed for 628 files.
- New runtime coverage: eleven behavioral tests, including dispatch before intervention, the named visible responder, position-gated acknowledgment, and responder persistence after reload, alongside real egress, blocked passage bounds, compact framing, reload checkpoints, cue settings, semantic save writes, and a nonmodal waiting interaction that lets the worker continue moving.
- New integration coverage: ten cases, including 24 corrupted receipts, missing browser authority, old Tuesday saves, legacy menu routes, report persistence and next-day casebook access.
- Patrol clarification render review: arrival, dispatch, approach and completed handoff at 960×540 and 600×540 (eight passive production-Canvas fixtures). Original Mike/clerk art, the new visible responder, foot contact, handoff spacing, nameplate and compact text layout were inspected. These are Canvas renders, not browser or physical-phone screenshots.
- Local browser execution was unavailable because this environment had no usable Chromium binary and the browser download was blocked. The new exact-head workflow must supply browser evidence; no browser, audible playback or physical-device pass is claimed here.

The Day modules remain within their existing 128 KiB combined budget. The service-gate pair remains within its 48 KiB candidate allowance. Music, licensing, advisory and original asset files are unchanged.

## Follow-through check — 2026-12-09

Before the waiting-prompt correction, PR #182 at `c12fafddf4d0dc1392616e703557524f50f859e0` completed all 11 workflows successfully, including [Merge Gate](https://github.com/ninja-ops-guy/techops-hero/actions/runs/48352090229), [Runtime bot](https://github.com/ninja-ops-guy/techops-hero/actions/runs/48352090310), and the [desktop/touch service-gate review](https://github.com/ninja-ops-guy/techops-hero/actions/runs/48352090217). That evidence applies to that exact head. The waiting-prompt correction reached `42feea11a4cfc2e3710aee84a5a42f5e7bae4306`; this patrol clarification is a subsequent local revision. Its source must receive fresh exact-head qualification after review and push; the earlier green result does not qualify changed source automatically.
