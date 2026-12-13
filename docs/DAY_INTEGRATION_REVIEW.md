# Day Mode: PR #174 / #180 integration proposal

**Review state:** prepared for creator approval on December 12, 2026 (America/New_York). This is an isolated source proposal. No repository branch, pull request, merge, release or deployment was changed.

## Source identity

| Source | Pinned identity |
| --- | --- |
| Current `main` and shared PR base | `b56ea338b3b621ef4f03ba0d1d431cde1f611172` |
| PR #174: workplace expansion | `9b23fac57b73fb411ffa1fe3728776d8404fe413` |
| PR #174 tree | `5fffc00a41a3b09f3899e8efbeb346dfef56801a` |
| PR #180: troubleshooting redesign | `7d97a872553dae8b64cc859b6411bdfc3c125037` |
| PR #180 tree | `a22a1f5829b68de94513aee8ead89d023a24e2a3` |

The GitHub connector verified both PRs remain open drafts and unmerged, with the pinned heads above. Both changed-file inventories were read in full: 27 files in #174, 23 in #180, 42 in their union, and exactly eight shared files. The shared base was extracted without a Git working tree; all 1,007 base blobs were checked against the remote Git tree. There is no candidate commit SHA.

Sources: [PR #174](https://github.com/ninja-ops-guy/techops-hero/pull/174), [PR #180](https://github.com/ninja-ops-guy/techops-hero/pull/180), [pinned base](https://github.com/ninja-ops-guy/techops-hero/tree/b56ea338b3b621ef4f03ba0d1d431cde1f611172).

## Reconciliation of the eight shared files

| File | Integrated behavior |
| --- | --- |
| `game.js` | Keeps workplace shift reporting and Continue loading, and carries the player's interview into the battle/portal interface. |
| `index.html` | Loads the union of dependencies once; versions changed resources consistently. |
| `runtime_day.js` | Keeps workplace checkpoint dispatch, original-case lazy loading, proximity and stale-owner guards; adds the concise Shipping/Finance interface, diagnostic feedback and canonical requester handoff. Keyboard focus includes buttons, inputs, selects, textareas and summaries. |
| `runtime_day_cases.js` | Retains atomic additive case registration and protects existing/canonical definitions; Finance cannot reject permissions or a jam before its discriminating observation. |
| `runtime_day_doors.js` | Retains extension-bench lookup and bounded repair tools; keeps Case notes, collected-fact links and concise diagnostic guidance. |
| `scripts/production_release_gate.js` | Registers the union of both PRs' suites and the two new regression suites; retains inventory enforcement and existing release checks. |
| `test_runtime_day_experience.js` | Combines the real workplace owner and accounting fixtures with the expanded diagnostic/requester scenarios. |
| `test_static_entrypoint_integrity.js` | Checks the combined versioned entrypoint and keeps workplace, diagrams and service-impact resources lazy. |

The ordinary three-way merge reported seven conflicting hunks, all in `index.html`, `runtime_day.js` and `test_static_entrypoint_integrity.js`. The other five shared files merged textually but were reviewed for semantic interactions. The integration never selects one entire PR over the other.

All changed directly loaded resources and the affected dynamic loader chain use the candidate version `20261212-day-integration-r1`. The initial aggregate test attempt exposed three expectations still naming #180's old cache version; the expectations and dynamic bootstrap chain were corrected together. No assertion or performance cap was removed.

## Ownership and persistence

`S.meta.dayCases` remains the optional field-case record. `S.meta.workplace` remains the workplace record for assets, procurement, readiness, remote support, revisions, ledger and idempotent awards. Canonical Shipping and Plating remain in campaign state and use the canonical resolver. The new Service impact interface reads those owners; it creates no separate saved completion flags.

Workplace field actions still use `commitField`, including the original dock and Finance cases. The transaction validates the active station, physical presence, surface, current persisted prior state and the exact next state produced by the existing case API. Clock, ticket aging, budget, XP, reputation, promotion, workplace record and optional case commit together. False and thrown save failures restore their prior values. A repeated unchanged observation or inconclusive Finance hypothesis does not charge time. Retained callbacks cannot mutate a replacement modal.

Existing save formats are retained. Historical evidence, asset serials and previous award markers are not rewritten. The new Shipping guard prevents future unsupported hypothesis rejections; it does not retrospectively edit legacy `ruledOut` entries or history. The existing underlying game save implementation is retained; these tests validate its existing transaction/rollback contract, not storage crash durability across arbitrary browser failures.

## Evidence-specific diagnostic correction

The audit reproduced an existing PR #180 issue: Shipping could reject a driver fault after a printer self-test and clerk queue trace, using an explanation that another user printed successfully even though `compare_user` had never been observed.

The proposal requires the actual discriminating observation before rejecting these Shipping candidates:

| Candidate | Required collected observation |
| --- | --- |
| Driver issue | Lead comparison: `compare_user` |
| Stuck spooler/queue | Clerk job trace: `queue_trace` |
| Workstation-to-queue network path | Clerk job trace: `queue_trace` |

Missing evidence yields `needsEvidence` and names the missing observation. It leaves evidence order, candidates, phase, history and canonical progression unchanged. Network feedback cites the observed authorization-stage rejection instead of inventing a successful second user. Doors directs the player to the actual missing check.

Finance retains #180's equivalent safeguards: permissions requires `requester_access`; a paper jam requires `printer_self_test`. Finance's repair removes only the identified authorized blocked job and requires the clerk's usable reconciliation packet. Shipping's permission repair does not clear Finance; Finance's queue repair does not close Shipping.

Shipping outcomes remain separate: witnessed task success is strong/restored; the clerk's report is partial/restored and retains a recheck; the lead's temporary print workaround is partial/degraded and retains the durable-repair follow-up. A technical test alone cannot supply human verification. Plating's existing operator-hold and controls-engineering boundaries remain intact.

## Interconnected workplace incidents

`runtime_day_incidents.js` is a pure, lazy-loaded projection of the existing state. The new **Service impact** tab presents dependencies, observed facts and routes to the owning work order. It adds no timer, repair action, award authority or campaign progression writer.

| Service | Dependency chain and consequence |
| --- | --- |
| Harbor meeting room | Assigned commissioned kit → verified microphone and camera field work → six current-shift local checks → London cross-office picture, sound and shared-content confirmation. Repairing audio alone leaves camera and the complete meeting test open. |
| Orchard meeting room | Assigned commissioned kit → verified managed room-session work → account/controller/local checks → Singapore cross-office confirmation. |
| Room hardware lifecycle | Return, fault, replacement or commissioning invalidates readiness. Field evidence remains historical; rechecking a room cannot repeat its same-day award. |
| Shipping and Finance printing | Similar symptoms remain separate investigations. The comparison explains their different job paths only after Shipping's trace and Finance's queue-head/authorization observations have actually been collected. |
| Remote teammates | Existing impact/SLA priority competes with unresolved office work. Admission reserves remaining support and verification time; deferred/escalated work shows the resume cost. Consent and requester confirmation remain necessary. |
| Physical remote damage | Diagnosis supports a named receiving-owner handoff. The view explicitly keeps restored service unverified and grants no repair reward. |

The view uses ordinary text labels and expandable dependency details. Routes reuse existing physical destinations and remote request panels. It HTML-escapes all projection text, including assigned names and handoff owners. The upcoming graphical/UI pass can restyle this view while continuing to consume the same evidence and authority interfaces.

## Executed verification

| Check | Verified result and scope |
| --- | --- |
| Full local `npm test` | PASS: 128 registered test suites, syntax across 634 JavaScript files, and Mike action-atlas quarantine. Node v24.24.0. |
| `test_day_diagnostic_evidence.js` | PASS: 10 new diagnostic scenarios. The regression also reproduced the expected failure on the unmodified #180 source. |
| `test_day_incident_dependencies.js` | PASS: 13 new scenarios exercising real model transitions, deeply frozen read-only inputs, separate incidents, hardware invalidation, priority/time and distinct outcomes. |
| `test_day_workplace_integration.js` | PASS: 30 scenarios, preserving all 23 existing and adding seven merged-controller regressions. Uses declared DOM/proximity/save fixtures. |
| `test_runtime_day_experience.js` | PASS: 38 field/controller scenarios, including Shipping outcome and proximity guards. |
| Static performance gate | PASS: eager Day modules total 130,918 bytes under the unchanged 131,072-byte cap; 154 bytes remain. New impact presentation is lazy. |
| Focused integration browser | PASS: 14 stages at 1280×800 and 390×844; 43 native clicks and 43 native taps, 12 layout audits, zero page errors. Chromium 140.0.7339.0. |
| Existing device browser | PASS on desktop 1280×800 and portrait 390×844: seven checks per profile, zero page errors. Includes Shipping, dock, Plating operator hold and production entry controls. |
| Current separate PR CI | The connector returned eight completed successful workflow runs for each pinned PR head, including Day device experience and Merge Gate. This is evidence about those original heads, not hosted CI for this candidate. |

Focused browser source fingerprint: `c9d9bbe28bcf70f31ec1570ee6b9b06a8b62cd9e81a3c9c3d30def2bf0aef685`. The report verifies a stable set of 561 served-runtime, asset and harness files from start to finish. This is a snapshot fingerprint, not a commit SHA. The focused browser report SHA-256 is `562d5aef05d0129289fa29acb01a86cbb08b50399748eca3192a8fcbbc030b76`.

The browser tests use declared morning, budget and physical-approach fixtures; evidence, diagnosis, repairs and requester outcomes use rendered controls. An actual page reload and the title's Continue control restored exact workplace/case/economy state. The complete Finance path consumed 20 minutes and awarded 15 XP once, while canonical progress remained unchanged. External network requests were blocked. The existing device suite stubs the music widget and does not certify audible playback.

The default `/usr/bin/chromium` wrapper could not launch because its target executable was absent. The successful runs explicitly used the available `/tmp/chromium` executable. The failed launch is retained as environment evidence and is not counted as a game failure or as a passed browser run.

## Remaining checks and limits

- **Creator approval:** required before any repository mutation. This document and patch are proposals, not an approval record.
- **Candidate CI:** run the complete required hosted workflow set on the eventual integration branch and its exact commit. The proposed workflow adds a focused integration job and triggers for both PRs' affected paths.
- **Full combined workplace browser matrix:** the new focused flow and selected existing device profiles passed locally. The complete #174 workplace campaign at 320-pixel compact and landscape widths remains a proposed check for the integrated commit.
- **Physical iPhone Safari:** pending. Emulated touch Chromium is not physical Safari certification.
- **Unassisted creator playtest:** pending. Play Shipping and Finance in succession and identify the queue observation that justified each different repair; then repair one Harbor component and explain why a full meeting remains blocked.
- **Graphical/UI overhaul:** pending creator review. Functional browser success is not aesthetic approval. Final review corrected label/body spacing in completed Finance Case notes and misleading deferred-resume timing copy; the affected checks and browser capture were rerun successfully. No broad artwork, likeness or cinematic approval is claimed.
- **Performance headroom:** the eager Day budget has only 154 bytes free. Keep additional graphics/presentation lazy or deliberately reduce eager code; do not silently raise the cap.

## Review and application

The delivered unified binary-capable patch includes both PRs plus the reconciliation and new regression coverage, and targets the pinned shared base. Do not apply it on top of an already-applied #174 or #180. Re-read the branch heads before applying; a changed head requires a new comparison.

The delivery manifest identifies every changed/new file, its source and result hashes, test logs and patch checksum. A separate clean-copy reconstruction check validates patch applicability and compares every result file with the isolated candidate. The review packet contains the patch, evidence and a detached-copy verifier, not a second full repository.

Proposed approval scope: apply this exact reviewed patch to a new integration branch and run its required CI/playtest gates. Merging and deployment require separate explicit authorization.
