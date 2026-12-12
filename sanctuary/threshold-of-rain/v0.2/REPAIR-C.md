# Threshold of Rain v0.2 — repair preview C
Status: committed source-level repair candidate, not a physically validated release.

## User headset observations
- Both doors appeared blank/nonfunctional.
- Right-stick turns displaced the player across the scene.
- Waterfalls appeared to originate in midair.
- Reflection pool and river edges looked disconnected.
- The unsupported water ribbon was improved in the previous preview.

## Changes
- Snap turns now alter only rig yaw; they do not translate the rig. A snap consumes that movement tick. This avoids relying on potentially stale XR camera world coordinates for turning. A bounded viewer reference-space offset is used for portal/floor/ride alignment, with guarded fallback to zero. Room-scale offset may still cause a small physical arc during a turn.
- Both portals have wider approach triggers, tested before movement and after walking, and a short recessed vestibule instead of a black plane at the arch. The existing separate interior group and reverse exits are retained. Bridge deck is a new optional Guide viewpoint; four existing viewpoints are unchanged. Landing too high no longer unexpectedly resets the visitor to the overlook.
- Waterfall source channels extend upstream into a recessed rock fissure, with rock support down to terrain; curtains extend toward the sampled terrain and wet impact strips. These are modeled hydraulic cues, not a fluid simulation. Individual receiving paths and visual contact still require inspection.
- River channel geometry and terrain bank elevations now use the same centerline, width and level. Gravel banks taper into terrain. Pool shape, paved shore and walkable height share the same radial profile; the outer apron blends toward terrain. The prior buried overflow is retained. Near-slide ferns are rooted at terrain elevation.
- No Sonorium instruments, lower pool passage, or full reconstruction of the background mountain are included. Original slide trajectory and speed profile retained from B.

## Verification
- Three C scripts parsed successfully with JavaScript Function constructor.
- Thirteen source-level checks passed: two entry points, height and lateral rejection for both, interior spawn floor match, exterior return floor match, both exit predicates and twelve successive snap rotations preserving rig position.
- Subsequent pose guard, walking-floor and bridge viewpoint edits parsed successfully. These tests are not browser or headset tests, and do not prove visually clean waterfalls or successful actual traversal.
- All repair ledger items remain open until observed in browser/Quest. Required first test: stationary right-stick turns at overlook and bridge; walk into both doors and return; inspect six fall origins and feet, shoreline and river banks from walking and flight.
- Preview A and B, v0.1 and Connected Sanctuary v0.16 remain preserved.
