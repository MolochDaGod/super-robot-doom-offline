# Fresh review · dev · Dec 15

Tester 7 alone in `fresh`; Chromium touch emulation, 834×1194 and 1194×834, plus keyboard. Played through visible controls. No state injections, stage jumps, clears or purchases. Disconnected. Report only.

## Observed failures, worst first

1. Survival → hangar → Space on Gate Hawk. The full radio stays over the schematic. Landscape loses the mech's head and heading; portrait also loses the first weapon text. The Launch button remains reachable in landscape. Title radio labels were nearly black against dark gray. Check the Survival path separately from Story's hangar codec.
2. Gallery 1/544, GatoRobo Lion: Kajune's bio prints the dated creator direction “this card is ONLY for GatoRobo” (`gallery.js` pilot note). In landscape the next arrow overlaps her name and copy; portrait places that copy on the art despite unused space below. Manual → JunkDog portrait: stretched dots in empty space far above and below the square image; range key outside the visible column. GatoRobo looked better sideways. These archive samples preceded the concurrent art-reference cleanup; not re-walked after it.
3. Survival landscape: pause chip directly over wave number, more chip over hostile count, movement stick grazes HP. During first break the center announced 1/8 while the corner still read 0/8.

## Observed passes and scope

- Tap to Start → first training page → Field Manual → GatoRobo → Back to same training page → Skip → modes. Gallery center tap gave 2×, 3D Stand visibly turned between frames (much darker and simpler than the painting); returned to Card Art, Poseidon frame report in both orientations, Gallery then Back to modes.
- Survival → Gate Hawk: P during pre-wave break. Still paused beyond the break with 6,000 HP and wave 0, pause rows visible both ways. Touch Resume showed zero radar hostiles, then wave 1 with five; incoming damage to 5,638 HP and 15% stagger; touch pause worked. Supports the [Sorties](trials-sorties.md) pause fix. My fire hold missed the button (x1092 vs center 1140, width 76); EN stayed 240, so **no** independent firing result.
- Source only: [Voyage](trials-voyage.md)'s Command skip now has a `sunPending` guard on victory through SunStar dialogue, not a live recheck. Confirmed explicit solo Spar branch, cold resource/time restore, Command-only roof pressure bypass at zero load and patch restoring city HP/collision in source. Did not test those in play, real tablets, co-op, saves, endings, performance or the whole card catalog. Assisted outcomes in other reports remain assisted.
