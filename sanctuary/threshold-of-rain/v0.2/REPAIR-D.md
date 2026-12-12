# Threshold of Rain v0.2 — repair preview D
Status: source-level repair candidate, not a validated release. Previous builds and Preview C preserved.

## Headset report, December 12
Disconnected river slabs above waterfalls; vertical support walls intersect the slide; abrupt teleport to the pool viewpoint; incoherent geometry and missing waterfall at slide head.

## Changes
- Remove exposed upstream water grids and full-height inlet support walls. Short irregular rock lips and vertical curtains replace them. Add small spring curtain beside the slide head and move the rock brow west. These are modeled spring outlets, not simulated source plumbing; contact and visibility need visual review.
- Apply terrain clearance after other height calculations; increase terrain mesh resolution; exclude conflicting decorative rock placements and sample triangles for intrusion into the rider envelope. Remove decorative end caps and separate start apron, reduce start deck. This is targeted geometry filtering, not a full collision engine; it may leave gaps that need refinement.
- Extend the shared spline into the shallow pool, taper slide sides and lower the crossing shore rim. Final feet height 3.35 m matches pool floor. Normal completion changes to walk in place, without a Guide teleport or orientation reset. Explicit skip remains.
- Target zero endpoint speed. Preserve Preview C entrances and snap-turn/portal logic. No new stations or Sonorium modifications.

## Checks and open work
All three selected scripts parse. Final route point (5.4,3.23,79.1 north) lies within pool radius 0.055; feet and floor both 3.35 m. Normal completion no longer calls viewpoint('pool'). Old inlet grids and walls absent. Synthetic 100 m ride profile has finite duration and monotonic progress, not a real route timing test. Public host DNS failed from available runtime; no live deployment, visual inspection or physical headset validation. Keep all ledger items open. Check each waterfall contact, slide clearance throughout, natural arrival and pool walking, both entrances, and Quest performance after increased terrain density.