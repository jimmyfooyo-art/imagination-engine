# The Threshold of Rain

[Enter the playable canyon](https://jimmyfooyo-art.github.io/imagination-engine/sanctuary/threshold-of-rain/v0.1/)

A standalone Phase 2 environment for Imagination Engine. The roughly 100 m sculpted trough starts at the overlook, follows the west wall through the rain gallery, passes below the arch and opens beside a quiet pool. The branching timber pavilion and the rock spur are visible from the air. The lower timber doorway reserves the future Sonorium connection.

## Visit

| Input | Movement | Descent and arrival |
| --- | --- | --- |
| Desktop | Drag to look. WASD or arrow keys move. F toggles flight, Space/C change altitude and Shift boosts. R returns home. | Use **Ride slide** or X. Skip to the pool with X or Escape. |
| Touch | Drag the view and use the movement pad. Fly exposes the altitude arrows. | Use **Ride slide**, or choose a stationary destination in **Guide**. |
| Quest controllers | Enter VR. Left stick moves, right stick snap-turns, A toggles flight. Look and move to change flight direction. Hold the left stick button to boost. B returns home. | Left X starts the ride or skips to the pool. Y toggles sound. |
 
Select **Sound on** for spatial audio. The quiet pool, sheltered gallery and overlook can each be visited without riding. Desktop flight runs at up to 7.6 m/s or 18 m/s while boosting. The same speeds are available on controllers. Desktop steering follows the ride until the visitor drags the view. In XR, the head remains independently tracked.

## Render review

| Actual browser capture | What to inspect |
| --- | --- |
| [First overlook](review/first-overlook.jpg) · [release overlook](review/overlook.jpg) | The new entrance framing, flume grain, spillway contact, canopy and warm opening in the cloud. |
| [Behind the falls](review/gallery.jpg) | The side passage and the gaps between water ribbons. |
| [Quiet pool](review/pool.jpg) | Local bank reflections and the view back up the flume. |
| [Bridge flight](review/air.jpg) | The real arch opening and the relationship between the cliff, pavilion and slide. |

The captures come from the running WebGL scene at 1200 × 740 with its controls hidden. Initial comparison exposed a thin suspended walkway, a tiled water highlight and uniform vegetation. Subsequent passes added a retaining wall, spillway lips, roughness and normal maps, a still-pool reflection probe, a new canopy atlas, contact shadows and a closer visitor viewpoint. The distant painted atmosphere and the scan detail near the camera carry much of the realism. The reference has finer spray breakup, more varied geology, a smaller apparent arch and richer transitions from planted ledges into rock.

## Runtime decisions

- The pinned A-Frame 1.7.1 runtime and existing exterior textures are referenced in place. All Phase 2 source and new art live in this versioned directory. Existing scene entry points and shared interaction scripts were preserved.
- A centripetal spline defines the stone trough, moving water ribbon, dry ledge, retaining stone and ride trajectory. Movement uses arc length, with eased travel over 36 seconds. Walking uses the sampled route and terrain profile. Flight checks simplified terrain, arch and roof clearances inside a bounded canyon.
- Near ledges combine authored solid landforms and a decimated photogrammetry scan. Rock groups switch between 2,453 and 561 triangles per instance with distance hysteresis. The sky and remote peaks use a generated matte. The tree canopy uses crossed cutouts. Fern geometry moves in a vertex shader.
- The stream, falls, pool, spray and river use separate surfaces. The pool samples a 128-pixel-per-face cube capture baked once at startup. The main sun uses one fixed 1024-pixel shadow atlas. Cloud rays belong to the sky image. Local mist is animated. This avoids screen-wide volumetric and reflection passes during movement.
- Four Web Audio emitters place spray, low water noise and bypass flow around the visitor. Listener orientation follows the camera. The gallery filters the high-frequency fall sound. The emitters use procedural noise, with independent seeds and filters.
- The slice requests 72 Hz when the immersive session supports it. No paid dependencies, third-party runtime hosts or API keys are required. See [art sources and licenses](CREDITS.md).

## Performance and validation

Measured on the release content in headless Chromium 138 with software WebGL. The table reports the mono renderer's submissions. It cannot establish headset frame timing.

| View | Draw calls | Triangles |
| --- | ---: | ---: |
| Overlook | 43 | 146,988 |
| Gallery | 38 | 162,490 |
| Pool | 39 | 135,278 |
| Bridge flight | 38 | 126,860 |

A controlled visibility test at the overlook isolated 73,590 triangles in the initial scan placements. Distance meshes reduced overall submissions from 184,828 to 146,988 at the same viewpoint. Disabling the nine local mist draws removed only 18 triangles. Their outstanding cost is translucent pixel coverage, especially in stereo. Disabling alpha-tested vegetation removed 24,974 triangles. The scene uses 21 renderer-tracked textures including render targets. A fresh public browser visit reported approximately 3.65 MB of encoded subresources.

**Public release check.** A fresh Chromium session fetched the HTTPS page and all observed runtime resources successfully. The published world script matched the local SHA-256 at runtime revision `4a55e2c`. Browser tests exercised walking, vertical flight, audio on/off, slide progress, skip, guide arrival and full completion with deterministic simulation ticks. Touch-mode Chromium received real synthetic touch events on the movement pad and completed the still arrival. The Meta IWER Quest 3 profile exposed two controllers and stereo cameras. Automated checks exercised immersive entry, A flight, left-stick movement, B return, X ride/skip and session exit. The emulator was injected by the test harness and is absent from the shipped experience.

**Firefox.** On a virtual display with software OpenGL, Firefox 136 rendered the scene and passed walking, flight, ride/skip, deterministic full arrival and guide travel. Audio activation could not be confirmed in that virtual sound environment.

**Open hardware work.** Physical Quest 3 frame pacing, sustained 72 Hz, thermals, controller feel, motion comfort and perceived audio localization remain unverified. A headset review should sample at least ten minutes across the overlap of leaves, water and mist, then follow the entire ride and orbit both sides of the bridge. The aerial view exposes repeated rock features, billboard foliage and simple outer terrain; the flying collisions follow approximate authored envelopes. The reflection probe is static. The gallery, pool and lower threshold are playable; instruments and the Sonorium interior belong to the later integration phase.
