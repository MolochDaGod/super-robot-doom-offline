# Super Robot DOOM · offline edition

![Super Robot DOOM marquee art by @beetlebirdman](docs/marquee.jpg)

**Super Robot DOOM** is a game by **[@beetlebirdman](https://www.spawn.co/@beetlebirdman)**, made as a world on Spawn: pilot the Arcadia's super robots on Neptune and blast the T.h.R.E.A.T. war machines wave after wave. This repository is an **offline edition** of it: one Windows program that plays the whole game with no internet connection.

The game, its code, its art and its music are @beetlebirdman's. This edition was made with the creator's OK as relayed by the player who made it; that OK hasn't been confirmed in writing.

> **Private, not for redistribution.** This repository and its releases are private. Don't share the program or its files until @beetlebirdman agrees in writing to public downloads. If they want anything changed or taken down, it will be.

See [CREDITS.md](CREDITS.md).

## Play it (Windows 10 or 11)

1. Download **SuperRobotDoom.exe** from the [latest release](../../releases/latest) (about 360 MB; `SHA256SUMS` beside it lets you check the download).
2. Double-click it. A game window opens; press **START**.
   - Windows may say it protected your PC, because the program isn't signed: choose **More info**, then **Run anyway**.
3. That's it: no installer, no account, no internet. Unplug the network and it plays the same.

It needs **Microsoft Edge**, which comes with Windows 10 and 11: the game runs in an Edge app window of its own, with a separate profile that can only reach the game on this PC. A graphics card with WebGPU or WebGL 2 is needed, as for any modern browser game.

### Controls

| | |
| --- | --- |
| Move | W A S D |
| Look | mouse |
| Fire | left click (or right Ctrl) |
| Melee | right click or F |
| Jump · fly | Space |
| Dodge | Shift |
| Special | G or middle click |
| Transform | R |
| Weapons | Q / E or the wheel, 1–4 for slots |
| Hangar | H |
| Radio | M (previous `[`, next `]`) |
| Pause | Esc or P |

A controller works too. The game's own menus list every control. The pause menu has the game's options; the **Settings** button on the start screen (and in the pause menu) sets picture quality, volume, mouse speed and invert Y.

### Your progress

Progress saves on its own, every few seconds and when you close the window. Everything lives in
`%LOCALAPPDATA%\SuperRobotDoomOffline\`:

| File | What it is |
| --- | --- |
| `save.json` | your pilot: training, stages, unlocked frames, scrap and score |
| `save.json.bak` | the save from before your last **Reset progress** |
| `records.sqlite` | the records boards, kept on this PC |
| `app.log` | what the app would have printed, for when something goes wrong |
| `edge-profile\` | the game window's own browser profile |
| `pilot.json` | optional, see below |

**Start over:** Settings → **Reset progress…** (the old save is kept as `save.json.bak`).
**Uninstall:** delete `SuperRobotDoom.exe` and that folder.

### What's different offline

- **One pilot, no multiplayer.** Spawn's rooms, chat and other worlds (such as the SpaceTime Metro door) aren't here.
- **Records are local.** The records boards show runs played on this PC.
- **No purchases.** Spawn purchases can't happen offline; anything behind one stays locked.
- **Pilot Pass.** The creator's code gives some Spawn accounts a personal Pilot Pass. The offline pilot is a generic one, so it has no pass. A `pilot.json` in the save folder can name a Spawn account instead (`{"userId": "pa_…", "displayName": "name"}`): that account's gifts from the creator then apply. Only do this for your own account.
- **Spawn's library assets are replaced.** The sound effects, music tracks, voice lines, textures, 3D figures and animation clips that come from Spawn's own asset library aren't covered by the creator's permission, so they're replaced by stand-ins made in code (see [CREDITS.md](CREDITS.md)). Everything the creator made or uploaded themselves (box art, character cards, sprites, songs on the Arcadia Radio) is the real thing.

## Build it from source

You need Windows x64 and [Bun](https://bun.sh) 1.4 or later.

```powershell
bun install
bun run dev        # the game on http://127.0.0.1:47615/ with no window; open it in Edge or Chrome
bun start          # the game in its own app window, as the exe does
bun run build      # dist\SuperRobotDoom.exe, with every file inside it
```

`bun run build` embeds about 1,800 files (280 MB, mostly the creator's art) into one program and puts back the empty development stub of `server/embedded.js` afterwards.

### How it fits together

| Folder | What's in it |
| --- | --- |
| `game/` | the creator's world as it was in Spawn (scenes, scripts, data); `SOURCE_COMMIT.txt` names the commit |
| `assets/cdn/` | the creator's own uploads, by their Spawn names; `manifest.json` maps each name to its file |
| `runtime/` | the offline engine: what Spawn's engine did for this world, rebuilt on three.js (WebGPU) and Rapier physics |
| `runtime/engine/standins.js` | the stand-ins for Spawn library assets |
| `server/` | the small local server inside the exe: serves the files from 127.0.0.1, keeps the save, opens the window |
| `tools/build-exe.js` | builds the exe |
| `tools/pack-art.py` | re-encodes the creator's images (PNG/JPG to WebP, longest side 2048 px) for the bundle |

The game's scripts run unchanged: the runtime gives them the same `ctx` they had on Spawn (entities, physics, input, timers, sims, UI, `ctx.sql` over a local SQLite file), so the creator's rules, levels, enemies, weapons and scoring are their own.

## Credits and licence

The game is © @beetlebirdman, all rights reserved; nothing here grants a licence to it. The offline runtime was written by Grudge Studio for this edition. Third-party software keeps its own licence: see [CREDITS.md](CREDITS.md) and [LICENSES/](LICENSES).
