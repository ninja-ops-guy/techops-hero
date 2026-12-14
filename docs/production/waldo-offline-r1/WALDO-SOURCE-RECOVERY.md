# Waldo R1 source and approval ledger

December 14, 2026. This public ledger preserves source identities without exposing private review-file links. The creator approved the exact R1 offline packet for a separate draft integration branch and review PR. All release, public-enablement and final tuning/art holds remain in effect.

## Current source

| Source | Commit | Tree |
| --- | --- | --- |
| [PR #187: four-fighter Combat Lab](https://github.com/ninja-ops-guy/techops-hero/pull/187) | `69327bc8b0b0339dcd0f4c1b68e61002407253bf` | `e7d8974643601d3c92fb6d623a73f41d0e78cb71` |
| [PR #190: motion, progression and K transparency](https://github.com/ninja-ops-guy/techops-hero/pull/190) | `a6b2ece12fc69cc0482b91ecaca564e8d4681d5e` | `97bb825051029f1aafaa1e43a0455f4717a9534b` |

#190 is the exact upstream base for R1. The R1.1 shell-qualification follow-up descends from the published R1 commit `4b700c8f03805de5f87f81bbd53d50e7371623d8`. Its Combat Lab and progression services inherit #187 unchanged. Its combat links and four-phase animation sampler provide the adaptation contract. The new branch does not move either predecessor ref.

| Pinned #190 file | Git blob |
| --- | --- |
| `night_combat.js` | `46408b287f53aa25b0fe3efd1881efcf310a5d3d` |
| `night_combat_lab.js` | `ce13c33565f3e56fbab563854c1a686ceb9df0ee` |
| `night_progression.js` | `6b03cd54ac465ebe9d40a75ae496fa8d2a1cc7fe` |
| `night_move_visuals.js` | `cf7201dedcf32f69f73e3b24f8a361eba9132f1c` |

The repository runner binds the corresponding SHA-256 values, all consumed unchanged tests/dependencies and the five approved runtime files in `scripts/waldo-offline-r1/source-binding.json`. The four small baseline service copies are test-only fixtures, not a second runtime.

## Recovered prior work

| Packet | ZIP SHA-256 | Role and limit |
| --- | --- | --- |
| December 13 W01, `TechOps-Hero-Waldo-Combat-W01.zip` | `745227fdd1b14a0257a8c0e1c28462f21a92e5b95c94374180cc789a7e36d04b` | Prior Combat Lab design, core, generator and provisional tuning. Its 14 core tests were rerun. |
| December 13 W07, `TechOps-Hero-Waldo-Combat-W07.zip` | `0b755a3a7213398abbdb7a602939bbb2363e2ed98990b1101f232db30b8f0000` | Separate Arena presentation precedent; all 74 manifest members verified. No server, transport or normalized PvP table is imported. |
| December 13 Combat Flow V3, `Waldo-Combat-Flow-V3.zip` | `0268ab1af20d2aca048defbd6520ac9591e459a0a8261ab475e68240fa47704b` | Seventeen retained cels plus sixteen source-derived local deformations. Candidate reference only; final likeness/animation approval is still required. |

W01's README corroborates the design, but its assistant-authored approval heading is not the original December 13 creator approval transcript. That transcript was not recovered. The current explicit mechanics instruction and subsequent R1 draft-integration approval are the authority for this work. No missing quote or art approval is invented.

W01 core SHA-256: `3afa5ec63830e207c3f2ccc36949f8179a1357bf924d7f52205f899045441b15`.

V3 atlas SHA-256: `3bcc6017574e9566cd4ad0535564eae34d5b4bc8c71faf9b4cc004ece306fbc5`.

V3 original V2 atlas SHA-256: `9d615288616ea470efb6fd8574eb31f27081c2c357e8190bbe2e95e2ecd02b3a`.

V3 final candidate renderer SHA-256: `bd10f980296f7032860789519100910894f7e741fe526ea11764f0b794852528`.

Dog atlas SHA-256: `657ee9e16c5cf0fd4543d4bea40cd217036bf12da6fb3d8722770cfe1d3a74f4`.

The rejected V3 composite board is excluded from identity anchoring. The V2 ZIP itself was not independently recovered. Historical W07/V3 test and render reports were read as prior evidence, not rerun or promoted to current browser/art qualification.

## Approved R1 identity

| Artifact | SHA-256 |
| --- | --- |
| `Waldo-Combat-Lab-Offline-R1.zip` — 454,699 bytes, 129 members | `e134f3c59d8fe0566a89879e2ed31c6601c87a0d53b67dfab1ef0534e882b04d` |
| Five-file runtime patch | `d95d0b39dde750be78d337fa3cf68ed795e14c7a9522466f2eca009f9e593650` |

All 128 manifest-listed members and the manifest were independently checked without mismatches, duplicates or extras. At the initial R1 commit, the five runtime files, new test sources, standalone HTML, animation work orders and reused W01 core were copied unchanged. R1.1 preserves all five runtime files, mechanic tests, animation work orders and W01 core. Its standalone shell, browser harness, runner metadata and documentation change for the concrete issues in [BROWSER-QUALIFICATION.md](BROWSER-QUALIFICATION.md). The source binding retains original support hashes separately from the current qualified hashes. Fresh browser results are bound to the actual R1.1 HTML and harness; they do not authorize a public release or final art/tuning.

The source order remains #186 then #187; keep #187 frozen and resolve #189/#190 overlap before a combined release. Physical-device, full-game browser/layout, audible playback, final visual and human balance acceptance remain open. R1.1 standalone Chromium results are limited to the documented local/emulated scope. Draft approval does not remove any hold.
