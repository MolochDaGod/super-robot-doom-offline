# Voyage trials · dev, Dec 15

**Live sample only:** tester 4, isolated `voyage`, before fixes. Arcade Continue → Mars, deployed and fired. Ammo 400→389; hostiles 56→54; HP 3,200. No console error seen. Not a clear; no kill attribution. Tester left.

**Assisted, not natural wins.** Local campaign tick harness, Normal, random seed 4, synthetic pilot and AAR, mock objects/SQL. Supplied Ready, choices and launch requests; advanced time, marked enemies dead, moved to exits. Forced jumps for isolated cases below. No leaderboard writes from the harness. Both referees syntax-checked; retests here are simulator results, not browser clears.

## Failed before → passed on retest

- Story Neptune: leave first fight for another surface roll. Run ID changed, AAR/kills and time reset, unranked became ranked, pool 7,396→5,000. Now same ID, one 10,250 ms split, three test kills, 7,396 and unranked retained. New voyage after a Uranus capital now offers the hull again instead of inheriting its spent flag.
- Cold Hard Mars Continue: 16,989 shown, 4,200 on entry. Synthetic 16,989/374 s also lost both; now room starts with 16,989/374 s. Same live run retained its exact 1,234/15,299 ms; another run on that leg no longer masks the resume. Uranus with one roll left used to rebuild 20; now advances after one. Runtime only; no codec or slot edits.
- Use a lit early gate with one foe left, or flee a forced derelict with 18 left. Both banked zero time; now each test banked 10,500 ms once in both stage and run.
- Story Sun issued credits at day 1/2 with all four rolls left. Now the last watch and four SunStars occur on day 2/2, including with peaceful watches. Passed 20/20 forced Sun starts (seeds 1–20) and both long routes below.

## Other observed results

- Action and Command passed all 24 indices: Neptune, Uranus, Saturn, Jupiter, Mars, Earth, Moon surface/core, then bonus Venus, Mercury and Sun. 21 Command escorts; Hold stopped movement, Full took the ship home. **Exception:** forced Sun, second route, leave wave one alive and bring ship home first: Command clears with seven left and skips SunStar dialogue. Left escort win rule intact. Action restored all four.
- Story passed: 173 stage reports, 64 contacts, 91 training stops; nine moon detours, three derelicts, four hull→core→escape chains (Uranus, Saturn, Jupiter, Mars). Moon credits day 72, Sun day 94. Rex alone held the gate. GLOB update separately passed seven eyes forced to zero and simulated survival timeout through credits. Warrant returned to arena; forced eight CEO deaths triggered surrender then Arrest credits.
- AAR sums matched run time. Action Moon: 184,500 ms → 185 ranked seconds; Command: 1,587,250 → 1,587; Story: 1,383,750 → 1,384. Sun continued AAR (Story 1,773,500 ms) without a second ranked entry. Mock inserts saw arc_runs and arc_ranked. Multi-hit allowed; seeded, too fast, excess kills, over-cap stats or upgrades rejected. Decoded endings distinguished Sun; passing the NG+ request directly reopened Neptune with one NG run and 30 PP.

Not verified: natural clears, live post-fix navigation, boss combat/visuals, all event choices, co-op, SQL persistence, credit presentation, menu or pasted-code NG+ flow.
