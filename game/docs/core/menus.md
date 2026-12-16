# Title, training, hangar & crew

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Follow `screen` from front-door into front-menu `onInput` and `go`, then ui `front`. First Start goes through training; repeat Start goes to mode selection. Check skip, finish and replay. For a stuck back button follow the opener, not only the destination.

`deckPanel` excludes the desk, gallery stand and in-fight manual. `flatDeck` selects presentation. Title pilots stay parked. Compare office crew walks with `projectedCrew` on Low; never drive shared positions from the photo.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/front-door.js](../../scripts/front-door.js) | onInput, update | [templates/player.js](entry.md)
[scripts/front-menu.js](../../scripts/front-menu.js) | onInput, cineSeg, update | [scripts/front-door.js](menus.md)
[scripts/lib/command-deck.js](../../scripts/lib/command-deck.js) | deckPanel, flatDeck | [scripts/front-menu.js](menus.md), [scripts/ui.js](hud.md)
[scripts/lib/data/front.yml](../../scripts/lib/data/front.yml) | — | [scripts/front-menu.js](menus.md), [scripts/player-gun-core.js](equipment.md), [scripts/ui.js](hud.md)
[scripts/lib/data/tutorial.yml](../../scripts/lib/data/tutorial.yml) | — | [scripts/front-menu.js](menus.md), [scripts/lib/gallery.js](archive.md), [scripts/ui.js](hud.md)
[scripts/office-pilot.js](../../scripts/office-pilot.js) | update | —
