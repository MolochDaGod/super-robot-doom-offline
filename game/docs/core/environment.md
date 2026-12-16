# Terrain, recreation deck & lighting

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Start with the place config and scene placements, then trace the referenced generator or material. A file existing does not mean that place uses it. Compare deck, terrain and projected menu independently. Check sight lines from spawn and floor contact after a material change.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/arena-terrain.js](../../scripts/arena-terrain.js) | heightAt, materialAt | [places/arena/config.yaml](entry.md)
[scripts/flat-starter-terrain.js](../../scripts/flat-starter-terrain.js) | heightAt, materialAt | —
[scripts/float-bob.js](../../scripts/float-bob.js) | onSpawn | —
[scripts/fruit-crown.js](../../scripts/fruit-crown.js) | geometry | —
[scripts/grass-look.js](../../scripts/grass-look.js) | material | —
[scripts/grass.js](../../scripts/grass.js) | geometry | —
[scripts/ice-spires.js](../../scripts/ice-spires.js) | geometry, collider | [scripts/player-gun-core.js](equipment.md)
[scripts/lib/data/aesthetic.yml](../../scripts/lib/data/aesthetic.yml) | — | —
[scripts/lighting.js](../../scripts/lighting.js) | lighting | [world.config.yaml](entry.md)
[scripts/look-default.js](../../scripts/look-default.js) | look | [places/arcade/config.yaml](entry.md), [places/arena/config.yaml](entry.md), [places/main/config.yaml](entry.md), [places/mirror/config.yaml](entry.md), [places/practice/config.yaml](entry.md)
[scripts/mat-deck-water.js](../../scripts/mat-deck-water.js) | material | —
[scripts/mat-icefield.js](../../scripts/mat-icefield.js) | material | [places/arena/config.yaml](entry.md), [places/main/config.yaml](entry.md)
[scripts/meadow-bloom.js](../../scripts/meadow-bloom.js) | geometry | —
[scripts/neptune-terrain.js](../../scripts/neptune-terrain.js) | heightAt, materialAt | [places/main/config.yaml](entry.md)
[scripts/pebble.js](../../scripts/pebble.js) | geometry | —
[scripts/pod-wreck.js](../../scripts/pod-wreck.js) | geometry, collider | —
[scripts/rec-sky.js](../../scripts/rec-sky.js) | update | —
[scripts/reed.js](../../scripts/reed.js) | geometry | —
[scripts/tex-leaves.js](../../scripts/tex-leaves.js) | meta, texture | —
[scripts/tree.js](../../scripts/tree.js) | geometry, collider | —
