# Mech bodies, cards & local Low rendering

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Compare world body, gallery `turnStand`, `launchCard` / `faceLaunch` and first-person cues separately. Match heading and pivot, not just silhouette. Prop bakes serve several scenery families. Test Low beside another tier in the same room; position and collision must agree.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/data/lite.yml](../../scripts/lib/data/lite.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/data/schematic.yml](../../scripts/lib/data/schematic.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/prop-bake.js](../../scripts/lib/prop-bake.js) | prints, orchard, wreck, crystals, speedway | [scripts/fruit-crown.js](environment.md), [scripts/ice-spires.js](environment.md), [scripts/meadow-bloom.js](environment.md), [scripts/pod-wreck.js](environment.md), [scripts/practice-track.js](modes.md), [scripts/tree.js](environment.md)
[scripts/lib/turns.js](../../scripts/lib/turns.js) | low, launchCard, faceLaunch, turnStand | [scripts/front-menu.js](menus.md)
[scripts/mat-lite.js](../../scripts/mat-lite.js) | material | —
[scripts/mat-mech-views.js](../../scripts/mat-mech-views.js) | material | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/lib/face-shell.js](specialists.md), [sim.js](modes.md)
[scripts/mech-anim.js](../../scripts/mech-anim.js) | CLIPS, updateSchedule, update | [scripts/front-menu.js](menus.md), [templates/player.js](entry.md)
[scripts/mech-body.js](../../scripts/mech-body.js) | skeleton, geometry, collider | [scripts/front-menu.js](menus.md), [scripts/player-gun-core.js](equipment.md)
[scripts/pilot-figure.js](../../scripts/pilot-figure.js) | geometry, collider | [scripts/front-menu.js](menus.md)
