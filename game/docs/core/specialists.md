# GodMechs, Aces, Wardens, pirates & Face-Wearers

[Core atlas](README.md) · 2026-12-14 · Source snapshot after v3613. Check current definitions before edits. Checks below are prompts, not test results.

Inspect enemy kind first. God seat selection and myth signature are separate from `godWeapon`; Warden circles live in enemy. Ace move returns determine whether normal fire can continue. Compare warning, visible attack and hit timing.

Raid crew composition is separate from Rogue Gate transformation. Face shell visuals and borrowed attacks must preserve parasite collision; verify identity on retreat versus Story kill. Compare friendly and hostile variants.

## Source and reverse lookup

File | Named declarations exported here | Direct references from
---|---|---
[scripts/lib/ace.js](../../scripts/lib/ace.js) | victims, strikeOn, shieldBlock, ace | [scripts/ace-round.js](projectiles.md), [scripts/enemy.js](foes.md), [scripts/fusion-zone.js](projectiles.md)
[scripts/lib/borrowed-fire.js](../../scripts/lib/borrowed-fire.js) | borrowed, starlingTick | [scripts/enemy.js](foes.md)
[scripts/lib/data/god-seats.yml](../../scripts/lib/data/god-seats.yml) | — | [scripts/lib/god-seats.js](specialists.md)
[scripts/lib/data/pantheons.yml](../../scripts/lib/data/pantheons.yml) | — | —
[scripts/lib/data/psprites.yml](../../scripts/lib/data/psprites.yml) | — | [scripts/arcade-sim.js](deployment.md), [scripts/lib/face-shell.js](specialists.md), [scripts/lib/gallery.js](archive.md), [scripts/mech-anim.js](art.md), [scripts/player-gun-core.js](equipment.md)
[scripts/lib/data/wardens.yml](../../scripts/lib/data/wardens.yml) | — | [scripts/enemy.js](foes.md), [scripts/lib/manual.js](archive.md)
[scripts/lib/face-shell.js](../../scripts/lib/face-shell.js) | rollFace, faceSprite, shellSpec, victimFace | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md), [scripts/enemy.js](foes.md), [sim.js](modes.md)
[scripts/lib/god-seats.js](../../scripts/lib/god-seats.js) | crewTable, focusName, rollSeat, seatStats, readSeat | [scripts/enemy.js](foes.md), [scripts/lib/god-records.js](archive.md)
[scripts/lib/godsig.js](../../scripts/lib/godsig.js) | godSig | [scripts/enemy.js](foes.md)
[scripts/lib/raiders.js](../../scripts/lib/raiders.js) | RAID, raidCrew, markRaider | [places/arena/sim.js](modes.md), [scripts/arcade-sim.js](deployment.md)
[scripts/rogue-gate.js](../../scripts/rogue-gate.js) | update | [scripts/arcade-sim.js](deployment.md), [scripts/lib/raiders.js](specialists.md)
