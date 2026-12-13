# Night Walker · Practice and private 1v1

This is the review entry point for the integration based on main b56ea338, the private Arena stack through #141, and the separate combat fixes in #137. Earlier v1 and v2 design documents describe historical behavior. This candidate keeps the older LAN prototype separate. Living World, additional story scenes, the store expansion and unrelated Day changes are outside the candidate.

## Play

**Practice.** With Python 3, run `python3 scripts/media_http_server.py --port 4173` from the checkout. Open http://127.0.0.1:4173 and enter Night Walker. Once on a safe street, use Run Menu [C] → Combat Lab. Choose Training for six guided drills and free practice, or Arena to fight a Guard, Skimmer or Hunter. You can retry the matchup or return to the street. Training and AI fights award no cash, XP or campaign progress. A standalone save during practice returns to the street on reload.

**Local two-player test.** With Node 22 or 24, run `npm run arena:private`. Open http://127.0.0.1:4260 in two separate browser profiles. Choose a fighter, create a room and enter its code in the second profile. Only the focused window receives keyboard input. Use separate devices for simultaneous human play. The server has no database and stores rooms in memory. Closing it ends every room. Use Ctrl+C to stop it. The game and Arena servers are independent. The private mode does not access campaign storage.

**Two enrolled devices.** The optional `npm run arena:lan` listener requires an explicit private IPv4 address and mutual TLS 1.3. Set the following environment variables on an isolated test host. Keep keys outside the checkout and every web root.

| Variable | Required value |
| --- | --- |
| ARENA_PRIVATE_IP | A specific RFC 1918 address assigned to the host |
| ARENA_CERT | Path to a PEM server certificate chain trusted by both clients, with the IP in the SAN |
| ARENA_KEY | Path to its restricted private key |
| ARENA_CLIENT_CA | Path to the dedicated test client CA certificate, never its signing key |
| PORT | Optional, defaults to 4260 |

Open the HTTPS address printed by the listener from each enrolled browser. Each device must have a distinct valid client certificate and private key issued for client authentication by that CA. The seat binds to the client certificate. Keep access restricted to the test LAN. Do not forward the port or publish it. The local test used two temporary identities on one host. Two physical devices, provisioning UX and operational certificate rotation still need verification.

## Rules and recovery

The server owns movement, hit timing, damage, round transitions and Focus. First to two round wins. Both seats vote to continue. On a reload use Resume in the same tab before the original seat deadline. A resume rotates the token and releases controls. Refreshing during a vote requires a new vote. The default in-match timeout is 10 seconds. A waiting room without a host heartbeat expires after 120 seconds. There is no recovery after expiry or a server restart.

| Input | Result |
| --- | --- |
| A/D, W/S or arrows | Move and aim |
| E / J | Light / heavy. Chain three timed light hits, jump after a confirmed launcher |
| Space / Q / Shift | Jump, block, dash |
| Down + dash | Ground slide or a once-per-airtime gravity cancel. No invulnerability |
| G with direction | Close throw. Back reverses direction. An air throw ends the juggle |
| H / Y | Spend 16 / 24 Focus on the selected fighter's first / second signature |

| Fighter | H | Y |
| --- | --- | --- |
| Mike | Breaker, grounded | Sweep, grounded |
| K | Rise, grounded | Descent, airborne |
| Iona | Flurry | Burst |
| Felicia | Violin notes | Missile call, grounded |

These are normalized, single-contact variants. Campaign passives, equipment and upgrades do not transfer. A valid startup spends Focus even on a miss. A signature cannot refund itself. Protocol 2 uses the explicit arena-signature-v3 ruleset, 12 button bits and schema 3 checkpoints. Earlier directional checkpoints cannot be loaded into this simulation. The unchanged legacy client remains available through `npm run arena:prototype`.

## Verification and release decision

Run `npm ci`, `npx playwright install --with-deps chromium webkit`, `npm test`, `npm run test:arena`, `npm run test:browser:practice`, `npm run test:browser:arena-core`, `npm run test:browser:arena` and `npm run test:browser:arena-advanced`. TLS tests require OpenSSL. The Actions job records the checked-out commit and tree, browser evidence, and source hashes. Review the [network test design](ARENA-NETWORK-QUALIFICATION.md) before interpreting the synthetic latency measurements.

**Public release remains on hold.** Verify the hosted checks on the candidate SHA, review K's provisional clear-lens design, Iona and Felicia art and animation, then test on physical iPhone Safari and a second device. Verify multi-touch, orientation changes, reconnect, audio and sustained match balance. Measure real network jitter, lost actions, frame times, memory and capacity over long sessions before opening access. The HTTP snapshot model has no prediction or rollback. Unacknowledged actions may be lost. Public identity, matchmaking, moderation, service operations, 2v2 and Breach are outside this private build.

To back out before release, stop the private listeners and return to the main checkout. Preserve the original Night save. Do not publish private evidence as final artwork.
