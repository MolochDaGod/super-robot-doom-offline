# Arrest, boardroom, Sun & Glob

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Arcade `warrantStage` and `ceoTick` use run.ceo; inspect hatch orientation and backup placement. For the Sun trace `sunTick`, `globSection`, `coreTick` and boss `eyeAttack`. Separate boss state from shell, grip and attack visuals.

Check remaining eyes, hit targets, tongues, phase transition, clear and ending on both Low and normal presentation.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/ceo-bits.js](../../scripts/ceo-bits.js) | update | [scripts/lib/ceo.js](bosses.md), [scripts/lib/data/enemies.yml](foes.md)
[scripts/glob-attack.js](../../scripts/glob-attack.js) | sheet, geometry | [scripts/glob-boss.js](bosses.md), [scripts/stalk-lick.js](projectiles.md), [scripts/tooth-tongue.js](projectiles.md)
[scripts/glob-boss.js](../../scripts/glob-boss.js) | update, SKIN | [scripts/arcade-sim.js](deployment.md)
[scripts/glob-film.js](../../scripts/glob-film.js) | material | [scripts/arcade-sim.js](deployment.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/glob-anatomy.js](bosses.md)
[scripts/glob-grip.js](../../scripts/glob-grip.js) | collider, geometry | [scripts/lib/glob-anatomy.js](bosses.md)
[scripts/glob-shell.js](../../scripts/glob-shell.js) | collider, geometry | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/ceo.js](../../scripts/lib/ceo.js) | hatchSpec, ceoTick | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/glob-anatomy.js](../../scripts/lib/glob-anatomy.js) | blackHand | [scripts/arcade-sim.js](deployment.md), [scripts/glob-boss.js](bosses.md)
