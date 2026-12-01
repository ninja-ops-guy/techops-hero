# Good Dogs retro graphics

Graphics release prepared against live main `3f8e59c`. The graphics were ported independently of unrelated local campaign work.

## Art and motion

- Corrected cream dog identities: Katrin's black beanie and blue identifier; Manchez's brown ushanka and orange identifier. Original reference clothing retained.
- New Mission 7 industrial arena and Warden artwork, aligned with existing world coordinates. The arena's painted laser was removed so the real gameplay barrier remains authoritative.
- Generated transparent 4-by-4 effects atlas: dust, amber impact, cyan impact, and debris sequences.
- Running/takeoff/landing dust, impact bursts, falling debris, breathing, stride bounce, attack lean, jump stretch, and landing squash. Dog animation uses transformations of single character illustrations, not full frame-by-frame walk cycles.
- Effects share the existing game update/render loop, pause with gameplay, have bounded counts, and respect reduced motion. Collision and combat rules remain unchanged.
- Boss health now occupies its own HUD row, including short landscape screens.
- Mission 7 depth update: architecture at 0.18 camera speed, rotating fan banks and service lights at 0.38, steel uprights at 0.65, and foreground sill housings at 1.22. Sparse drifting dust, segmented steam, and soft light shafts animate on the existing paused gameplay clock; reduced motion holds the scenery still. Foreground geometry stays below the combat plane. These layers are procedural canvas geometry over the generated arena image.

Assets live in `assets/good-dogs-retro`. Exact generation prompts, source paths, and hashes are recorded in [retro-graphics-sources.json](retro-graphics-sources.json). User authorization permits transparent game assets instead of the Canon Guardian comic-page format.

## Depth across maps

`runtime_world_depth.js` adds decorative planes to the existing Night renderer. Each theme has independent far/middle/near camera speeds, subdued animation, and foreground details below the traversable floor. All motion uses the existing simulation step and pauses for menus, hidden tabs, and gameplay pause. Reduced motion freezes autonomous scenery while preserving camera parallax.

| Map | Treatment |
| --- | --- |
| Good Dogs 1 / home grounds | Layered foliage, swaying branches, drifting leaves, near grass |
| Good Dogs 2 / launch bay | Chimney haze, suspended service machinery, practical lights, receding floor seams |
| Good Dogs 3 / orbital breach | Slow star and dust planes, distant service frames, near ribs |
| Good Dogs 4 / Cell 118 | Recessed animated service panels, inspection lights, cable runs |
| Good Dogs 5 / access core | Native 3D wall fans, suspended motes, subtle practical-light variation; matching 2D fallback |
| Good Dogs 6 / Cell 1984 | Surveillance-colored service panels, scanning light strips, near conduit |
| Good Dogs 7 / Warden | Existing fan-bank, steam, light-shaft and foreground-sill depth pass |
| Downtown / Sector 04 | Receding skyline, window lights, near service lines |
| Long Wharf | Distant cranes, swaying ropes, moving water highlights |
| Industrial | Smoke, suspended machinery, warm lighting |
| Wooster Square | Layered trees, drifting petals, foreground foliage |
| Airport | Distant service towers, windsocks, runway reflections |
| Suburbs / Home / Waldo property | Garden layers matched to existing property art |

Mission 8 is a cinematic ending; the existing authored ending and flight sequence are retained. This pass covers playable Good Dogs maps and the shared Night maps, not office interiors or prerecorded cinematic art. It does not add new walkable platforms, enemies, or hazards.

Validation artifacts for this extension are in `artifacts/world-depth`: mission 1–6 browser fixtures (including the actual M5 WebGL renderer), all seven standard Night districts, short landscape screenshots, and motion/preference checks. `test_runtime_world_depth.js` checks 19 profile mappings, deterministic pause/reduced-motion behavior, camera response, bounded drawing, and state isolation. Mission fixtures load levels directly and then use real movement input; they do not establish full campaign completion.

## Preview

From this directory run `node scripts/retro_preview.cjs`, then open http://127.0.0.1:4196/. Choose Good Dogs and the desired play mode. This preview follows normal progression; the automated test alone uses a direct Mission 7 fixture.

## Validation

Presentation, co-op, state integrity, compositor, asset registry, staging, HUD, and entrypoint checks pass. JavaScript syntax checks pass. The Playwright smoke test exercises actual running, jumping, and attacks, confirms all five images render, checks reduced motion, and records no browser errors at desktop and short landscape sizes. This is not a full campaign playthrough.

The complete production gate reports two failing groups: `test_runtime_autofix.mjs` and `test_runtime_triage.mjs`. Both failures also reproduce in the unchanged source checkout; the first concerns a missing diagnostic and the second Windows mock-gh handling. Logs, screenshots, browser report, and independent visual review are in `artifacts/retro-graphics`.
