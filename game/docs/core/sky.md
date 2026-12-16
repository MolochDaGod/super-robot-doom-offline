# Voyage, orbital weather & news

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Arcade `stageSky` uses orbital helpers for bodies, gates, plates and rings. Story news uses lore choices and tags separately. Compare the same voyage day and viewpoint before comparing tiers. Check Saturn pole, Jupiter storm, gate alignment and departure choice persistence.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/data/sky-lore.yml](../../scripts/lib/data/sky-lore.yml) | — | [scripts/lib/sky-lore.js](sky.md), [scripts/ui.js](hud.md)
[scripts/lib/data/skymap.yml](../../scripts/lib/data/skymap.yml) | — | [scripts/lib/skymap.js](sky.md)
[scripts/lib/sky-lore.js](../../scripts/lib/sky-lore.js) | bodyOf, featuresOf, featureOf, linesOf, loreLine, choicesFor, choiceFor, tallyTags, recordOf | [scripts/arcade-sim.js](deployment.md)
[scripts/lib/skymap.js](../../scripts/lib/skymap.js) | skyFrom, skySpecs, gateSpecs, gateScale, plateSpecs, ringAxis, globeAxis, orbit | [scripts/arcade-sim.js](deployment.md)
[scripts/mat-orbital-weather.js](../../scripts/mat-orbital-weather.js) | material | [scripts/lib/skymap.js](sky.md)
[scripts/orbit-disc.js](../../scripts/orbit-disc.js) | collider, geometry | [scripts/lib/skymap.js](sky.md)
