# Survival, Pit, practice & Mirror Hall

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Root referee handles Neptune waves, wipe and eighth clear. Arena gate eligibility is not the Pit match. Table input sends war requests; arena referee owns battle phase and teams. Check table versus weapon swap near its edge, raid and rematch.

Test practice return separately. Mirror BACK uses mirrorFrom with main fallback. Inspect player-gun-core for the body swap.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[places/arena/sim.js](../../places/arena/sim.js) | cadence, tick | —
[places/practice/sim.js](../../places/practice/sim.js) | cadence, tick | —
[scripts/lib/arena-gate.js](../../scripts/lib/arena-gate.js) | GATE, legsOf, needOf, arenaOpen, needText | [scripts/arcade-sim.js](deployment.md), [scripts/front-menu.js](menus.md), [scripts/ui.js](hud.md)
[scripts/lib/data/battle.yml](../../scripts/lib/data/battle.yml) | — | [places/arena/sim.js](modes.md), [scripts/lib/raiders.js](specialists.md), [scripts/ui.js](hud.md), [scripts/war-input.js](modes.md)
[scripts/lib/data/rules.yml](../../scripts/lib/data/rules.yml) | — | [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md), [scripts/lib/drops.js](scenery.md), [scripts/lib/runcode.js](progress.md), [scripts/lib/sized.js](foes.md), [scripts/pickup.js](scenery.md), [scripts/player-gun-core.js](equipment.md), [scripts/ui.js](hud.md), [sim.js](modes.md)
[scripts/lib/data/vs.yml](../../scripts/lib/data/vs.yml) | — | [places/arena/sim.js](modes.md), [scripts/lib/combat.js](damage.md), [scripts/player-gun-core.js](equipment.md), [scripts/ui.js](hud.md)
[scripts/lib/war-menu.js](../../scripts/lib/war-menu.js) | lit, warItems | [scripts/ui.js](hud.md), [scripts/war-input.js](modes.md)
[scripts/mirror-pad.js](../../scripts/mirror-pad.js) | onTriggerEnter | —
[scripts/practice-track.js](../../scripts/practice-track.js) | geometry, collider | —
[scripts/vs-pad.js](../../scripts/vs-pad.js) | onTriggerEnter | —
[scripts/war-input.js](../../scripts/war-input.js) | xAtTable, onInput, update | [scripts/player-gun-core.js](equipment.md), [templates/player.js](entry.md)
[sim.js](../../sim.js) | cadence, tick | —
