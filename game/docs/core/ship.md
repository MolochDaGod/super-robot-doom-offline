# Arcadia, command votes, economy & city

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Pilot `cmdVote` feeds `cmdTick`; examine `routes`, steering and `shipGuns` before editing ship art. Inspect `shipDown` in Arcade for loss. Test route changes, hull then core and recovery.

Follow earnings, `dockBuy`, `arcReboot`, city damage and patch bills separately. Check that retrying a dock action cannot charge twice. Compare merc slots at setup with deployed wing.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/arcadia-ship.js](../../scripts/arcadia-ship.js) | geometry | [scripts/arcade-sim.js](deployment.md), [scripts/front-menu.js](menus.md), [scripts/lib/arcade-econ.js](ship.md), [scripts/lib/command.js](ship.md)
[scripts/command-input.js](../../scripts/command-input.js) | onInput | [templates/player.js](entry.md)
[scripts/lib/arcade-econ.js](../../scripts/lib/arcade-econ.js) | econOn, startRes, bountyOn, econTick, earn, dockBuy, arcReboot, DOCK_PRICES, duelOn, duelTick | [scripts/arcade-sim.js](deployment.md), [scripts/player-gun-core.js](equipment.md)
[scripts/lib/citybit.js](../../scripts/lib/citybit.js) | BILL, bitOf, strikeBit, stompBit, PATCH, patchBits | [scripts/arcade-sim.js](deployment.md), [scripts/enemy-shot.js](projectiles.md), [scripts/player-gun-core.js](equipment.md), [scripts/player.js](movement.md)
[scripts/lib/command.js](../../scripts/lib/command.js) | weakest, routes, cmdSetup, cmdTick, shipGuns, mapAttack | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/data/crash.yml](../../scripts/lib/data/crash.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/merc.js](../../scripts/lib/merc.js) | MERC_MAX, MERC_BUY, MERCS, MERC_NAME, slotsOf, mercRows, nextMerc | [scripts/arcade-sim.js](deployment.md), [scripts/front-menu.js](menus.md), [scripts/ui.js](hud.md)
[scripts/ship-cards.js](../../scripts/ship-cards.js) | shipCards | [scripts/arcadia-ship.js](ship.md), [scripts/threat-warship.js](ship.md)
[scripts/ship-ink.js](../../scripts/ship-ink.js) | material | [scripts/arcade-sim.js](deployment.md), [scripts/front-menu.js](menus.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/arcade-econ.js](ship.md), [scripts/lib/command.js](ship.md), [scripts/lib/skymap.js](sky.md), [scripts/stalk-lick.js](projectiles.md)
[scripts/threat-warship.js](../../scripts/threat-warship.js) | geometry | [scripts/lib/arcade-econ.js](ship.md)
