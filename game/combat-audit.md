# Combat audit: every action, its trigger, its numbers, its log line
2026-11-16. The numbers are base values from frames.yml / weapons.yml / enemies.yml / player.yml. The power ladder (junkdog < ace < gate < djinn), the target's size, and acid corrosion (+15% per stack, up to 3) scale them. The ace's saber and stomps skip the ladder.

## Log format
- **Your hit:** `MOVE → TARGET · N HP left · total (xhits)`. Hits by the same move on the same mech within 1.5 s merge into one line.
- **Kill:** `PILOT destroyed MECH with MOVE (+score)`, shown to everyone.
- **Hit taken:** the enemy's own line (slash / close hit / pounce / tangle / spit bolt / stomp / wreck blast), plus `HP -N · left / max`. The second line catches every HP loss, including any source without a line of its own.
- **Status:** STUN / KICK STUN / TUNNEL STUN / TORNADO STUN with seconds, PARALYZED, shield STAGGER, corrosion stacks, GATE 3 ARMOR soak, AFTERIMAGE dodge, GETTER VISION / MACH n / off, CRASH / MACH RAM, DOWN / REBOOTED, pickups, waves.
- The HUD keeps the last 14 lines (was 9).

## Pilots
| Frame | HP / EN | Slot | Move | Damage | EN | Other |
|---|---|---|---|---|---|---|
| JunkDog | 3200 / 160 | 1 | Junk Rifle | 131 | 0 | 400 rounds |
| | | 2 | Hip Rockets | 2000 | 0 | 24 shells |
| | | 3 | Shoulder Missiles | 1600 | 25 | lock-on |
| | | F | Roller Kick | 1600 | – | stun 0.85 s, cd 0.45 s |
| SKS Ace | 5000 / 200 | 1 | Head Vulcans | 120 | 0 | 300 rounds |
| | | 2 | Beam Carbine | 1300 | 8 | |
| | | 3 | Bazooka | 3200 | 0 | 40 shells, splash 60% |
| | | 4 | Saber + Shield | 2600 | 4 | reach 7, guard halves hits and staggers the attacker 1.2 s |
| | | 5 | Giant Cannon | 9000 | 90 | docks, slows |
| | | 6 | Giant C4 | 7000 | 0 | radius 10, max 3 |
| | | F | Rocket Hammer | 3200 | – | reach 8, cd 0.9 s (cannon docked: Stomp Kick 2200, stun 0.7 s) |
| Gate 1 | 6000 / 240 | 1 | Gem Ray | 2800 | 40 | pierces |
| | | 2 | Gate Vulcan | 120 | 0 | 300 rounds |
| | | 3 | Coin Shot | 600 (charge x up to 2.5) | 0 | 160 coins |
| | | F | Gate Punch | 2600 | – | stun 0.45 s |
| | | G | Tomahawk Throw | 2000 | 15 | cd 1.2 s |
| | | guard | ground front/side/back 1, ½, ¼ · air ½, ¼, ⅛ | | | |
| Gate 2 | 6000 / 240 | 1 | Drill Arm | 3400 | 55 | held spin 5 EN/s |
| | | 2 | Gate Tornado | 850 + swirl | 45 | stun, 25% paralysis |
| | | 3 | Drill Tunnel | 7000 | 80 | stun 1.5 s, rocks, pierce chain, air drill aura |
| | | F | Gate Kick | 2000 | – | stun 0.8 s |
| | | G | Drill Burrow | 5200 | 40 | cd 4 s |
| | | run | Getter Vision | – | – | after 2 s running: mach 1→5, +2 every 2 s, speed x1.35 +0.15 per mach, 30% dodge |
| | | crash | Crash / Mach Ram | you: 1% max HP x mach · mech: 600 x mach | – | stagger 0.45 s |
| Gate 3 | 6000 / 240 | 1 | Halberd | 3000 | 0 | reach 7.5 |
| | | 2 | Giant Bow | 2600 | 0 | 20 arrows |
| | | 3 | Grapple | 1400, stage 2 adds up | 10 | 3rd stage sky throw |
| | | F | Hammer Punch | 3600 | – | stun 0.5 s (both hands busy: Gnome Plate Kick 2700) |
| | | G | Grab & Throw | 2600 | 20 | cd 2.5 s |
| | | armor | every hit taken halved | | | |
| Djinn | 9000 / 260 | 1 | Rocket Fists | 1800 | 0 | through and back |
| | | 2 | Photon Ray | 170 per tick | 1.6 | |
| | | 3 | Chest Fire | 3800 | 50 | |
| | | 4 | Acid Hurricane | 900 + acid DoT + pools | 40 | corrodes |
| | | 5 | Magi Arc | 2400 | 30 | |
| | | F | Right Hook | 4200 | – | |
| all | | step | Stomp | melee x4 + weight | – | 25–90% per step on smaller mechs |

## T.h.R.E.A.T. (base size; HP and damage scale with the size roll)
| Mech | HP | Hit | Specials | Wreck blast |
|---|---|---|---|---|
| Reaper | 2000 | 700 | pounce 950, spit 350, tangle 300 + slow | 900 |
| Crabtank | 2600 | 500 | close 650 | 1100 |
| Strix | 1600 | 400 | close 450, dive | 700 |
| Iron Rex | 9000 | 1100 | close 1400 | 2200 |
Enemy stomp on you: x2 + ¼ weight, never more than 60% of your max HP. A smaller enemy under it takes half.

## Pickups
Repair +1500 HP · E-pack +80 EN · Ammo: C4 3, rounds and shells full, coins 160, arrows 20.
