# Waldo R1.1 — offline browser qualification

December 14, 2026. **Draft review only; all release holds remain.**

The standalone prototype now has real local Chromium qualification. The five approved R1 combat runtime files remain byte-identical. This follow-up changes the standalone control shell, responsive layout, browser harness and supporting evidence.

## Source identity

| Item | Identity |
| --- | --- |
| Published R1 parent | `4b700c8f03805de5f87f81bbd53d50e7371623d8` |
| Upstream #190 base | `a6b2ece12fc69cc0482b91ecaca564e8d4681d5e` |
| R1 HTML before control fixes | SHA-256 `9a1632ae8a6953bd292e11d300d29c294e5f0b100d2cb21937e51f6a8f253b8b` |
| Qualified R1.1 HTML | SHA-256 `ead059f88d17d8cc0cb9bfcb015802fb3747b40f8f6599fc63424924ba67e4f9` |
| Browser | Chromium `158.0.8127.0`, existing local `@sparticuz/chromium` 158.0.1 executable |
| Browser executable | SHA-256 `78af8b346e62fd075f14f898754c867a217302095cac0efb5560f9307aff3121` |

The complete input/dependency/support hashes are in `scripts/waldo-offline-r1/source-binding.json`. The HTML's hash is checked before and after the browser run. Evidence records the actual harness hash and every scenario outcome. Original R1 support hashes remain separately recorded; updated shell bytes are not presented as the original approved artifact.

## Reproduced problems and corrections

| Finding | Correction | Regression evidence |
| --- | --- | --- |
| The prepared test pressed Heavy during the 300 ms summon recovery, then timed out waiting for an assist | Wait for the actual summon attack to recover before the eligible heavy | Good Dogs scenario confirms sweep, exactly one assist and one full-bar debit |
| Enter/Space on a focused Pause/Leave button reached the inherited game shortcut first | A standalone prelude preserves native button activation before loading the unchanged input adapter | Pause by Enter, Resume/Leave by Space; focused Guard and Aim-down hold/release |
| A gameplay Space press released after focus moved to a button could retain jump-held state in the first unpublished fix | Intercept native keyup only when the matching native keydown is owned by the prelude | Body/canvas → button focus transition lands with `jHeld: false`, without activating Fill Focus |
| Holding touch aim while pressing Heavy with a second finger produced pointer events but no click | Dispatch physical action presses on pointerdown and suppress compatibility duplicates; preserve keyboard/assistive clicks | Trusted simultaneous touch events yield one directional heavy and one coordinated assist |
| Releasing one alias or pointer could clear another still-held source | Combine independent keyboard, pointer and focused-button ownership | A/ArrowLeft in both release orders; keyboard plus touch; pointer cancellation and pause cleanup |
| Arena retry restarted event IDs while the shell retained old history | Reset the presentation history on combat-state identity changes | Retry UI clears old rows and displays new events, preserving the selected special |
| Compact landscape could separate the visible playfield from its controls | Fit the canvas and controls to the compact viewport, retain 44 px gameplay targets, scroll to the playfield on entry | Measured canvas/control bounds and screenshots at 390 × 844, 844 × 390 and 568 × 320 |
| The relocated browser harness default pointed to a nonexistent HTML file | Resolve the installed document under `docs/production/waldo-offline-r1/` | The repository-location run succeeds without `WALDO_DEMO` |

The inherited input module and all five combat/progression/animation service files are unchanged. No new damage, contact time, reach, movement multiplier, Focus cost, unlock or reward value is introduced.

## Executed browser scope

The [current repository-location run](evidence/browser-r1.1/result.json) and [independent run](evidence/browser-r1.1/independent-result.json) each passed **42 applicable scenarios**, with **zero failures**. Two touch-only cases are not applicable to the desktop profile; they are exercised on all three touch profiles.

| Profile | Viewport | Applicable scenarios |
| --- | --- | ---: |
| Desktop Chromium | 1280 × 900 | 9 |
| Emulated portrait touch | 390 × 844 | 11 |
| Emulated landscape touch | 844 × 390 | 11 |
| Emulated small landscape touch | 568 × 320 | 11 |

The scenarios exercise native keyboard activation and release ownership, simultaneous touch and cancellation, independent input aliases, both preselected specials, complete pause-state invariance, reset/leave/reload, retry presentation, reduced-motion state invariance, control dimensions and viewport bounds. The runs recorded **zero page errors and zero external HTTP/WebSocket request attempts**. They used a local file with the browser context offline. No server, hosted preview or deployment was used.

The Arena retry case deliberately calls the public `TechOpsCombatLab.finish(false)` result boundary before using the actual retry UI. The receipt labels this fixture. It does not claim an organic Arena victory/defeat playthrough. All other scenarios use DOM input with read-only state observations. Mobile touch is Chromium emulation, not a physical device.

The separate offline runner passed all 26 process executions again, including the 36 Waldo integration tests, 106 original-fighter differential traces with zero differences, six shell checks and 14 W01 core tests. It also checked 25 JS/CJS files, all consumed source hashes, source stability and exact reconstruction of the embedded HTML. See [the offline receipt](evidence/offline-r1.1/receipt.json).

## Captured views

These are screenshots of the running geometric mechanics preview. They are not final Waldo or dog artwork.

- [Desktop playfield](evidence/browser-r1.1/browser-artifacts/desktop-playfield-fit.png)
- [Portrait playfield and controls](evidence/browser-r1.1/browser-artifacts/portrait-touch-playfield-fit.png)
- [Landscape playfield and controls](evidence/browser-r1.1/browser-artifacts/landscape-touch-playfield-fit.png)
- [568 × 320 playfield and controls](evidence/browser-r1.1/browser-artifacts/small-landscape-touch-playfield-fit.png)
- [Simultaneous-touch heavy follow-up](evidence/browser-r1.1/browser-artifacts/landscape-touch-touch-controls.png)

## Limits and release order

This clears the previously unexecuted standalone Chromium scope. It does not clear physical iPhone Safari, WebKit/Firefox, controller behavior, audible playback, frame-pacing or performance acceptance, final character/companion art, human balance review, the full game's browser qualification or combined-release gates.

Preserve **#186 → #187**, keep #187 frozen, and deliberately reconcile #189/#190 before qualifying the combined source. The new module stays outside production imports and the release manifest. Main, deployment configuration, protections, campaign ownership and multiplayer are unchanged. The PR remains draft; merge, deployment, public enablement and final tuning/art approval remain held.
