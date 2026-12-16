# Bindings, touch layout, pad & pause

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

World action → pilotPad in participating readers → current screen or cockpit. `pilotShortcuts` is scoped to one pilot; pad glyph choice is cosmetic. Compare the same action on keyboard and controller separately. B resuming does not establish Start works.

`padMode` and `padAutoMobile` feed both chips and movement surfaces. PC hides touch, mobile adds it without replacing physical inputs. Check return from PC on coarse screens, pause and downed state.

Pilot `menu` → referee → place `pz.gen`; a continue vote uses `goGen`. Above BIG only the pauser stops. Test one yes, last resume, and departure. This is separate from deployment.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/pad-glyphs.js](../../scripts/lib/pad-glyphs.js) | glyphSet, cycleGlyphs | [scripts/front-menu.js](menus.md), [scripts/player-gun-core.js](equipment.md), [scripts/ui-cinema.js](sound.md), [scripts/ui.js](hud.md)
[scripts/lib/pause.js](../../scripts/lib/pause.js) | BIG, referee, unpause, held | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/player-gun-core.js](equipment.md), [sim.js](modes.md)
[scripts/lib/pilot-pad.js](../../scripts/lib/pilot-pad.js) | pilotShortcuts, pilotPad | [scripts/command-input.js](ship.md), [scripts/player-gun-core.js](equipment.md), [scripts/player.js](movement.md), [scripts/theme-music.js](sound.md), [scripts/ui.js](hud.md), [scripts/war-input.js](modes.md)
[scripts/touch-pad.js](../../scripts/touch-pad.js) | onInput | [templates/player.js](entry.md)
[scripts/touch-select.js](../../scripts/touch-select.js) | — | [world.config.yaml](entry.md)
[scripts/ui-touch.js](../../scripts/ui-touch.js) | mount, unmount, sync | [scripts/ui-door.js](hud.md)
