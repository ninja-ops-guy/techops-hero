# R3 isolated integration — 2026-12-19

Creator-approved R3 packed visuals; candidate only. Base is PR #189 at 02e0c38823596c464a92a3db53791680c2ce5082 (December 16 #195 merge). Exact approved sprite bytes and pivot/atlas contracts are retained. Old assets remain available for decode failure. Only rendering and asset inventory/cache/preview/test wiring change; the combat, input, progression and physics services are untouched.

- Rising Note: four cells; existing combat phase clock selects 0/1/2/3. Upward trail originates at authored glint 243,29, with a 165ms presentation fade. Original damage/timing and impact ring stay in place.
- Grip: S0/S1/G0/G1 use 0–40/40–80/80–120/120+ ms of existing grab clock. Capture remains immediate. Held-target variant follows the recorded grab air flag.
- Directional throw: forward (4–6), up (7–9), down (10–12) exposed at 0–45/45–105/105–180ms; retrieval (13) 180–225ms; ready (14) 225–270ms. Existing throw releases immediately. Aerial silhouette is selected while airborne and becomes grounded on landing. Cell 15 is never selected.
- Support and rise use 384×280 cells, pivot (200,270), scale 84/231, mirrored by authoritative face. The renderer does not move the target.
- New standalone canvas contract tests check all exposure boundaries, mirroring, alpha atlas identity via SHA256, geometry, fallback, no state mutation and ownership. Full-game browser script captures all three directional throws and checks that actual render calls use the dedicated cels.

## Visual gate is held
The preview dummy has a tall humanoid torso; the actual guard atlas cell (a snake) is rendered at 58 world pixels, offset 6px below the physics foot. The measured R3 approximate palm coordinates fit the preview torso but do not establish production contact. See support-r3-grip-geometry.json for both facings and both variants. Do not change target colliders, damage, trajectory, hold duration, or target position to manufacture a pass. Production grip needs a target-aware visual solution and actual screenshot acceptance. Near-wall clamping, other enemy types, air landing and physical mobile/two-device remain review gates. This branch is a draft and must not be merged or deployed without separate owner approval.
