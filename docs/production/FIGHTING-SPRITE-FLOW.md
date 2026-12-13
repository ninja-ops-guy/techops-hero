# Fighting sprites and connected moves — review candidate

Creator direction, December 12, 2026 (Eastern): work on the fighting sprites and movesets for smoother animation, continuing the request for more connected, choreographed and acrobatic movement.

Creator correction, December 13: **“Sprite for k should be fixed. Use the approved sprites.”** K's provisional code drawing has been removed from this candidate. The replacement reuses the registered K_ACTION and K_STUDIO PNGs unchanged. See the source record below.

This pass is based on offline Combat Lab PR #187 at `69327bc8b0b0339dcd0f4c1b68e61002407253bf`. Its review branch is separate from that qualified head. The public game and the existing #186 → #187 release order remain held. Review this pass as a stacked change; rebase and qualify the combined source after those predecessors land. Do not merge it into the frozen #187 candidate as an incidental update.

## Player-visible changes

| Fighter / system | Implemented change | Remaining art limit |
| --- | --- | --- |
| K | Uses the registered original K action/studio sprites for locomotion, kick, rising strike, impact, guard and recovery. Shared anticipation/contact/recovery transforms are retained. The authored back kick is oriented by its striking boot, which points opposite K's gaze. | These original sheets retain dark lenses and some opaque matte pockets. Their punch mapping reuses the authored rising-fist pose; they do not contain separate jab/cross cycles or a full set of intermediate drawings. |
| Mike | Eased anticipation, contact, follow-through and recovery around the existing move cels. A separate grounded shadow stays at the physical body. | The 80 existing authored cels across 20 states are unchanged; the timing pass does not add hand-drawn in-between cels. |
| Iona | Shared contact timing and body motion, separate pulses for repeated contacts, and bicycle recovery that follows the actual shortened move duration when progression modifies recovery. | Original band/bicycle sheets remain unchanged; more authored intermediate cels would improve limb continuity further. |
| Felicia | Uses her own violin-performance cel during the notes special, suppresses the old duplicate violin prop, and shares anticipation/contact/recovery weight movement. | Dedicated punch and kick drawings are still missing. Her original facing cells are not cycled or presented as a combat atlas. |
| Neutral punch chain | A deliberately queued late punch can continue a connected grounded jab → cross → launcher. The launcher can still lead into the existing player-requested jump and bounded air follow-up. | This adds no automatic attacks or new aerial hit allowance. |

The raster assets, cast identities, story, weapons, collision bodies, move contact times, base damage, reach and recovery durations are unchanged. The existing three-hit air limit and separate rhythm bonuses remain in force. No additional dodge invulnerability or combat-owned timer is introduced.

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

[Commit b16a77b5, “Register approved K production atlases”](https://github.com/ninja-ops-guy/techops-hero/commit/b16a77b5ebb03cb7b48ab3f7e38f95a36d236d74), registers both original PNGs. Commit `6f6a51360401a11fc975da62ef0c372907ec091d` registers their atlas descriptors. The creator's current direction requests reuse of the approved sprites; no new artwork or likeness was generated.

| Original source | Dimensions / cells | SHA-256 |
| --- | --- | --- |
| `assets/v736/k_action_atlas.png` | 2016×920; 30 cells at 288×184 | `6811803c6bf5c322fdf3f8b27729ccfefdbf7dfd7450172c4f6f320a7e50b8fb` |
| `assets/v736/k_studio_atlas.png` | 1632×1024; 24 cells at 272×256 | `6558c062da5316ddf471676edf07cc02a9638284a54e0e8980ecee6096ee0667` |

Only individually inspected cells are mapped. Empty action cells, terminals, instruments and obstacle illustrations are excluded from ordinary combat. The authored side kick is studio18, rising fist is studio19, ground impact is studio20, knockback is studio17, and the slide is action4. Original asset bytes and the older story consumers remain unchanged.

Historical asset registration is not a new clear-lens or final animation approval. The September handoff inventory marked extraction/semantic QA incomplete. This correction provides explicit source rectangles, pivots, direction and decode checks, while retaining source limitations in review. PR #163's newer clear-lens freight/walk art remains labeled as generated review candidates and is not silently promoted into this pass.

## Verification

Run from the repository root:

```sh
node scripts/production_release_gate.js
node scripts/combat_lab_browser.mjs
node scripts/fighting_animation_review.mjs --out /absolute/review-directory
```

The production gate includes three focused suites:

- `test_night_animation_flow.js`: 15 groups covering exact contact synchronization, repeated contacts, compressed recovery, repeated attacks, pause/reset/actor boundaries, reduced motion, finite transforms and rendering without simulation mutation.
- `test_night_combo_flow.js`: 20 groups covering deliberate buffering, one-slot limits, whiffs/guarded hits, real input-repeat suppression, actor/facing/posture invalidation, specials, rhythm preservation and actual Night physics at 120/60/30/10 fps.
- `test_night_fighter_rig.js`: 13 groups covering exact K PNG identity, valid source geometry, fixed source pivots, paused contact timing, raster-only drawing, facing, reset, decode failure and slide/sweep distinction, plus Iona's shortened bicycle recovery and Felicia's own instrument cel.

The corrected K source passed the aggregate gate: 133 suites and 644 JavaScript syntax checks, including 13 K/renderer groups. The final desktop packaged browser run passed original K asset decoding, the trusted 14/18/24 combo, training, Arena, retry, checkpoint restoration and reload. Final portrait and landscape qualification remains incomplete: portrait encountered renderer crashes (one earlier attempt completed its combo and Arena before crashing on reload); landscape timed out on menu/control stability. No assertion or timeout was relaxed. These failures are retained with their logs and are not counted as passes.

Before the K source correction, the full Combat Lab check had passed desktop, portrait-touch and landscape-touch profiles. Those earlier results remain historical; they are not transferred to the corrected source. Approach movement uses a held keyboard direction in every profile; these runs do not establish physical joystick ergonomics.

The initial 65 ms link queue failed a real portrait-touch check: the next press arrived after recovery and selected the separate rhythm path. The restricted 120 ms link window fixes that observed problem; the general 65 ms buffer remains. Several local browser attempts crashed or timed out. Diagnostic logs recorded GPU process exits with code 9. One earlier landscape run reached the linked launcher and timed out while waiting for recovery; its cause remains unclassified. The final unchanged landscape check passed in isolation. Passing final runs used headless Chromium with GPU disabled, one raster thread, a renderer-process limit of one, and low-end-device mode; no assertion or timeout was relaxed. These results establish functional behavior in that configuration, not hardware frame pacing or hosted release qualification.

Set `COMBAT_LAB_PROFILE=desktop`, `portrait` or `landscape` to run one existing profile in isolation. Leaving it unset runs all three. The same assertions apply in either mode.

## Review artifacts and source integrity

The review builder embeds the exact baseline and candidate renderer sources, preserves their SHA-256 digests, and embeds the existing original raster bytes. Its playable HTML and comparison video use a declared animation fixture; both sides receive the same scripted timings. They demonstrate rendering, not live gameplay, balance, sound, networking, or device acceptance. The review page's playback loop is outside the game runtime.

For reproducible video output, add `--native-video` to the review command. It uses `scripts/fighting_animation_frames.cjs` in bounded 24-frame processes and requires `@napi-rs/canvas` and ffmpeg. Add `--k-only` for the K correction comparison and use `--baseline f02fb9f956ff0d81c4e1997dd3255c1350e4effb` to show the previous provisional drawing alongside the restored sprites. The updated HTML and video embed the actual corrected renderer and both original K sheets. Earlier captures retain their historical source receipts and are superseded for K's appearance.

Visual review checks both facings, source bounds, hands/feet, contact staging, recovery and reduced motion. All newly rendered output remains a review candidate. Physical iPhone/controller feel and hosted validation of the eventual combined release remain separate acceptance steps. Original K sprite reuse does not authorize new portrait or costume revisions.
