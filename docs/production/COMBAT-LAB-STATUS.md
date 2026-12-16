# Night Walker · Practice and AI Arena

Choose **Night Walker → Standard → Take the Charger** from the title screen. On a safe street press **C** or tap **Run Menu**, then select **Combat Lab**. Finish an attack or grab and move away from nearby enemies before entering. The option stays hidden during story encounters and driving.

- **Training** starts with a stationary target. Choose a fighter, then reopen the menu for **Guided combat drills**. Practice contact, timing, launching, throws, slide cancels, specials and a diving combo. Reset the target, refill Focus or change your equipped moves at any time in free practice.
- **Arena** offers a Guard who blocks, a Skimmer who dashes and a Hunter who lunges. Select **Fight again** after a match to retry with the same opponent and moves. Select **Return to the street** to resume the original run.

Mike, K, Iona and Felicia share basic attacks. Each has a passive and two equipped specials. Use **H** and **Y** or the **More** touch controls. The practice display shows damage and contacts. The Arena display tracks the opponent's health. Both modes run in the game without a multiplayer service.

## Try the aerial sequence

Choose **Training → Guided combat drills → 7. Land a diving combo**, or try it in free practice. Face the target and start close enough for the rising kick to connect.

1. Hold **Up** and press **Kick** (J). Tap **Jump** (Space) while the fighter draws the knee back. A hit lets you follow the target into the air.
2. Release Up and tap **Punch** (E). You can enter this press before takeoff. Only one follow-up is stored, and you can steer away at any time.
3. As the punch retracts, press **Down + Kick**. Contact sends the fighter into a dive. Let the landing finish to complete the drill.

In free practice, try **Iona**. Replace the punch with **Up + Kick** for a three-contact bicycle kick. Each successful kick uses one of the three available air contacts. For a separate somersault, tap Jump twice with a short gap.

The shared moves also work on ordinary Night Walker streets and in AI Arena. The timing follows the combat clock through hit stop and pause. Reduced motion removes decorative arcs and full-body spins. The drill and move changes are offline only.

## Progress and saves

The lab pauses the street clock. Hits, knockouts and victories in the lab award no campaign money, kills, XP, skills or story progress. Leaving restores the prior health, position, opponents and Focus. Saving or reloading a standalone Night session during practice restores the street. Unfinished exercises and AI matches are temporary.

## Verification

Run `npm ci`, `npx playwright install --with-deps chromium`, `npm test` and `npm run test:browser:practice`. For local play, run `python3 scripts/media_http_server.py --bind 127.0.0.1 --port 4173` and open [the game](http://127.0.0.1:4173/).

Run `npm run test:browser:choreography` for just the aerial route. It starts at the title, uses the normal controls and checks the visible fighter, damage sequence and return to the floor. The browser clock controls input timing. Phone profiles use touch emulation. Physical devices and player feedback still need separate review.

The first browser suite serves only files in the release asset manifest and fails on missing assets or multiplayer requests. Browser tests use desktop, portrait and landscape profiles. They set up a safe street and shorten selected victory and defeat scenarios with low health. Input, checkpoints and reloads use the actual game. Separate tests exercise all six drills. Emulated taps do not establish physical phone acceptance.

The K drawing uses clear lenses. Iona's two runtime sheets and K's drawing come from [the original integration](https://github.com/ninja-ops-guy/techops-hero/pull/185). [Iona's art review and provenance](https://github.com/ninja-ops-guy/techops-hero/tree/67edceffa35b5ac877287333d47cb834cd8ebe68/art-review/iona-nightwalker) remain with that work. Fighter poses remain subject to visual review. No public multiplayer endpoints, room codes or match servers are part of this change.
