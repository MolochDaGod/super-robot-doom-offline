# Flight, locomotion, camera & warp

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Resolve `current` before comparing speed, dock penalty or mode. Movement is on the body; camera owns look and cursor. Arcade body applies warps and fall recovery. Distinguish a bad landing from a bad view by checking feet and aim separately.

Check menu park, launch, transform at speed, jump/flight, fall return and pause/relock. A frozen briefing must not spend movement resources.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/arcade-body.js](../../scripts/arcade-body.js) | update, onOutOfBounds, onInput, onRefuse | [templates/player.js](entry.md)
[scripts/camera.js](../../scripts/camera.js) | finiteNumber, onInput, update | [templates/camera.js](movement.md)
[scripts/humanoid-locomotion.js](../../scripts/humanoid-locomotion.js) | sit, onInput, update | [templates/player.js](entry.md)
[scripts/lib/data/camera.yml](../../scripts/lib/data/camera.yml) | — | [scripts/camera.js](movement.md)
[scripts/lib/data/player.yml](../../scripts/lib/data/player.yml) | — | [scripts/enemy.js](foes.md), [scripts/humanoid-locomotion.js](movement.md), [scripts/lib/combat.js](damage.md), [scripts/player-gun-core.js](equipment.md), [scripts/player.js](movement.md)
[scripts/lib/data/speeds.yml](../../scripts/lib/data/speeds.yml) | — | —
[scripts/player.js](../../scripts/player.js) | raveOf, strideOf, onInput, update, D4_IDLE, D4_BURN | [templates/player.js](entry.md)
[templates/camera.js](../../templates/camera.js) | camera | [world.config.yaml](entry.md)

2026-12-15 · Neutral in player.js uses player.yml release, with boosted decay blending down to ordinary walking. Test release, countersteer, coin carry and practice separately. Quality never selects a movement path.
