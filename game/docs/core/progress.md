# Continue, passwords, records & entitlements

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Front menu owns slot selection and overwrite. Distinguish storySlots, arcadeSlots and current arcSave. `encodeSave` / `decodeSave` / `clampSave` are not `encodeRun` / `decodeRun` report codes. Test cancel and round-trip on disposable progress only.

Compare `storyOwned`, gate rules and configured products; purchase feedback is not entitlement. `migrate` defines arc_runs and arc_ranked. Check `rankCheck` and logRun before changing scoring. Builder access does not test checkout.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/buyables/hangar-shop.js](../../scripts/buyables/hangar-shop.js) | onPurchase | [world.config.yaml](entry.md)
[scripts/db.js](../../scripts/db.js) | migrate | —
[scripts/lib/data/unlocks.yml](../../scripts/lib/data/unlocks.yml) | — | [scripts/lib/combat.js](damage.md), [scripts/lib/runcode.js](progress.md), [scripts/lib/unlock-any.js](progress.md), [scripts/player-gun-core.js](equipment.md), [scripts/ui.js](hud.md), [sim.js](modes.md)
[scripts/lib/runcode.js](../../scripts/lib/runcode.js) | encodeRun, decodeRun, PICK_KEYS, frameKey, encodeSave, decodeSave, displaySave, clampSave | [scripts/arcade-sim.js](deployment.md), [scripts/front-menu.js](menus.md), [scripts/ui.js](hud.md)
[scripts/lib/unlock-any.js](../../scripts/lib/unlock-any.js) | unlockAny | [scripts/arcade-sim.js](deployment.md)

## Compact checkpoints · 2026-12-15

V10 starts X. The same 32 signs and four-letter groups work on the d-pad. `shorter` emits compact only when strictly shorter and `convert` proves the v9 fields are identical before the checksum. Keep UNIT_IDS, EXTRA_IDS and SPELL frozen. Unknown hashes have a literal path. Keep the v9 field order fixed; a layout change needs a new version. Clear handoff codes (NG without stage or voyage) stay v9, and the records-only v1 alphabet/reader is separate. `displaySave` memoizes v9 → compact previews for Continue, hangar and slot copies. LOAD and backup comparisons keep using original slot text. No migration. Front menu preserves paste previews beyond the old 400-character cutoff.

Regression: compare decode with v2–9 historical encoders at seq 1730, 1748, 1857, 1860, 2180, 2183 (first v7 ends at kills), 2184 (v7 adds ngRuns), 2216, 2506. Check stage zero with voyage, retiring frames, names, high counters, rank clamps, 60 kills, time, unknown extension, NG+, bad checksum, long paste and existing slot COPY. Never overwrite pilot saves for tests.

[Password flight tests with screenshots, Dec 15](password-flight-log.md) · A fresh solo password import (pw and no runId) restores the checkpoint even on the active leg. Test by entering the same code twice after playing. Normal same-run rejoin and shared squad rules stay in place.
