# Damage, hit ownership & effects

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Shared ray wrapper maps painted children to their combat root. `canReach` tests static obstruction for blows with a close-range exception. Follow caller → `hurt` / `splash` → death and `creditKill`; check guard, armor, status expiry and exactly one reward.

`impact` merges only nearby cosmetic emissions and seeds them independently. Never coalesce damage rolls. Compare repeated hits behind cover and in the open.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/combat.js](../../scripts/lib/combat.js) | combatReady, HEAT, CORRODE, corrode, pilotStats, MELEE_RE, HYBRID_RE, drawMul, styleOf, styleRoll, meleeOnly, otherKnot, hurt, creditKill, splash, UNDER, EMP_ARMOR, isHeadshot, blendOf, typeMul, enemyBlend, sizeMul, pierces, guardMul, rollCrit, sapOut, guarded, parryBack, ELEMENTS, MG_RE, COIN_RE, CHAIN | [scripts/acid-pool.js](projectiles.md), [scripts/em-yoyo.js](projectiles.md), [scripts/enemy-shot.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/frost-mine.js](projectiles.md), [scripts/lib/ace.js](specialists.md), [scripts/lib/command.js](ship.md), [scripts/lib/godsig.js](specialists.md), [scripts/mini-mech.js](projectiles.md), [scripts/player-gun-core.js](equipment.md), [scripts/player-gun.js](equipment.md), [scripts/player.js](movement.md), [scripts/rocket-fist.js](projectiles.md), [scripts/rocket-punch.js](projectiles.md)
[scripts/lib/data/damage.yml](../../scripts/lib/data/damage.yml) | — | [scripts/enemy.js](foes.md), [scripts/lib/combat.js](damage.md), [scripts/lib/command.js](ship.md), [scripts/lib/god-records.js](archive.md)
[scripts/lib/fxprogs.js](../../scripts/lib/fxprogs.js) | SPARKS, BOOM, TRAIL, POP, BURN, BIGBOOM | [scripts/ace-round.js](projectiles.md), [scripts/em-yoyo.js](projectiles.md), [scripts/enemy-shot.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/fusion-zone.js](projectiles.md), [scripts/lib/ace.js](specialists.md), [scripts/mini-mech.js](projectiles.md), [scripts/player-gun-core.js](equipment.md), [scripts/rocket-fist.js](projectiles.md), [scripts/rocket-punch.js](projectiles.md)
[scripts/lib/impact-budget.js](../../scripts/lib/impact-budget.js) | impact | [scripts/enemy-shot.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/player-gun-core.js](equipment.md)
[scripts/lib/ray-root.js](../../scripts/lib/ray-root.js) | raycast | [scripts/ace-round.js](projectiles.md), [scripts/lib/ray.js](damage.md), [scripts/player-gun-core.js](equipment.md)
[scripts/lib/ray.js](../../scripts/lib/ray.js) | — | [scripts/enemy-shot.js](projectiles.md), [scripts/grapple-hook.js](projectiles.md), [scripts/lock-on.js](sensors.md), [scripts/mini-mech.js](projectiles.md), [scripts/rocket-fist.js](projectiles.md), [scripts/rocket-punch.js](projectiles.md)
[scripts/lib/reach.js](../../scripts/lib/reach.js) | canReach | [scripts/enemy.js](foes.md), [scripts/lib/ace.js](specialists.md)
