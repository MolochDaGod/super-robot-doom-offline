# Enemy decisions, posts, routes & death

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Kind → statsOf → update. `post` can assign watchPost; positive is sleeping, negative alerted. `soundRooms` shares the stage census. Check `nextScan`, `shipFirst`, `foe`, `squadPath` and `detour` before adding a query.

Check first acquisition, a blocked follower, changing ship target, wake across decks and `die` → `burn`. Keep sleeping hostiles in the exit accounting.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/enemy.js](../../scripts/enemy.js) | ears, update, vanish, stagger, foe, windOf | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/enemy-shot.js](projectiles.md), [scripts/lib/raiders.js](specialists.md), [sim.js](modes.md)
[scripts/lib/data/enemies.yml](../../scripts/lib/data/enemies.yml) | — | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/combat.js](damage.md), [scripts/lib/gallery.js](archive.md), [scripts/lib/manual.js](archive.md), [scripts/lib/runcode.js](progress.md), [scripts/player-gun-core.js](equipment.md), [scripts/rogue-gate.js](specialists.md), [scripts/ui.js](hud.md), [sim.js](modes.md)
[scripts/lib/data/sizes.yml](../../scripts/lib/data/sizes.yml) | — | [scripts/lib/size-chart.js](archive.md)
[scripts/lib/room-alarm.js](../../scripts/lib/room-alarm.js) | post, soundRooms | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/sized.js](../../scripts/lib/sized.js) | sized, rollSize, aced, rollAce | [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md), [scripts/lib/combat.js](damage.md), [scripts/player-gun-core.js](equipment.md), [sim.js](modes.md)
