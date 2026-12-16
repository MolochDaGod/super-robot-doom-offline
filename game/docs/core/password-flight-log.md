# Password flight tests / 15 Dec 2026

[Core reference](progress.md) · [Screenshots and field log](/cdn/value.26ac73e0d11b5977554fe8599202bc9936ba2ae0c1e10c94a92550c5f56844af.pdf)

Dev, private tester 4, 960 × 540. Artificial checkpoints; not the creator's save. Random seed 3642. The pilot did not own Story. We tested Story decoding and the shared code entry display; no Story purchases, Story launches, full clears or group joins tested here. The active build changed while testing (3641–3645).

## Results

- 2,000 generated checkpoint comparisons against the previous decoder: all shorter, same restored fields. Separate fixtures produced by historical encoders v2–v9 (both v7 variants) were recognized in the menu. Early v7 lacked a replay count; missing counter now defaults to zero. Long v9 preview also checked with an 866-character example including dashes.
- 50 more randomized Story codes, cycling a shuffled roster, with training, named kills, command choice, races, supplies, time, credits, unlocks, brass and voyages. Compared every decoded field with v9; removed the final character and checked CORRECT was absent, then filled the whole string and waited for CORRECT in the real password box (50/50). 21,947 signs → 10,059, excluding dashes. No tests of the paid submission path.
- Matching Arcade cases used the first 14 randomized selections and stage / resource / difficulty / report values without Story training or voyage state. Pasted each through PASSWORD, then Enter, Continue, Launch, Ready. Sent forward, primary and melee. Measured positions and attack counters from the game, not inferred from pictures. Distances are horizontal displacements, not speed; attempts are tally changes, not hits. Random room layouts can vary between runs of the same password.

Mech | Leg | Difficulty | Mode | Resources | Ranged tally | Displacement | Attempts added
---|---|---|---|---:|---:|---:|---:
Gate 2 / Samurai | 12 mars | hard | Action | 12499 | 8230 | 30.1 m | +1
JunkDog | 13 mars | hard | Action | 16989 | 7120 | 2.1 m | +10
Gate 1 / Hawk | 11 jupiter | easy | Action | 43242 | 5688 | 26.0 m | +2
Mimi Mech | 6 saturn | easy | Action | 2693 | 9429 | 26.2 m | +4
Gate 3 / Knight | 3 uranus | hard | Action | 6152 | 5378 | 16.6 m | +3
GatoRobo | 10 jupiter | hard | Action | 53490 | 6794 | 18.8 m | +3
Selene Custom | 5 uranus | normal | Action | 11647 | 9965 | 22.5 m | +2
SKS Ace | 4 uranus | easy | Action | 30664 | 6794 | 0.7 m | +12
Aura Knight | 14 mars | easy | Command | 18124 | 7224 | 22.2 m | +3
Hiker Atlanta | 8 saturn | hard | Action | 8018 | 8722 | 24.2 m | +8
Stardust Djinn | 15 earth | easy | Action | 3504 | 6246 | 14.5 m | +4
EMP V | 2 neptune | normal | Command | 15308 | 5330 | 20.9 m | +2
Sun Titan | 9 jupiter | hard | Action | 31013 | 5778 | 24.3 m | +3
BeetleBirdMan | 7 saturn | easy | Command | 16525 | 9518 | 3.3 m | +2

## What turned up

- Pause blocked the leave-run buttons. Show only the confirmation while it is open. Checked that the default stays No and Yes returns to title.
- On changing checkpoints, Gate 2 left a drill beacon visible to JunkDog in another mission. Sweeping a battlefield now includes `drill-drop` alongside pickups. Replay: one drill in leg 12, none in leg 13 either before or after Ready.
- At 960 × 540, overlapping radio/news text can obscure the opening view. These are short input checks, not a verdict on the readability of the entire HUD.
- Loading the same Mars leg again while solo used to continue the old fight even for a freshly entered code. A typed checkpoint without a run id must rebuild the stage. Retest after fix: 16,989 resources and 7,120 ranged attempts at hold fire, 43.4 m travel and 18 more ranged attempts after Ready. Existing squad joins and normal same-run Continue remain separate.
