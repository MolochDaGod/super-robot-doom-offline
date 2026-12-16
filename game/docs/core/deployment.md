# Stage construction, co-op Ready & gates

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Place tick loads Arcade referee. `stage` → layout/build/populate → queued `arcQ` drain → `built` / `logic`. Preserve roll order and `floorFirst`; pass the raw context where required. Place `arc` is shared, not a pilot save.

First-wave brief: `launchKey` → visible UI `deployAck` → core `drawKey` → deliberate Ready `deployKey`. No timeout. Verify 1/2 stays frozen, leave becomes 1/1, stale key fails, next wave remains timed. Draw acknowledgement is not texture completion.

For blocked exits inspect `holdsGate`, `openExit`, `atGate`, then `snapStage`, `storyNext` and `hangarTick`. Separate straight distance from navigable route.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[places/arcade/sim.js](../../places/arcade/sim.js) | tick | —
[scripts/arcade-sim.js](../../scripts/arcade-sim.js) | routeOpen, tick | [places/arcade/sim.js](deployment.md)
[scripts/lib/buildq.js](../../scripts/lib/buildq.js) | hasClock, nowMs, makeQ, qctx, floorFirst, drain | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/data/arcade.yml](../../scripts/lib/data/arcade.yml) | — | [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md), [scripts/front-menu.js](menus.md), [scripts/glob-boss.js](bosses.md), [scripts/lib/arcade-econ.js](ship.md), [scripts/lib/arena-gate.js](modes.md), [scripts/lib/combat.js](damage.md), [scripts/lib/command.js](ship.md), [scripts/lib/gallery.js](archive.md), [scripts/lib/pluto-ark.js](scenery.md), [scripts/lib/runcode.js](progress.md), [scripts/player-gun-core.js](equipment.md), [scripts/theme-music.js](sound.md), [scripts/ui-cinema.js](sound.md), [scripts/ui.js](hud.md)

2026-12-15 · [flight-cache](../../scripts/lib/flight-cache.js) asks to preload sounds, enemy art and supply atlas per pilot; ui.js primes a bounded set of actual arm images. Pause row 11 or deployAck.warm / nextWeapon toggles warmCache. Cache has no completion signal and never sets deployKey. Test on/off and ensure toggle alone never launches the stage.
