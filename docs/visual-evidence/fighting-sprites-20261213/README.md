# Fighting sprite transparency — public review evidence

This folder contains the preserved visual evidence and passing logs for the approved-sprite transparency correction. K uses the original registered K_ACTION and K_STUDIO PNGs. The game prepares transparent textures by clearing reviewed background spans, including the white pocket between his legs, while preserving the original foreground pixels.

The checks below were completed before this evidence was packaged. Packaging these files did not rerun the tests or create a new capture. See [PUBLIC-SOURCE-BINDING.json](PUBLIC-SOURCE-BINDING.json) for source identities, artifact sizes and SHA-256 values, and [the implementation notes](../../production/FIGHTING-SPRITE-FLOW.md) for the broader animation and moveset changes.

## Visual evidence

| File | What it demonstrates | Capture scope |
| --- | --- | --- |
| [Ready-pose comparison](TechOps-Hero-K-Transparency-Check.png) | Original and prepared K textures over dark, magenta and checkerboard backgrounds | A static rendering comparison of the actual K adapter |
| [All mapped poses](K-Transparency-All-Frames.png) | All 15 unique mapped K cels plus the mirrored kick over the same three backgrounds | A static pose fixture, including locomotion, attacks, guard, hurt and recovery |
| [3-second motion excerpt](TechOps-Hero-K-Transparency-Preview.mp4) | The first 72 completed frames of the native comparison | 960×616, 24 fps, right-facing, dark then magenta, simulation speed 0.7 |

![K ready-pose transparency comparison](TechOps-Hero-K-Transparency-Check.png)

The review images deliberately composite the textures over visible backgrounds so remaining matte would be apparent. The native motion uses declared animation states and the actual previous/current renderers. It is a staged comparison fixture, not recorded gameplay. Actual desktop gameplay checks are recorded separately in [browser-desktop.log](browser-desktop.log).

The pixel receipt retains the original output name `K-Transparency-Before-After.png`. The packaged `TechOps-Hero-K-Transparency-Check.png` has identical bytes and SHA-256 `7196cd3710de937c05f28869a3e9b1dfb3ef11ff07f1932347cb518ca8893be3`; the manifest records this filename alias.

## Original artwork and transparency

The approved source PNGs remain unchanged:

| Source | Dimensions | SHA-256 |
| --- | --- | --- |
| `assets/v736/k_action_atlas.png` | 2016×920 | `6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb` |
| `assets/v736/k_studio_atlas.png` | 1632×1024 | `6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667` |

The runtime copies each exact-size atlas at 1:1 scale and clears frozen row spans once, caching the prepared texture. Source rectangles, pivots and foreground pixels stay intact. The retained foreground includes boots, fingers, the green shield and the pale ground-impact core. The mask SHA-256 recorded by the authoring review is `812b4af2bdc66a8b2bcfec9dd6d73a295aac9c523d4f1bd1f07080e6cf28708c`.

| Atlas | Reviewed spans | Pixels cleared to zero alpha | Unmasked pixels compared | Unmasked RGBA differences |
| --- | ---: | ---: | ---: | ---: |
| Action | 1,671 | 38,402 | 1,816,318 | 0 |
| Studio | 1,485 | 31,186 | 1,639,982 | 0 |
| Total | 3,156 | 69,588 | 3,456,300 | 0 |

Every masked pixel had zero alpha in the native full-pixel comparison. [K-Transparency-Pixel-Evidence.json](K-Transparency-Pixel-Evidence.json) retains the per-atlas results, source geometry, 19 independent native samples and output hashes. The unit suite has a separate set of 37 independent probes; these counts are not added together.

## Recorded validation

| Check | Recorded result | Evidence |
| --- | --- | --- |
| Production gate | PASS: 133 suites and 645 JavaScript syntax checks | [production-gate.log](production-gate.log) |
| K/renderer suite | PASS: 18 groups, 0 failures; includes 37 independent pixel probes and complete source-pixel preservation checks | [k-raster-tests.log](k-raster-tests.log) and `test_night_fighter_rig.js` |
| Actual desktop K renderer | Leg-gap RGBA `[0,0,0,0]`; neighboring boot RGBA `[30,33,57,255]`; action/studio preparation count 1 each | [browser-desktop.log](browser-desktop.log) |
| Actual desktop game flow | PASS: trusted jab/cross/launcher damage 14/18/24; roster, training, keyboard combat, checkpoint, victory, retry, defeat, restoration and reload | [browser-desktop.log](browser-desktop.log) |

The desktop result is from headless Chromium using software rendering. It establishes functional behavior in that configuration. No assertion or timeout was relaxed for acceptance.

## Binding the capture to validated source

The original source identities are:

| Role | Commit | Git tree |
| --- | --- | --- |
| Tested transparency implementation | `57b728cfd8c29e46b859d3052ee111b3147e8cb8` | `d947fcd35c78b3c2f1d08ce0db3fd65ae1f94058` |
| Reviewed source after verification notes | `5092b2184491548c95381f2e99bf00677a7766b0` | `cffda5332537af92ead5d9e75514a072f019c68e` |

The difference between these two commits is only `docs/production/FIGHTING-SPRITE-FLOW.md`.

The pose images were captured while HEAD was `5ffbf00fdec8277fba582e61739a7bb2484e4200`, tree `817d18d8a4075dc78cb4cd7ec9a78f8e103c6d9b`, with tracked source changes present. The original pixel receipt preserves that metadata. The captured runtime SHA-256 `7aa32097547e2ee5e7ca4abc245a0258338f1e4a0598e7a8057b1309adc80374` and authoring-script SHA-256 `893aafa26a6529856561ebb21d18d11a6a7df7ea1522ab78b46249fb21ee5e4c` both match the bytes committed at the tested and reviewed identities above. The approved atlas hashes match at both commits as well.

The motion receipt records implementation commit `57b728cf` and the immutable comparison snapshot SHA-256 `1e1bebbdc2b33ee0f71c4614e331cc40438bc87d0ca48067505991317b7e36d8`.

Publication recreated commit metadata through the connected GitHub account. Every published commit below has the identical tree as its original local counterpart. Full original and public commit IDs are also recorded in the binding manifest; the original receipts retain their capture-time identifiers.

| Original local commit | Public commit | Identical Git tree |
| --- | --- | --- |
| `f02fb9f956ff` | [6b9dec241ede](https://github.com/ninja-ops-guy/techops-hero/commit/6b9dec241edeed924bd1fa8a3829b39a5243428f) | `9300a4a79026a544c00aae15e64fe639e33c51cc` |
| `462ae196f1d8` | [d74281a2964b](https://github.com/ninja-ops-guy/techops-hero/commit/d74281a2964bb980566c578d61688a57026bf5b7) | `394d20873f8a6195303cc6a86b1c283fa4cbe99e` |
| `5ffbf00fdec8` | [1fc90dee6651](https://github.com/ninja-ops-guy/techops-hero/commit/1fc90dee66513801599e4fe4dedde5b5bc1e126e) | `817d18d8a4075dc78cb4cd7ec9a78f8e103c6d9b` |
| `57b728cfd8c2` | [f3eef235fb5e](https://github.com/ninja-ops-guy/techops-hero/commit/f3eef235fb5e479fa63fe073ebf8c6a9eb33794c) | `d947fcd35c78b3c2f1d08ce0db3fd65ae1f94058` |
| `5092b2184491` | [05bd0fc68de2](https://github.com/ninja-ops-guy/techops-hero/commit/05bd0fc68de21edaa50f5b297f1af2e4e9307af1) | `cffda5332537af92ead5d9e75514a072f019c68e` |

The review builder's default baseline now points to the published equivalent `1fc90dee66513801599e4fe4dedde5b5bc1e126e`. The manifest records this one-line compatibility update separately from the original capture-builder hash. The game runtime, pixel-review authoring script and approved atlas bytes remain unchanged. The subsequent evidence/documentation packaging does not claim a new validation run.

## Qualification limits

- Portrait and landscape mobile qualification was not renewed for this transparency correction. Earlier corrected-source mobile crashes and control/menu timeouts remain unresolved. Historical results from older sprite source are not transferred to this source.
- Physical iPhone/controller feel and hardware frame pacing remain unqualified. The desktop game check and native rendering fixture do not establish device acceptance.
- The standalone interactive comparison failed strict combined image decoding for the baseline K_STUDIO image in Chromium. No working interactive comparison is claimed.
- The configured native capture was 288 frames, or 12 seconds. It was interrupted with SIGKILL after 72 completed frames; an additional bounded retry completed no frames. The root cause is unconfirmed. Only the 3-second excerpt is delivered. [K-Transparency-Excerpt-Receipt.json](K-Transparency-Excerpt-Receipt.json) preserves these limits.
- The original artwork still reuses an existing rising-fist cel for punches and a back-kick cel for sweep contact. This pass does not add full hand-drawn attack cycles or a new portrait/costume revision.

## Stacked draft and sibling reconciliation

This pass is based on [PR #187](https://github.com/ninja-ops-guy/techops-hero/pull/187) at `69327bc8b0b0339dcd0f4c1b68e61002407253bf`. Keep the existing [#186](https://github.com/ninja-ops-guy/techops-hero/pull/186) → #187 release order and leave the frozen #187 candidate unchanged during review.

[PR #189](https://github.com/ninja-ops-guy/techops-hero/pull/189), inspected at `bcd1438605d680064855dfecd8ce037a9f248766`, is a sibling draft on the same #187 base. A read-only merge comparison found 12 overlapping files and conflicts in 10. The sibling changes require deliberate reconciliation; this folder does not establish a merge order between them. After the predecessors land, reconcile/rebase the siblings as appropriate and qualify the resulting combined source before release. These evidence files record the inspected implementation, not a completed combined-release qualification.
