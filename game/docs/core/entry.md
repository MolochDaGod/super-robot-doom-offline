# Startup, player wiring & places

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Start with the player template for behavior order; world bindings choose the HUD, camera and default place. Local place settings can override them. Scene placements live beside each place under cells; Arcade builds its stage at runtime.

Arrival hooks are empty here. Trace in-game transfers at the caller of `cross` and the receiving place, not as another login. Check cold join, return from a run, and a second pilot arriving mid-session. Keep heavyweight tables behind their existing doors.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[places/arcade/config.yaml](../../places/arcade/config.yaml) | — | —
[places/arena/config.yaml](../../places/arena/config.yaml) | — | —
[places/main/config.yaml](../../places/main/config.yaml) | — | —
[places/mirror/config.yaml](../../places/mirror/config.yaml) | — | —
[places/practice/config.yaml](../../places/practice/config.yaml) | — | —
[scripts/arrival.js](../../scripts/arrival.js) | onArrive, onLeave | —
[scripts/lib/data/world.yml](../../scripts/lib/data/world.yml) | — | [scripts/flat-starter-terrain.js](environment.md)
[templates/player.js](../../templates/player.js) | player | [world.config.yaml](entry.md)
[world.config.yaml](../../world.config.yaml) | — | —
