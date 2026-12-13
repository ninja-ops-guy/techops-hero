# Fighting sprites and connected moves — review candidate

Creator direction, December 12, 2026 (Eastern): work on the fighting sprites and movesets for smoother animation, continuing the request for more connected, choreographed and acrobatic movement.

Creator correction, December 13: **“Sprite for k should be fixed. Use the approved sprites.”** K's provisional code drawing has been removed from this candidate. The replacement reuses the registered K_ACTION and K_STUDIO PNGs unchanged. See the source record below.

Creator approval and transparency correction, December 13: **“Approved. Just make sure sprites are transparent … for k for example his legs … make sure it’s all transparent.”** The background between K's legs is now removed from prepared game textures, alongside reviewed background pockets and floor strips in the other K cels. The approved source drawings, sheet coordinates and foreground pixels are preserved.

This pass is based on offline Combat Lab PR #187 at `69327bc8b0b0339dcd0f4c1b68e61002407253bf`. Its review branch is separate from that qualified head. The public game and the existing #186 → #187 release order remain held. Review this pass as a stacked change; rebase and qualify the combined source after those predecessors land. Do not merge it into the frozen #187 candidate as an incidental update.

## Player-visible changes

| Fighter / system | Implemented change | Remaining art limit |
| --- | --- | --- |
| K | Uses the registered original K action/studio sprites for locomotion, kick, rising strike, impact, guard and recovery. Reviewed background spans become transparent in cached game textures. Shared anticipation/contact/recovery transforms are retained. The authored back kick is oriented by its striking boot, which points opposite K's gaze. | The original dark lenses remain. Punches reuse the authored rising-fist pose; there are no separate jab/cross cycles or full intermediate drawings. Sweep uses the available back-kick contact. |
| Mike | Eased anticipation, contact, follow-through and recovery around the existing move cels. A separate grounded shadow stays at the physical body. | The 80 existing authored cels across 20 states are unchanged; the timing pass does not add hand-drawn in-between cels. |
| Iona | Shared contact timing and body motion, separate pulses for repeated contacts, and bicycle recovery that follows the actual shortened move duration when progression modifies recovery. | Original band/bicycle sheets remain unchanged; more authored intermediate cels would improve limb continuity further. |
| Felicia | Uses her own violin-performance cel during the notes special, suppresses the old duplicate violin prop, and shares anticipation/contact/recovery weight movement. | Dedicated punch and kick drawings are still missing. Her original facing cells are not cycled or presented as a combat atlas. |
| Neutral punch chain | A deliberately queued late punch can continue a connected grounded jab → cross → launcher. The launcher can still lead into the existing player-requested jump and bounded air follow-up. | This adds no automatic attacks or new aerial hit allowance. |

The original raster files, cast identities, story, weapons, collision bodies, move contact times, base damage, reach and recovery durations are unchanged. Only reviewed background pixels are cleared in K's prepared textures. The existing three-hit air limit and separate rhythm bonuses remain in force. No additional dodge invulnerability or combat-owned timer is introduced.

## Controls and timing

Open **Night Walker → Standard → Take the Charger**, reach a safe street, then **Run Menu → Combat Lab → Training**. Choose Mike, K, Iona or Felicia.

- Press **E / PUNCH** for the first jab. After it connects, press again during the final 120 ms of recovery to queue the cross. A further deliberate press in that move's recovery queues the launcher.
- A confirmed launcher still permits **Space / JUMP** to begin the existing aerial follow-up. Use **E / PUNCH** or **J / KICK** in the air; direction still chooses high/low variants.
- Up + aerial KICK retains Iona's three-contact bicycle kick. Down + aerial KICK retains the slam. The air-hit budget is unchanged.
- The expanded 120 ms window applies only to a confirmed grounded neutral jab/cross link. The general action buffer stays at 65 ms. Early queued intent is discarded if its link eligibility changes before activation.
- A miss, shielded hit, different actor, changed facing, posture, stun or cancellation prevents inappropriate inherited links. Directional attacks, kicks and grabs keep their own meanings.
- The slower 260–500 ms rhythm window still earns its existing bonuses. Buffered linked attacks use their original press timestamps and do not automatically earn those bonuses.

All sprite timing consumes the combat simulation clock. Pause, hidden-page suspension, checkpoint reload and actor replacement cannot advance a pose using wall-clock time. Reduced motion suppresses decorative translation, rotation and scaling while preserving meaningful contact cels. The K adapter draws only the approved raster source; an unavailable or incorrectly sized source shows an explicit loading/unavailable state and never substitutes Mike or a procedural character.

## K source restoration

[Commit b16a77b5, “Register approved K production atlases”](https://github.com/ninja-ops-guy/techops-hero/commit/b16a77b5ebb03cb7b48ab3f7e38f95a36d236d74), registers both original PNGs. Commit `6f6a51360401a11fc975da62ef0c372907ec091d` registers their atlas descriptors. The game continues to use those approved drawings. Generated background-extraction previews were inspected but excluded as runtime assets because they changed dimensions, shading and some inner-leg pixels.

| Original source | Dimensions / cells | SHA-256 |
| --- | --- | --- |
| `assets/v736/k_action_atlas.png` | 2016×920; 30 cells at 288×184 | `6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb` |
| `assets/v736/k_studio_atlas.png` | 1632×1024; 24 cells at 272×256 | `6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667` |

Only individually inspected cells are mapped. Empty action cells, terminals, instruments and obstacle illustrations are excluded from ordinary combat. The authored side kick is studio18, rising fist is studio19, ground impact is studio20, knockback is studio17, and the slide is action4. Original asset bytes and the older story consumers remain unchanged.

Historical asset registration is not a new clear-lens or final animation approval. The September handoff inventory marked extraction/semantic QA incomplete. This correction provides explicit source rectangles, pivots, direction and decode checks, while retaining source limitations in review. PR #163's newer clear-lens freight/walk art remains labeled as generated review candidates and is not silently promoted into this pass.

## Transparent sprite preparation

`night_k_fighter.js` contains frozen, source-bound row spans for each approved atlas. After exact-size image loading, it copies the original image to an offscreen canvas at 1:1 scale and clears only those reviewed background spans. A DOM canvas is available as a compatibility fallback. The prepared surface is cached once per atlas; normal animation still draws one original cel, with no per-frame color search, image processing or additional simulation clock.

The masks distinguish empty background from pale foreground. The leg gaps, spaces behind bent limbs and isolated floor lines are removed; boots, fingers, the green shield and the white core of the ground-impact effect stay intact. There is no blanket white color key. A preparation failure produces the existing explicit K-unavailable state rather than displaying the uncleaned sheet or a substitute character.

The authoring review compares every unmasked pixel to the original, checks that every masked pixel has zero alpha, and inspects all 15 unique mapped cels plus the mirrored kick on dark, magenta and checkerboard backgrounds. The other fighting sources are audited separately; merely having an alpha channel is insufficient evidence of a clean cutout.

The final reviewed masks clear 38,402 action pixels and 31,186 studio pixels. The full native comparison found zero differences outside those masks. The other fighting sources for Mike, Iona and Felicia showed no comparable opaque matte pockets or background panels; their original soft edges and intended effects remain unchanged.

## Verification

Run from the repository root:

```sh
node scripts/production_release_gate.js
node scripts/combat_lab_browser.mjs
node scripts/fighting_transparency_review.mjs --out /absolute/transparency-review
node scripts/fighting_animation_review.mjs --out /absolute/review-directory --k-only --alpha-review
```

The production gate includes three focused suites:

- `test_night_animation_flow.js`: 15 groups covering exact contact synchronization, repeated contacts, compressed recovery, repeated attacks, pause/reset/actor boundaries, reduced motion, finite transforms and rendering without simulation mutation.
- `test_night_combo_flow.js`: 20 groups covering deliberate buffering, one-slot limits, whiffs/guarded hits, real input-repeat suppression, actor/facing/posture invalidation, specials, rhythm preservation and actual Night physics at 120/60/30/10 fps.
- `test_night_fighter_rig.js`: 18 groups covering exact K PNG identity, valid source geometry, fixed pivots, paused timing, raster-only drawing, facing, reset, decode failure and slide/sweep distinction; frozen background masks, cached preparation, DOM fallback and preparation failures; full source-pixel comparison and independent transparency/foreground probes; plus Iona's shortened bicycle recovery and Felicia's own instrument cel.

The prior K restoration passed the aggregate gate: 133 suites and 644 JavaScript syntax checks, including 13 K/renderer groups. Its final desktop packaged browser run passed original K asset decoding, the trusted 14/18/24 combo, training, Arena, retry, checkpoint restoration and reload. These are historical results; the transparency correction has its own source-bound evidence. Prior portrait and landscape qualification remains incomplete: portrait encountered renderer crashes (one earlier attempt completed its combo and Arena before crashing on reload); landscape timed out on menu/control stability. No assertion or timeout was relaxed. These failures are retained with their logs and are not counted as passes.

The transparency implementation at `57b728cfd8c29e46b859d3052ee111b3147e8cb8` passed **133 suites and 645 JavaScript syntax checks**, including all **18 K/renderer groups and 37 independent pixel probes**. The desktop game run also passed. It sampled the actual K renderer and confirmed RGBA `[0,0,0,0]` in the former white leg gap, preserved the neighboring boot's original RGBA `[30,33,57,255]`, and prepared each sheet exactly once. The actual 14/18/24 combo, training, Arena, retry, checkpoint restoration and reload also passed. Portrait/landscape and physical-device qualification were not renewed in this transparency pass.

Native pose sheets cover all mapped cels on three backgrounds and the mirrored kick. The delivered motion excerpt contains the first 72 completed frames (3 seconds at 24 fps) of the declared comparison. A later native batch and a smaller bounded retry were terminated with SIGKILL; no full 12-second capture is claimed for this pass. The separate interactive HTML still fails strict combined image decoding in Chromium and is retained only as source/diagnostic evidence. These capture limitations do not override the passing desktop game-renderer checks.

Before the K source correction, the full Combat Lab check had passed desktop, portrait-touch and landscape-touch profiles. Those earlier results remain historical; they are not transferred to the corrected source. Approach movement uses a held keyboard direction in every profile; these runs do not establish physical joystick ergonomics.

The initial 65 ms link queue failed a real portrait-touch check: the next press arrived after recovery and selected the separate rhythm path. The restricted 120 ms link window fixes that observed problem; the general 65 ms buffer remains. Several local browser attempts crashed or timed out. Diagnostic logs recorded GPU process exits with code 9. One earlier landscape run reached the linked launcher and timed out while waiting for recovery; its cause remains unclassified. The final unchanged landscape check passed in isolation. Passing final runs used headless Chromium with GPU disabled, one raster thread, a renderer-process limit of one, and low-end-device mode; no assertion or timeout was relaxed. These results establish functional behavior in that configuration, not hardware frame pacing or hosted release qualification.

Set `COMBAT_LAB_PROFILE=desktop`, `portrait` or `landscape` to run one existing profile in isolation. Leaving it unset runs all three. The same assertions apply in either mode.

## Review artifacts and source integrity

The review builder embeds the exact baseline and candidate renderer sources, preserves their SHA-256 digests, and embeds the existing original raster bytes. Its HTML and comparison video use a declared animation fixture; both sides receive the same scripted timings. Browser and native acceptance are recorded separately. They demonstrate rendering, not live gameplay, balance, sound, networking, or device acceptance. The review page's playback loop is outside the game runtime. Background controls expose dark, magenta and checkerboard comparisons.

For reproducible video output, add `--native-video` to the review command. It uses `scripts/fighting_animation_frames.cjs` in bounded 24-frame processes and requires `@napi-rs/canvas` and ffmpeg. Use `--k-only --alpha-review` for the transparency comparison against the prior approved-sprite restoration, published at `1fc90dee66513801599e4fe4dedde5b5bc1e126e` with the identical tree as local `5ffbf00fdec8277fba582e61739a7bb2484e4200`. The configured 12-second capture changes backgrounds during both facing directions; only the 3-second right-facing excerpt completed for this review. To inspect the earlier provisional-figure replacement instead, select `--baseline 6b9dec241edeed924bd1fa8a3829b39a5243428f`, the published equivalent of local `f02fb9f956ff0d81c4e1997dd3255c1350e4effb`. The HTML and video embed the actual current renderer, its reviewed alpha masks and both unchanged K sheets. Earlier captures retain their historical source receipts.

The [public visual evidence and source mapping](../visual-evidence/fighting-sprites-20261213/README.md) include the before/after image, all mapped poses, the completed motion excerpt and validation logs. Publication through the connected GitHub account recreated commit metadata; each original implementation tree was verified unchanged. The final publication changes only this documentation, review evidence, and the review builder's baseline reference. Sibling draft #189 also changes fighter animation and must be reconciled before a combined release; the #186 → #187 predecessor order remains unchanged.

Visual review checks both facings, source bounds, hands/feet, contact staging, recovery and reduced motion. All newly rendered output remains a review candidate. Physical iPhone/controller feel and hosted validation of the eventual combined release remain separate acceptance steps. Original K sprite reuse does not authorize new portrait or costume revisions.
