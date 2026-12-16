# Sorties · dev · 2026-12-15

Only testers 5 and 6 in `sorties`. Chromium keyboard + HUD button activations (including direct DOM clicks; not a hitbox test). Live reads and artificial interventions were transient. **No natural clears** claimed. No checkpoint, unlock rule, price, password or creator data edited. Playing the final triggered the game's normal rewards for tester 5.

- **Neptune Survival:** Menu → hangar → Gate Hawk, moved and fired (Gem Ray 240 → 201 EN); saw a Reaper hit for 48. Forced HP downs in wave 1: saw downs 1, 2, wiped at 3 with zero enemies, then wave 1 again, 5 enemies and downs 0. **Assisted** each wave by removing enemies after spawn; no stage skips. Referee `left` at samples 1–8: 5/7/9/11/16/13/23/23. `won`, refill 8, Earth Survival card; congratulations named Sun + Arrest. H → confirm → hangar → title showed YOU WIN.
- **IRL:** From menu got Gate 2 and track briefing. Space dismissed it; W reached 0.50 km, top Mach 1.00. T reset distance/top/speed to zero. P → Main Menu returned with IRL highlighted. Saw leftover Survival log and WAVE 0/8 on track (HUD issue, not changed).
- **Pit:** Arena map list → Pit → desk → Spar (5), VS Duel (6), Gate Hawk launches. Locked Earth offered the pass; no purchase. Two pilots on first-to-10 board at the same spawn. **Artificial** 10 kills for 6; saw TAKES THE PIT. T → You vs a Pack → Start Battle: SKS 2 vs four troopers + two reapers. **Assisted** by removing opponents and repositioning pilots at the table: SKS HOLDS THE FIELD. T → Survival + 2 Wingmen → Start Survival: both HUDs went from countdown to wave 1, two hostiles, three reboots. Left test room.

## Failures fixed and retest scope

1. P during Neptune's pre-wave break: PAUSED, time scale 0, but wave 1 spawned five enemies. Hold the break on pause (fresh break on resume).
2. VS reset used the old board: the one artificial 10 produced two TAKES THE PIT messages and rounds 2 **and** 3. Skip winner evaluation on reset.
3. Spar requested `pitRound: spar` but only random pirates attacked; the referee always deleted sparrers. Explicit solo Spar now sends the configured pair once; a rival clears them. No automatic pair for idle arrivals.

All four owned scripts passed syntax check. **Isolated referee retests, not fresh live flights:** paused at 9.75 s still in break; one win/one reset and no winner next tick; two spar spawn requests (trooper/crab) across two ticks, zero after rival joins (stubbed spawn construction). No natural PvP scoring, full Pit survival loss, separate custom/survival desk shortcuts, physical crossing pads, other arena maps, or live post-fix spar combat verified. VS solo HUD still advertises sparring while waiting even without a Spar selection.
