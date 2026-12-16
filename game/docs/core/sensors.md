# Radar, infrared & lock-on

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Local radar `hot` → `scan` → private HUD event. SWEEP spaces censuses; `traceBatch` spreads IR work between them. Do not publish the contact list as shared state. Lock-on uses the current loadout and separate aim tests.

Low starts sampling contact positions two ticks ahead of display, with live status reads at the sweep. The nearest non-SKS range also feeds fight-rec.js for up to 250 ms, never damage. IR still uses live positions. A full pause clears staged echoes; the first resumed sweep is fresh.

Check cold unit, wall occlusion, wake, death, rear contact, pause/resume and a turn during briefing. Measure census and trace ticks separately.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lock-on.js](../../scripts/lock-on.js) | update | [scripts/ui.js](hud.md), [templates/player.js](entry.md)
[scripts/radar.js](../../scripts/radar.js) | hot, onInput, update | [templates/player.js](entry.md)
