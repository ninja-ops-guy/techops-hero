# Service-gate worker — animation handoff

Status: bounded production brief. No new motion frames have been generated, commissioned, integrated or creator-approved by this document.

## Source and current limitation

The encounter reuses the existing Shipping clerk runtime image. The asset registry contains one Shipping character slot, `shipping.clerk.idle`. The tracked asset inventory has that single clerk PNG and the dock/printer/label props; no compatible worker walk, turn or push sequence is registered. Other characters' locomotion must not be substituted.

| Reference | Exact identity | Permitted use |
| --- | --- | --- |
| Existing runtime image | `assets/campaign/shipping.clerk.idle.png`; SHA-256 `6c5a50461682e80a4788e0599f861b8ce1caf412b16887b33e3cc35695a6daff` | Preserve this worker's face/hair silhouette, blue cap and shirt, orange reflective vest, lanyard, gloves, navy work trousers, boots and clipboard. |
| Source extraction record | `assets/campaign/production_source_manifest.json`; SHA-256 `413d64aac592aeb1ca32ef5c9cffb4fb61c89efc059d47d3e35aa49e367304b5` | Records the original supplied `A80875E1-1183-46B7-811F-06291CAE24B3.jpeg`, crop `[5,5,155,405]`, transparent 256×512 canvas and content box `[57,113,199,498]`. The original JPEG is named in the record but is not in this checkout. |

The existing runtime placement uses a 70-world-pixel visible body, feet anchor `498/512`, horizontal anchor `0.5`, and visible-height fraction `385/512`. New frames must align with this actual in-game body size. The current motion is a standing-pose translation with a small bob; it is not a finished walking animation. The reference image's existing production use is evidence for continuity, not approval of newly drawn angles or frames.

## Proposed delivery

Deliver a transparent PNG atlas and separate frame metadata. Proposed names are `shipping.clerk.service_gate.atlas.png` and `shipping.clerk.service_gate.atlas.json`; they remain unregistered until review and explicit integration.

Use native 64×96 cells with a 70-pixel visible body and fixed foot anchor `(32,92)`, unless a side-by-side render demonstrates a better pixel-aligned cell that retains the same body scale. Keep labels, frame numbers, contact sheets and reference overlays out of the runtime PNG. A proposed 8-column, 5-row atlas provides 40 cells: 38 authored frames and two transparent unused cells.

| Sequence | Proposed frames / cadence | Purpose and transition |
| --- | --- | --- |
| Wait facing left | 4 / 6 fps | Worker inside the yard, oriented toward the gate; subtle breathing without wandering or false steps. |
| Wait facing right | 4 / 6 fps | Public-path dialogue, waiting at the passage and safe-street recovery. |
| Walk left | 8 / 12 fps | Worker physically crosses from x548 to x440 after release. |
| Walk right | 8 / 12 fps | Escort from the public path toward the passage and then the safe street. |
| Turn left | 4 / 8 fps, once | Facing change into the gate/leftward egress. |
| Turn right | 4 / 8 fps, once | Facing change after verified egress and before the rightward escort. |
| One-hand gate push | 6 / 12 fps, once | Free gloved hand contacts the released gate. The other arm retains the clipboard; it must not vanish or switch hands without visible action. |

These frame counts and rates are production targets for review, not existing assets. Redraw the required directions from the source identity; do not automatically mirror asymmetric clothing, the lanyard, clipboard or hand roles.

## Runtime binding

- The stable actor remains `service_gate:shipping_worker`. This work must not spawn another worker or change campaign evidence.
- The existing runtime owns position. Animation has zero root motion and cannot move the worker, open the gate, advance a phase, write saves or trigger a reward.
- Locomotion reads actual position change and simulation time. Idle applies when movement stops, including while Mike is too far ahead, at the closed passage and after handoff. Pause/dialogue/background behavior follows the existing stopped simulation.
- Gate-push presentation may begin only after Security authorization and accepted manual release. Contact frames must match the actual gate plane and opening geometry; the worker cannot push a fully open panel or pass a closed one. Any necessary gate-angle presentation is a separate bounded visual adapter over the existing `gateOpen` fact, never a new authority for egress.
- The leftward gate crossing and the rightward escort are distinct actions. Preserve the 12-pixel yard-to-public-path foot-height transition and the existing behind/in-front fence ordering.
- Verified egress still waits for the physical worker x440; the remote event still waits for the real passage position and released controls; handoff still waits for x1520. An animation-complete callback cannot supply any of these facts.
- Reload resumes at the canonical checkpoint in a coherent idle/locomotion pose. It must not replay the gate push, violin cue, remote intervention or handoff receipt.

## Acceptance evidence before promotion

Review the original reference and new frames side by side at native size and in the actual scene. Show the complete worker silhouette, face/cap continuity, clipboard/hand continuity, planted feet and stable scale. Capture the gate push from approach through clearance so the hand and gate plane can be checked together.

Required in-engine sequences: waiting inside the yard; authorized push and leftward exit; turn into rightward escort; catching up without sliding; stopping at the locked passage; remote opening and resumed escort; safe-street idle; pause/resume; and reload on both sides of egress. Include desktop and compact views, plus supported physical-device review under the repository's release contract.

Reject foot skating, changing limb counts, instant costume/clipboard changes, face drift, body stretching, blurred pixel edges, gate penetration, or an action pose that starts before its accepted command. Keep the new frames as review content until the creator's visual approval and the normal runtime/asset checks are recorded.

This handoff does not approve a new manifestation sprite, a new operator likeness, a music recording, or any publication outside the current game review branch.
