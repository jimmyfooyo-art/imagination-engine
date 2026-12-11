# Threshold of Rain v0.2 — Beneath the Mountain

**Status:** Creative direction and repair ledger approved for development by delegation; implementation and device validation not yet performed. Keep the v0.1 canyon and Connected Sanctuary v0.16 unchanged.

## The experience
The canyon is the arrival, not the lobby. The water is the invitation, not a signpost. The Sonorium is the mountain's interior heart. No destination-selection screen reveals its secret geography.

Begin at the existing overlook. Retain the familiar mountain silhouette and the four Guide viewpoints. The stone flume follows the land rather than floating over it. A walker can follow its dry side path, or ride down toward the still pool. In the rain gallery, the falling water briefly separates into natural strands. Through the spray, a sliver of amber light reveals the weathered edge of a doorway. Follow the sheltered path behind the curtain, without a puzzle or a button. The sound of falling water becomes muffled as the stone closes around the visitor. A quiet stream, copper inlays and occasional reflected light lead downward and then open onto the Sonorium from a balcony. The cavern is tall and irregular, with a distant natural skylight, living roots and an interior acoustic character. Architecture is restrained, built into the rock: dark timber, dressed stone, aged copper, no floating fantasy ornament.

The bridge is the other approach. Its timber pavilion is a natural place to stop, then a modest rock opening leads into Hollow Mountain. Inside, a winding accessible ramp gives a second view into the same cavern and can return the visitor toward the upper canyon. At the lower elevation, an exit from the Sonorium leads naturally toward the reflection pool. These paths should read as a continuous place, not a collection of portal buttons. A streamed or occluded scene transition is acceptable if needed for Quest performance; do not misrepresent a loading transition as continuous geometry.

## Developer-only topology (not visitor-facing)
- Overlook / existing slide head -> slide and dry trail -> Rain Gallery -> lower slide -> Still Pool.
- Rain Gallery -> Veiled Door -> sheltered passage -> Sonorium balcony.
- Existing bridge pavilion -> Hollow Mountain passage -> Sonorium upper approach.
- Sonorium -> lower passage -> Still Pool.
- Sonorium upper return -> bridge/overlook route -> slide head.
- Future paths remain unmarked and undeveloped. No locked doors added merely to advertise them.

## Decisions
- Keep Guide's four current viewpoints: overlook, rain gallery, still pool, bridge flight. No secret-chamber menu entry.
- Slide uses an opt-in, controlled scenic/adventurous descent, with ease-in and braking before tight bends. Preserve skip, independent head tracking, no forced headset pitch/roll. Variable speed can wait until the base ride is comfortable.
- Veiled Door is a physical concealed doorway with subtle warm light and an audible clue, not magic water-parting.
- Sonorium first gets a spatially coherent architectural shell and a safe walking route. Interactive instruments remain in the existing v0.16 build until integration is ready.
- No giant labels, lore text, collectible quest markers or unrelated stations.
- Preserve old deployments and existing shared assets. Build in sanctuary/threshold-of-rain/v0.2/ with version-specific code and deliberate reuse of v0.1 art.

## First implementation sequence and repair ledger
| ID | Physical Quest feedback / requirement | Acceptance |
| --- | --- | --- |
| R01 | Floating or disconnected waterfalls and unexplained water | Inspect each waterfall from crest, foot, front and side. Give each visible water body a source and receiving channel or pool. No detached opaque ribbon or water cutting through unrelated rock. |
| R02 | Strange rock edges, mountain gaps and floating geometry | Seal visible terrain seams, embed scan meshes into solid landforms, inspect aerial and walking views. Keep the distant mountain silhouette; remove artificial-looking line/slide artifacts. |
| R03 | Trees in rock, strange floating vegetation | Use rendered terrain support and slope checks; avoid cliffs, scan intersections and architecture. Root bases visibly against ground. |
| R04 | Rider feels too wide on curves / about to fall off | Use the same centerline and cross section for geometry, water and locomotion. Test curve radius, eye offset, inner/outer clearance and ride speed. Do not force head pose; handle headset room-scale offsets without visible lateral drift. |
| R05 | Guide shots work well | Preserve the four named Guide shots; re-check composition after each material/geology change. |
| R06 | Bridge needs a destination | Establish safe walkable access and a purposeful entrance, with visibly supported bridge ends. |
| R07 | Veiled Door and Hollow Mountain | Build traversable entrance routes with floor and wall collision, a gradual acoustic/light transition and two-way exits. No surprise teleport into a wall. |
| R08 | Sonorium destination | Build one coherent interior shell with balcony, safe ramp and lower pool exit. Verify route and architectural scale before instrument migration. |
| R09 | Standalone Quest 3 | Measure headset frame pacing, motion comfort, audio localization and thermal behavior. No emulator-only pass claimed as physical validation. |

All items start OPEN. Record commit, observed evidence and retest outcome before closing each one. R01–R05 are the first playable repair increment; R06–R08 follow only when the underlying landscape and ride are stable.

## Technical anchors from v0.1
- `world.js`: shared Catmull–Rom route, 241 samples, flume profile, terrain heightfield, independent fall surfaces and vegetation placement, bridge/pavilion and lower doorway.
- `visit.js`: current 36-second arc-length ride, independent headset view, terrain and approximate flight clearance; existing four viewpoints.
- Investigate the difference between ride rig origin, tracked headset position and geometry cross-section before choosing a ride correction. Do not remove room-scale tracking.
- Terrain is a heightfield, so a true internal cavern needs explicit shell/occluder geometry or a separate interior scene with controlled transition. Do not simply place a room inside the existing solid mesh and hope collision works.
- Keep Quest performance budgets and existing resource loading behavior; use staged lighting, modest geometry, limited translucency and occlusion for the interior.

## Release gate
Compare matching before/after captures of the four Guide views, waterfall contact points, several slide bends, both entrances and interior approach. Verify desktop browser, touch and XR controller movement; document physical headset feedback separately. Publish a working versioned URL only after verifying its deployment. Keep v0.1 as rollback and v0.16 as the functional laboratory.
