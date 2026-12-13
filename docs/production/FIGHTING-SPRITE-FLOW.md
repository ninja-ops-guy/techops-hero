# Fighting sprites and connected moves — review candidate

Creator direction, December 12, 2026 (Eastern): work on the fighting sprites and movesets for smoother animation, continuing the request for more connected, choreographed and acrobatic movement.

This pass is based on offline Combat Lab PR #187 at `69327bc8b0b0339dcd0f4c1b68e61002407253bf`. Its review branch is separate from that qualified head. The public game and the existing #186 → #187 release order remain held. Review this pass as a stacked change; rebase and qualify the combined source after those predecessors land. Do not merge it into the frozen #187 candidate as an incidental update.

## Player-visible changes

| Fighter / system | Implemented change | Remaining art limit |
| --- | --- | --- |
| K | Interpolated arm and leg poses, fixed bone lengths, planted-foot weight changes, knee chamber and kick extension, continuous fall/get-up, and downward attacks that recover to guard. The beanie, clear lenses, over-ear headphones and readable K patch remain in the existing drawing. | The procedural K design is still provisional. This pass does not certify a final model sheet. |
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

All sprite timing consumes the combat simulation clock. Pause, hidden-page suspension, checkpoint reload and actor replacement cannot advance a pose using wall-clock time. Reduced motion suppresses decorative translation, rotation and scaling while preserving the contact cel and meaningful limb articulation.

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
- `test_night_fighter_rig.js`: 9 groups covering fixed-length bones, continuous contact and fall motion, ground bounds, recovery to guard, clock isolation, Iona's shortened bicycle recovery and Felicia's own instrument cel.

The aggregate gate passed 133 suites and syntax-checked 644 JavaScript files in the local candidate. The final packaged full-page Combat Lab check passed desktop, portrait-touch and landscape-touch Chromium profiles in separate runs, including roster rendering, training, AI victory/defeat/retry, checkpoint restoration and reload. Each profile also completed the new deliberate jab → cross → launcher check through trusted keyboard presses or touch taps: three contacts at base damage 14/18/24 and no automatic fourth attack. Approach movement uses a held keyboard direction in every profile; these runs do not establish physical joystick ergonomics.

The initial 65 ms link queue failed a real portrait-touch check: the next press arrived after recovery and selected the separate rhythm path. The restricted 120 ms link window fixes that observed problem; the general 65 ms buffer remains. Several local browser attempts crashed or timed out. Diagnostic logs recorded GPU process exits with code 9. One earlier landscape run reached the linked launcher and timed out while waiting for recovery; its cause remains unclassified. The final unchanged landscape check passed in isolation. Passing final runs used headless Chromium with GPU disabled, one raster thread, a renderer-process limit of one, and low-end-device mode; no assertion or timeout was relaxed. These results establish functional behavior in that configuration, not hardware frame pacing or hosted release qualification.

Set `COMBAT_LAB_PROFILE=desktop`, `portrait` or `landscape` to run one existing profile in isolation. Leaving it unset runs all three. The same assertions apply in either mode.

## Review artifacts and source integrity

The review builder embeds the exact baseline and candidate renderer sources, preserves their SHA-256 digests, and embeds the existing original raster bytes. Its playable HTML and comparison video use a declared animation fixture; both sides receive the same scripted timings. They demonstrate rendering, not live gameplay, balance, sound, networking, or device acceptance. The review page's playback loop is outside the game runtime.

For reproducible video output, add `--native-video` to the review command. It uses `scripts/fighting_animation_frames.cjs` in bounded 24-frame processes and requires `@napi-rs/canvas` and ffmpeg. The delivered 24-second video retains its original source snapshot. A compatibility receipt verifies identical renderer modules, raster artwork and move definitions against the final source; the later input-queue change is outside the fixture's staged-attack path. The final interactive HTML embeds the final combat module.

Visual review checks both facings, hands/feet, the K patch, contact staging, falling/recovery and reduced motion. All newly rendered output remains a review candidate. Creator art approval, physical iPhone/controller feel and hosted validation of the eventual combined release remain separate acceptance steps.
