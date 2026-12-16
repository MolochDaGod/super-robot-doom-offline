# Credits

## The game

**Super Robot DOOM** is by **@beetlebirdman** (https://www.spawn.co/@beetlebirdman), made as the Spawn world
`@beetlebirdman/super-robot-doom` (app `86515081-041a-443a-918e-883343a99bae`, world `c7c4f968-e1da-4695-84d2-39ab70fe1364`).
Its design, code, scenes, data, art, character cards, sprites and the songs on the Arcadia Radio are the creator's, as are the
notes in its files that credit testers and collaborators. `game/` holds the world as it was at the commit named in
`game/SOURCE_COMMIT.txt`; `assets/cdn/` holds the creator's own uploads (images re-encoded to WebP for size, nothing else changed).

© @beetlebirdman. All rights reserved. Nothing in this repository grants a licence to the game or its assets.

### Permission

This offline edition was made with the creator's permission **as relayed by the player who asked for it** (the owner of this repository).
The permission hasn't been seen in writing, so this repository and its releases are private and the edition isn't for
redistribution until @beetlebirdman agrees in writing to public downloads. Anything they want changed or removed will be.

## This edition

- Offline runtime, local server, packaging and stand-ins: Grudge Studio, with Claude (Anthropic) as coding agent.
- The runtime rebuilds what Spawn's engine did for this world; it contains no Spawn engine code.

## Spawn library assets: replaced

The game names 215 assets from Spawn's own asset library. They aren't the creator's, so the permission doesn't cover them and
none ship here. Each is replaced by an original stand-in made in code:

| Kind | Count | Replaced by |
| --- | ---: | --- |
| Sound effects (`moodboard-*/sfx-*`, `sfx-*`) | 172 | synthesized from the words in the name |
| Textures and sprites (`texture-*`, the fox sprite) | 22 | painted in code from seeded noise; the fox is drawn |
| Music and ambience (`music-*`, ambient drones) | 9 | synthesized from the mood words in the name |
| Animation clips (`clip-*`) | 5 | not used: stand-in figures hold their pose |
| Voice lines (`voice-*`) | 4 | a synthesized voice-like call, no words |
| 3D figures (`model-*`: the crew) | 3 | original figures built from simple shapes |

[STANDINS.md](STANDINS.md) lists every name.

## Third-party software

| Software | Licence | Where |
| --- | --- | --- |
| three.js r185 (three.webgpu.js, three.tsl.js, GLTFLoader, BloomNode) | MIT, © 2010-2026 three.js authors | [LICENSES/three.js-MIT.txt](LICENSES/three.js-MIT.txt) |
| Rapier 3D 0.21 (@dimforge/rapier3d-compat) | Apache-2.0, © Dimforge | [LICENSES/rapier-Apache-2.0.txt](LICENSES/rapier-Apache-2.0.txt) |
| Geist Pixel font | SIL Open Font License 1.1, © Vercel | [LICENSES/geist-pixel-OFL-1.1.txt](LICENSES/geist-pixel-OFL-1.1.txt) |
| Bun (the runtime compiled into the exe) | MIT, with the licences of its components | https://bun.sh/docs/project/licensing |

Microsoft Edge, which shows the game window, is part of Windows and isn't bundled.
