# Felicia violin-rig implementation

December 14, 2026. Review candidate based on PR #189, commit `bcd1438605d680064855dfecd8ce037a9f248766`.

## Result

Felicia now uses her violin rig for directional heavies, can reel an enemy into a follow-up, performs a cartwheel from a dash, and keeps explicit grabs and directional throws. The real Combat Lab includes a pull → light → incendiary → recoil drill. The new sprite renderer is connected to the production Night character path and registered with the release asset manifest.

This is an isolated implementation candidate. It has not been merged or deployed. The creator requested these features; the working names, exact inputs, tuning and newly generated poses remain reviewable implementation choices.

## Controls and behavior

| Input for Felicia | Behavior |
|---|---|
| J / Heavy | Neutral violin-rig projectile. |
| Left or right + J | Fires a hook in that direction. A caught eligible enemy physically travels toward Felicia and is released within striking range. |
| W / Up + J | Rising rig attack. Can launch grounded targets or extend an airborne sequence within the shared limit. |
| S / Down + J | Down-forward incendiary projectile. Firing produces backward recoil, including when the shot misses. |
| Shift, then E or J | Cartwheel dash attack with one damage contact. |
| G | Close capture. While holding, direction + G throws. |
| Shift, then G | Explicit dash grab, separate from the cartwheel. |
| E | Light attack. |
| Space | Jump. Up remains an aim input. |

The existing Violin Volley, missile call, Evasive Sweep and Precision Kick remain available. Other characters keep their contextual kick and dash-grab behavior. Felicia's touch control and both desktop/mobile HUD hints now say Heavy and distinguish the cartwheel from a grab.

The preview's movement and aim pad, attack buttons and four sequence buttons use the actual input adapter. Its dummy has a simple training silhouette. The game implementation uses the existing game target renderer.

## Implementation rules

- Hook travel, collision, catch, reeling and retraction are combat state. The cable renderer reads that state without moving an enemy or awarding hits.
- A successful distant pull ends approximately 42 world units center-to-center in front of Felicia. Close enemies are released in place. Walls and stage boundaries constrain movement.
- One pull allowance persists through throws, landings and recoil, and resets only when the target regains control. A damaging hook counts toward the shared three-hit airborne limit.
- Cinder recoil travels up to 42 world units across 150 ms. Aerial recoil supplies at most one lift benefit per airtime and does not restore jumps.
- The incendiary impact supplies bounded damage. Flame presentation does not create an uncontrolled repeated hitstun or damage loop.
- Interruption, removal, actor change, reset, leaving practice and arena results release transient hook state.
- The renderer uses per-cel weapon sockets, mirrored facings and row-aware ground pivots. Sprite coordinates are a visual projection of the compact combat collider; no renderer-side collision is added.

## Art included

The raw 4×4 core atlas contains 16 new transparent poses: four each for neutral heavy, hook, cinder recoil and cartwheel. It was generated with the original approved Felicia and band reference images as concrete local inputs. Hair, jacket embroidery, trousers, sneakers and arcade proportions follow those originals. Source and output hashes, exact requests, alpha measurements, index maps and independent static review are in `docs/felicia-rig/`.

Existing approved base poses support movement, lights, jump and guard. Four previously authored candidate cels support grab, hold and directional throw releases. These older throw poses do not show a stowed rig, and forward throw reuses the reaching cel. Up-heavy currently uses a shared braced rig pose plus an upward runtime pulse; a unique upward-aim animation is still missing.

The separate support-sheet generation was rejected by the image service. No support output was produced or claimed. The exact refusal is retained in `docs/felicia-rig/generation-outcomes.json`. The existing candidate cels are openly provisional. New art has been independently reviewed for use in this preview, and still awaits the creator's visual review.

## Verification

The production release gate passes all 136 registered suites. On the final run, syntax checking passed 651 JavaScript files. The new authored mechanics suite covers 14 groups and 10 mirrored/frame-rate routes; the independent behavior suite covers 12 groups. Updated choreography keeps 14 groups and 40 timing/facing routes across the roster.

The standalone browser review passes eight routes across both facings, real keyboard hook/grab/up-throw, pause behavior, a mirrored touch hook, a 390×844 mobile layout without horizontal overflow, and no page errors or failed assets. The implemented hook → light → cinder route records 3 contacts and 44 damage; cartwheel records 1 contact and 18 damage; up throw → rising rig records 2 contacts and 42 damage. Missed cinder records no damage and still moves Felicia backward by 42 units. These are current candidate tuning values.

The fullgame browser review stages only the release manifest and follows Title → Nightcrawler → Standard → Take the Charger → skip cinematic → Combat Lab → Training → Felicia. Real keyboard inputs earn the final drill. Hook, cinder, cartwheel, grab, up throw and up-heavy use actual sprite sheets through the production renderer. The run checks page/network errors, registration, gameplay outcomes and one sprite draw per observed character render.

The standalone clip is a deterministic capture of the actual canvas renderer at 30 video frames per second, with the real input/combat/physics code advancing at 60 Hz. It is silent and contains no generated animation between gameplay frames. Mobile testing uses a Chromium touch viewport; it does not certify an actual iPhone Safari session or multiplayer behavior.

## Reproduce

Install the project's development dependencies and supply a working Chromium executable when using the browser scripts.

```sh
npm test
node scripts/build_felicia_preview.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium node scripts/felicia_preview_browser.mjs
CHROMIUM_EXECUTABLE=/path/to/chromium node scripts/felicia_fullgame_browser.mjs
```

The builder defaults to `artifacts/felicia-rig/Felicia-Combat-Preview.html`; its optional first argument changes that output path. `FELICIA_PREVIEW_OUTPUT` changes the standalone browser review's output directory. The generated HTML embeds the actual modules, assets and unmodified street update function, and works offline. The source receipt records module hashes and the final HTML hash.

The source branch preserves production cache/version registration. Release remains a separate decision after review of this implementation and its explicitly documented art gaps.
