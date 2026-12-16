# Diagnostics & work queue

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Use the task order in the current queue; consult matching todo notes. Keep tester helpers off real pilots. `fightRec` is owner-specific, not a benchmark. Distinguish assisted runs, unassisted clears, observed frames and real player UI trials.

Performance: compare the same machine, tier, map, enemy count and phase. Record frame time, CPU, GPU and stalls over comparable windows. Never compare paused HUD update counts with combat FPS. Shared savings preserve outcomes; presentation compromises stay local to Low.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/dev-aimbot.js](../../scripts/dev-aimbot.js) | update | —
[scripts/dev-autopilot.js](../../scripts/dev-autopilot.js) | update | —
[scripts/fight-rec.js](../../scripts/fight-rec.js) | onInput, update | [templates/player.js](entry.md)
[scripts/lib/data/todo.yml](../../scripts/lib/data/todo.yml) | — | [scripts/ui.js](hud.md)
