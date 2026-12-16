# Travel, grabs & persistent attacks

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Find the exact spawn site by behavior filename in the attack owner. Compare launch data with the receiving update and collision handlers before altering the shared hit helper. A returning part, a pickup and a projectile need different end conditions.

Check miss, wall, direct hit, owner death and next-stage cleanup. Test a second shooter so a return cannot attach to the wrong pilot.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/ace-round.js](../../scripts/ace-round.js) | update | [scripts/lib/ace.js](specialists.md)
[scripts/acid-pool.js](../../scripts/acid-pool.js) | update | [scripts/player-gun-core.js](equipment.md)
[scripts/drill-drop.js](../../scripts/drill-drop.js) | onTriggerEnter | [scripts/player-gun-core.js](equipment.md)
[scripts/em-yoyo.js](../../scripts/em-yoyo.js) | onSpawn, update | [scripts/player-gun-core.js](equipment.md)
[scripts/enemy-shot.js](../../scripts/enemy-shot.js) | update | [scripts/ceo-bits.js](bosses.md), [scripts/enemy.js](foes.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/ace.js](specialists.md), [scripts/lib/ceo.js](bosses.md), [scripts/lib/godsig.js](specialists.md)
[scripts/frost-mine.js](../../scripts/frost-mine.js) | update | [scripts/player-gun-core.js](equipment.md)
[scripts/fusion-zone.js](../../scripts/fusion-zone.js) | updateSchedule, update | [scripts/ace-round.js](projectiles.md)
[scripts/grapple-hook.js](../../scripts/grapple-hook.js) | onSpawn, update | [scripts/player-gun-core.js](equipment.md)
[scripts/ice-dragon-geo.js](../../scripts/ice-dragon-geo.js) | geometry | [scripts/player-gun-core.js](equipment.md)
[scripts/mini-mech.js](../../scripts/mini-mech.js) | update, body | [scripts/player-gun-core.js](equipment.md)
[scripts/rocket-fist.js](../../scripts/rocket-fist.js) | onSpawn, update | [scripts/player-gun-core.js](equipment.md)
[scripts/rocket-punch.js](../../scripts/rocket-punch.js) | onSpawn, update | [scripts/mini-mech.js](projectiles.md), [scripts/player-gun-core.js](equipment.md)
[scripts/stalk-lick.js](../../scripts/stalk-lick.js) | updateSchedule, onSpawn, update | [scripts/arcade-sim.js](deployment.md), [scripts/glob-boss.js](bosses.md)
[scripts/tooth-tongue.js](../../scripts/tooth-tongue.js) | geometry | [scripts/arcade-sim.js](deployment.md), [scripts/glob-boss.js](bosses.md)
