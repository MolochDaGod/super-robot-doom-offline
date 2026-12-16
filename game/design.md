# Super Robot DOOM

A Doom-style first-person shooter. You pilot an original super robot through a desert war base while waves of beast-mechs come through four gates. It's inspired by 90s mecha strategy games, but every unit, weapon and stage here is our own design. No sprites, maps or data are ripped from the ROMs.

## Win / lose
- Win: clear all 8 waves. The base is liberated. Round two starts 10 s later.
- Lose: if every pilot is down at once, the current wave restarts.
- A downed pilot reboots at the base centre after 1.5 s.

## Controls (Doom's)
WASD to move, mouse to look, left click to fire, 1-5 to pick a weapon, wheel or Q/E to cycle weapons, space to jump.

## Setting (creator's own: Super Mechs Conflict campaign, from SpaceTime Metro)
The SKS Arcadia's pilots hold the surface of Neptune for the Neptunian Sphere Government against T.h.R.E.A.T. Each weapon belongs to one of the campaign's pilots.

## Factions (creator, 2026-11-18)
- **Neptunian Government**: runs the Neptunian Scientific Research Center (NSRC). Friendly to Earth.
- **Earth Federation Government**: its own faction. It reaches out to Neptune because of T.h.R.E.A.T.
- **Star Knight Security (SKS)**: its own small faction, working with the Earth Federation "for now".
- **T.h.R.E.A.T.**: the old would-be world rulers who went to space as mega-corporations. They try to own space, run little empires of mistreatment, and seize whatever they can't buy. Bases run from Pluto to Mars and they try to rule from Pluto, but logistics beat them, so their armies react on old, half-missing plans that are built to keep going anyway. Half their soldiers are expendable clones. Paid newscasters and employees say "Treat"; everyone else says "tHreat".
- **Every planet** has its own government, each with its own relations to T.h.R.E.A.T.
- **Earth's Moon**: mostly elves, with every other high-fantasy race present in much smaller numbers than usual.

### Roster by faction (creator, 2026-11-18)
| unit | faction |
|---|---|
| JunkDog | ends up SKS (starts as a freelance scrapper) |
| Star Knight Security Ace | SKS |
| Mimi Mech | SKS from the outset |
| Stardust Djinn | SKS member |
| BeetleBirdMan | SKS, because its pilot (the creator's character) is SKS |
| Gate Robot 1–3 | mercenaries picked up from Mars. Gate 2's pilot is a Moon elf, and some Gate tech is elven. Gate 3's gnome is from Earth or Venus: laid back and tired of fighting from a last lifetime |
| EMP V | most likely on loan from the Earth Federation ("Nanbara Connection") |
| Aura Knight | probably from Earth's Moon |
| Sun Titan | looks Japanese: probably an Earth Federation loan, unless it's from Jupiter or elsewhere (open) |
| Reaper, Crabtank, Strix, Iron Rex | T.h.R.E.A.T. |

## Arms (Savi's picks; numbers in scripts/lib/data/weapons.yml)
| key | weapon | kind | dmg | EN |
|---|---|---|---|---|
| 1 | Gate Vulcan (Gate Robot Team) | hitscan, auto | 120 | 0 |
| 2 | Firax Drones (Mimi) | hitscan | 1300 | 8 |
| 3 | StarDust Torpedo (Mass) | flying fist, splash 3 m | 1700 | 0 |
| 4 | Magi Arc (Selene) | pierces every mech in line | 2400 | 30 |
| 5 | Summon Cannon (Chernobog) | pierce + 7 m splash | 4500 | 90 |
EN max 200, regenerates 4 per second, refills when a wave is cleared. HP is 5000.

## Rocket Hammer (melee, creator's ask)
F / right mouse / RB: a rocket-boosted spiked wrecking ball on a chain. 3200 damage in a ~115° arc out to 6.5 m, the pilot lunges 14 m/s with it, 0.9 s cooldown.

## Controller
RT fire · RB hammer · A jump · Y/X next/prev arm · d-pad up/right/down/left = arms 1-4 · LB arm 5 · sticks move and look.

## Horde (scripts/lib/data/enemies.yml)
- Reaper: mantis melee, 2000 HP, sickle 700
- Crabtank: slow artillery, 2600 HP, twin plasma 500
- Strix Trooper: hover rifleman, 1600 HP, 400
- Iron Rex: boss dino, 9000 HP, mortar 1100

## Wreck blasts (creator's ask, 2026-11-16)
A killed mech burns for a randomly rolled 3-5 s, popping as it goes, then blows up.
- On normal difficulty, a pilot inside blastRadius takes falloff damage.
- On easy difficulty, the blast never hurts pilots.
- Open question: should difficulty be a real setting the player picks?

## Stages (planned; inspired by classic mecha-strategy map types, all original layouts)
1. Desert war base (now): a sandy courtyard with four gates
2. Ruined city: collapsed towers you use as cover, fighting street by street
3. Space colony: a low-gravity cylinder interior
4. Undersea fortress: flooded corridors and slow heavy movement
5. Volcanic dino-empire lair: Iron Rex nests, with lava rivers

## Log
- 2026-11-16: the creator asked for SRW-style Doom. Savi built an original roster and arsenal instead of using ripped sprites.
- 2026-11-16 creator asked to pull in SpaceTime Metro's Super Mechs Conflict: pilots' mechs became the 5 arms, T.h.R.E.A.T. the horde, Neptune the stage.

## 2026-11-17 · demo progression (creator ask)
- BeetleBirdMan, Aura Knight, Sun Titan locked. Unlock: clear all 8 waves as JunkDog / Mimi / Djinn (Savi's pairing), or 6k / 9k / 12k scrap, or 300 Spoins each.
- Scrap: 1 per score point a kill earns, +1000 per campaign clear. Kept on the pilot's save.
- 2026-11-17: Paint Garage removed, creator: "it doesn't seem to jive with this type of game yet".
- Commander Tip Jar: pay what you want, min 25.
- Co-op: waves grow by half per extra pilot in the room (rules.yml perPilot). No lobby list: Spawn's invite/party bring friends.
- DEMO · WORK IN PROGRESS tag in hangar and HUD; box line starts "DEMO · work in progress".

## Mission 1 · NSRC Raid (creator, 2026-11-18)
- Defend the Neptunian Scientific Research Center from a T.h.R.E.A.T. raid.
- A random roll picks how close the raid gets before it's caught:
  - best: detected while approaching orbit. The SKS Arcadia sorties and the fight happens in orbit above Neptune.
  - middle: the fight happens in the atmosphere above the NSRC (that's how the original tabletop run went).
  - worst: T.h.R.E.A.T. mechs reach the facility and attack it. Neptune is a gigantic, essentially oceanic planet (creator), so this fight is inside the NSRC hangar, right next to the docked Arcadia.
- After the fight the Arcadia usually shoots down the enemy ship.
- Creator: "no wreckages" (meaning still to confirm).
- Open: how many roll bands, their odds, and what the win and loss are in each band.

## SKS Arcadia · changes with difficulty (creator, 2026-11-18)
- Easy · Super Robot Ship: a flying island in a nearly indestructible bubble shield (general form ref: the floating island from Sonic Adventure). Powered by enslaved psychics; people who learn you're aboard are less willing to work or talk with you, though they still prefer you over T.h.R.E.A.T. It takes someone who can't play very well to lose in this mode.
- Medium · Medium Robot Ship: looks like a ship made of island. Can take on a capital ship alone if crew use tactics and tech correctly. Most of the psychics powering it are volunteers, mostly "blue people" (knockoff vedalken: multi-armed, advanced intelligence, spellcasting bonuses). People are only slightly reluctant once they learn you're SKS aboard the Arcadia.
- Small · Real Robot Ship (the source says "Small"; whether this means Hard is unconfirmed): as small as possible while the hangar still fits every machine on the roster plus a few; semi-cramped quarters. Weakest weapons because they are plasma- and photonically powered, weakest shields, toughest armor, but least HP because it is the smallest ship. Mars military surplus, frigate-ish: the traditional metal box with windows and guns, with hints of Salamis-class cruiser.
- Open: does difficulty also tune the enemies, or only the ship? Does the ship fight in the mission (cover fire, a shield you defend) or stay scenery?
- Creator answers (2026-11-18):
  - Two separate difficulty choices: ship strength, and enemy difficulty.
  - In the hangar fight the Arcadia is something you guard. It lifts, slowly rotates toward the most enemies, and just before it finishes it marks its firing paths in red: escape them or hunker down, then pick off what's left. All three ship forms have attack options.
  - The T.h.R.E.A.T. raid ship: kind of like the frigates from Helldivers 2.
  - Easy-ship psychics: people randomly kidnapped from all over the solar system.
  - Why the heroes are at Neptune (creator's story): SKS supports Neptune's science station (both funded by the Earth Federation System Forces). The heroes met the scientists and a friendly Kaiju they were to escort to Earth. An alert sounded: T.h.R.E.A.T. moved to capture the base to stop the Kaiju reaching Earth. The heroes met them at the edge of Neptune's atmosphere and space, shot down the mech squadron and scared off the frigate with a warning. Then they explored the Arcadia: the med bay doubles as the science lab, run by a disheveled lead researcher in a lab coat, who reluctantly showed the ship is powered by psychic people in stasis tubes for the mission's duration. The tour ended in recreation, the largest compartment: trees, floating waters, a clear see-through metal ceiling letting in filtered light. There they met the Captain, Centaur Norich (Nor-Aye-kuh).
- 2026-11-18: EMP V bigger than Stardust Djinn with more HP: their values swapped (EMP V hp 9000, eye 8.2; Djinn hp 8200, eye 7.4). Djinn keeps the top damage cap. (creator)
- 2026-11-18: EM Yoyos loop round the hand, sweep low along the ground (50% hit), then uppercut into the nearest enemy in the aim cone (100% + pop up, 0.5 s stun), then reel home. Timings and split my picks. (creator)
- 2026-11-18: EM Yoyos chain: left yoyo, right yoyo, third shot joins both into the EM GIGA YOYO (2.5x damage, 1.4x reach) thrown straight, piercing every mech, then back. Combo resets after 3 s idle. Numbers my picks. (creator)
- 2026-11-18: EMP V chain gear lives in the chest: torso viewmodel; each shot a tongs-shackle (grab) or cudgel (smash) zips out (creator).

## THE PIT · VS arena (2026-11-18, creator: "set up an arena mode that allows vs battling, use your best judgement")
- red pad by the Neptune spawn (-14, 8) carries you to place `arena`; a blue pad there goes back.
- first to 10 shoot-downs wins the round, banner 9 s, scores reset. Pilot hits land at 30% (frames tuned vs T.h.R.E.A.T.), guards and armour still apply. All numbers my picks: scripts/lib/data/vs.yml.
- alone in the pit you spar a trooper and a crab; they leave when a second pilot arrives.

## 2026-11-18 · THE PIT war table (creator: "the player picks a fight and whether they participate ... two specific units or one vs many ... survival ... up to four factions, SKS included")
- War table beside the home pad in THE PIT (T near it). Modes: CUSTOM (any mechs on up to four sides SKS / T.h.R.E.A.T. / EARTH FED / ROGUE, join one or watch, last side standing wins, a downed pilot is out) and SURVIVAL (T.h.R.E.A.T. waves vs the SKS squad, 3 shared reboots, best wave kept). Side names past SKS/THREAT, every number: my picks (scripts/lib/data/battle.yml).
- Units are the four T.h.R.E.A.T. frames for now; any side can field them, ringed and tagged in the side's colour. Roster mechs as AI units: not yet.
- Drone cam (C): orbit over the pit or follow one mech (Q/E); on by itself for watchers during a battle.
- Comms desk near the main spawn points at Spawn's Invite and rail; a game list/lobby finder is not built (Spawn's).
- Start/title screen: creator asked; Savi gave the why (click before the world, empty room), creator's call pending.

- 2026-11-19: Gate 2 getter vision after 1 s, mach steps 1.33 s (creator). drill rev while running = mach 2, or +1 mach (creator). drilling grants the beetle air-shell vs shots (creator). PRACTICE TRACK place under THE PIT (green pad beside the blue one): endless 3 km looping road, true mach 343 m/s per step, 600 m/s² thrust (my pick).

- 2026-11-19: pickups: was "indestructible, no timeout"; now indestructible and despawn after 2 min (rules.yml dropLifetime 120). creator: "to keep from cluttering the battlefield nor allowing abuse of the drop items system."

## The solar system's people (creator 2026-11-21)
- People see themselves as extensions of their planet's gods: each culture reached its planet and kept that planet's esotericism.
- On each world the most zealous founded a sixth to a quarter of that area's civilization (it varies by circumstance). Their government defence forces field mechs built around that planet's gods.
- The rest are mostly ordinary people doing extraordinary things. T.h.R.E.A.T. and the smaller factions and groups make up roughly equal shares beside them, and no two worlds are alike.
- Sources the creator gave: A Practical Guide to Qabalistic Symbolism (the planet and god charts), the Neuronomicon and the Alien Races Book, both for strange non-human, non-mech-zombie encounters. The alien book's pictures are borrowed, so our races are original designs inspired by its vibe.
- Open: the colours and gods per planet get checked against the qabalah book's charts before the mechs are built.

## Strange encounters (Savi's draft 2026-11-21, from the alien book's vibe; original designs, none of its pictures)
- THE UNSEEN: near-invisible watchers. A heat shimmer you only catch in reflections and wet ground; a sour smell (green haze) gives them away. Light shots pass through; a coin or melee at the shimmer reveals them for a few seconds.
- FACE-WEARERS: pass as a friendly pilot or a crew member on the radar, until they get close and drop the disguise. They're a reason to check what you're shooting at.
- TEAR-DROP SCOUTS: small silver drop-shaped ships that circle a fight, record it, and dart off if left alone. Downing one drops rare loot.
- MOON DIGGERS: tall pale miners from under Neptune's moons. They walk out of mine shafts in work lines and only fight when their shaft is threatened.
- Rule: none of them are mech-zombies, and none are named after real people or real religious figures.

## Lore pulled from the creator's second shelf (Savi's skim 2026-11-21, keyword search, not full reads)
- Sefer Yetzirah: the seven double letters formed the seven planets, in this order: Saturn, Jupiter, Mars, Sun, Venus, Mercury, Moon. That's the planet order for the zealot god-mech roster, straight from the creator's text.
- Nag Hammadi / Gnostic Handbook: the archons and the seven powers over the seven heavens. A possible frame: each planet's zealots serve that sphere's archon, and the ordinary people don't.
- Udug-hul incantations: udug, utukku and namtar demons. A register for non-human, non-mech-zombie encounters.
- Goetia (72 spirits) and Shem ha-Mephoresh (72 names): paired registers, demonic and angelic, for named elite encounters.
- Chaldean Oracles: Hekate and the iynx wheel. A candidate for a spinning-wheel boss or relic.
- Not usable yet: the Gentleman's Book (342 pages) is a picture scan with no text layer.
- Open: the creator's colour chart for the god-mechs; the 3 unbuilt encounters (face-wearers, tear-drop scouts, moon diggers).

## Third shelf (Savi's skim 2026-11-21: the two mission docs read whole, the rest unread)
- Tren Viridia, Site Kappa 3: Commander Ter'ahn Voss holds a captured Null artifact deep under a valley base. The valley run is 6–8 km of rock spires, plasma storms and ionized fog.
- Alert levels 0–4 (calm → lockdown) drive patrols and reinforcements. This maps onto a stealth-or-storm mission mode later.
- Null corruption: Null-corrupted predators, Null-infected staff, pure Nulls with a fear aura. The 8-row mutation table (extra limb, chitin, spore sacs, tentacles...) can become random modifiers on enemies, like the Ace tiers.
- Facility layers: checkpoint → labs → containment → engineering core → artifact vault boss (null beast fused with machinery, artifact-possessed scientist, colossal pure Null).
- Reference art the creator gave: Pandemonium (John Martin), Valis level maps, DunGen layouts, the Eskozar government shrine map, and the Arborhaven, Aqualon and Moonshadow city flythroughs. Candidates for planet cities.
- Unread: the occult/history PDFs, the Koetting zip and the Savage Worlds powers book.

## Pantheons and planetary armies (creator 2026-11-21)
- Each planet has a group of gods, mostly not about combat. The god-mech fights only as the last necessary step; a smart pilot can avoid it entirely.
- Built (Savi's implementation): god-mechs are sentinels. They stand still until a pilot enters their ward (12–22 m) or hits one, then wake with a log line, a shockwave and a klaxon. An unwoken god never holds a wave open, and at wave end it withdraws with a "spared" line.
- Pantheons, troop themes and army ways: scripts/lib/data/pantheons.yml. 2026-12-12: checked all 51 homes against Gareth Knight’s chart (PDF p. 133) and text. Seven classical planet/sphere pairs confirmed, individual matches partial. The Field Manual distinguishes source from fleet assignments: both Thoths stay, Thor serves Jupiter despite Knight’s Mars attribution, Uranus and Neptune are original groupings. No deployment changes.
- Next: one troop type per planet (huntress, courier, rose warden, legionary, hoplite, praetorian, scythe-monk) standing with its god as an honor guard, under the same sentinel rule.

## Second big shelf (Savi's keyword skim 2026-11-21, six of ~36 read in part)
- Forerunners to Udug-hul: Asag (25 mentions), the sickness-demon whose army is living stone. Seed: an ASAG SWARM of rock-bodied things that look like boulders until they move.
- Ugaritic anti-witchcraft incantations: Lamashtu (24). Seed: a non-mech hunter that drains a pilot's EN instead of HP.
- Budge's Book of the Dead: Apep, the chaos serpent (13). Seed: a burrowing serpent under the Neptune ice that surfaces under the biggest mech.
- Kolbrin: "the Destroyer" (34), a sky-borne ruin. Seed: a late-wave event, a falling body that cracks the arena.
- Archangels 101: Michael, Raphael, Gabriel, Metatron and Uriel. Possible guardians for a non-planetary faction; unassigned.
- Unread so far: Enuma Elish (the PDF has no text layer, it's a scan), the Koetting zip, Golden Bough, Hermes hymns, Real Alchemy and the rest.
- Koetting zip: five books (Works of Darkness, Baneful Magick, Become a Living God, Soul Travel and Divination workbooks). Recurring terms: astral, soul travel, necromancy, Belial, Lucifer, Leviathan. Seed: an astral-projection enemy, a pilot's double that walks out of a downed mech and fights on as a ghost until the wreck is destroyed. Savi's idea.
- Hymns of Hermes (Mead): Logos and Poimandres themes. They fit Mercury's courier-scribes (pantheons.yml).
- Golden Bough and Enuma Elish: scans with no text layer, and this workshop has no OCR, so neither was read.

## Source read by eye: Enuma Elish (Dalley, Myths from Mesopotamia, pp. 236–239), 2026-11-21
Scanned PDF, no text layer; Savi rendered the pages and read pp. 236–239 by eye (not the whole book yet).
- Tiamat's brood ("eleven of them"): horned serpent, mušhuššu-dragon, lahmu-hero, ugallu-demon, rabid dog, scorpion-man, umu-demons, fish-man, bull-man; giant venom-blooded snakes; dragons "cloaked with fearsome rays… mantles of radiance": "whoever looks upon them shall collapse in utter terror".
- Qingu: made leader of her army and given the Tablet of Destinies.
- Marduk: four eyes, four ears, fire from his lips, wears "the radiant mantle of ten gods"; Anu gives him the four winds.
- Savi's proposal (not canon): Neptune's deep holds Tiamat's brood as non-mech horrors. Kill Qingu, a captain carrying a glowing tablet, and the brood scatters. The radiance dragons work as a fear effect: the screen shakes and dims while you look at one.
- pp. 246–247, 252–257 read by eye: Marduk meets Tiamat. Her spell muddles his mind as he looks at her. He spreads his net, drives the imhullu-wind into her open mouth so she can't close it, and shoots an arrow that splits her heart. Her army panics and turns tail. The eleven creatures, "covered in fearsome rays", are tied with nose-ropes; their images are set up at the door of Apsu as "a sign that will never be forgotten". Qingu is counted among the dead gods and his Tablet of Destinies is taken. Tiamat's halves become sky and earth; the Tigris and Euphrates flow from her eyes. Marduk sets the moon to its phases and the stars to the months.
- Savi's proposal (not canon): a boss that confuses your aim while you look straight at it. Pin it with a net or EMP, then fire into the open maw for a big damage window. Its brood flees when it falls, and trophy statues of the brood stand at the base gate after the win.

## Source read by eye: Frazer, Golden Bough Part II "Taboo and the Perils of the Soul" (scan, 231 pp.), 2026-11-21
Contents pages read whole; pp. 60–63 ("Absence and Recall of the Soul") read by eye. The rest of the book is unread.
- Chapters: The Burden of Royalty; The Perils of the Soul; Tabooed Acts; Tabooed Persons; Tabooed Things; Tabooed Words.
- pp. 60–63: demons of rocks, rivers, mist and trees steal souls, and the owner wastes away. A soul is ransomed with offerings, or a decoy (a puppet or doll dressed in finery) is traded to the demon in its place. In Celebes the soul slides home along a rattan line from a bamboo pole. A Yakut shaman descends to haggle with the demon.
- Savi's proposal (not canon): this fits the astral pilot. Its soul-bound wreck is the "pole": break the line and the ghost loses its anchor. A future pickup could be a decoy beacon that a soul-thief enemy chases instead of you.

- 2026-11-23 (creator): Gate 3 kit: fire = halberd throw (was the gate-change throw); melee = halberd grapple, hit once, hold to crush (grab/crush/shred at 0.8 s steps), release tosses by hold time; slot 3 = Getter missiles (lock, fire and forget, 12 rounds); R/LB = THUNDERWAVE (15 m cube, 1800 + 900 per upcast level, hold to upcast 1st-9th, save = half and stands, fail = shoved). Old punch/kick melee, GRAPPLE slot and 6-key throw removed. Numbers my pick.
- 2026-11-23 (creator): THUNDERWAVE moves to weapon 6 (fire to cast, hold to upcast); R/LB stays the jet split dodge.
- 2026-11-23 (creator): THUNDERWAVE has no saves: everything in the cube is pushed and takes full damage; dodging out is the defense.
- 2026-11-23 (creator): THUNDERWAVE is a full sphere around the mech, not a cube (radius 12 m, Savi's pick); pushes outward in every direction.

- 2026-11-23: BUMBLE (creator): ghost melee replays after a dash were the swing art redrawing; art now lives only inside its blow. Dashing within 0.7 s of a melee throws a real second blow of that same melee/art at 60% damage, +1 m reach, half stun, once per swing (numbers: Savi's picks).

## Campaign route & Arcade (creator, 2026-11-23)
- Route: Neptune → Uranus → Saturn → Jupiter → Mars → Earth (zombie front in upper atmosphere) → Moon finale. Warp gates at each sphere-of-influence edge; crossing a planet's space takes "days".
- Each planet = 3 stages in this order: warp gate → space → planet → space → warp gate (creator, 2026-11-23; replaces 'two space then planet'). Exceptions (creator, 2026-11-23): Neptune = planet stage, then one space stage, then the warp gate to Uranus space. Earth = two space stages, then a stage on the Moon (the finale).
- Space stage roll (creator, 2026-11-23): outside Earth, any space stage can be any named type, by weight. First a moon roll: chance the stage is at one of that planet's moons scales with its moon count (Savi's picks: Neptune 16 moons 15%, Uranus 28 → 20%, Saturn ~274 → 40%, Jupiter ~97 → 35%, Mars 2 → 5%); a moon stage is fought on or around that moon. Else the type weights (Savi's picks, in the creator's order): asteroid field 30, open space 25, on a giant asteroid 18, station outside 10, station inside 7, enemy ship 5; the boss-room start is mid/late only. Table: scripts/lib/data/arcade.yml. Moons are usually intermission/repair. Story mode later adds an SRW × Return to Wolfenstein (PS2) upgrade system; Arcade is the spine, built first (Savi recommended vertical slice; creator moving ahead).
- Space stage generators, by weight: asteroid field (most) > open space > on a giant asteroid > vs and then aboard an enemy ship (rarest; mostly T.h.R.E.A.T.). Plus space stations, outside and inside (Gundam-style, some 60s spinning tops). Mid/late: start at a ship's boss room and fight out through reapers, unseen, zombie versions of the faction.
- Stages: Doom-like dungeons with extra-large rooms, multiple paths, a battlefield feel. One secret each, obvious: "scan readouts detect beneficial materials", gold reticle once enemies clear, a small crate/capsule hidden behind or inside something. Planet-stage secrets appear more easily regardless of mission outcome.
- Planet stages: battle lines between factions; you interrupt or arrive in a lull. Small random "peacetime" chance to bypass. Neptune: surface ocean / atmosphere / floating science base; no peacetime, hates T.h.R.E.A.T.
- Faction odds (Normal): T.h.R.E.A.T. always hostile, every planet. Uranus defence hostile to you 40%, factions fighting each other 20%. Saturn 30% / 33%. Jupiter 10% / 66%. Mars 2% (good standing with Earth). Earth Defense Force always helps. Moon elves help 40%.
- Difficulty: creator proposed ±5% per step (Easy more favourable, Mars 0%; Hard/Ace/Extreme 5% worse in every major parameter). Savi suggested multiplying (Hard ×1.25, Ace ×1.5) so small odds still move; undecided.
- 2026-11-30 (creator): Easy now makes every faction +10% likelier to fight you (the psychics held in the middle of the Easy ship turn people against you); was −5%. Then same day (creator): Normal +5%, Hard -5% ("I got the difficulty for factions backwards"); Ace/Extreme versions follow their base easy/normal/hard. Applies to planet defence forces and gods alike.
- Earth: a collected sample is lightning-struck; final battle outside the atmosphere, all zombie types, debris/asteroids as room edges. Zombies merge into a giant multipart mech-zombie (a stage in itself); its core breaks, it retreats to the Moon and reforms. Moon: sludgy reaper versions of every zombie type, fight to the elven city; story: pilots cast a Massive Heal across the solar system, ending all undead.
- Credits: the Neptunian kaiju (tail not legs, two dragon arms, purple-blue, crystals, dragonish face) eats the Pacific trash patch; trees appear on land nearby. Exposition: other systems call for help; the new ship Cerebrastar (a giant brain ship) between Earth and Moon, the chosen ship floating down to Earth in the same shot.
- 2026-11-23 Arcade built (places/arcade, sim.js referee, arcade.yml): 17 stages, generated big-room dungeons with loops; stages grow more rooms down the ladder, Mars a straight 4-room run. Space = floating battlefield, stars above and below (creator). Exit gate lights when hostiles are down; one cache per stage, gold reticle once clear (planet stages: from the start). Wipes: 3 squad downs restart the stage. Credits after the Moon.
- 2026-11-23 creator: layouts mix military bases, religious architecture and space needs, each planet shaped by what its people face. Built as: airlock gatehouses on every door, bastion rooms (watchtowers, firing lines), courts (column rings), a vault, a landing pad, and a sanctum at the end of the axis (Neptune colonnade, Uranus storm domes, Saturn ziggurat, Jupiter pillared hall, Mars war pyramid, Earth spires). Shapes are Savi's picks.
- 2026-11-23 creator: Uranus incredibly stormy (rain + lightning); Jupiter 90% storm, people on flying platforms, the storm is the ground: 20% chance of 50 dmg each second of contact (pilots and mechs). Saturn's planet stage is a city inside the rings. Mars is terraformed: water, flora, grazing fauna.
- Open: zombie mech art (undead use green-tinted stand-ins), difficulty formula, Uranus/Neptune defence-force art (Uranus uses tagged troopers).

- 2026-11-26 (creator): Hiker's office is on Neptune. His ending files a warrant, affidavit, joint task force request and other interagency papers against T.h.R.E.A.T.'s super evil executives. Those executives become a post-game mission and the story mode grand finale for the law enforcement pilots (and anyone else who takes it on). A sequel that plays differently but carries this thread is planned. The end card's SPACETIME METRO opens a new window, no teleport.

- 2026-11-26 (creator ask, Savi's build): WARRANT · T.h.R.E.A.T. EXECUTIVES, post-game mission in the Arena stage menu, unlocked by one Arcade clear. Their flagship (enemy-ship stage), three executives in their own mechs, gold-ringed and name-tagged: CFO MORROW VANCE (ace_aegis), COO DESMA HALE (ace_titan), CEO OSRIC KANE (ace_kaiser), each 2.5x a same-tier ace. All hostiles down opens the gate; walking out logs WARRANT SERVED. Names, mechs and numbers are Savi's picks until the creator names them (arcade.yml warrant:).
- Story-mode grand finale for the lawmen: waits on story mode itself (not built yet). Plan: the same three executives, a law-enforcement route (Hiker and any pilot who swears in), the warrant scene from Hiker's ending as its briefing.
- 2026-11-26: the ending cinematic pulls back from each planet to its big moons, then a heal map of the flat solar disk (the system is a disk; its corkscrew path through the galaxy is drawn faint behind). Gallery card ENDING CINEMATIC plays it with pause, 5 s skips, scrub, music toggle, back to gallery; loudness stays in Spawn's Settings.

## SEQUEL · working plan (Savi's draft, creator to steer, 2026-11-26)
- Same universe, after the Massive Heal: the Cerebrastar answers calls from other star systems; T.h.R.E.A.T.'s executives are fugitives (or in custody, if the warrant was served).
- Plays differently (Savi's proposal): a hub-and-mission structure aboard the Cerebrastar instead of a straight ladder; investigation beats for the lawmen (warrants, evidence, interagency calls) between fights.
- Its own world, so this game stays finished. Open questions: which pilots carry over, who the new antagonists are, what "works differently" means to the creator.

- 2026-11-26: T.h.R.E.A.T. has 8 executives, one per I Ching trigram; 8 x 8 = 64 cells like the 64 hexagrams (creator: "8x8 is 64 for the command structure"). Names and mechs are Savi's picks.
- 2026-11-26 (creator): the execs spread out. Four hide one per planet on the way to Earth (Uranus, Saturn, Jupiter, Mars; Savi's assignment), each under a dim sigil in one campaign planet stage, stepping out when a pilot stands on it. The other four (Wind, Water, Thunder, Heaven) appear only at THE ARREST, and they bring the first four back even if all were caught. The Warrant mission serves the four field execs.

## Story mode voyage (creator 2026-11-27, story mode ONLY; arcade stays short)
- Neptune → its warp gate: 6 days. Each planet crossing, gate to gate: 16 days.
- 2 rolls a day; 1 in 8 is peaceful, the rest are fights.
- Totals: Neptune 12 rolls (~10.5 fights); a crossing 32 rolls (~28 fights). Neptune + Uranus, Saturn, Jupiter, Mars = 70 days, 140 rolls, ~122 fights. With an Earth crossing: 86 days, ~150 fights.
- At the end of each day: pilot training and mech upgrades, Super Robot Wars J / 30 style (pilot points into skills, money into the frame).
- Build order: day clock and rolls on the arcade stage engine → end-of-day training screen → unlock STORY MODE on the menu.

- 2026-11-30 (creator): damage taken by difficulty: Easy takes Normal's (x1.00), Normal takes Hard's (x1.05), Hard x1.10; Ace +5%, Extreme +10% over their base (Savi's pick for the steps).

- 2026-12-01 (creator): BONUS ROUND after the ending: CONTINUE on the ending card (Arcade and Story) flies Venus (space, cloud-temple surface, space) then Mercury (space, terminator labs, space). Sludges, zombies, T.h.R.E.A.T. lieutenants and mercenary giants. Clearing it unlocks the Arrest even with no hexagon office raided. Both surfaces are in the arena picker, each has its own crash screens in three ship forms. Exec hexagons read "T.h.R.E.A.T. OFFICE BUILDING" up close.

- 2026-12-01 (creator): THE SUN joins the bonus round after Mercury (space, then the SunStar platform). Lesser Ultra-Sol knock-offs, 1-2 zombified sun gods, up to 6 god mechs from every pantheon fighting on your side (pilots unknown), and the Corrupted SunStar Squad of 4: each one that falls is remade whole and thanks you. The ending card is the sun-gate talk with a random refuel year, THE ARREST on top. The clear code carries a new SUN bit (16); a pasted sun code reopens that card from the menu with THE ARREST. The Arrest now ends on its own card and After Action Report. Squad size, troop counts and stats are Savi's picks (arcade.yml sunRun, enemies.yml sunstar_*).
- 2026-12-01: bonus route fixed to Venus space → Venus → Venus space → gate → Mercury space → Mercury → gate straight onto the Sun platform (no Mercury exit space, no Sun space). Story days per leg sized by planet: Venus 9/5, Mercury 4/3, Sun 2 (Savi's picks). (creator)
- 2026-12-01: space stages' causeways stretch with the planet (arcade.yml spaceGap, Savi's picks: Mercury 0.75 … Jupiter 1.7), Arcade and Story both; Story days per leg also scale. Healing ending card now shows the SOS from Venus over CONTINUE; Venus surface stage: locals relay Mercury's warning that the fiends come from the Sun; Mercury hail points to the Sun platform gate (creator #169991).
- 2026-12-03 (Savi, after a tester stalled at the Mercury gate with resources dry): no gate, launch or warp ever charges the run's resources; an empty pool never strands a pilot. Once a stage's exit is lit, a reboot the pool can't pay for is the Arcadia's free tow: 25% HP and EN, dropped 12 m in front of the open gate. The gate takes a pilot anywhere inside its ring, walking or hovering through the hoop (height read from the gate's own floor, up to 24 m above it).

- 2026-12-03: Mimi retired (creator: "permanently removed in a way that has them still there but completely unaccessible unless you already have a save game with them in it in password form"). Off the box art, hangar, gallery, pilot faces, field manual, practice height markers; code and data kept. Only a typed save password whose mech is Mimi (pwFrame) shows and picks her. Aura Knight now unlocks by clearing as SKS ACE (was Mimi), Savi's pick.
- 2026-12-03: SOLARA NUIT added (creator: "Elven Moon Cleric Shrine-carrier of Selene", weapons like Angelan from VOOT but with a bow; a green-robed hooded blonde elven maiden pilots the mech and they resemble each other, "because the mech was designed to work with HER energies best"). Medium row, card 13, hover flight. Moonbow frost arrows (draw), Crystal Phalanx (6 homing ice shards), Ice Dragon (piercing frost beam), Moonlight Volley (rapid frost), Ice Dagger melee. All numbers Savi's picks.

- 2026-12-06 · THE PHONE PAD (creator #lock-in): the engine carries the floating move stick (left half) and drag-look (right half); every action is the game's own see-through chip (scripts/ui-touch.js): FIRE, MELEE, JUMP, DODGE, DIVE, SPCL, MODE, WPN ◀ ▶, ❚❚ pause, ⋯ more (pause menu, change mech, ship orders, war table, drone cam, radio, TANK CONTROLS, MOVE · RESIZE BUTTONS). A thumb held on a chip and dragged keeps aiming (Mech Arena). TANK CONTROLS: stick turns + drives, STRAFE chips on the top corners (upright: mid-left/right), glass still looks up/down. Layout edits (place, size, shape) save per pilot per orientation in player.state.padLayout; tank in player.state.padTank. Upright phones get a TURN YOUR PHONE SIDEWAYS card with PLAY UPRIGHT ANYWAY and their own stacked layout. Chip sizes, offsets, 0.011 rad/px drag-aim and 2.6 rad/s tank turn are Savi's picks.
- 2026-12-06 (creator): Story aces now near-miss too: only aces, Story only, a scratch (0.15) like the pilot's own. Rate = a share of YOUR dodge rate: easy 0.5, normal 0.75, hard 1.0, every ace/extreme tier 1.0 (Savi's picks, arcade.yml story.evade.aceDodge). Ship field: within 60 m of the Arcadia your free dodge comes x1.0 frigate (no field), x1.25 island-ship (some field), x1.5 flying island (reality bends) (story.evade.shipField).
- 2026-12-12 (Savi, following the creator's existing finale and flight rules): THE ARREST used to count a second win at the exit and only grant GatoRobo there. The eighth named executive falling now pays the single clear and secret unlock before printing its Arrest password. The peaceful surrender and YOU WIN are the ending; no extra gate walk required. GodMechs fly back even between targets instead of being counted as lost below the deck.
- 2026-12-12 · Creator: SpaceTime Metro clear-code reward is the parts from these mechs **in their own size categories**, plus any pilot small arms, weapons and equipment, not a custom slot. This sets the reward for Metro; no change to DOOM's existing passwords or NG+.
- 2026-12-12 · Creator: BeetleBirdMan's free left hand carries Tibetan tingsha. No target switch: purify nearby allies, unshake and relieve stress/fatigue, invert for undead. Savi's picks for DOOM: ring on a Halo Guard press, even with the shield broken; 12 m, 8 s between rings. Stagger and daze clear, steady aim for 4 s, recover 20% EN; undead take 900 base damage, stagger 1.5 s and move at half speed for 4 s. Tenseiga's bell stays separate.

- 2026-12-12 · Creator supersedes single Thor: planets can field different versions of one deity. Jupiter keeps the storm; Mars also fields Thor. Savi’s Red Anvil carries a two-handed siege hammer with an 18 m Fault Ring. Shuffle oversubscribed pools rather than losing the seventh entry to the six-god cap.
- 2026-12-12 · Creator: instead of always displaying the chime hand, show on Halo Guard only. Pilot and mech share the instrument. Heal self and allies, hold every enemy 4d6 seconds, keep Sludge stun and undead damage. Savi’s picks: 20% max HP alongside EN, one shared roll per pulse, undead slowed for 4 s after release. Gallery F/RB previews both figures. Original synthesized paired tones, not the YouTube recording.

- 2026-12-12 · Creator: keep both when chart traditions overlap. Knight PDF pp. 87–88, 99, 101, 133: Ishtar now guards Venus and the Moon; Ea guards Neptune and the Moon. Lunar Thoth now pulls with the tide instead of duplicating Mercury’s pacification. Savi’s choices: Seven Mirrors, Tide Scribe and an existing ally-god chance for a lunar escort when elves ride out. Distinct variants share no unlock or kill state.
- 2026-12-12 · Creator: Face-Wearer (white armor, blue trim) is undead, even while disguised. Previously only its zombified spawns counted. Tingsha strips the mask while stopping it. Undead classification alone does not add a second Sludge life.
- 2026-12-12 · Creator: the white & blue first form is a real friendly, too. Any friendly suit can be a Face-Wearer's stolen shell. Replace the fixed disguise and permanent reveal-on-hit with stolen ranged fire outside 12 m, tear/leap/bite inside, then reclaim the SAME shell when outrun. Chimes still expose through the hold. Story: a downed crew is consumed; a wearer can take a defeated allied NPC's frame. Gods 1%. Savi's picks: 4% super/custom, 10% hangar, 20% escorts, 30% line, 35% SKS Bluejay. Bluejay is an NPC, not a new playable slot. Fictional Starling pulse rifle: creator's full-auto trigger tapped for 1–6 shots, held down up close. My tuning: 18 m continuous zone, 100 ms per pulse vs Hawk's 90, 35% relief roll on a face field.
- 2026-12-12 · Creator: ANY mech, not just allied shells. Face-Wearer draws from both sides including Aces, Rogue Gates, executive and Sunstar frames; in Story even an actual pilot shoot-down can give it that mode after failed revives. No changes to saves. My picks: keep existing tier odds, include named aces with escorts and bosses with customs; empty husks and unarmed scouts spit acid. No loose sludge, astral ghosts, remotes or other Wearers. Retired pilot remains legacy-only.
- 2026-12-12 · Creator: pirates used to be restricted to station bait and Pluto residents. Independent raid chance on every combat field except Survival: Arcade/Story (both controls), Quick, Arena waves, Warrant, Arrest and Pit custom/duel/spar. Never at a menu or staging area. Savi: 15% per field, 2 light junkers early then 2–3 mixed; orange tags, independent faction, Pit keeps its 32 cap. Arena can set visiting odds per stage. SOS bait and resident crews still have separate rolls.
- 2026-12-12 · Creator: pirate Rogue Gate was alone. Include JunkDog, SKS Ace, Aura Knight, EMP V and a lunar Sun Titan rebuild, plus a stolen sheriff frame. Savi: Hiker is the sixth; the personal Beetle, Djinn, Gato, Selene Custom and retired frame do not join that pirate deck. One captain replaces a raider on 35% of non-intro raids. Pluto resident Rogue boss picks from all seven. Playable Moon Titan is a proposal, not a new hangar pick.
- 2026-12-12 · Creator: fill Pluto and Earth, give Earth's Moon a proper deployment. Savi: six Pluto machines chosen by underworld traditions, five Earth frames and their Ashim from Knight PDF 38, 102–108, 133, 144–148. Persephone gets two distinct incarnations. Moon surface now fields its own rotating guard independent of the elves, not at random moons or in the core. All three keep the six-room cap and 1–3 escorts. Pluto’s locals can stand aside without locking floor hatches. The EDF still flies with the pilots.
- 2026-12-12 · Creator: felling another god is a feat; Pluto in particular should have some of the highest attack. Savi: new spawns get twice the former base hull with a floor of 20,000, +15% ordinary damage outside Pluto, Pluto individually 24,000–32,000 HP and 1,450–2,400 attack with stronger myth moves; Yama’s Judgment Club leads. Points track 5% of HP. Resistances, attack tells and the decision to avoid a guardian stand.
- 2026-12-12 · Creator: each GodMech’s story explains the stats; report separately on the chassis and its randomly assigned pilot in its Field Manual entry. The previously unrolled seats follow the Dec 9 premise: half onboard AI, otherwise usually human, any species. Savi’s tuning: 50/30/15/5% AI/Ace/Super Powered/Divine, 75% human among pilots. A living pilot brings out one story-linked quality by 6/10/15% in Story only. No hull change, no stacking, no reveal at the Sun, no crew in scrap or undead copies. No player unlock change.
- 2026-12-12 · Creator: GodMechs need Gallery entries of their own. Group the existing combat portraits into an indexed register by home world, with their Field Manual art, chassis and crew reports alongside the combat sprites. Keep planet-specific incarnations distinct. Savi: clear unreported kill PP on a fresh voyage when the bank resets too, so a previous run cannot inflate the first day’s report.

- 2026-12-12 · Story astrocartography (creator): advance from the Dec 9 2026 sky with voyage day, replacing the fixed circular epoch with inclined Kepler orbits (JPL approximate elements; Earth–Moon barycentre). Same Arcade scale curve and close-up vistas. Savi’s projection: next destination straight ahead by longitude; raise the ecliptic 20° and move congested discs vertically for visibility. One system at the Sun, one oversized Sun on Mercury. Saturn's ring plane centred under the hexagon; probe photos go with crew lines instead of wrapping whole worlds.
- 2026-12-12 · Giant close views: keep the distance chart, planet sizes and combat intact. Savi's visual pass: fine sideways Uranian rings, bright knots on Neptune's Adams ring, faint Jovian dust and spoke shadows on Saturn. Exaggerate widths and accelerate the motion inside the storm eyes while the outer hexagon stays legible. These are dramatic perspectives, not measured pole orientations.
- 2026-12-12 · Creator: replace the generic pin/flank/finish doctrine with individual duties. Bombardment can be the main job or a second one. Conflicting charts coexist, with distinct moves and tactics on each world. Savi: tie flight spacing and signature reach to each aspect; Jupiter Thor keeps 51 m and calls a 116 m storm while Mars closes with the siege hammer. New lunar crescent slows, Earth hearth repairs in three beats, Sun corona pulses after a warning. Retain other eight planet powers.
- 2026-12-12 · 65 → 95 simultaneous roster entries, not 95 forced encounters. Add 30 readings from 777 without deleting any. The same world draw limits, provocation, flight, crews and protection for Pluto’s attack ranking stand. Savi: each aspect gets its own job, movement band, myth move, study note and pilot focus. Sources and boundaries in the pantheons task.
- 2026-12-12 · Creator: before purchase show the actual Spoin cost on the merc slot, not just “Spoins”. Both difficulty menus show the 100 Spoin price per permanent extra slot. No price or purchase logic change.
- 2026-12-12 · Creator: replace first-mode training detour with PRESS START → Basic Training → mode select. Each A/Space advances one page, including controls → menu. B/H skips. Keep the menu replay and Arcade highlighted by default. No mode chosen, checkout proposed or run started by finishing training. Story's end-of-day hangar stays separate.
- 2026-12-12 · Savi's controller test for @chrismartin424 only. Keep the same base controls. In the cockpit tap R3 for the table, track restart or orders; hold it with ↑ ↓ for 5/6, ← → for strafe or X for the arena drone. Hangar R3 + ↑ ↓ ← → LB RB jump to cards 5–10. Pause: ← X → radio. No change to other pilots' shortcuts or saves.
- 2026-12-12 · Creator: final training page pairs each default key with its controller equivalent or alternative; Options opens Spawn’s own keyboard and pad settings. Formerly only forward/down swooped; reverse/up also dives and both work in hover and space. Accidental H must never send a pilot straight to hangar: repair and pause now ask too. H/Select or B cancels; a fresh Space/A or Yes confirms. Training skip is unchanged.
- 2026-12-12 · Creator: resume the GodMechs. Savi’s pick: 95 → 111 flight-capable entries from 777 Table I XXII / XXXV, with distinct silhouettes, attack patterns, pilot and frame reports. Same world encounter slots and pilot odds. Saturn Hecate marks a 10 m torch strike after 1.55 s; Moon Hecate keeps the crossroads. Details in todo/pantheons.md.
- 2026-12-12 · Creator: instead of fixed Xbox prompts, let each pilot cycle Xbox → Nintendo → PlayStation glyphs. Savi’s placement: Q / west face button on the last training page, or the pause row beneath Options. Only the printed prompts change; south still confirms, east backs out, and bindings stay in Spawn settings.
- 2026-12-12 · @chrismartin424 requested a Story checkout test. Instead of skipping checkout for all editors in dev, skip only for other editors. The normal Story purchase record takes priority. No save or purchase reset; no change in published play.
- 2026-12-12 · Creator wants players to choose how much to pay for Story. Fixed 500 Spoins → pay what you want in Spawn checkout, with 500 as both the minimum and initial price (Savi’s choice). No extra rewards or repeat charges; same one-time Story item, same ownership and saves. The Commander Tip Jar remains separate.
- 2026-12-12 · Creator reversed pay-what-you-want before publishing: Story is again fixed at 500 Spoins, once; Commander Tip Jar stays separate in the hangar. Existing Story pilots without a receipt get a free in-game pass on returning with a Story checkpoint, slot, clear or pilot training. Optional feedback invites a game-generated save code only, sent by the pilot via Spawn. No changes to platform receipts. Menu counts 37 pushes after v2038 including this one: Arcade 1.46, Story 1.24, Arena 1.77.
- 2026-12-12 · Creator addendum: instead of every PRESS START, automatically show Basic Training only on a pilot’s first Start. Remember opening it even on skip or disconnect. Respect earlier training records and returning pilots’ progress. Subsequent Starts open mode select with Arcade highlighted; Basic Training remains a manual replay.
- 2026-12-13 · Creator: main menu is only a screen, not a space to fly around in. Day/night photos of the same deck replace live scenery behind the front panels to cut Android drawing work. No pilot movement or Pit camera takeover while choosing; keep the Gallery 3D stand and desk. Builder tools remain separate.
- 2026-12-14 · Creator asked for classic Doom-style CPU savings on the laptop. Instead of all ordinary campaign squads hunting from spawn, each starts on standby with its room. My picks: 60 m approach by a pilot or rival, 120 m gun noise, a hit or a special interaction wakes the room permanently. If only sleepers remain, send the nearest room; last three hunt regardless. Still physical and counted, same exit rules. No hold on scripted encounters, runners, bosses, ship defence or arena waves. The deck also parks pilot movement, animation and combat between menu actions.
- 2026-12-14 · Creator clarified graphics, then opted in to room wake-ups too. Use Spawn’s own quality: Low does painted camera-facing cutouts of greenhouse, dish, coral, specimen tank, repair, EN and ammo. Medium ordinary geometry. High/Ultra textured and detailed builds. Former multi-object props become single shapes with the same physics across tiers. No separate selector. Preserve directional combat sprites and the 3D flight space.
- 2026-12-14 · Creator: Low should read like an entirely illustrated game including water, ground and buildings. World pixel raster, cheap fixed sea, perspective deck tiles over shared box collisions, facades and simpler solid ark towers. Keep stairs, open interiors and flight paths intact. Arcade planet T.h.R.E.A.T. office for field arrests: sign range 45 → 60 m, height 5 → 6.5, ring raised 10 cm (my picks); no change to trigger or Pluto stairs.

2026-12-14 · Creator: Low uses pre-rendered imagery across the game, including the crew and finale. Instead of the same photo on all settings, the menu on Low composites the three original crew rigs as four-column sprite strips over the clean day/night shots (trees, grass, dome, water and deck included). On Medium and up use the locked deck camera where the deck exists; retain the still fallback off-deck. Pilot movement stays locked regardless. My pick: walk cycles .76 s; keep Norich standing. All tiers share targeting, action, flight, floor heights, doors and collision.
2026-12-14 · Creator: Gallery radio stays pinned top left instead of a timed centre popup. Start expands the controls, as does clicking the song. Field Manual retains its popup. My pick: 21 nearby thumbnails instead of requesting the entire roster on entry.
2026-12-14 · Creator spotted stationary Norich and flat sideways walking on Low. Replaced the idle pose with Norich's own walk in six phases. All three now turn, approach and recede on distinct paths; nearer feet draw lower and larger. My picks: 8–10.2 s round trips, .61 to 1.33 scale. Medium/high retain the live crew.
2026-12-14 · Low only: bake the gallery stand, pilots and poses at 12 headings (my pick), preserve rotation and controls; separate solo angles for the story catapult. Stage round props use a shared ink sheet, nine worlds use orbit portraits and Glob attacks use crossed silhouettes. Other tiers keep moving geometry. Collision and alert logic independent of device.
2026-12-14 · Creator: Gallery compact/full radio choice, not both at once. Start/P or the song opens the side codec; COMPACT or Start/P folds it including any open list. Keep the choice between cards; music is uninterrupted.
2026-12-14 · Creator wants shared randomized crew on title, replacing Low's repeating tracks. Room picks a new stop and rest once per leg, model and projected walk strip use that timestamp; my pick: 30–100% of their old pause. Owner title reads the task list without opening combat dossiers.

- 2026-12-14 · Creator: stop combat while the new stage draws. Replace the 3.5s first-map timer with deliberate squad deployment after layout, Space/A or tap; subsequent waves stay timed. My pick: include command rooms in standby and alert within 120 m of Arcadia so escorts encounter squads without all rooms hunting at launch.

- 2026-12-14 · Creator: wait for the slowest computer or its departure. New map, after both scenery and unit placement: each participating computer acknowledges visible briefing frames and each pilot confirms Ready. No timeout, live stage roster, not a guarantee all texture downloads finished.
- 2026-12-14 · Creator: hybrid laptop taps could permanently trigger phone controls. Pause layout cycles AUTO (primary pointer), PC (no touch stick or chips), MOBILE (touch pad); same game and keyboard/controller bindings. Coarse screens keep a route back from PC.
- 2026-12-14 · Creator: apply work-saving changes that preserve play and art to all tiers; reserve detail tradeoffs for Low. Cache static loadout recipes by frame/form/mode and slot, not player state. Low alone reuses the cockpit behind a full pause for up to 500ms (my pick), keeping controls live.

- 2026-12-14 · Creator wants reusable system references. Start with [the core atlas](docs/core/README.md) for ownership, reverse references and checks. Update affected pages when changing contracts; verify against current source.
- 2026-12-15 · Creator: carry selected Low art across tiers because they like the floors, drops and cities. Instead of plain Medium panels and blocks or front/back-only labels on High, use painted deck plates, window panels and four-sided pickup skins with lid symbols on Medium through Ultra. Low keeps its cards. No movement, collision or collection rule changes.
- 2026-12-15 · Creator: on High/Ultra restore water effects. Two wind directions, rim light and foam for seas, lakes and floods; fine ripples on Ultra. Under the Uranus storm decks, the former metal field gets this water look on High/Ultra only, with identical fall and collision rules.
- 2026-12-15 · Creator: 2D tokens instead of quality-selected 3D crates by default. Pause → Pickups swaps personal skins; the 2D health symbol alone becomes a wrench over a gear over a crystal. Actual trigger, reward and lifespan unchanged.
- 2026-12-15 · Creator: optional early caching, never a join gate. Per-pilot Warm Cache defaults off. From pause or first briefing, request likely combat assets early at each stage. No implication of a completed download. Ready remains separate and mandatory for framed pilots present at first launch.
- 2026-12-15 · Creator wants a smooth stop after stick release. Replace neutral Mach coast → instant hard brake with immediate graduated decay based on speed, longer in air. Keep reverse, partial steering, coin launches, track and pounce. My tuning in player.yml.
- 2026-12-15 · Creator: replace bare Field Manual page and column shorthand with shared book citations readers can look up. Savi: per-entry PDF and print locators, plus a final Bibliography entry. Keep the fleet’s inventions distinct from Knight and Crowley.
- 2026-12-15 · Creator: follow the authors’ references and show other books with parallel accounts. Separate their explicit credits from comparisons in the Bibliography. Compare spheres rather than attributing a fleet posting to an older book.
- 2026-12-15 · Creator: make Story passwords shorter without losing breadth or any legacy version. Savi: compact Story/Arcade checkpoint export only when smaller and reversible, read v2–9 including both v7 forms and leave existing saves intact. Keep the shared ending/NG+ handoff and Records formats unchanged. Preserve pasted codes beyond the old 400-character preview.
- 2026-12-15 · Creator: test at least one flight per distinct mech plus random password cases. Found and corrected: Pause hid the Yes/No prompt; planted Gate 2 drills survived the stage; re-entering a code for the active leg while solo skipped restoration. Fresh password loads now rebuild even the same leg and hold for Ready. See the flight log in the core references.
- 2026-12-15 · Creator: Story now earns a Custom Bonus automatically at level 5 or above in every MECH slot (HP, EN, armor, mobility, weapons). PILOT drills/skills never count. No password changes. Savi's picks: one signature per frame, Gate shifts its effect with its form, no extra cost, stacking or saved flag. GatoRobo's Nine Lives gives +25% damage below half HP. Existing training levels unlock it retroactively; new purchases travel at the next normal checkpoint.
- 2026-12-15 · Creator: song control at top middle left of Story hangar. Reuse Arcadia radio and the same playlist, previous, stop/play, next, song pick. On phones the strip follows the day header in the scroll.
- 2026-12-15 · Creator: small mechs should not collapse roofs. Replace the universal fall impact and fallback 3 m eye with chart weight on Command city buildings only. Savi picks: SMALL 0, REAL ¼, MEDIUM 1, SUPER 1½ × former normal pressure; last descent sets impact. One pressure tick/sec, no second immediate tick on landing. Weapon damage, enemy stomps and Action remain distinct.
- 2026-12-15 · Creator: release art when leaving menus/gallery/manual. Shelf-only thumbnail tiles, clear generated dossiers, disconnected controller targets and markup at exit; selected artwork unchanged. Test fixes: separate log on place switches, no track wave counter; home in Command cannot skip the final SunStar restorations.
- 2026-12-15 · Trial repairs: bonus Story restores the destination from the saved stage, not the base-route-only name. No changes to the password format or slot text. Schematics stand alone, wave countdown agrees with break, and pilot notes stay out of the card controls.
- 2026-12-16 · Chris: record each pilot's furthest deployed wave/stage by mode even on disconnect, not just end reports. Separate Story voyage day, pilot, test flag, difficulty and Command context. Never seed ambiguous old reports. No checkpoint or password format change.
- 2026-12-16 · Chris: two allies and speed first for all three ships. Savi's picks: island / island-ship / frigate 24/27/30 m/s instead of 6, Full Ahead ×1.4, Advance eases into a regroup when everyone falls behind; Bluejay & GM-Leo fly cover. Show Teleport to Friend from mode selection for both campaigns, same room, Story still requires Story access.

2026-12-16 · Creator gift for @racalvin: instead of individual purchases, account-bound Pilot Pass opens Story, four locked frames, Arena, side routes and seven solo merc seats. No editor privileges, receipt, tip, or transferable checkpoint unlock.
