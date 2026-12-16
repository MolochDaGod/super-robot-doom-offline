# Floor, sea, props, drops & Pluto

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Arcade builds shared collision. `scenery` and material scripts select local paint; never branch the shared stage on host quality. Check floor footprint, roof approach and sign visibility from the air. Pluto uses cell data and `arkFloors`.

Follow `spawnDrops` and `supply` to pickup behavior, not the painted prop alone. Test collection, expiry and two pilots reaching one item.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/deck-prop.js](../../scripts/deck-prop.js) | collider, geometry | [scripts/lib/deck-props.js](scenery.md)
[scripts/drop-beacon.js](../../scripts/drop-beacon.js) | geometry, collider | —
[scripts/lib/data/pluto-ark-cells.json](../../scripts/lib/data/pluto-ark-cells.json) | — | [scripts/lib/pluto-ark-shape.js](scenery.md)
[scripts/lib/deck-props.js](../../scripts/lib/deck-props.js) | deckProp, supply | [scripts/arcade-sim.js](deployment.md), [scripts/lib/drops.js](scenery.md)
[scripts/lib/drops.js](../../scripts/lib/drops.js) | spawnDrops | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [sim.js](modes.md)
[scripts/lib/painted-stage.js](../../scripts/lib/painted-stage.js) | sea, facade, scenery | [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md)
[scripts/lib/pluto-ark-shape.js](../../scripts/lib/pluto-ark-shape.js) | DATA, grid, topOf, nearest, rects | [scripts/lib/pluto-ark.js](scenery.md), [scripts/pluto-ark-geo.js](scenery.md)
[scripts/lib/pluto-ark.js](../../scripts/lib/pluto-ark.js) | arkFloors | [scripts/arcade-sim.js](deployment.md)
[scripts/mars-grazer.js](../../scripts/mars-grazer.js) | onSpawn, wander | [scripts/arcade-sim.js](deployment.md)
[scripts/mat-deck-prop.js](../../scripts/mat-deck-prop.js) | material | [scripts/lib/deck-props.js](scenery.md)
[scripts/mat-stage-round.js](../../scripts/mat-stage-round.js) | material | [scripts/lib/painted-stage.js](scenery.md)
[scripts/mat-stage.js](../../scripts/mat-stage.js) | material | [scripts/lib/painted-stage.js](scenery.md), [scripts/mat-stage-round.js](scenery.md)
[scripts/pickup.js](../../scripts/pickup.js) | onSpawn, onTriggerEnter | [scripts/lib/deck-props.js](scenery.md)
[scripts/pluto-ark-geo.js](../../scripts/pluto-ark-geo.js) | geometry, collider | [scripts/lib/pluto-ark.js](scenery.md)
[scripts/stage-round.js](../../scripts/stage-round.js) | collider, geometry | [scripts/lib/painted-stage.js](scenery.md)
[scripts/stage-slab.js](../../scripts/stage-slab.js) | collider, geometry | [scripts/lib/buildq.js](deployment.md), [scripts/lib/painted-stage.js](scenery.md)
[scripts/townfolk.js](../../scripts/townfolk.js) | onSpawn | [scripts/arcade-sim.js](deployment.md)

2026-12-15 · Look across tiers: mat-stage shares Low's deck, dust and tower paint with lit solid tiers; sea still has its own branches. deck-prop uses the lower atlas row (repair/epack/ammo) as single cards on Low or UV crops on the four sides and lid elsewhere. Compare all three at a grazing angle and from above. Never infer a change to steering from the render tier: see [movement](movement.md).

2026-12-15 · Supersedes the automatic case choice above. Shared supply = token at every tier. Radar supplies drop rows to [pickup-style](../../scripts/lib/pickup-style.js); per-pilot case art has no tags or physics. Pause row 12 toggles it. Test toggle both ways, collect once, and check the original remains visible to a different pilot. New health token only in the token atlas. High/Ultra mat-stage uses moving crest foam, including stormSea under Uranus.
