# Frames, mode changes & attack selection

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Adapter forwards to core. Mirror new hooks including delayed callbacks. `current` chooses form before mode, resolves arms and caches immutable recipes by definition and slot. Never write ammo, buffs or health into a recipe. `guardOf` also checks equipped arms.

Trace `onInput` → chosen action → `update` → art cue in cockpit. Compare empty and occupied hands, swap during cooldown, EN exhaustion and reboot. Check melee `hitArc` against lock-on and actual contact, not only the image.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/data/frames.yml](../../scripts/lib/data/frames.yml) | — | [scripts/camera.js](movement.md), [scripts/enemy-shot.js](projectiles.md), [scripts/front-menu.js](menus.md), [scripts/lib/combat.js](damage.md), [scripts/lib/frames.js](equipment.md), [scripts/lib/gallery.js](archive.md), [scripts/lib/manual.js](archive.md), [scripts/lib/runcode.js](progress.md)
[scripts/lib/data/weapons.yml](../../scripts/lib/data/weapons.yml) | — | [scripts/lib/combat.js](damage.md), [scripts/lib/frames.js](equipment.md), [scripts/lib/manual.js](archive.md), [scripts/ui.js](hud.md)
[scripts/lib/data/windup.yml](../../scripts/lib/data/windup.yml) | — | [scripts/enemy.js](foes.md), [scripts/lib/gallery.js](archive.md)
[scripts/lib/frames.js](../../scripts/lib/frames.js) | frameOf, modeOf, current, guardOf | [scripts/em-yoyo.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/lib/arcade-econ.js](ship.md), [scripts/lib/borrowed-fire.js](specialists.md), [scripts/lib/ceo.js](bosses.md), [scripts/lib/combat.js](damage.md), [scripts/lock-on.js](sensors.md), [scripts/mini-mech.js](projectiles.md), [scripts/pickup.js](scenery.md), [scripts/player-gun-core.js](equipment.md), [scripts/player.js](movement.md), [scripts/ui.js](hud.md)
[scripts/lib/tingsha.js](../../scripts/lib/tingsha.js) | tingsha | [scripts/mech-body.js](art.md), [scripts/pilot-figure.js](art.md)
[scripts/player-gun-core.js](../../scripts/player-gun-core.js) | ears, onSpawn, hammerRocket, tunnelHit, onInput, update, parryEnd, TRACK_START, lionEcho | [scripts/player-gun.js](equipment.md)
[scripts/player-gun.js](../../scripts/player-gun.js) | TRACK_START, ears, onSpawn, onInput, update, hammerRocket, tunnelHit, lionEcho, parryEnd | [templates/player.js](entry.md)
