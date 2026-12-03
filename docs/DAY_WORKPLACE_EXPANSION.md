# Day workplace expansion — issue #173

This patch turns the workplace responsibilities in issue #173 into playable Day operations: diagnosing room AV and desk hardware, managing physical assets, checking room readiness, and supporting remote teammates when priority and remaining shift time allow. It extends the existing field-service progression and Day save rather than introducing a separate game mode.

| Review identity | Value |
| --- | --- |
| Base commit | `b56ea338b3b621ef4f03ba0d1d431cde1f611172` |
| Working branch | `codex/day-workplace-expansion` |
| Patch identity | The draft PR head and distributed patch receipt identify the exact commit; use `git rev-parse HEAD` in the review checkout. |
| Production gate | **PASS — 125 test programs, JavaScript syntax across 629 files, and the action-atlas quarantine check.** |
| Release state | Patch for review; no merge or deployment performed |

## How players enter the expansion

Start or continue a normal Day and complete the morning clock-in. The field service board then offers **Workplace operations · rooms, inventory & remote**. Mike’s workstation also offers **Workplace operations**, and the phone offers **Remote teammates · workplace support**, including when the older phone queue has no unread requests.

The board provides overview, field calls, rooms, assets, remote requests, and handoff information. Field-call navigation uses stations placed on the generated office floor. Players must reach the equipment to inspect it; physical repairs require the physical device view, and managed settings use the device’s software tools. Room readiness requires presence at the room’s station. Asset records can be reviewed away from the desk, but stock operations require Mike’s actual workstation, including his visible desk inside the side room. Remote support is accessible away from the desk on the office floor after clock-in, and at Mike’s side-room desk. Other side rooms retain their existing interaction owners.

These are ordinary player-facing entrances. The browser test’s state and coordinate fixtures described below are test setup, not a required player workflow.

## Field service coverage

Seven new authored cases join two existing cases that already cover the requested dock and printer work. The reused cases retain their original evidence and solutions while joining workplace time accounting, rewards, and the shift report.

| Case ID | Coverage | Repair and useful confirmation |
| --- | --- | --- |
| `meet_room_audio` | **New:** Harbor Google Meet room microphone | Reconnect the identified microphone physically; confirm the meter and a partner’s two-way audio. |
| `meet_room_camera` | **New:** Harbor Google Meet camera selection | Select the intended managed room camera; verify the preview and the remote participant’s picture. |
| `teams_room_account` | **New:** Orchard Teams room account | Renew the approved room session after account rotation; join the scheduled meeting from the room controller. |
| `shared_display_input` | **New:** shared office display | Match the display input to the connected HDMI lead; confirm the presenter’s actual shared content. |
| `desk_keyboard_pairing` | **New:** desk keyboard | Restore the keyboard’s assigned pairing channel; confirm typing in the requester’s task. |
| `desk_mouse_receiver` | **New:** desk mouse | Recover and connect the paired receiver after a desk move; confirm usable pointer input. |
| `apple_laptop_enrollment` | **New:** managed Apple laptop | Correct the staging deployment group through the approved management workflow; verify the assigned employee can work. |
| `laptop_dock_link` | **Reused:** USB-C dock, display and Ethernet | Restore the physical upstream connection and verify the requester’s docked workflow. |
| `printer_queue_blocked` | **Reused:** Finance printer queue | Identify the malformed blocked batch, clear only the authorized work, and confirm successful printing. |

Each new case requires independent physical and screen observations, comparison of alternate hypotheses, bounded approval, remediation, a technical check, and separate requester confirmation. A plausible but unsupported hypothesis does not advance the case. A technical success alone does not award completion. The Finance printer case remains separate from the canonical Shipping permission incident.

The case catalog is a lazy-loaded UMD module in `runtime_day_workplace_cases.js`. Additive registry hooks in the existing case and world modules retain the original definitions and saved station placements. The diagrams are also loaded on demand. Both reused workplace cases load the workplace transaction owner before accepting evidence, including after Continue; entering through the older device interface does not bypass the expansion’s time or save rules.

## Inventory and hardware operations

The asset register covers managed Apple laptops, Google Meet and Teams room kits, displays, keyboards, mice, USB-C docks, and printers. Each physical item has a unique asset tag and serial, model, lifecycle state, assignee, location, acquisition day, warranty date, and last reconciliation day. These records support actual state changes rather than being a static equipment list.

The available operations are:

- **Checkout:** assign available stock to a named teammate or room and a destination.
- **Return and inspect:** returned hardware enters inspection, then becomes available after the condition and managed-data check. New deliveries follow the same inspection gate.
- **Reconcile:** compare the scanned serial to the selected tag. A mismatch is rejected; repeating a successful same-day scan does not consume more time.
- **Repair, replace, or retire:** mark a failed device out of service. A compatible available spare receives its owner and location, while the failed tag remains recorded as retired. Alternatively, a bench repair costs **$40 and 20 minutes**, returns the device to inspection, and requires inspection before checkout.
- **Procure and receive:** an approved order debits the game budget once and becomes receivable next shift. Receiving creates a unique physical item; it does not immediately create available stock. Procurement allocations are finite across the save, including later shifts.

Retirement preserves the historical tag and serial. When a room-kit allocation is exhausted, the last recoverable kit cannot be retired without another recoverable or pending replacement; the paid bench-repair route keeps the room recoverable. Prices and warranty periods are game parameters, not real purchasing quotes or a real warranty service.

### Replacing and commissioning room kits

A direct replacement with an available matching spare transfers the room assignment and updates its equipment reference. If a kit was removed or retired earlier, order and receive a replacement, inspect it, and check it out to the exact room owner shown in the UI: **Harbor room** or **Orchard room**. Then visit that room and commission the assigned kit. Commissioning checks the hardware kind, assignment, room proximity, and existing kit state; it cannot displace another active room kit.

Changing or removing room hardware clears its readiness checks. Commissioning costs five minutes and requires a fresh checklist. Replacing equipment and repeating checks never grants a second readiness reward for that room on the same day.

## Daily meeting-room readiness

Harbor is a Google Meet room with a London office test partner. Orchard is a Teams room with a Singapore office test partner. Each room has seven checks:

1. Power and accessible connections.
2. Network and managed room account.
3. Camera preview.
4. Microphone capture.
5. Speaker playback.
6. Display and paired controller.
7. Cross-office confirmation of picture, two-way sound, and shared content.

The cross-office check is available only after the six local checks. Harbor’s microphone and camera faults block their relevant checks until the corresponding field cases have passed requester verification. Orchard’s account fault similarly blocks sign-in, controller, and meeting confirmation. An out-of-service or incorrectly assigned kit cannot pass readiness.

Six local checks take two minutes each, and the cross-office confirmation takes three, for **15 minutes per clean checklist**. Readiness resets each new shift while the asset history remains. Each room awards **10 XP and one reputation point once per day**, even if later hardware work requires retesting.

## Remote support, priority, and handoff

Three authored requests cover a retired managed VPN profile, an expired application session, and a physically damaged external-display connector. Remote work requires explicit requester consent before evidence collection. The player gathers three independent observations, rules out unsupported causes, obtains approval for the bounded change, applies it, verifies the technical result, and asks the requester to confirm the real task.

The damaged connector cannot receive a software repair. Its observations support a physical diagnosis and a named handoff to the receiving hardware-support owner. The handoff records evidence, the temporary workflow, reason, and ownership; it remains unverified and grants no restored-service reward. Defer and escalate also require a reason and owner. Those two states can resume at the retained step; a completed handoff transfers ownership out of this local workflow.

Priority considers impact and waiting time. Unresolved canonical Shipping or Plating work supplies local priority 2; a critical procedural office incident supplies priority 1. A lower-priority remote request cannot displace a higher-priority local incident. Equal-priority work is permitted across locations, and waiting remote requests age toward higher priority across shifts.

A remote request is admitted only when enough shift time remains for its remaining support **and verification**. The two software paths take 22 minutes from a clean start; the diagnosed physical handoff takes 12. A wrong hypothesis consumes time once when first rejected. Repeated unchanged observations do not repeatedly charge time. Deferred and escalated work retains consent and evidence on resume.

## Time, rewards, save, and late-shift behavior

Workplace actions use the existing Day clock, budget, XP, reputation, promotion state, and save function. They also age open procedural tickets as work consumes time. The existing **08:30 Clear Head** opening is valid; new remote queues open at 08:30, and saved request timestamps remain intact. Individual actions cannot run past **16:00**. Field progress can remain incomplete for the next shift; late remote work directs the player toward a recorded handoff when its remaining steps cannot fit. Returning later does not manufacture a requester outcome.

| Outcome | Award boundary |
| --- | --- |
| One of the nine workplace field cases | 15 XP and one reputation point after requester confirmation, once per case per save |
| A remotely repaired request | 20 XP and one reputation point after technical and requester confirmation, once per request |
| One room’s daily readiness | 10 XP and one reputation point after all seven checks, once per room per shift |
| Inventory operation, rejected hypothesis, or physical handoff | No restored-service completion reward |

`S.meta.workplace` owns inventory, orders, readiness, remote requests, revision guards, the bounded action log, and award markers. Existing `S.meta.dayCases` remains authoritative for field progression. The expansion preserves canonical campaign ticket ownership and does not resolve story incidents through optional field work. Workplace results appear in the panel handoff and existing end-of-day report.

The UI applies a validated change and the corresponding clock, budget, and reward adjustments through one existing save checkpoint. As in the base game, a successfully saved profile can survive failure of the larger scene snapshot; Continue then restores profile progress while reconstructing the Day scene. This patch does not replace that existing storage fallback. A false or thrown save result restores the prior records and affected gameplay values. Revision and dialogue-owner checks reject stale callbacks; retained buttons from a replaced render cannot purchase or award twice. Field commits additionally verify the active case, live modal, current evidence record, and physical station. Malformed workplace records are preserved and reported rather than silently reset.

Continue restores inventory, pending deliveries, case observations, remote stages, and award markers. A subsequent procedural shift retains this history but starts fresh daily room checks. Normal **New Day** remains a fresh-game operation; it is not the same as continuing the next shift in an existing save.

## Verification and browser acceptance

The production gate and targeted results below were observed for the completed implementation. The distributed patch receipt records its exact commit and verification commands. Local browser validation is blocked. The Day device CI workflow now runs both the original field browser suite and the new workplace suite, publishing their reports and screenshots for the exact PR head.

| Command | Observed status and scope |
| --- | --- |
| `node test_day_workplace_cases.js` | **PASS — 1,294 checks.** Seven complete new case paths, malformed and roundtrip records, configuration, and all 20 stations across 24 real procedural floor layouts. |
| `node test_day_workplace_model.js` | **PASS — 24 scenarios.** Inventory transitions, procurement limits, paid bench repair, room replacement and commissioning, daily awards, remote priority and handoff, time, and validated persistence. |
| `node test_day_workplace_integration.js` | **PASS — 23/23 scenarios.** Production UI code in a VM/fake DOM, proximity and modal ownership, stale callbacks, field lazy loading, rollback, rewards, and save-state invariants. This is not a rendered browser test. |
| `node --check scripts/day_workplace_browser.mjs` | **PASS — syntax only.** |
| `npm test` | **PASS — all 125 test programs, repository syntax (629 files), and the action-atlas quarantine check.** |
| `WORKPLACE_BASE_URL=http://127.0.0.1:4199 node scripts/day_workplace_browser.mjs` | **BLOCKED — zero browser checks executed; desktop, compact, and landscape profiles all `not_run`.** |

The browser attempt could not launch because this environment lacks the Playwright executable at:

```text
/home/agent/.cache/ms-playwright/chromium_headless_shell-1234/chrome-headless-shell-linux64/chrome-headless-shell
```

The system Chromium wrapper also lacked its real binary, and installation returned a restricted-network 403 response. The supported cloud-browser fallback could not reach the local preview (`ERR_CONNECTION_REFUSED`); subsequent acquisition was rejected by its URL security policy. No screenshots, layout assertions, touch assertions, or visual evidence were obtained from those local attempts. The new CI step runs the workplace acceptance script with the project’s installed Chromium build and uploads evidence for review. The browser report records the attempted source identity. Run acceptance again against the exact review candidate in an environment with a usable Chromium.

### Reproducible browser acceptance script

`scripts/day_workplace_browser.mjs` is also available as `npm run test:browser:workplace`. With a usable installed Chromium, it is designed to exercise these profiles:

| Profile | Viewport | Interaction |
| --- | --- | --- |
| Desktop | 1280 × 800 | Mouse clicks |
| Compact | 320 × 568 | Touch context and actual `locator.tap()` on controls |
| Landscape | 844 × 390 | Touch context and actual `locator.tap()` on controls |

The declared fixtures are a canonical morning-unlocked state after real New Day/Standard/Clock in controls, a $1,000 budget, cleared baseline procedural critical flags, placement at actual generated station approaches, and temporary priority-1 and 15:39 probes that restore prior state. Field evidence, hypotheses, approval, repair, technical verification, and requester outcomes are entered through the rendered controls rather than fabricated in state.

The script covers overview/navigation; checkout, return, inspection, mismatched serial, replacement and order; a retained stale order callback; VPN diagnosis with wrong and correct hypotheses; a physical remote handoff; both room checklists; all seven new cases on desktop; representative room, keyboard and Apple workflows on touch; and save/Continue comparisons. It records source-tree identity, screenshots, errors, viewport overflow, 44-pixel targets, center hit tests, and native tap/click counts when execution is possible. A successful run must be attached for the exact candidate before those browser assertions can be claimed.

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to an installed supported Chromium if needed. `WORKPLACE_BASE_URL` uses an existing local server; if omitted, the script starts a local server on `WORKPLACE_PORT` (default 4199). `WORKPLACE_OUT_DIR` defaults to `/tmp/techops-workplace`; `WORKPLACE_PROFILES` can select profiles for debugging. Run the complete three-profile set for acceptance. The script does not download browsers.

## Applying and reviewing the patch

Use a clean branch based on `b56ea338b3b621ef4f03ba0d1d431cde1f611172`. Apply the supplied patch with `git apply --check` first, then `git apply`, or cherry-pick the final recorded patch commit. Run `npm test` from the repository root and serve that root with the project’s normal static HTTP workflow. The lazy JavaScript and CSS files must ship alongside the changed runtime files; publishing only `index.html` or the old bundles is incomplete.

Before merge or deployment, verify the candidate against the distributed commit receipt, run browser acceptance in an environment with Chromium, and review the resulting screenshots and profile reports. This patch itself performs no merge, deployment, external inventory change, or real support action.

## Scope limits

This is a bounded workplace expansion within the existing procedural Day loop. The seven field cases and three remote requests are authored scenarios, with one completion per save; they are not an unlimited daily incident generator. Daily readiness repeats, while procurement is deliberately finite and inventory history persists. A remote handoff records accountable ownership but does not simulate the receiving team’s eventual repair. Warranty dates are tracked without a separate warranty-claim campaign.

Google Meet, Teams, Apple management, remote consent, and cross-office calls are gameplay simulations, with no live service or device-management integration. The patch extends the existing presentation and does not deliver a new 3D workplace or a separate story campaign. Responsive controls and browser acceptance are authored; consult the exact-head CI report for rendered desktop/touch evidence. Physical-device Safari behavior remains a separate verification task.
