# Combat Lab — offline practice

From a safe Night Walker street, open Run Menu → Combat Lab. Training offers a
stationary target, a damage/contact counter and an explicit target/health reset.
Arena offers a fight against an existing guard, skimmer or hunter AI, with a
victory/defeat result and a rematch against the selected opponent.

K, Iona, Mike and Felicia each have two practice signatures. Six guided
drills teach contacts, timing and Focus. K uses the same provisional
clear-lens design as private 1v1. The older dark-glasses frame with an
opaque matte stays out of both practice and PvP. Felicia's poses and
Iona's band-reference art still require creator review. For separate
two-player sessions see [private 1v1](ARENA-PRIVATE-RELEASE.md).

Entry requires no nearby living enemy or pending attack/grab. The street state is
held in memory and restored on exit; practice health and KOs do not carry back.
Night time and campaign progression rewards/bonuses are disabled in the lab.
For the standalone Night checkpoint, saving while in the lab writes the
preserved street state; reload returns there, not into an unfinished practice
fight. No new save format or story flags are created.

Verification: `node scripts/combat_lab_browser.mjs` exercises normal UI in
Chromium desktop, emulated portrait and emulated landscape. It uses a safe-street
fixture, real keyboard combat, a one-HP target for the win, and a near-contact
one-HP fixture for defeat. It checks character selection, target damage/reset,
checkpoint contents, retry, no practice XP, and restoration of HP, cash and
kills. Mobile profiles use emulated taps for menus and combat. The run also
reloads while in practice and resumes the original street with its stored
Focus. Physical-device and simultaneous multi-touch acceptance are pending.
