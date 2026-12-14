# Waldo Combat Lab — approved R1 draft integration

December 14, 2026. **Draft review only. Public release remains held.**

The creator approved WALDO-OFFLINE-R1 for a separate integration branch and draft review PR after reviewing the offline packet. This approval permits the proposed repository changes below. Merge, deployment, public enablement, changes to protections, and final tuning/art approval remain held.

This branch is stacked on [PR #190](https://github.com/ninja-ops-guy/techops-hero/pull/190) at `a6b2ece12fc69cc0482b91ecaca564e8d4681d5e`, tree `97bb825051029f1aafaa1e43a0455f4717a9534b`. It inherits the four-fighter Combat Lab from [PR #187](https://github.com/ninja-ops-guy/techops-hero/pull/187) at `69327bc8b0b0339dcd0f4c1b68e61002407253bf`. Both heads were rechecked before preparing this draft. The five runtime files match the approved packet byte for byte.

## What this adds

Waldo uses close-range grappler lights, a held-target state, directional throws and the existing heavy-strike/launch family. Before entering Training or AI Arena, select exactly one special:

| Preselected special | Cost | Behavior |
| --- | --- | --- |
| Good Dogs | 100 Focus: one full bar | Manchez and Katrin remain active for 30 seconds of simulation time. Eligible confirmed heavy hits schedule coordinated, target-bound follow-ups. Guarded hits, misses, blocked paths, expired requests and invalid targets cannot produce a remote hit. |
| G & J | 100 Focus: one full bar | A finite dual-pistol finisher binds its target at cast time, attempts three choreographed contacts and returns to grappler recovery. It does not retarget a replacement enemy or create a persistent gun mode. |

The existing two-slot progression interface is retained. Waldo's selected alternative resolves through slot 1; slot 2 resolves to no move. The session's choice is immutable and survives target reset/retry. Exit allows a new choice. No Waldo skill is added to saved campaign progression, and practice grants no campaign XP, cash, kills or skill allocation.

The original Mike, K, Iona and Felicia `ROSTER`, `SKILLS`, `MOVES` and `RULES` tables remain intact. The adapter is disabled by default, rejects public browser origins, and requires ownership of the actual private Combat Lab session before binding. Fabricated or copied session markers are insufficient. The production entrypoint does not import or activate it.

## Review locally

Download [Waldo-Combat-Lab-Offline.html](Waldo-Combat-Lab-Offline.html) and open the local file. It is a self-contained mechanics/timing demonstration with geometric motion markers. It embeds the actual proposed services, existing input adapter and extracted Night physics step, and makes no network or browser-storage calls. It will not activate on a public host. This is not final Waldo or dog artwork.

Select Good Dogs or G & J, then enter Training or AI Arena. WASD/arrows move and aim. E/G starts a grapple; a subsequent direction releases the throw. J uses a heavy, Space jumps, K guards and H activates the selected special. Training offers Fill Focus and target reset. Arena earns meter through combat. Pause and hidden-page state freeze the simulation clock, including the dogs' remaining time.

## Code and evidence layout

| Location | Purpose |
| --- | --- |
| Root `night_combat.js`, `night_combat_lab.js`, `night_progression.js`, `night_move_visuals.js` | Four scoped service adaptations; exact approved bytes |
| Root `night_waldo_prototype.js` | New, disabled-by-default Waldo module |
| `scripts/waldo-offline-r1/` | Approved tests, fixture, four pinned baseline services, original demo sources, W01 core tests and the repository runner |
| `scripts/waldo-offline-r1/source-binding.json` | Approved runtime, baseline, inherited dependency and support hashes |
| This directory | Offline HTML, ten animation work orders, source ledger and fresh integration evidence |

No production entrypoint, runtime import, cache version, startup limit, workflow, release manifest, campaign owner or multiplayer path changes in this draft. Supporting tests are nested deliberately; the existing production gate does not automatically add them to its root test inventory.

### Reproduce the offline regressions

Requirements: Python 3 and Node; the recorded run used Node v24.24.0. No package installation, network, Git access or repository write is needed.

```sh
python3 scripts/waldo-offline-r1/run.py
```

The runner first checks the five approved runtime hashes, the four pinned baseline services, all unchanged consumed test/dependency bytes, and the approved support files. It rebuilds the embedded HTML in memory and requires byte equality. It stages source in a temporary directory and writes fresh logs and a receipt to a separate temporary directory. Use `--output /absolute/new/directory` to choose a new evidence directory outside the checkout.

| Executed check | Result in the integration evidence |
| --- | --- |
| Eleven inherited regression scripts on exact #190 and on the candidate | 22 passing process executions |
| Waldo service integration | 36 tests passed |
| Original-fighter differential replay | 10 groups, 106 full-state traces, zero differences |
| Embedded shell using actual input and Night physics with a DOM/canvas stub | 6 tests passed |
| Reused deterministic W01 core | 14 tests passed |
| Total process executions | 26 passed, zero failed |
| Candidate JavaScript syntax, source stability and rebuilt HTML identity | Passed |

The nine inherited scripts that report counts total 144 checks/groups per source; two older scripts report pass without a count. These counts overlap with specialized coverage and are not combined into an inflated unique-test total. The original inherited fixtures do not load Waldo; the differential replay enables it while checking all four original fighters.

These results are local offline evidence, not a full production gate. The DOM/canvas stub does not establish browser rendering, layout or touch behavior. The prepared `test_browser_offline.cjs` requires an already installed Playwright/browser and remains unexecuted. Physical iPhone Safari, controllers, audible playback, frame pacing, final art and human balance review remain open. Historical PR #187/#190 browser and production results are not inherited as fresh Waldo qualification.

## Proposed tuning remains reviewable

The one-full-bar cost and 30-second Good Dogs duration are approved design. The remaining values are retained prototype proposals or inherited #190 behavior, not final tuning approval.

| Mechanic | Candidate values |
| --- | --- |
| Grappler light | 100 ms windup; 350 ms miss recovery; existing 58-unit grab reach |
| Held target / throw confirmation | Existing 1,600 ms lifetime / 120 ms minimum confirmation |
| Throws | Existing up 16, down 22, side 24 damage; proposed +10 Focus on release |
| Heavy family | Existing forward, rising, sweep, air-kick and air-slam values/timing |
| Good Dogs | 300 ms summon; one 8-damage event after an eligible heavy; 180 ms minimum delay, 700 ms request expiry |
| Companion contact | 440 units/sec; 48 horizontal / 55 vertical reach; bounded movement and clear-path checks |
| G & J | Three 12-damage contacts at 110/230/350 ms; 300-unit reach; 650 ms recovery |
| Waldo profile | Proposed 0.95 speed, 1.0 damage multiplier |

Good Dogs assistance cannot recursively schedule more assistance or extend the previous stun. G & J preflights a valid target before spending Focus, rechecks identity/range/cover at each contact and cancels on actual hurt without a refund. Waldo cannot gravity-cancel the pistol recovery. Reset, retry, death and exit clear transient grips, contacts and companion state.

## Animation and release holds

The [ten animation work orders](WALDO-ANIMATION-WORK-ORDERS.md) cover locomotion/guard, light/grip, clinch, side/up/down throws, heavy launches, summon/follow, coordinated dog strikes, the dual-pistol finisher and interruption/reset. They use simulation-owned contact events and PR #190's four-phase pose contract. Final Waldo identity/costume and named-pistol handedness require the approved visual references. Manchez and Katrin remain distinct male dogs; Katrin is nonverbal.

Preserve **#186 → #187**, keep #187 frozen, and reconcile the overlapping #189/#190 animation work before qualifying the combined release. Do not merge this work into the frozen predecessor candidate. Main publishes automatically to Pages. A stacked draft's check success is not a substitute for the hosted release workflows that filter their base to main.

The current approval authorizes this isolated draft branch and PR. It does not authorize merge, deployment, public enablement, a release tag, multiplayer deployment, final artwork or final tuning. Any source change requires a new comparison and relevant qualification.
