# After Hours · Charger drive and recovery

## Get behind the wheel

Start Night Crawler. Choose a difficulty and take the Charger. At the parked car in Downtown, press **E** or tap the action button. Select **Drive yourself**, then a destination. Fast travel remains the default.

- Left and right arrows, A and D or the on-screen arrows change one lane at a time. Hold Up or W to accelerate, Down or S to brake. On touch, hold Gas or Brake.
- Release both pedals to cruise. The car maintains a following gap. A change into occupied space is refused. Pass slower traffic by moving into an open lane. The speedometer reads mph and the route card shows distance remaining in feet.
- Press **P**, **Escape** or the pause button. Resume, finish by fast travel or use the standalone Night save to return to the title. Choose Resume Night to continue the same trip. Backgrounding pauses the drive and clears held controls.
- The route selector shows the last completed drive’s time and passes. Fast travel earns no drive result. Neither path grants extra cash, quest progress or combat credit.

The game uses short authored trips. Names and scenery evoke New Haven. Distances, scenery and lanes are fictional. Downtown, Long Wharf, Industrial, Wooster, Airport, Suburbs, Home and Waldo have separate destination artwork. Existing locks, cleared districts, Waldo’s social area, vehicle wear and the established arrival hooks still determine which routes are available. The Waldo social area retains its own return trip. Campaign-only encounters and Good Dogs cannot launch this mode.

## Runtime boundaries

The Night owner lazily loads the renderer, controls, stylesheet and stereo mix. The drive uses the street frame and clock. It stores plain data inside the existing drive record, advances in short bounded steps, and returns to the original destination loader. A missing renderer or unusable ride payload falls back to regular travel. The soundscape uses the current user-activated audio context and SFX controls. Traffic passes follow the lane and relative speed of the car actually overtaken.

Day background recovery applies to the free floor. The guard releases held keyboard, directional and stick inputs, verifies ownership of the active revision, and saves at most once per suspension unless a rejected write needs a retry. Dialogue, side rooms, encounters and other modes retain their normal checkpoints. A profile-only save warns that position could not be preserved. The new readback checks help detect stale tabs. Web Storage still cannot guarantee an atomic transaction across simultaneous tab writes.

Standalone Night verifies what storage retained before leaving for the title or settling a result. A failed write offers a retry. Completion markers cannot be replaced by the same run’s late background callbacks. Save formats stay compatible with existing fast travel.

## Checks

- Run `npm test` and `npm run review:check`. The gate includes the ride model, Day lifecycle, Night checkpoint and Night audio tests.
- Run `node scripts/charger_drive_browser.mjs` with Playwright and Chromium. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use an installed browser and `CHARGER_OUT_DIR` for screenshots and JSON. Set `CHARGER_BASE_URL` to target an existing deployment or a packaged file. The only storage fixture is an unrelated Day profile marker. Travel uses visible controls.
- Run `node --test scripts/test_good_dogs_coop_exit.mjs` to verify the Good Dogs launch harness releases the delayed wrapper before waiting for dependent controls. The production co-op check still waits for readiness and checks independent input. This is a harness fix.
- Desktop Chromium covered Long Wharf via normal arrival, including seven passes and mid-drive title recovery. Three emulated touch layouts covered lane changes, pedals, pausing, switching to fast travel and arrival. The portrait run also saved and resumed. Two simultaneous offline renderers crashed in a memory-constrained run. All four passed sequentially with temporary media moved out of memory-backed storage. Real iPhone audio, WebKit stability, sustained performance and controller support still need separate qualification.

This is a review branch based on the Day sound pass. No release, merge or visual approval is implied.
