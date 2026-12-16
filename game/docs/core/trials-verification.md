# Super Robot DOOM · 15 December 2026 · release and follow-up

[Voyages](trials-voyage.md) · [Side modes](trials-sorties.md) · [Review](trials-review.md) · [Tablet](trials-polish.md) · [Replay](trials-replay.md) · [Passwords](password-flight-log.md)

**Published 3671** (Mech Works Customs). The fixes below are draft only. Arena includes 21 environment selections plus Quick, Pit, Warrant, Arrest (Pluto) and Back. The War Table has seven unit rows, not the full campaign enemy list.

## Follow-up in isolated dev room testpit · testers 5 and 6

* Reproduced the custom Rex/Crab result sticking at zero on both clients while the referee was in setup. Now the table and its input agree on the end of the nine-second result window or the referee's close receipt. Retested with both watching; stopped rounds to control timing, saw Clear Now on both, then both without the result and T opened both setup screens. Timed expiry also returned both to setup. No claim of a natural PvP victory.
* Scoreboard and radio overlapped at 960×540. Pit now reserves that corner for scores; use pause for music. Checked 960×540 and simulated 834×1194. Tester 5 alone without sparring saw waiting for a rival. Live spar label requires a living sparrer.
* Survival: aged the abandoned-wave timer and returned a full-HP Ace to wave 1. Saw BACK ON STATION · WAVE RESTARTS. A real wipe keeps its separate warning. Command: ran the HUD function with escort home and three synthetic states: Ultra-Sol, 1/4 restored, docking. Previous assisted Sun ending not repeated.
* Ace at the same Pit camera on tester 5: 240 browser frame intervals each, still sheet 16.62 ms mean, changing atlas cells with Gallery turn/pose code 16.68, rotating 3D body 16.65. All 95th percentiles 16.68 ms. Isolated single subject, assets warm, ordinary frame cap. Not GPU time, a cold download or a measure of combat on a laptop. Earlier shared Neptune fight also hit the cap despite fewer triangles on Low. Temporary test stand removed.
* EMP V no longer scans for its fists on idle input, and reuses the tap scan. Same Pilot 5, slot 1 Right Ctrl hold before and after: orbit message both times. Three taps and hold exercised after, not a hit-count check. Reboot now tries the known Arcadia ID before searching the field. No new combat FPS claim; old slow client not reproduced.
* Ranked persistence: tester 6 launched fresh Normal Arcade, readied on Neptune and giant asteroid. Assisted first gate opening and placement, then requested a fresh Hard campaign. Saw stage 1 again and verified one actual dev test-only ABANDONED record, stage 2, 19 seconds. No live board writes or proof of a natural campaign win.
* Access limits: creator-only Mirror Hall not entered. Source check only: its home trigger returns the pilot to the saved origin or main. Phone and tablet were simulated. Natural full campaign, ten-kill PvP win, ranked win, and performance on creator hardware remain unverified.
