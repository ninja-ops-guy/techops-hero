# Waldo — animation work orders for the offline Combat Lab
Date: December 14, 2026 (America/New_York)  
Status: proposed production handoff; existing release holds remain in force.

## Authority and reuse

The creator's current request authorizes the mechanics prototype: grappler lights, throws, heavy strikes and directional launches, with exactly one preselected special. Good Dogs costs one full bar and lasts 30 seconds; G & J costs one full bar and is a choreographed dual-pistol finisher. The recovered December 13 W-01 packet corroborates that design and preserves previous implementation work. Its README's “Approved design” heading is not a recovered copy of the original creator approval message.

Use the exact W-01, W-07 and Combat Flow V3 identities in `WALDO-SOURCE-RECOVERY.md`. W-01 supplies prior Combat Lab mechanics and provisional tuning. W-07 supplies prior Arena presentation and control precedents. V3 supplies an existing candidate atlas and phase coverage: 17 retained cels plus 16 source-derived local deformations. These references are already-rendered candidates; none is newly certified as final character likeness or animation approval by this packet. The V3 README explicitly excludes a rejected composite V3 image board. Do not introduce that board as an identity anchor.

The handoff follows Canon Guardian's canon-locks, visual-direction and creator-updates references. Use the established game pixel-art style and the appropriate unmasked Waldo stage. Preserve the creator's later appearance corrections over older masked prison art. Bind the actual chosen identity/costume reference before final art production. Do not invent beard length, face, tattoos, jewelry, costume changes or pistol designs from text. Manchez and Katrin remain distinct male dogs; Katrin is nonverbal. No new spoken lines are specified for either dog or Waldo.

## Shared animation contract

Each attack must have four readable authored phases: **anticipation → contact → follow-through → recovery**. A holding state may loop between contact and release. These phases are a presentation contract; the simulation alone owns damage, hitboxes, grabs, movement, invulnerability, resource spending and release timing.

PR #190 exposes `TechOpsNightMoves.VERSION === 3` and `sample(n, now)` returning `kind`, `frame` (0–3), `face`, `age`, `source`, `motion`, `phase`, `progress` and `contactIndex`. The candidate's Waldo sampler must read the same `_nightCombat.time`, attack `at/windup/duration/kind/face` and selected-loadout state. A dedicated Waldo frame source must not alter any other fighter's atlas or move table.

- Use simulation milliseconds for all timing. Pause and background blocking freeze the pose at the same combat time. Draw frequency never advances an attack or the 30-second summon.
- Reset presentation history on a replacement combat state, time rollback, actor change, retry or training reset. No stale pistol flash or companion contact survives those boundaries.
- Preserve the four-cel interface while adding in-betweens. Decorative root shifts do not move the collision body, victim, camera or dogs.
- Confirmed-hit effects use the simulation's actual target-bound event. A pose reaching its contact phase does not prove that a hit landed.
- A whiff still shows an attempted attack and recovery. It must not show victim impact, successful grip, dog strike, confirmed-hit sound or damage.
- Reduced-motion mode removes decorative bob, lean, scale pulses, shake and flashes while keeping stable contact poses and nonflashing contact cues readable. It uses identical gameplay timing and event outcomes.
- Bind pistol G and pistol J to stable hands from the approved weapon/character reference. Exact handedness is unresolved in recovered source and is not assigned here. Facing changes must preserve hand/weapon identity; do not silently swap named pistols with a mirrored cel.
- Final asset outputs are transparent PNG cels/atlas, frame rectangles, foot/hand pivots, phase metadata, actor/costume source IDs and checksums. Keep motion trails, muzzle effects, dog impact cues and target reactions separate from character pixels.

## Work orders

### WALDO-ANIM-01 — Guard, locomotion and transitions

**Reuse:** V3 `guard`, `guard-low`, `step` and `guard-shift` coverage.

**Initial:** stable grappler guard with readable center of mass and feet.  
**Contact/support:** grounded foot contacts match locomotion; no attack hit is implied.  
**Follow-through:** weight transfers through hips and shoulders without sliding a planted foot.  
**Recovery:** return cleanly to the same guard after movement, throws and holstering.

Deliver idle, walk/run, stop, turn and block transitions at the prototype's actual standing scale. Any longer animation must preserve existing movement speed. V3 deformation frames can inform spacing; they do not substitute for anatomy approval.

### WALDO-ANIM-02 — Grappler light / grab attempt

**Provisional timing inherited from W-01:** 100 ms contact, 350 ms total miss recovery; existing 58-unit grab test remains authoritative.

**Initial:** compress guard and reach toward the selected facing; hands remain anatomically distinct.  
**Contact:** at 100 ms, a successful simulation grab enters a visible clinch. On failure, hands close on empty space or visibly stop short.  
**Follow-through:** successful grip becomes the hold state; a miss continues its recovery with no victim displacement.  
**Recovery:** a miss returns to guard at 350 ms. Success exits through the actual throw, interruption or release state.

Required review cases: near/far target, airborne/ground mismatch, ungrabbable target, both facings, no target and an interrupted attempt. Do not add damage to the light's grip confirmation.

### WALDO-ANIM-03 — Clinch / held-target continuity

**Reuse:** V3 `clinch`, `clinch-tight`, `grab-reach` and `reach-extend` coverage.

**Initial:** establish the grip from the actual successful light/grab event.  
**Contact:** keep two plausible hand attachment points on the target's current simulated body.  
**Follow-through:** maintain a weighted hold while awaiting a valid release direction.  
**Recovery:** release both hands on throw, interruption, target death, timeout or reset.

The target is not visually snapped into a different gameplay position. Renderer offsets may align the grip only inside the established presentation envelope. No indefinite loop or extra hold duration is introduced by the clip.

### WALDO-ANIM-04 — Side launch / directional throw

**Prototype contract:** throw contact occurs at release time 0; 270 ms total recovery. Damage and trajectory remain those of the recovered combat code.

**Initial:** load the opponent through the established clinch before release.  
**Contact:** let go at the simulation's release event, in the chosen left/right direction.  
**Follow-through:** hips, shoulders and hands complete the throw while the opponent follows simulation velocity.  
**Recovery:** regain balance and guard by 270 ms without dragging the released target.

Produce both directions and verify throw orientation at the camera edge. Do not infer a separate back-throw move, extra hit or stronger trajectory from V3's Arena-only `suplex-bridge` sequence.

### WALDO-ANIM-05 — Upward launch and downward throw

**Prototype contract:** contact at release time 0; 270 ms total recovery.

| Direction | Initial | Contact | Follow-through | Recovery |
| --- | --- | --- | --- | --- |
| Up | Load from the clinch, keeping feet and shoulder geometry readable | Release upward on the existing launch event | Continue the lifting motion while the target uses its own trajectory | Lower arms and return to grounded/airborne state by 270 ms |
| Down | Lower the center of mass from the clinch | Release into the existing downward/landing state | Finish the slam motion without adding a second hit | Recover using the simulation's grounded state |

Reuse V3 `lift-load`, `lift-drive`, `floor-release` and `recovery-rise` as candidate pose references. Air catches/throws use the existing airborne state and three-contact limit; an animation must never reset that limit.

### WALDO-ANIM-06 — Heavy strikes and directional heavy launches

The heavy family keeps PR #190's existing values. Internal move IDs are retained for compatibility; final Waldo posing must communicate his grappler identity without changing reach, speed, damage or launch force.

| Internal move | Contact (ms) | Total duration (ms) | Required read |
| --- | ---: | ---: | --- |
| `kick` | 100 | 300 | Forward power strike / directional launch |
| `rising-kick` | 110 | 320 | Upward heavy launch |
| `sweep` | 90 | 300 | Low strike / knockdown |
| `air-kick` | 70 | 230 | Airborne heavy contact |
| `air-slam` | 85 | 260 | Downward aerial heavy |

Waldo’s airborne light remains a grapple attempt. The other fighters’ `air-down` light is unchanged and is not an additional Waldo move in this prototype.

**Initial:** windup communicates the relevant direction before the contact timestamp.  
**Contact:** the impact pose is synchronized to the retained simulation contact.  
**Follow-through:** recoil/extension remains readable without copying an unrelated fighter's silhouette.  
**Recovery:** settle inside the move's actual duration; do not animate a new cancel or invulnerable frame.

Where an inherited passive can change timing, sample the actual attack's windup/duration instead of hardcoding a second animation timer. This prototype does not award Waldo another fighter's passives.

### WALDO-ANIM-07 — Good Dogs summon and follow

**Approved mechanics:** one full bar; 30,000 ms of simulation time.  
**Prototype summon animation:** 300 ms.

**Initial:** Waldo gives a concise nonverbal summon cue.  
**Contact/state change:** dogs become active on the simulation activation event; resource spend and timer are already resolved. No strike is implied.  
**Follow-through:** Manchez and Katrin take their distinct following positions using bounded simulation movement.  
**Recovery:** Waldo returns to grappling after 300 ms while the active timer continues.

Reuse the registered `assets/v736/katrin_manchez_atlas.png` crops and keep each dog's face, headwear and identifier consistent with its actual source. Do not turn them into generic large attack dogs. The UI shows remaining simulation seconds. Expiry, reset, death or mode exit removes pending assistance and presentation.

### WALDO-ANIM-08 — Coordinated heavy-hit follow-ups

**Retained W-01 proposal:** 180 ms minimum delay after a confirmed eligible heavy; 700 ms expiry window; one target-bound assist event. Manchez prepares for rising heavy, Katrin for the ordinary forward/air heavy, and both coordinate on sweep/air-slam. Coordinated two-dog contact remains one damage event.

**Initial:** an eligible heavy windup prepares the relevant dog(s); preparation may happen on a later whiff.  
**Contact eligibility:** only a confirmed unguarded heavy schedules assistance. It stores the struck target's identity and expires if eligibility is lost.  
**Follow-through:** eligible dogs approach with bounded speed and actual reach. A strike pose/impact appears only on the confirmed assist event.  
**Recovery:** dog(s) leave the contact and return to follow state. A miss/guard/dead target/obstruction/expired request produces pursuit cancellation or return, never a remote strike.

Reference limits are 440 units/second, 48-unit horizontal and 55-unit vertical reach, with the recovered clear-path check. These are prototype values, not final balance approval. No animation extends stun, resets juggle count, teleports a companion or creates a second damage callback.

Required paired proofs: heavy hit versus whiff; guarded hit; one dog versus both; different nearby targets; target dies before assistance; expiry at 30 seconds; pause/resume; reset during approach.

### WALDO-ANIM-09 — G & J choreographed finisher

**Approved mechanics:** one full bar; mutually exclusive with Good Dogs; a finite dual-pistol sequence.  
**Retained W-01 proposal:** contact attempts at 110, 230 and 350 ms; finish/recover by 650 ms. Source tuning is 12 damage per valid contact and 300-unit reach.

**Initial:** draw both pistols with hand identity consistent through the sequence.  
**Contact:** stage a first-pistol beat, opposite-pistol beat and dual beat at 110/230/350 ms. The simulation owns target selection, obstruction, guard and damage.  
**Follow-through:** individual recoil and settling connect the beats; contact cues are tied to actual confirmed contact events and stable target identity.  
**Recovery:** visibly holster and return to the grappler guard by 650 ms. No persistent gun stance or unlocked second special remains.

The new adapter captures one clear, living target at cast time. A targetless or already obstructed cast does not spend the bar or begin the clip. After a valid cast, each contact rechecks the same target, range and cover; it never retargets. The Waldo-only gravity-cancel guard preserves the full holster/recovery, while a real hurt/reset cancels remaining contacts without a refund. These refinements are proposed implementation decisions.

V3 already contains candidate near-arm, far-arm and dual recoil/settle coverage. Its generic aliases and locally deformed cels remain review references; final hand anatomy, weapon identity and staging still require creator visual review. On a miss or blocked line, display an attempted finite sequence without false victim hits. On interruption/reset, cancel later contact cues cleanly.

### WALDO-ANIM-10 — Hurt, knockdown, get-up and cancellation

**Initial:** consume the real interrupted/hurt/down state with priority over an attack clip.  
**Contact:** stop the current grip, pistol flash or assist contact cue when its source event is invalidated.  
**Follow-through:** use the actual hit reaction/air trajectory; no renderer-authored invulnerability or positional correction.  
**Recovery:** return through the existing recovery state and clear stale presentation tokens on reset.

Good Dogs' paid active duration may continue after an ordinary hit under the prototype's logic; the interrupted heavy's pending assist does not. Never infer a new summon or refund from a hurt animation.

## Acceptance evidence to attach to the existing review

For each completed clip, attach its exact source/atlas hash, phase/contact table and a concise contact sheet or replay. Inspect at gameplay scale and mirrored facing. Include at least one successful and one failed contact where applicable. Tests must show that sampling/drawing leaves simulation state unchanged, contact timestamps match the retained move, reduced motion preserves outcomes, and reset/pause does not replay effects.

This packet adds work orders and mechanics-review evidence. It does not replace the existing final likeness/animation review, device/touch testing, combined-candidate qualification or explicit approval before repository modification and deployment.

