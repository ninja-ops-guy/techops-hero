# Day Mode · Sound check

## Play a shift

Follow standup, use Mike’s workstation and clock in. Open **Field service board → Sound check → Show route to AV cart**. Walk to the East training bay and press **E** or tap **A** at the cart.

Compare the sound at the table with the return from the other office. Either order works. Replays are free. Check a setting, repeat the test, then ask the host to share a slide and exchange a question and answer. The two observations cost two minutes each. A ruled-out setting costs two minutes. Applying a change costs three minutes. Retesting and host confirmation cost two minutes each. An uninterrupted correct visit takes 11 minutes. Only host confirmation awards the 15 XP.

The shift determines the fault. The first three shifts cover a second device joined to meeting audio, a distant camera microphone and a display taking over playback. The pattern repeats. The job is optional. A verified cart lets Mike move Cedar’s call after he hears from Cedar during INC-307 and before the link tests good. The move takes one minute. The West Wing still needs its own repair and live room callback.

## Listen

Open the settings gear to audition and adjust ambience, footsteps, equipment and interface cues. Settings and optional sound captions are stored separately from the campaign. The existing SFX slider scales the mix. The two scopes and written observations remain usable at zero volume. No microphone, real phone call or network connection is used for this test.

The lobby, offices, server area, factory and side rooms share a stereo ambience engine. Time of day changes the balance of keyboards, traffic and break activity. Movement drives alternating footfalls. A scene change, hidden page or pause releases active voices. Device tests dip the room tone. A short vocabulary of physical cues follows the saved service action. The cart uses the same signal generator for the scope envelope and audible test notes. The echo repeats 368 ms later.

Timed morning videos use **P** to pause or resume and **Right Arrow** to advance while focused. Hiding the page holds the shot. The workstation still owns skip, completion and the existing streaming music choice.

## Verification

- Run `npm test` for production checks, including Day mix routing, generated samples, sound check sequences, West dependencies, transaction rollback and film lifecycle.
- Run `npm run review:check` for review contracts.
- Run `node scripts/day_soundcheck_browser.mjs` with Playwright and Chromium installed. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to use a system browser. The script starts the local server, supplies the morning unlock through campaign APIs, then drives the visible controls. The default output is `/tmp/techops-soundcheck`. It covers desktop, portrait, compact and landscape, including a wrong diagnosis, reload, route, keyboard focus, captions and mixer persistence.
- For an unassisted check, start a new Day save, play the morning, then follow the steps above. With SFX off, save after a mistaken setting and use Continue. Finish the case, reload again and check that XP has only been awarded once. Test the physical iPhone speaker, silent mode, headphones and background resume separately from Chromium touch emulation.

The game synthesizes these sounds locally. The review build does not add songs or another music player.
