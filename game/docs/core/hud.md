# Cockpit, radio overlay & UI lifecycle

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Door mounts touch independently, forwards lifecycle and globals. Match new public callbacks in both files. Start with `renderBase`, `render0`, `cockpit`, `pauseLayer`, `arcHud` or `hangarMenu` before touching shared markup. Trace a button through its action to the state writer.

Low can reuse the paused cockpit for 500 ms; controls must still reflect changes immediately. Test resume, radio compact/full, mobile landscape and portrait with real input. A screenshot checks overlap, not selection.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/clog.js](../../scripts/lib/clog.js) | clog | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/buyables/hangar-shop.js](progress.md), [scripts/drill-drop.js](projectiles.md), [scripts/enemy-shot.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/ace.js](specialists.md), [scripts/lib/arcade-econ.js](ship.md), [scripts/lib/ceo.js](bosses.md), [scripts/lib/combat.js](damage.md), [scripts/lib/godsig.js](specialists.md), [scripts/lib/unlock-any.js](progress.md), [scripts/pickup.js](scenery.md), [scripts/player-gun-core.js](equipment.md), [scripts/player.js](movement.md), [scripts/radar.js](sensors.md), [scripts/rogue-gate.js](specialists.md), [scripts/stalk-lick.js](projectiles.md), [sim.js](modes.md)
[scripts/lib/data/ui-theme.yml](../../scripts/lib/data/ui-theme.yml) | — | [scripts/front-menu.js](menus.md), [scripts/lib/ui-theme.js](hud.md)
[scripts/lib/data/vm-ext.yml](../../scripts/lib/data/vm-ext.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/ui-theme.js](../../scripts/lib/ui-theme.js) | G_CSS, G_ENV, MODE_ART, UI_SOUND, artCard, LEGEND | [scripts/ui.js](hud.md)
[scripts/ui-door.js](../../scripts/ui-door.js) | UI_SIZES, srdMore, cineLen, onMount, onDestroy | [world.config.yaml](entry.md)
[scripts/ui.js](../../scripts/ui.js) | srdMore, UI_SIZES, onMount, onDestroy, cineLen | [scripts/ui-door.js](hud.md)
[ui/nametag.js](../../ui/nametag.js) | — | —
