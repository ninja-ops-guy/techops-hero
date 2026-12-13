# Day Mode • Living Shift

## Finding INC-307

Start a standard Day shift. Finish standup and the morning at Mike’s desk. Open **Field service board → Scans stuck at Receiving**. The same case stays available through **Workplace operations → West Wing** and at the West Wing rack. Work in progress survives Continue. The work order also appears under **Handoff** once Mike takes the call.

Watch the lobby at opening, around 09:00 and at lunch. Five passing employees carry work between desks and change their remarks as service returns. They share the existing floor with the campaign contacts. The passers-by provide ambient conversation and yield to the player’s marked route. Reduced motion freezes their travel. A provider outage leaves the building lights on.

## Review path with solutions

1. Ask Receiving what happened after the beep. Check the label desk and Cedar room in either order. Compare West with East and identify the shared uplink. The diagnosis holds new lower-priority remote sessions until the link test. Active sessions, urgent requests and named handoffs remain available.
2. Mark the patch rack. Walk there and use **E** or **A**. Try following an unrelated lead. Its circuit stays live. Follow **W-07** to **SW-2 port 07** with the cable or labeled controls, inspect the connector and get clearance. The note on WO 4412 asks about clock agreement. Its timestamps never establish who did the work.
3. Seat the lead and test the path. A link light alone does not verify a business task. Cedar can rejoin at any point after the test.
4. Read the held batch. Previewing a full resend catches a duplicate. Match the existing receipt for 616, post 617–621, confirm six cartons with Receiving and check six labels. Finish any remaining callback. Check **Handoff** and the floor.

The shortest route takes 27 simulated work minutes plus travel. Each distinct incorrect diagnosis or duplicate preview takes two extra minutes once. The final callback grants 30 XP and one reputation point once. Existing open tickets age during the work. INC-307 is an optional workplace incident and leaves campaign ticket flags and the daily ticket count unchanged.

## Verification

Run `npm test` and `npm run review:check` from the repository root. The gate includes `test_day_west.js`, `test_day_life.js`, `test_day_patchbay.js` and the workplace controller tests.

With Playwright and Chromium available, run `node scripts/day_west_browser.mjs`. This separate check starts a local server. It uses the title controls and prepares morning assignments, standup and the video skip through the campaign API. From that point it walks via keyboard, uses real mouse or touch controls, chooses one wrong hypothesis and a live cable, reopens a saved run and checks the final award. Phone profiles emulate viewport and touch in Chromium. Device and Safari review remain separate.

- `WEST_PROFILES=desktop,portrait,compact,landscape` selects the profiles.
- `WEST_OUT_DIR` sets the folder for screenshots and the JSON report.
- `WEST_BASE_URL` selects an existing build. Otherwise the server uses `WEST_PORT` or 4278.
- `WEST_RECORD=1 WEST_PROFILES=desktop` captures JPEG frames and input timings. This variant checks Continue after the last callback so the recording stays uninterrupted.
