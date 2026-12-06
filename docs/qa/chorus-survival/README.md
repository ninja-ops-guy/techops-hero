# The Last Store playtest

In this review build, confirming the final **Hold the Way Home** siege result takes the player directly into first-person survival horror. On return to the Low Quarter board, **Continue Chorus survival** reopens the same run. Every verified final outcome qualifies, including a partial rescue. The separately developed **First Warning** opening still ends at its siege checkpoint.

## The Cylinder weapon rack

Approach the weapon rack inside the safehouse and press **E** or **Use** to see one pistol, shotgun, submachine gun, heavy machine gun, crossbow and bow. A new visit replaces all six offers. Browsing or reloading inside preserves the shelf. Buying equips the model and adds it to the run’s carried list. The wallet starts at $80 and earns $25 for each completed round. Existing salvage still buys ordinary supplies. Owned models and the remaining wallet survive a retry within the same run. Each model shows its first-person damage, recovery time and reach in tiles.

[Weapon shelf captured in first-person practice](standard-weapons.webp)

## Playing

Serve the repository root with `python3 scripts/media_http_server.py --port 4208 --bind 127.0.0.1`. Play the native game at `/`. To try the first-person map independently, open `/chorus-survival.html?practice=1`. Practice uses a separate save. Campaign play uses the original verified siege result to identify its own survival checkpoint.

- **Night Walker.** Move toward a low rail and tap Jump to vault. While descending beside a reachable ledge, press toward the ledge and tap Jump to pull up. Downtown's first loading platform has a yellow rail and a clear street-level route below.
- **The Last Store.** WASD moves, left and right arrows or dragging turns, Shift sprints, Space jumps or traverses a barrier, E interacts, and F or click fires. M opens the map. Esc pauses. Touch controls provide movement, drag-look, sprint, traversal, interaction, and fire. Sound can be switched on in the header.
- **Between rounds.** Regroup at The Cylinder. Salvage buys supplies. Look for details that repeat across visits. During the five objective rounds, the AI partner can be pinned and needs help. At the end, four clues can reveal the service exit. Opening the push-bar door again continues the rounds.
- **Failure and recovery.** Retrying resets the current combat run and retains the discovered clues. Pausing or leaving the page saves the owned run. The siege ending and rescue record stay in the original campaign save.

## Scope and verification

This is a solo, single-map gameplay and art review stacked on the 48-resident Living Archive branch (#168). The 12-person opening (#153) lives on a separate branch. Combining those mission implementations, final art direction, physical iPhone controls and sustained device performance are open.

The release gate runs `test_night_movement_combos.js`, `test_chorus_campaign_entry.js`, `test_chorus_survival_world.js` and `test_chorus_survival_audio.js`. World simulation exercises the five rounds, clue collection, escape and continuation into round six. Other regressions exercise vaulting, mantling, drop clearance, rescue outcomes, failed saves, companion rescue, pause, muted audio and reload. See the browser evidence in this directory for the scope of the visual checks.


The desktop WebKitGTK check entered a new game, installed a completed-siege fixture at the point immediately before final confirmation, confirmed through the native mission dialog, and observed the first-person page. The run reloaded, returned to the normal title, selected Continue, and re-entered through the Low Quarter board without changing the saved siege result. The fixture was earned in the siege simulation. The complete preceding campaign was not replayed in this check.

The independent first-person browser route used keyboard controls to mantle the service ledge, walk off its far side, turn, vault the rail, and restore the first relay. Desktop and 390 × 844 layouts also covered firing, pausing, and reloading. Portrait pointer actions were emulated. The standalone practice export also entered its first round with storage disabled. The five-round clear, hidden exit, next round, and recovery of a pinned partner were exercised in the world simulation.

The side-view captures stage the player beside the first Downtown loading rail and a platform lip. The native directional input, simulation and renderer produce each airborne frame.

[Downtown rail](downtown-rail.webp) · [Vault](downtown-vault.webp) · [Mantle](downtown-mantle.webp) · [Browser results](browser-results.json) · [Siege confirmation](siege-closeout.webp) · [Return to the board](resume-board.webp) · [Safehouse](safehouse.webp) · [Rail](first-person-rail.webp) · [Phone layout](phone-layout.webp)

The first-person scenery uses original pixel textures and existing Sector 04 and Plating atlas artwork. These captures are candidate gameplay visuals. Final illustration and motion still need creator visual review under the [3D visual standard](https://github.com/ninja-ops-guy/techops-hero/pull/171).
