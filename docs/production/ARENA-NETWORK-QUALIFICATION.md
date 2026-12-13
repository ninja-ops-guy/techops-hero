# Private Arena network qualification

Run `node --test arena/network-qualification.test.cjs` from the repository root. The suite also runs under `npm run test:arena`. Each test starts an advanced Arena server on an ephemeral IPv4 loopback port and closes it afterward. The API requests use real HTTP. Node drives the server's interval callback and clock in virtual time, so every run sees the same ordering.

## Reproducible impairment schedule

Each of two seats sends 100 inputs per profile after moving into range. At zero-based attempt `i`, the baseline has no added delay. The other profiles use the nominal round-trip time plus `((i * 17) % 41) - 20` milliseconds of jitter. Half of this delay, rounded down, precedes admission. The rest follows it. Attempts are separated by the larger of 33 ms and that attempt's delay.

One seat taps light every tenth attempt starting at index 2. The other holds guard. For each block of 100 attempts at 1% loss or 20 attempts at 5% loss, both seats lose request 2 before admission and reply 12 after admission. The test retries each unacknowledged sequence once and requires rejection. The two types of loss deliberately coincide with attack attempts to make missed and duplicate hits easy to detect. The harness samples both seats at the expected contact tick, checks their shared match state, and checks the exact damage total. It also verifies that a subsequent neutral input restores control.

| Nominal RTT | Request / reply losses per seat | Delivered strikes | Input to contact (ms) | Snapshot age (ms) | Lag (ticks) |
| --- | --- | --- | --- | --- | --- |
| 0 ms | 0 / 0 | 10 | 74 / 81 / 81 | 8 / 15 / 16 | 0 / 0 / 0 |
| 50 ms | 1 / 1 | 9 | 94 / 117 / 117 | 32 / 45 / 49 | 1 / 2 / 2 |
| 100 ms | 5 / 5 | 5 | 126 / 137 / 137 | 55 / 71 / 75 | 3 / 4 / 4 |
| 200 ms | 5 / 5 | 5 | 176 / 187 / 187 | 105 / 121 / 125 | 6 / 7 / 7 |

The last three columns give nearest-rank p50 / p95 / p99 from the synthetic schedule. Input to contact runs from dispatch through the authoritative move's contact tick. Snapshot age runs from the represented simulation tick to modeled reply receipt. Lag counts the simulation ticks between those two events. Only acknowledged snapshots contribute to age and lag. Contact samples are small, so the upper percentiles often equal the maximum. The apparent 50% strike loss in the 5% profiles comes from targeting the ten taps.

## Lifecycle checks

- Mike earns Focus through eight blocked attacks. A lost acknowledgement and duplicate signature input must produce exactly one Focus charge and one hit.
- A missed release leaves controls active at 250 ms. Further ticks clear stale motion. After two seconds of silence, a held action requires a fresh release before the next strike. A 12-second absence with the other seat polling produces one frozen timeout result and eventual session expiry.
- A full first-to-two match plays through two scored rounds. A repeated vote counts once, a delayed vote from an old round cannot consent to the rematch, and an old high-sequence attack cannot enter the next round. Scores and health reset for the rematch.
- Two simultaneous rooms receive asymmetric attacks, an out-of-order input and a leave. The other room keeps playing with its own score and movement.
- One hundred sequential room cycles alternate which player leaves. Both old credentials must fail after cleanup, and fresh pairs continue to join beyond the 32-room limit.

## Limits

These results describe deterministic API behavior on loopback. The harness models loss at the application boundary and sends scripted inputs. It does not reproduce the browser retry timer, a human player's reaction time, physical device rendering, TCP congestion or real internet routes. The room test checks externally visible cleanup, without measuring memory or internal map counts. A sustained wall-clock soak, browser impairment runs, physical-device checks and hosted capacity measurements remain necessary to judge public online play.
