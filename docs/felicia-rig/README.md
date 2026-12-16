# Felicia violin-rig asset provenance and review

This packet accompanies the Felicia moveset implementation and previews. It contains **16 newly generated core attack poses**, the unchanged original approved base art, and an older grab/throw candidate sheet. The new core and existing grab/throw candidates have been visually inspected; **creator acceptance of these new/candidate poses has not been obtained**.

## What is included

| File | Purpose and status |
|---|---|
| `assets/felicia-rig/felicia-base.png` | Exact original 1536×1024 approved Felicia source, 12 cells. No repainting or background removal. |
| `assets/felicia-rig/felicia-core-r1.png` | Exact native 1536×1024 RGBA output, 16 new poses. Independent static review passed for candidate integration with packing notes. |
| `assets/felicia-rig/felicia-grapple-candidate.png` | Exact recovered 1254×1254 K/Felicia candidate sheet. Felicia indices 8–11 support provisional grabs/throws. These are existing cels, not newly generated support output. |
| `references/band-reference.png` | Second original generation input. Felicia occupies the third row; the other characters are not identity sources for her. |
| `references/reviewed-unselected/felicia-violin-magic-acrobatics.png` | Previously generated, unapproved bowing/gesture/kick sheet. Included as inspected evidence; not selected for the new rig moves. |

All PNG bytes are preserved. Runtime base, core, and grapple copies were compared byte-for-byte with their original files. `asset-manifest.json` maps exact original paths and hashes to portable package paths. The old complete V2 project and the current repository are not duplicated.

## Core atlas index map

Indices are zero-based and row-major. The core atlas uses a 4×4 grid of 384×256 cells. A cell rectangle is `[column*384, row*256, 384, 256]`.

| Move | Indices | Sequence |
|---|---|---|
| Neutral violin heavy | 0, 1, 2, 3 | Ready, brace, violet discharge, recover |
| Grappling pull | 4, 5, 6, 7 | Aim, hook release, reel, release tension |
| Incendiary down heavy | 8, 9, 10, 11 | Lower rig, down-right aim, amber discharge/recoil, recovery |
| Cartwheel dash attack | 12, 13, 14, 15 | Lunge, handplant, inverted kick, landing |

The runtime supplies hook cable/projectile travel, pull motion, incendiary effects, recoil displacement, and hit/impact effects. A static sprite review does not establish those gameplay behaviors.

### Unique up-heavy artwork remains missing

Up-heavy currently shares the braced rig core poses **7 then 3**, with a runtime upward pulse. Those are not unique authored upward-aim or upward-discharge cels. Neither the recovered bowing sheet nor V2 pose proxies supplies a fitting violin-rig up-heavy. Keep this artwork explicitly provisional.

## Existing grab/throw candidates

The 1254×1254 existing sheet has 4×4 cells. Use rounded boundaries `[0,314,627,940,1254]` on both axes. Only the third row is selected here.

| Index | Rectangle `[x,y,w,h]` | Current use |
|---|---|---|
| 8 | `[0,627,314,313]` | Grab reach; reused for provisional forward-throw release |
| 9 | `[314,627,313,313]` | Grab hold and throw recovery |
| 10 | `[627,627,313,313]` | Up-throw release |
| 11 | `[940,627,314,313]` | Down-throw release |

The selected poses match Felicia's curls, gold-embroidered black jacket, patterned trousers, sneakers, and facial style. Limbs are coherent on static inspection. The older sheet does not depict the violin rig or held-target contact. Rig stow continuity, grip contact, transition cels, and a distinct forward-throw release remain provisional. V2 grab/throw renders are explicitly marked source-art proxies and are not evidence of dedicated authored cels.

## Transparency, boundaries, and anchors

The original base and new core are RGBA with alpha values 0–254; the existing grapple sheet uses 0–255. Brown RGB in fully transparent pixels may appear in some inspection tools. It is hidden color data, not a reason to chroma-key the source.

The core's exact cells contain no meaningful foreground crossing their boundaries: the maximum alpha at any cell edge is **1**, with no edge pixel at alpha 16 or above. The requested clear 16-pixel margin was not fully achieved; visible bounds at alpha 32 have a minimum margin of **8 pixels**. Preserve full source cells and use transparent padding or controlled anchors when packing. Do not claim a uniform 16-pixel gutter.

The main core foot baselines are near y246/247 in rows 1–2 and y242/243 in rows 3–4. The inspected renderer uses row-aware pivots to account for this difference. The selected existing grapple cells have edge alpha at most 1. Full threshold statistics and exact rectangles are in `core-alpha-grid-report.json` and `source-bounds-and-index-map.json`.

## Generation record and refusal

`felicia-core-request.json` and `felicia-support-request.json` are frozen, byte-preserved native request records. Their absolute paths are intentionally retained as evidence of the actual local input bindings; `asset-manifest.json` provides portable archive locations.

The core request returned the included native image. The second support request was refused before output: **HTTP 400**, code **moderation_blocked**, phase **input**, categories **violence**, request ID **7321485a-7168-4f32-8cea-d365db8b08b0**. There is **no support output**, and no retry, alternate generator, or bypass was attempted. `generation-outcomes.json` records those exact observed error fields; it does not fabricate a raw service response.

This is transparent gameplay sprite production. The inspected comic-specific compiler hardcodes opaque 2:3 cinematic reader-comic output, and its native contract requires `transparent_background:false`; it was not applicable to this job. **No comic production-gate PASS is claimed.** Validation here consists of actual input bindings/hashes, raw output inspection, alpha/cell measurements, and independent static visual review.

## Review and approval boundaries

The approved original source identity is the authority for Felicia's appearance. That source approval does not transfer to new equipment, new poses, integration, or release. The core is a generated candidate reviewed for preview integration. The older grab/throw art remains an existing unapproved candidate. The unique up-heavy and the gaps listed above are openly provisional.

`felicia-core-independent-review.json` reviews all 16 core poses. `felicia-existing-support-art-review.json` records fitting older cels and the remaining gaps. These reports do not claim gameplay, input, hitbox, damage, combo, mobile, or multiplayer validation; those belong to the implementation's separate testing and preview evidence.

## Integrity and package layout

`package-manifest.json` contains SHA256 and byte counts for all package payload files. `SHA256SUMS.txt` additionally covers that manifest. A checksum container cannot include its own checksum; the manifest states these exclusions explicitly. Run `sha256sum -c docs/felicia-rig/SHA256SUMS.txt` from the extracted `Felicia-Violin-Rig-Assets` folder. The ZIP's own checksum is retained in the delivery receipt outside the archive.
