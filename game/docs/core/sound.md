# Themes, cinematics, endings & credits

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Inspect `allowed`, `nextUp` and `play` for local music. Compare front-menu `cineInput` with the HUD wrappers and cinema player. Check skip, resume, boss transition, final farewell and credits through the actual song end.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/data/endings.yml](../../scripts/lib/data/endings.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/data/farewells.yml](../../scripts/lib/data/farewells.yml) | — | [scripts/ui.js](hud.md)
[scripts/lib/data/music.yml](../../scripts/lib/data/music.yml) | — | [scripts/theme-music.js](sound.md), [scripts/ui.js](hud.md)
[scripts/theme-music.js](../../scripts/theme-music.js) | genreOf, onInput, update | [templates/player.js](entry.md)
[scripts/ui-cinema.js](../../scripts/ui-cinema.js) | wire, cinePlayer, rollHtml, cinema | [scripts/ui.js](hud.md)
