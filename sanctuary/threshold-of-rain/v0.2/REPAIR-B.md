# Beneath the Mountain — repair preview B

**Status: source-level prototype, not a validated release.** v0.1, Connected Sanctuary v0.16 and Preview A remain preserved. The v0.2 index now selects the B-specific scripts.

## What to explore (developer spoilers)
- Start at Rain Gallery in the existing Guide. Look west toward the rock behind the waterfall. A supported stone walkway leads to the amber-lit Veiled Door at (-12.6, 16.75, -35.5); walk into the opening. No interaction button.
- Inside, follow the passage to the first irregular stone chamber with copper floor inlays, subdued amber light and a low acoustic resonance (Sound on). The opposite passage climbs to the bridge pavilion. Both passages can be traversed in reverse.
- The bridge's west pavilion now has a second stone entrance. From Bridge flight, fly to the deck, descend to walking height, land, and follow the bridge to the timber pavilion. The entrance is at (-23, 29, -53).
- The chamber is a first architectural blockout with materials, not the final Sonorium. No instruments or lower pool exit are installed. The cave and canyon are separate scene groups, with a dark-threshold switch; there is no new webpage or XR session. A transition may be noticeable. The apparent ceiling light is not a literal skylight.
- The existing four Guide viewpoints remain; the secret chamber is not in the menu. B on Quest / R on desktop returns to the overlook. Flight and slide are disabled within the chamber.

## Repairs
- R02/R06/R07: modified local terrain, scan and buttress positions to clear the two approaches. Added doorway masonry and gallery deck. The bridge pavilion becomes a destination, and the shared chamber has two walking routes. Remaining geology gaps and bridge physical clearances need visual inspection.
- R04: curvature-aware speed profile, top target 3.1 m/s, forward acceleration and backward braking passes, bounded time steps, start-of-ride horizontal headset offset correction. Tracked eye pitch/roll remain untouched; no per-frame head correction. Snap turning is suppressed during the ride. Visible rail banking and geometry were not rebuilt; physical comfort is unverified.
- R01/R03: retain Preview A water and vegetation candidates, still open pending renders. R05: original Guide views preserved in source, composition unverified. R08: first chamber only, not the full Sonorium; R09 physical Quest verification outstanding.

## Verification performed
- All three B JavaScript files parsed successfully using JavaScript's Function constructor (syntax only).
- Eleven source-level passage tests passed: both entrance predicates, wrong-height rejection, approach floor heights, both interior spawns, both exits, and two wall-boundary rejection cases.
- Synthetic 100 m route timing test verified zero/one endpoints and monotonic progress before the final conservative speed cap; the final cap is syntax checked. This is not a browser or actual route test.
- No render, touch, physical XR, performance, asset-loading or public deployment validation performed. Keep every repair ledger item open until observed in a browser/headset.
