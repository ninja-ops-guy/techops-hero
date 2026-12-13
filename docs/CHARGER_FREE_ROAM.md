# Charger driving in Night Crawler

From the Night Crawler title, take the Charger, then press **E** or tap the action button beside the car. Pick **Free roam** and a first road. To see the harbor and the factories on a single drive, leave Downtown for Long Wharf. Open **Map**, select **Industrial District**, then choose **Route & park**.

### Reading the city

On a wide screen, hover over a destination or focus it to trace the approach. Click the destination or its pin to travel. On smaller screens, open **Map** while parked, select a pin, then press **Go**. **List** returns to the travel choices. Dim pins are unavailable in the current mode.

The atlas points north. The needle shows the direction of travel and the small label identifies the road or crossing. To see the waterfront crossing, drive from Downtown toward Wooster Square, select Long Wharf as the next turn, then use the GPS to park at Airport Road. The approach to the airport crosses the Q Bridge. The route to Industrial takes the north side of the harbor.

The map is a game-scale interpretation. The same 14 roads and 28 directions supply the parked preview, GPS, turns and compass. The original playable distances still set the checkpoint boundaries. Home and Waldo’s Place are fictional location markers.

### Elm City After Dark

For a short architecture tour, take Whitney Avenue toward Suburbs, turn back toward Downtown, then take Wooster Square and Long Wharf. From Long Wharf, route to Airport Road. To see the other downtown skyline, return toward the Green from Long Wharf or Wooster Square.

| Approach | Look for |
| --- | --- |
| Downtown from Home Street or Suburbs | City Hall's clock, the glazed crown at 360 State and the cylindrical corners of the Knights of Columbus tower |
| Downtown from Wooster Square or Long Wharf | Trinity, Center and United churches on Temple Street, with Harkness further back |
| Wooster Square | The elm and iron arch, brick piers, Italianate houses, cherry trees and an apizza shop |
| Suburbs | East Rock and its monument over the gables on Whitney Avenue |
| Home and Waldo's Place | West side walk-ups and fire escapes, Grand Avenue shops, the house and garage |
| Industrial District | River Street mill buildings with arched bays, chimneys and a riverside loading edge |
| Long Wharf | Canal Dock, the gap below the former Pirelli offices, working cranes and Pier 7 |
| Airport Road | Tweed's low terminal, rooftop control cab, ramp, hangars and Burr Street frontage |

The approach is a staged view toward each neighborhood. It compresses distance, building scale and sightlines. On foot, Downtown always faces the Green. The GPS keeps the Nine Squares, Old Campus, train station, port and airport in the same city orientation. The city mixes real buildings from different periods with invented shops, addresses and neon. The game has no historical date implied by the dashboard or storefront technology.

The steering camera uses the current leg to choose a skyline, including after a checkpoint reload. Roadside shopfronts and the arch share the lane projection. Street lighting follows the camera scale of the original artwork. CRT scanlines are confined to interface glass, keeping the roadway and action clear.

### New Haven in Motion

Look past the road signs on the Wooster approach to see the commuter train. The bus, cabs and wagons occupy separate cross streets. The waterfront has a tug, a wake, wave reflections, distant birds and lights on the bridge. A freight switcher passes below the stacks along River Street. On the airport road, a regional jet descends behind the terminal. These are background scenes. They do not add collision objects or change mission outcomes.

The driver moves relative to several planes. Clouds drift in front of the moon and behind the roofline. The landmark plane grows as the car approaches. A lane change moves the nearby sidewalk, rail cut and piers farther across the screen than the skyline. The opposite end of a route can present a different view of Downtown.

The renderer reads total elapsed drive time from completed legs plus the current leg. Braking leaves the city moving. Pause and map views stop the ride clock. The existing checkpoint stores both parts of this clock. Reduced motion freezes decorative movement at a fixed road position and removes the extra lane shift, approach zoom, petals and moving reflections on the Charger. Traffic, lane changes, the course and turn signs still follow the drive.

## Controls

| Driver action | Keyboard | Touch |
| --- | --- | --- |
| Change lanes | Left / Right or A / D | Arrow buttons |
| Accelerate or brake | Hold Up / Down or W / S | Hold Gas / Brake |
| Change the next turn and leave GPS guidance | T | Next turn |
| Request or cancel parking at the approaching district | F | Park / Cancel |
| Preview a route while stopped | M | Map |
| Cycle the receiver | R | Station name |
| Pause, adjust radio level or save a standalone Night | P or Escape | Pause |

Release the pedals for cruise control. Use the map arrows or tap a district to preview it. Confirm the preview to park at the destination. Escape dismisses a preview without changing the trip. Fast travel from pause goes to the approaching district, even when GPS has a later destination.

## Driving and progression

- The fictional New Haven road network links eight destinations. Each junction has a default continuation. GPS minimizes the number of roads after the present leg. Distances are game distances.
- Passing a sign keeps the same trip, lane and speed. Only parking hands the player back to the street. Cleared districts remain available as through roads. The garage visit at Waldo’s Place has its own return flow.
- Drive yourself keeps the original one-stop route. Fast travel keeps its existing timing. The story sequences have their own travel rules.
- Standalone Night saves include progress on the current road, previous stops, the next turn and any planned destination. A damaged itinerary is discarded at the original street. Station and volume preferences are local to the browser.
- The radio starts off. Elm FM plays *Last Bus on Chapel*, Afterglow plays *Overpass* and Harbor Blue plays *Three Lamps*. Each score is synthesized locally. The external player and global mute take priority.
- Dispatch pairs a short radio cue with local text bulletins. During a connected Day campaign the Industrial callback can reflect Cedar’s meeting and the East cart. Standalone Night never reads the Day save. Hearing a message never verifies a fix or awards progress.

## Regression checks

Run from the repository root with Node and Playwright Chromium available.

```sh
npm test
npm run review:check
node scripts/charger_geography_browser.mjs
node scripts/charger_motion_browser.mjs
node scripts/charger_roam_browser.mjs
node scripts/charger_drive_browser.mjs
```

Use ROAM_BASE_URL or CHARGER_BASE_URL to test an existing server or an offline file URL. The corresponding ROAM_PROFILES and CHARGER_PROFILES accept a comma-separated subset of desktop, phone, compact and landscape. Run the browser checks in sequence on memory-constrained machines. The roam suite checks a GPS drive, a manual touch route, checkpoint resume, station changes, map cancellation, fast travel and Day save isolation. Emulated touch coverage still needs a physical Safari pass.

The geography checker checks the different downtown roof profiles above the overhead road signs, renders all eight destinations and their street views, checks crossings against the shoreline, compares the compass with the route in both directions, and verifies that painted scenes and story modes keep their existing owners. Set GEO_OUT_DIR to choose the output folder. Setting GEO_BASELINE to a local commit SHA adds a before-and-after rendering.

The motion checker uses fixed poses and compares rendered pixels. It checks independent sky and street movement, lane depth, both turn extremes, repeat frames, long stops, reduced motion and unchanged input. Its gallery is a renderer study with traffic and the HUD hidden. Set MOTION_OUT_DIR to choose where to save the gallery and report. MOTION_SHOTS changes only the gallery poses.

## Visual sources

The four existing street paintings in assets/visual-combat and the in-game emerald Charger provide the continuity references. The other streets use original pixel art rendered from the same buildings, trees, weather and lighting as the drive. Visual changes are confined to ordinary Night streets and Charger travel. Character models, narrative sequences and collision geometry retain their own renderers and rules.

Geographic references include the [Connecticut DOT town maps](https://portal.ct.gov/dot/-/media/dot/policy/systems-inventory/pdf-tru.pdf#page=93), [Long Wharf and the I-95 corridor](https://portal.ct.gov/CEQ/DOT/Scoping-Notice/I95-Long-Wharf-Area-New-Haven), the [New Haven Green](https://nhpt.org/new-haven-green) and [Wooster Square](https://nhpt.org/wooster-square). The game does not fetch map tiles.


Additional architectural references include [Chapel Street](https://nhpt.org/chapel-street), [New Haven City Hall](https://visitnewhaven.com/places/new-haven-city-hall/), the [Wooster Street memorial arch](https://wetheitalians.com/news/the-memorial-arch-in-new-havens-little-italy-on-wooster-street-how-the-idea-came-about-and-what-it-represents), [Whitney Avenue](https://nhpt.org/whitney-avenue), [River Street](https://nhpt.org/river-street), [Hotel Marcel](https://nhba.yale.edu/building?id=350) and the [Tweed terminal](https://rs.locationshub.com/Home/LocationDetail?rsLocationId=006-146). The new facades, skyline and lights are drawn in the renderer. Reference photography stays outside the game.
