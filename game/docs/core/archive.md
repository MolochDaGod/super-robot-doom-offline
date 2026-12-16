# Field Manual, Gallery & pilot dossiers

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Trace `manualItems` and `galleryItems` separately into front menu selection and HUD `fieldManual` / `galleryScreen`. Keep stable unit identity across category and ordering changes. Compare God pilot and frame entries against actual seat and enemy data. Check return to opener, last card and compact radio.

On entering mode selection, pause, Gallery or Manual, ui.js asks for the archive module and front-menu.js requests its manual index. Neither has to hydrate those pages just because a combat pilot is framed. Pass current face glyphs through each render. The outer HUD owns galleryRadio.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/ui-archive.js](../../scripts/ui-archive.js) | archive | [scripts/ui.js](hud.md)
[scripts/lib/data/assignments.yml](../../scripts/lib/data/assignments.yml) | — | [scripts/lib/manual.js](archive.md)
[scripts/lib/data/foe-cards.yml](../../scripts/lib/data/foe-cards.yml) | — | [scripts/lib/manual.js](archive.md)
[scripts/lib/data/god-jobs.yml](../../scripts/lib/data/god-jobs.yml) | — | [scripts/lib/manual.js](archive.md)
[scripts/lib/data/god-reasons.yml](../../scripts/lib/data/god-reasons.yml) | — | [scripts/lib/god-records.js](archive.md)
[scripts/lib/data/guard-jobs.yml](../../scripts/lib/data/guard-jobs.yml) | — | [scripts/lib/manual.js](archive.md)
[scripts/lib/data/manual.yml](../../scripts/lib/data/manual.yml) | — | [scripts/lib/manual.js](archive.md)
[scripts/lib/data/specs.yml](../../scripts/lib/data/specs.yml) | — | [scripts/ui-archive.js](archive.md)
[scripts/lib/gallery.js](../../scripts/lib/gallery.js) | MARQUEE, BOX, galleryItems, SHIPS, CREW, CINE, ZOOMS, PILOTS, pilotOf, FACES, weaponItems, artItems, foeAttacks, foeItems | [scripts/front-menu.js](menus.md), [scripts/ui.js](hud.md), [scripts/ui-archive.js](archive.md)
[scripts/lib/god-records.js](../../scripts/lib/god-records.js) | records | [scripts/lib/manual.js](archive.md)
[scripts/lib/manual-button.js](../../scripts/lib/manual-button.js) | MANUAL_BUTTON | [scripts/lib/manual.js](archive.md), [scripts/ui.js](hud.md), [scripts/ui-archive.js](archive.md)
[scripts/lib/manual.js](../../scripts/lib/manual.js) | MANUAL, manualItems | [scripts/front-menu.js](menus.md), [scripts/ui-archive.js](archive.md)
[scripts/lib/size-chart.js](../../scripts/lib/size-chart.js) | sizeChartSvg, SIZE_CHART_PNG, sizeChartUrl, sizeChartLive, SIZE_CHART | [scripts/lib/gallery.js](archive.md), [scripts/lib/manual.js](archive.md)

2026-12-15 · [Bibliography](../../scripts/lib/data/bibliography.yml) → manual.js → ui-archive.js. Check PDF counters against print separately. Knight: volumes restart; chart only for Earth and the seven spheres. Crowley: map the archive column (or note) to the printed Liber 777 page. Keep fleet assignments distinct. Test Sandalphon, Ashim, a 777 note, a fleet-only posting and the last list button.
