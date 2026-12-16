import { campaignReach } from "./lib/pilot-reach.js";
import {checkpointVoyage} from "./lib/voyage-route.js";
import {sea,scenery,facade} from "./lib/painted-stage.js";
import {deckProp,supply} from "./lib/deck-props.js";
import { post, soundRooms } from "./lib/room-alarm.js";
import { RAID, raidCrew, markRaider } from "./lib/raiders.js";
import { shellSpec } from "./lib/face-shell.js";
import { loreLine, choicesFor } from "./lib/sky-lore.js";
import { orbit, plateSpecs, globeAxis, skySpecs, gateSpecs, gateScale, SKY as SKYMAP } from "./lib/skymap.js";
import { animate } from "builtin/tween";
// ARCADE's referee, the whole of it. places/arcade/sim.js is its door: this file arrives when a pilot stands in the arcade place, not at the front door (Savi 2026-12-03, lightweight pass).
import { referee as pauseRef } from "./lib/pause.js";
import { encodeRun, encodeSave, frameKey } from "./lib/runcode.js";
// ARCADE's referee (creator 2026-11-23): the campaign ladder, Neptune to the Moon, Doom-style.
// Each planet: warp gate → space → planet → space → warp gate. Neptune: planet → space → gate. Earth: space → space → the Moon.
// Space is a floating ground battlefield, stars above and below. Every stage is a generated dungeon of big rooms with
// several paths; later stages grow more rooms, Mars stays a straight run. One secret per stage. The exit gate lights once
// every hostile mech is down; any pilot stepping through it takes the squad on.
import AR from "./lib/data/arcade.yml";
import { blackHand } from "./lib/glob-anatomy.js";
import ENEMIES from "./lib/data/enemies.yml";
import { slotsOf, MERC_NAME } from "./lib/merc.js";
import PSPR from "./lib/data/psprites.yml"; // the shadow wingmate wears its pilot's mech
import RULES from "./lib/data/rules.yml";
import { clog } from "./lib/clog.js";
import { arkFloors } from "./lib/pluto-ark.js";
import { hatchSpec, ceoTick as ceoTick0 } from "./lib/ceo.js"; // THE ARREST's boardroom: hatches, backup, remotes, the executives' tricks (creator 2026-12-07)
import { patchBits as patchBits0 } from "./lib/citybit.js"; // the dock crew rebuilds broken habitats (creator 2026-12-09)
import { legsOf } from "./lib/arena-gate.js"; // a pilot's cleared stretches: side routes open from them (creator 2026-12-09)
import { unlockAny } from "./lib/unlock-any.js"; // GatoRobo's secret unlock (creator 2026-12-04)
import { sized, rollSize, aced, rollAce } from "./lib/sized.js";
import { spawnDrops as spawnDrops0 } from "./lib/drops.js";
import { cruise, cmdSetup, cmdTick as cmdTick0, shipGuns as shipGuns0 } from "./lib/command.js";
import { makeQ, qctx, drain, floorFirst, nowMs } from "./lib/buildq.js"; // the build queue: every spawn/destroy this file makes is landed a time-sliced few per tick
import { econTick as econTick0, duelTick as duelTick0, earn as earn0, dockBuy as dockBuy0, DOCK_PRICES } from "./lib/arcade-econ.js"; // finite resources + the sky duel (creator 2026-11-26) // COMMAND MODE: the Arcadia escort (creator 2026-11-26)
// no `cadence` export: the sim is called every tick so the build queue lands fast; the referee itself (logic) still runs every 250 ms, gated in tick()
const RAW = (f) => (c, ...a) => f(c.raw ?? c, ...a); // helpers that reach engine builtins (tween, combat) get the engine's own ctx, not the queueing one
const shipGuns = RAW(shipGuns0), CORE_GUN = { t: 0, fire: 0 }, AMMO_DONE = new Map();
const ceoTick = RAW(ceoTick0), spawnDrops = RAW(spawnDrops0), cmdTick = RAW(cmdTick0), econTick = RAW(econTick0), duelTick = RAW(duelTick0), earn = RAW(earn0), dockBuy = RAW(dockBuy0);

const LADDER = [];
let DIFF = AR.difficulty?.[1] ?? {}; // the run's difficulty row (creator 2026-11-24): foe hp, foe count, the Arcadia that docks at each exit
const diffOf = (id) => AR.difficulty?.find((d) => d.id === id) ?? AR.difficulty?.[1] ?? {};
const ROUTE = [...AR.route, ...(AR.bonus ?? []).map((P) => ({ ...P, bonus: true }))]; // BONUS ROUND (creator 2026-12-01): Venus and Mercury after the ending, a parallel run a Continue opens
ROUTE.forEach((P, pi) => P.stages.forEach((kind, si) => LADDER.push({ pi, planet: P.planet, kind, si, last: si === P.stages.length - 1, bonus: !!P.bonus })));
const MARS_AT = Math.max(1, LADDER.findIndex((l) => l.planet === "mars")); // the ladder rung where Mars starts: ace ranks and squad sizes peak here (creator 2026-12-09)
const MAIN_END = LADDER.findIndex((L) => L.bonus) > 0 ? LADDER.findIndex((L) => L.bonus) - 1 : LADDER.length - 1; // the healing ending; past it, the bonus legs
const NAME = { neptune: "NEPTUNE", uranus: "URANUS", saturn: "SATURN", jupiter: "JUPITER", mars: "MARS", earth: "EARTH", venus: "VENUS", mercury: "MERCURY", sun: "THE SUN" };
const GLOBE = { neptune: "#3b5bd6", uranus: "#9fe3e8", saturn: "#e3c890", jupiter: "#d9a06a", mars: "#c1440e", earth: "#2a6fd0", venus: "#e8c87a", mercury: "#8a8580", sun: "#ffb030" };
const GLOBE_TEX = { // photoreal planet maps, equirectangular (creator 2026-11-27: "give the planets more photo realism")
  neptune: "/cdn/value.1cf24299dec11a51e81a51f8648ce9602e418152feb27994a5df5836375f8ccc.png", uranus: "/cdn/value.5f6b93a302309ce91ee7d0b289fc928b8c3642ed5ee6e28402ae9550023517ad.png",
  saturn: "/cdn/value.206408844da1db23716f9b264e9d168a3da18255e3042be16868fb42bc71fc58.png", jupiter: "/cdn/value.edd125dfa9775cd9fdf27ed581a921613993e7abb21220e28bfe5a23bbc1ed08.png",
  mars: "/cdn/value.6958e17497c52b46dc056e28ca9f8c4f2dbfe11eef245e94d008c888ba5fc514.png", earth: "/cdn/value.645075c196715701283154e07cc5b1de95c3be015fa3214215ed6db132774d37.png",
  venus: "/cdn/value.e7946bf5a5e206fd71d0e3d4227603bcfa36873a5bcb7b2cf6f08a1d8f55944e.png", mercury: "/cdn/value.052177d1e3e968fe468ab2e021467c7c211b6fc09a9d8a1815b674b2d56f895f.png" };
const RING_TEX = SKYMAP.giants.saturn.map; // distant Saturn

// what each stage type is made of (colours and dressing my picks)
// INDOOR missions (creator 2026-12-08: "my ship should not be inside of another ship or space station ... treat them all as the ship is outside of the map"): the Arcadia waits docked outside the hull, the exit is an airlock porthole
const arrivalStage = (run) => !run.mode && run.si === 0 && run.kind !== "moon" && !INDOOR(run.type) && !/^planet-|^moon|^capital/.test(run.type ?? "") && !!GLOBE_TEX[run.planet] && !["earth", "sun", "neptune"].includes(run.planet); // first stage past a gate, outdoors (Neptune is where the voyage starts: no gate behind it)
const INDOOR = (t) => t === "derelict" || t === "station-inside" || t === "enemy-ship" || t === "capital-core";
const T = {
  "asteroid-field": { label: "ASTEROID FIELD", floor: "#4a4038", trim: "#e07b39", cover: "rock", rocks: 46 },
  "open-space": { label: "OPEN SPACE", floor: "#1b2740", trim: "#3ad0ff", cover: "pillar", rocks: 8 },
  "giant-asteroid": { label: "ON A GIANT ASTEROID", floor: "#5e4f42", trim: "#e09a4a", cover: "rock", rocks: 16, bigRock: true },
  "station-outside": { label: "SPACE STATION · OUTER HULL", floor: "#7d8696", trim: "#ffcc33", cover: "crate", rocks: 4, hulk: true },
  "station-inside": { label: "ABANDONED STATION · NO SIGNAL", floor: "#353d4c", trim: "#46e0d0", cover: "crate", rocks: 0, walls: true },
  "derelict": { label: "ABANDONED SPACECRAFT · NO SIGNAL", floor: "#23281f", trim: "#7dff5a", cover: "crate", rocks: 2, walls: true, hull: true },
  "enemy-ship": { label: "ABOARD AN ENEMY SHIP", floor: "#3a2124", trim: "#ff3a2a", cover: "turret", rocks: 4, hull: true },
  "capital-hull": { label: "CAPITAL SHIP · OUTER HULL · BREACH IT", floor: "#5d636e", trim: "#ff5a3a", cover: "turret", rocks: 6, hulk: true, linear: true, rooms: AR.story?.capital?.hullRooms ?? 7 }, // the capital ship's hull, a long run to the breach (creator 2026-11-27)
  "capital-core": { label: "CAPITAL SHIP · ENGINE ROOM · TO THE REACTOR", floor: "#2e2228", trim: "#ff3a2a", cover: "crate", rocks: 0, walls: true, hull: true, engine: true, /* inside the ship, down in the engines: roofed, no stars (creator 2026-11-28) */ linear: true, rooms: AR.story?.capital?.coreRooms ?? 9 },
  "pluto-hex": { label: "PLUTO · THE ONION CITY · SIX FLOORS, SIX BUBBLES", floor: "#4a4650", trim: "#ffd84a", cover: "crate", hexCity: true }, // the Arrest (creator 2026-11-30): a mile-wide hexagon city under Pluto's ice, six nested domes, each a tier above the last
  "moon": { colony: true, label: "MOON", floor: "#7f7d80", trim: "#bcd8ff", cover: "rock", rocks: 12, ground: { color: "#6f6e72", y: -0.5, solid: true } }, // a moon is solid ground, no void to fall into (creator 2026-12-04: "all moons")
  "planet-earth": { label: "EARTH · FARMS, COMMUNES AND BUNKERS", floor: "#8a8f78", trim: "#4aa8ff", cover: "crate", rocks: 6, ground: { color: "#4f7a3a", y: -0.5, solid: true }, terraformed: true, daySky: "earth" }, // Earth's surface (creator 2026-12-01): blue cloudy sky, fast sunrise and sunset
  "earth-orbit": { label: "EARTH ORBIT · THE JUNK BELT", floor: "#4b4f57", trim: "#ff9a30", cover: "junk", rocks: 10, junk: true },
  "planet-neptune": { label: "NEPTUNE · SCIENCE BASE ON THE OCEAN", floor: "#c9d2de", trim: "#3a7bff", cover: "crate", ground: { color: "#1d3f8f", y: -3, water: true } },
  "planet-uranus": { label: "URANUS · STORM BUNKERS", floor: "#8fb7c4", trim: "#d9ffff", cover: "ice", ground: { color: "#4d7f8a", y: -45 }, storm: 1 },
  "planet-saturn": { label: "SATURN · THE CITY IN THE RINGS", floor: "#c9b07a", trim: "#ffd84a", cover: "pillar", rocks: 40, ringCity: true },
  "planet-jupiter": { label: "JUPITER · FLYING PLATFORMS OVER THE STORM", floor: "#9a5f3a", trim: "#ff9a4a", cover: "crate", ground: { color: "#7a4a2c", y: -1.6, solid: true, storm: true }, storm: 1, islands: true },
  "planet-venus": { label: "VENUS · CLOUD TEMPLES OF THE INNER SELF", floor: "#ecd6cc", trim: "#ff8ad0", cover: "pillar", ground: { color: "#e6c27a", y: -1.6, solid: true }, islands: true, venusClouds: true, daySky: "venus" }, // the bonus round (creator 2026-12-01): cutting-edge work on the self, the feminine aspects of society extra plus
  "planet-sun": { label: "THE SUN · THE SUNSTAR PLATFORM", floor: "#d8a24a", trim: "#ffd84a", cover: "pillar", ground: { color: "#ff7a1a", y: -1.6, solid: true }, bigSun: true, sunPlate: true }, // THE SUN (creator 2026-12-01): a strange platform at the edge of the fusion pull that drinks the radiation
  "planet-mercury": { colony: true, label: "MERCURY · THE TERMINATOR LABS", floor: "#c4c8d0", trim: "#7fdcff", cover: "crate", rocks: 14, ground: { color: "#6e6a66", y: -0.5, solid: true }, bigSun: true, daySky: "mercury" }, // highly advanced and incredibly kind, waiting on the next tech (creator 2026-12-01)
  "planet-mars": { colony: true, label: "MARS · THE GREENING PLAIN", floor: "#9c3b1e", trim: "#ffb070", cover: "rock", ground: { color: "#6e4a2a", y: -0.5, solid: true }, terraformed: true },
  "moon-finale": { label: "THE MOON · ROAD TO THE ELVEN CITY", floor: "#8d8d92", trim: "#bcd8ff", cover: "rock", ground: { color: "#77767a", y: -0.5, solid: true }, city: true },
  "moon-core": { label: AR.finale?.label ?? "THE MOON'S CORE", floor: "#8b8a8e", trim: "#5affe0", cover: "rock", ground: { color: "#6f6e73", y: -0.5, solid: true }, core: true }, // the last push: guard the Arcadia to THE GLOB (creator 2026-11-26)
};
const RAIN = `fx follow=player
pop rain n=?low:300|mobile:500|1800 on=box(30,18,30).c(14) wrap=30;18;30 life=99 v=<7,-42,3> size=.05 col=<.75,.9,1> a=.45 r=sprite(ember,alpha,velocity,.03)`;
const STORM_FLOOR = `fx
pop churn n=?low:54|mobile:90|260 on=box(%w|300,1,%d|300) life=4..8 v=sdir()*(1..3) size=6..14 tint=<.55,.32,.18>..<.85,.55,.3> acc=curl(.3) col=$tint a=0>.55:.5>.7:.5>0 sz=$size*(.7>1.3) rot=spin(.1) r=sprite(smoke-puff,alpha)
pop arcs rate=?mobile:2|5 on=box(%w|300,0,%d|300) life=.15..0.3 size=.3 col=hdr(3,3.5,5) a=1>0 r=sprite(ember,add,axis,6,0,axis=<0,1,0>)`;
const BOLT = `fx
pop bolt burst=3 life=.18..0.3 on=disc(1.5) size=1.4 col=hdr(5,5.5,7) a=1>0 r=sprite(ember,add,axis,110,0,axis=<0,1,0>)
pop flash burst=1 life=.35 fl=1>0 r=light(<.8,.9,1>,$fl*900,160)`;
// each planet's people build to what their world throws at them: a military base's walls, towers and gatehouses,
// a temple's axis and sanctum, and the airlocks and pressure domes space demands (shapes and colours my picks)
const CULT = {
  neptune: { stone: "#c9d2de", glow: "#3a7bff", temple: "colonnade" }, // sea-temple on pontoons: a ring of columns, the trident pylon
  uranus: { stone: "#6f8f99", glow: "#d9ffff", temple: "dome" },      // storm bunkers: low heavy domes, lightning rods everywhere
  saturn: { stone: "#c9b07a", glow: "#ffd84a", temple: "ziggurat" },  // stepped rings of the harvest god
  jupiter: { stone: "#b07a52", glow: "#ff9a4a", temple: "hall" },     // pillared halls on anchored flying platforms
  mars: { stone: "#8a3518", glow: "#ffb070", temple: "pyramid" },     // the war god's fortress-pyramid
  earth: { stone: "#9aa3b0", glow: "#7dff5a", temple: "spire" },      // the last orbital chapels, overrun
};
function architect(put, ctx, run, Th, role, p, S, D) {
  const C = CULT[run.planet] ?? CULT.earth, h = S / 2, STONE = { color: C.stone, roughness: 0.85, metalness: 0.15 }, GLOW = { color: C.glow, emissive: C.glow, emissiveIntensity: 2.2 };
  const B = (x, y, z, w, hh, d, mat, extra) => put({ feetPosition: { x: p.x + x, y, z: p.z + z }, primitive: { kind: "box", width: w, height: hh, depth: d }, material: mat, physics: "static", castShadow: true, ...extra });
  // airlock gatehouses on every doorway: two pylons, a lintel, a light strip (space demands a seal)
  for (const [side, on] of Object.entries(D)) { if (!on) continue; const ns = side === "n" || side === "s", o = side === "n" || side === "w" ? -h : h;
    for (const sd of [-1, 1]) B(ns ? sd * 12 : o, 0, ns ? o : sd * 12, 3, 13, 3, STONE);
    B(ns ? 0 : o, 13, ns ? o : 0, ns ? 27 : 3, 2.2, ns ? 3 : 27, STONE, { physics: "none" }); B(ns ? 0 : o, 12.6, ns ? o : 0, ns ? 20 : 3.2, 0.4, ns ? 3.2 : 20, GLOW, { physics: "none", castShadow: false }); }
  if (role === "bastion") { // a military post: watchtowers on two corners, a sandbagged firing line across the middle
    for (const [cx, cz] of [[-h + 5, -h + 5], [h - 5, h - 5]]) { B(cx, 0, cz, 5, 16, 5, STONE); B(cx, 16, cz, 7, 1, 7, STONE); put({ feetPosition: { x: p.x + cx, y: 18, z: p.z + cz }, light: { kind: "point", color: C.glow, intensity: 4, distance: 45 } }); B(cx, 17, cz, 1.2, 1.2, 1.2, GLOW, { physics: "none" }); }
    for (let q = -2; q <= 2; q++) if (q) B(q * 7, 0, 4 * (q % 2 ? 1 : -1), 5.5, 2.4, 2, { color: "#5a4c3a", roughness: 1 });
  } else if (role === "court") { // a courtyard: a pressure dome or a column ring around a cistern
    for (let q = 0; q < 8; q++) { const a = q / 8 * 6.283; put({ feetPosition: { x: p.x + Math.cos(a) * 15, y: 0, z: p.z + Math.sin(a) * 15 }, primitive: { kind: "cylinder", radiusTop: 1.1, radiusBottom: 1.4, height: 10 }, material: STONE, physics: "static", castShadow: true }); }
    put({ feetPosition: { x: p.x, y: 0, z: p.z }, primitive: { kind: "cylinder", radiusTop: 4, radiusBottom: 4.5, height: 1.2 }, material: STONE, physics: "static" });
    put({ feetPosition: { x: p.x, y: 1.2, z: p.z }, primitive: { kind: "cylinder", radiusTop: 3.6, radiusBottom: 3.6, height: 0.08 }, material: GLOW });
  } else if (role === "vault") { // a sealed store: a squat blockhouse with a lit door
    B(0, 0, 0, 12, 6, 9, STONE); B(0, 1.5, 4.6, 3, 3, 0.3, GLOW, { physics: "none" });
  } else if (role === "landing") { // the drop pad: a ringed landing circle and two beacon masts
    put({ feetPosition: { x: p.x, y: 0, z: p.z + 6 }, primitive: { kind: "cylinder", radiusTop: 10.2, radiusBottom: 10.2, height: 0.04, radialSegments: 48 }, material: GLOW }); put({ feetPosition: { x: p.x, y: 0, z: p.z + 6 }, primitive: { kind: "cylinder", radiusTop: 9, radiusBottom: 9, height: 0.06, radialSegments: 48 }, material: { color: Th.floor, roughness: 0.9 } });
    for (const sd of [-1, 1]) { B(sd * 16, 0, 14, 1.2, 9, 1.2, STONE); B(sd * 16, 9, 14, 1.6, 1.6, 1.6, GLOW, { physics: "none" }); }
  } else if (role === "sanctum") { // the temple at the end of the axis: a column avenue to the gate, the shrine behind it
    for (let z = 18; z >= -6; z -= 8) for (const sd of [-1, 1]) put({ feetPosition: { x: p.x + sd * 11, y: 0, z: p.z + z }, primitive: { kind: "cylinder", radiusTop: 1, radiusBottom: 1.3, height: 11 }, material: STONE, physics: "static", castShadow: true });
    const tz = -h + 12, t = C.temple;
    if (t === "ziggurat") for (let q = 0; q < 4; q++) B(0, q * 4, tz, 24 - q * 5, 4, 16 - q * 3, q === 3 ? GLOW : STONE);
    else if (t === "pyramid") put({ feetPosition: { x: p.x, y: 0, z: p.z + tz }, rotation: { yaw: 45 }, primitive: { kind: "cone", radius: 15, height: 20, radialSegments: 4 }, material: STONE, physics: "static", castShadow: true });
    else if (t === "dome") { put({ feetPosition: { x: p.x, y: -12, z: p.z + tz }, primitive: { kind: "sphere", radius: 12 }, material: STONE, physics: "static", castShadow: true }); for (const sd of [-1, 0, 1]) B(sd * 6, 4, tz, 0.4, 16, 0.4, GLOW, { physics: "none" }); }
    else if (t === "hall") { for (const sx of [-8, 8]) for (const sz of [-5, 5]) B(sx, 0, tz + sz, 2, 14, 2, STONE); B(0, 14, tz, 20, 1.5, 14, STONE); B(0, 0, tz - 5, 18, 10, 1.5, STONE); }
    else if (t === "colonnade") { for (let q = 0; q < 10; q++) { const a = Math.PI + q / 9 * Math.PI; put({ feetPosition: { x: p.x + Math.cos(a) * 12, y: 0, z: p.z + tz + Math.sin(a) * 6 }, primitive: { kind: "cylinder", radiusTop: 0.9, radiusBottom: 1.1, height: 12 }, material: STONE, physics: "static" }); } B(0, 0, tz - 3, 2, 18, 2, STONE); for (const sd of [-1, 0, 1]) B(sd * 2.5, 18, tz - 3, 0.6, 5 - Math.abs(sd) * 1.5, 0.6, GLOW, { physics: "none" }); }
    else { for (let q = 0; q < 3; q++) put({ feetPosition: { x: p.x + (q - 1) * 9, y: 0, z: p.z + tz }, primitive: { kind: "cone", radius: 3, height: 20 + (q === 1 ? 10 : 0), radialSegments: 8 }, material: STONE, physics: "static" }); }
    put({ feetPosition: { x: p.x, y: 6, z: p.z + tz + 8 }, light: { kind: "point", color: C.glow, intensity: 5, distance: 50 } });
  }
}
const RINGS = `fx
pop ice n=?low:280|mobile:400|1400 on=box(%w|500,5,%d|500) life=99999 size=.6..4 spin=-.3..0.3 tint=<.85,.8,.7>..<1,.97,.9> col=$tint a=1 sz=$size rot=$age*$spin r=sprite(chip,alpha)
pop dust n=?low:36|mobile:60|200 on=box(%w|500,3,%d|500) life=99999 size=20..50 col=<.9,.8,.6> a=.12 r=sprite(smoke-puff,alpha)`;
const STARS = `fx follow=camera
local
pop stars n=?mobile:600|1600 on=sphere(420) life=99999 size=.7..2.2 tw=.5..1.4 col=<.9,.94,1.1>*$tw a=.9 sz=$size r=sprite(soft-disc,add)`;
const JUNK = `fx
pop junk n=?low:104|mobile:160|450 on=box(%w|300,60,%d|300) life=99999 size=.4..2.6 spin=-.5..0.5 tint=<.5,.5,.55>..<.8,.7,.6> v=sdir()*(.05..0.3) col=$tint a=1 sz=$size rot=$age*$spin r=sprite(chip,alpha)`;

const VENUS_CLOUDS = `fx
pop deck n=?low:45|mobile:60|180 on=box(%w|300,2,%d|300) life=99999 size=30..70 col=<1,.86,.55>..<1,.75,.6> a=.35 sz=$size rot=spin(.02) r=sprite(smoke-puff,alpha)`;
// SURFACE SKIES (creator 2026-12-01): a planet surface with air gets a real sky, random clouds and a fast day: lingering sunrises and sunsets; every other stage keeps the black of space
const SPACE_SKY = { sky: { kind: "color", color: "#000003" }, stars: { density: 0.46, enabled: true, milkyWay: 0.7, brightness: 1.35 }, /* true black past the air (creator 2026-12-01: "darker to show space outside of earth") */ clouds: { enabled: false }, fog: { kind: "linear", near: 20000, far: 40000, color: "#000003" } }; // no haze in space: the moon and the gate read clean
const DAY_SKY = { // Savi's picks: a 4 minute day, the bands slow the dawn and dusk to savour them
  earth: { clouds: [0.25, 0.7], fog: { kind: "linear", near: 500, far: 2600, color: "#a9c7e8" }, periodMs: 240000 },
  venus: { clouds: [0.45, 0.85], fog: { kind: "linear", near: 300, far: 1800, color: "#b8cce8" }, periodMs: 300000 }, // creator 2026-12-01: the bonus surfaces are blue with random clouds
  mercury: { clouds: [0.1, 0.6], fog: { kind: "linear", near: 450, far: 2400, color: "#a8c4ec" }, periodMs: 200000 }, // a quick day: mercury's sun races
};
function stageSky(ctx, key) {
  const A = ctx.place.atmosphere, D = DAY_SKY[key];
  if (!D) { if (A.cycle) delete A.cycle; A.sky = SPACE_SKY.sky; A.stars = SPACE_SKY.stars; A.clouds = SPACE_SKY.clouds; A.fog = SPACE_SKY.fog; A.timeOfDay = 0.5; return; }
  const dens = D.clouds[0] + ctx.random() * (D.clouds[1] - D.clouds[0]);
  A.sky = { kind: "realistic", model: "hosek" }; A.stars = { density: 0.46, enabled: true, milkyWay: 0.4 };
  A.clouds = { enabled: true, density: dens, speed: 0.6 + ctx.random() * 0.8 }; A.fog = D.fog;
  A.cycle = { periodMs: D.periodMs, epoch: ctx.now() - D.periodMs * ((5 + ctx.random() * 3) / 24) }; // you drop in around dawn; plain cycle (a banded one drew a black sky at 15:00 in a test, Savi 2026-12-01)
}
const pick = (ctx, a) => a[Math.floor(ctx.random() * a.length)];
// SIDE ROUTES (creator 2026-12-09): locked till a pilot here cleared this planet's stretch or owns the Route Pass; open, each miss adds pity
const RT = AR.routes ?? {};
export function routeOpen(st, planet) { return !!(st?.pilotGift || st?.purchases?.[RT.buy] || legsOf(st ?? {})[planet]); }
function routeRoll(ctx, planet, key, base) {
  if (base <= 0) return false;
  if (!ctx.place.players.some((p) => routeOpen(p.state, planet))) { ROUTE_LOCKED = planet; return false; }
  const s = ctx.place.state, P = { ...(s.arcPity ?? {}) }, k = planet + ":" + key, hit = ctx.random() < base + (P[k] ?? 0);
  P[k] = hit ? 0 : +((P[k] ?? 0) + (RT.pity ?? 0.12)).toFixed(2); s.arcPity = P; return hit;
}
let ROUTE_LOCKED = null;
function rollType(ctx, L) {
  const P = ROUTE[L.pi];
  if (L.kind === "planet") return "planet-" + P.planet;
  if (L.kind === "moon") return "moon-finale";
  if (L.kind === "core") return "moon-core";
  if (P.planet === "earth") return "earth-orbit"; // Earth's orbit is junk, zombies, debris as the room edges (creator)
  if (P.planet !== "neptune" && routeRoll(ctx, P.planet, "derelict", AR.derelictChance ?? 0)) return "derelict"; // the Abandoned Spacecraft: zombies before anyone knows the word (creator 2026-11-23)
  if (routeRoll(ctx, P.planet, "moon", P.moonChance ?? 0)) return "moon";
  const W = Object.entries(AR.spaceTypes), sum = W.reduce((a, [, w]) => a + w, 0); let r = ctx.random() * sum;
  for (const [k, w] of W) if ((r -= w) < 0) return k;
  return "asteroid-field";
}

// ---- the dungeon: big rooms on a grid, joined by causeways, a few loops for more than one way through
function layout(ctx, n, linear) {
  const cells = [{ i: 0, j: 0 }], has = new Set(["0,0"]), links = []; let guard = 0;
  while (cells.length < n && guard++ < 400) {
    const from = linear ? cells[cells.length - 1] : cells[Math.max(0, cells.length - 1 - Math.floor(ctx.random() * Math.min(4, cells.length)))];
    const d = pick(ctx, linear ? [[0, 1], [0, 1], [0, 1], [1, 0], [-1, 0]] : [[0, 1], [0, 1], [1, 0], [-1, 0]]), c = { i: from.i + d[0], j: from.j + d[1] };
    if (c.j < 0 || has.has(c.i + "," + c.j)) continue;
    has.add(c.i + "," + c.j); cells.push(c); links.push([cells.indexOf(from), cells.length - 1]);
  }
  if (!linear) for (let a = 0; a < cells.length; a++) for (let b = a + 1; b < cells.length; b++) {
    const A = cells[a], B = cells[b]; if (Math.abs(A.i - B.i) + Math.abs(A.j - B.j) !== 1) continue;
    if (links.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) continue;
    if (ctx.random() < 0.45) links.push([a, b]);
  }
  const deg = cells.map((_, k) => links.filter((l) => l.includes(k)).length), dist = cells.map(() => 1e9); dist[0] = 0;
  for (let q = [0]; q.length;) { const k = q.shift(); for (const [a, b] of links) { const o = a === k ? b : b === k ? a : -1; if (o >= 0 && dist[o] > dist[k] + 1) { dist[o] = dist[k] + 1; q.push(o); } } }
  let exit = 0; for (let k = 1; k < cells.length; k++) if (dist[k] > dist[exit]) exit = k;
  const leaves = cells.map((_, k) => k).filter((k) => k && k !== exit && deg[k] === 1);
  const secret = leaves.length ? pick(ctx, leaves) : cells.length > 2 ? cells.map((_, k) => k).find((k) => k && k !== exit) : exit;
  return { cells, links, exit, secret };
}

// THE ONION CITY (creator 2026-11-30; re-laid 2026-12-05: "there should be a layer of city under a Bubble, then there should be another buble,
// but the amout of bubbles and the size of the outer city is exactly perfect, for how big all the city floors under should be" ... "kinda like the
// 100 Floor run in Metal Gear 2"). Six full mile-wide hex city floors stacked one over the next, each under its own glass bubble; a switchback
// stairwell climbs from each floor up through the ceiling slab to the next; T.h.R.E.A.T. HQ stands on the last. Floor pitch, bubble height,
// stair slope and tower fill: Savi's picks.
const HEXN = 6, HEXR0 = 820, HEXFP = 60, HEXDH = 50, HEXGATE = [0, 3, 1, 4, 2, 5], HEXC = { x: -355, z: -625 }; // C puts floor 1's south-west breach just north of the start
// Pluto HQ's parts (creator 2026-12-07): the ark floors and the CEOs' hatches come from their own files once they stand; until then a plain apron and a plain door
const ARKF = arkFloors; // the three ark floors over the hex city (scripts/lib/pluto-ark.js)
const HATCH = (h) => ({ tags: ["ceohatch"], feetPosition: { x: h.x, y: h.kind === "ceil" ? h.y - 0.4 : h.y, z: h.z }, rotation: { yaw: h.yaw }, state: { open: false }, primitive: h.kind === "ceil" ? { kind: "box", width: 16, height: 0.4, depth: 16 } : { kind: "box", width: 16, height: 18, depth: 1 }, material: { color: "#2a2630", metalness: 0.8, roughness: 0.4, emissive: "#ff3020", emissiveIntensity: 0.25 } });
const warpOf = (ctx, run) => ({ x: (run.startAt?.x ?? 0) + (ctx.random() - 0.5) * 10, y: (run.startAt?.y ?? 0) + 1, z: run.startAt?.z ?? 6, n: run.warpN });
const freedKey = (ctx, run) => `${run.arrest ? "arrest" : run.mode ?? "c"}:${run.type ?? ""}:${ctx.place.state.arcRunId ?? 0}`; // which run the freed cells belong to: same across a wipe or a shot-down rebuild
function hexCity(ctx, run) {
  const ids = [], put = (spec) => { const id = ctx.spawn({ ...scenery(spec), tags: ["arcstage", ...(spec.tags ?? [])] }); ids.push(id); return id; };
  const C = HEXC, D2R = Math.PI / 180, ap = (R) => R * Math.cos(30 * D2R), dirOf = (deg) => ({ x: Math.sin(deg * D2R), z: Math.cos(deg * D2R) });
  const ICE = { color: "#cdbfa8", roughness: 0.95 }, STONE = { color: "#3d3944", roughness: 0.8, metalness: 0.3 }, GOLD = { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 2.2 };
  const RAIL = { color: "#2a2630", metalness: 0.8, roughness: 0.4 }, HAZ = { color: "#ffb020", emissive: "#ff8a10", emissiveIntensity: 1.2 };
  const TOWER = { texture: "cdn/texture-dark-skyscraper-facade-lit-windows-night.png", wrap: "repeat", repeat: [1 / 12, 1 / 8], color: "#c8c4d8", emissive: "#2a2030", emissiveIntensity: 0.6, roughness: 0.6, metalness: 0.4 };
  const R = HEXR0, A = ap(R), DR = R * 1.06, sign = (t, w = 16, col = "#ffd84a") => `<svg viewBox='0 0 300 40' width='${w}m'><rect x='2' y='2' width='296' height='36' rx='4' fill='#0c0a12' stroke='${col}' stroke-width='3'/><text x='150' y='28' text-anchor='middle' font-family='display' font-size='22' fill='${col}'>${t}</text></svg>`;
  // the cavern: Pluto's ice overhead, a dim cold fill (no shadow: every floor reads, not just the top one)
  put({ feetPosition: { x: C.x, y: -0.3, z: C.z }, primitive: { kind: "box", width: 3200, height: 0.3, depth: 3200 }, material: ICE, physics: "static", receiveShadow: true });
  // (no ice lid any more: the ark floors stand above the city, creator 2026-12-07)
  // THE DIG (creator 2026-12-07 "all that should be underground and dirt everywhere"): the city sits in a cave, not open space. Packed dirt out from every hex face at the
  // apron's level, a rock wall ring, and a rock ceiling under B3 with the ark's own slab left open. Sizes Savi's picks
  { const DIRT = { texture: "cdn/texture-packed-dirt-ground-pebbles.png", wrap: "repeat", repeat: [1 / 14, 1 / 14], color: "#7a5a44", roughness: 1 }, ROCKC = { texture: "cdn/texture-frosted-rock-cliff.png", wrap: "repeat", repeat: [1 / 40, 1 / 40], color: "#6a5a50", roughness: 0.95 };
    const DD = 1100, top = (HEXN - 1) * HEXFP - 0.2, Ap = R * Math.cos(30 * D2R), CR = 1900, PK = AR.plutoArk ?? {}, [ahw, ahd] = PK.half ?? [700, 500], ax = 30, az = 42, cTop = (PK.floors?.[2] ?? 380) - (PK.slabT ?? 8), cT = 12;
    for (let i = 0; i < 6; i++) { const fa = 30 + 60 * i, fd = dirOf(fa), va = 60 * i, vd = dirOf(va);
      put({ feetPosition: { x: C.x + fd.x * (Ap + 1.5 + DD / 2), y: top - 6 - i * 0.01, z: C.z + fd.z * (Ap + 1.5 + DD / 2) }, rotation: { yaw: fa }, primitive: { kind: "box", width: R + 4, height: 6, depth: DD }, material: DIRT, physics: "static", receiveShadow: true });
      put({ feetPosition: { x: C.x + vd.x * (R + DD / 2), y: top - 6 - 0.06 - i * 0.01, z: C.z + vd.z * (R + DD / 2) }, rotation: { yaw: va }, primitive: { kind: "box", width: DD * 1.2, height: 6, depth: DD }, material: DIRT, physics: "static", receiveShadow: true });
      // the cave wall: floor of the dig to the ceiling, one face a side
      const wd = dirOf(fa), wl = 2 * CR * Math.tan(30 * D2R) + 40;
      put({ feetPosition: { x: C.x + wd.x * (CR + 15), y: -5, z: C.z + wd.z * (CR + 15) }, rotation: { yaw: fa }, primitive: { kind: "box", width: wl, height: cTop + 20, depth: 30 }, material: ROCKC, physics: "static", receiveShadow: true }); }
    // the ceiling: four slabs around the ark's footprint (B3's slab closes the middle)
    const X0 = C.x - CR - 60, X1 = C.x + CR + 60, Z0 = C.z - CR - 60, Z1 = C.z + CR + 60, slab = (x0, x1, z0, z1) => x1 > x0 && z1 > z0 && put({ feetPosition: { x: (x0 + x1) / 2, y: cTop - cT + 0.5, z: (z0 + z1) / 2 }, primitive: { kind: "box", width: x1 - x0, height: cT, depth: z1 - z0 }, material: ROCKC, physics: "static", receiveShadow: true });
    slab(X0, X1, Z0, az - ahd); slab(X0, X1, az + ahd, Z1); slab(X0, ax - ahw, az - ahd, az + ahd); slab(ax + ahw, X1, az - ahd, az + ahd);
    // work lamps hung from the ceiling so the dirt reads, warm against the city's cold
    for (let i = 0; i < 6; i++) { const d = dirOf(30 + 60 * i); put({ feetPosition: { x: C.x + d.x * (Ap + 260), y: top + 40, z: C.z + d.z * (Ap + 260) }, light: { kind: "point", color: "#ffb070", intensity: 6, distance: 420 } }); } }
  put({ feetPosition: { x: C.x, y: 400, z: C.z }, light: { kind: "hemisphere", color: "#9fb6ff", groundColor: "#2a2018", intensity: 0.6 } });
  put({ feetPosition: { x: C.x + 300, y: 400, z: C.z + 200 }, light: { kind: "directional", color: "#cfe0ff", intensity: 0.8, aim: { x: C.x, y: 0, z: C.z } } });
  // the stairwells: stair k climbs from floor k to floor k+1, tangent to the city at the next floor's bearing, so each climb lands you far from the next
  const STAIR = []; for (let k = 0; k < HEXN - 1; k++) { const b = 30 + 60 * HEXGATE[k + 1], d = dirOf(b), th = b + 90, U = dirOf(th), V = dirOf(th + 90);
    STAIR.push({ x: C.x + d.x * A * 0.55, z: C.z + d.z * A * 0.55, th, U, V }); }
  const W = (S, u, v) => ({ x: S.x + S.U.x * u + S.V.x * v, z: S.z + S.U.z * u + S.V.z * v });
  const segDist = (p, a, b) => { const ax = b.x - a.x, az = b.z - a.z, L2 = ax * ax + az * az || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * ax + (p.z - a.z) * az) / L2)); return Math.hypot(p.x - a.x - ax * t, p.z - a.z - az * t); };
  const TOPY = (HEXN - 1) * HEXFP, APRON = { x: 30, y: TOPY, z: 42 }; // THE DESCENT (creator 2026-12-07): the city hangs UNDER the ark floors; floor k is B(k+4), the boardroom at the bottom
  let startAt = { x: 30, y: TOPY, z: 62 }, arkRooms = [], arkYs = [];
  if (ARKF) { const a = ARKF(ctx, put, { C, apron: APRON }); startAt = a.start; arkRooms = a.rooms ?? []; arkYs = a.floorYs ?? []; }
  else put({ feetPosition: { x: APRON.x, y: TOPY - 3, z: APRON.z }, primitive: { kind: "box", width: 120, height: 3, depth: 120 }, material: STONE, physics: "static", receiveShadow: true });
  const rooms = [{ x: startAt.x, z: startAt.z, y: startAt.y, S: 40 }, ...arkRooms, { x: APRON.x, z: APRON.z, y: TOPY, S: 40 }], execAt = [], hatches = []; run.captives = [];
  const breach = { x: C.x + dirOf(30 + 60 * HEXGATE[0]).x * A, z: C.z + dirOf(30 + 60 * HEXGATE[0]).z * A };
  for (let k = 0; k < HEXN; k++) {
    const y = (HEXN - 1 - k) * HEXFP, last = k === HEXN - 1, up = STAIR[k], down = STAIR[k - 1], arrive = down ? W(down, -32, -6.5) : breach, leave = up ? W(up, -32, 6.5) : { x: C.x, z: C.z }; // up = the stair DOWN from here, down = the one you came in by
    const putY = (spec) => put({ ...spec, feetPosition: { ...spec.feetPosition, y: (spec.feetPosition.y ?? 0) + y } }), putLo = (spec) => put({ ...spec, feetPosition: { ...spec.feetPosition, y: (spec.feetPosition.y ?? 0) + y - HEXFP } });
    // the floor: a 3 m hex slab, the stairwell from below cut through it
    if (!last) { const hole = [[-25, -13], [39, -13], [39, 13], [-25, 13]].map(([u, v]) => { const p = W(up, u, v); return [p.x - C.x, -(p.z - C.z)]; });
      put({ feetPosition: { x: C.x, y: y - 1.5, z: C.z + R }, rotation: { pitch: -90 }, primitive: { kind: "extrude", shape: Array.from({ length: 6 }, (_, i) => [R * Math.sin(i * 60 * D2R), -R * Math.cos(i * 60 * D2R)]), holes: [hole.reverse()], depth: 3, bevelEnabled: false }, material: k % 2 ? STONE : ICE, physics: { body: "static", collider: "mesh" }, receiveShadow: true });
      // rails round the hole, the stair's exit lane left open; hazard light on the lip
      for (const [u0, v0, u1, v1] of [[39, -13, 39, 13], [-25, -13, 39, -13], [-25, 13, 39, 13], [-25, -13, -25, 0]]) { const a = W(up, u0, v0), b = W(up, u1, v1), L = Math.hypot(b.x - a.x, b.z - a.z);
        putY({ feetPosition: { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, rotation: { yaw: Math.atan2(b.x - a.x, b.z - a.z) / D2R }, primitive: { kind: "box", width: 0.8, height: 2.6, depth: L + 0.8 }, material: RAIL, physics: "static",
          children: [{ id: "lip", feetPosition: { x: 0, y: 2.6, z: 0 }, primitive: { kind: "box", width: 1, height: 0.3, depth: L + 0.8 }, material: HAZ }] }); }
      const ex = W(up, -36, 6.5); putY({ feetPosition: { x: ex.x, y: 14, z: ex.z }, rotation: { yaw: up.th + 90 }, vector: sign(`STAIRS DOWN · B${k + 5}`, 16, "#ffb040") }); putY({ feetPosition: { x: ex.x, y: 0.05, z: ex.z }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: 5, outerRadius: 6, thetaSegments: 6 }, material: HAZ }); }
    // the wall: six faces, floor 1's with the breach from the start
    for (let i = 0; i < 6; i++) { const ang = 30 + 60 * i, d = dirOf(ang), t = { x: Math.cos(ang * D2R), z: -Math.sin(ang * D2R) }, gate = !k && i === HEXGATE[0], H = 12;
      const segs = gate ? [[-R / 2, -15], [15, R / 2]] : [[-R / 2, R / 2]];
      for (const [s0, s1] of segs) { const m = (s0 + s1) / 2, L = s1 - s0, px = C.x + d.x * A + t.x * m, pz = C.z + d.z * A + t.z * m;
        putY({ feetPosition: { x: px, z: pz }, rotation: { yaw: ang }, primitive: { kind: "box", width: L, height: H, depth: 3 }, material: STONE, physics: "static", castShadow: true });
        putY({ feetPosition: { x: px, y: H, z: pz }, rotation: { yaw: ang }, primitive: { kind: "box", width: L, height: 0.6, depth: 3.4 }, material: GOLD }); }
      const vd = dirOf(60 * i), vx = C.x + vd.x * R * 0.97, vz = C.z + vd.z * R * 0.97;
      putY({ feetPosition: { x: vx, z: vz }, primitive: { kind: "cylinder", radiusTop: 4, radiusBottom: 6, height: 14, radialSegments: 6 }, material: STONE, physics: "static", castShadow: true,
        children: [{ id: "lamp", feetPosition: { x: 0, y: 14, z: 0 }, primitive: { kind: "cylinder", radiusTop: 1.4, radiusBottom: 1.4, height: 2, radialSegments: 6 }, material: GOLD, light: { kind: "point", color: "#ffc860", intensity: 6, distance: 120 } }] }); }
    if (!k) putY({ feetPosition: { x: breach.x + dirOf(30 + 60 * HEXGATE[0]).x * 4, y: 16, z: breach.z + dirOf(30 + 60 * HEXGATE[0]).z * 4 }, rotation: { yaw: 30 + 60 * HEXGATE[0] }, vector: sign(`B4 · THE ONION CITY · ${HEXN} FLOORS DOWN`, 22) });
    // the bubble: a hex-faceted glass shell over the whole floor, lit from under its crown
    putY({ feetPosition: { x: C.x, z: C.z }, rotation: { yaw: 30 }, scale: { x: 1, y: HEXDH / DR, z: 1 }, primitive: { kind: "sphere", radius: DR, widthSegments: 6, heightSegments: 5, thetaLength: Math.PI / 2 }, material: { color: "#9fe0ff", emissive: "#3a6a90", emissiveIntensity: 0.25, transparent: true, opacity: 0.1, side: "double", depthWrite: false }, castShadow: false });
    putY({ feetPosition: { x: C.x, y: HEXDH * 0.7, z: C.z }, light: { kind: "point", color: last ? "#ffcf70" : "#bfd8ff", intensity: 12 + k * 3, distance: R * 1.4 } });
    // the stairwell up: four 50 m legs in two lanes, 15 m a leg, landings between, the last leg rising through the hole in the floor above
    if (up) { const LEG = Math.hypot(50, 15), P = Math.atan2(15, 50) / D2R;
      [[-6.5, 1, 0], [6.5, -1, 15], [-6.5, 1, 30], [6.5, -1, 45]].forEach(([v, dir, base], i) => { const c = W(up, 0, v);
        putLo({ tags: ["arcramp"], feetPosition: { x: c.x, y: base + 7.5 - 0.5, z: c.z }, pivot: "center", rotation: { yaw: up.th, pitch: -dir * P }, primitive: { kind: "box", width: 13, height: 1, depth: LEG + 0.6 }, material: i % 2 ? STONE : ICE, physics: "static", receiveShadow: true,
          children: [{ id: "rail", feetPosition: { x: v < 0 ? -6.3 : 6.3, y: 1, z: 0 }, primitive: { kind: "box", width: 0.4, height: 1.4, depth: LEG }, material: HAZ, physics: "static" }] }); });
      [[32, 15], [-32, 30], [32, 45]].forEach(([u, h], i) => { const c = W(up, u, 0);
        putLo({ feetPosition: { x: c.x, y: h - 1, z: c.z }, rotation: { yaw: up.th }, primitive: { kind: "box", width: 26, height: 1, depth: 14 }, material: STONE, physics: "static", receiveShadow: true,
          children: [[-9, 0], [9, 0]].map(([x], j) => ({ id: "col" + j, feetPosition: { x, y: -(h - 1), z: u > 0 ? 3 : -3 }, primitive: { kind: "cylinder", radiusTop: 1.2, radiusBottom: 1.6, height: h - 1, radialSegments: 6 }, material: RAIL, physics: "static" }))
            .concat([{ id: "lamp", feetPosition: { x: 0, y: 6, z: 0 }, light: { kind: "point", color: "#ffb040", intensity: 5, distance: 50 } }, { id: "end", feetPosition: { x: 0, y: 1, z: u > 0 ? 6.8 : -6.8 }, primitive: { kind: "box", width: 26, height: 1.4, depth: 0.4 }, material: HAZ, physics: "static" }]) }); });
      const foot = W(up, -36, -6.5); putLo({ feetPosition: { x: foot.x, y: 14, z: foot.z }, rotation: { yaw: up.th - 90 }, vector: sign(`B${k + 5} · FLOOR ${k + 2} OF ${HEXN}`, 16) }); }
    // where foes stand on this floor, the captives' cell, the exec stands
    if (!last) {
      for (let i = 0; i < 3; i++) { const d = dirOf(30 + 60 * HEXGATE[k + 1] + 90 + i * 90), rr = A * (0.3 + 0.15 * i); rooms.push({ x: C.x + d.x * rr, z: C.z + d.z * rr, y, S: 40 }); }
      // INNOCENT CAPTIVES (creator 2026-11-30): one holding cell a floor, off the main lane; stand at it 3 s to cut it open
      { const d = dirOf(30 + 60 * HEXGATE[k + 1] + 200), rr = A * 0.62, cx = C.x + d.x * rr, cz = C.z + d.z * rr;
        const FR = ctx.place.state.arcFreed, was = !!(FR && FR.key === freedKey(ctx, run) && FR.domes?.includes(k + 1)); // FREED STAYS FREED (creator 2026-12-07: "keep the freed people persisting between shot downs")
        const id = put({ tags: ["captivecell"], feetPosition: { x: cx, y, z: cz }, primitive: { kind: "cylinder", radiusTop: 7, radiusBottom: 7, height: 0.6, radialSegments: 6 }, material: STONE, physics: "static",
          children: [...Array.from({ length: 12 }, (_, i) => ({ id: "bar" + i, feetPosition: { x: Math.sin(i * 0.5236) * 5.5, y: 0.6, z: Math.cos(i * 0.5236) * 5.5 }, primitive: { kind: "cylinder", radiusTop: 0.18, radiusBottom: 0.18, height: 7, radialSegments: 6 }, material: RAIL })),
            { id: "lid", feetPosition: { x: 0, y: 7.6, z: 0 }, primitive: { kind: "cylinder", radiusTop: 6, radiusBottom: 6, height: 0.5, radialSegments: 6 }, material: RAIL },
            ...[[-1.5, 0.4], [0.8, -1.2], [1.6, 1.1], [-0.4, 1.8]].map(([x, z], i) => ({ id: "pod" + i, feetPosition: { x, y: 0.6, z }, primitive: { kind: "capsule", radius: 0.5, halfHeight: 0.6 }, material: { color: "#f2e6c8", emissive: "#ffb070", emissiveIntensity: 0.3 } })),
            { id: "glow", feetPosition: { x: 0, y: 4, z: 0 }, light: { kind: "point", color: "#ff7a3a", intensity: 4, distance: 30 } },
            { id: "tag", feetPosition: { x: 0, y: 11, z: 0 }, vector: `<svg viewBox='0 0 300 40' width='12m' billboard='yaw'><rect x='2' y='2' width='296' height='36' rx='4' fill='#0c0a12' stroke='#ff9a5a' stroke-width='3'/><text x='150' y='28' text-anchor='middle' font-family='display' font-size='20' fill='#ff9a5a'>${was ? "FREED · CELL EMPTY" : "CAPTIVES · STAND HERE TO FREE"}</text></svg>` }].filter((c) => !was || !/^(bar|lid|pod)/.test(c.id)) });
        run.captives.push({ x: cx, y, z: cz, id, hold: was ? 3000 : 0, freed: was, dome: k + 1 }); }
      const sb = W(up, -36, 6.5); rooms.push({ x: sb.x, z: sb.z, y, S: 30 }); // the stair foot: the exit arrow walks it
      const st = W(up, -32, -6.5); rooms.push({ x: st.x, z: st.z, y: y - HEXFP, S: 31 }); // and where it lands upstairs
    } else { // the heart: T.h.R.E.A.T.'s boardroom tower, through the last bubble, the gate at its foot
      // THE BOARDROOM (creator 2026-12-07): an eight-sided hall at the bottom of everything, one wall a trigram; seven walls hold a blast hatch in a bunker alcove, the lid holds six trapdoors. Backup comes out of THOSE, never out of thin air
      const BR = 150, OS = 2 * BR * Math.tan(22.5 * D2R), LID = 45, RC = BR / Math.cos(22.5 * D2R) + 22, g0 = Math.round(Math.atan2(arrive.x - C.x, arrive.z - C.z) / D2R / 45) * 45;
      putY({ feetPosition: { x: C.x, z: C.z - 30 }, primitive: { kind: "cylinder", radiusTop: 10, radiusBottom: 16, height: LID, radialSegments: 6 }, material: facade(TOWER), physics: "static", castShadow: true });
      putY({ feetPosition: { x: C.x, y: 30, z: C.z - 13.5 }, vector: `<svg viewBox='0 0 300 60' width='22m'><rect x='2' y='2' width='296' height='56' rx='4' fill='#0c0a12' stroke='#ffd84a' stroke-width='3'/><text x='150' y='40' text-anchor='middle' font-family='display' font-size='30' fill='#ffd84a'>T.h.R.E.A.T. BOARDROOM</text></svg>` });
      for (let i = 0; i < 8; i++) { const ang = g0 + 45 * i, d = dirOf(ang), t = { x: Math.cos(ang * D2R), z: -Math.sin(ang * D2R) }, gate = i === 0, gap = gate ? 22 : 9;
        for (const [s0, s1] of [[-OS / 2, -gap], [gap, OS / 2]]) { const m = (s0 + s1) / 2;
          putY({ feetPosition: { x: C.x + d.x * BR + t.x * m, z: C.z + d.z * BR + t.z * m }, rotation: { yaw: ang }, primitive: { kind: "box", width: s1 - s0 + 4, height: LID, depth: 10 }, material: STONE, physics: "static", castShadow: true });
          putY({ feetPosition: { x: C.x + d.x * (BR - 5.2) + t.x * m, y: 24, z: C.z + d.z * (BR - 5.2) + t.z * m }, rotation: { yaw: ang }, primitive: { kind: "box", width: s1 - s0, height: 0.8, depth: 0.5 }, material: GOLD }); }
        if (gate) { putY({ feetPosition: { x: C.x + d.x * (BR - 6), y: 26, z: C.z + d.z * (BR - 6) }, rotation: { yaw: ang }, vector: sign("THE BOARD WILL SEE YOU NOW", 30) }); continue; }
        // the bunker behind the hatch: back wall and two cheeks, the lid is its roof
        putY({ feetPosition: { x: C.x + d.x * (BR + 24), z: C.z + d.z * (BR + 24) }, rotation: { yaw: ang }, primitive: { kind: "box", width: 26, height: LID, depth: 4 }, material: STONE, physics: "static" });
        for (const sd of [-1, 1]) putY({ feetPosition: { x: C.x + d.x * (BR + 13) + t.x * sd * 11, z: C.z + d.z * (BR + 13) + t.z * sd * 11 }, rotation: { yaw: ang }, primitive: { kind: "box", width: 4, height: LID, depth: 22 }, material: STONE, physics: "static" });
        hatches.push({ kind: "wall", x: C.x + d.x * (BR - 5), y, z: C.z + d.z * (BR - 5), yaw: ang + 180 }); }
      const TRAP = Array.from({ length: 6 }, (_, i) => { const d = dirOf(g0 + 30 + 60 * i); return { x: C.x + d.x * 80, z: C.z + d.z * 80 }; });
      put({ feetPosition: { x: C.x, y: y + LID, z: C.z + RC }, rotation: { pitch: -90 }, primitive: { kind: "extrude", shape: Array.from({ length: 8 }, (_, i) => [RC * Math.sin((i * 45 + g0 + 22.5) * D2R), -RC * Math.cos((i * 45 + g0 + 22.5) * D2R)]), holes: TRAP.map((p) => [[-8, -8], [8, -8], [8, 8], [-8, 8]].map(([u, v]) => [p.x + u - C.x, -(p.z + v - C.z)]).reverse()), depth: 3, bevelEnabled: false }, material: STONE, physics: { body: "static", collider: "mesh" }, tags: ["boardlid"] });
      for (const p of TRAP) { hatches.push({ kind: "ceil", x: p.x, y: y + LID, z: p.z, yaw: 0 });
      }
      for (let i = 0; i < 4; i++) { const d = dirOf(g0 + 45 + 90 * i); putY({ feetPosition: { x: C.x + d.x * 95, y: LID - 6, z: C.z + d.z * 95 }, light: { kind: "point", color: i % 2 ? "#ffcf70" : "#ff7a4a", intensity: 60, distance: 260 } }); }
      for (const h of hatches) if (h.kind === "wall") putY({ feetPosition: { x: h.x + Math.sin(h.yaw * D2R) * 14, y: 26, z: h.z + Math.cos(h.yaw * D2R) * 14 }, light: { kind: "point", color: "#ffb060", intensity: 25, distance: 90 } });
      for (let i = 0; i < 8; i++) { const d = dirOf(g0 + 22.5 + 45 * i), rr = i < 4 ? 60 : 105; execAt.push({ x: C.x + d.x * rr, z: C.z + d.z * rr, y }); } // all eight hold the hall (creator 2026-12-07: "finalfinalfinal bosses")
      { let bay = 0; for (const h of hatches) { h.id = put(hatchSpec({ ...h, top: LID, n: ++bay })); } }
      rooms.push({ x: C.x, z: C.z + 30, y, S: 40 }); }
    // FINGERPOST at each floor's arrival (creator 2026-12-06: "names of what directions offer what"): one lit arm a target, pointing its real way, its name and distance at the tip
    { const lv = Math.hypot(leave.x - arrive.x, leave.z - arrive.z) || 1, at = { x: arrive.x + (leave.x - arrive.x) / lv * 16, z: arrive.z + (leave.z - arrive.z) / lv * 16 };
      const cap = run.captives.find((c) => c.dome === k + 1), tg = [];
      if (up) { const f = W(up, -36, 6.5); tg.push({ p: f, t: `STAIRS DOWN · B${k + 5}`, c: "#ffb040" }); } else tg.push({ p: { x: C.x, z: C.z + 8 }, t: "T.h.R.E.A.T. HQ · EXECS", c: "#ffd84a" });
      if (cap) tg.push({ p: cap, t: "CAPTIVES · SIDE JOB", c: "#3cff7a" });
      const ex = execAt.filter((e) => e.y === y); if (ex.length && up) tg.push({ p: ex[0], t: "EXEC STAND · HEAVY", c: "#ff5a4a" });
      putY({ feetPosition: { x: at.x, z: at.z }, primitive: { kind: "cylinder", radiusTop: 0.35, radiusBottom: 0.45, height: 10, radialSegments: 6 }, material: RAIL, physics: "static",
        children: tg.map((g, i) => { const dx = g.p.x - at.x, dz = g.p.z - at.z, d = Math.hypot(dx, dz) || 1, yaw = Math.atan2(dx, dz) / D2R, hy = 9 - i * 1.7;
          return [{ id: "arm" + i, feetPosition: { x: dx / d * 3.2, y: hy, z: dz / d * 3.2 }, rotation: { yaw }, primitive: { kind: "box", width: 0.25, height: 1, depth: 6 }, material: { color: g.c, emissive: g.c, emissiveIntensity: 1.4 } },
            { id: "tip" + i, feetPosition: { x: dx / d * 6.6, y: hy + 0.5, z: dz / d * 6.6 }, rotation: { yaw, pitch: 90 }, pivot: "center", primitive: { kind: "cone", radius: 0.9, height: 1.4, radialSegments: 4 }, material: { color: g.c, emissive: g.c, emissiveIntensity: 1.4 } },
            { id: "lab" + i, feetPosition: { x: dx / d * 6.6, y: hy + 1.3, z: dz / d * 6.6 }, vector: `<svg viewBox='0 0 300 40' width='7m' billboard='yaw'><rect x='2' y='2' width='296' height='36' rx='4' fill='#0c0a12' stroke='${g.c}' stroke-width='3'/><text x='150' y='27' text-anchor='middle' font-family='display' font-size='19' fill='${g.c}'>${g.t} · ${Math.round(d)}M</text></svg>` }]; }).flat() }); }
    // the city: a honeycomb of hex blocks across the whole floor, shorter toward the rim where the bubble comes down; a lane kept clear from where you arrive to the stair up
    const SP = 64, ST = 7, keep = rooms.concat(execAt, run.captives).filter((q) => (q.y ?? 0) === y);
    for (let gi = -14; gi <= 14; gi++) for (let gj = -14; gj <= 14; gj++) {
      const lx = (gi + (gj & 1) * 0.5) * SP, lz = gj * SP * 0.866, rr = Math.hypot(lx, lz), ang = Math.atan2(lx, lz) / D2R, x = C.x + lx, z = C.z + lz, p = { x, z };
      const edge = A / Math.cos(((((ang - 30) % 60) + 90) % 60 - 30) * D2R); if (rr > edge - 40 || (last && rr < 215)) continue;
      if (segDist(p, arrive, leave) < 40 || (up && Math.hypot(x - up.x, z - up.z) < 70) || (down && Math.hypot(x - down.x, z - down.z) < 70)) continue;
      if (ctx.random() > 0.2) continue; // plazas where a block never went up (fill: Savi's pick, six floors of city stay light)
      if (keep.some((q) => Math.hypot(q.x - x, q.z - z) < 48)) continue;
      const room = HEXDH * Math.sqrt(Math.max(0, 1 - (rr / DR) ** 2)) - 4, top = room >= 42, h = room >= 22 ? ST * 3 : room >= 15 ? ST * 2 : 0; if (!h) continue;
      const rad = 15 + ctx.random() * 6;
      putY({ feetPosition: { x, z }, rotation: { yaw: 30 }, primitive: { kind: "cylinder", radiusTop: rad, radiusBottom: rad, height: h, radialSegments: 6 }, material: facade(TOWER), physics: "static", castShadow: true,
        children: Array.from({ length: h / ST - 1 }, (_, f) => ({ id: "deck" + (f + 1), feetPosition: { x: 0, y: (f + 1) * ST - 0.4, z: 0 }, primitive: { kind: "cylinder", radiusTop: rad + 0.8, radiusBottom: rad + 0.8, height: 0.8, radialSegments: 6 }, material: f ? GOLD : STONE }))
          .concat(top ? plutoTop(ctx, rad, h, STONE) : []) });
      if (ctx.random() < (AR.town?.chance ?? 0.35)) { // PLUTO TOWNSFOLK (creator 2026-12-07: "if I piss these guys off they come after me or if they seem to like me they'll leave out a Heal or EN pickup"): a tower's own crew stands at its foot, neutral; hurt one and the tower's crew turns, leave them be and they leave pickups by you. Kinds and odds Savi's picks, in arcade.yml town
        // who they are (creator 2026-12-07: "related to earlier people in the run via the God they worship and sectors for people they pulled from other planets forced to work there"): a block of devotees of a god met earlier this run, or a labor sector of people hauled in from a planet already passed
        const TW = AR.town ?? {}, KS = TW.kinds ?? ["trooper", "grunt"], tid = `town:${k}:${gi}:${gj}`, nn = 1 + Math.floor(ctx.random() * (TW.crew ?? 2));
        const GODS = (run.pantheon?.length ? run.pantheon : Object.keys(ENEMIES).filter((g) => g.startsWith("god_")).map((g) => ({ kind: g, who: String(ENEMIES[g].name ?? g).split(" · ").pop(), planet: g.slice(4) })));
        const PLAN = TW.sectors ?? ["neptune", "uranus", "saturn", "jupiter", "mars", "earth", "venus", "mercury"], devout = ctx.random() < (TW.devoutShare ?? 0.6) && GODS.length;
        const G = devout ? GODS[Math.floor(ctx.random() * GODS.length)] : null, home = G ? G.planet : PLAN[Math.floor(ctx.random() * PLAN.length)], army = `army_${home}`;
        const label = G ? `DEVOTEES OF ${G.who}` : `${String(home).toUpperCase()} LABOR SECTOR · PRESSED WORKERS`, col = G ? (TW.devoutColor ?? "#ffd84a") : (TW.laborColor ?? "#9fe3e8");
        for (let j = 0; j < nn; j++) { const a = ctx.random() * 6.283, kk = G && ENEMIES[army] && j === 0 ? army : KS[Math.floor(ctx.random() * KS.length)], o = mech(ctx, kk, { x: x + Math.cos(a) * (rad + 5), z: z + Math.sin(a) * (rad + 5) }, { faction: "town", color: col, label });
          o.state.godId = tid; o.state.town = G ? "devout" : "labor"; o.state.townOf = G ? G.who : home; o.state.townKey = G ? `god:${G.who}` : `sector:${home}`; o.state.neutral = true; o.state.provoked = false; putY(o); }
        { const a0 = ctx.random() * 6.283, cx = x + Math.cos(a0) * (rad + 3), cz = z + Math.sin(a0) * (rad + 3), CL = G ? ["#ffd84a", "#c8a030", "#f0e0b0"] : ["#9fe3e8", "#5a7a88", "#d8d0c0"], n = 4 + Math.floor(ctx.random() * 4); // the people themselves, ant-small beside the suits
          putY({ tags: ["townfolk"], feetPosition: { x: cx, z: cz }, behavior: "scripts/townfolk.js", state: { tid, seed: ctx.random() },
            children: Array.from({ length: n }, (_, i) => { const r = 1 + ctx.random() * 2.2, b = (i / n) * 6.283 + ctx.random() * 0.5; return { id: "p" + i, feetPosition: { x: Math.cos(b) * r, y: 0, z: Math.sin(b) * r }, primitive: { kind: "capsule", radius: 0.09, halfHeight: 0.14 }, material: { color: CL[i % 3], roughness: 0.8 }, castShadow: false }; }) }); }
        run.town = true; }
    }
    for (let q = 0; q < 4 + k; q++) { const d = dirOf(ctx.random() * 360), rr = 60 + ctx.random() * (A - 120); cover(putY, ctx, T["pluto-hex"], C.x + d.x * rr, C.z + d.z * rr); }
  }
  // the exit: at the heart's door on the top floor, dark till every exec is down
  const top = 0; run.gate = { x: C.x, z: C.z + 8, y: top };
  run.gateId = put({ feetPosition: { x: C.x, y: top, z: C.z + 8 }, primitive: { kind: "torus", radius: 8, tube: 0.9, radialSegments: 10, tubularSegments: 40 }, pivot: "center", material: { color: "#30343c", emissive: "#30343c", emissiveIntensity: 0.2, metalness: 0.7 } });
  put({ feetPosition: { x: C.x, y: top + 19, z: C.z + 8 }, vector: sign("MISSION EXIT", 14) });
  run.rooms = rooms; run.cityRooms = rooms; run.exitRoom = rooms.length - 1; run.n = rooms.length; run.roomsBase = rooms.length;
  run.links = rooms.slice(1).map((_, i) => [i, i + 1]); run.execSpots = execAt; run.secret = null; run.hexTop = top; run.floorYs = [...arkYs, ...Array.from({ length: HEXN }, (_, k) => (HEXN - 1 - k) * HEXFP)]; run.arkYs = arkYs; run.startAt = startAt; run.skyY = 1000; run.hatches = hatches;
}

function build(ctx, run) {
  ZRUN = run;
  if (T[run.type]?.hexCity) return hexCity(ctx, run);
  stageSky(ctx, T[run.type]?.daySky);
  const Th = T[run.type], PITCH = AR.rooms.pitch * (run.kind === "space" && !Th.rooms ? (AR.spaceGap?.[run.planet] ?? 1) : 1) /* space between gate and planet grows with the planet (creator #169991) */, mars = run.planet === "mars", fin = run.type === "moon-finale";
  const g = run.g, GD = AR.gods ?? {}, gstage = godStage(run), n0 = Th.rooms ? Th.rooms : mars ? AR.rooms.marsRooms : Math.min(AR.rooms.max, Math.round(AR.rooms.base + g * AR.rooms.perStage + (fin ? 2 : 0)));
  const n = gstage ? Math.min(Math.max(n0, GD.maxRooms ?? n0), n0 + (GD.extraRooms ?? 0)) : n0; run.roomsBase = n0; // planet stages grow rooms for the gods (creator 2026-11-26)
  const L = layout(ctx, n, mars || !!Th.linear), ids = [];
  const put = (spec) => { const id = ctx.spawn({ ...scenery(spec), tags: ["arcstage", ...(spec.tags ?? [])] }); ids.push(id); return id; };
  const FLOOR = { color: Th.floor, roughness: 0.9, metalness: Th.cover === "rock" ? 0 : 0.4 }, TRIM = { color: Th.trim, emissive: Th.trim, emissiveIntensity: 1.6 };
  const WALL = { color: Th.floor, roughness: 0.7, metalness: 0.5 }, wallH = Th.walls ? 16 : 1.3;
  const RS = gstage ? (GD.roomScale ?? 1) : 1, sizes = L.cells.map((_, k) => Math.round((k === 0 ? 64 : 64 + Math.floor(ctx.random() * 3) * 10) * RS));
  const at = (k) => ({ x: L.cells[k].i * PITCH, z: -L.cells[k].j * PITCH });
  run.cityRooms = L.cells.map((_, k) => ({ ...at(k), S: sizes[k] }));
  const doors = L.cells.map(() => ({ n: false, s: false, e: false, w: false }));
  for (const [a, b] of L.links) { const A = L.cells[a], B = L.cells[b];
    if (B.j > A.j) { doors[a].n = doors[b].s = true; } else if (B.j < A.j) { doors[a].s = doors[b].n = true; } else if (B.i > A.i) { doors[a].e = doors[b].w = true; } else { doors[a].w = doors[b].e = true; } }
  // light: a hard key light and a cool fill, so the floors read against the dark
  put({ feetPosition: { x: 300, y: 500, z: 200 }, light: { kind: "directional", color: run.type.startsWith("planet-mars") ? "#ffd2b0" : "#fff2dd", intensity: 2.4, aim: { x: 0, y: 0, z: -200 }, shadow: { enabled: true } } });
  put({ feetPosition: { x: 0, y: 50, z: 0 }, light: { kind: "hemisphere", color: "#8fa6ff", groundColor: "#20160f", intensity: 0.7 } });
  if (!Th.engine) put({ feetPosition: { x: 0, y: 0, z: 0 }, fx: { script: HSTARS } });
  // the rooms
  L.cells.forEach((c, k) => {
    const p = at(k), S = sizes[k], h = S / 2, D = doors[k], gap = 22;
    put({ feetPosition: { x: p.x, y: -3, z: p.z }, primitive: { kind: "box", width: S, height: 3, depth: S }, material: FLOOR, physics: "static", receiveShadow: true });
    const edge = (side, open) => { // a lip (or a wall indoors) on each side, a gap where a causeway meets it
      const along = side === "n" || side === "s", off = side === "n" ? -h : side === "s" ? h : side === "e" ? h : -h;
      const segs = open ? [[-h, -gap / 2], [gap / 2, h]] : [[-h, h]];
      for (const [a, b] of segs) { const len = b - a, mid = (a + b) / 2;
        put({ feetPosition: along ? { x: p.x + mid, y: 0, z: p.z + off } : { x: p.x + off, y: 0, z: p.z + mid }, primitive: { kind: "box", width: along ? len : 1.2, height: wallH, depth: along ? 1.2 : len }, material: Th.walls ? WALL : TRIM, physics: "static" });
        if (Th.walls) put({ feetPosition: along ? { x: p.x + mid, y: wallH - 1.2, z: p.z + off * 0.985 } : { x: p.x + off * 0.985, y: wallH - 1.2, z: p.z + mid }, primitive: { kind: "box", width: along ? len : 0.3, height: 0.4, depth: along ? 0.3 : len }, material: TRIM }); }
    };
    const stepUp = !Th.islands && !Th.walls && Th.ground?.solid && !Th.ground.water; // a pilot knocked off the deck onto a solid floor (the Sun, Mars, the Moon) walks back up a ramp through each closed side's middle, no jump needed (Savi 2026-12-02, tester stuck under the Sun deck's rim by the gate)
    edge("n", D.n || stepUp); edge("s", D.s || stepUp); edge("e", D.e || stepUp); edge("w", D.w || stepUp);
    if (stepUp) {
      const rise = -Th.ground.y, run_ = 9, Lr = Math.hypot(run_, rise), ang = Math.atan2(rise, run_) * 180 / Math.PI;
      for (const [side, open] of [["n", D.n], ["s", D.s], ["e", D.e], ["w", D.w]]) { if (open) continue;
        const ox = side === "e" ? 1 : side === "w" ? -1 : 0, oz = side === "s" ? 1 : side === "n" ? -1 : 0, along = oz !== 0;
        put({ tags: ["arcramp"], feetPosition: { x: p.x + ox * (h + run_ / 2 - 0.3), y: -rise / 2 - 1, z: p.z + oz * (h + run_ / 2 - 0.3) }, pivot: "center",
          rotation: along ? { pitch: oz < 0 ? -ang : ang } : { roll: ox > 0 ? -ang : ang },
          primitive: { kind: "box", width: along ? gap - 2 : Lr, height: 1, depth: along ? Lr : gap - 2 }, material: FLOOR, physics: "static", receiveShadow: true }); }
    }
    if (Th.islands && Th.ground) { // boarding ramps: a pilot who drops to the storm floor walks back up through each doorway, no jump needed
      const rise = -Th.ground.y, run_ = 9, Lr = Math.hypot(run_, rise), ang = Math.atan2(rise, run_) * 180 / Math.PI;
      for (const [side, open] of [["n", D.n], ["s", D.s], ["e", D.e], ["w", D.w]]) { if (!open) continue;
        const ox = side === "e" ? 1 : side === "w" ? -1 : 0, oz = side === "s" ? 1 : side === "n" ? -1 : 0, along = oz !== 0;
        put({ tags: ["arcramp"], feetPosition: { x: p.x + ox * (h + run_ / 2 - 0.3), y: -rise / 2 - 1, z: p.z + oz * (h + run_ / 2 - 0.3) }, pivot: "center",
          rotation: along ? { pitch: oz < 0 ? -ang : ang } : { roll: ox > 0 ? -ang : ang },
          primitive: { kind: "box", width: along ? gap - 2 : Lr, height: 1, depth: along ? Lr : gap - 2 }, material: FLOOR, physics: "static", receiveShadow: true }); }
    }
    // cover: what stands in the room to fight around (fewer in the start room)
    const nc = k === 0 ? 2 : 4 + Math.min(4, Math.floor(g / 3));
    for (let q = 0; q < nc; q++) {
      const x = p.x + (ctx.random() - 0.5) * (S - 16), z = p.z + (ctx.random() - 0.5) * (S - 16);
      if (k === 0 && Math.hypot(x - p.x, z - p.z - 6) < 14) continue;
      cover(put, ctx, Th, x, z);
    }
    if (Th.walls) put({ feetPosition: { x: p.x, y: wallH - 2, z: p.z }, light: { kind: "point", color: Th.trim, intensity: 3, distance: 60 } });
    if (Th.engine) engineRoom(put, ctx, p, S, wallH, D); // the capital ship's engine deck: a roof, turbines down the walls, pipes overhead (creator 2026-11-28)
    architect(put, ctx, run, Th, k === 0 ? "landing" : k === L.exit ? "sanctum" : k === L.secret ? "vault" : k % 2 ? "bastion" : "court", p, S, D);
  });
  // the causeways between rooms
  for (const [a, b] of (Th.islands ? [] : L.links)) {
    const A = at(a), B = at(b), along = A.x === B.x, sa = sizes[a] / 2, sb = sizes[b] / 2;
    const s0 = along ? Math.max(A.z, B.z) : Math.min(A.x, B.x), dir = along ? -1 : 1;
    const from = s0 + dir * (A.x === B.x ? (A.z > B.z ? sa : sb) : (A.x < B.x ? sa : sb)), to = (along ? Math.min(A.z, B.z) : Math.max(A.x, B.x)) - dir * (along ? (A.z < B.z ? sa : sb) : (A.x > B.x ? sa : sb));
    const len = Math.abs(to - from) + 4, mid = (from + to) / 2, W = 26; // wider than the 22 m doorway, so no lip beside a door hangs over the void (Savi 2026-11-24, player test: a pilot stepped off the lip past a 20 m causeway and fell again and again)
    put({ feetPosition: along ? { x: A.x, y: -3, z: mid } : { x: mid, y: -3, z: A.z }, primitive: { kind: "box", width: along ? W : len, height: 3, depth: along ? len : W }, material: FLOOR, physics: "static", receiveShadow: true });
    if (Th.engine) put({ feetPosition: along ? { x: A.x, y: wallH, z: mid } : { x: mid, y: wallH, z: A.z }, primitive: { kind: "box", width: along ? W : len, height: 1.5, depth: along ? len : W }, material: { color: "#1c1418", roughness: 0.8, metalness: 0.6 }, physics: "static", castShadow: false });
    const cwUp = !Th.walls && Th.ground?.solid && !Th.ground.water && len >= 20; // a pilot knocked off into a courtyard ringed by rooms and causeways (the Sun's loop of rooms 0-1-5-2) found no closed room side there, so no ramp and no way back up (test pilot 2026-12-02, stuck twice): every causeway's rail now opens in the middle on both sides onto a walk-up ramp
    if (!cwUp) for (const sd of [-1, 1]) put({ feetPosition: along ? { x: A.x + sd * (W / 2 - 0.6), y: 0, z: mid } : { x: mid, y: 0, z: A.z + sd * (W / 2 - 0.6) }, primitive: { kind: "box", width: along ? 1.2 : len, height: wallH, depth: along ? len : 1.2 }, material: Th.walls ? WALL : TRIM, physics: "static" });
    else { const rise = -Th.ground.y, run_ = 9, Lr = Math.hypot(run_, rise), ang = Math.atan2(rise, run_) * 180 / Math.PI, RW = 8, seg = (len - RW - 2) / 2;
      for (const sd of [-1, 1]) {
        for (const e of [-1, 1]) { const c = mid + e * (RW / 2 + 1 + seg / 2); put({ feetPosition: along ? { x: A.x + sd * (W / 2 - 0.6), y: 0, z: c } : { x: c, y: 0, z: A.z + sd * (W / 2 - 0.6) }, primitive: { kind: "box", width: along ? 1.2 : seg, height: wallH, depth: along ? seg : 1.2 }, material: TRIM, physics: "static" }); }
        const out = sd * (W / 2 + run_ / 2 - 0.3);
        put({ tags: ["arcramp"], feetPosition: along ? { x: A.x + out, y: -rise / 2 - 1, z: mid } : { x: mid, y: -rise / 2 - 1, z: A.z + out }, pivot: "center",
          rotation: along ? { roll: sd > 0 ? -ang : ang } : { pitch: sd < 0 ? -ang : ang },
          primitive: { kind: "box", width: along ? Lr : RW, height: 1, depth: along ? RW : Lr }, material: FLOOR, physics: "static", receiveShadow: true }); }
    }
  }
  // the stage around it: what floats beyond the edges, and the planet in the sky
  const span = { x0: Math.min(...L.cells.map((c) => c.i)) * PITCH - 150, x1: Math.max(...L.cells.map((c) => c.i)) * PITCH + 150, z0: -Math.max(...L.cells.map((c) => c.j)) * PITCH - 150, z1: 150 };
  const cx = (span.x0 + span.x1) / 2, cz = (span.z0 + span.z1) / 2;
  for (let q = 0; q < (Th.rocks ?? 0); q++) {
    const up = ctx.random() < 0.5, r = 3 + ctx.random() * (Th.junk ? 6 : 14);
    put({ feetPosition: { x: span.x0 + ctx.random() * (span.x1 - span.x0), y: up ? 30 + ctx.random() * 140 : -25 - ctx.random() * 220, z: span.z0 + ctx.random() * (span.z1 - span.z0) }, rotation: { yaw: ctx.random() * 360, pitch: ctx.random() * 60, roll: ctx.random() * 60 },
      primitive: Th.junk && ctx.random() < 0.6 ? { kind: "box", width: r * 1.6, height: r * 0.5, depth: r } : { kind: "icosahedron", radius: r, detail: 0 }, material: { color: Th.junk ? "#6a6a70" : Th.floor, roughness: 0.95, flatShading: true } });
  }
  if (Th.bigRock) put({ feetPosition: { x: cx, y: -230, z: cz }, primitive: { kind: "icosahedron", radius: 220, detail: 1 }, material: { color: Th.floor, roughness: 1, flatShading: true } });
  if (Th.hull) put({ feetPosition: { x: cx, y: -60, z: cz }, primitive: { kind: "box", width: span.x1 - span.x0 - 120, height: 50, depth: span.z1 - span.z0 }, material: { color: "#241417", metalness: 0.6, roughness: 0.6 } });
  if (Th.hulk) { put({ feetPosition: { x: cx + 500, y: 120, z: cz - 400 }, rotation: { pitch: 70, yaw: 30 }, primitive: { kind: "torus", radius: 260, tube: 26, radialSegments: 12, tubularSegments: 48 }, material: { color: "#8a93a3", metalness: 0.6, roughness: 0.5 } }); }
  if (Th.junk) put({ feetPosition: { x: cx, y: 40, z: cz }, fx: { script: JUNK, params: { w: (span.x1 - span.x0) / 2, d: (span.z1 - span.z0) / 2 } } });
  if (Th.ground) put({ feetPosition: { x: cx, y: Th.ground.y - 0.2, z: cz }, primitive: { kind: "box", width: 4000, height: 0.2, depth: 4000 }, material: Th.ground.water ? sea(Th.ground.color) : run.type==='planet-uranus' ? { ...sea(Th.ground.color), params:{surface:'stormSea',speed:.8,opacity:.96} } : { color: Th.ground.color, roughness: 1 }, ...(Th.ground.solid ? { physics: "static" } : {}) });
  if (Th.ground?.storm) put({ feetPosition: { x: cx, y: Th.ground.y + 0.5, z: cz }, fx: { script: STORM_FLOOR, params: { w: (span.x1 - span.x0) / 2, d: (span.z1 - span.z0) / 2 } } });
  if (Th.storm || run.planet === "uranus") put({ feetPosition: { x: 0, y: 0, z: 0 }, fx: { script: RAIN } });
  const ARRIVE = arrivalStage(run); // the far side of the gate (creator 2026-12-09): this area's planet huge ahead, the gate you came through huge behind
  const warpSky = !run.mode && run.idx !== MAIN_END && run.idx !== LADDER.length-1 && !/^capital/.test(run.type) && !INDOOR(run.type) && !!LADDER[run.idx]?.last;
  const gp = ARRIVE || (warpSky && run.planet !== "earth") /* the leaving stage hangs the world huge behind you already */ ? null : run.type === "planet-earth" ? null : run.type === "moon-finale" || run.planet === "earth" ? "earth" : run.type.startsWith("planet-") && !Th.ringCity ? null : run.planet;
  if (gp === "sun") put(orbit("sun",{x:cx,y:20,z:cz},{ feetPosition: { x: cx - 300, y: 200, z: cz - 1500 }, visibleRange: { min: 0, max: 100000 }, castShadow: false, primitive: { kind: "sphere", radius: 900, widthSegments: 48, heightSegments: 32 }, material: { color: "#fff2c0", emissive: "#ff9a20", emissiveIntensity: 3.5 } })); // THE SUN fills the sky in its own space (creator 2026-12-01)
  else if (gp === "earth" && !run.type.startsWith("moon-")) { // EARTH'S UPPER AIR (creator 2026-12-01): Earth a zoomed-in sphere filling the half of the sky behind you; ahead, the Moon with a gigantic gate beyond it
    const far = { visibleRange: { min: 0, max: 100000 }, castShadow: false }, mz = span.z0 - 1300, mx = cx + 260;
    put(orbit("earth",{x:cx,y:20,z:cz},{ ...far, feetPosition: { x: cx, y: -3400, z: cz - 600 }, rotation: { yaw: ctx.random() * 360, roll: 23 }, primitive: { kind: "sphere", radius: 1500, widthSegments: 128, heightSegments: 96 }, material: { texture: GLOBE_TEX.earth, color: "#ffffff", emissive: GLOBE.earth, emissiveIntensity: 0.14, roughness: 0.9, metalness: 0 } }));
    put(orbit("air",{x:cx,y:20,z:cz},{ ...far, feetPosition: { x: cx, y: -3450, z: cz - 600 }, primitive: { kind: "sphere", radius: 1550, widthSegments: 96, heightSegments: 64 }, material: { color: "#6fb8ff", emissive: "#4a9cff", emissiveIntensity: 0.9, transparent: true, opacity: 0.16, side: "back" } })); // the thin blue limb of the air
    put(orbit("shadow",{x:cx,y:20,z:cz},{ ...far, feetPosition: { x: cx, y: -3950, z: cz - 600 }, primitive: { kind: "sphere", radius: 1600, widthSegments: 128, heightSegments: 96 }, material: { color: "#000000", roughness: 1, metalness: 0 } })); // THE SHADOW (creator 2026-12-01: "cel shade black where all the shadow is"): a black ball sunk under Earth swallows its rim, leaving one lit circle facing the stage. feetPosition is a ball's BOTTOM: Earth's centre is 1900 m down, never around you
    put(orbit("moon",{x:cx,y:20,z:cz},{ ...far, feetPosition: { x: mx, y: 260, z: mz }, rotation: { yaw: 40 }, primitive: { kind: "sphere", radius: 230, widthSegments: 64, heightSegments: 48 }, material: { texture: "cdn/texture-lunar-regolith-craters.png", repeat: [3, 2], color: "#d8d6d0", emissive: "#8a8880", emissiveIntensity: 0.15, roughness: 1, metalness: 0 } })); // the Moon
    put({ ...far, feetPosition: { x: mx + 120, y: 520, z: mz - 1250 }, pivot: "center", primitive: { kind: "torus", radius: 820, tube: 70, radialSegments: 16, tubularSegments: 96 }, material: { color: "#3a3f4a", metalness: 0.85, roughness: 0.35, emissive: "#2ad8ff", emissiveIntensity: 0.6 } }); // THE GATE: a ring that dwarfs the Moon
    put({ ...far, feetPosition: { x: mx + 120, y: 520, z: mz - 1260 }, pivot: "center", primitive: { kind: "circle", radius: 760, segments: 96 }, material: { color: "#7fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.4, transparent: true, opacity: 0.22, side: "double" } }); // its event face glowing behind the Moon
    for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.283; put({ ...far, feetPosition: { x: mx + 120 + Math.cos(a) * 820, y: 520 + Math.sin(a) * 820, z: mz - 1180 }, pivot: "center", rotation: { roll: (a * 180) / Math.PI }, primitive: { kind: "box", width: 60, height: 190, depth: 90 }, material: { color: "#22262e", metalness: 0.8, roughness: 0.4, emissive: "#ffb030", emissiveIntensity: q % 2 ? 0 : 1.2 } }); } } // anchor blocks with amber running lights
  else if (gp) { const big = gp === "earth"; put(orbit(gp,{x:cx,y:20,z:cz},{ feetPosition: big && !run.type.startsWith("moon-") ? { x: cx, y: -1900, z: cz - 600 } : { x: cx - 420, y: 260, z: cz - 760 }, visibleRange: { min: 0, max: 100000 }, castShadow: false, pivot: "center", rotation: globeAxis(gp,{x:cx-420,y:620,z:cz-760},{x:cx,y:20,z:cz},ctx.random()*360), primitive: { kind: "sphere", radius: big && !run.type.startsWith("moon-") ? 1500 : 360, widthSegments: 96, heightSegments: 64 }, material: { texture: GLOBE_TEX[gp], color: "#ffffff", emissive: GLOBE[gp], emissiveIntensity: 0.12, roughness: 0.9, metalness: 0 } }));
    if (!big || run.type.startsWith("moon-")) for (const sp of plateSpecs(gp, { x: cx - 420, y: 620, z: cz - 760 }, 360, { x: cx, y: 20, z: cz }, true)) put(sp);
  }
  if (Th.bigSun) { // Mercury keeps the oversized solar disc in the chart itself.
    put({ feetPosition: { x: cx, y: 60, z: cz }, light: { kind: "point", color: "#ffd890", intensity: 6, distance: 900 } }); }
  if (Th.sunPlate) { // ON THE SUN (creator 2026-12-09: "this platform is essentially ON the sun... show what would be seen of the other planetary bodies"): no sun overhead, the photosphere is the ground; flares arch off the horizon, a corona haze rings it, and the whole system hangs in the black above along one ecliptic band. Sizes exaggerated so each reads (Savi's picks)
    const far = { visibleRange: { min: 0, max: 100000 }, castShadow: false };
    put({ ...far, feetPosition: { x: cx, y: -40, z: cz }, primitive: { kind: "cylinder", radiusTop: 3200, radiusBottom: 3200, height: 260, radialSegments: 64, openEnded: true }, material: { color: "#ffb040", emissive: "#ff7a10", emissiveIntensity: 1.6, transparent: true, opacity: 0.28, side: "back", depthWrite: false } }); // corona haze on the horizon
    put({ ...far, feetPosition: { x: cx, y: -40, z: cz }, primitive: { kind: "cylinder", radiusTop: 3000, radiusBottom: 3000, height: 90, radialSegments: 64, openEnded: true }, material: { color: "#fff0b0", emissive: "#ffc040", emissiveIntensity: 2.5, transparent: true, opacity: 0.35, side: "back", depthWrite: false } }); // the brighter limb
    for (let q = 0; q < 7; q++) { const a = (q / 7) * 6.283 + ctx.random() * 0.5, d = 1500 + ctx.random() * 900, R = 140 + ctx.random() * 260;
      put({ ...far, feetPosition: { x: cx + Math.cos(a) * d, y: -20, z: cz + Math.sin(a) * d }, pivot: "center", rotation: { yaw: -a * 57.3 + 90 + (ctx.random() - 0.5) * 50 }, primitive: { kind: "torus", radius: R, tube: 10 + ctx.random() * 16, radialSegments: 10, tubularSegments: 48, arc: Math.PI }, material: { color: "#ffd080", emissive: q % 2 ? "#ff5a10" : "#ff8a20", emissiveIntensity: 3.2 } }); } // solar prominences
  } // The voyage sky below owns all nine planets, including on the Sun deck.
  run.sunDeck = Th.sunPlate ? { x: cx, z: cz, y: Th.ground.y } : null; // units that slip off the deck hop back up (creator 2026-12-04: "smart enough to know better than to stand on the sun")
  if (Th.sunPlate) { // the platform drinks the radiation: glowing absorber vanes ring the field, a corona boils below (creator 2026-12-01)
    put({ feetPosition: { x: cx, y: -60, z: cz }, visibleRange: { min: 0, max: 100000 }, castShadow: false, primitive: { kind: "sphere", radius: 50, widthSegments: 32, heightSegments: 16 }, scale: { x: 40, y: 0.6, z: 40 }, material: { color: "#ffd070", emissive: "#ff6a10", emissiveIntensity: 2.5 } });
    for (let q = 0; q < 16; q++) { const a = (q / 16) * 6.283, rx = (span.x1 - span.x0) / 2 + 30, rz = (span.z1 - span.z0) / 2 + 30;
      put({ feetPosition: { x: cx + Math.cos(a) * rx, y: -2, z: cz + Math.sin(a) * rz }, rotation: { yaw: -a * 57.3 }, castShadow: false, primitive: { kind: "box", width: 3, height: 34 + (q % 3) * 10, depth: 14 }, material: { color: "#2a1a10", emissive: "#ffb030", emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.3 } }); } }
  if (Th.venusClouds) put({ feetPosition: { x: cx, y: -2, z: cz }, fx: { script: VENUS_CLOUDS, params: { w: (span.x1 - span.x0) / 2, d: (span.z1 - span.z0) / 2 } } }); // Venus: the acid cloud deck rolling under the temples
  if (Th.terraformed) { // Mars (creator 2026-11-23): terraformed, water and a breathable sky: lakes, hardy scrub, lichen, grazers
    for (let q = 0; q < 6; q++) { const x = span.x0 + ctx.random() * (span.x1 - span.x0), z = span.z0 + ctx.random() * (span.z1 - span.z0), r = 18 + ctx.random() * 30;
      if ((run.cityRooms ?? []).some((c) => Math.hypot(c.x - x, c.z - z) < c.S / 2 + r)) continue;
      put({ feetPosition: { x, y: -0.5, z }, primitive: { kind: "cylinder", radiusTop: r, radiusBottom: r, height: 0.1, radialSegments: 32 }, material: sea("#2d6a8a",.9,.3) });
      put({ feetPosition: { x, y: -0.5, z }, primitive: { kind: "cylinder", radiusTop: r + 6, radiusBottom: r + 6, height: 0.06, radialSegments: 32 }, material: { color: "#4f6b2c", roughness: 1 } }); }
    for (let q = 0; q < 70; q++) { const x = span.x0 + ctx.random() * (span.x1 - span.x0), z = span.z0 + ctx.random() * (span.z1 - span.z0), sc = 0.6 + ctx.random() * 1.4;
      if ((run.cityRooms ?? []).some((c) => Math.abs(c.x - x) < c.S / 2 && Math.abs(c.z - z) < c.S / 2)) continue;
      if (q % 3) put({ feetPosition: { x, y: -0.5, z }, primitive: { kind: "icosahedron", radius: 1.2 * sc, detail: 0 }, scale: { x: 1, y: 0.6, z: 1 }, material: { color: pick(ctx, ["#5d7a34", "#7a8a3a", "#4b6a3a", "#8a6a3a"]), roughness: 1, flatShading: true } });
      else put({ feetPosition: { x, y: -0.5, z }, primitive: { kind: "cylinder", radiusTop: 3 * sc, radiusBottom: 3 * sc, height: 0.08, radialSegments: 7 }, material: { color: pick(ctx, ["#9aa04a", "#c4b05a", "#6f8a4a"]), roughness: 1 } }); }
    for (let q = 0; q < 8; q++) { const r = run.cityRooms[1 + (q % Math.max(1, run.cityRooms.length - 1))] ?? run.cityRooms[0], a = ctx.random() * 6.283, x = r.x + Math.cos(a) * (r.S / 2 + 14), z = r.z + Math.sin(a) * (r.S / 2 + 14);
      put({ feetPosition: { x, y: -0.5, z }, behavior: "scripts/mars-grazer.js", state: { home: { x, z } }, primitive: { kind: "capsule", radius: 0.7, halfHeight: 0.9 }, rotation: { roll: 90 }, pivot: "center", material: { color: "#b88a5a", roughness: 0.9 },
        children: [{ id: "head", feetPosition: { x: 0, y: 1.6, z: -0.3 }, primitive: { kind: "sphere", radius: 0.5 }, material: { color: "#a07048" } }, ...[-1, 1].flatMap((sd) => [{ id: `leg${sd}a`, feetPosition: { x: -0.8, y: -0.2, z: sd * 0.4 }, primitive: { kind: "cylinder", radiusTop: 0.15, radiusBottom: 0.12, height: 1 }, rotation: { roll: -90 }, material: { color: "#7a5a3a" } }, { id: `leg${sd}b`, feetPosition: { x: -0.8, y: 0.9, z: sd * 0.4 }, primitive: { kind: "cylinder", radiusTop: 0.15, radiusBottom: 0.12, height: 1 }, rotation: { roll: -90 }, material: { color: "#7a5a3a" } }])] }); }
  }
  if (Th.ringCity) { // Saturn (creator 2026-11-23): a strange city out in the rings: the ice band runs level with the decks,
    // towers rise off every deck and hang upside down beneath it, arches leap between them (shapes my picks)
    put({ feetPosition: { x: cx, y: -2, z: cz }, fx: { script: RINGS, params: { w: (span.x1 - span.x0) / 2 + 400, d: (span.z1 - span.z0) / 2 + 400 } } });
    for (const r of run.cityRooms ?? []) for (let q = 0; q < 3; q++) { const a = ctx.random() * 6.283, d = r.S / 2 + 6 + ctx.random() * 10, x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d, hh = 25 + ctx.random() * 60;
      put({ feetPosition: { x, y: 0, z }, primitive: { kind: "cylinder", radiusTop: 1.5 + ctx.random() * 2, radiusBottom: 4, height: hh, radialSegments: 6 }, material: { color: "#d8c49a", metalness: 0.4, roughness: 0.5 }, children: [{ id: "cap", feetPosition: { x: 0, y: hh, z: 0 }, primitive: { kind: "sphere", radius: 2.5 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 2 } }] });
      put({ feetPosition: { x, y: -hh * 0.7, z }, primitive: { kind: "cone", radius: 4, height: hh * 0.7, radialSegments: 6 }, rotation: { pitch: 180 }, pivot: "center", material: { color: "#a8925e", metalness: 0.4, roughness: 0.6 } }); }
    for (const r of (run.cityRooms ?? []).slice(1)) put({ feetPosition: { x: r.x, y: 0, z: r.z }, primitive: { kind: "torus", radius: r.S / 2 + 10, tube: 1.2, radialSegments: 8, tubularSegments: 48, arc: 3.1416 }, material: { color: "#e3c890", emissive: "#ffd84a", emissiveIntensity: 0.3, metalness: 0.5 } });
  }
  if (Th.colony) { // THE SETTLEMENT (creator 2026-12-04: "blocks of buildings or atleast downward port covers on barren inhabited places"): squat blocks and hatches sunk into the ground on the empty cells beside the fight, never over a room, so the air above the platforms stays clear
    const used = new Set(L.cells.map((c) => c.i + "," + c.j)), spots = [];
    for (const c of L.cells) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = (c.i + di) + "," + (c.j + dj); if (!used.has(k)) { used.add(k); spots.push({ x: (c.i + di) * PITCH, z: -(c.j + dj) * PITCH }); } }
    const gy = Th.ground?.y ?? -0.5, WALL = { color: "#8a8a90", roughness: 0.9, metalness: 0.2 }, LIT = { color: "#ffd890", emissive: "#ffb040", emissiveIntensity: 1.6 };
    const roll = ctx.random(), lots = roll < 0.35 ? 0 : roll < 0.65 ? 1 + Math.floor(ctx.random() * 2) : 4 + Math.floor(ctx.random() * 4), outpost = lots < 3; // how lived-in (creator 2026-12-04: "stages where almost no one lives should have few to no obvious habitations"): my picks: 35% nobody, 30% an outpost of hatches and one shed, 35% a settlement of 4-7 lots
    spots.slice(0, lots).forEach((p, n) => { // 3-4 blocks and 2 hatches a lot; an outpost lot is hatches and a single low shed
      for (let b = 0; b < (outpost ? (n ? 0 : 1) : 3 + (n % 2)); b++) { const w = 8 + ctx.random() * 10, d = 8 + ctx.random() * 10, h = outpost ? 3 + ctx.random() * 2 : 5 + ctx.random() * (b ? 10 : 20), x = p.x + (ctx.random() - 0.5) * 34, z = p.z + (ctx.random() - 0.5) * 34;
        put(cityBit({ feetPosition: { x, y: gy, z }, rotation: { yaw: Math.round(ctx.random() * 3) * 90 + (ctx.random() - 0.5) * 8 }, primitive: { kind: "box", width: w, height: h, depth: d }, material: WALL, physics: "static", castShadow: false,
          children: [{ feetPosition: { x: 0, y: h * 0.62, z: -d / 2 - 0.05 }, primitive: { kind: "box", width: w * 0.7, height: 0.5, depth: 0.1 }, material: LIT }, { feetPosition: { x: 0, y: h, z: 0 }, primitive: { kind: "box", width: w * 0.3, height: 1.2, depth: d * 0.3 }, material: { color: "#5a5a60", roughness: 0.8, metalness: 0.4 } }] }, w, h, d)); } // a lit window band and a roof vent
      for (let q = 0; q < 2; q++) { const x = p.x + (q ? 16 : -16), z = p.z + (ctx.random() - 0.5) * 20;
        put({ feetPosition: { x, y: gy, z }, primitive: { kind: "cylinder", radiusTop: 4.2, radiusBottom: 4.6, height: 0.5, radialSegments: 16 }, material: { color: "#4a4c52", metalness: 0.6, roughness: 0.5 }, physics: "static",
          children: [{ feetPosition: { x: 0, y: 0.5, z: 0 }, primitive: { kind: "cylinder", radiusTop: 3.2, radiusBottom: 3.4, height: 0.25, radialSegments: 16 }, material: { color: Th.trim, metalness: 0.5, roughness: 0.5 } },
            { feetPosition: { x: 0, y: 0.78, z: 0 }, primitive: { kind: "box", width: 6.2, height: 0.12, depth: 0.5 }, material: { color: "#e8b830", emissive: "#e8b830", emissiveIntensity: 0.6 } }] }); } // a downward port: rim, lid, a yellow hazard bar
    }); }
  if (Th.city) { const e = at(L.exit); for (let q = 0; q < 9; q++) { const a = q * 0.7, r = 40 + (q % 3) * 14, hgt = 30 + ((q * 37) % 50);
    put({ feetPosition: { x: e.x + Math.cos(a) * r, y: 0, z: e.z - 30 + Math.sin(a) * r * 0.5 - 40 }, primitive: { kind: "cone", radius: 4 + (q % 3), height: hgt, radialSegments: 8 }, material: { color: "#eef2ff", emissive: "#9fe8ff", emissiveIntensity: 0.25, metalness: 0.3, roughness: 0.4 } }); } }
  // the exit: a ring gate, dark until the stage is clear
  const e0 = at(L.exit), lastStage = run.idx === MAIN_END || run.idx === LADDER.length - 1, gateName = run.mode ? (run.mode === "quick" ? "MISSION EXIT" : "ARENA EXIT") : run.sunWatch ? "NEXT WATCH" : lastStage ? (run.idx === MAIN_END ? "THE ELVEN CITY" : "THE SUN GATE · SHUT IT") : LADDER[run.idx]?.last ? `WARP GATE → ${NAME[ROUTE[LADDER[run.idx]?.pi + 1]?.planet] ?? "?"}` : "EXIT";
  // arena (Savi 2026-11-23, player test): the menu gate stands in the start room behind the drop, not 370 m off in the far room, so a pilot can step out between waves
  const s0 = at(0), e = run.mode === "arena" ? { x: s0.x, z: s0.z + Math.max(18, sizes[0] / 2 - 4) + 10 } : e0;
  run.gate = { x: e.x, z: e.z - 10 };
  // each stage's end reads as what it is (creator #227200): a derelict's airlock porthole, a mid-planet stage's Arcadia dock bay, a planet's last stage THE GATE, moon-sized in the sky
  const endKind = run.mode || lastStage || /^capital/.test(run.type) ? "ring" : INDOOR(run.type) ? "airlock" : warpSky ? "warp" : "dock";
  run.endKind = endKind;
  const DARK = { color: "#30343c", emissive: "#30343c", emissiveIntensity: 0.2, metalness: 0.7 }, HULL = { color: "#3a3f38", metalness: 0.7, roughness: 0.55 };
  let label = endKind === "airlock" ? "AIRLOCK · TO THE ARCADIA HANGAR" : endKind === "dock" ? "ENTER ARCADIA DOCK" : endKind === "warp" ? gateName.replace("WARP GATE", "THE GATE") : gateName, labelY = 19;
  if (endKind === "airlock") { // a round porthole cut in a bulkhead: the Arcadia's hangar is docked on the other side of the hull
    const wz = e.z - 12, R = 5.5, cy = 6;
    for (const sx of [-1, 1]) put({ feetPosition: { x: e.x + sx * 11.25, y: 0, z: wz }, physics: "static", primitive: { kind: "box", width: 11.5, height: 16, depth: 1.4 }, material: HULL });
    put({ feetPosition: { x: e.x, y: cy + R - 0.2, z: wz }, physics: "static", primitive: { kind: "box", width: 11, height: 16 - (cy + R - 0.2), depth: 1.4 }, material: HULL });
    for (const sx of [-1, 1]) put({ feetPosition: { x: e.x + sx * (R + 1.2), y: 0, z: wz + 0.5 }, primitive: { kind: "box", width: 0.6, height: cy + R, depth: 0.6 }, material: { color: "#d8c040", emissive: "#ffb020", emissiveIntensity: 0.6 } }); // hazard posts either side
    put({ feetPosition: { x: e.x, y: cy, z: wz - 0.9 }, pivot: "center", primitive: { kind: "circle", radius: R - 0.3, segments: 40 }, material: { color: "#050806", emissive: "#2a6a3a", emissiveIntensity: 0.4, side: "double" } }); // the tube behind the glass
    run.gateId = put({ feetPosition: { x: e.x, y: cy, z: wz + 0.75 }, primitive: { kind: "torus", radius: R, tube: 0.6, radialSegments: 10, tubularSegments: 40 }, pivot: "center", material: DARK });
    for (let q = 0; q < 8; q++) { const a = q * 0.785; put({ feetPosition: { x: e.x + Math.cos(a) * (R + 0.9), y: cy + Math.sin(a) * (R + 0.9), z: wz + 0.9 }, pivot: "center", primitive: { kind: "cylinder", radiusTop: 0.35, radiusBottom: 0.35, height: 0.5, radialSegments: 8 }, rotation: { pitch: 90 }, material: { color: "#8a8f86", metalness: 0.9, roughness: 0.3 } }); } // bolts round the seal
    labelY = 14;
  } else if (endKind === "dock") { // a landing pad for ships (creator #227450): an octagon deck full of blast vents, scaffold towers at four corners with catch arms that hold the Arcadia
    const gx = e.x, gz = e.z - 10, PR = 17, STEEL = { color: "#4a505c", metalness: 0.75, roughness: 0.45 }, RUST = { color: "#6a4a34", metalness: 0.6, roughness: 0.7 };
    put({ feetPosition: { x: gx, y: 0, z: gz }, physics: "static", primitive: { kind: "cylinder", radiusTop: PR, radiusBottom: PR + 0.6, height: 0.35, radialSegments: 8 }, rotation: { yaw: 22.5 }, material: STEEL });
    for (let ix = -3; ix <= 3; ix++) for (let iz = -3; iz <= 3; iz++) { if (Math.hypot(ix, iz) > 3.2 || (Math.abs(ix) < 1 && Math.abs(iz) < 1)) continue; put({ feetPosition: { x: gx + ix * 4, y: 0.36, z: gz + iz * 4 }, primitive: { kind: "box", width: 2.6, height: 0.03, depth: 2.6 }, material: { color: "#0a0b0d", emissive: "#ff6a20", emissiveIntensity: 0.15, roughness: 1 }, castShadow: false }); } // blast vent grates: dark holes the thrusters blow through
    for (let q = 0; q < 8; q++) { const a = q * 0.785 + 0.39; put({ feetPosition: { x: gx + Math.cos(a) * (PR - 1.2), y: 0.37, z: gz + Math.sin(a) * (PR - 1.2) }, primitive: { kind: "cylinder", radiusTop: 0.35, radiusBottom: 0.35, height: 0.12, radialSegments: 8 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 1.2 } }); } // edge lights
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const tx = gx + sx * (PR + 4), tz = gz + sz * (PR + 4), H = 24;
      for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) put({ feetPosition: { x: tx + ox, y: 0, z: tz + oz }, physics: "static", primitive: { kind: "box", width: 0.5, height: H, depth: 0.5 }, material: STEEL });
      for (let h = 3; h < H; h += 4) { put({ feetPosition: { x: tx, y: h, z: tz - 1.4 }, primitive: { kind: "box", width: 3.3, height: 0.35, depth: 0.35 }, material: RUST }); put({ feetPosition: { x: tx, y: h + 2, z: tz + 1.4 }, primitive: { kind: "box", width: 3.3, height: 0.35, depth: 0.35 }, material: RUST }); put({ feetPosition: { x: tx - 1.4, y: h + 1, z: tz }, primitive: { kind: "box", width: 0.35, height: 0.35, depth: 3.3 }, material: RUST }); } // lattice braces
      const yaw = Math.atan2(-sx, -sz) * 57.2958; // catch arm reaching in over the pad, a clamp at its end
      put({ feetPosition: { x: tx - sx * 4, y: H - 1, z: tz - sz * 4 }, rotation: { yaw }, primitive: { kind: "box", width: 1.4, height: 1.4, depth: 11 }, material: STEEL });
      put({ feetPosition: { x: tx - sx * 7.6, y: H - 3.4, z: tz - sz * 7.6 }, rotation: { yaw }, primitive: { kind: "box", width: 2.4, height: 2.4, depth: 1.2 }, material: { color: "#d8c040", emissive: "#ffb020", emissiveIntensity: 0.5, metalness: 0.6 } });
      put({ feetPosition: { x: tx, y: H, z: tz }, primitive: { kind: "sphere", radius: 0.6, widthSegments: 10, heightSegments: 8 }, material: { color: "#ff3a2a", emissive: "#ff3a2a", emissiveIntensity: 3 }, light: { kind: "point", color: "#ff6a3a", intensity: 2, distance: 18 } }); } // beacon on each tower
    run.gateId = put({ feetPosition: { x: gx, y: 0.37, z: gz }, primitive: { kind: "ring", innerRadius: 5.5, outerRadius: 7.5, thetaSegments: 32 }, rotation: { pitch: -90 }, material: { ...DARK, side: "double" }, castShadow: false }); // the landing circle: dark, lit when the Arcadia is on station
    labelY = 27;
  } else run.gateId = put({ feetPosition: { x: e.x, y: 0, z: e.z - 10 }, primitive: { kind: "torus", radius: 8, tube: 0.9, radialSegments: 10, tubularSegments: 40 }, pivot: "center", material: DARK });
  if (endKind === "warp" && run.planet !== "earth") { // THE GATE: a ring the size of a small moon hanging past the exit, along the way you came (creator #227200)
    const s0b = at(0); let dx = e0.x - s0b.x, dz = e0.z - s0b.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; if (dl < 2) { dx = 0; dz = -1; }
    const far = { visibleRange: { min: 0, max: 100000 }, castShadow: false }, GD = 7000, gx = e0.x + dx * GD, gz = e0.z + dz * GD, gy = 900, yaw = Math.atan2(dx, dz) * 57.2958, GR = 2600;
    // HUGE-MONGOUS (creator 2026-12-09: "like a teeny halo ring"): a flat Halo band 2.6 km across, its inner face a glowing ribbon, tilted so you see the far side's lit arc over the near rim; the planet you're leaving fills the sky behind you
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90, roll: 0 }, primitive: { kind: "cylinder", radiusTop: GR + 60, radiusBottom: GR + 60, height: 420, radialSegments: 160, openEnded: true }, material: { color: "#2c313b", metalness: 0.9, roughness: 0.35, emissive: "#1a2a3a", emissiveIntensity: 0.3, side: "double" } }); // the hull band
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90, roll: 0 }, primitive: { kind: "cylinder", radiusTop: GR, radiusBottom: GR, height: 360, radialSegments: 160, openEnded: true }, material: { color: "#9fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.1, roughness: 0.6, side: "back" } }); // the inner ribbon, lit
    for (const sgn of [-1, 1]) put({ ...far, feetPosition: { x: gx + dx * sgn * 215, y: gy, z: gz + dz * sgn * 215 }, pivot: "center", rotation: { yaw }, primitive: { kind: "torus", radius: GR + 40, tube: 34, radialSegments: 8, tubularSegments: 160 }, material: { color: "#22262e", metalness: 0.9, roughness: 0.3, emissive: "#ffb030", emissiveIntensity: 0.7 } }); // amber rim walls either edge
    if (run.planet && GLOBE_TEX[run.planet]) { const bx = e0.x - dx * 5200, bz = e0.z - dz * 5200; put(orbit(run.planet,{x:e0.x,y:20,z:e0.z},{ ...far, feetPosition: { x: bx, y: -900, z: bz }, pivot: "center", rotation: globeAxis(run.planet,{ x: bx, y: 2500, z: bz }, { x: e0.x, y: 20, z: e0.z },ctx.random()*360), primitive: { kind: "sphere", radius: 3400, widthSegments: 128, heightSegments: 96 }, material: { texture: GLOBE_TEX[run.planet], color: "#ffffff", emissive: GLOBE[run.planet] ?? "#3050c0", emissiveIntensity: 0.18, roughness: 0.9, metalness: 0 } })); for (const sp of plateSpecs(run.planet, { x: bx, y: 2500, z: bz }, 3400, { x: e0.x, y: 20, z: e0.z }, true)) put(sp); } // the world you're leaving, huge behind you
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw }, primitive: { kind: "torus", radius: GR + 70, tube: 40, radialSegments: 8, tubularSegments: 160 }, material: { color: "#3a3f4a", metalness: 0.85, roughness: 0.35, emissive: "#2ad8ff", emissiveIntensity: 0.5 } });
    put({ ...far, feetPosition: { x: gx + dx * 8, y: gy, z: gz + dz * 8 }, pivot: "center", rotation: { yaw }, primitive: { kind: "circle", radius: GR - 20, segments: 160 }, material: { color: "#7fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.2, transparent: true, opacity: 0.12, side: "double" } });
    for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.283, ox = Math.cos(a) * GR, oy = Math.sin(a) * GR; put({ ...far, feetPosition: { x: gx + ox * dz, y: gy + oy, z: gz - ox * dx }, pivot: "center", rotation: { yaw, roll: (a * 180) / Math.PI }, primitive: { kind: "box", width: 160, height: 300, depth: 520 }, material: { color: "#22262e", metalness: 0.8, roughness: 0.4, emissive: "#ffb030", emissiveIntensity: q % 2 ? 0 : 1.2 } }); }
  }
  if (run.planet && SKYMAP.bodies[run.planet] && !INDOOR(run.type) /* the Sun stage hangs the voyage sky too (creator 2026-12-09): Mercury and Venus as discs, the rest as stars */ && !(run.planet === "earth" && run.type.startsWith("planet-"))) { // THE VOYAGE SKY (creator lock-in 2026-12-09): one map, every stage hangs what you'd really see from here: every other world at its bearing from the route, sized from its true distance through the eye's caricature. Story reads the real orbits
    const s0m = at(0); let dx = e0.x - s0m.x, dz = e0.z - s0m.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; if (dl < 2) { dx = 0; dz = -1; }
    const warpOut = endKind === "warp" && run.planet !== "earth";
    { const S = ctx.place.state, when = arrivalStage(run) ? "arrive" : warpOut ? "depart" : run.si > 0 ? "lookback" : "idle", seen = S.arcLore ?? [], WHO = { norich: "NORICH", mayve: "MAYVE", pilot: "PILOT", signal: "◈ SIGNAL" }; // the sky gets a voice (creator lock-in 2026-12-09): one line a stage about what hangs up there, its search phrase in CAPS; the signal is the beings themselves
      const ln = !run.mode ? (loreLine(ctx, run.planet, when, seen) ?? loreLine(ctx, run.planet, "idle", seen) ?? (ctx.random() < 0.35 ? loreLine(ctx, run.planet, "ending", seen) : null)) : null;
      if (ln) {
        // Square probe photos are crew inserts, not opaque textures to wrap over the entire globe.
        const insert = SKYMAP.plates?.[run.planet]?.slice(1).find(p => p.id === ln.feature);
        if (insert) run.probe = { image:insert.tex, line:ln.text };
        (run.news ??= []).push(`${WHO[ln.who] ?? "CREW"} · ${ln.text}`); S.arcLore = [...seen, ln.id].slice(-120); } }
    const vx = cx-420-s0m.x, vz = cz-760-s0m.z;
    const nearGlobe = gp && gp !== "earth" && gp !== "sun" ? { az:Math.atan2(dx*vz-dz*vx,dx*vx+dz*vz)*180/Math.PI, width:gp === "saturn" ? 48 : 31 } : null;
    for (const sp of skySpecs(run.planet, (s0m.x + e0.x) / 2, (s0m.z + e0.z) / 2, dx, dz, { tex: GLOBE_TEX, col: GLOBE, ring: RING_TEX }, { nearGlobe, homeAhead: arrivalStage(run), homeBehind: warpOut, real: !!run.story && !run.mode, day: ctx.place.state.arcVoy?.totalDay ?? 1, bigSun: !!Th.bigSun && !Th.sunPlate })) put(sp);
    if (!run.mode && !["earth", "sun"].includes(run.planet)) { const n = LADDER.filter((x) => x.planet === run.planet).length, G = SKYMAP.gate, surf = run.type.startsWith("planet-") ? 1 : 0; // the two gates of this leg, shrinking a stage at a time as you fly away from one and toward the other
      if (run.planet !== "neptune" && !arrivalStage(run)) { const k = Math.max(1, run.si) + surf, GR = gateScale(k); for (const sp of gateSpecs(s0m.x - dx * G.dist, G.y + k * 500, s0m.z - dz * G.dist, dx, dz, GR)) put(sp); }
      if (!warpOut) { const k = Math.max(1, n - 1 - run.si) + surf, GR = gateScale(k); for (const sp of gateSpecs(e0.x + dx * G.dist, G.y + k * 500, e0.z + dz * G.dist, dx, dz, GR)) put(sp); } } }
  if (arrivalStage(run)) { // ARRIVAL (creator 2026-12-09): "a huge planet of whatever in front, plus all the planets you can see from the front, then a hugemongous gate you just came from", and past it the planet you left
    const s0a = at(0); let dx = e0.x - s0a.x, dz = e0.z - s0a.z; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl; if (dl < 2) { dx = 0; dz = -1; }
    const far = { visibleRange: { min: 0, max: 100000 }, castShadow: false }, yaw = Math.atan2(dx, dz) * 57.2958, GR = 2600, GD = 7000;
    const px = e0.x + dx * 6200, pz = e0.z + dz * 6200;
    put(orbit(run.planet,{x:s0a.x,y:20,z:s0a.z},{ ...far, feetPosition: { x: px, y: -700, z: pz }, pivot: "center", rotation: globeAxis(run.planet,{ x: px, y: 2900, z: pz }, { x: s0a.x, y: 20, z: s0a.z },ctx.random()*360), primitive: { kind: "sphere", radius: 3600, widthSegments: 128, heightSegments: 96 }, material: { texture: GLOBE_TEX[run.planet], color: "#ffffff", emissive: GLOBE[run.planet] ?? "#3050c0", emissiveIntensity: 0.18, roughness: 0.9, metalness: 0 } })); for (const sp of plateSpecs(run.planet, { x: px, y: 2900, z: pz }, 3600, { x: s0a.x, y: 20, z: s0a.z }, true)) put(sp); // this area's planet, filling the sky ahead
    const gx = s0a.x - dx * GD, gz = s0a.z - dz * GD, gy = 900; // the gate you came through, behind the drop point
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90 }, primitive: { kind: "cylinder", radiusTop: GR + 60, radiusBottom: GR + 60, height: 420, radialSegments: 160, openEnded: true }, material: { color: "#2c313b", metalness: 0.9, roughness: 0.35, emissive: "#1a2a3a", emissiveIntensity: 0.3, side: "double" } });
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90 }, primitive: { kind: "cylinder", radiusTop: GR, radiusBottom: GR, height: 360, radialSegments: 160, openEnded: true }, material: { color: "#9fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.1, roughness: 0.6, side: "back" } });
    for (const sgn of [-1, 1]) put({ ...far, feetPosition: { x: gx + dx * sgn * 215, y: gy, z: gz + dz * sgn * 215 }, pivot: "center", rotation: { yaw }, primitive: { kind: "torus", radius: GR + 40, tube: 34, radialSegments: 8, tubularSegments: 160 }, material: { color: "#22262e", metalness: 0.9, roughness: 0.3, emissive: "#ffb030", emissiveIntensity: 0.7 } });
    put({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw }, primitive: { kind: "circle", radius: GR - 20, segments: 160 }, material: { color: "#7fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.2, transparent: true, opacity: 0.12, side: "double" } }); // its event face, still shimmering
    for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.283, ox = Math.cos(a) * GR, oy = Math.sin(a) * GR; put({ ...far, feetPosition: { x: gx + ox * dz, y: gy + oy, z: gz - ox * dx }, pivot: "center", rotation: { yaw, roll: (a * 180) / Math.PI }, primitive: { kind: "box", width: 160, height: 300, depth: 520 }, material: { color: "#22262e", metalness: 0.8, roughness: 0.4, emissive: "#ffb030", emissiveIntensity: q % 2 ? 0 : 1.2 } }); }
  }
  put({ feetPosition: { x: e.x, y: labelY, z: e.z - 10 + (endKind === "airlock" ? -1 : 0) }, vector: `<svg viewBox='0 0 300 40' width='14m'><rect x='2' y='2' width='296' height='36' rx='4' fill='#0c0a12' stroke='${Th.trim}' stroke-width='3'/><text x='150' y='28' text-anchor='middle' font-family='display' font-size='${label.length > 24 ? 17 : 22}' fill='${Th.trim}'>${label}</text></svg>`, rotation: { yaw: 0 } });
  // the secret: a small capsule tucked behind cover in a side room; scanners mark it once the room's clear
  const sp = at(L.secret), sh = sizes[L.secret] / 2 - 6, sx = sp.x + (ctx.random() < 0.5 ? -sh : sh), sz = sp.z + (ctx.random() < 0.5 ? -sh : sh);
  cover(put, ctx, { ...Th, cover: Th.cover === "pillar" ? "crate" : Th.cover }, sx + Math.sign(sp.x - sx) * 5, sz + Math.sign(sp.z - sz) * 5);
  run.secret = { x: sx, z: sz, got: false };
  run.secretId = put({ feetPosition: { x: sx, y: 0, z: sz }, primitive: { kind: "cylinder", radiusTop: 0.8, radiusBottom: 0.8, height: 1.8 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 0.8, metalness: 0.8, roughness: 0.3 },
    children: [{ id: "ret", visible: false, feetPosition: { x: 0, y: 4, z: 0 }, vector: `<svg viewBox='0 0 100 100' width='4m' billboard='full'><circle cx='50' cy='50' r='34' fill='none' stroke='#ffd84a' stroke-width='5' filter='drop-shadow(0 0 4 #ffb020)'/><path d='M50 4V30M50 70V96M4 50H30M70 50H96' stroke='#ffd84a' stroke-width='5'/></svg>` }] });
  // where the foes stand: every room but the start
  run.rooms = L.cells.map((_, k) => ({ ...at(k), S: sizes[k] }));
  if (["planet-uranus", "planet-neptune", "planet-jupiter", "planet-mars", "planet-venus", "planet-mercury", "planet-sun", "planet-earth", "earth-orbit"].includes(run.type)) planetProps(ctx, run, put, run.type === "earth-orbit" ? "earth" : run.type.slice(7)); // creator 2026-12-01: Uranus computers and greenhouses, Neptune organic sciences
  if (Th.ringCity) ringBlocks(ctx, run, put); // Saturn's decks as city blocks on a street grid (creator 2026-12-01)
  { const X = (AR.warrant?.execs ?? []).find((x) => x.planet === run.planet); // a cuffed exec who shows up again is a BOUNTY, not another warrant (creator 2026-11-29). a field exec hides on this planet (creator 2026-11-26): a dim sigil on one spot, out he comes when a pilot stands on it
    if (X && !run.mode && run.kind === "planet" && (run.rooms?.length ?? 0) > 1) { const rr = run.rooms[1 + Math.floor(ctx.random() * (run.rooms.length - 1))], ex = rr.x + (ctx.random() - 0.5) * Math.max(4, (rr.S ?? 20) - 14), ez = rr.z + (ctx.random() - 0.5) * Math.max(4, (rr.S ?? 20) - 14);
      const rep = ctx.place.players.some((p) => p.state?.execsCaught?.includes(X.name)), BR = AR.warrant?.brass ?? {}, pk = (a) => a?.length ? a[Math.floor(ctx.random() * a.length)] : null;
      let bn = null; if (rep) { // names flagged once used, never again; a title repeats only on another planet (creator 2026-11-29)
        const ps = ctx.place.players.filter((p) => p.state), usedN = new Set(ps.flatMap((p) => p.state.brassNames ?? [])), usedT = new Set(ps.flatMap((p) => p.state.brassTitles?.[run.planet] ?? []));
        const nm = pk((BR.names ?? []).filter((n) => !usedN.has(n))) ?? (() => { const base = BR.names?.length ? BR.names : ["DALE PRUITT"], suf = ["JR.", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"]; for (let k = 0; ; k++) { const n = `${base[k % base.length]} ${suf[Math.floor(k / base.length) % suf.length]}${k >= base.length * suf.length ? ` ${Math.floor(k / (base.length * suf.length)) + 1}` : ""}`; if (!usedN.has(n)) return n; } })(), tt = pk((BR.titles ?? []).filter((t) => !usedT.has(t))) ?? pk(BR.titles) ?? "DISTRICT MANAGER";
        for (const p of ps) { p.state.brassNames = [...(p.state.brassNames ?? []), nm]; p.state.brassTitles = { ...(p.state.brassTitles ?? {}), [run.planet]: [...(p.state.brassTitles?.[run.planet] ?? []), tt] }; }
        bn = `${tt} ${nm} · ${X.name.split("· ")[1] ?? ""}`; }
      run.exec = { name: rep ? bn : X.name, kind: X.kind, ace: Math.max(1, X.ace - (rep ? 1 : 0)), x: ex, z: ez, out: null, caught: false, repeat: rep, boss: X.name };
      put({ feetPosition: { x: ex, y: 0.16, z: ez }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: 1.3, outerRadius: 1.6, thetaSegments: 6 }, material: { color: "#3a2a10", emissive: "#ffb020", emissiveIntensity: 0.5, transparent: true, opacity: 0.58 }, castShadow: false });
      put({ feetPosition: { x: ex, y: 6.5, z: ez }, visibleRange: { min: 0, max: 60 }, castShadow: false, vector: `<svg viewBox='0 0 300 88' width='15m' billboard='yaw'><rect x='3' y='3' width='294' height='82' rx='6' fill='#120c04' stroke='#ffb020' stroke-width='5'/><text x='150' y='38' text-anchor='middle' font-family='display' font-size='29' fill='#ffdf66'>T.H.R.E.A.T. OFFICE</text><text x='150' y='69' text-anchor='middle' font-family='sans-serif' font-size='22' fill='#fff3d1'>STEP ON THE HEXAGON</text></svg>` }); } } // the hexagon names itself up close (creator 2026-12-01)
  run.links = L.links; // which rooms a causeway (or, on islands, a doorway with its boarding ramp) really joins: the HUD exit arrow walks these, not every grid neighbour (Savi 2026-11-24, player test: on Jupiter the arrow pointed across a closed lip with no ramp)
  run.n = n; run.exitRoom = L.exit;
  if (Th.core) coreDress(ctx, run, put, at, sizes, L);
}
function cover(put, ctx, Th, x, z) {
  const c = Th.cover, rot = { yaw: ctx.random() * 360 };
  if (c === "rock") { const r = 3 + ctx.random() * 4; put({ feetPosition: { x, y: -r * 0.3, z }, rotation: { yaw: rot.yaw, pitch: ctx.random() * 40 }, primitive: { kind: "icosahedron", radius: r, detail: 0 }, material: { color: Th.floor, roughness: 1, flatShading: true }, physics: "static", castShadow: true }); }
  else if (c === "pillar") { put({ feetPosition: { x, y: 0, z }, primitive: { kind: "cylinder", radiusTop: 2.4, radiusBottom: 2.8, height: 12 }, material: { color: "#2c3a58", metalness: 0.6, roughness: 0.4 }, physics: "static", castShadow: true, children: [{ id: "band", feetPosition: { x: 0, y: 9, z: 0 }, primitive: { kind: "cylinder", radiusTop: 2.5, radiusBottom: 2.5, height: 0.5 }, material: { color: Th.trim, emissive: Th.trim, emissiveIntensity: 2 } }] }); }
  else if (c === "ice") { const hgt = 8 + ctx.random() * 10; put({ feetPosition: { x, y: 0, z }, primitive: { kind: "cone", radius: 3, height: hgt, radialSegments: 6 }, material: { color: "#d8fbff", emissive: "#7fe3ff", emissiveIntensity: 0.2, transparent: true, opacity: 0.85, roughness: 0.1 }, physics: "static", castShadow: true }); }
  else if (c === "turret") { put({ feetPosition: { x, y: 0, z }, rotation: rot, primitive: { kind: "box", width: 6, height: 4, depth: 6 }, material: { color: "#2a1618", metalness: 0.6 }, physics: "static", castShadow: true, children: [{ id: "gun", feetPosition: { x: 0, y: 4.5, z: -2 }, rotation: { pitch: 90 }, pivot: "center", primitive: { kind: "cylinder", radiusTop: 0.5, radiusBottom: 0.7, height: 6 }, material: { color: "#14090a", metalness: 0.8 } }, { id: "eye", feetPosition: { x: 0, y: 4, z: 0 }, primitive: { kind: "sphere", radius: 0.7 }, material: { color: Th.trim, emissive: Th.trim, emissiveIntensity: 3 } }] }); }
  else if (c === "junk") { const w = 3 + ctx.random() * 6; put({ feetPosition: { x, y: 0, z }, rotation: { yaw: rot.yaw, roll: ctx.random() * 20 }, primitive: { kind: "box", width: w, height: 3 + ctx.random() * 3, depth: 3 + ctx.random() * 3 }, material: { color: pick(ctx, ["#6a6a70", "#4b5260", "#7a5a40", "#8a8f99"]), metalness: 0.5, roughness: 0.7 }, physics: "static", castShadow: true, children: [{ id: "panel", feetPosition: { x: w / 2 + 3, y: 1.5, z: 0 }, primitive: { kind: "box", width: 6, height: 0.15, depth: 3 }, material: { color: "#1d3a8a", metalness: 0.7, roughness: 0.2, emissive: "#0a1a50", emissiveIntensity: 0.5 } }] }); }
  else { const s = 4 + Math.floor(ctx.random() * 2) * 2; put({ feetPosition: { x, y: 0, z }, rotation: rot, primitive: { kind: "box", width: s, height: s, depth: s }, material: { color: Th.walls ? "#4a5466" : "#5b6474", metalness: 0.5, roughness: 0.6 }, physics: "static", castShadow: true, children: [{ id: "stripe", feetPosition: { x: 0, y: s * 0.7, z: 0 }, primitive: { kind: "box", width: s + 0.1, height: 0.4, depth: s + 0.1 }, material: { color: Th.trim, emissive: Th.trim, emissiveIntensity: 1.5 } }] }); }
}

// ---- one mech, as main's spec draws it, with a side and an optional ring and tag over it
let ZRUN = null; // the run being built, so mech() knows the Moon from elsewhere
let BOON_HP = 1; // an alien boon/penalty on T.h.R.E.A.T. HP this stage, set by populate
// THE VOYAGE PUSHES BACK (creator 2026-11-27, story only): foe damage climbs a little each day out; some foes roll a boost in their own style
function foeStyle(E) { if (E.close || E.pounce || E.tangle) return E.speed > 9 ? "skirmish" : "brawler"; if ((E.blast ?? 0) > 0 && (E.blastRadius ?? 0) >= 6) return "artillery"; if ((E.cooldownMs ?? 2000) <= 900) return "gunner"; if ((E.speed ?? 0) > 9) return "skirmish"; return "balanced"; }
function foeBoost(ctx, kind, E, o) {
  if (!ctx.place.state.arcStory && ctx.place.state.arcNG && o.faction !== "sks" && o.faction !== "edf") return { dmg: 1, hp: AR.story?.ngPlus?.foeHp ?? 1.1 }; // Arcade NEW GAME+: foes a touch tougher (creator 2026-11-30)
  const FS = AR.story?.foeScale, V = ctx.place.state.arcVoy; if (!FS || !ctx.place.state.arcStory || !V || o.faction === "sks" || o.faction === "edf") return null;
  const d = Math.max(0, (V.totalDay ?? 1) - 1), b = { dmg: Math.min(FS.dmgCap ?? 1.6, 1 + (FS.dmgPerDay ?? 0) * d), hp: (1 + (FS.hpPerDay ?? 0) * d) * (ctx.place.state.arcNG ? (AR.story?.ngPlus?.foeHp ?? 1) : 1) };
  if (ctx.random() < Math.min(FS.boostCap ?? 0.45, (FS.boostChance ?? 0) + (FS.boostPerDay ?? 0) * d)) {
    const st = ctx.random() < 0.2 ? "balanced" : foeStyle(E ?? {}), S = FS.styles?.[st] ?? {}; b.tag = S.label ?? st;
    b.dmg = Math.min(FS.dmgCap ?? 1.6, b.dmg * (S.dmg ?? 1)); b.hp *= S.hp ?? 1; /* the cap holds after the style boost too */ if (S.spd) b.spd = S.spd; if (S.rof) b.rof = S.rof; if (S.blast) b.blast = S.blast; }
  for (const k of Object.keys(b)) if (typeof b[k] === "number") b[k] = Math.round(b[k] * 100) / 100;
  return b.dmg === 1 && b.hp === 1 && !b.tag ? null : b;
}
// SHADOW WINGMATE (creator 2026-12-04: "record my fighting data as well for a bot or two"): a pilot with a fight log
// (scripts/fight-rec.js → player.state.fightRec) gets a wingmate in their most-flown mech, holding their range,
// strafing and dodging as often as they do. Numbers below Savi's picks.
function shadowWing(ctx, run, players) {
  let made = 0; if ((players ?? []).filter((p) => p.state?.frame).length > 1) return; // AI extras fly with a solo pilot only (creator 2026-12-09: "disabled in multiplayer")
  for (const pl of players ?? []) {
    if (made >= 1) break; const R = pl.state?.fightRec; if (!R) continue;
    const rows = Object.entries(R).filter(([k, v]) => k !== "at" && v?.secs >= 60).sort((a, b) => b[1].secs - a[1].secs);
    if (!rows.length) continue;
    const [key, b] = rows[0], [frame, mode] = key.split(":");
    const A = PSPR.art ?? {}, art = A[`${frame}:${mode}`] || A[frame]; if (!art) continue;
    const n = Math.max(1, b.distN), keep = Math.max(8, Math.min(70, b.dist / n)), samples = Math.max(1, b.secs * 2);
    const prof = { keep: Math.round(keep), strafe: +Math.min(1, b.strafe / samples * 1.6).toFixed(2), dodgeEvery: Math.round(Math.max(3, Math.min(30, b.secs / Math.max(1, b.acts?.dodge ?? 0)))), air: +Math.min(1, b.air / samples).toFixed(2), pilot: pl.displayName ?? "PILOT" };
    const kind = ENEMIES.trooper ? "trooper" : Object.keys(ENEMIES).find((k) => ENEMIES[k].attack === "ranged"); /* the shadow wears no Neptunian body off Neptune (creator 2026-12-09) */
    const at = { x: (pl.feetPosition?.x ?? 0) + 6, z: (pl.feetPosition?.z ?? 0) + 4 };
    const spec = mech(ctx, kind, at, { faction: "sks", color: "#c9a0ff", label: `${String(prof.pilot).toUpperCase()}'S SHADOW` });
    const h = 4 * (PSPR.tall ?? 1.25);
    spec.children = spec.children.map((c) => c.id === "art" ? { id: "art", sprite: { texture: art, size: [h, h], billboard: "yaw", cutout: true, lit: false }, castShadow: true } : c);
    spec.state.hostFrame = A[key] ? key : frame; spec.state.shadow = prof; spec.state.hp = spec.state.maxHp = Math.round(spec.state.maxHp * 1.5);
    spec.tags = [...spec.tags, "shadowwing"];
    ctx.spawn(spec); made++;
    run.news?.push?.(`${String(prof.pilot).toUpperCase()}'S SHADOW flies with you · fights like you`);
  }
}
// MERCENARIES (creator 2026-12-09): a pilot flying alone brings the wingmen in their slots, each in the hangar mech they picked
function mercWing(ctx, run, players) {
  const fl = (players ?? []).filter((p) => p.state?.frame); if (fl.length !== 1) return;
  const pl = fl[0], st = pl.state, room = Math.max(0, 7 - ctx.query({ tags: ["shadowwing"] }).filter((r) => !r.state?.merc && !r.state?.dead).length), picks = (st.mercs ?? []).slice(0, slotsOf(st)).filter(Boolean).slice(0, room); if (!picks.length) return; // eight in the squad at most: you, your shadow, mercs (creator 2026-12-09)
  const kind = ENEMIES.trooper ? "trooper" : Object.keys(ENEMIES).find((k) => ENEMIES[k].attack === "ranged"), A = PSPR.art ?? {}, h = 4 * (PSPR.tall ?? 1.25);
  picks.forEach((fr, i) => { const art = (fr === "gato" ? A["gato:1"] : A[fr]) || A[String(fr).split(":")[0]]; if (!art) return;
    const a = (i / Math.max(1, picks.length)) * 6.283, at = { x: (pl.feetPosition?.x ?? 0) + Math.cos(a) * 7, z: (pl.feetPosition?.z ?? 0) + Math.sin(a) * 7 };
    const spec = mech(ctx, kind, at, { faction: "sks", color: "#ffd84a", label: `MERC · ${MERC_NAME[fr] ?? String(fr).toUpperCase()}` });
    spec.children = spec.children.map((c) => c.id === "art" ? { id: "art", sprite: { texture: art, size: [h, h], billboard: "yaw", cutout: true, lit: false }, castShadow: true } : c);
    spec.state.shadow = { keep: 22, strafe: 0.5, dodgeEvery: 8, air: 0.3, pilot: "MERC" }; spec.state.merc = fr; spec.state.hp = spec.state.maxHp = Math.round(spec.state.maxHp * 1.5); // Savi's picks: shadow-wing tactics, 1.5x hull
    spec.tags = [...spec.tags, "shadowwing", "merc"]; ctx.spawn(spec); });
  run.news?.push?.(`${picks.length} MERC${picks.length > 1 ? "S" : ""} fly with you · ${picks.map((f) => MERC_NAME[f] ?? f).join(", ")}`);
}
function mech(ctx, kind, at, o = {}) {
  const sludge = String(kind).startsWith("sludge_") || !!ENEMIES[kind]?.knight, R = ZRUN ?? ctx.place.state.arc, moon = R && (R.kind === "moon" || R.type === "moon-core" || R.type === "moon-finale");
  const UND = (sludge || o.zombie || o.undead || ENEMIES[kind]?.undead) ? (sludge && moon ? (AR.undeadHp?.moonSludge ?? 2) : (AR.undeadHp?.other ?? 1.5)) : 1; // the dead take more killing: Moon sludges x2, every other zombie and sludge x1.5 (creator 2026-11-26)
  const k = o.size ?? rollSize(ctx, ENEMIES[kind]), ace = o.ace ?? 0, E = aced(sized(ENEMIES[kind], k), ace), WK = String(R?.type ?? "").startsWith("capital-") && o.faction !== "sks" && o.faction !== "edf" ? (AR.story?.capital?.weak?.[R.planet] ?? 0) : 0, FB = foeBoost(ctx, kind, E, o), hp = Math.round(E.hp * UND * (o.hpMul ?? 1) * (DIFF.foeHp ?? 1) * ((o.faction ?? "threat") === "threat" ? BOON_HP : 1) * (WK || 1) * (FB?.hp ?? 1)); // a weaker capital ship's crew (creator 2026-11-27: Mars and Uranus)
  const V = E.views, tint = ace ? { ace: 1, tr: parseInt(E.aceColor.slice(1, 3), 16) / 255, tg: parseInt(E.aceColor.slice(3, 5), 16) / 255, tb: parseInt(E.aceColor.slice(5, 7), 16) / 255 } : o.undead ? { ace: 1, tr: 0.45, tg: 1, tb: 0.35 } : o.junk ? { ace: 1, tr: 0.85, tg: 0.62, tb: 0.45 } : {};
  const D4 = []; // the D4 ball thrusters are JunkDog's alone now (creator 2026-11-28): no foe wears them
  return shellSpec(ctx, { tags: ["enemy", kind, "unit", "arcfoe"], feetPosition: { x: at.x, y: (at.y ?? 0) + (E.hover ?? 0) + 1, z: at.z },
    primitive: { kind: "capsule", radius: E.radius, halfHeight: Math.max(0.2, E.height / 2 - E.radius) },
    material: { color: "#000000", transparent: true, opacity: 0 }, castShadow: false,
    physics: { body: "character" }, behavior: "scripts/enemy.js",
    state: { kind, size: k, hp, maxHp: hp, home: { x: at.x, z: at.z }, seed: ctx.random() * 10, faction: o.faction ?? "threat", provoked: true, ...(WK ? { weak: WK } : {}), ...(FB ? { boost: FB } : {}), ...(ace ? { ace } : {}), ...(o.boss ? { boss: o.boss } : {}), ...(o.undead || E.undead ? { undead: true } : {}), ...(o.zombie ? { zombie: true } : {}), ...(o.junk ? { junk: true } : {}), ...(o.godId ? { godId: o.godId } : {}) },
    children: [...D4, { id: "art", sprite: { texture: E.sprite, size: [E.width, E.height], billboard: V ? "full" : "yaw", cutout: true, lit: false, ...(V ? { material: { kind: "scripted", script: "scripts/mat-mech-views.js", params: { f: E.sprite, s: V.side, b: V.back, t: V.top, d: V.die, ds: V.dside ?? V.die, db: V.dback ?? V.die, dt: V.dtop ?? V.die, heading: 0, stage: -1, ...(E.unseen ? { ghost: 1, veil: E.unseen.veil } : {}), ...tint } } } : {}) }, castShadow: true },
      ...(o.color ? [{ id: "ring", feetPosition: { x: 0, y: 0.08, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: E.radius + 0.5, outerRadius: E.radius + 0.9 }, material: { color: o.color, emissive: o.color, emissiveIntensity: 2.5, side: "double" }, castShadow: false },
        { id: "tag", feetPosition: { x: 0, y: E.height + 1.2, z: 0 }, vector: `<svg viewBox='0 0 180 34' width='${Math.max(2.4, E.width * 0.6)}m' billboard='yaw'><rect x='2' y='2' width='176' height='30' rx='3' fill='#0c0a12' stroke='${o.color}' stroke-width='3'/><text x='90' y='24' text-anchor='middle' font-family='display' font-size='18' fill='${o.color}'>${o.label}</text></svg>` }] : [])] }, ENEMIES);
}
// PLUTO (creator 2026-12-01: "kinda the wild west, but corporate space, and every culture kinda mishmashed together in weird ways for seemingly dumb or no reason"):
// every tower's top is a different culture's roof glued on, with a corporate neon sign and a saloon false-front on some. Shapes and colours my picks.
function plutoTop(ctx, rad, h, STONE) {
  const NEON = ["#ff3aa0", "#3affd0", "#ffd84a", "#7a8cff", "#ff7a2a"], neon = NEON[Math.floor(ctx.random() * NEON.length)], N = { color: neon, emissive: neon, emissiveIntensity: 2.4 };
  const RED = { color: "#b0302a", roughness: 0.6 }, WOOD = { color: "#7a5434", roughness: 0.9 }, GILT = { color: "#e0b040", metalness: 0.9, roughness: 0.3 };
  const k = Math.floor(ctx.random() * 7), out = [];
  if (k === 6) { const g = greenhouse(ctx, rad * 0.8); return [{ id: "green", feetPosition: { x: 0, y: h, z: 0 }, ...g, physics: undefined }]; } // a rooftop greenhouse: every planet has them
  if (k === 0) [0, 1, 2].forEach((i) => out.push({ id: "pag" + i, feetPosition: { x: 0, y: h + i * 4, z: 0 }, primitive: { kind: "cone", radius: rad * (0.9 - i * 0.22), height: 3, radialSegments: 4 }, rotation: { yaw: 45 }, material: RED })); // a pagoda roof
  else if (k === 1) out.push({ id: "onion", feetPosition: { x: 0, y: h + rad * 0.3, z: 0 }, pivot: "center", primitive: { kind: "sphere", radius: rad * 0.5 }, material: GILT }, { id: "spire", feetPosition: { x: 0, y: h + rad * 0.75, z: 0 }, primitive: { kind: "cone", radius: rad * 0.2, height: rad * 0.6, radialSegments: 12 }, material: GILT }); // an onion dome
  else if (k === 2) out.push({ id: "hat", feetPosition: { x: 0, y: h, z: 0 }, primitive: { kind: "cylinder", radiusTop: rad * 1.1, radiusBottom: rad * 1.1, height: 0.8, radialSegments: 24 }, material: WOOD }, { id: "crown", feetPosition: { x: 0, y: h + 0.8, z: 0 }, primitive: { kind: "cylinder", radiusTop: rad * 0.4, radiusBottom: rad * 0.5, height: 5, radialSegments: 12 }, material: WOOD }); // a giant cowboy hat, for no reason
  else if (k === 3) out.push({ id: "zig", feetPosition: { x: 0, y: h, z: 0 }, primitive: { kind: "box", width: rad, height: 3, depth: rad }, material: STONE }, { id: "zig2", feetPosition: { x: 0, y: h + 3, z: 0 }, primitive: { kind: "box", width: rad * 0.65, height: 3, depth: rad * 0.65 }, material: STONE }, { id: "zig3", feetPosition: { x: 0, y: h + 6, z: 0 }, primitive: { kind: "box", width: rad * 0.3, height: 3, depth: rad * 0.3 }, material: GILT }); // a step pyramid
  else if (k === 4) out.push({ id: "dome", feetPosition: { x: 0, y: h, z: 0 }, primitive: { kind: "sphere", radius: rad * 0.7, widthSegments: 24, heightSegments: 12, thetaLength: 1.5708 }, material: { color: "#e8e4da", roughness: 0.5 } }, ...[0, 1, 2, 3].map((i) => ({ id: "col" + i, feetPosition: { x: Math.cos(i * 1.571) * rad * 0.8, y: h, z: Math.sin(i * 1.571) * rad * 0.8 }, primitive: { kind: "cylinder", radiusTop: 0.8, radiusBottom: 0.8, height: 8, radialSegments: 10 }, material: { color: "#e8e4da" } }))); // a capitol dome on greek columns
  else out.push({ id: "roof", feetPosition: { x: 0, y: h, z: 0 }, primitive: { kind: "cylinder", radiusTop: rad * 0.45, radiusBottom: rad * 0.6, height: 2.5, radialSegments: 6 }, material: STONE }, // a plain roof with a totem pole of corporate faces
    ...[0, 1, 2, 3].map((i) => ({ id: "totem" + i, feetPosition: { x: 0, y: h + 2.5 + i * 3, z: 0 }, primitive: { kind: "box", width: 2.6, height: 3, depth: 2.6 }, material: i % 2 ? N : WOOD })));
  if (ctx.random() < 0.6) out.push({ id: "sign", feetPosition: { x: 0, y: h + 10 + ctx.random() * 6, z: rad * 0.3 }, primitive: { kind: "box", width: rad * 1.1, height: 4, depth: 0.5 }, material: { color: "#0c0a12" }, castShadow: false }, // a corporate billboard with a neon logo stripe
    { id: "logo", feetPosition: { x: 0, y: 0, z: 0 }, primitive: { kind: "box", width: rad * 0.9, height: 1.2, depth: 0.6 }, material: N, castShadow: false });
  if (out.at(-1)?.id === "logo") { const s = out.find((o) => o.id === "sign"), l = out.at(-1); l.feetPosition = { x: 0, y: s.feetPosition.y + 1.4, z: s.feetPosition.z + 0.1 }; }
  if (ctx.random() < 0.35) out.push({ id: "front", feetPosition: { x: 0, y: 0, z: -rad - 0.3 }, primitive: { kind: "box", width: rad * 1.2, height: 12, depth: 0.6 }, material: WOOD }, { id: "porch", feetPosition: { x: 0, y: 5, z: -rad - 3 }, primitive: { kind: "box", width: rad * 1.2, height: 0.5, depth: 5 }, material: WOOD }); // a saloon false-front on the street side
  return out;
}
// URANUS (computers and greenhouses) and NEPTUNE (pure organic sciences), creator 2026-12-01: set dressing round each room's rim, the middle stays open to fight in.
// a greenhouse dome, on every planet (creator 2026-12-01: "all of them would have greenhouses"); r is its radius, Jupiter's are the biggest
function greenhouse(ctx,r=7){return deckProp('green',r);}
const PROP = {
  server: () => ({ primitive: { kind: "box", width: 4, height: 14, depth: 3 }, material: { color: "#1a2430", metalness: 0.6, roughness: 0.4 }, physics: "static", children: [ // a server stack, lit
    ...[0, 1, 2, 3, 4].map((i) => ({ id: "led" + i, feetPosition: { x: 0, y: 1.5 + i * 2.4, z: -1.55 }, primitive: { kind: "box", width: 3.2, height: 0.5, depth: 0.1 }, material: { color: i % 2 ? "#3ad0ff" : "#7dffcf", emissive: i % 2 ? "#3ad0ff" : "#3affb0", emissiveIntensity: 2 }, castShadow: false })),
    { id: "cable", feetPosition: { x: 2.3, y: 0, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.3, radiusBottom: 0.3, height: 14, radialSegments: 6 }, material: { color: "#20242a" } }] }),
  tank: () => deckProp('tank'),
  coral: () => ({...deckProp('coral'),scale:{x:1,y:.6,z:1}}),
  power: () => ({ primitive: { kind: "cylinder", radiusTop: 4.5, radiusBottom: 6, height: 16, radialSegments: 16 }, material: { color: "#8a6a4a", metalness: 0.5, roughness: 0.5 }, physics: "static", children: [ // a storm-tap power plant: cooling tower, a lightning rod drinking the storm, glowing conduit rings
    { id: "rod", feetPosition: { x: 0, y: 16, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.2, radiusBottom: 0.6, height: 12, radialSegments: 8 }, material: { color: "#c8ccd4", metalness: 0.9, roughness: 0.2 } },
    { id: "spark", feetPosition: { x: 0, y: 28, z: 0 }, pivot: "center", primitive: { kind: "octahedron", radius: 1.2, detail: 0 }, material: { color: "#e0f0ff", emissive: "#9fd0ff", emissiveIntensity: 4 }, castShadow: false },
    ...[4, 9, 14].map((y, i) => ({ id: "ring" + i, feetPosition: { x: 0, y, z: 0 }, rotation: { pitch: 90 }, pivot: "center", primitive: { kind: "torus", radius: 5.4 - i * 0.4, tube: 0.35, radialSegments: 6, tubularSegments: 32 }, material: { color: "#ff9a4a", emissive: "#ff7a1a", emissiveIntensity: 2.2 }, castShadow: false }))] }),
  bunker: () => ({ primitive: { kind: "box", width: 10, height: 4, depth: 6 }, material: { color: "#5a5a48", roughness: 0.8, metalness: 0.3 }, physics: "static", children: [ // a parade-straight barracks with its flag
    { id: "slit", feetPosition: { x: 0, y: 2.6, z: -3.05 }, primitive: { kind: "box", width: 7, height: 0.4, depth: 0.1 }, material: { color: "#ffb070", emissive: "#ff8a30", emissiveIntensity: 1.8 }, castShadow: false },
    { id: "pole", feetPosition: { x: 4, y: 4, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.12, radiusBottom: 0.12, height: 7, radialSegments: 6 }, material: { color: "#c8ccd4", metalness: 0.9 } },
    { id: "flag", feetPosition: { x: 4.9, y: 9.2, z: 0 }, primitive: { kind: "box", width: 1.8, height: 1.1, depth: 0.05 }, material: { color: "#c1440e", emissive: "#801a00", emissiveIntensity: 0.4 } }] }),
  watch: () => ({ primitive: { kind: "box", width: 1, height: 12, depth: 1 }, material: { color: "#4a4a3a", metalness: 0.6 }, physics: "static", children: [ // a watchtower with its lamp
    { id: "cab", feetPosition: { x: 0, y: 12, z: 0 }, primitive: { kind: "box", width: 4, height: 3, depth: 4 }, material: { color: "#5a5a48", roughness: 0.8 } },
    { id: "lamp", feetPosition: { x: 0, y: 13.5, z: -2.1 }, primitive: { kind: "box", width: 1.2, height: 0.8, depth: 0.2 }, material: { color: "#fff2cc", emissive: "#ffe0a0", emissiveIntensity: 3 }, castShadow: false }] }),
};
// what stands round each room's rim, by planet (creator 2026-12-01): Uranus computers and greenhouses; Neptune pure organic sciences; Jupiter power plants and
// the biggest greenhouses, feeding everyone; Mars all the others done properly, in an overly military way. The middle stays open to fight in. Mixes my picks.
PROP.farm = (ctx) => ({ primitive: { kind: "box", width: 12, height: 0.4, depth: 9 }, material: { color: "#5a3e26", roughness: 1 }, physics: "static", children: [ // a farm plot and its little barn
  ...[0, 1, 2, 3].map((i) => ({ id: "row" + i, feetPosition: { x: -3, y: 0.4, z: -3.3 + i * 2.2 }, primitive: { kind: "box", width: 5.5, height: 0.9, depth: 1 }, material: { color: ["#5f9a3a", "#c8b03a", "#4f8a3a", "#7abf4a"][i], roughness: 0.9 } })),
  { id: "barn", feetPosition: { x: 3.5, y: 0.4, z: 0 }, primitive: { kind: "box", width: 4.5, height: 4, depth: 6 }, material: { color: "#a83228", roughness: 0.8 } },
  { id: "roof", feetPosition: { x: 3.5, y: 4.4, z: 0 }, rotation: { yaw: 45 }, primitive: { kind: "cone", radius: 4.4, height: 2.6, radialSegments: 4 }, material: { color: "#3a2a20", roughness: 0.9 } }] });
PROP.commune = (ctx) => { const C = ["#ff5a7a", "#ffb030", "#f6e04a", "#5ad07a", "#4aa0ff", "#a070ff"]; return { primitive: { kind: "sphere", radius: 5, widthSegments: 10, heightSegments: 5, thetaLength: 1.5708 }, material: { color: C[Math.floor(ctx.random() * C.length)], roughness: 0.7, flatShading: true }, physics: "static", children: [ // a painted geodesic commune dome with prayer flags strung to a pole
  { id: "pole", feetPosition: { x: 7, y: 0, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.12, radiusBottom: 0.12, height: 7, radialSegments: 6 }, material: { color: "#7a5434" } },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: "flag" + i, feetPosition: { x: 1.2 + i, y: 6.6 - i * 0.25, z: 0 }, primitive: { kind: "box", width: 0.6, height: 0.7, depth: 0.04 }, material: { color: C[5 - i], emissive: C[5 - i], emissiveIntensity: 0.3 }, castShadow: false })), // the string droops from the pole: violet at the top, red at the bottom (creator 2026-12-01)
  { id: "door", feetPosition: { x: 0, y: 0, z: -4.9 }, primitive: { kind: "box", width: 1.6, height: 2.4, depth: 0.3 }, material: { color: "#f6c177", emissive: "#e07b39", emissiveIntensity: 0.8 } }] }; };
// Venus (creator 2026-12-01): cutting-edge work on the self, the feminine aspects of society extra plus: a meditation temple, rose-gold dome on columns, a lotus pool
PROP.temple = (ctx) => ({ primitive: { kind: "cylinder", radiusTop: 6, radiusBottom: 6.6, height: 0.8, radialSegments: 24 }, material: { color: "#f2e2dc", roughness: 0.6 }, physics: "static", children: [
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: "col" + i, feetPosition: { x: Math.cos(i * 1.047) * 5, y: 0.8, z: Math.sin(i * 1.047) * 5 }, primitive: { kind: "cylinder", radiusTop: 0.35, radiusBottom: 0.45, height: 6, radialSegments: 10 }, material: { color: "#fff4ee", roughness: 0.5 } })),
  { id: "dome", feetPosition: { x: 0, y: 6.8, z: 0 }, primitive: { kind: "sphere", radius: 5.6, widthSegments: 20, heightSegments: 8, thetaLength: 1.5708 }, material: { color: "#e8a0a8", metalness: 0.7, roughness: 0.3, emissive: "#ff8ad0", emissiveIntensity: 0.15 } },
  { id: "spire", feetPosition: { x: 0, y: 12.2, z: 0 }, primitive: { kind: "cone", radius: 0.5, height: 3, radialSegments: 8 }, material: { color: "#ffd77a", metalness: 0.9, roughness: 0.2 } },
  { id: "pool", feetPosition: { x: 0, y: 0.82, z: 0 }, primitive: { kind: "cylinder", radiusTop: 2.6, radiusBottom: 2.6, height: 0.05, radialSegments: 20 }, material: { color: "#ff9ad8", emissive: "#ff6ac0", emissiveIntensity: 1.2, transparent: true, opacity: 0.8 }, castShadow: false },
  { id: "glow", feetPosition: { x: 0, y: 3, z: 0 }, light: { kind: "point", color: "#ffb0e0", intensity: 3, distance: 18 } }] });
// Mercury (creator 2026-12-01): highly advanced, incredibly kind, still waiting on the next tech: white lab domes and dishes under the giant sun
PROP.lab = (ctx) => ({ primitive: { kind: "sphere", radius: 5, widthSegments: 18, heightSegments: 8, thetaLength: 1.5708 }, material: { color: "#f4f7fb", metalness: 0.3, roughness: 0.25 }, physics: "static", children: [
  { id: "band", feetPosition: { x: 0, y: 1.6, z: 0 }, rotation: { pitch: 90 }, pivot: "center", primitive: { kind: "torus", radius: 5.02, tube: 0.18, radialSegments: 6, tubularSegments: 40 }, material: { color: "#7fdcff", emissive: "#3ad0ff", emissiveIntensity: 2 }, castShadow: false },
  { id: "mast", feetPosition: { x: 0, y: 5, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.08, radiusBottom: 0.15, height: 5, radialSegments: 6 }, material: { color: "#c8ccd4", metalness: 0.9 } },
  { id: "tip", feetPosition: { x: 0, y: 10.2, z: 0 }, pivot: "center", primitive: { kind: "sphere", radius: 0.35 }, material: { color: "#ffffff", emissive: "#9fe8ff", emissiveIntensity: 4 }, castShadow: false }] });
PROP.dish = ctx => {ctx.random();return deckProp('dish');}; // retain the stage's random draw
// Earth (creator 2026-12-01): "Hippies, Farmers and the Military and everything inbetween and every cultures versions of these"
const RIM = { venus: [["temple", 3], ["green", 2], ["coral", 1]], mercury: [["lab", 3], ["dish", 2], ["server", 1]], sun: [["temple", 2], ["power", 2], ["lab", 1], ["dish", 1]], earth: [["farm", 3], ["commune", 2], ["bunker", 2], ["green", 2], ["watch", 1]], uranus: [["server", 3], ["green", 2]], neptune: [["tank", 3], ["coral", 2], ["green", 1]], jupiter: [["power", 2], ["bigGreen", 3]], mars: [["server", 1], ["tank", 1], ["power", 1], ["green", 1], ["bunker", 2], ["watch", 1]] };
// a light city piece takes hits, stomps and landings and comes down; a solid one (bunker, pylon, temple, tower) carries no tag and shrugs it all off (creator 2026-12-08). hp my pick: ~1.5 per cubic metre, 800 to 14000
const FRAGILE = new Set(["server", "tank", "coral", "lab", "dish", "green", "bigGreen", "farm", "commune", "watch"]);
function cityBit(spec, w, h, d) { const hp = Math.round(Math.max(800, Math.min(14000, w * d * h * 1.5))); return { ...spec, tags: [...(spec.tags ?? []), "citybit"], state: { ...(spec.state ?? {}), cityMax: hp, cityHp: hp, cityH: h, cityW: Math.max(w, d) } }; }
function planetProps(ctx, run, put, planet) {
  const mix = RIM[planet], tot = mix.reduce((s, m) => s + m[1], 0), mil = planet === "mars";
  const roll = () => { let v = ctx.random() * tot; for (const [k, w] of mix) if ((v -= w) < 0) return k; return mix[0][0]; };
  run.rooms.forEach((r, k) => {
    if (mil) { // Mars lays it all out in ranks: one row along each side wall, evenly spaced, every piece square to the wall, the doorways kept clear
      for (const side of [-1, 1]) for (const ax of [0, 1]) { const n = k === 0 ? 1 : 3, d = r.S / 2 - 7;
        for (let q = 0; q < n; q++) { const u = (q - (n - 1) / 2) * (r.S / 4); if (Math.abs(u) < 14) continue;
          const kind = roll(), x = ax ? r.x + side * d : r.x + u, z = ax ? r.z + u : r.z + side * d;
          { const sp = { ...(kind === "green" ? greenhouse(ctx, 6) : PROP[kind](ctx)), feetPosition: { x, y: 0, z }, rotation: { yaw: ax ? (side > 0 ? -90 : 90) : (side > 0 ? 180 : 0) } }; put(FRAGILE.has(kind) ? cityBit(sp, 8, 10, 8) : sp); } } }
      return; }
    const n = k === 0 ? 2 : 4 + Math.floor(ctx.random() * 3);
    for (let q = 0; q < n; q++) { const a = (q / n) * 6.283 + ctx.random() * 0.5 + 0.4, kind = roll(), big = kind === "bigGreen", d = r.S / 2 - (big ? 14 : 8), x = r.x + Math.cos(a) * d, z = r.z + Math.sin(a) * d;
      if (Math.abs(Math.cos(a)) > 0.92 || Math.abs(Math.sin(a)) > 0.92) continue; // keep the doorways at the edge middles clear
      { const sp = { ...(kind === "green" ? greenhouse(ctx, 7) : big ? greenhouse(ctx, 12) : PROP[kind](ctx)), feetPosition: { x, y: 0, z }, rotation: { yaw: -a * 180 / Math.PI } }; put(FRAGILE.has(kind) ? cityBit(sp, big ? 20 : 9, big ? 14 : 10, big ? 20 : 9) : sp); } }
  });
}
// SATURN'S RING CITY (creator 2026-12-01: "more like a city with a grid block system", "giant ones", super mecha work its industry): every deck past the drop is
// a street grid. Streets run through each deck's centre lines, so the causeway doors open onto avenues; blocks are mech-scale towers and works.
// Sizes my picks: blocks fill each deck round an 18 m crossroads with a 10 m ring road, towers 14-120 m, a robot is ~10 m.
const RB = { street: 18, ring: 10 }; // crossroads width and the ring road round each deck, m
// MECH FACTORY STUFF (creator 2026-12-01: "tons of mobile suit factory stuff kinda laying around"): giant parts on pallets, armor plates, and yards
// where a frame stands half built in its gantry. Shapes and sizes my picks; a pilot's robot is ~10 m.
const PART = { metal: { color: "#9aa0aa", metalness: 0.8, roughness: 0.35 }, paint: [{ color: "#d8202a", metalness: 0.4, roughness: 0.4 }, { color: "#e8e4da", metalness: 0.3, roughness: 0.5 }, { color: "#1f3a93", metalness: 0.4, roughness: 0.4 }, { color: "#e0a030", metalness: 0.4, roughness: 0.4 }], joint: { color: "#3a3a40", metalness: 0.7, roughness: 0.5 }, pallet: { color: "#5a4a32", roughness: 0.9 }, eye: { color: "#ffef9a", emissive: "#ffd84a", emissiveIntensity: 2.5 } };
function mechPart(ctx, put, x, z) {
  const k = Math.floor(ctx.random() * 4), paint = PART.paint[Math.floor(ctx.random() * PART.paint.length)], yaw = ctx.random() * 360;
  const pallet = { id: "pallet", feetPosition: { x: 0, y: 0, z: 0 }, primitive: { kind: "box", width: 6, height: 0.5, depth: 4 }, material: PART.pallet };
  if (k === 0) put({ feetPosition: { x, y: 0, z }, rotation: yaw, primitive: { kind: "box", width: 6, height: 0.5, depth: 4 }, material: PART.pallet, physics: "static", children: [ // a forearm and fist lying down
    { id: "arm", feetPosition: { x: -0.6, y: 1.9, z: 0 }, rotation: { roll: 90 }, pivot: "center", primitive: { kind: "capsule", radius: 1.3, halfHeight: 1.6 }, material: paint },
    { id: "fist", feetPosition: { x: 2.3, y: 0.5, z: 0 }, primitive: { kind: "box", width: 2.2, height: 2.4, depth: 2.6 }, material: PART.metal },
    { id: "elbow", feetPosition: { x: -3, y: 1.9, z: 0 }, pivot: "center", primitive: { kind: "sphere", radius: 1.1 }, material: PART.joint }] });
  else if (k === 1) put({ feetPosition: { x, y: 0, z }, rotation: yaw, primitive: { kind: "box", width: 6, height: 0.5, depth: 4 }, material: PART.pallet, physics: "static", children: [ // a head waiting for its body
    { id: "head", feetPosition: { x: 0, y: 0.5, z: 0 }, primitive: { kind: "box", width: 3, height: 3, depth: 3 }, material: paint },
    { id: "visor", feetPosition: { x: 0, y: 2, z: -1.55 }, primitive: { kind: "box", width: 2.4, height: 0.5, depth: 0.1 }, material: PART.eye, castShadow: false },
    { id: "horn", feetPosition: { x: 0, y: 3.5, z: -0.6 }, rotation: { pitch: -30 }, primitive: { kind: "cone", radius: 0.5, height: 2.4, radialSegments: 6 }, material: { color: "#ffd84a", metalness: 0.9, roughness: 0.3 } }] });
  else if (k === 2) put({ feetPosition: { x, y: 0, z }, rotation: yaw, primitive: { kind: "box", width: 5, height: 1, depth: 3 }, material: PART.joint, physics: "static", children: [ // armor plates stacked and leaning
    ...[0, 1, 2].map((i) => ({ id: "plate" + i, feetPosition: { x: 0, y: 1 + i * 0.5, z: 0 }, rotation: { yaw: i * 7 }, primitive: { kind: "box", width: 4.6, height: 0.4, depth: 2.8 }, material: i === 2 ? paint : PART.metal })),
    { id: "lean", feetPosition: { x: 3, y: 0, z: 0 }, rotation: { roll: -18 }, primitive: { kind: "box", width: 0.4, height: 5, depth: 3 }, material: paint }] });
  else put({ feetPosition: { x, y: 0, z }, rotation: yaw, primitive: { kind: "box", width: 3.4, height: 3.4, depth: 3.4 }, material: { color: "#6a5a3a", roughness: 0.8 }, physics: "static", children: [ // parts crates
    { id: "c2", feetPosition: { x: 3.6, y: 0, z: 0.4 }, primitive: { kind: "box", width: 3, height: 2.6, depth: 3 }, material: { color: "#6a5a3a", roughness: 0.8 } },
    { id: "c3", feetPosition: { x: 1.6, y: 3.4, z: 0 }, primitive: { kind: "box", width: 2.6, height: 2.2, depth: 2.6 }, material: paint },
    { id: "tag", feetPosition: { x: 0, y: 1.2, z: -1.72 }, primitive: { kind: "box", width: 2, height: 0.6, depth: 0.05 }, material: PART.eye, castShadow: false }] });
}
function mechYard(ctx, put, x, z, h = 15) { // a half-built robot standing in its gantry, legs and torso done, no arms yet; the yard keeps room to walk around it
  const paint = PART.paint[Math.floor(ctx.random() * PART.paint.length)], yaw = Math.floor(ctx.random() * 4) * 90, G = { color: "#e07b39", metalness: 0.6, roughness: 0.4 };
  put({ feetPosition: { x, y: 0, z }, rotation: yaw, primitive: { kind: "box", width: 1.2, height: 22, depth: 1.2 }, material: G, physics: "static", children: [
    { id: "post2", feetPosition: { x: 14, y: 0, z: 0 }, primitive: { kind: "box", width: 1.2, height: 22, depth: 1.2 }, material: G },
    { id: "beam", feetPosition: { x: 7, y: 21, z: 0 }, primitive: { kind: "box", width: 15.2, height: 1.4, depth: 1.6 }, material: G },
    { id: "hook", feetPosition: { x: 7, y: 15, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.15, radiusBottom: 0.15, height: 6, radialSegments: 6 }, material: PART.joint },
    ...[-1, 1].map((s) => ({ id: "leg" + s, feetPosition: { x: 7 + s * 1.6, y: 0, z: 0 }, primitive: { kind: "box", width: 2.2, height: 6, depth: 2.6 }, material: paint })),
    { id: "hip", feetPosition: { x: 7, y: 6, z: 0 }, primitive: { kind: "box", width: 5, height: 1.6, depth: 2.6 }, material: PART.joint },
    { id: "torso", feetPosition: { x: 7, y: 7.6, z: 0 }, primitive: { kind: "box", width: 5.6, height: 4.4, depth: 3.4 }, material: paint },
    { id: "core", feetPosition: { x: 7, y: 9.2, z: -1.75 }, primitive: { kind: "box", width: 1.6, height: 1.2, depth: 0.1 }, material: PART.eye, castShadow: false },
    ...[-1, 1].map((s) => ({ id: "sock" + s, feetPosition: { x: 7 + s * 3.4, y: 10.6, z: 0 }, pivot: "center", primitive: { kind: "sphere", radius: 0.9 }, material: PART.joint }))] });
  if (h >= 12) mechPart(ctx, put, x + 7, z + h - 4); // the arms it is waiting for, on a pallet beside it
}
// everything they can get their hands on, mashed together (creator 2026-12-01): a rune ring floating round the tower (magic), pipes up its side (machine),
// a glowing server face with data lines (computers). Each building takes two or three at random; colours my picks.
function ringMash(ctx, kids, w, H) {
  const RUNE = { color: "#b48cff", emissive: "#8a4dff", emissiveIntensity: 2.2, transparent: true, opacity: 0.85 }, PIPE = { color: "#7a6a52", metalness: 0.8, roughness: 0.35 }, SCREEN = { color: "#0b1620", emissive: "#3ad0ff", emissiveIntensity: 1.4 };
  const bits = ["rune", "pipes", "server", "rune2", "core", "magnet", "beam"].filter(() => ctx.random() < 0.45); if (!bits.length) bits.push("server");
  for (const b of bits) {
    if (b === "rune" || b === "rune2") { const y = H * (b === "rune" ? 0.55 : 0.85) + ctx.random() * 6;
      kids.push({ id: "rune" + kids.length, feetPosition: { x: 0, y, z: 0 }, rotation: { pitch: 90, roll: ctx.random() * 12 }, pivot: "center", primitive: { kind: "torus", radius: w * 0.72, tube: 0.5, radialSegments: 6, tubularSegments: 48 }, material: RUNE, castShadow: false },
        ...[0, 1, 2, 3].map((i) => ({ id: "glyph" + kids.length + i, feetPosition: { x: Math.cos(i * 1.571) * w * 0.72, y: y - 1.4, z: Math.sin(i * 1.571) * w * 0.72 }, rotation: { yaw: 45, pitch: 45 }, pivot: "center", primitive: { kind: "octahedron", radius: 1.4, detail: 0 }, material: RUNE, castShadow: false })));
    } else if (b === "core") { // a super-element core in a cage: fire, ice, lightning or void, my picks
      const E = [["#ff5a1a", "#ff3a00"], ["#9fe8ff", "#3ad0ff"], ["#fff27a", "#ffd000"], ["#c06bff", "#7a00ff"]][Math.floor(ctx.random() * 4)], y = H + 5, sd = ctx.random() < 0.5 ? 1 : -1;
      kids.push({ id: "core" + kids.length, feetPosition: { x: sd * w * 0.25, y, z: w * 0.25 }, pivot: "center", primitive: { kind: "icosahedron", radius: 3, detail: 1 }, material: { color: E[0], emissive: E[1], emissiveIntensity: 3 }, castShadow: false },
        ...[0, 1, 2, 3].map((i) => ({ id: "cage" + kids.length + i, feetPosition: { x: sd * w * 0.25 + Math.cos(i * 1.571) * 3.6, y: H, z: w * 0.25 + Math.sin(i * 1.571) * 3.6 }, primitive: { kind: "box", width: 0.5, height: 10, depth: 0.5 }, material: PIPE })));
    } else if (b === "magnet") { // a magnet stack: red and grey coils up a mast
      const sd = ctx.random() < 0.5 ? 1 : -1, mx = sd * w * 0.3, mz = -w * 0.3;
      kids.push({ id: "mast" + kids.length, feetPosition: { x: mx, y: H, z: mz }, primitive: { kind: "cylinder", radiusTop: 0.8, radiusBottom: 0.8, height: 16, radialSegments: 8 }, material: PIPE });
      for (let i = 0; i < 4; i++) kids.push({ id: "coil" + kids.length, feetPosition: { x: mx, y: H + 3 + i * 3.2, z: mz }, rotation: { pitch: 90 }, pivot: "center", primitive: { kind: "torus", radius: 2.4, tube: 0.7, radialSegments: 8, tubularSegments: 24 }, material: i % 2 ? { color: "#c8ccd4", metalness: 0.9, roughness: 0.25 } : { color: "#d8202a", metalness: 0.5, roughness: 0.4 } });
    } else if (b === "beam") { // an odd beam rig: a dish throwing a thin coloured beam up and off at a slant
      const col = ["#ff4ab0", "#3affb0", "#7a8cff"][Math.floor(ctx.random() * 3)], yaw = ctx.random() * 360;
      kids.push({ id: "dish" + kids.length, feetPosition: { x: 0, y: H, z: 0 }, primitive: { kind: "cone", radius: 3.5, height: 2.5, radialSegments: 16 }, rotation: { pitch: 180 }, pivot: "center", material: PIPE },
        { id: "beam" + kids.length, feetPosition: { x: 0, y: H + 2, z: 0 }, rotation: { yaw, pitch: 0, roll: 25 }, primitive: { kind: "cylinder", radiusTop: 0.35, radiusBottom: 0.35, height: 140, radialSegments: 8 }, material: { color: col, emissive: col, emissiveIntensity: 4, transparent: true, opacity: 0.7 }, castShadow: false });
    } else if (b === "pipes") { const sd = ctx.random() < 0.5 ? 1 : -1;
      for (let i = 0; i < 3; i++) kids.push({ id: "pipe" + kids.length, feetPosition: { x: sd * (w / 2 + 0.9), y: 0, z: (i - 1) * 2.6 }, primitive: { kind: "cylinder", radiusTop: 0.7, radiusBottom: 0.7, height: H * (0.6 + i * 0.15), radialSegments: 8 }, material: PIPE });
    } else { const f = ctx.random() < 0.5 ? 1 : -1, sh = Math.min(H * 0.5, 30);
      kids.push({ id: "screen" + kids.length, feetPosition: { x: 0, y: H * 0.25, z: f * (w / 2 + 0.15) }, primitive: { kind: "box", width: w * 0.6, height: sh, depth: 0.3 }, material: SCREEN, castShadow: false },
        ...[0.2, 0.45, 0.7].map((v, i) => ({ id: "data" + kids.length + i, feetPosition: { x: (i - 1) * w * 0.15, y: H * 0.25 + sh * v, z: f * (w / 2 + 0.35) }, primitive: { kind: "box", width: w * 0.4 * (0.5 + ctx.random() * 0.5), height: 0.6, depth: 0.1 }, material: { color: "#7dffcf", emissive: "#3affb0", emissiveIntensity: 2 }, castShadow: false })));
    }
  }
}
function ringBlocks(ctx, run, put) {
  run.grid = true;
  const WALL = { color: "#c9b07a", metalness: 0.35, roughness: 0.55 }, DARK = { color: "#8a7550", metalness: 0.5, roughness: 0.5 }, LIT = { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 1.6 };
  const keep = [run.gate, run.secret].filter(Boolean);
  run.rooms.forEach((r, k) => { if (k === 0) return;
    const n = r.S >= 150 ? 4 : 2, ring = RB.ring, B = (r.S - 2 * ring - (n - 1) * RB.street) / n, h = B / 2; // blocks per side, set back from the deck edge by a ring road
    if (B < 14) return;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = r.x - r.S / 2 + ring + h + i * (B + RB.street), z = r.z - r.S / 2 + ring + h + j * (B + RB.street);
      if (keep.some((q) => Math.abs(q.x - x) < h + 12 && Math.abs(q.z - z) < h + 12)) continue; // the gate and the cache keep their ground
      const ox = Math.sign(x - r.x) || 1, oz = Math.sign(z - r.z) || 1; // the block's outer faces, on the ring road
      if (ctx.random() < 0.22) { put({ feetPosition: { x, y: 0.05, z }, primitive: { kind: "box", width: B, height: 0.1, depth: B }, material: { color: "#e3c890", emissive: "#ffd84a", emissiveIntensity: 0.15 } }); mechYard(ctx, put, x - 7, z, h); continue; } // a factory yard: a half-built frame in its gantry
      for (let q = 0, nq = 1 + Math.floor(ctx.random() * 2); q < nq; q++) { const off = (ctx.random() - 0.5) * B * 0.6, ed = h + ring / 2; // parts on the ring road's sidewalk; the crossroads stays clear
        if (q % 2) mechPart(ctx, put, x + ox * ed, z + off); else mechPart(ctx, put, x + off, z + oz * ed); }
      const kind = ctx.random(), H = kind < 0.55 ? 40 + ctx.random() * 80 : kind < 0.85 ? 22 + ctx.random() * 16 : 14, w = B - (kind < 0.55 ? Math.min(6, B * 0.2) : 1);
      const kids = [];
      for (let f = 1; f * 14 < H - 4; f++) kids.push({ id: "band" + f, feetPosition: { x: 0, y: f * 14, z: 0 }, primitive: { kind: "box", width: w + 0.4, height: 1.2, depth: w + 0.4 }, material: f % 3 ? DARK : LIT, castShadow: false });
      if (kind < 0.55) kids.push({ id: "crown", feetPosition: { x: 0, y: H, z: 0 }, primitive: { kind: "box", width: w * 0.55, height: 6, depth: w * 0.55 }, material: DARK }, { id: "beacon", feetPosition: { x: 0, y: H + 6, z: 0 }, primitive: { kind: "sphere", radius: 1.6 }, material: LIT, castShadow: false });
      else if (kind < 0.85) { // a robot works: two smokestacks and a gantry crane over the yard
        for (const sd of [-1, 1]) kids.push({ id: "stack" + sd, feetPosition: { x: sd * w * 0.28, y: H, z: -w * 0.25 }, primitive: { kind: "cylinder", radiusTop: 1.6, radiusBottom: 2.2, height: 18, radialSegments: 10 }, material: DARK });
        kids.push({ id: "crane", feetPosition: { x: 0, y: H + 14, z: w * 0.2 }, primitive: { kind: "box", width: w + 6, height: 1.6, depth: 2 }, material: { color: "#e07b39", metalness: 0.6, roughness: 0.4 } }, { id: "mast", feetPosition: { x: w / 2 + 2, y: H, z: w * 0.2 }, primitive: { kind: "box", width: 2, height: 15.6, depth: 2 }, material: { color: "#e07b39", metalness: 0.6, roughness: 0.4 } });
      } else if (ctx.random() < 0.5) { const g = greenhouse(ctx, w * 0.4); kids.push({ id: "green", feetPosition: { x: 0, y: H, z: 0 }, ...g, physics: undefined }); } // a rooftop greenhouse
      else kids.push({ id: "pad", feetPosition: { x: 0, y: H, z: 0 }, primitive: { kind: "cylinder", radiusTop: w * 0.35, radiusBottom: w * 0.35, height: 0.3, radialSegments: 24 }, material: LIT, castShadow: false }); // a mech hangar with a landing ring on its roof
      ringMash(ctx, kids, w, H); // magic, machine and computers bolted on together (creator 2026-12-01)
      { const sp = { feetPosition: { x, y: 0, z }, primitive: { kind: "box", width: w, height: H, depth: w }, material: WALL, physics: "static", castShadow: true, children: kids }; put(H < 40 ? cityBit(sp, w, H, w) : sp); } // the 40-120 m towers hold up anything; works and hangars come down
    }
    for (const a of [0, 1]) put({ feetPosition: { x: r.x, y: 0.06, z: r.z }, primitive: { kind: "box", width: a ? 0.8 : r.S - 8, height: 0.05, depth: a ? r.S - 8 : 0.8 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 0.6 }, castShadow: false }); // gold lane stripes down the crossroads
  });
}
// WHO BAITED THE SOS (creator #252022): pirates, a T.h.R.E.A.T. strike team, or the planet's locals who rolled badly on you. The crew waits in the second hold, sprung as you come in
function stationAmbush(ctx, run) {
  const BY = AR.stationAmbushBy ?? {}, army = `army_${run.planet}`, rows = Object.entries(BY).filter(([k]) => k !== "locals" || ENEMIES[army]);
  if (!rows.length) { (run.news ??= []).push("SOS WAS BAIT · AMBUSH"); return; }
  let r = ctx.random() * rows.reduce((a, [, v]) => a + (v.w ?? 1), 0), who = rows[0];
  for (const row of rows) { r -= row[1].w ?? 1; if (r <= 0) { who = row; break; } }
  const [kind, B] = who, n = (B.crew?.[0] ?? 4) + Math.floor(ctx.random() * ((B.crew?.[1] ?? 6) - (B.crew?.[0] ?? 4) + 1)), R = run.rooms ?? [];
  const at = R[1] ? { x: R[1].x, y: R[1].y ?? 0, z: R[1].z } : spot(ctx, run);
  const PX = /^(glob_|sludge_|astral_|rogue_|super_|threat_behemoth|threat_legate|zace_|god_|minion_|ceo_|army_)/;
  const pool = kind === "pirate" ? Object.keys(ENEMIES).filter((k) => k !== "facewearer" && k !== "bluejay" && !PX.test(k) && ENEMIES[k]?.hp && ENEMIES[k]?.sprite && !ENEMIES[k]?.boss) : kind === "threat" ? (AR.pools.mid ?? ["trooper"]).filter((k) => ENEMIES[k]) : [army];
  for (let j = 0; j < n; j++) { const a = (j / n) * 6.283, d = 8 + (j % 2) * 6, k = pool.length ? pick(ctx, pool) : "trooper";
    const o = mech(ctx, k, { x: at.x + Math.cos(a) * d, y: at.y, z: at.z + Math.sin(a) * d }, { faction: kind === "threat" ? "threat" : kind === "pirate" ? "pirate" : "town", color: B.color, label: B.label, junk: kind === "pirate", ace: kind === "threat" && j === 0 ? 1 : 0 });
    o.state.provoked = true; o.state.neutral = false; ctx.spawn(o); }
  (run.news ??= []).push(B.news ?? "SOS WAS BAIT · AMBUSH"); run.ambushBy = kind;
}

function spot(ctx, run, skipStart = true) {
  const R = run.rooms, k = skipStart && R.length > 1 ? 1 + Math.floor(ctx.random() * (R.length - 1)) : Math.floor(ctx.random() * R.length), r = R[k];
  const o = { x: r.x + (ctx.random() - 0.5) * (r.S - 20), z: r.z + (ctx.random() - 0.5) * (r.S - 20), ...(r.y ? { y: r.y } : {}) }; // a stacked city floor keeps its height (Savi 2026-12-05)
  if (run.grid && k > 0) { if (ctx.random() < 0.5) o.x = r.x + (ctx.random() - 0.5) * 8; else o.z = r.z + (ctx.random() - 0.5) * 8; } // a city deck: foes stand in the crossroads, never inside a block
  return o;
}

// ---- who's on the field this stage: T.h.R.E.A.T. always; the planet's own force by its rolls; allies at Earth and the Moon
const squadMore = (F, n) => Math.min(F.moreMax ?? 99, 1 + F.perPilot * (Math.min(n, F.pilotFull ?? n) - 1) + (F.pilotTail ?? F.perPilot) * Math.max(0, n - (F.pilotFull ?? n))); // a 64-pilot squad meets a war, not 33 waves at once
// Roaming pirates can hit even the Moon core, independently of the SOS and Pluto locals.
function raidField(ctx, run) {
  const crew=raidCrew(ctx,run.mode,run.rolls?.pirates,!run.mode && run.g<4);
  run.raidCount=crew.length;
  if (!crew.length) return;
  const origin=run.startAt ?? run.rooms[0];
  // Pick a crossroad, not a random point in a wall. Keep a crew on one deck.
  const valid=run.rooms.filter((r,i)=>i && r.S>=26 && (Math.abs((r.y??0)-(origin.y??0))>30 || Math.hypot(r.x-origin.x,r.z-origin.z)>(run.arrest?160:36)));
  const r=valid.length ? pick(ctx,valid) : run.rooms[1] ?? run.rooms[0];
  const offset=run.rooms.length===1 ? -Math.min(45,r.S*.31) : 0;
  crew.forEach((kind,i)=>{
    const at={x:r.x+(i-(crew.length-1)/2)*Math.min(7,r.S*.24), y:r.y??0,z:r.z+offset};
    const o=mech(ctx,kind,at,{faction:'pirate',junk:!RAID.captains.includes(kind),label:RAID.captains.includes(kind)?ENEMIES[kind].name:RAID.label,color:RAID.color});
    ctx.spawn(markRaider(o));
  });
  run.news.unshift(`PIRATE RAID · ${crew.length} raiders · ${RAID.captains.includes(crew[0])?ENEMIES[crew[0]].name:'no allegiance'}`);
}
function populate(ctx, run, players) {
  shadowWing(ctx, run, players); mercWing(ctx, run, players);
  const carrier = run.cmd?.ship ?? run.core?.ship;
  if (carrier) {
    const f=ctx.getObject(carrier)?.feetPosition ?? run.rooms[0], F=AR.command.formation;
    for(const wing of AR.command.flight){
      const m=mech(ctx,wing.kind,{x:f.x+wing.side*F.flank,y:(f.y??0)+F.altitude,z:f.z},{ faction:'sks',color:wing.color,label:`SKS · ${wing.name}` });
      Object.assign(m.state,{ally:true,escortShip:carrier,flank:wing.side,label:wing.name});
      m.tags.push('arcally','flightguard'); ctx.spawn(m);
    }
    run.news.push('BLUEJAY + GM-LEO · flying cover for the Arcadia');
  }
  if (run.type === "moon-core") return populateCore(ctx, run, players);
  const P = ROUTE[run.pi], F = AR.foes, mars = run.planet === "mars", planetStage = run.kind === "planet", undead = run.planet === "earth", bonus = !!ROUTE[run.pi]?.bonus;
  const pilots = Math.max(1, players.length), more = squadMore(F, pilots);
  let count = Math.round((F.base + run.g * F.perStage) * (mars ? F.marsMul : 1) * more * (DIFF.foeCount ?? 1));
  { const MB = AR.marsBreakout, got = ctx.place.state.marsRun ?? 0; if (MB && got > 0 && run.planet === "earth" && !run.mode) { const add = Math.min(MB.maxCarry ?? 8, got) * (MB.perEscape ?? 1); count += add; ctx.place.state.marsRun = 0; run.news.push(`MARS BREAKOUT · ${got} T.h.R.E.A.T. runner${got > 1 ? "s" : ""} from Mars made it here · +${add} on the field`); } } // the runners who slipped the Mars gate land on Earth (creator #253363)
  const peace = planetStage && run.planet !== "neptune" && ctx.random() < AR.peacetime;
  // alien boons and penalties riding into this stage (creator 2026-11-26): foe HP, foe count, allies, an ambush; each counts down a stage
  const BN = (ctx.place.state.arcBoons ?? []).map((b) => ({ ...b, B: AR.boons?.[b.key] })).filter((b) => b.B && !(b.B.kind === "allies" && b.planet && b.planet !== run.planet)); BOON_HP = 1; let boonAllies = [], boonAmbush = [];
  for (const b of BN) { const B = b.B; if (B.kind === "foeHp") BOON_HP *= B.mul ?? 1; else if (B.kind === "foeCount") count = Math.max(1, Math.round(count * (B.mul ?? 1))); else if (B.kind === "allies") boonAllies.push(b); else if (B.kind === "ambush") boonAmbush.push(b); run.news.push(`${b.race} · ${B.text}`); }
  run.boonHp = BOON_HP; run.boonKeys = BN.map((b) => ({ key: b.key, race: b.race, left: b.left })); // what rides this stage, for the HUD and the kill bounty
  // reinforcements stay with the squad through this planet's space and leave at the warp gate (creator 2026-11-30); other boons count down a stage
  for (const b of BN) if (b.B.kind === "allies") b.planet ??= run.planet;
  ctx.place.state.arcBoons = BN.filter((b) => b.B.kind === "allies" || b.left > 1).map((b) => b.B.kind === "allies" ? { key: b.key, race: b.race, left: b.left, planet: b.planet } : { key: b.key, race: b.race, left: b.left - 1 });
  for (const b of boonAllies) for (let i = 0; i < (b.B.n ?? 2); i++) ctx.spawn(allyMech(ctx, run, { x: (i - 0.5) * 10, z: -16 }, b.race));
  for (const b of boonAmbush) for (let i = 0; i < (b.B.n ?? 4); i++) ctx.spawn(mech(ctx, "trooper", spot(ctx, run), { faction: "threat", color: "#c08aff", label: b.race.split(" ")[0] }));
  { // STAGE FORTUNE: one d20 per stage, harsh rows softened by squad power, weak squads face fewer foes (creator 2026-11-27)
    const FO = AR.fortune; if (FO?.chart) {
      const PW = FO.power, rows = players.filter((p) => p.state?.frame);
      const pw = rows.length ? rows.reduce((a, p) => { const m = p.state.maxHp ?? PW.baseHp, h = Math.max(0, Math.min(1, (p.state.hp ?? m) / m)); return a + (m / PW.baseHp) * (1 - PW.hurtWeight + PW.hurtWeight * h); }, 0) / rows.length : 1;
      const power = Math.max(PW.min, Math.min(PW.max, pw)), d = 1 + Math.floor(ctx.random() * 20), R = FO.chart.find((r) => d >= r.roll[0] && d <= r.roll[1]) ?? {};
      const soft = (m) => m > 1 ? 1 + (m - 1) * Math.min(1, power) : m; // a harsh roll bites only as hard as the squad can take
      count = Math.max(2, Math.round(count * soft(R.foeCount ?? 1) * Math.sqrt(power)));
      BOON_HP *= soft(R.foeHp ?? 1); run.boonHp = BOON_HP;
      run.fortune = { d, text: R.text ?? null, power: Math.round(power * 100) / 100 };
      if (R.text) run.news.push(`D20 · ${d} · ${R.text}`);
      if (R.allies) for (let i = 0; i < R.allies; i++) ctx.spawn(allyMech(ctx, run, { x: 8, z: -14 }, "EDF"));
      if (R.scrap) run.fortuneScrap = R.scrap;
    }
  }
  { // DO CHART (creator 2026-11-27): while the creator's "keep DO-ing" toggle is on, each stage rolls a second d20 from arcade.yml doChart, softened by squad power like the fortune; after doRun.stages rolls a finale, then the toggle switches off
    const DC = AR.doRun, doers = players.filter((p) => p.state?.keepDo && p.state?.frame);
    if (DC && doers.length) { const n = (doers[0].state.keepDoN ?? 0) + 1;
      if (n > DC.stages + 1) { for (const p of doers) { p.state.keepDo = false; p.state.keepDoN = 0; } run.news.push("DO RUN COMPLETE · the chart is spent · toggle it again for another"); }
      else { const fin = n === DC.stages + 1, d = 1 + Math.floor(ctx.random() * 20), R = fin ? DC.finale : (DC.chart.find((r) => d >= r.roll[0] && d <= r.roll[1]) ?? {}), power = run.fortune?.power ?? 1;
        const soft = (m) => m > 1 ? 1 + (m - 1) * Math.min(1, power) : m;
        count = Math.max(2, Math.min(DC.maxFoes, Math.round(count * soft(R.foeCount ?? 1))));
        BOON_HP *= soft(R.foeHp ?? 1); run.boonHp = BOON_HP;
        if (R.allies) for (let i = 0; i < R.allies; i++) ctx.spawn(allyMech(ctx, run, { x: -8, z: -14 }, "EDF"));
        if (R.scrap) run.fortuneScrap = (run.fortuneScrap ?? 1) * R.scrap;
        if (R.ace) for (let i = 0; i < R.ace; i++) ctx.spawn(mech(ctx, "trooper", spot(ctx, run), { faction: "threat", color: "#ffd84a", label: "DO ACE" }));
        run.news.push(fin ? `DO FINALE · ${R.text}` : `DO ${n}/${DC.stages} · d20 ${d} · ${R.text}`);
        for (const p of doers) p.state.keepDoN = n; } } }
  if (peace) { count = Math.max(3, Math.round(count / 2)); run.news.push("PEACETIME · the front is in a lull, a thin T.h.R.E.A.T. picket"); }
  const RL = run.rolls ?? {}, rnum = (k, d) => (typeof RL[k] === "number" && isFinite(RL[k]) ? RL[k] : d); // the arena's dials (creator 2026-12-09)
  if (run.rolls) { count = Math.max(1, Math.round(count * rnum("foes", 1))); BOON_HP *= rnum("hp", 1); run.boonHp = BOON_HP; for (let i = 0; i < Math.min(4, rnum("allies", 0)); i++) ctx.spawn(allyMech(ctx, run, { x: -8 + i * 4, z: -14 }, "SKS")); }
  const stAmb = run.type === "station-inside" && ctx.random() < rnum("ambush", AR.stationAmbush ?? 0.25); /* creator 2026-12-09: mostly a sludge-eaten SOS, sometimes an ambush (pirates/THREAT, or locals who took against you) */ if (stAmb) stationAmbush(ctx, run); else if (run.type === "station-inside") (run.news ??= []).push("SOS · the crew stopped answering"); const derelict = run.type === "derelict" || (run.type === "station-inside" && !stAmb); /* every station interior is a dead station full of the undead (creator 2026-12-09: "these should ALL be ... zombies") */ if (derelict) { count = Math.min(AR.doRun?.maxFoes ?? 32, Math.round(count * (AR.derelictFoes ?? 1.5))); run.news.push("NO LIFE SIGNS · the crew is gone"); run.derelictWoke = false; } // the zombies show themselves in the second room (creator #227200)
  const pool = bonus && AR.pools.bonus ? AR.pools.bonus : undead || derelict ? AR.pools.undead : run.g < 4 ? AR.pools.early : run.g < 10 ? AR.pools.mid : AR.pools.late;
  if (pool.includes('facewearer') && ctx.random() < ENEMIES.bluejay.starling.relief) {
    const a = mech(ctx, 'bluejay', {x:7,z:-9}, {faction:'sks',color:'#50ffac',label:'SKS · BLUEJAY'});
    a.state.ally = true; a.tags.push('arcally'); ctx.spawn(a);
    run.news.push('SKS BLUEJAY · covering your wing');
  }
  run.squads = 0; // one LEGATE squad a stage at most (Savi 2026-11-29: two squads plus the boss pinned every Uranus engine-room run)
  let r2n = 0; const dSpot = () => { const R = run.rooms; if (R.length < 3) return spot(ctx, run); for (let t = 0; t < 8; t++) { const o = spot(ctx, run), inTwo = Math.abs(o.x - R[1].x) < R[1].S / 2 && Math.abs(o.z - R[1].z) < R[1].S / 2; if (!inTwo) return o; if (r2n < 2) { r2n++; return o; } } const r = R[2 + Math.floor(ctx.random() * (R.length - 2))]; return { x: r.x + (ctx.random() - 0.5) * (r.S - 20), z: r.z + (ctx.random() - 0.5) * (r.S - 20) }; }; // a derelict: room one empty, two zombies at most in room two, the horde past it (creator #227450)
  // Followers share their leader's post even if they spawn across a doorway.
  const picket = (kind, at, o, home = at) => post(mech(ctx, kind, at, o), run, home, ENEMIES);
  let acesN = 0, mooksN = 0; const MK = RULES.aces?.mooks ?? [1, 19], mookCap = RULES.aces?.mookCap ?? 48;
  const toMars = Math.min(1, Math.max(0, run.g / Math.max(1, MARS_AT))); const squadOf = (lead, at) => { /* an ace's squad: 1-19 grunts of the stage's kinds formed up around it, bigger squads likelier toward Mars (creator 2026-12-09) */ const want = MK[0] + Math.min(MK[1] - MK[0], Math.floor(Math.pow(ctx.random(), 2.5 - 2 * toMars) * (MK[1] - MK[0] + 1))), n = Math.max(0, Math.min(want, mookCap - mooksN)); mooksN += n;
    for (let j = 0; j < n; j++) { const a = (j / Math.max(1, n)) * 6.283 + ctx.random() * 0.4, r = 7 + (j % 3) * 5; ctx.spawn(picket(pick(ctx, pool), { x: at.x + Math.cos(a) * r, y: at.y, z: at.z + Math.sin(a) * r }, { ace: 0, faction: "threat" }, at)); }
    if (n) run.news.push(`an ace leads a squad of ${n}`); };
  for (let i = 0; i < count; i++) { const kind = pick(ctx, pool); let ace = undead || derelict ? 0 : rollAce(ctx, run.g + 1, MARS_AT + 1, (DIFF.aceMul ?? 1) * rnum("aces", 1)); // ranks climb toward Mars and stay high past it (creator 2026-12-09: "the closer to Mars, the more likely the higher ones")
    if (!ace && !undead && !derelict && !peace && i === count - 1 && acesN < (RULES.aces?.minPerStage ?? 0) && rnum("aces", 1) > 0) ace = 1; // the stage's last roll guarantees its ace
    if (ace) acesN++;
    const z = undead || derelict || (bonus && !String(kind).startsWith("sludge_") && !String(kind).startsWith("threat_") && ctx.random() < (AR.bonusRun?.zombie ?? 0.5)) || (run.planet === "mars" && ctx.random() < (AR.zombieChance ?? 0)) || (RL.zombies != null && ctx.random() < rnum("zombies", 0)); // any mech can be a zombie shell, but nobody knows until the last planets: a rare one on Mars, then Earth is the reveal (creator 2026-11-23)
    if (ace && !z && RULES.aces?.commander && ENEMIES[RULES.aces.commander] && (run.squads = (run.squads ?? 0)) < (RULES.aces.squadsPerStage ?? 1)) { run.squads++; // an ace roll is a LEGATE squad, each mech its own rank colour (creator 2026-11-26: not one rainbow mech)
      const Q = RULES.aces.squad ?? [2, 3], n = Q[0] + Math.floor(ctx.random() * (Q[1] - Q[0] + 1)), N = RULES.aces.tiers.length, used = new Set(), at = spot(ctx, run);
      for (let j = 0; j < n; j++) { let t = j ? 1 + Math.floor(ctx.random() * N) : ace; for (let k = 0; k < N && used.has(t); k++) t = t % N + 1; used.add(t);
        ctx.spawn(picket(RULES.aces.commander, { x: at.x + Math.cos(j * 2.1) * 5, y: at.y, z: at.z + Math.sin(j * 2.1) * 5 }, { ace: t, faction: "threat" }, at)); }
      run.news.push(`a LEGATE squad of ${n} commanders is on the field`); squadOf(null, at); continue; }
    if (ace && !z) { const at = spot(ctx, run); ctx.spawn(picket(kind, at, { ace, faction: "threat" })); squadOf(kind, at); continue; }
    { const runner = kind !== "facewearer" && mars && !z && !ace && !peace && !!run.gate && !!AR.marsBreakout && ctx.random() < (AR.marsBreakout?.share ?? 0); const mo = picket(kind, derelict ? dSpot() : spot(ctx, run), z ? { undead: true, zombie: true, faction: "threat", color: "#7dff5a", label: kind === "unseen" ? "ZOMBIE · UNSEEN" : "ZOMBIE" } /* the derelict's crew are zombies and say so; an unseen there is a hidden zombie (creator 2026-12-08: "there should be zombies in this ship, that is why it is abandoned") */ : { ace, faction: "threat", ...(runner ? { label: "RUNNER · EARTHBOUND", color: "#ff5a3a" } : {}) });
      if (runner) { delete mo.state.watchPost; mo.state.runTo = { x: run.gate.x, z: run.gate.z }; mo.state.runReach = AR.marsBreakout.reach ?? 9; run.runners = (run.runners ?? 0) + 1; } // MARS BREAKOUT (creator #253363)
      ctx.spawn(mo); } }
  if (run.runners) run.news.push(`BREAKOUT · ${run.runners} T.h.R.E.A.T. mechs are running for the gate to Earth · stop them, every one that slips through fights you there`);
  if (derelict && ctx.random() < rnum("survivors", AR.survivorChance ?? 0.33)) { // SURVIVORS (creator 2026-12-09: "a one third chance of there being a percentile of survivors ... a God Mech or Full Custom Mech and super powered ace"): one holdout kept a pocket of the crew alive
    const pct = 3 + Math.floor(ctx.random() * 18), R = run.rooms ?? [], rm = R[R.length - 1] ?? { x: 0, z: -40 }, at = { x: rm.x, z: rm.z }, roll = ctx.random();
    const gods = Object.keys(ENEMIES).filter((k) => /^god_/.test(k) && !ENEMIES[k].boss), kind = roll < 0.34 && gods.length ? gods[Math.floor(ctx.random() * gods.length)] : roll < 0.67 ? (RULES.aces?.commander && ENEMIES[RULES.aces.commander] ? RULES.aces.commander : "trooper") : "trooper";
    const what = roll < 0.34 ? "A GOD MECH" : roll < 0.67 ? "A FULL CUSTOM MECH" : "A SUPER ACE";
    const o = mech(ctx, kind, at, { faction: "sks", color: "#ffd04a", label: `HOLDOUT · ${what}`, ace: roll >= 0.67 ? (RULES.aces?.tiers?.length ?? 6) : 0, hpMul: 2 });
    o.state.ally = true; o.state.neutral = false; o.state.provoked = true; o.state.holdout = true; ctx.spawn(o);
    run.survivors = pct; run.news.push(`SURVIVORS · ${pct}% of the crew held out behind ${what.toLowerCase()} in the last hold · reach them`); }
  { const A = AR.aces; if (A && !derelict) { // T.h.R.E.A.T. ACES (creator 2026-11-26): named elites from Saturn on, zombie-shell aces on Earth orbit and the Moon
    const n = undead ? A.zombie.count[0] + Math.floor(ctx.random() * (A.zombie.count[1] - A.zombie.count[0] + 1)) : run.pi >= A.fromPlanet && ctx.random() < A.chance ? (run.g >= A.lateFrom ? A.late : A.perStage) : 0;
    for (let i = 0; i < n; i++) { const kind = A.kinds[Math.floor(ctx.random() * A.kinds.length)], tier = Math.max(1, rollAce(ctx, run.g + 1, LADDER.length, DIFF.aceMul ?? 1));
      ctx.spawn(mech(ctx, kind, spot(ctx, run), undead ? { undead: true, zombie: true, faction: "threat", color: A.zombie.color, label: "ZOMBIE ACE" } : { ace: tier, faction: "threat" }));
      run.news.push(`${undead ? "ZOMBIE " : ""}ACE ${ENEMIES[kind].name} is on the field`); } } }
  if (bonus && AR.aces?.kinds?.length) { const BR = AR.bonusRun ?? {}, LT = BR.lieutenants ?? [1, 2], TT = BR.ltTier ?? [2, 4], N = RULES.aces?.tiers?.length ?? 6; // the bonus round (creator 2026-12-01): T.h.R.E.A.T.'s lieutenants and hardcore mercenaries who want the Arcadia out of action
    const n = LT[0] + Math.floor(ctx.random() * (LT[1] - LT[0] + 1));
    for (let i = 0; i < n; i++) { const kind = pick(ctx, AR.aces.kinds), tier = Math.min(N, TT[0] + Math.floor(ctx.random() * (TT[1] - TT[0] + 1)));
      ctx.spawn(mech(ctx, kind, spot(ctx, run), { ace: tier, faction: "threat", label: `T.h.R.E.A.T. LIEUTENANT · ${String(ENEMIES[kind]?.name ?? kind).split(" · ").pop()}` })); }
    run.news.push(`${n} T.h.R.E.A.T. LIEUTENANT${n > 1 ? "S" : ""} on the field · they want the Arcadia out of action`);
    if (ctx.random() < (BR.giantChance ?? 0.5)) { const kind = pick(ctx, AR.aces.kinds); ctx.spawn(mech(ctx, kind, spot(ctx, run), { ace: N, hpMul: 2, faction: "threat", color: "#ff3a2a", label: "MERCENARY GIANT · paid in full" })); run.news.push("a hardcore MERCENARY GIANT was paid to end you"); } }
  if (run.planet === "sun" && planetStage) sunForces(ctx, run);
  { const amb = ctx.place.state.arcAmbush; if (amb) { ctx.place.state.arcAmbush = null; const R = AR.contact?.races?.find((r) => r.id === amb);
    if (R) { for (let i = 0; i < 3; i++) ctx.spawn(mech(ctx, "trooper", spot(ctx, run), { faction: "threat", color: "#c08aff", label: R.name })); run.news.push(`${R.name} scouts shadow the battlefield`); } } }
  // Mars is in good standing with Earth (creator #61574): an EDF liaison pair fights beside the squad on every Mars planet stage
  if (mars && planetStage) { const ED = AR.earthDefense ?? {}; for (let i = 0; i < 2; i++) { const k = ENEMIES[ED.kind] ? ED.kind : "trooper", o = mech(ctx, k, { x: (i ? 10 : -10), z: -12 }, { faction: "sks", color: ED.color ?? "#4aa8ff", label: `EDF · ${String(ENEMIES[k]?.name ?? k).split(" · ").pop()}` }); o.state.ally = true; o.state.neutral = false; o.state.provoked = true; o.state.edf = true; o.tags = [...o.tags, "arcally"]; ctx.spawn(o); } run.news.push("EDF LIAISON · Mars stands with Earth · two Earth Defense Force mechs fly with you"); }
  // the planet's defence force (planet stages, and an enemy ship might be theirs)
  const D = AR.defense?.[run.planet];
  if (D && !peace && (planetStage || run.type === "enemy-ship")) {
    const hostile = ctx.random() < Math.max(Math.min(P.hostile ?? 0, AR.gods?.hostileFloor ?? 0.02), Math.max(0, Math.min(1, (P.hostile ?? 0) + (AR.gods?.hostileShift?.[run.diff ?? DIFF.id ?? "normal"] ?? 0)))), infight = ctx.random() < (P.infighting ?? 0), nd = Math.max(2, Math.round(count * 0.5));
    let side = null, say = "";
    if (hostile && infight) { side = "def"; say = `${D.label} DEFENCE fights everyone on the field`; }
    else if (hostile) { side = "threat"; say = `${D.label} DEFENCE sides with T.h.R.E.A.T. against you`; }
    else if (infight) { side = "sks"; say = `${D.label} DEFENCE is fighting T.h.R.E.A.T. · they won't shoot you`; }
    else say = `${D.label} DEFENCE holds its fire`;
    run.news.push(say);
    const fac = side === "def" ? `def_${run.planet}` : side; // each planet's force is its own faction (creator 2026-11-30)
    if (side) for (let i = 0; i < nd; i++) { const kd = D.surplus && ENEMIES[D.surplus] && ctx.random() < (D.surplusShare ?? 0.55) ? D.surplus : D.kind; ctx.spawn(mech(ctx, kd, spot(ctx, run), { faction: fac, color: D.color, label: D.label.split(" ")[0] })); }
    if (side && D.super && ENEMIES[D.super] && ctx.random() < (D.superChance ?? 0.25)) { ctx.spawn(mech(ctx, D.super, spot(ctx, run), { faction: fac, color: D.color, label: `${D.label} SUPER ROBOT`, boss: ENEMIES[D.super].name })); run.news.push(`${D.label} sends its super robot · ${ENEMIES[D.super].name}`); }
  }
  if (run.arrest) placeGods(ctx,run,'pluto');
  else if (run.type==='moon-finale') placeGods(ctx,run,'moon');
  else if (godStage(run) && (!peace || run.planet==='earth')) placeGods(ctx,run);
  if (run.planet === "earth" && !ROUTE[run.pi]?.bonus) { const ES = AR.endStory ?? {}, lines = ES[run.kind]; if (lines?.length) { run.news.push(...lines); run.storyLines = lines.length; } } // the last legs tell their story (creator 2026-12-04)
  if (run.planet === "earth" && run.kind !== "moon" && run.si === 0) { run.news.push("LIGHTNING STRIKES THE HOLD · the sample from the voyage wakes · every dead mech in orbit turns toward Earth"); ctx.emit("screenFlash", { color: "#cfe8ff", duration: 0.35, intensity: 0.8 }, { audience: { place: "arcade" } }); ctx.emit("playSound", { clip: "/cdn/moodboard-realistic-gritty/sfx-thunder-crack-close.mp3", volume: 0.9 }, { audience: { place: "arcade" } }); } // creator #61574: the heroes' sample gets lightning struck at Earth
  if (run.planet === "earth" && run.kind !== "moon") { const A = AR.earthDefense; run.news.push("EARTH DEFENSE FORCE flies with you"); if (A.super && ENEMIES[A.super] && ctx.random() < (A.superChance ?? 0.25)) { const sid = ctx.spawn(mech(ctx, A.super, { x: 0, z: -24 }, { faction: "sks", color: A.color, label: "EDF SUPER ROBOT" })); const so = ctx.getObject(sid); if (so) so.state.edf = true; run.news.push(`${ENEMIES[A.super].name} stands with you`); } for (let i = 0; i < A.count; i++) { const id = ctx.spawn(mech(ctx, A.surplus && ENEMIES[A.surplus] && i % 2 ? A.surplus : A.kind, { x: (i - 1.5) * 8, z: -14 }, { faction: "sks", color: A.color, label: A.label })); const e = ctx.getObject(id); if (e) e.state.edf = true; } }
  if (run.kind === "moon") { const A = AR.elves; if (ctx.random() < (ROUTE[run.pi].moonAllies?.elves ?? 0.4)) { run.news.push("THE MOON ELVES ride out to help you");
    if (ctx.random() < (AR.allyGodChance ?? 0.1)) {
      const fresh=RULES.godPools.god_moon.filter(k=>!run.gods?.some(g=>g.kind===k));
      const kind = pick(ctx, fresh.length?fresh:RULES.godPools.god_moon), who = ENEMIES[kind].name.split(" · ").pop();
      const escort = mech(ctx,kind,{x:12,z:-22},{faction:"sks",color:A.color,label:who});
      escort.state.ally = true; escort.state.allyGod = true; escort.tags.push("arcally");
      ctx.spawn(escort); run.news.push(`${who} flies with the elves`);
    } for (let i = 0; i < A.count; i++) ctx.spawn(mech(ctx, A.surplus && ENEMIES[A.surplus] && i % 2 ? A.surplus : A.kind, { x: (i - 1.5) * 8, z: -14 }, { faction: "sks", color: A.color, label: "ELVES" })); if (A.super && ENEMIES[A.super] && ctx.random() < (A.superChance ?? 0.15)) { ctx.spawn(mech(ctx, A.super, { x: 0, z: -24 }, { faction: "sks", color: A.color, label: "ELVEN SUPER ROBOT" })); run.news.push(`${ENEMIES[A.super].name} rises from the elven city`); } } else run.news.push("the elven city keeps its gates shut"); }
  // the stage's boss: the warden before each warp gate; LEGION at Earth, and again on the Moon
  const ex = run.rooms[run.exitRoom], bossAt = { x: ex.x, z: ex.z + 6 };
  if (run.type === "capital-hull") run.news.push("THE HULL · gun decks and point defence all the way to the breach");
  else if (run.type === "capital-core") { const C = AR.story?.capital ?? {}; reactor(ctx, ex); ctx.spawn(mech(ctx, "rex", bossAt, { size: 1.4, hpMul: (C.wardenHp ?? 2.2) + run.pi * 0.3, faction: "threat", color: "#ff3a2a", label: "REACTOR WARDEN", boss: "REACTOR WARDEN" })); run.news.push("THE REACTOR · its warden stands at the core"); }
  else if (run.planet === "earth" && run.si === 1) { const bid = ctx.spawn(mech(ctx, "rex", bossAt, { size: 2.2, hpMul: 3, undead: true, zombie: true, faction: "threat", color: "#7dff5a", label: "LEGION", boss: "LEGION" })); const KL = ["trooper", "grunt", "reaper", "unseen", "trooper", "grunt"], limbs = KL.filter((k) => ENEMIES[k]).map((k, i) => { const a = i / KL.length * 6.283; return ctx.spawn(mech(ctx, k, { x: bossAt.x + Math.cos(a) * 10, z: bossAt.z + Math.sin(a) * 10 }, { size: 1.3, hpMul: 1.4, undead: true, zombie: true, faction: "threat", color: "#7dff5a", label: "LEGION LIMB" })); }); run.legion = { id: bid, limbs, open: false }; run.news.push("LEGION · every dead mech you dropped has fused into one · break its six limbs to open the core"); } // creator #61574: a giant multipart mech zombie made of all the defeated zombies; its limbs seal the core (Savi's pick: core held at 70% while any limb lives)
  else if (run.kind === "moon") { ctx.spawn(mech(ctx, "rex", bossAt, { size: 2.6, hpMul: 4, undead: true, zombie: true, faction: "threat", color: "#7dff5a", label: "LEGION REFORMED", boss: "LEGION" })); run.news.push("LEGION has reformed on the Moon"); }
  else if (run.planet === "saturn" && run.kind === "planet" && !run.voyage && ENEMIES.threat_behemoth) { ctx.spawn(mech(ctx, "threat_behemoth", bossAt, { size: 1, hpMul: 1, faction: "threat", color: "#ff4ab0", label: "BEHEMOTH", boss: "BEHEMOTH" })); run.news.push("THREAT BEHEMOTH holds the ring-city exit · its MEGA BEAM charges pink: dodge it"); } // Saturn mid-boss before the space leg (creator 2026-11-26: page 5's enemy)
  else if (run.last) { ctx.spawn(mech(ctx, "rex", bossAt, { hpMul: 1.6 + run.pi * 0.3, faction: "threat", color: "#ff3a2a", label: "GATE WARDEN", boss: "WARDEN" })); }
}

// ---- GODS ON THE FIELD (creator 2026-11-26): every god of the planet in its own room, 1-3 minions in a knot around it.
// Each god rolls once on the planet's hostile odds (difficulty-shifted): hostile = faction "defence", hunting; else neutral,
// standing guard, off the stage's count, till a pilot hurts it (scripts/enemy.js flips it and its knot by godId)
// an ally a hail sends (creator 2026-11-26): drawn from this planet's own god forces, one of a god's minions, with a small roll per helper to be the full god mech
function allyMech(ctx, run, at, race) {
  const home = run.kind === "planet"; // a planet's own god forces stay in their own sphere: off the planet (space, stations, gates) a hail sends SKS troopers (creator 2026-12-09)
  const pool = home ? (RULES.godPools?.[`god_${run.planet}`] ?? []).filter((k) => ENEMIES[k]) : [], D = home ? AR.defense?.[run.planet] : null;
  let kind = D?.kind && ENEMIES[D.kind] ? D.kind : "trooper", god = false;
  if (pool.length) { const g = pool[Math.floor(ctx.random() * pool.length)], mins = (RULES.godMinions?.[g] ?? []).filter((k) => ENEMIES[k]);
    if (ctx.random() < (AR.allyGodChance ?? 0.1) || !mins.length) { kind = g; god = true; } else kind = mins[Math.floor(ctx.random() * mins.length)]; }
  const who = String(ENEMIES[kind]?.name ?? kind).split(" · ").pop();
  const o = mech(ctx, kind, at, { faction: "sks", color: god ? "#ffd04a" : "#3cff7a", label: `${String(race ?? "ALLY").split(" ")[0]} · ${who}` });
  o.state.ally = true; o.state.neutral = false; o.state.provoked = true; if (god) o.state.allyGod = true;
  o.tags = [...o.tags, "arcally"];
  return o;
}
function godStage(run) { return run.type==="moon-finale" || run.kind === "planet" && String(run.type ?? "").startsWith("planet-") && !!RULES.godPools?.[`god_${run.planet}`]; }
function placeGods(ctx, run, home=run.planet) {
  if (home === "sun") return sunGods(ctx, run);
  const GD = AR.gods ?? {}, P = GD[home] ?? ROUTE[run.pi] ?? {}, pool = (RULES.godPools[`god_${home}`] ?? []).filter((k) => ENEMIES[k]);
  const odds = Math.max(Math.min(P.hostile ?? 0, AR.gods?.hostileFloor ?? 0.02), Math.max(0, Math.min(1, (P.hostile ?? 0) + (GD.hostileShift?.[run.diff ?? DIFF.id ?? "normal"] ?? 0)))) /* creator 2026-11-30: hard never takes a planet under 2%: mars stays at 2% */;
  const R = run.rooms, free = R.map((_, k) => k).filter((k) => k && k !== run.exitRoom && (home!=='pluto' || (R[k].S>=30 && (R[k].y??0)>0 && (!run.startAt || Math.abs((R[k].y??0)-run.startAt.y)>30 || Math.hypot(R[k].x-run.startAt.x,R[k].z-run.startAt.z)>160))));
  for (let i = free.length - 1; i > 0; i--) { const j = Math.floor(ctx.random() * (i + 1)); [free[i], free[j]] = [free[j], free[i]]; }
  // Different decks first; never use the B9 boardroom or block the surface pad.
  if(home==='pluto') {
    const floors=new Set(), primary=[], more=[];
    for(const k of free) {
      const y=R[k].y??0, deck=run.floorYs?.reduce((a,v)=>Math.abs(v-y)<Math.abs(a-y)?v:a)??y;
      (floors.has(deck)?more:primary).push(k); floors.add(deck);
    }
    free.splice(0,free.length,...primary,...more);
  }
  if (home!=='pluto' && free.length < Math.min(pool.length, GD.maxPerStage ?? 6) && R.length > 1) free.push(run.exitRoom); // the exit room last, if the stage is short
  // Oversubscribed worlds draw without replacement; rotate the roster before the room cap.
  if (pool.length > Math.min(free.length, GD.maxPerStage ?? 6)) for (let i = pool.length - 1; i > 0; --i) {
    const j = Math.floor(ctx.random() * (i + 1)); [pool[i],pool[j]] = [pool[j],pool[i]];
  }
  const gods = pool.slice(0, Math.min(pool.length, GD.maxPerStage ?? 6, free.length)), M = GD.minions ?? [1, 3], KN = GD.knot ?? 9;
  const force = String(ENEMIES[pool[0]]?.name ?? "").split(" · ")[0] || `${NAME[home]} DEFENCE FORCE`;
  run.gods = [];
  gods.forEach((kind, i) => {
    const ally = ctx.random() < odds, feud = !ally && ctx.random() < (P.infighting ?? 0), r = R[free[i]], hostile = ally || feud, godId = `${kind}:${run.warpN ?? 0}`, col = ally ? (GD.threatColor ?? GD.hostileColor) : hostile ? GD.hostileColor : GD.neutralColor; // any god may side with T.h.R.E.A.T., a random roll per god per stage (creator 2026-11-29) // creator #61574: the planet's odds to turn on you = siding with T.h.R.E.A.T.; its infighting odds = a god fighting everyone; Neptune (no odds, sworn against T.h.R.E.A.T.) stands aside (creator 2026-11-29)
    const who = String(ENEMIES[kind].name ?? kind).split(" · ").pop(), at = { x: r.x + (ctx.random() - 0.5) * 8, y:r.y??0, z: r.z + (ctx.random() - 0.5) * 8 };
    const fac = ally ? "threat" : "defence", tag = ally ? `${who} · T.h.R.E.A.T. ALLY` : who; // a god siding with T.h.R.E.A.T. marches with it: no infighting with its troops, still a god by name and lore
    const st = (o) => { o.state.godId = godId; o.state.faction = fac; if (ally) o.state.threatAlly = true; if (!hostile) { o.state.neutral = true; o.state.provoked = false; } return o; };
    ctx.spawn(st(mech(ctx, kind, at, { faction: fac, color: col, label: tag })));
    const mins = (RULES.godMinions?.[kind] ?? []).filter((k) => ENEMIES[k]), n = mins.length ? M[0] + Math.floor(ctx.random() * (M[1] - M[0] + 1)) : 0;
    for (let j = 0; j < n; j++) { const a = (j / n) * 6.283 + ctx.random(); ctx.spawn(st(mech(ctx, mins[j % mins.length], { x: at.x + Math.cos(a) * KN, y:at.y, z: at.z + Math.sin(a) * KN }, { faction: fac, color: col, label: tag }))); }
    run.gods.push({ kind, who, hostile, ally, minions: n, room: free[i] });
    if (!(run.pantheon ??= []).some((g) => g.kind === kind)) run.pantheon.push({ kind, who, planet: home }); // remembered for Pluto's townsfolk (creator 2026-12-07)
    run.news.push(`${who} of the ${force} ${ally ? "sides with T.h.R.E.A.T." : feud ? "fights everyone on the field" : "stands aside"}`);
  });
}
// THE SUN (creator 2026-12-01): every god mech is somehow here, nobody knows who is in them; they held back until the pilots came,
// then turn on the Lesser Ultra-Sol knock-offs and the zombified sun gods. The Corrupted SunStar Squad holds the field; each one
// that falls explodes and is remade whole, stops fighting and thanks you. Numbers in arcade.yml sunRun are Savi's picks.
function sunGods(ctx, run) {
  const SR = AR.sunRun ?? {}, R = run.rooms, free = R.map((_, k) => k).filter((k) => k && k !== run.exitRoom);
  const pools = Object.values(RULES.godPools ?? {}).map((a) => a.filter((k) => ENEMIES[k])).filter((a) => a.length);
  for (let i = pools.length - 1; i > 0; i--) { const j = Math.floor(ctx.random() * (i + 1)); [pools[i], pools[j]] = [pools[j], pools[i]]; }
  run.gods = [];
  pools.slice(0, Math.min(SR.allyGods ?? 6, free.length || 1)).forEach((pl, i) => { const kind = pick(ctx, pl), r = R[free[i % Math.max(1, free.length)]] ?? R[0];
    const who = String(ENEMIES[kind].name ?? kind).split(" · ").pop(), o = mech(ctx, kind, { x: r.x + (ctx.random() - 0.5) * 12, z: r.z + (ctx.random() - 0.5) * 12 }, { faction: "sks", color: "#ffe27a", label: `${who} · PILOT UNKNOWN`, hpMul: SR.godHp ?? 5 }); // tester 2026-12-01: all six fell inside two minutes, so they hold now
    o.state.ally = true; o.state.neutral = false; o.state.provoked = true; o.state.holdsOn = true; o.tags = [...o.tags, "arcally"]; ctx.spawn(o); run.gods.push({ kind, who, ally: false, hostile: false, minions: 0 }); });
  run.news.push(`${run.gods.length} GOD MECHS from every pantheon stand on the platform · nobody knows who is in them or how they got here · they fight the Ultra-Sol`);
}
function sunForces(ctx, run) {
  const SR = AR.sunRun ?? {}, L = SR.lesser ?? [3, 5], ZG = SR.zombieGods ?? [1, 2], sunPool = (RULES.godPools?.god_sun ?? []).filter((k) => ENEMIES[k]);
  const nL = L[0] + Math.floor(ctx.random() * (L[1] - L[0] + 1));
  const w1 = (o) => { o.state.sunWave1 = true; return o; }; // wave one: the knock-offs and the zombie gods come first; the squad waits (creator: Ultra-Sols and zombie gods before the SunStars)
  for (let i = 0; i < nL; i++) ctx.spawn(w1(mech(ctx, "sunstar_lesser", spot(ctx, run), { faction: "threat", color: "#ffb030", label: "LESSER ULTRA-SOL" })));
  const nZ = ZG[0] + Math.floor(ctx.random() * (ZG[1] - ZG[0] + 1));
  for (let i = 0; i < nZ && sunPool.length; i++) { const k = pick(ctx, sunPool); ctx.spawn(w1(mech(ctx, k, spot(ctx, run), { faction: "threat", undead: true, color: "#7aff5a", label: `ZOMBIFIED · ${String(ENEMIES[k].name ?? k).split(" · ").pop()}` }))); }
  if (run.sunWatch) return;
  const ex = run.rooms[run.exitRoom] ?? run.rooms[run.rooms.length - 1]; run.sunSquad = []; run.sunHold = { n: SR.squad ?? 4, x: ex.x, z: ex.z }; // the squad lands once wave one is down (sunTick)
  run.sunYears = 1500 + Math.floor(ctx.random() * 48501); // "we will be refuelling it in 1,500-50,000 years... nah it's actually [random number of earth years] haha" (creator 2026-12-01)
  run.news.push(`LESSER ULTRA-SOL x${nL} · ${nZ} zombified sun god${nZ > 1 ? "s" : ""} · the CORRUPTED SUNSTAR SQUAD waits behind them`);
}
const SUN_POS = new Map(); // last seen spot of each squad mech, kept off the shared state
const SUN_THANKS = ["\"...the black is gone. Thank you, pilot. Truly.\"", "\"I can see again. We were... we were not ourselves.\"", "\"Hold your fire, friend. We are whole. Thank you.\"", "\"The sun remade us. You gave it the chance.\"", "\"Light returns. We owe you everything.\"", "\"Thank you. Now, let us talk about that gate.\""];
const SUN_N = ["ALPHA", "BETA", "GAMMA", "DELTA", "EPSILON", "ZETA"];
function sunSquadLands(ctx, run) {
  const H = run.sunHold; run.sunHold = null; run.sunSquad = [];
  for (let i = 0; i < H.n; i++) { const a = (i / H.n) * 6.283, at = { x: H.x + Math.cos(a) * 16, z: H.z + Math.sin(a) * 16 }, n = SUN_N[i] ?? String(i + 1);
    const o = mech(ctx, "sunstar_corrupt", at, { faction: "threat", color: "#b45aff", label: `CORRUPTED SUNSTAR ${n}` }); o.state.pilotKill = true;
    run.sunSquad.push({ id: ctx.spawn(o), n, x: at.x, z: at.z }); }
  ctx.emit("screenFlash", { color: "#d9a0ff", duration: 0.8, intensity: 0.6 }, { audience: "all" });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: H.x, y: 4, z: H.z }, volume: 0.7 });
  clog(ctx, `THE ULTRA-SOL ARE BROKEN · the CORRUPTED SUNSTAR SQUAD drops onto the platform by the gate · ${H.n} of them`, "#d9a0ff");
}
function sunPending(run){return !!run.sunHold || !!(run.sunSquad?.length && !run.sunTalk);}
function sunTick(ctx, run) {
  let changed = false;
  if (run.sunHold) { if (run.phase !== "fight" || ctx.query({ tags: ["arcfoe"] }).some((e) => e.state.sunWave1 && !e.state.dead && (e.state.hp ?? 1) > 0 && e.feetPosition.y > -20)) return;
    sunSquadLands(ctx, run); ctx.place.state.arc = { ...run }; return; }
  for (const m of run.sunSquad) { if (m.done) continue; const o = ctx.getObject(m.id);
    if (o && !o.state?.dead && (o.state?.hp ?? 1) > 0) { const f = o.feetPosition; SUN_POS.set(m.id, { x: f.x, z: f.z }); continue; }
    const at = SUN_POS.get(m.id) ?? m; SUN_POS.delete(m.id); m.done = true; changed = true;
    const pos = { x: at.x, y: 4, z: at.z };
    ctx.emit("screenFlash", { color: "#fff2b0", duration: 0.6, intensity: 0.7 }, { audience: "all" });
    ctx.emit("shockwave", { position: pos, speed: 40, thickness: 3, intensity: 1 }, { audience: "all" });
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warp-whoosh.mp3", position: pos, volume: 1 });
    const r = mech(ctx, "sunstar_lesser", { x: at.x + 3, z: at.z }, { faction: "sks", color: "#ffe27a", label: `SUNSTAR ${m.n} · RESTORED` });
    r.state.ally = true; r.state.neutral = true; r.state.provoked = false; r.state.restored = true; r.tags = [...r.tags, "arcally"]; ctx.spawn(r);
    clog(ctx, `SUNSTAR ${m.n} explodes, and the sun remakes it whole · ${SUN_THANKS[run.sunSquad.indexOf(m) % SUN_THANKS.length]}`, "#ffd84a"); }
  if (changed && run.sunSquad.every((m) => m.done) && !run.sunTalk) { run.sunTalk = true;
    clog(ctx, "SUNSTAR SQUAD: \"This platform is ours. The warp gates every world in this system uses? We made them. The sun is the first gate, the biggest one.\"", "#ffb030");
    clog(ctx, "SUNSTAR SQUAD: \"We are glad someone finally made it out here. Things are coming through the sun. Sludge, knock-offs, worse. Walk to the gate, pilots. We should talk about shutting it.\"", "#ffb030");
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-walkie-talkie-squelch-click.mp3", position: { x: 0, y: 4, z: 6 }, volume: 0.8 }); }
  if (changed) ctx.place.state.arc = { ...run };
}
function sweep(ctx) { SUN_POS.clear(); const stageTags = ["arcfoe", "arcstage", "fx", "pickup", "townfolk", "drill-drop"]; // A planted Gate 2 drill belongs to the battlefield it hit, not the next password's stage.
  if (ctx.sweep) return ctx.sweep(stageTags); /* through the build queue: the census is taken when the row lands */ for (const t of stageTags) for (const r of ctx.query({ tags: [t], select: "ids" })) { const id = r.id ?? r; if (ctx.getObject(id)) ctx.destroy(id); } } // a child (a wound's hands h0..h6) dies with its parent: never destroyed twice
// ---- ARENA and QUICK MISSION (creator 2026-11-23): one stage of a picked (or random) environment; the arena throws
// waves at the squad until they walk into the gate, a quick mission is one stage start to exit gate
const ARENA_TYPES = AR.arena.stages.map((x) => x.id).filter((t) => T[t]);
function modeStage(ctx, mode, type, rolls) {
  const s = ctx.place.state, old = s.arc, now = ctx.now(); sweep(ctx);
  const ty = type && T[type] ? type : pick(ctx, ARENA_TYPES);
  const planet = ty.startsWith("planet-") ? ty.slice(7) : ty === "moon-finale" || ty === "earth-orbit" ? "earth" : pick(ctx, ty === "derelict" ? ["uranus", "saturn", "jupiter", "mars"] : ["neptune", "uranus", "saturn", "jupiter", "mars"]);
  const kind = ty.startsWith("planet-") ? "planet" : ty === "moon-finale" ? "moon" : "space";
  const run = { mode, idx: -1, g: mode === "quick" ? AR.arena.quickRung : AR.arena.waveStart, pi: Math.max(0, ROUTE.findIndex((P) => P.planet === planet)), si: 0, planet, kind, last: false, total: 1,
    type: ty, phase: "brief", at: now, downs: 0, news: [], left: 0, wave: 1, warpN: (old?.warpN ?? 0) + 1, rolls: rolls && typeof rolls === "object" ? rolls : null };
  run.label = T[ty].label; run.planetName = NAME[planet]; DIFF = diffOf("normal");
  build(ctx, run); s.arc = run;
  for (const p of ctx.place.players) { if (!p.state) continue; p.state.arcWarp = warpOf(ctx, run); if (p.state.frame && !p.state.dead) { p.state.hp = p.state.maxHp ?? p.state.hp; p.state.en = p.state.maxEn ?? p.state.en; } }
  clog(ctx, `${mode === "quick" ? "QUICK MISSION" : "ARENA"} · ${run.label}`, "#ffd04a");
}
function warrantStage(ctx, arrest, rolls) { // THE WARRANT (creator 2026-11-26): their flagship, their eight executives (one per trigram, 8x8 = 64) in their own mechs; all down and the gate opens. ARREST: the lawmen's grand finale, the boardroom itself
  const W = AR.warrant, F = arrest ? (W.finale ?? {}) : {}; modeStage(ctx, "quick", F.type ?? W.type, rolls); const run = ctx.place.state.arc;
  run.label = F.label ?? W.label; run.planetName = "T.h.R.E.A.T."; run.warrant = true; run.arrest = !!arrest;
  const farSpot = (ctx, run) => { const S0 = run.startAt; let b = spot(ctx, run); for (let t = 0; S0 && t < 12; t++) { if (Math.abs((b.y ?? S0.y) - S0.y) > 30 || Math.hypot(b.x - S0.x, b.z - S0.z) > 160) return b; /* 160 m: aces from 90 m reached the pad in 50 s (tester 2026-12-07) */ b = spot(ctx, run); } return b; }; // never deploy on the landing: a fresh pilot was shot in the back 30 m from it (Savi 2026-12-07, tester walk; 90 m my pick)
  for (let i = 0; i < (F.guards ?? 0); i++) { const kd = pick(ctx, AR.pools.late); ctx.spawn(mech(ctx, kd, farSpot(ctx, run), { ace: 1 + Math.floor(ctx.random() * 3), faction: "threat" })); }
  if (arrest && run.floorYs?.length) { // SECURITY ON EVERY FLOOR (creator 2026-12-07: "we land at ground floor, and go through the city and fight some of the security forces"): a squad holds each floor from the surface down; 3 a floor is Savi's pick
    const FY = run.floorYs, fOf = (y) => FY.reduce((bi, v, i) => Math.abs(v - (y ?? 0)) < Math.abs(FY[bi] - (y ?? 0)) ? i : bi, 0), SK = ["threat_bulwark", "threat_skater", "threat_striker"].filter((k) => ENEMIES[k]);
    FY.forEach((fy, fi) => { if (fi === FY.length - 1 || !SK.length) return; const S0 = run.startAt, rs = run.rooms.filter((r, ri) => ri > 0 && r.S >= 30 && fOf(r.y) === fi && !(S0 && Math.abs((r.y ?? 0) - S0.y) < 30 && Math.hypot(r.x - S0.x, r.z - S0.z) < 70)); /* no squad on the landing: the tester died twice in 70 s to a guard 2 m from it (2026-12-07; 70 m my pick) */ if (!rs.length) return;
      for (let j = 0; j < (F.security ?? 3); j++) { const r = rs[j % rs.length], a = ctx.random() * 6.283; ctx.spawn(mech(ctx, SK[j % SK.length], { x: r.x + Math.cos(a) * 12, z: r.z + Math.sin(a) * 12, ...(r.y ? { y: r.y } : {}) }, { faction: "threat", color: "#ff5a4a", label: `T.h.R.E.A.T. SECURITY · ${fi === 0 && run.arkYs?.length ? "SURFACE" : "B" + (fi + 1 + (run.arkYs?.length ? 0 : 3))}` })); } });
    run.news.push("T.h.R.E.A.T. SECURITY holds every floor · fight through them on the way down"); }
  if (arrest) { run.planetName = "PLUTO"; run.news.push("GRAND FINALE · PLUTO · a mile-wide hexagon city under the ice, the ark on the surface, two buried floors under it, then six city floors under six bubbles · take the stairwells DOWN to the boardroom", "the four you caught broke out · all eight hold the boardroom at the bottom · their backup comes through the wall hatches and the ceiling traps", "every floor's stairs down are on the far side from where you came in"); }
  for (const [i, X] of W.execs.entries()) { if (!arrest && X.hidden) continue; const ES0 = run.execSpots ?? [], hid = W.execs.slice(0, i).filter((Y) => Y.hidden === X.hidden).length, at = (arrest && (X.hidden ? ES0[ES0.length - 4 + hid] : ES0[hid])) || spot(ctx, run); /* the onion city: the four that broke out hold domes 3 and 4, the hidden four guard domes 5 and the heart (creator 2026-11-30) */ if (!ENEMIES[X.kind]) continue; // the warrant serves the four field execs; the ARREST brings the four hidden ones and drags the first four back (creator 2026-11-26)
    const CK = arrest && X.ceoKind && ENEMIES[X.ceoKind] ? X.ceoKind : null, K = CK ?? X.kind; // THE ARREST: each in its own final-boss machine at SunStar strength (creator 2026-12-07)
    ctx.spawn(mech(ctx, K, at, { ace: CK ? 0 : X.ace, hpMul: CK ? (W.ceo?.hpMul ?? 1) : W.hpMul * (F.hpMul ?? 1), faction: "threat", color: W.color, label: X.name, ...(arrest ? { boss: X.name } : {}) }));
    run.news.push(`EXECUTIVE ${X.name} · ${ENEMIES[K].name}`); }
  if (arrest) { const CP = W.finale?.locals ?? {}, roll = () => ctx.random() < (CP.engage ?? 1 / 3);
    // PIRATE RAIDERS (creator 2026-11-30): squatting in the same domes; each crew rolls 1 in 3 to engage, and an engaged crew fights everyone
    const PX = new RegExp(CP.pirateExclude ?? "^(glob_|sludge_|astral_|rogue_|super_|threat_behemoth|threat_legate|zace_)"), PPOOL = Object.keys(ENEMIES).filter((k) => k !== "facewearer" && k !== "bluejay" && !PX.test(k) && ENEMIES[k]?.hp && ENEMIES[k]?.sprite && !ENEMIES[k]?.boss);
    const crews = [];
    for (let c = 0; c < (CP.pirateCrews ?? 2); c++) { const on = roll(), at = farSpot(ctx, run), col = on ? "#ff4a4a" : "#c89a6a", tag = on ? "PIRATE RAIDERS" : "PIRATES · LYING LOW", gid = `pirates${c}`; crews.push({ on, at, col, gid });
      // junkers (creator 2026-11-30): any pantheon's or faction's mech at its core numbers, no special moves or transformations, scrap-welded
      for (let j = 0; j < (CP.crew ?? 3); j++) { const o = mech(ctx, pick(ctx, PPOOL.length ? PPOOL : ["grunt", "scout", "trooper"]), { x: at.x + (j - 1) * 9, y: at.y ?? 0, z: at.z + (j % 2) * 7 }, { faction: "pirate", color: col, label: tag, junk: true, godId: gid }); if (!on) { o.state.neutral = true; o.state.provoked = false; } ctx.spawn(o); }
      run.news.push(on ? "PIRATE RAIDERS spotted · junk mechs from every army · they fight anyone" : "a pirate crew lies low · leave them be, or don't"); }
    // THE PIRATE BOSS (creator 2026-11-30): rolled from the boss table; on hard and up a second crew gets its own
    { const BT = CP.bosses ?? [{ id: "rogue", w: 1 }], hard = (() => { const D = diffOf(run.diff ?? ctx.place.state.arcDiff); return (D.base ?? D.id) === "hard" || (D.tier ?? 0) >= 2; })(), nb = Math.min(crews.length, hard ? 2 : 1);
      for (let b = 0; b < nb; b++) { const C = crews[b], tw = BT.reduce((t, r) => t + (r.w ?? 1), 0); let r = ctx.random() * tw, row = BT[0]; for (const R of BT) { r -= R.w ?? 1; if (r <= 0) { row = R; break; } }
        const at = { x: C.at.x, y: C.at.y ?? 0, z: C.at.z - 12 }; let o, name;
        if (row.id === "rogue") {
          const k=pick(ctx,RAID.captains); name=ENEMIES[k].name;
          o=mech(ctx,k,at,{faction:'pirate',color:'#c070ff',label:name,boss:name,godId:C.gid,hpMul:CP.bossHp??1});
          if(k==='rogue_gate1') o.behavior=['scripts/enemy.js','scripts/rogue-gate.js'];
        }
        else { const pre = row.id === "super" ? "super_" : "god_", pool = Object.keys(ENEMIES).filter((k) => k.startsWith(pre) && ENEMIES[k]?.sprite), kd = pick(ctx, pool.length ? pool : ["rex"]);
          o = mech(ctx, kd, at, { faction: "pirate", color: "#ff4a4a", label: "PIRATE BOSS", boss: `JUNK ${ENEMIES[kd].name}`, godId: C.gid, junk: true, hpMul: CP.bossHp ?? 1 }); name = `a stolen JUNK ${ENEMIES[kd].name}`; }
        if (!C.on) { o.state.neutral = true; o.state.provoked = false; } ctx.spawn(o); run.news.push(`PIRATE BOSS · ${name}`); } }
    // GODMECH DEVOTEES (creator 2026-11-30): sworn to protect the people who live here; each knot follows the stars, 1 in 3 holds its oath against you
    const gods = Object.keys(RULES.godMinions ?? {}).filter((g) => (RULES.godMinions[g] ?? []).some((k) => ENEMIES[k]));
    for (let c = 0; c < Math.min(gods.length, CP.devoteeKnots ?? 2); c++) { const g = gods.splice(Math.floor(ctx.random() * gods.length), 1)[0], on = roll(), at = spot(ctx, run), who = String(ENEMIES[g]?.name ?? g).split(" · ").pop(), mins = RULES.godMinions[g].filter((k) => ENEMIES[k]);
      const col = on ? (AR.gods?.threatColor ?? "#c08aff") : (AR.gods?.neutralColor ?? "#ffe27a"), tag = on ? `DEVOTEES OF ${who} · OATH-BOUND` : `DEVOTEES OF ${who}`;
      for (let j = 0; j < (CP.crew ?? 3); j++) { const o = mech(ctx, mins[j % mins.length], { x: at.x + Math.cos(j * 2.1) * 9, z: at.z + Math.sin(j * 2.1) * 9 }, { faction: on ? "threat" : "defence", color: col, label: tag, godId: `devotees${c}` }); if (!on) { o.state.neutral = true; o.state.provoked = false; } ctx.spawn(o); }
      run.news.push(on ? `DEVOTEES OF ${who} hold their oath · they stand with T.h.R.E.A.T.` : `DEVOTEES OF ${who} stand aside · they won't fire first`); }
    if (run.captives?.length) run.news.push(`SIDE OBJECTIVE · ${run.captives.length} cells of innocent captives, one a dome · stand at a cell to cut it open`); }
  run.news.unshift("WARRANT IN HAND · arrest the executives");
  clog(ctx, "WARRANT · sworn on Neptune, co-signed by every agency that answered: bring in T.h.R.E.A.T.'s executives", "#ffd84a");
  ctx.place.state.arc = { ...run }; // the HUD reads the whole row: the boardroom's own name, not the quick mission's planet (Savi 2026-11-29, tester: it read MARS · SPACE STATION)
}
function stage(ctx, idx, keepRolls, diff, voyage, resuming = false) {
  const s = ctx.place.state, old = s.arc, L = LADDER[idx];
  if (idx === 0 && !keepRolls && !voyage && old && !old.mode && old.idx > 0 && old.phase !== "credits") logRun(ctx, old, ctx.place.players.filter((p) => p.state), "ABANDONED"); // a run given up still counts in the records (creator 2026-11-26)
  sweep(ctx);
  if (idx === 0 && !keepRolls && !voyage) { s.arcBoons = null; s.arcMet = null; s.arcSky = null; s.arcAmbush = null; s.arcCap = null; s.arcRes = null; s.arcDuel = null; s.marsRun = 0; } // a new run wipes every flag the old one carried (creator 2026-11-26: "then everything resets")
  const ST = AR.story; // STORY MODE VOYAGE (creator 2026-11-27): a fresh story run starts the clock; a new planet starts a new crossing
  if (s.arcStory && ST) { const fresh = idx === 0 && !keepRolls && !voyage;
    if (fresh || !s.arcVoy) { const d = ST.neptuneDays; s.arcVoy = { planet: L.planet, days: d, day: 1, rollsLeft: d * ST.rollsPerDay, rollInDay: 0, totalDay: 1 };
      for (const p of ctx.place.players) if (p.state) { p.state.storyMul = {}; p.state.storyLv = {}; p.state.ppKill = 0; p.state.storyPP = s.arcNG ? (ST.ngPlus?.pp ?? 0) : 0; p.state.storyTrain = null; p.state.ppLog = []; p.state.ppCard = null; p.state.brassNames = p.state.brassSeed?.names ?? []; p.state.brassTitles = p.state.brassSeed?.titles ?? {}; } } /* a typed code's used brass survives the fresh-voyage wipe (Savi 2026-11-30) */
    else if (s.arcVoy.planet !== L.planet) { const LG = ST.legs?.[L.planet], d = LG ? (LG.planet ?? 0) + (LG.space ?? 0) : ST.crossDays; s.arcVoy = { ...s.arcVoy, planet: L.planet, days: d, day: 1, rollsLeft: d * ST.rollsPerDay, rollInDay: 0 }; } }
  if (s.arcStory && s.arcVoy && ST && !voyage && !keepRolls && !(resuming && s.arcVoy.seg > 0)) { const LG = ST.legs?.[L.planet]; // this ladder stage's own share of the leg's days (creator 2026-11-27: planets outlast the space between, except Mars)
    if (LG) { const sp = LADDER.filter((x) => x.planet === L.planet && x.kind === "space").length || 1, days = L.kind === "planet" ? (LG.planet ?? 0) : L.kind === "space" ? (LG.space ?? 0) / sp : 0;
      s.arcVoy = { ...s.arcVoy, seg: Math.max(1, Math.round(days * ST.rollsPerDay)) }; } }
  if (!s.arcStory) { if (idx === 0 && !keepRolls && !voyage) s.arcVoy = null; for (const p of ctx.place.players) if (p.state && (p.state.storyMul || p.state.storyTrain)) { p.state.storyMul = null; p.state.storyTrain = null; } } // arcade runs stock mechs, every stage, CONTINUE too: training and upgrades are story only (creator 2026-11-27) // arcade runs carry no story upgrades
  const flags = { boons: s.arcBoons ?? null, met: s.arcMet ?? null, ambush: s.arcAmbush ?? null, voy: s.arcVoy ?? null, cap: s.arcCap ?? null }; // what this stage is built with: CONTINUE rebuilds it from the same flags
  const run = { idx, g: idx, pi: L.pi, si: L.si, planet: L.planet, kind: L.kind, last: L.last, total: LADDER.length,
    type: keepRolls && old?.idx === idx ? old.type : null, phase: "brief", at: ctx.now(), downs: 0, news: [], left: 0, warpN: (old?.warpN ?? 0) + 1, diff: diff ?? old?.diff ?? "normal" };
  DIFF = diffOf(run.diff);
  if (voyage) { if (L.kind !== "planet") run.kind = "space"; run.last = false; run.voyage = true; } // a crossing's extra fight: open space (a planet's own days stay on the planet)
  if (s.arcStory && L.last && s.arcVoy?.seg != null) run.last = s.arcVoy.seg <= 1; // the gate warden waits for the leg's last fight
  ROUTE_LOCKED = null;
  run.type = run.type ?? rollType(ctx, voyage && L.kind !== "planet" ? { ...L, kind: "space" } : L);
  if (ROUTE_LOCKED && !s.arcRouteTold?.[ROUTE_LOCKED]) { run.news.push(`SIDE ROUTES LOCKED · clear ${ROUTE_LOCKED.toUpperCase()}'s stretch to open its moon run and derelicts for good, or grab the ROUTE PASS in the hangar shop`); s.arcRouteTold = { ...(s.arcRouteTold ?? {}), [ROUTE_LOCKED]: 1 }; }
  if (run.type === "moon" || run.type === "derelict") run.news.push(run.type === "moon" ? "SIDE ROUTE · a moon run opens off the lane" : "SIDE ROUTE · a derelict drifts across the lane");
  if (run.last && !run.mode && !/^capital/.test(run.type ?? "") && INDOOR(run.type) && L.kind !== "planet") { let t = 0; while (INDOOR(run.type) && t++ < 8) run.type = rollType(ctx, { ...L, kind: "space" }); if (INDOOR(run.type)) run.type = "asteroid-field"; } // a leg's last fight is always outdoors, so it ends at THE GATE, never an airlock (creator 2026-12-09: "the gate stage triggered one space stage too early")
  if (s.arcStory && s.arcVoy) { const V = s.arcVoy; run.story = true; run.news.unshift(`DAY ${Math.min(V.day, V.days)}/${V.days} · ${NAME[L.planet]} ${L.kind === "planet" ? "ON THE SURFACE" : L.planet === "neptune" ? "TO THE WARP GATE" : "CROSSING"} · voyage day ${V.totalDay}`); }
  // The Sun has only one ladder entry. Reserve the SunStars and ending for its last Story roll.
  if (run.story && L.planet === "sun" && s.arcVoy.seg > 1) run.sunWatch = true;
  run.label = T[run.type].label; run.planetName = NAME[L.planet];
  build(ctx, run);
  if (s.arcCmd && !T[run.type]?.core && !String(run.type).startsWith("capital") && !INDOOR(run.type)) cmdSetup(ctx, run); /* the derelict: the Arcadia waits docked outside the hull, never on the map; the sludge hunts the pilots alone (creator 2026-12-08) */ /* no Arcadia in the capital ship stages (creator 2026-11-28) */ // COMMAND MODE: every campaign stage but the Moon core (its own ship) escorts the Arcadia (creator 2026-11-26)
  s.arc = run;
  if (idx === 0 && !keepRolls && !voyage) { // Only a fresh campaign: Neptune's later Story rolls share the run, AAR and pool.
    s.arcRunId = ctx.now(); s.arcTime = 0; s.arcRanked = true; s.arcSeen = 0;
    for (const p of ctx.place.players) if (p.state?.frame && (p.state.kills || p.state.score)) { p.state.kills = 0; p.state.score = 0; }
  }
  for (const p of ctx.place.players) if (p.state?.frame) p.state.arcSave = idx > 0 || s.arcStory || s.arcNG ? { /* NG+ keeps a CONTINUE from stage 1 (creator 2026-12-08) */ idx, diff: run.diff, runId: s.arcRunId, cmd: !!s.arcCmd, story: !!s.arcStory, ng: !!s.arcNG, flags, res: s.arcRes && s.arcRes.runId === s.arcRunId ? s.arcRes.n : undefined, time: Math.round((s.arcTime ?? 0) / 1000) || undefined, label: `${idx + 1}/${LADDER.length} ${run.planetName}` } : null; // the campaign checkpoint a pilot's CONTINUE reads
  for (const p of ctx.place.players) { const v = p.state?.arcSave; if (v) p.state.arcSave = { ...v, frame: frameKey(p.state) ?? v.frame ?? null, code: encodeSave({ ...v, frame: frameKey(p.state), unl: p.state.unlocked, lv: p.state.storyLv, pp: p.state.storyPP, aar: p.state.aar, execs: p.state.execsCaught, clears: p.state.clears?.arcade, ngRuns: p.state.ngRuns, brass: { names: p.state.brassNames, titles: p.state.brassTitles } }) }; if (p.state.brassSeed) p.state.brassSeed = null; const v2 = p.state?.arcSave; if (v2) p.state[v2.story ? "storySave" : "arcadeSave"] = v2; else if (!s.arcStory && p.state?.frame) p.state.arcadeSave = null; /* each mode keeps its own CONTINUE (creator 2026-12-03) */ const si = v2?.story ? p.state.slotOn : p.state.arcSlotOn, SK = v2?.story ? "storySlots" : "arcadeSlots", SL = p.state[SK]; if (v2 && si != null && SL?.[si] !== undefined) { const nx = [...SL]; nx[si] = { code: v2.code, label: v2.label, frame: frameKey(p.state), at: ctx.world.date }; p.state[SK] = nx; } } // the slot you loaded or saved keeps up with the voyage (creator 2026-11-28) // the checkpoint as a password: mech, stage, flags (creator 2026-11-27)
  for (const p of ctx.place.players) { if (!p.state) continue; p.state.arcWarp = { x: (ctx.random() - 0.5) * 10, y: 1, z: 6, n: run.warpN }; if (p.state.frame && !p.state.dead) { const fresh = idx === 0 && !keepRolls, h = AR.economy?.stageHeal ?? 0.25; p.state.hp = fresh ? Math.max(p.state.hp ?? 0, p.state.maxHp ?? p.state.hp) : Math.min(p.state.maxHp ?? p.state.hp, (p.state.hp ?? 0) + Math.round((p.state.maxHp ?? 0) * h)); p.state.en = fresh ? p.state.maxEn ?? p.state.en : Math.min(p.state.maxEn ?? p.state.en, (p.state.en ?? 0) + Math.round((p.state.maxEn ?? 0) * h)); } } // a warp-in tops up a share; the full fix is bought at the Arcadia (creator 2026-11-26)
  clog(ctx, `${ctx.place.state.arcStory ? "STORY" : "ARCADE"} ${idx + 1}/${LADDER.length} · ${run.label.startsWith(run.planetName) ? run.label : `${run.planetName} · ${run.label}`}`, "#ffd04a");
  if (L.bonus && L.planet === "venus" && L.kind === "planet") { ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-walkie-talkie-squelch-click.mp3", position: { x: 0, y: 4, z: 6 }, volume: 0.8 }); run.news.unshift("THE VENUSIANS · Mercury's warning: the fiends are coming FROM THE SUN"); clog(ctx, "VENUS LOCALS: \"Thank you for coming so fast. Mercury reached us before the sludge cut the relays: the fiends aren't fleeing, they're coming FROM THE SUN. Mercury needs you next. Through our gate, past the clouds.\"", "#ff8ad0"); } // creator #169991: Venus talks, Mercury's warning about the Sun
  if (L.bonus && L.si === 0) { // the bonus round's two hails (creator 2026-12-01)
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-walkie-talkie-squelch-click.mp3", position: { x: 0, y: 4, z: 6 }, volume: 0.8 });
    if (L.planet === "venus") { run.news.unshift("THE SOS FROM VENUS · the Arcadia bolts straight for Venus space", "VENUS AND MERCURY ASK FOR HELP · a coordinated attack on Earth, Venus and Mercury", "THE ELVES HOLD EARTH · Venus and Mercury are yours");
      clog(ctx, "INCOMING TRANSMISSION · THE SISTERHOOD OF THE INNER SUN, VENUS: \"Breathe, pilots. Be gentle with yourselves, and merciless with the sludge. Our gardens are open to you after.\"", "#ff8ad0"); }
    else if (L.planet === "sun") { run.news.unshift("THE SUN · nobody has flown this close and lived", "a platform at the edge of the fusion pull, drinking the radiation");
      clog(ctx, "INCOMING TRANSMISSION · ??? ON A SOLAR BAND: \"...pilots? Real ones? Come to the platform. Stay on it. It eats the heat. We cannot hold them much longer.\"", "#ffb030"); }
    else { run.news.unshift("MERCURY · the sun-side science worlds", "the last of the sludge and T.h.R.E.A.T.'s hired guns ran sunward");
      clog(ctx, "INCOMING TRANSMISSION · MERCURY SCIENCE COUNCIL: \"Oh, thank you so much for coming! Truly. We'd help more but the fold-shield patch isn't out for another eleven days. We think. Do you need snacks? And... the fiends are crossing from the Sun. Our gate goes straight to the old platform out there. Please be careful.\"", "#7fdcff"); } }
  if (L.planet === "jupiter" && !LADDER.slice(0, idx).some((x) => x.planet === "jupiter")) { // first stage in Jupiter space, just past Uranus: the story hands EMP V its hidden super (creator 2026-11-25: it works the whole time, the comms make it known here)
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-walkie-talkie-squelch-click.mp3", position: { x: 0, y: 4, z: 6 }, volume: 0.8 });
    clog(ctx, "INCOMING TRANSMISSION · ARCADIA: \"EMP V crew, the module locks just cleared. Lock a mech with the EM TORNADO, then dodge and strike: EM GRAND DASH.\"", "#7fdcff");
  }
}

// THE ARCADIA SHOT DOWN (creator 2026-11-30): "the whole stage resets and restarts after telling you what happened and showing Art of the ship crash landing on the appropriate surface for the location"
const CRASH_TXT = { asteroid: "slammed into an asteroid", moon: "came down hard on the moon", station: "crash-docked into the colony", neptune: "went into Neptune's ocean", uranus: "fell into the Uranus storms", saturn: "crashed into the ring city", jupiter: "hit a Jupiter storm platform", mars: "plowed into the Martian plain", earth: "is burning in Earth's upper air", venus: "tore into a Venusian cloud temple", mercury: "ploughed across Mercury under the sun", sun: "came down on the SunStar platform at the edge of the sun" };
function crashKind(run) { const t = String(run.type ?? ""); if (/^moon/.test(t)) return "moon"; if (/^planet-(\w+)/.test(t)) return t.slice(7); if (t === "earth-orbit" || run.planet === "earth") return "earth";
  if (/station|capital|enemy-ship|derelict|pluto/.test(t)) return "station"; return "asteroid"; }
function shipDown(ctx, run, why) { const k = crashKind(run), s = ctx.place.state;
  if (run.type === "moon-core" && ["easy", "normal", "hard"].includes(run.diff ?? "normal")) { /* not on Ace, XT or Extreme: "ace and higher" (creator 2026-12-04) */ const g = run.core && ctx.getObject(run.core.glob); // the second try keeps half the wounds you gave THE GLOB, below Ace (creator 2026-12-04)
    if (g) { const dealt = Math.max(0, (g.state.maxHp ?? 0) - (g.state.hp ?? g.state.maxHp ?? 0)); if (dealt > 0) s.globCarry = { idx: run.idx, dealt: Math.round(dealt * 0.5) }; } }
  for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state?.faction !== "sks") ctx.destroy(o.id); // the fight stops while the crash is told
  s.arcCrash = { kind: k, why, line: `THE SKS ARCADIA ${CRASH_TXT[k] ?? "went down"}`, place: run.planetName ?? "", label: run.label ?? "", at: ctx.now(), idx: run.idx, diff: run.diff, ship: (AR.difficulty ?? []).find((x) => x.id === run.diff)?.ship ?? "islandship", hold: AR.crashMs ?? 7000 }; // the crash art matches the ship form you fly (creator 2026-11-30)
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 0.6 });
  ctx.emit("screenShake", { intensity: 0.8, duration: 1.2 }, { audience: "all" }); }
// the save bag diet (Savi 2026-12-03 perf): a stage row keeps only ITS kills (dk), not the whole running tally again; old rows convert once
function leanStages(S) { let pk = {}; return S.map((r) => { if (r.dk || !r.kills) return r; const dk = {}; for (const u in r.kills) { const d = r.kills[u] - (pk[u] ?? 0); if (d > 0) dk[u] = d; } pk = r.kills; const { kills, ...rest } = r; return { ...rest, dk }; }); }
const QS = new Map(), SLICE = 8, LOGIC_MS = 250; // per place: its build queue and when the referee runs next; SLICE = ms a tick may spend landing rows
export function tick(ctx0) {
  const t0 = nowMs(), s = ctx0.place.state, key = ctx0.place.id ?? "arcade";
  let H = QS.get(key); if (!H) QS.set(key, H = { Q: makeQ(), next: 0 });
  const Q = H.Q;
  if (Q.rows.length) { if (drain(ctx0, Q, t0, SLICE)) built(ctx0, s, Q); return; } // a stage is still landing: the referee waits (no clear, gate or wipe check on a half-built stage)
  const now = ctx0.now(), lost = !!s.arcQ; // lost: the queue went with a moved or reloaded program mid-build; the stage is built again from its own row
  if (!lost) { if (now < H.next) return; H.next = now - H.next > 2 * LOGIC_MS ? now + LOGIC_MS : H.next + LOGIC_MS; }
  { const on = !!(s.arcStory && s.arc && !s.arc.mode); for (const p of ctx0.place.players) if (p.state && !!p.state.storyRun !== on) p.state.storyRun = on; { const SF = AR.story?.evade?.shipField ?? {}, sh = on ? ctx0.query({ tags: ["arcship"] })[0] : null, k = sh ? (SF[diffOf(s.arc.diff ?? s.arcDiff).ship] ?? 1) : 1, R = SF.radius ?? 60; for (const p of ctx0.place.players) { if (!p.state) continue; const fp = p.feetPosition, f = sh && fp && Math.hypot(fp.x - sh.feetPosition.x, fp.z - sh.feetPosition.z) <= R ? k : 1; if ((p.state.shipField ?? 1) !== f) p.state.shipField = f; } } /* SHIP FIELD: the Arcadia's distortion near you (creator 2026-12-06) */ } // pilot stats (dodge, aim shake, draw) count only in a STORY run (creator 2026-12-06)
  const ctx = qctx(ctx0, Q); PROF = {}; { const r0 = ctx.random, s0 = ctx.spawn; ctx.random = timed("random", r0); ctx.spawn = timed("qspawn", s0); }
  if (s.arc?.ceoCall) { const at = s.arc.ceoCall, W = AR.warrant; s.arc.ceoCall = null; // CEOs called to a pilot (creator 2026-12-07: "summon the ceos to this instance"): the eight, in their own machines, in a ring around the spot
    W.execs.forEach((X, i) => { const K = X.ceoKind && ENEMIES[X.ceoKind] ? X.ceoKind : X.kind, a = i / W.execs.length * 6.283, r = at.r ?? 70; ctx0.spawn(mech(ctx0, K, { x: at.x + Math.cos(a) * r, z: at.z + Math.sin(a) * r, y: at.y ?? 0 }, { ace: K === X.ceoKind ? 0 : X.ace, hpMul: K === X.ceoKind ? (W.ceo?.hpMul ?? 1) : W.hpMul, faction: "threat", color: W.color, label: X.name, boss: X.name })); });
    s.arc.news?.push?.("ALL EIGHT EXECUTIVES DROP IN · bring them down"); }
  try { if (lost) { s.arcQ = null; const r = s.arc; if (r && ctx0.place.players.some((p) => p.state)) { if (r.phase === "hangar") hangarStage(ctx, r, r.hangarNext ?? { idx: r.idx, voyage: true }); else if (r.phase === "brief" || r.phase === "fight") { if (r.warrant) warrantStage(ctx, !!r.arrest, r.rolls); else if (r.mode) modeStage(ctx, r.mode, r.type, r.rolls); else stage(ctx, r.idx, true, r.diff, !!r.voyage); } } } else logic(ctx); }
  finally { const PR = PROF; PROF = null; if (Q.rows.length) { Q.prof = Object.entries(PR).sort((x, y) => y[1][0] - x[1][0]).slice(0, 14).map(([k, v]) => `${k}:${v[0].toFixed(1)}/${v[1]}`).join(' '); Q.total = Q.rows.length; Q.genMs = nowMs() - t0; Q.ticks = 0; Q.maxMs = 0; Q.n = 0; floorFirst(Q, s.arc?.startAt?.y > 2 ? s.arc.startAt : { x: 0, z: 7 }); if (drain(ctx0, Q, t0, SLICE)) built(ctx0, s, Q); else s.arcQ = now; } }
}
function built(ctx, s, Q) { if (s.arcQ) s.arcQ = null; const R0 = s.arc; if (R0?.arrest && R0.startAt && R0.phase !== "hangar") for (const p of ctx.place.players) { const w = p.state?.arcWarp; if (p.state && (!w || Math.hypot(w.x - R0.startAt.x, w.z - R0.startAt.z) > 12 || Math.abs(w.y - R0.startAt.y) > 6)) p.state.arcWarp = warpOf(ctx, R0); } /* the Arrest lands on the Ark once its floor is in: a hangar relaunch warped before startAt existed and dropped pilots at 0,0,6 on the bottom floor (tester 2026-12-07) */ if (Q.total >= 20) ctx.log(`buildq: ${Q.total} rows landed over ${Q.ticks} ticks · roll ${Q.genMs.toFixed(1)} ms · longest slice ${Q.maxMs.toFixed(1)} ms · ${Q.prof ?? ''}`); }
// One shared landing signal for this room. The bridge doesn't need another place's
// streamed combat scene or its cached copy of the previous stage.
function bridgeSignal(ctx,s,players) {
  const A=s.arc, old=ctx.world.state.arcLanding;
  const eligible=p=>p.state.frame && !p.state.dead && !p.state.arcReq;
  const F=A && !A.mode && A.phase!=='credits' && (players.find(p=>p.id===old?.id && eligible(p)) ?? players.find(eligible));
  if(!F){ if(old)ctx.world.state.arcLanding=null; return; }
  const story=!!(A.story||s.arcStory),cmd=!!s.arcCmd,diff=A.diff??'normal';
  const label=A.phase==='hangar'?'the Arcadia':`${A.planetName??'stage'} ${(A.idx??0)+1}/${A.total??'–'}`;
  if(old?.id===F.id && old.label===label && old.story===story && old.cmd===cmd && old.diff===diff)return;
  ctx.world.state.arcLanding={id:F.id,name:String(F.displayName??'a pilot').replace(/[<>&]/g,''),story,cmd,diff,label};
}
function logic(ctx) {
  if (!boardLoaded) { boardLoaded = true; boardRead(ctx); rankRead(ctx); }
  spawnDrops(ctx);
  const s = ctx.place.state, now = ctx.now(), players = ctx.place.players.filter((p) => p.state);
  bridgeSignal(ctx,s,players);
  if (!players.length) { if (s.arc && s.arc.phase !== "credits" && now - (s.arc.emptyAt ?? (s.arc.emptyAt = now)) > 20000) { sweep(ctx); s.arc = null; } return; } // the squad left: the next arrival starts at Neptune
  if (s.arc) { if (s.arc.emptyAt != null) s.arc.emptyAt = null; ZRUN = s.arc; } // an ending card stays put through an empty room: the run and its report are not thrown away (creator 2026-11-26)
  if (s.arcCrash && !s.arcCrash.done) { const K = s.arcCrash; if (now - K.at < K.hold) return; s.arcCrash = { ...K, done: true }; if (s.arc) stage(ctx, K.idx, true, K.diff); return; } // the crash card, then the stage again from the top
  pauseRef(ctx); // co-op pause: scripts/lib/pause.js
  if ((ctx.place.timeScale ?? 1) === 0 && s.arc?.phase === "fight") { bankClock(s.arc, now); return; }
  if (s.arc?.phase === "fight" && s.arc.tSince == null) s.arc.tSince = now; // the run clock ticks while the fight is on
  if (s.arc) { const A = s.arc, sec = Math.floor(((s.arcTime ?? 0) + (A.tMs ?? 0) + (A.tSince != null ? now - A.tSince : 0)) / 1000), ssec = Math.floor(((A.split ?? 0) + (A.tMs ?? 0) + (A.tSince != null ? now - A.tSince : 0)) / 1000); if (A.clk !== sec || A.sclk !== ssec) { A.clk = sec; A.sclk = ssec; } } /* the HUD reads whole seconds: one write a second */ // paused (creator 2026-12-01: "how did the arcadia crash while i was paused?"): frozen sludges next to the ship kept counting as eating its hull; a pause now holds the whole fight
  if (s.arcAllyReroll && s.arc) { const R = s.arcAllyReroll; s.arcAllyReroll = null; // a builder's reroll of the hail allies (creator 2026-11-26): the old ones go, fresh local god-force allies land beside the squad
    for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state.faction === "sks" && !o.state.edf && !o.state.escortShip) ctx.destroy(o.id);
    const lead = players[0].feetPosition; for (let i = 0; i < (R.n ?? 4); i++) { const a = (i / (R.n ?? 4)) * 6.283; ctx.spawn(allyMech(ctx, s.arc, { x: lead.x + Math.cos(a) * 9, z: lead.z + Math.sin(a) * 9 }, R.race ?? "ALLIED")); }
    s.arc.news = [...(s.arc.news ?? []), `${R.n ?? 4} allied mechs from the ${String(s.arc.planet).toUpperCase()} god forces join your squad`]; }
  if (s.arcRewind === "hangar" && s.arc) { s.arcRewind = null; const r0 = s.arc, V = s.arcVoy, d = Math.max(1, (V?.totalDay ?? 2) - 1); for (const p of players) if (p.state.frame) { p.state.storyTrain = { day: d, at: now }; p.state.hgLaunch = null; } hangarStage(ctx, r0, r0.hangarNext ?? { idx: r0.idx, voyage: true }); return; } // a builder puts the squad back aboard, in the hangar of the day that just ended (creator 2026-11-30: "roll my guy back to where he was")
  if (s.arcRewind === "fight" && s.arc) { s.arcRewind = null; const r0 = s.arc, to = r0.toHangar ?? r0.hangarNext ?? { idx: r0.idx, voyage: true }; stage(ctx, r0.idx, true, undefined, !!r0.voyage); s.arc = { ...s.arc, toHangar: to }; for (const p of players) if (p.state.storyTrain) p.state.storyTrain = null; clog(ctx, "STAGE RESET · fight it again · its exit gate goes aboard the SKS Arcadia", "#ffd84a"); return; } // a builder puts the squad back at the start of the last stage, foes and gods and all (creator 2026-11-29: "steam rolled the enemies, there is a difference")
  if (s.arcRewind && s.arc) { s.arcRewind = null; const r0 = s.arc; for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state.faction !== "sks") ctx.destroy(o.id); s.arc = { ...s.arc, phase: "clear", at: now, toHangar: r0.hangarNext ?? { idx: r0.idx, voyage: true } }; for (const p of players) if (p.state.storyTrain) p.state.storyTrain = null; clog(ctx, "STAGE CLEAR · walk into the exit gate to go aboard the SKS Arcadia", "#3cff7a"); return; } // a builder puts the squad back on the last stage, cleared (creator 2026-11-29)
  if (s.arcJump != null) { const j = Math.max(0, Math.min(LADDER.length - 1, s.arcJump)), jt = s.arcJumpType; s.arcJump = null; s.arcJumpType = null; if (jt && T[jt] && s.arc?.idx === j) s.arc = { ...s.arc, type: jt }; stage(ctx, j, !!(jt && T[jt] && s.arc?.idx === j), undefined, !!(s.arc?.voyage && s.arc.idx === j)); return; } /* arcJumpType: reroll this stage as a chosen kind (creator 2026-12-09: "not a total reroll, a abandoned station reroll") */ /* a reroll of the stage you stand on stays in the voyage (creator 2026-12-09: "re roll restart this stage") */ // a builder's jump to a stage (set from the editor only)
  { // a pilot's pick from the menu: campaign, arena or quick mission; it restarts the field only when they fly alone (a squad's run is joined)
    for (const p of players) { const q = p.state.arcReq; if (!q) continue; p.state.arcReq = null;
      if (q.mode === "bonus") { if (s.arc && !s.arc.mode && s.arc.phase === "credits" && !s.arc.bonusEnd && MAIN_END < LADDER.length - 1) { clog(ctx, `${p.displayName ?? "a pilot"} takes the CONTINUE · the bonus round`, "#ff8ad0"); stage(ctx, MAIN_END + 1, false, s.arc.diff); return; } continue; } // CONTINUE past the ending (creator 2026-12-01)
      const alone = !players.some(o => o.state.frame && o.id!==p.id), same = s.arc && (s.arc.mode ?? "campaign") === q.mode && (q.mode === "campaign" ? (!q.diff || (s.arc.diff ?? "normal") === q.diff) && !!s.arcCmd === !!q.cmd : (!q.type || s.arc.type === q.type));
      // Validate again after the mech pick; a disappearing pilot must never start a new campaign.
      if (q.join) {
        const friend=players.find(o=>o.id===q.join && o.state.frame && !o.state.dead);
        if(!friend || !s.arc || s.arc.mode || s.arc.phase==='credits' || !!q.story!==!!(s.arc.story||s.arcStory)) {
          p.state.arcJoinTo=null; p.state.frame=null; p.state.arcadePlan=false; p.state.screen='menu'; p.state.frontSel=q.story?2:1;
          p.state.jumpMiss=now+5000; return;
        }
        p.state.arcJoinTo=friend.id; p.state.arcStoryPick=!!q.story; p.state.arcMode=s.arcCmd?'command':'action';
        p.state.arcDiff=s.arc.diff??'normal'; p.state.faction='sks';
        if(!q.story) {p.state.storyMul=null; p.state.storyTrain=null;}
        clog(ctx,`SKS ARCADIA REINFORCEMENTS · ${p.displayName??'a pilot'} joins ${friend.displayName??'the squad'}`,'#3cff7a');
        ctx.emit('playSound',{clip:'cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3',position:friend.feetPosition,volume:.8}); continue;
      }
      // Automatic squad join cannot turn an Arcade launch into paid Story (or the reverse).
      if(s.arc && !alone && (!s.arc.mode && !!(s.arcStory||s.arc.story)) !== (q.mode==='campaign' && !!q.story)) {
        p.state.arcJoinTo=null; p.state.frame=null; p.state.arcadePlan=false; p.state.screen='menu';
        p.state.frontSel=s.arc.mode?3:(s.arcStory||s.arc.story)?2:1; p.state.flightBusy=now+5000; return;
      }
      if (s.arc && !alone) { if (!same) clog(ctx, `${p.displayName ?? "a pilot"} joins the squad's ${s.arc.mode ? s.arc.label : "campaign"}`, "#9fe3e8"); continue; }
      const sv = q.mode === "campaign" && q.cont ? p.state.arcSave : null; if (sv) s.arcRanked = false; /* a continued run plays on, unranked: its saved numbers came off a machine, not this referee (creator 2026-12-03) */ // CONTINUE: back to the last stage reached, same difficulty, same report (Savi 2026-11-25, player test: a dropped browser at Earth threw away 14 stages)
      if (sv && (sv.idx > 0 || (sv.story && sv.flags?.voy)) && sv.idx < LADDER.length) { if (s.arc && !s.arc.mode && s.arc.idx === sv.idx && !(sv.pw && !sv.runId) && (sv.runId ? s.arcRunId === sv.runId : sv.idx > 0)) continue; // A solo password import is a checkpoint restore even if the old room has the same leg.
         /* story keeps Neptune at stage 0 for six days: its checkpoint is the voyage (Savi 2026-11-29, tester: a typed Neptune day-3 password read "doesn't check out") */
         if (sv.runId) {
           // Rehydrate a cold room before stage() snapshots the live pool/clock. A returning squad keeps its precise live values.
           if (s.arcRunId !== sv.runId || s.arcTime == null) s.arcTime = (sv.time ?? 0) * 1000;
           s.arcRunId = sv.runId;
           if (s.arcRes?.runId !== sv.runId && sv.res != null) s.arcRes = { runId: sv.runId, n: sv.res, earned: 0, spent: 0, paid: {} };
         } else if (p.state.aarSeed) s.arcRunId = ctx.now(); /* a typed code has no run id: a new one lets its report seed (Savi 2026-11-30, tester) */ s.arcCmd = !!sv.cmd; { const F = sv.flags ?? {}; s.arcBoons = F.boons ?? null; s.arcMet = F.met ?? null; s.arcAmbush = F.ambush ?? null; s.arcStory = !!sv.story; s.arcNG = !!sv.ng; s.arcVoy = checkpointVoyage(sv); s.arcCap = F.cap ?? null; if (s.arcRes?.runId !== sv.runId) s.arcRes = null; if (sv.pw && !sv.runId) { s.arcRunId = ctx.now(); s.arcRes = sv.res != null ? { runId: s.arcRunId, n: sv.res, earned: 0, spent: 0, paid: {} } : null; s.arcTime = (sv.time ?? 0) * 1000; /* CONTINUE picks the run clock back up */ } /* a typed password: a fresh report, its pool carried */ } /* CONTINUE: every flag the run had at that stage (creator 2026-11-26) */ stage(ctx, sv.idx, sv.idx === 0, sv.diff, false, !!sv.flags?.voy); return; }
      if (same && s.arc && q.mode !== "campaign") continue; // a difficulty picked fresh is a new run from Neptune, never the old one (creator 2026-11-26: "doesn't reset when you pick a difficulty instead of continue")
      s.arcFreed = null; /* a fresh pick from the menu: its captives start locked again */ if (q.mode === "campaign") { s.arcCmd = !!q.cmd; s.arcStory = !!q.story; s.arcNG = !!q.ng; if (s.arcNG) for (const pl of players) if (pl.state?.frame || pl === p) pl.state.ngRuns = (pl.state.ngRuns ?? 0) + 1; s.arcVoy = null; stage(ctx, 0, false, q.diff); } else if (q.mode === "warrant" || q.mode === "arrest") { if (q.mode === "arrest") s.arcRunId = ctx.now(); /* THE ARREST tallies its own After Action Report (creator 2026-12-01) */ warrantStage(ctx, q.mode === "arrest", q.rolls); } else modeStage(ctx, q.mode, q.type, q.rolls); return; } }
  if (!s.arc) { const sp = players.find((p) => p.state.frame && (p.state.arcSave?.idx > 0 || (p.state.arcSave?.story && p.state.arcSave?.flags?.voy))); // a pilot back from the hangar with a checkpoint resumes it, never a fresh Neptune (creator 2026-11-26: "This should route to Continue")
    if (sp) { const v = sp.state.arcSave; sp.state.arcReq = { mode: "campaign", diff: v.diff, story:!!v.story, cont: true, ...(v.cmd ? { cmd: true } : {}), n: (sp.state.arcReq?.n ?? 0) + 1 }; return; }
    stage(ctx, 0); return; }
  if (s.arc.phase === "hangar") { hangarTick(ctx, s.arc, players); return; } // aboard between days: no foes, no gate (creator 2026-11-29)
  // First briefing on a new map: wait for a deliberate launch after the stage queue drains.
  const br = s.arc;
  if (br.phase === 'brief' && !(br.wave > 1)) {
    if (br.story && !br.capital && (AR.story?.capital?.planets ?? []).includes(br.planet) && !s.arcCap?.[br.planet] && players.some(p=>p.state.capReq)) {
      for (const p of players) if (p.state.capReq) p.state.capReq=null;
      s.arcCap={...(s.arcCap??{}),[br.planet]:true}; capitalStage(ctx,br,'capital-hull'); return;
    }
    const pilots=players.filter(p=>p.state.frame);
    if (!pilots.length) return;
    for (const p of pilots) if (!p.state.arcFree) p.state.arcFree=true;
    if (!br.staged) {
      if (pilots.some(p=>p.state.storyTrain)) return;
      if (DIFF.id !== (br.diff ?? 'normal')) DIFF = diffOf(br.diff ?? 'normal');
      BOON_HP=br.boonHp??1;
      populate(ctx,br,pilots); raidField(ctx,br); br.staged=true; s.arc={...br}; return;
    }
    // Reached only after the stage AND the squads finish draining from the build queue.
    if (!br.launchKey) br.launchKey=`${br.warpN}:${br.at}:${now}`;
    const ok=pilots.filter(p=>!p.state.menu && !p.state.screen && !p.state.storyTrain && p.state.deployKey===br.launchKey).length;
    if (br.okN!==ok) br.okN=ok;
    if (br.needN!==pilots.length) br.needN=pilots.length;
    if (ok!==pilots.length) return;
    for (const p of pilots) p.state.arcFree=false;
    if (br.cmd && br.cmd.route==null) br.cmd.pickUntil=now+(AR.command.pickSeconds??12)*1000;
    br.phase='fight'; br.at=now; campaignReach(ctx.raw??ctx,pilots,br);
    for (const m of br.news) clog(ctx,m,'#9fe3e8');
    ctx.emit('playSound',{clip:'cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3',position:{x:0,y:4,z:0},volume:.5}); s.arc={...br}; return;
  }
  if (crawlOut(ctx)) s.arc.oozeAt = now; // fresh sludge is counted before the gate can open
  const run = s.arc, foes = ctx.query({ tags: ["arcfoe"] });
  // Mode runs return before the campaign cursor pass. Free the mouse on the actual win card, not during the march in.
  if (run.mode) for (const p of players) {
    const free = run.phase === "credits" || !!(run.surrender && now - run.surrender > 9000 && p.state.winWatch !== run.surrender);
    if (!!p.state.arcFree !== free) p.state.arcFree = free;
  }
  { let n = 0; for (const o of foes) if (!o.state?.tallied && o.state?.faction !== "sks") { o.state.tallied = true; n++; } if (n) s.arcSeen = (s.arcSeen ?? 0) + n; } // RANKED: every foe that took the field this run, counted once as it appears (creator 2026-12-03: the exact maximum)
  BOON_HP = run?.boonHp ?? 1; // the stage's alien HP boon, kept on the run so a moved program keeps it
  if (!run.mode && DIFF.id !== (run.diff ?? "normal")) DIFF = diffOf(run.diff);
  for (const e of foes) if (!e.state.dead && e.feetPosition.y < -20 && !/^god_/.test(e.state.kind ?? "") && !(e.state.hp <= 0)) { e.state.hp = 0; clog(ctx, `${ENEMIES[e.state.kind]?.name ?? "a mech"} fell into the void`, "#9fe3e8"); } // a foe knocked off the edge is lost to the void, never left falling and respawning forever with the gate shut (Savi 2026-11-24, player test)
  const hostile = foes.filter((e) => !e.state.dead && e.state.faction !== "sks" && !e.state.neutral && (e.feetPosition.y > -20 || /^god_/.test(e.state.kind ?? ""))); // a god standing aside never holds the stage (creator 2026-11-26)
  soundRooms(run, foes, hostile, players, now, AR.roomAlarm, run.cmd?.ship && !run.cmd.home ? getObj(ctx,run.cmd.ship) : null);
  if (run.left !== hostile.length) run.left = hostile.length; // written only when the count moves
  if (run.type === "derelict" && run.derelictWoke === false && run.rooms?.length > 1 && !run.exitOpen) { // the second room: the crew wake (creator #227200)
    const inTwo = players.some((p) => p.state.frame && !p.state.dead && run.rooms.slice(1).some((r) => Math.abs(p.feetPosition.x - r.x) < r.S / 2 && Math.abs(p.feetPosition.z - r.z) < r.S / 2));
    if (inTwo) { run.derelictWoke = true;
      clog(ctx, "THE CREW IS STILL ABOARD · the dead are walking · ZOMBIES", "#7dff5a");
      clog(ctx, "ESCAPE TO THE SHIP · the Arcadia is docked outside · get to the airlock porthole", "#3cff7a");
      ctx.emit("screenShake", { intensity: 0.35, duration: 0.6 }, { audience: "all" });
      ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-zombie-mech-groan-metal.mp3", position: { x: run.gate.x, y: 4, z: run.gate.z }, volume: 1, maxDistance: 400 });
      openExit(ctx, run); } }
  if (run.town && ctx.now() >= (run.townAt ?? 0)) { run.townAt = ctx.now() + 3000; const TW = AR.town ?? {}; // the townsfolk's goodwill: one still neutral beside a pilot now and then leaves a repair or EN pack at its feet
    // STANDING (creator 2026-12-07: "their odds are altered by 10% or proportional per deed"): one score per god's faithful and per labor sector, -100..100, 0 = status quo.
    // a threat killed near a crew: +killNear to that crew's group; a tower crew turned by your hit: hurtTower off its group; at turnAt the whole group turns, at friendAt they call you friend. Numbers Savi's picks, arcade.yml town
    const rep = (run.rep ??= {}), turned = (run.turnedTowers ??= []), bump = (key, d, why) => { if (!key) return; const was = rep[key] ?? 0, now = Math.max(-100, Math.min(100, was + d)); rep[key] = now; const nm = key.split(":")[1], who = key.startsWith("god:") ? `the faithful of ${nm}` : `the ${String(nm).toUpperCase()} workers`;
      clog(ctx, `${who} ${d > 0 ? "▲" : "▼"} ${now > 0 ? "+" : ""}${now} · ${why}`, d > 0 ? "#ffd84a" : "#ff6a2a");
      if (now <= (TW.turnAt ?? -50) && was > (TW.turnAt ?? -50)) { for (const o of foes) if (o.state?.townKey === key && o.state.neutral) { o.state.neutral = false; o.state.provoked = true; } clog(ctx, `${who} have had enough of you · every one of them is coming`, "#ff3a2a"); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 0.7 }); }
      if (now >= (TW.friendAt ?? 50) && was < (TW.friendAt ?? 50)) clog(ctx, `${who} call you a friend now · gifts come easier`, "#3cff7a"); };
    for (const e of foes) { const st = e.state; if (!st) continue;
      if (st.town && !st.neutral && !turned.includes(st.godId)) { turned.push(st.godId); bump(st.townKey, -(TW.hurtTower ?? 25), "you attacked their tower");
        for (const f of ctx.query({ tags: ["townfolk"] })) if (f.state?.tid === st.godId) { ctx.destroy(f.id); clog(ctx, `the locals scramble into their work suits`, "#ff6a2a"); } }
      if ((st.dead || st.hp <= 0) && !st.town && st.faction !== "sks" && !st.ally && !st.repSeen) { st.repSeen = true; const seen = new Set();
        for (const c of foes) { const cs = c.state; if (!cs?.town || !cs.neutral || cs.dead || seen.has(cs.townKey)) continue; if (Math.abs(c.feetPosition.y - e.feetPosition.y) < 8 && Math.hypot(c.feetPosition.x - e.feetPosition.x, c.feetPosition.z - e.feetPosition.z) < (TW.witness ?? 45)) { seen.add(cs.townKey); bump(cs.townKey, TW.killNear ?? 10, "you killed a threat near them"); } } } }
    for (const e of foes) { const st = e.state; if (!st?.town || !st.neutral || st.dead || ctx.now() < (st.giftAt ?? 0)) continue;
      const p = e.feetPosition, pl = ctx.place.players.find((q) => !q.state?.dead && Math.abs(q.feetPosition.y - p.y) < 6 && Math.hypot(q.feetPosition.x - p.x, q.feetPosition.z - p.z) < (TW.near ?? 30)); if (!pl) continue;
      st.giftAt = ctx.now() + (TW.everyMs ?? 40000); if (ctx.random() > Math.max(0, Math.min(0.95, (st.town === "labor" ? (TW.laborGift ?? 0.65) : (TW.giftChance ?? 0.45)) * (1 + (rep[st.townKey] ?? 0) / 100)))) continue; // standing scales it: +50 is 1.5x, -40 is 0.6x // the pressed workers like a pilot more: you're the way off this rock
      const kind = ctx.random() < 0.5 ? "repair" : "epack", tx = p.x + (pl.feetPosition.x - p.x) * 0.5, tz = p.z + (pl.feetPosition.z - p.z) * 0.5;
      (s.drops ??= {})[`${e.id}-${Math.round(ctx.now())}`] = { kind, x: tx, z: tz, y: p.y - 1 };
      ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 6, z: p.z }, text: kind === "repair" ? "♥ HERE, PATCH UP" : "♥ HAVE SOME EN", color: "#ffd84a" });
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-powerup-chime.mp3", position: p, volume: 0.6 });
      clog(ctx, st.town === "labor" ? `the ${String(st.townOf).toUpperCase()} workers slipped you a ${kind === "repair" ? "REPAIR KIT" : "EN PACK"}` : `devotees of ${st.townOf} left you a ${kind === "repair" ? "REPAIR KIT" : "EN PACK"}`, "#ffd84a"); } }
  cityHeat(ctx, run, players); // buildings down raise the heat (creator 2026-12-08)
  econTick(ctx, run, players, hostile); duelTick(ctx, run, players, hostile, now); // the resource pool and the sky duel (creator 2026-11-26)
  if (run.type === "open-space" && run.phase !== "credits" && now - (run.podAt ?? 0) > 2000) { run.podAt = now; podPlayers(ctx, run); } // sweeps stray pods; JunkDog spawns its own on SPACE MODE // late joiners and fresh reboots get theirs too
  if (run.phase === "brief" && run.story && players.some((p) => p.state.storyTrain) && now - run.at < 90000) run.at = Math.max(run.at, now - 3000); // the fight waits while a pilot trains (90 s at most)
  if (run.phase === "brief" && now - run.at > 3500) { populate(ctx, run, players); raidField(ctx,run); run.phase = "fight"; run.at = now; campaignReach(ctx.raw??ctx,players,run); for (const m of run.news) clog(ctx, m, "#9fe3e8");
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 0.5 }); s.arc = { ...run }; return; }
  if (run.phase !== "credits") { const cost = AR.economy?.rebootCost ?? 300; // every pilot shot down gets their own calm repair bay, any phase, solo or squad (creator 2026-11-26: "make it work anytime")
    for (const p of players) if (p.state.dead && p.state.frame && p.state.deadAt != null && p.state.bayDeadAt !== p.state.deadAt) { const P = s.arcRes;
      p.state.bayDeadAt = p.state.deadAt; p.state.downBay = { at: now, until: now + (AR.economy?.downBayMs ?? 6000), cost, paid: P ? Math.min(cost, P.n) : 0, left: P ? Math.max(0, P.n - cost) : null, solo: true }; } }
  if (run.phase === "fight") {
    campaignReach(ctx.raw??ctx,players,run); // late arrivals share this stage, not the host’s prior history
    const allDown = players.every((p) => p.state.dead || !p.state.frame);
    if (allDown && !run.allDown) { run.downs++; if (run.downs >= (RULES.wipeLives ?? 3)) { if (run.mode && !run.arrest) { /* THE ARREST wipes like the campaign: kills stay dead, back at the checkpoint (tester 2026-12-07: 7 downs, the surface rebuilt at full HP every time) */ clog(ctx, "ALL PILOTS DOWN · the stage restarts", "#ff3030"); if (run.warrant) warrantStage(ctx, !!run.arrest, run.rolls); else modeStage(ctx, run.mode, run.type, run.rolls); return; /* an arrest restarts as the arrest, CEOs and all (creator 2026-12-07) */ }
        // campaign wipe (Savi 2026-11-24, player test: jupiter 10 rebuilt from zero three times running): kills stay dead, the survivors heal whole, the squad drops back at the start
        for (const e of hostile) ctx.emit("wipeHome", { heal: !run.arrest, /* THE ARREST: the guards keep their wounds through a wipe (tester 2026-12-07: the Bulwark healed to full) */ until: now + (AR.wipeRepair?.homeMs ?? 9000) }, { to: e.id }); // survivors heal whole (a boss keeps its wounds) and walk back to their posts round the walls (creator 2026-11-26), each on its own machine
        { const RP = AR.wipeRepair ?? {}, P = s.arcRes, cost = Math.round((RP.cost ?? 500) * (1 + (run.pi ?? 0) * (RP.perPlanet ?? 0.25))), paid = P ? Math.min(cost, P.n) : 0; if (paid) earn(ctx, -paid);
          run.repair = { at: now, until: now + (RP.ms ?? 7000), cost, paid, left: P ? P.n - paid : null }; // the calm repair bay every pilot sees (creator 2026-11-26)
          for (const p of players) if (p.state?.frame) { p.state.hp = p.state.maxHp ?? p.state.hp; p.state.en = p.state.maxEn ?? p.state.en; } }
        if (run.cmd && !run.cmd.home) { const sh = getObj(ctx, run.cmd.ship), r0 = run.rooms?.[0]; if (sh && r0) { sh.feetPosition = { x: r0.x, y: sh.feetPosition.y, z: r0.z }; sh.velocity = { x: 0, y: 0, z: 0 }; } run.cmd = { ...run.cmd, seg: 0, moving: false }; } // the Arcadia falls back to the stage start
        run.downs = 0; run.warpN = (run.warpN ?? 0) + 1;
        for (const p of players) aarBump(p, "retreats"); // AAR: the squad fell back to the drop point
        for (const p of players) if (p.state) p.state.arcWarp = warpOf(ctx, run);
        clog(ctx, `ALL PILOTS DOWN · back to the drop point · ${hostile.length} hostiles regrouped${hostile.some((e) => e.state.boss) ? " · the boss is still wounded" : ""}`, "#ff3030"); run.allDown = allDown; s.arc = { ...run }; return; } clog(ctx, `ALL PILOTS DOWN · ${(RULES.wipeLives ?? 3) - run.downs} reboots left this stage`, "#ff8030"); }
    if (run.allDown!==allDown) run.allDown = allDown;
    if (run.cmd && !run.cmd.home) { const r = cmdTick(ctx, run, players, hostile, now, clog); // COMMAND MODE (creator 2026-11-26): the escort moves, fights, and is the stage's goal
      if (r === "down") { clog(ctx, "THE SKS ARCADIA IS DOWN · the stage starts over", "#ff3030"); shipDown(ctx, run, "the escort fell"); s.arc = { ...run }; return; }
      if (r === "home") { if (getObj(ctx, run.cmd.ship)) ctx.destroy(run.cmd.ship); clog(ctx, sunPending(run) ? "ARCADIA SAFE · break the Ultra-Sol and free all four SunStars at the gate" : "THE SKS ARCADIA REACHES THE EXIT · docking", "#3cff7a"); } }
    // the way out (creator 2026-11-25: "the gate should be open if the SKS arcadia is there"): once the boss is down and the
    // squad has broken most of the field (exitShare left, my pick 25%), the Arcadia pulls up and the gate opens; every last hostile down pays a repair bonus
    if (!run.mode && run.foes0 == null && now - run.at > 1000) run.foes0 = hostile.length;
    if (!run.mode && !run.cmd && !run.exitOpen && run.foes0 != null && now - run.at > 1500 && hostile.length > 0 && now - (run.oozeAt ?? 0) > 1500 && !sunPending(run) && !hostile.some(holdsGate)
      && hostile.length <= Math.max(1, Math.floor(run.foes0 * (AR.exitShare ?? 0.25)))) {
      openExit(ctx, run);
      clog(ctx, `THE FRONT IS BROKEN · the ${LADDER[run.idx]?.last ? "warp gate" : "exit"} is open · ${hostile.length} stragglers left: clear them for a repair bonus`, "#3cff7a");
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-victory-fanfare-sting.mp3", position: { x: run.gate.x, y: 4, z: run.gate.z } });
      s.arc = { ...run }; return;
    }
    if (now - run.at > 1500 && !sunPending(run) && (run.cmd ? run.cmd.home : hostile.length === 0) && now - (run.oozeAt ?? 0) > 1500) { // COMMAND MODE: the ship home is the clear
      const early = run.exitOpen && !run.mode;
      finishClock(ctx, run, now); // this stage's time, banked into the run clock
      run.phase = "clear"; run.at = now; if (run.mode === "arena") run.exitOpen = true;
      if (early) { // every straggler down after the gate opened: the repair bonus (my numbers: +25% HP and EN, 60 scrap x planet)
        const B = { ...(AR.clearBonus ?? { repair: 0.25, scrap: 60 }), repair: AR.economy?.clearRepair ?? 0.15 }, sc = B.scrap * (run.pi + 1), rs = earn(ctx, (AR.economy?.clear ?? 250) * (run.pi + 1));
        for (const p of players) { const q = p.state; if (!q.frame || q.dead) continue; q.hp = Math.min(q.maxHp ?? q.hp, (q.hp ?? 0) + Math.round((q.maxHp ?? 0) * B.repair)); q.en = Math.min(q.maxEn ?? q.en, (q.en ?? 0) + Math.round((q.maxEn ?? 0) * B.repair)); q.scrap = (q.scrap ?? 0) + sc;
          ctx.emit("fx", { position: { x: p.feetPosition.x, y: p.feetPosition.y + 2, z: p.feetPosition.z }, script: "fx\npop heal burst=30 life=.8..1.4 on=disc(2) v=up(3..6) size=.15..0.3 col=<.4,1.8,.6> a=1>0 r=sprite(soft-disc,add)" }); }
        payCityBill(ctx, players); snapStage(run, players);
        clog(ctx, `FIELD CLEARED · repair bonus +${Math.round(B.repair * 100)}% HP and EN · +${sc} scrap${rs ? ` · +${rs} resources` : ""}`, "#3cff7a");
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-repair-arm-weld-and-power-up.mp3", position: { x: run.gate.x, y: 4, z: run.gate.z }, volume: 0.8 });
        s.arc = { ...run }; return; }
      payCityBill(ctx, players); // the repair bill for what you broke (creator 2026-12-08)
      if (!run.mode) snapStage(run, players); // AAR: each cleared stage's running totals; the HUD subtracts the stage before (creator 2026-11-25) // the arena exit stays lit from the first cleared wave on: a pilot walks out between or during waves (Savi 2026-11-23: the 6 s pause was too short to reach a far gate)
      const g = getObj(ctx, run.gateId); if (g) g.material = { color: "#9ff8ff", emissive: "#5ae0ff", emissiveIntensity: 4, metalness: 0.4 };
      ctx.spawn({ tags: ["arcstage"], feetPosition: { x: run.gate.x, y: 0, z: run.gate.z }, light: { kind: "point", color: "#5ae0ff", intensity: 6, distance: 40 }, fx: { script: "fx\npop motes n=60 on=disc(7) life=1..2 v=up(1..3) size=.15..0.35 col=<.5,1.4,1.8> a=0>.9:.6>0 r=sprite(soft-disc,add)" } });
      clog(ctx, run.mode === "arena" ? `WAVE ${run.wave} DOWN · next wave in ${Math.round(AR.arena.wavePause / 1000)}s · the lit gate takes you back to the menu any time` : run.surrender ? "CEASE FIRE · surrender accepted" : run.mode ? "MISSION CLEAR · walk into the exit" : run.idx === MAIN_END ? "LEGION BROKEN · walk into the elven city" : run.sunWatch ? "WATCH CLEAR · return to the gate" : run.idx === LADDER.length - 1 ? "THE LAST OF THEM BREAK · walk into the gate" : `STAGE CLEAR · the ${LADDER[run.idx]?.last ? "warp gate" : "exit"} is open`, "#3cff7a");
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-victory-fanfare-sting.mp3", position: { x: run.gate.x, y: 4, z: run.gate.z } });
      if (!run.mode) { dockArrives(ctx, run); run.exitOpen = true; }
    }
  }
  // storms (creator 2026-11-23): Jupiter's storm IS the ground between platforms, 20% each second of contact for 50 damage;
  // Uranus and Jupiter throw lightning around the squad
  const Th = T[run.type];
  if ((Th?.storm || run.planet === "uranus") && run.phase !== "brief" && now >= (run.boltAt ?? 0)) {
    run.boltAt = now + 1500 + ctx.random() * (Th?.storm ? 3500 : 7000); const q = players[Math.floor(ctx.random() * players.length)].feetPosition, a = ctx.random() * 6.283, r = 25 + ctx.random() * 60;
    const at = { x: q.x + Math.cos(a) * r, y: 55, z: q.z + Math.sin(a) * r };
    ctx.emit("fx", { position: at, script: BOLT }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-thunder-crack-rolling.mp3", position: { x: at.x, y: 5, z: at.z }, volume: 0.9, refDistance: 40, maxDistance: 600 });
  }
  if (Th?.ground?.storm && now >= (run.stormAt ?? 0)) {
    run.stormAt = now + 1000; const top = Th.ground.y + 0.9;
    const touch = (f) => f.y < top;
    for (const p of players) if (p.state.frame && !p.state.dead && touch(p.feetPosition) && ctx.random() < 0.2) { p.state.hp = (p.state.hp ?? 0) - 50; ctx.emit("damageNumber", { position: { x: p.feetPosition.x, y: p.feetPosition.y + 2, z: p.feetPosition.z }, value: 50, color: "#ffb04a" }); ctx.emit("screenFlash", { color: "#ffb04a", duration: 0.15, intensity: 0.25 }, { audience: { player: p.id } }); }
    for (const e of foes) if (!e.state.dead && touch(e.feetPosition) && ctx.random() < 0.2) e.state.hp -= 50;
  }
  if (run.exec && !run.exec.caught && run.phase !== "brief") { const X = run.exec, ES = AR.warrant?.execSpot ?? {}; // the hidden exec (creator 2026-11-26)
    if (!X.out) { for (const p of players) { const f = p.feetPosition; if (p.state.frame && Math.hypot(f.x - X.x, f.z - X.z) < (ES.radius ?? 3.5)) {
        X.out = ctx.spawn(mech(ctx, X.kind, { x: X.x + 12, z: X.z }, { ace: X.ace, hpMul: ES.hpMul ?? 1.5, faction: "threat", color: AR.warrant?.color, label: X.name, boss: X.name }));
        clog(ctx, X.repeat ? `${X.name} steps out of hiding · a lieutenant of the cuffed ${X.boss?.split(" ·")[0]} · bounty target` : `${X.name} steps out of hiding · a T.h.R.E.A.T. executive`, "#ffd04a"); ctx.emit("screenShake", { intensity: 0.4, duration: 0.5 }, { audience: { nearby: { x: X.x, y: 0, z: X.z }, radius: 80 } });
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: X.x, y: 2, z: X.z }, volume: 0.6 }); s.arc = { ...run }; break; } } }
    else { const e = getObj(ctx, X.out); if (!e || (e.state?.hp ?? 0) <= 0) { X.caught = true; const rep = !!X.repeat;
        if (rep) { const B = AR.warrant?.bounty ?? {}, cr = earn(ctx, (B.credits ?? 1500) * (run.pi + 1)), pp = B.pp ?? 40; // a second capture: bounty, not another warrant (creator 2026-11-29)
          for (const p of players) if (p.state?.frame) { p.state.storyPP = (p.state.storyPP ?? 0) + pp; const f = p.feetPosition; ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 3, z: f.z }, text: `BOUNTY +${pp} PP`, color: "#ffd84a", size: 1.4 }, { audience: { player: p.id } }); }
          clog(ctx, `${X.name} cuffed · ${X.boss?.split(" ·")[0] ?? "the boss"}'s lieutenant, not on the warrant · BOUNTY · +${pp} PP · +${cr ?? 0} credits`, "#ffd84a"); }
        else { for (const p of players) if (p.state) p.state.execsCaught = [...new Set([...(p.state.execsCaught ?? []), X.name])];
          clog(ctx, `${X.name} APPREHENDED · cuffed and filed · the other four are still out there`, "#3cff7a"); }
        s.arc = { ...run }; } } }
  // THE SURRENDER (creator 2026-12-07: "the rest of the soldiers surrender and are coming peacefully"): once the board has stood and all eight are down, every soldier left lays down arms and walks to the nearest pilot, hands up
  if (!run.surrender && (run.arrest || run.ceoSeen || foes.some(e => e.state.boss && /^ceo_/.test(e.state.kind ?? "")))) { const all = foes, isCeo = (e) => /^ceo_/.test(e.state?.kind ?? "") && e.state?.kind !== "ceo_bit" && e.state?.boss, ceos = all.filter(isCeo), ceoUp = ceos.some((e) => !e.state?.dead && (e.state?.hp ?? 1) > 0);
    // DOWNED FOR REAL (creator 2026-12-09: "test it to run correctly, on the CEO aces being downed fully"): a CEO counts only when its own machine is seen dead; a remote (ceo_bit) is no CEO, and the board holds till every one of the eight is in run.ceoDown
    const want = (AR.warrant?.execs ?? []).map((x) => x.name), dn = new Set(run.ceoDown ?? []); for (const e of ceos) if ((e.state?.dead || (e.state?.hp ?? 1) <= 0) && !dn.has(e.state.boss)) { dn.add(e.state.boss); run.ceoDown = [...dn]; clog(ctx, `${e.state.boss} DOWN · ${dn.size} of ${want.length} executives`, "#ffd84a"); s.arc = { ...run }; }
    const allDown = want.length > 0 && want.every((n) => dn.has(n));
    if (ceoUp && !run.ceoSeen) { run.ceoSeen = true; s.arc = { ...run }; }
    if (!ceoUp && allDown) { run.surrender = now; let n = 0;
      for (const e of all) { const st = e.state ?? {}; if (st.dead || (st.hp ?? 1) <= 0 || st.faction === "sks" || st.ally) continue; const o = ctx.getObject(e.id); if (!o) continue;
        o.state.neutral = true; o.state.surrendered = true; o.state.godId = "surrender-" + e.id; n++;
        const pl = players.filter((q) => !q.state?.dead).sort((a, b) => Math.hypot(a.feetPosition.x - e.feetPosition.x, a.feetPosition.z - e.feetPosition.z) - Math.hypot(b.feetPosition.x - e.feetPosition.x, b.feetPosition.z - e.feetPosition.z))[0];
        if (pl && Math.abs(pl.feetPosition.y - e.feetPosition.y) < 40) { const a = ctx.random() * 6.283, r = 14 + ctx.random() * 14, to = { x: pl.feetPosition.x + Math.cos(a) * r, z: pl.feetPosition.z + Math.sin(a) * r }, d = Math.hypot(to.x - e.feetPosition.x, to.z - e.feetPosition.z);
          o.rotation = { lookAt: { x: to.x, y: e.feetPosition.y, z: to.z } }; RAW(animate)(ctx, o, { "feetPosition.x": to.x, "feetPosition.z": to.z }, { duration: Math.max(2, d / 4), easing: "linear" }); }
        ctx.emit("fx", { position: { x: e.feetPosition.x, y: e.feetPosition.y + 6, z: e.feetPosition.z }, script: "fx\npop flag burst=1 life=60 size=2.4 col=<1.6,1.6,1.6> a=1 r=sprite(soft-disc,alpha)" }); }
      for (const q of players) if (q.state.frame) { unlockAny(ctx, q, ["arrest"]); q.state.winRoll = null; q.state.aarView = null; q.state.winWatch = null; q.state.clears = { ...(q.state.clears ?? {}), arrest: (q.state.clears?.arrest ?? 0) + 1 }; q.state.ngCode = encodeSave({ frame: frameKey(q.state), idx: 0, diff: run.diff, story: true, ng: true, unl: q.state.unlocked, aar: q.state.aar, execs: q.state.execsCaught, clears: q.state.clears?.arcade, ngRuns: q.state.ngRuns, /* the run report rides the clear code (creator 2026-12-08) */ sun: true, flags: { arrest: true } }); } run.surrV = 2; try { logRun(ctx, run, players, "ARREST CLEAR"); } catch (e) { run.surrErr = String(e).slice(0, 120); } // the ending's PASSWORD and the cumulative AAR (creator 2026-12-07)
      clog(ctx, `THE BOARD HAS FALLEN · ${n} soldier${n === 1 ? "" : "s"} lay down arms and come in peacefully`, "#ffffff");
      ctx.emit("screenFlash", { color: "#ffffff", duration: 0.6, intensity: 0.4 }, { audience: "all" });
      ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-weapons-dropped-on-metal-floor-surrender.mp3", position: players[0]?.feetPosition ?? { x: 0, y: 0, z: 0 }, volume: 0.9 });
      s.arc = { ...run }; } }
  if (run.captives?.some((c) => !c.freed) && run.phase !== "brief") { const CP = AR.warrant?.finale?.locals ?? {}, HOLD = CP.holdMs ?? 3000; let moved = false; // the captives (creator 2026-11-30)
    for (const c of run.captives) { if (c.freed) continue; const near = players.find((p) => p.state.frame && !p.state.dead && Math.hypot(p.feetPosition.x - c.x, p.feetPosition.z - c.z) < 7.5 && Math.abs(p.feetPosition.y - (c.y ?? 0)) < 10);
      const h = near ? Math.min(HOLD, c.hold + 250) : Math.max(0, c.hold - 500); if (h !== c.hold) { c.hold = h; moved = true; }
      if (near && c.hold === 250) ctx.emit("damageNumber", { position: { x: c.x, y: c.y + 9, z: c.z }, text: "CUTTING THE LOCK…", color: "#ff9a5a" }, { audience: { player: near.id } });
      if (c.hold >= HOLD) { c.freed = true; moved = true; { const fk = freedKey(ctx, run), FR = s.arcFreed?.key === fk ? s.arcFreed : { key: fk, domes: [] }; if (!FR.domes.includes(c.dome)) s.arcFreed = { key: fk, domes: [...FR.domes, c.dome] }; } const done = run.captives.filter((q) => q.freed).length, all = done === run.captives.length, pp = CP.pp ?? 25, cr = earn(ctx, (CP.credits ?? 400) * (all ? 2 : 1));
        for (const b of ["lid", ...Array.from({ length: 12 }, (_, i) => "bar" + i)]) { const o = getObj(ctx, c.id + "/" + b); if (o) delete ctx.place.objects[o.id]; }
        for (const p of players) if (p.state?.frame) { p.state.storyPP = (p.state.storyPP ?? 0) + pp; if (p.state.aar) p.state.aar.rescued = (p.state.aar.rescued ?? 0) + 4; }
        ctx.emit("fx", { position: { x: c.x, y: c.y + 1, z: c.z }, script: "fx\npop lift burst=40 life=1.5..2.5 on=disc(4) v=up(8..14) size=.2..0.4 col=<1.8,1.3,.6> a=1>0 r=sprite(soft-disc,add)\npop dust burst=16 life=.8..1.4 on=disc(5) v=up(.5..1.5)+sdir()*2 size=.6..1.2 acc=drag(1.2) col=<.6,.55,.5> a=.5>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,alpha)" });
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-repair-arm-weld-and-power-up.mp3", position: { x: c.x, y: 3, z: c.z }, volume: 0.8 });
        clog(ctx, `DOME ${c.dome} CAPTIVES FREED · a shuttle lifts them out · ${done}/${run.captives.length} · +${pp} PP${cr ? ` · +${cr} credits` : ""}${all ? " · EVERY CAPTIVE IS SAFE" : ""}`, "#ff9a5a"); } }
    if (moved) s.arc = { ...run }; }
  // the secret: scanners mark it once the stage is clear (planet stages show it from the start); any pilot who touches it banks it
  if (run.secret && !run.secret.got) {
    const ret = getObj(ctx, run.secretId + "/ret"), show = run.phase === "clear" || run.kind === "planet";
    if (ret && ret.visible !== show) { ret.visible = show; if (show) clog(ctx, "SCAN READOUTS DETECT BENEFICIAL MATERIALS", "#ffd84a"); }
    for (const p of players) { const f = p.feetPosition; if (p.state.frame && Math.hypot(f.x - run.secret.x, f.z - run.secret.z) < 4) {
      run.secret.got = true; aarBump(p, "caches"); const sc = AR.secretScrap * (run.pi + 1) * (run.fortuneScrap ?? 1), cr = AR.economy?.cacheRepair ?? 0.5, rs = earn(ctx, (AR.economy?.cache ?? 450) * (run.pi + 1)); p.state.scrap = (p.state.scrap ?? 0) + sc; p.state.hp = Math.min(p.state.maxHp ?? p.state.hp, (p.state.hp ?? 0) + Math.round((p.state.maxHp ?? 0) * cr)); p.state.en = Math.min(p.state.maxEn ?? p.state.en, (p.state.en ?? 0) + Math.round((p.state.maxEn ?? 0) * cr));
      clog(ctx, `${p.displayName ?? "a pilot"} found the cache · +${sc} scrap${rs ? ` · +${rs} resources` : ""} · +${Math.round(cr * 100)}% HP and EN`, "#ffd84a"); if (run.secretId) ctx.destroy(run.secretId);
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-powerup-chime.mp3", position: { x: f.x, y: 2, z: f.z } }); s.arc = { ...run }; break; } }
  }
  if (run.mode === "arena" && run.phase === "clear" && now - run.at > AR.arena.wavePause) { // the next wave climbs; every third brings a warden
    run.wave++; run.g += AR.arena.waveStep; run.last = run.wave % 3 === 0; run.news = [`WAVE ${run.wave}${run.last ? " · a GATE WARDEN leads it" : ""}`]; run.phase = "brief"; run.at = now; s.arc = { ...run }; return; }
  if (run.mode && (run.phase === "clear" || (run.mode === "arena" && run.exitOpen && run.phase !== "brief"))) { for (const p of players) { const f = p.feetPosition; if (p.state.frame && !p.state.dead && atGate(f, run.gate)) {
      if (run.arrest) { if (!run.surrender) continue; // the board, not the exit, pays the clear exactly once
        for (const q of players) if (q.state.frame) q.state.arcFree = true; // THE ARREST ends on its own card and After Action Report (creator 2026-12-01)
        run.phase = "credits"; run.at = now; run.arrestEnd = true; clog(ctx, "ARREST LOGGED · Neptune files the case: T.h.R.E.A.T.'s executives stand trial", "#ffd84a");
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warp-whoosh.mp3", position: { x: f.x, y: 2, z: f.z } }); s.arc = { ...run }; return; }
      for (const p of players) if (run.warrant && p.state) p.state.clears = { ...(p.state.clears ?? {}), [run.arrest ? "arrest" : "warrant"]: (p.state.clears?.[run.arrest ? "arrest" : "warrant"] ?? 0) + 1 };
      clog(ctx, run.arrest ? "ARREST LOGGED · Neptune files the case: T.h.R.E.A.T.'s executives stand trial" : run.warrant ? "WARRANT SERVED · the executives are in custody" : run.mode === "quick" ? "QUICK MISSION COMPLETE" : `LEFT THE ARENA · ${run.wave} waves`, "#ffd84a");
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warp-whoosh.mp3", position: { x: f.x, y: 2, z: f.z } });
      for (const q of players) if (q.state.frame) { q.state.screen = "arena"; q.state.frontSel = 0; }
      sweep(ctx); s.arc = null; return; } }
    if (run.phase === "clear") return; }
  if (run.arrest && run.phase === "fight" && run.arkYs?.length && !ctx.place.state.arcQ) arkHatches(ctx, s, run, players, now, foes); // THE FLOOR HATCHES (creator 2026-12-07: "a port hole that opens in the middle of the floor ... each time you defeat all the enemies you can fall through that hole to the next floor")
  if (run.arrest && run.phase === "fight" && !run.cachesLaid && !ctx.place.state.arcQ && run.rooms?.length) { run.cachesLaid = true; // PLUTO'S ITEM CACHES (creator 2026-12-07: "there are no random item places down here at all"): a cache or two beside every crossing, ark floors and hex city alike; kinds and odds Savi's picks
    const K = ["repair", "repair", "epack", "epack", "ammo"], COL = { repair: "#3cff7a", epack: "#4ab0ff", ammo: "#ff9a30" };
    run.rooms.forEach((r, i) => { const n = 1 + (ctx.random() < 0.5 ? 1 : 0); for (let j = 0; j < n; j++) { const a = ctx.random() * 6.283, d = 6 + ctx.random() * ((r.S ?? 30) * 0.3), kind = K[(ctx.random() * K.length) | 0], col = COL[kind];
      ctx.spawn({ tags: ["pickup", "arcstage"], feetPosition: { x: r.x + Math.cos(a) * d, y: (r.y ?? 0) + 0.4, z: r.z + Math.sin(a) * d }, ...supply(kind) }); } });
    s.arc = { ...run }; }
  if (run.arrest && !run.surrender && run.phase === "fight" && run.hatches?.length) ceoTick(ctx, run, now, { mech, ENEMIES, AR, spawn: (spec) => ctx.spawn({ ...scenery(spec), tags: ["arcstage", ...(spec.tags ?? [])] }) });
  if (run.phase === "credits" && !run.surrender && !run.foesKilled) { run.foesKilled = true; for (const f of ctx.query({ tags: ["enemy"] })) { const fs = f.state ?? {}; if (fs.ally || fs.edf || fs.dead || (fs.hp ?? 1) <= 0) continue; f.state.hp = 0; } } // the ending card: every foe still standing goes down once, the rest hold still (creator 2026-12-09)
  if (run.mode) return;
  if (run.legion && run.phase === "fight") legionTick(ctx, run);
  if (run.sunSquad && run.phase !== "credits") sunTick(ctx, run);
  if (run.type === "moon-core" && run.phase === "fight" && coreTick(ctx, run, players, hostile, now)) return;
  if ((run.phase === "clear" || run.exitOpen) && run.dock) dockRepair(ctx, run, players);
  if (run.phase === "clear" || (run.exitOpen && run.phase === "fight")) for (const p of players) { const f = p.feetPosition; if (p.state.frame && !p.state.dead && atGate(f, run.gate)) {
    if (run.toHangar) { run.forceDayEnd = true; run.toHangar = null; } // a stage put back by a builder: its gate runs the real story path and closes the day (creator 2026-11-29: "and progresses the day, this is supposed to be story mode")
    if (run.phase === "fight") finishClock(ctx, run, now); // Early gate or derelict escape: still a timed stage.
    snapStage(run, players); ppCard(ctx, run, players); { const LG = LADDER[run.idx]; if (LG?.last && !run.capital) for (const q of players) if (q.state.frame && !q.state.legs?.[LG.planet]) q.state.legs = { ...(q.state.legs ?? {}), [LG.planet]: 1 }; } /* a cleared leg opens its arena battlefields for good (creator 2026-12-09) */ // PILOT POINTS + the result card (creator 2026-11-27)
    if (run.capital === "hull") { capitalStage(ctx, run, "capital-core"); return; } // the breach: on into the ship (creator 2026-11-27)
    if (run.capital === "core") { const C = AR.story?.capital ?? {}, sc = (C.scrap ?? 1500) * (run.pi + 1); for (const q of players) if (q.state.frame) q.state.scrap = (q.state.scrap ?? 0) + sc;
      run.phase = "escape"; run.escAt = now; run.escMoon = C.moon?.[run.planet] ?? "THE MOON"; s.arc = { ...run };
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-huge-reactor-explosion-boom.mp3", position: { x: f.x, y: 4, z: f.z }, volume: 1 }); ctx.emit("screenShake", { intensity: 0.8, duration: 1.2 }, { audience: "all" });
      clog(ctx, `REACTOR CRITICAL · GET OUT · +${sc} scrap salvaged`, "#ff5a3a"); return; }
    if (run.idx === MAIN_END || (run.idx >= LADDER.length - 1 && !run.sunWatch)) { const bon = run.idx > MAIN_END; run.allyEnd = alliesLeft(ctx); run.phase = "credits"; run.at = now; if (bon) run.bonusEnd = true; for (const q of players) if (q.state.frame) { unlockAny(ctx, q, bon ? ["sun", q.state.frame] : [q.state.frame]); q.state.clears = bon ? { ...(q.state.clears ?? {}), bonus: (q.state.clears?.bonus ?? 0) + 1 } /* the bonus round unlocks the Arrest even with no exec caught (creator 2026-12-01) */ : { ...(q.state.clears ?? {}), arcade: (q.state.clears?.arcade ?? 0) + 1 }; if (q.state.arcSave) q.state[q.state.arcSave.story ? "storySave" : "arcadeSave"] = null; q.state.arcSave = null; q.state.ngCode = encodeSave(  /* any clear, Arcade or Story, prints NG+ (creator 2026-11-30) */ { frame: frameKey(q.state), idx: 0, diff: run.diff, story: true, ng: true, unl: q.state.unlocked, aar: q.state.aar, execs: q.state.execsCaught, clears: q.state.clears?.arcade, ngRuns: q.state.ngRuns, /* the run report rides the clear code (creator 2026-12-08) */ sun: !!bon /* the sun clear's own flag: a pasted code opens its ending and the Arrest (creator 2026-12-01) */, flags: {} }); if (bon) q.state.clears = { ...q.state.clears, sunGate: (q.state.clears?.sunGate ?? 0) + 1 }; } if (bon && !run.sunYears) run.sunYears = 1500 + Math.floor(ctx.random() * 48501); logRun(ctx, run, players, run.bonusEnd ? "SUN CLEAR" : "HEALED"); clog(ctx, run.bonusEnd ? "THE SUN GATE IS SHUT · THE ARREST IS OPEN" : "THE SOLAR SYSTEM IS HEALED", "#ffd84a"); }
    else { ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warp-whoosh.mp3", position: { x: f.x, y: 2, z: f.z } });
      const C = AR.contact, met = run.met ?? s.arcMet ?? []; let r = null;
      const SKYC = run.story && !run.mode ? choicesFor(run.planet).find((c) => !(c.id in (s.arcSky ?? {}))) : null; // the sky asks (creator 2026-12-09: "fuels for more alternate dialogue endings and decisions"): once a run per body, on the way out
      if (SKYC) { run.phase = "contact"; run.at = now; run.contact = { sky: SKYC.id, opts: SKYC.options.length, n: (run.contact?.n ?? 0) + 1, at: now, pick: null }; s.arc = { ...run };
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-incoming-transmission-chirp.mp3", position: { x: f.x, y: 4, z: f.z }, volume: 0.8 }); clog(ctx, `THE SKY IS LISTENING · ${NAME[run.planet] ?? run.planet}`, "#c9a0ff"); }
      else if (C && (run.story ? (s.arcVoy?.totalDay ?? 0) + (run.idx ?? 0) >= 1 || (run.n ?? 0) >= 1 : run.idx >= 1) && (r = contactRoll(ctx, C, met, run.story))) { /* each race rolls on its own; the first to reach out hails (creator 2026-11-30) */
        s.arcMet = [...met, r.id]; run.phase = "contact"; run.at = now; run.contact = { race: r.id, n: (run.contact?.n ?? 0) + 1, at: now, pick: null }; s.arc = { ...run };
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-incoming-transmission-chirp.mp3", position: { x: f.x, y: 4, z: f.z }, volume: 0.8 }); clog(ctx, `INCOMING TRANSMISSION · ${r.name}`, "#9fe3e8"); }
      else storyNext(ctx, run); }
    return; } }
  if (run.phase === "escape") { if (now - run.escAt > (AR.story?.capital?.escapeMs ?? 11000)) { clog(ctx, `A QUARTER OF THE CAPITAL SHIP CRASHES INTO ${run.escMoon}`, "#ffd84a"); run.capital = null; storyNext(ctx, run); } return; }
  if (run.phase === "brief" && run.story && !run.capital && (AR.story?.capital?.planets ?? []).includes(run.planet) && !s.arcCap?.[run.planet] && players.some((p) => p.state.capReq)) { // CAPITAL SHIP picked on the training stop (creator 2026-11-27)
    for (const p of players) if (p.state.capReq) p.state.capReq = null; s.arcCap = { ...(s.arcCap ?? {}), [run.planet]: true }; capitalStage(ctx, run, "capital-hull"); return; }
  { const free0 = run.phase === "credits" || run.phase === "contact"; for (const p of players) { const free = free0 || !!p.state.storyTrain || !!(run.surrender && now - run.surrender > 9000 && p.state.winWatch !== run.surrender); if (!!p.state.arcFree !== free) p.state.arcFree = free; } } // a story pilot at the training stop gets the cursor too // the cursor is free for the end card and alien contacts
  if (run.phase === "contact") { contact(ctx, run, players, now); return; }
  if (run.phase === "credits" && !run.bonusEnd && !run.flashed && now - run.at > (AR.finale?.cinema?.g ?? 42000)) { run.flashed = true; ctx.emit("screenFlash", { color: "#ffffff", duration: 1.6, intensity: 1 }, { audience: "all" }); } // the healing's one gigantic flash (creator 2026-11-26)
  // the end card holds until a pilot presses on (title or metro door); no timer kicks them back to Neptune (creator 2026-11-26: "I was trying to bask in the glow")
}
// ---- the Andromedan sludge (creator 2026-11-23): a zombie shell's death leaves its rider; it crawls out shaped like the mech it wore
const SLUDGE_OF = {}; for (const [k, E] of Object.entries(ENEMIES)) for (const shell of E.sludge ?? []) SLUDGE_OF[shell] = k;
// CITY HEAT (creator 2026-12-08: "the more you attack cities, the less the people there like you and the more the godmechs will want to fight you and you might be wanted by the local planetary defence force"):
// buildings a pilot brings down this stage (player.state.cityDrops, written by lib/citybit.js) step the heat. Thresholds my picks: 2 the locals turn, 4 the gods turn, 6 WANTED (a defence squad, again every 4 more).
// COMMAND only: in ACTION the buildings never break, so this never climbs. The bill (player.state.cityBill) is paid out of the run's pool at stage clear.
const HEAT_AT = { locals: 2, gods: 4, wanted: 6, every: 4, squad: 4 };
function cityHeat(ctx, run, players) {
  if (!ctx.place.state.arcCmd || run.phase !== "fight") return;
  const H = run.heat ?? (run.heat = { base: {}, step: 0 });
  let drops = 0; for (const p of players) { const d = p.state?.cityDrops ?? 0; if (H.base[p.id] == null) H.base[p.id] = d; drops += d - H.base[p.id]; }
  const step = drops >= HEAT_AT.wanted ? 3 + Math.floor((drops - HEAT_AT.wanted) / HEAT_AT.every) : drops >= HEAT_AT.gods ? 2 : drops >= HEAT_AT.locals ? 1 : 0;
  if (step <= H.step) return;
  for (let k = H.step + 1; k <= step; k++) {
    if (k === 1) { for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state?.town && o.state.neutral) { o.state.neutral = false; o.state.provoked = true; }
      clog(ctx, `${drops} buildings down · the locals have had enough of you`, "#ff6a2a"); }
    else if (k === 2) { for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state?.godId && o.state.neutral) { o.state.neutral = false; o.state.provoked = true; }
      clog(ctx, `the gods of ${NAME[run.planet] ?? "this world"} saw that · their forces turn on you`, "#ff6a2a"); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 0.7 }); }
    else { const kind = ENEMIES[`army_${run.planet}`] ? `army_${run.planet}` : "trooper", tgt = players.filter((p) => p.state?.frame && !p.state.dead).sort((a, b) => (b.state.cityDrops ?? 0) - (a.state.cityDrops ?? 0))[0];
      for (let i = 0; i < HEAT_AT.squad; i++) { const a = (i / HEAT_AT.squad) * 6.283, c = tgt?.feetPosition ?? spot(ctx, run), at = { x: c.x + Math.cos(a) * 70, y: c.y ?? 0, z: c.z + Math.sin(a) * 70 };
        ctx.spawn(mech(ctx, kind, at, { label: `${String(NAME[run.planet] ?? "PLANETARY").toUpperCase()} DEFENCE FORCE` })); }
      clog(ctx, `WANTED · the ${String(NAME[run.planet] ?? "planetary").toUpperCase()} DEFENCE FORCE is coming for ${tgt?.displayName ?? "you"}`, "#ff3030");
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 1 }); }
  }
  H.step = step; s_arc(ctx, run);
}
function s_arc(ctx, run) { ctx.place.state.arc = { ...run }; }
function payCityBill(ctx, players) {
  for (const p of players) { const st = p.state; if (!st) continue; const owe = Math.round((st.cityBill ?? 0) - (st.cityBilled ?? 0)); if (owe <= 0) continue;
    st.cityBilled = st.cityBill; const P = ctx.place.state.arcRes; if (P) ctx.place.state.arcRes = { ...P, n: Math.max(0, P.n - owe), spent: (P.spent ?? 0) + Math.min(owe, P.n) };
    clog(ctx, `CITY REPAIR BILL · ${p.displayName ?? "pilot"} owes ${owe} for the damage · paid from the pool`, "#ffb060", p.id); }
}
function sludgeFor(kind) { if (SLUDGE_OF[kind]) return SLUDGE_OF[kind]; const E = ENEMIES[kind] ?? {}; return E.height > 9 ? "sludge_rex" : E.height > 6 ? "sludge_crab" : E.hover ? "sludge_trooper" : E.attack === "melee" ? "sludge_reaper" : "sludge_grunt"; }
const OOZE = `fx
pop goo burst=26..40 life=.8..1.4 v=up(4..8)+sdir()*(3..6) size=.3..0.9 acc=grav()*1.4+drag(.6) col=<.35,.9,.2>><.12,.35,.08> a=1>.8:1>0 sz=$size*(1>.6) floor=stick r=sprite(soft-disc,alpha)
pop steam burst=8 life=1.2..2 v=up(1..2)+sdir()*.6 size=1.2..2.4 acc=buoy(.4)+drag(1) col=<.5,.8,.4> a=0>.3:.35>0 sz=$size*(.6>2) r=sprite(smoke-puff,alpha)`;
function crawlOut(ctx) {
  const Q = ctx.place.state.qsplit; // MERCURY's QUICKSILVER WARDEN splits in two at half health (creator 2026-12-08); its twin joins its knot
  if (Q) for (const [id, z] of Object.entries(Q)) { delete Q[id]; if (!z || !ENEMIES[z.kind]) continue;
    const spec = mech(ctx, z.kind, { x: z.x, y: (z.y ?? 0) - 1, z: z.z }, { size: z.size ?? 1, faction: z.faction ?? "defence", color: AR.gods?.hostileColor ?? "#ff6a2a", label: "QUICKSILVER TWIN" });
    Object.assign(spec.state, { hp: z.hp, maxHp: z.hp * 2, split: true, splitDone: true, provoked: true, neutral: false, ...(z.godId ? { godId: z.godId } : {}) }); ctx.spawn(spec); }
  const S = ctx.place.state.sludge; if (!S) return false; let any = false;
  for (const [id, z] of Object.entries(S)) {
    delete S[id]; if (!z) continue; any = true;
    const kind = sludgeFor(z.kind), boss = z.boss ? `${z.boss} · SLUDGE` : null;
    ctx.spawn(mech(ctx, kind, { x: z.x, z: z.z }, { size: z.size ?? 1, hpMul: z.boss ? 2 : 1, faction: z.faction ?? "threat", color: "#b4ff2a", label: boss ?? (ENEMIES[kind].knight ? "TEK KNIGHT" : "SLUDGE"), boss })); // a zombie ace bursts into a TEK knight (creator 2026-11-26)
    ctx.emit("fx", { position: { x: z.x, y: 2, z: z.z }, script: OOZE });
    ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-sludge-burst-out-of-shell.mp3", position: { x: z.x, y: 2, z: z.z }, volume: 0.9 });
    clog(ctx, `${ENEMIES[kind].name} ${ENEMIES[kind].knight ? "bursts out of the broken ace armor" : "crawls out of the wreck"}${boss ? " · it is not over" : ""}`, "#b4ff2a");
  }
  return any;
}
// each race rolls its own hail at a gate (creator 2026-11-30): races not met yet first, each group shuffled; the first success hails and the rolls stop, else null
function contactRoll(ctx, C, met, story) {
  const p = story ? (C.storyPerRace ?? C.perRace ?? 0.05) : (C.perRace ?? 0.04), shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(ctx.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fresh = shuf(C.races.filter((r) => !met.includes(r.id))), order = fresh.length ? fresh : shuf([...C.races]);
  for (const r of order) if (ctx.random() < p) return r;
  return null;
}
// ---- ALIEN CONTACT (creator 2026-11-23, the Alien Races Book): a race hails the squad at the gate; the first pilot to
// answer speaks for everyone (30 s, then the squad says it plainly). Attitude + answer (+ a spiritual race's 50/50 on our
// war record) lands warm (repair + scrap), neutral, or cold; a hostile race answered coldly shadows the next stage.
function contact(ctx, run, players, now) {
  const C = AR.contact, k = run.contact, R = C.races.find((r) => r.id === k.race);
  if (k.sky) { // a sky decision: no race, no boon; the answer's tag rides the pilot's save to the ending
    if (k.result == null) { let pick = null;
      for (const p of players) { const t = p.state.arcTalk; if (t && t.n === k.n && t.pick != null) { pick = t.pick; k.by = p.displayName ?? "a pilot"; break; } }
      if (pick == null && players.filter((p) => p.state?.frame).length > 1 && now - k.at > 60000) { pick = 0; k.by = "the squad"; }
      if (pick == null) return;
      const SC = choicesFor(run.planet).find((c) => c.id === k.sky), op = SC?.options?.[pick] ?? SC?.options?.[0];
      k.pick = pick; k.tag = op?.tag ?? "listen"; k.result = "sky"; k.doneAt = now;
      ctx.place.state.arcSky = { ...(ctx.place.state.arcSky ?? {}), [k.sky]: k.tag };
      for (const p of players) if (p.state) { p.state.skyTags = [...(p.state.skyTags ?? []), k.tag].slice(-24); p.state.arcTalk = null; }
      clog(ctx, `the sky heard you · ${String(k.tag).toUpperCase()}`, "#c9a0ff");
      ctx.place.state.arc = { ...run, contact: { ...k } }; return; }
    const read = players.some((p) => p.state.arcTalk?.next && p.state.arcTalk.n === k.n), framed = players.filter((p) => p.state?.frame).length;
    if (read || framed === 0 || (framed > 1 && now - k.doneAt > 30000)) { for (const p of players) if (p.state.arcTalk) p.state.arcTalk = null; if (run.story && ctx.place.state.arcStory) storyNext(ctx, run); else stage(ctx, run.idx + 1); }
    return; }
  if (!R) { stage(ctx, run.idx + 1); return; }
  if (k.result == null) {
    let pick = null;
    for (const p of players) { const t = p.state.arcTalk; if (t && t.n === k.n && t.pick != null) { pick = t.pick; k.by = p.displayName ?? "a pilot"; break; } }
    if (pick == null && players.filter((p) => p.state?.frame).length > 1 && now - k.at > 60000) { pick = 1; k.by = "the squad"; } // only a squad gets a default answer, after a minute; a solo pilot is never answered for (creator 2026-11-26: "It auto picked for me")
    if (pick == null) return;
    const ch = C.choices[pick] ?? C.choices[1], hostile = R.attitude < 0;
    let score = R.attitude + (hostile ? ch.hostileMod : ch.mod);
    if (R.spiritual) { k.swing = ctx.random() < 0.5 ? 1 : -1; score += k.swing; } // our war record, read by the spiritual (creator: 50/50)
    for (const p of players) aarBump(p, "contacts");
    k.pick = pick; k.score = score; k.result = score >= 2 ? "warm" : score <= -2 ? "hostile" : score < 0 ? "cold" : "neutral"; k.doneAt = now;
    const LO = AR.contactLore?.[R.id], ek = LO?.out?.[pick], B = ek ? AR.boons?.[ek] : null; // the race's values decide the RIGHT answer (creator 2026-11-26)
    if (B) { k.effect = ek; k.result = B.good ? "warm" : B.bad ? "hostile" : "neutral";
      if (B.kind === "gift") { const sc = (B.scrap ?? 0) * (run.pi + 1); for (const p of players) if (p.state.frame) { p.state.hp = p.state.maxHp ?? p.state.hp; p.state.en = p.state.maxEn ?? p.state.en; p.state.scrap = (p.state.scrap ?? 0) + sc; } }
      else if (B.kind === "res") { const P = ctx.place.state.arcRes, amt = (B.n ?? 0) * (run.pi + 1); if (amt > 0) earn(ctx, amt); else if (P) ctx.place.state.arcRes = { ...P, n: Math.max(0, P.n + amt), spent: P.spent + Math.min(P.n, -amt) }; } // a supply drop or boarders (creator 2026-11-26)
      else if (B.kind !== "none") ctx.place.state.arcBoons = [...(ctx.place.state.arcBoons ?? []), { key: ek, race: R.name, left: B.stages ?? 1 }];
      clog(ctx, `${R.name} · ${B.text}`, B.good ? "#3cff7a" : B.bad ? "#ff5a3a" : "#9fe3e8");
    } else if (k.result === "warm") { const sc = C.gifts.scrap * (run.pi + 1); for (const p of players) if (p.state.frame) { p.state.hp = p.state.maxHp ?? p.state.hp; p.state.en = p.state.maxEn ?? p.state.en; p.state.scrap = (p.state.scrap ?? 0) + sc; } clog(ctx, `${R.name} · a gift · full repair · +${sc} scrap`, "#3cff7a"); }
    else if (k.result === "hostile") { ctx.place.state.arcAmbush = R.id; clog(ctx, `${R.name} will be watching the next battlefield`, "#ff5a3a"); }
    else clog(ctx, `${R.name} · the channel closes`, "#9fe3e8");
    { const B2 = k.effect ? AR.boons?.[k.effect] : null, V = ctx.place.state.arcVoy, row = { race: R.name, day: V?.totalDay ?? null, stage: run.label ?? NAME[run.planet] ?? "", hail: R.hail, answer: C.choices[pick]?.label ?? "", reply: k.result === "warm" ? R.warm : R.cold, result: k.result, good: B2 ? (B2.good ? 1 : B2.bad ? -1 : 0) : k.result === "warm" ? 1 : k.result === "hostile" || k.result === "cold" ? -1 : 0, effect: B2?.text ?? (k.result === "warm" ? "a gift · full repair and scrap" : k.result === "hostile" ? "they'll be watching the next battlefield" : "the channel closes") };
      for (const p of players) if (p.state) p.state.contactLog = [...(p.state.contactLog ?? []), row].slice(-40); } // every talk kept on the pilot's save card: who, what was said, how it went (creator 2026-11-29)
    for (const p of players) p.state.arcTalk = null;
    ctx.place.state.arc = { ...run, contact: { ...k } };
    return;
  }
  const read = players.some((p) => p.state.arcTalk?.next && p.state.arcTalk.n === k.n), framed = players.filter((p) => p.state?.frame).length;
  if (read || framed === 0 || (framed > 1 && now - k.doneAt > 30000)) { for (const p of players) if (p.state.arcTalk) p.state.arcTalk = null; /* the pilot presses on once read; a squad after 30 s (creator 2026-11-29: "it just blurted through") */ if (run.story && ctx.place.state.arcStory) storyNext(ctx, run); else stage(ctx, run.idx + 1); } // story's voyage days and training stops go on after a call (creator 2026-11-28)
}
// a boss that holds the gate shut: ThREAT's and the undead's. A planetary defense force boss can be flown past (creator 2026-11-25)
const UNDEAD = /zomb|sludge|reaper|unseen|legion|undead/i;
function holdsGate(e) { const s = e.state; if (!s.boss) return false; const f = s.faction ?? "threat"; return f === "threat" || UNDEAD.test(f) || UNDEAD.test(s.kind ?? "") || UNDEAD.test(String(s.boss)); }
function getObj(ctx, id) { try { return id ? ctx.getObject(id) : null; } catch { return null; } }

// the gate opens with the Arcadia beside it: lit gate, motes, the dock (creator 2026-11-25)
// the gate takes a pilot anywhere inside its 8 m ring, walking or hovering through the 17.8 m hoop: height is read from the gate's own floor, never a fixed 14 m (Savi 2026-12-03, tester: a jetting pilot crossed the Mercury gate above 14 m and never counted)
function atGate(f, g) { const dy = f.y - (g.y ?? 0); return Math.hypot(f.x - g.x, f.z - g.z) < 8 && dy > -6 && dy < 24; }
function openExit(ctx, run) {
  run.exitOpen = true; run.planetEnd = LADDER[run.idx + 1]?.planet !== run.planet;
  const g = getObj(ctx, run.gateId); if (g) g.material = { color: "#9ff8ff", emissive: "#5ae0ff", emissiveIntensity: 4, metalness: 0.4 };
  ctx.spawn({ tags: ["arcstage"], feetPosition: { x: run.gate.x, y: 0, z: run.gate.z }, light: { kind: "point", color: "#5ae0ff", intensity: 6, distance: 40 }, fx: { script: "fx\npop motes n=60 on=disc(7) life=1..2 v=up(1..3) size=.15..0.35 col=<.5,1.4,1.8> a=0>.9:.6>0 r=sprite(soft-disc,add)" } });
  dockArrives(ctx, run);
}
// RUN CLOCK (creator 2026-12-03: "a clock and give a time to the each stage"): fight time only, a pause holds it; run.tSince = when this stage's clock last started, run.tMs = banked, s.arcTime = the run's cleared stages
function bankClock(run, now) { if (run && run.tSince != null) { run.tMs = (run.tMs ?? 0) + Math.max(0, now - run.tSince); run.tSince = null; } }
function finishClock(ctx, run, now) {
  bankClock(run, now);
  const s = ctx.place.state, ms = run.tMs ?? 0;
  run.split = (run.split ?? 0) + ms; s.arcTime = (s.arcTime ?? 0) + ms; run.tMs = 0;
}
// AAR: each stage's running totals, once, whether the squad clears it or walks out early; the HUD subtracts the stage before (creator 2026-11-25)
function snapStage(run, players) {
  if (run.snapped) return; run.snapped = true; run.planetEnd = LADDER[run.idx + 1]?.planet !== run.planet;
  for (const p of players) { const A = p.state?.aar; if (!A) continue; const { stages, kills, ...n } = A; { const L = leanStages(p.state.aarStages ?? stages ?? []), seen = {}; for (const r of L) for (const u in r.dk) seen[u] = (seen[u] ?? 0) + r.dk[u]; const dk = {}; for (const u in (kills ?? {})) { const d = kills[u] - (seen[u] ?? 0); if (d > 0) dk[u] = d; } p.state.aarStages = [...L, { idx: run.idx, planet: run.planetName, label: run.label, code: p.state.arcSave?.code ?? null, n, dk, ms: Math.round((run.split ?? 0) + (run.tMs ?? 0)) || null }]; } if (stages) delete A.stages; } // the stage list rides its own key (Savi 2026-12-02 perf): a shot rewrites only the small counters, never the whole list
}
// ---- THE ARCADIA DOCK (creator 2026-11-24): at each level's end the Arcadia of the run's difficulty pulls up beside the exit;
// standing under it is a repair station: full HP, EN and ammo, once per pilot per stage. Scale, lift and offset: arcade.yml dock (my picks)
function dockArrives(ctx, run) {
  const D = AR.dock ?? { scale: 11, radius: 26, lift: 9, side: 30 }, ship = DIFF.ship ?? "islandship";
  const R = run.rooms ?? [], g = run.gate, room = R.reduce((b, r) => !b || Math.hypot(r.x - g.x, r.z - g.z) < Math.hypot(b.x - g.x, b.z - g.z) ? r : b, null);
  // in front of the gate, off to the pilot's right as they walk up to it (creator 2026-11-24: "at the end of the run in front of the gate")
  let ux = room ? g.x - room.x : 0, uz = room ? g.z - room.z : -1; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; if (Math.hypot(ux, uz) < 0.5) { ux = 0; uz = -1; }
  const at = { x: g.x - ux * (D.front ?? 14) + -uz * (D.side ?? 20), z: g.z - uz * (D.front ?? 14) + ux * (D.side ?? 20) };
  run.dock = { x: at.x, z: at.z, ship, fixed: [] };
  const shipAt = run.endKind === "dock" ? { x: g.x, z: g.z, y: 22 } : { x: at.x, z: at.z, y: D.lift + (ship === "island" ? 4 : 0) }; // a dock stage: the Arcadia settles into the pad's catch arms
  if (!INDOOR(run.type)) run.dock.id = ctx.spawn({ tags: ["arcstage", "arcdock"], physics: { body: "kinematic", collider: "box" }, feetPosition: { x: shipAt.x, y: shipAt.y, z: shipAt.z }, rotation: 90, scale: D.scale, material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/arcadia-ship.js", params: { ship } }, castShadow: true });
  ctx.spawn({ tags: ["arcstage"], feetPosition: { x: at.x, y: 0.06, z: at.z }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: D.radius * 0.55 - 0.8, outerRadius: D.radius * 0.55 }, material: { color: "#3cff7a", emissive: "#3cff7a", emissiveIntensity: 3, side: "double" }, castShadow: false,
    light: { kind: "spot", color: "#bfffd0", intensity: 8, distance: 40, angle: 40, aim: { x: at.x, y: 0, z: at.z } },
    fx: { script: "fx\npop sparks n=40 on=disc(" + (D.radius * 0.5).toFixed(1) + ") life=1..2 v=up(2..4) size=.1..0.25 col=<.5,1.6,.7> a=0>.9:.6>0 r=sprite(soft-disc,add)" } });
  ctx.spawn({ tags: ["arcstage"], feetPosition: { x: at.x, y: 3.2, z: at.z }, vector: "<svg viewBox='0 0 260 40' width='9m' billboard='yaw'><rect x='2' y='2' width='256' height='36' rx='4' fill='#0c120e' stroke='#3cff7a' stroke-width='3'/><text x='130' y='28' text-anchor='middle' font-family='display' font-size='22' fill='#bfffd0'>ARCADIA · REPAIR DOCK</text></svg>" });
  ctx.spawn({ tags: ["arcstage"], feetPosition: { x: at.x, y: 2.3, z: at.z }, vector: `<svg viewBox='0 0 300 26' width='8m' billboard='yaw'><rect x='2' y='2' width='296' height='22' rx='3' fill='#0c120e' stroke='#ffd84a' stroke-width='2'/><text x='150' y='19' text-anchor='middle' font-family='sans-serif' font-size='14' fill='#ffd84a'>${DOCK_PRICES}</text></svg>` }); // what the dock charges, from arcade.yml economy:
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-capital-ship-arrives-engine-rumble.mp3", position: { x: at.x, y: D.lift, z: at.z }, volume: 0.9, maxDistance: 300 });
  clog(ctx, INDOOR(run.type) ? "SKS ARCADIA is docked outside the hull · the green ring is the hangar's repair line, the porthole takes you aboard" : `SKS ARCADIA on station · step into the green ring for the dock menu`, "#3cff7a");
}
const DOCK_DONE = new Map(); // pilot id → the last dock request served
function dockRepair(ctx, run, players) {
  const D = AR.dock ?? { radius: 26 }, k = run.dock, r = D.radius * 0.55;
  for (const p of players) { const f = p.feetPosition, s = p.state, q = s.dockReq; if (!s.frame || s.dead || !q || DOCK_DONE.get(p.id) === q.at || Math.hypot(f.x - k.x, f.z - k.z) > r + 2) continue;
    DOCK_DONE.set(p.id, q.at); if (s) { const I = s.aarInc ?? {}; s.aarInc = { ...I, repairs: (I.repairs ?? 0) + 1 }; } // the dock menu's pick (creator 2026-11-26: "the menu pops up when i walk into the ring")
    const bought = q.what === "domes" ? patchBits0(ctx.raw ?? ctx, p) : dockBuy(ctx, s, q.what); // repair, recharge and reload, each paid from the run's pool (creator 2026-11-26); the gun's own mags read dockFix (player-gun.js)
    ctx.emit("fx", { position: { x: f.x, y: f.y + 2, z: f.z }, script: "fx\npop heal burst=40 life=.8..1.4 on=disc(2) v=up(3..6) size=.15..0.3 col=<.4,1.8,.6> a=1>0 r=sprite(soft-disc,add)" });
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-repair-arm-weld-and-power-up.mp3", position: { x: f.x, y: 2, z: f.z }, volume: 0.9 });
    clog(ctx, `${p.displayName ?? "pilot"} docks with the Arcadia · ${bought}`, "#3cff7a"); }
}

// ---- THE MOON'S CORE (creator 2026-11-26): pure sludges, the Arcadia to guard, THE GLOB as the last room's floor. Numbers: arcade.yml finale.
const FIN = AR.finale ?? {};
function coreDress(ctx, run, put, at, sizes, L) {
  const ex = at(L.exit), S = sizes[L.exit], G = FIN.glob, OOZE_MAT = { color: "#1f9c80", emissive: "#2fe0b0", emissiveIntensity: 1.4, roughness: 0.2 };
  for (let q = 0; q < (FIN.pools ?? 0); q++) { const k = 1 + Math.floor(ctx.random() * (L.cells.length - 1)); if (k === L.exit) continue; const c = at(k), h = sizes[k] / 2 - 8, r = 2.5 + ctx.random() * 4.5;
    put({ feetPosition: { x: c.x + (ctx.random() * 2 - 1) * h, y: 0.03, z: c.z + (ctx.random() * 2 - 1) * h }, primitive: { kind: "cylinder", radiusTop: r, radiusBottom: r, height: 0.05, radialSegments: 24 }, material: OOZE_MAT, castShadow: false }); }
  for (let k = 1; k < L.cells.length; k++) { if (k === L.exit) continue; const c = at(k), h = sizes[k] / 2 - 10;
    for (let q = 0; q < (FIN.stalks ?? 0); q++) { const x = c.x + (ctx.random() * 2 - 1) * h, z = c.z + (ctx.random() * 2 - 1) * h, hh = 3 + ctx.random() * 3;
      put({ tags: ["enemy", "globstalk"], state: { kind: "glob_hand", hp: G.stalkHp ?? 4000, maxHp: G.stalkHp ?? 4000, faction: "threat" }, feetPosition: { x, y: 0, z }, physics: "static", behavior: "scripts/stalk-lick.js", primitive: { kind: "capsule", radius: 1.3, halfHeight: hh }, material: { color: "#000000", transparent: true, opacity: 0, depthWrite: false }, castShadow: false, // sludge stalks: a living tongue of black teeth on a slime mound, thick ink (creator 2026-12-08); the clear capsule is what you hit
        children: [{ id: "mound", feetPosition: { x: 0, y: -0.6, z: 0 }, scale: { x: 1, y: 0.45, z: 1 }, primitive: { kind: "sphere", radius: 2.4, widthSegments: 16, heightSegments: 8 }, material: { color: "#1b6e63", emissive: "#3affd0", emissiveIntensity: 0.45, roughness: 0.2, outline: { color: "#000000", width: 11 } }, castShadow: false },
          { id: "tongue", feetPosition: { x: 0, y: 0.3, z: 0 }, primitive: { kind: "scripted", script: "scripts/tooth-tongue.js", params: { h: 2 * hh + 2 } }, material: { outline: { color: "#000000", width: 11 } }, castShadow: false }] }); } }
  // the Arcadia, at the chain's far end beside the glob: what the sludges go for
  const D = FIN.ship, ST0 = { d: 24, h: 18 }, sx = ex.x + (G.radius + ST0.d) * 0.7071, sz = ex.z + (G.radius + ST0.d) * 0.7071, ship = DIFF.ship ?? "islandship";
  const st0 = at(0), shipId = put({ tags: ["unit", "arcship"], feetPosition: { x: st0.x + 14, y: ST0.h, z: st0.z + 14 }, /* she launches beside the pilot and beelines for the glob (creator 2026-12-04) */ rotation: 135, scale: D.scale, ...(ship === "islandship" ? { children: [{ id: "bubble", feetPosition: { x: 0, y: 0.55, z: 0 }, scale: { x: 1.0, y: 1.1, z: 2.15 }, primitive: { kind: "sphere", radius: 1, widthSegments: 40, heightSegments: 20 }, material: { color: "#e6d8ff", emissive: "#a070ff", emissiveIntensity: 0.5, transparent: true, opacity: 0.09, roughness: 0.05, depthWrite: false }, castShadow: false }] } : {}), material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/arcadia-ship.js", params: { ship } }, state: { faction: "sks", hp: D.hp, maxHp: D.hp, name: "SKS ARCADIA" } });
  // THE GLOB: its own dome is the floor of the last room
  const gid = put({ tags: ["enemy", "arcfoe", "glob"], feetPosition: { x: ex.x, y: -G.rise, z: ex.z }, scale: { x: 1, y: G.rise / G.radius, z: 1 }, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "floor", r: G.radius, n: 48, h: 24 } }, physics: { body: "static", collider: "mesh" }, castShadow: false, receiveShadow: true,
    material: { kind: "scripted", script: "scripts/glob-film.js", params: { part: "floor" }, color: "#2aa7c9", emissive: "#0f7f9a", emissiveIntensity: 0.45, transparent: true, opacity: 0.8, roughness: 0.15, metalness: 0.05 }, behavior: "scripts/glob-boss.js",
    children: [{ id: "ink", scale: 1.035, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "detail", r: G.radius, n: 48, h: 24 } }, material: { color: "#000000", unlit: true, side: "back" }, castShadow: false }, { id: "inkrim", feetPosition: { x: 0, y: G.radius + 0.06 * G.radius / G.rise, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: G.radius - 0.2, outerRadius: G.radius + 1.4, thetaSegments: 64 }, material: { color: "#000000", unlit: true }, castShadow: false }], // cel ink (creator 2026-12-01): a black back-face hull, a hard line round the slime; the hands reach out past it
    fx: { script: "fx\npop glint n=?mobile:14|30 on=disc(" + (G.radius - 3) + ").c(" + G.rise + ") life=1.5..3 size=.2..0.5 col=<.5,1.6,1.6> a=0>.7:.5>0 r=sprite(soft-disc,add)" },
    state: { kind: "glob_boss", hp: G.hp, maxHp: G.hp, faction: "threat", boss: "THE GLOB", baseY: 0, eyes: [] } });
  put({ tags: ["arcstage", "globband"], feetPosition: { x: ex.x, y: 0.06, z: ex.z }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: G.radius - 2.5, outerRadius: G.radius + 6, thetaSegments: 72 }, material: { color: "#000000", unlit: true }, castShadow: false, receiveShadow: false }); // the base (creator 2026-12-01): a thick cel-black band where the blue slime meets the gray floor; the hands reach out across it
  const carry = ctx.place.state.globCarry?.idx === run.idx ? ctx.place.state.globCarry.dealt : 0; ctx.place.state.globCarry = null; const eyeHp0 = Math.max(Math.round(G.eyeHp * 0.1), Math.round(G.eyeHp - carry / G.eyes)); // half the last try's damage, spread over the eyes, each keeps at least 10%
  const eyes = [];
  for (let i = 0; i < G.eyes; i++) { const a = (i / G.eyes) * 6.283 + ctx.random() * 0.4, r = i === 0 ? 0 : 9 + ctx.random() * (G.radius - 15), x = ex.x + Math.cos(a) * r, z = ex.z + Math.sin(a) * r, y = G.rise * Math.sqrt(Math.max(0, 1 - (r / G.radius) ** 2)) - 0.4, R = i === 0 ? 2.4 : 1.2 + ctx.random() * 0.6;
    eyes.push(put({ tags: ["enemy", "globeye"], feetPosition: { x, y, z }, pivot: "center", physics: "static", primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "eye", r: R, n: 20, h: 14 } }, material: { kind: "scripted", script: "scripts/glob-film.js", params: { part: "eye" }, color: "#ffffff", emissive: "#d8f0ff", emissiveIntensity: 0.25, roughness: 0.2 , outline: { color: "#000000", width: 4 } },
      state: { kind: "glob_eye", hp: eyeHp0, maxHp: G.eyeHp, hpSeen: eyeHp0, faction: "threat", glob: gid, section: put(globSection(x, y, z, G.sectionR * (i === 0 ? 1.3 : 1), ctx)) },
      children: [{ id: "iris", feetPosition: { x: 0, y: R * 0.62, z: -R * 0.72 }, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "detail", r: R * 0.48, n: 14, h: 10 } }, material: { color: "#1fb0c8", roughness: 0.3 } },
        { id: "pupil", feetPosition: { x: 0, y: R * 0.75, z: -R * 0.9 }, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "detail", r: R * 0.28, n: 12, h: 8 } }, material: { color: "#020204", roughness: 0.1 } }] })); }
  const g = ctx.getObject(gid); if (g) { g.state.eyes = eyes; g.state.maxHp = G.eyeHp * eyes.length; g.state.hp = eyeHp0 * eyes.length; }
  if (carry > 0) run.news.push(`THE GLOB is still wounded from your last push · ${Math.round(carry / (G.eyeHp * G.eyes) * 100)}% of its health is gone`);
  const hands = []; // the rim arms are fightable (creator 2026-12-04: "i can't fight the tentacles?")
  for (let i = 0; i < (G.hands ?? 0); i++) { const a = (i / G.hands) * 6.283 + ctx.random() * 0.2, r = G.radius - 1.5 - ctx.random() * 2; { const h = blackHand(ctx, ex.x + Math.cos(a) * r, -0.5, ex.z + Math.sin(a) * r, a, 4 + ctx.random() * 4), HP = G.handHp ?? 6000; h.tags = ["enemy", "globhand"]; h.physics = "static"; h.children[0].physics = "static"; h.state = { kind: "glob_hand", hp: HP, maxHp: HP, faction: "threat", glob: gid }; hands.push(put(h)); } } // the rim: black tentacle-guts arms, each ending in a mech's grasping hand (creator 2026-11-27)
  const ammo = []; for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, r = G.radius + 14, x = ex.x + Math.cos(a) * r, z = ex.z + Math.sin(a) * r; ammo.push({ x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }); // four ammo stations just off the glob's rim, one each diagonal (my pick)
    put({ tags: ["arcstage", "ammostation"], feetPosition: { x, y: 0, z }, physics: "static", primitive: { kind: "box", width: 3, height: 1.2, depth: 2 }, material: { color: "#3a3d2a", metalness: 0.6, roughness: 0.5 },
      children: [{ id: "lid", feetPosition: { x: 0, y: 1.2, z: 0 }, primitive: { kind: "box", width: 3.1, height: 0.25, depth: 2.1 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 1.5 } },
        { id: "ring", feetPosition: { x: 0, y: 0.06, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: 3.8, outerRadius: 4.4, thetaSegments: 32 }, material: { color: "#ffd84a", emissive: "#ffd84a", emissiveIntensity: 3, side: "double" }, castShadow: false },
        { id: "sign", feetPosition: { x: 0, y: 3.4, z: 0 }, vector: "<svg viewBox='0 0 120 30' width='4m' billboard='yaw'><rect x='1' y='1' width='118' height='28' rx='4' fill='#1a1a10' stroke='#ffd84a' stroke-width='2'/><text x='60' y='21' text-anchor='middle' font-family='display' font-size='16' fill='#ffd84a'>AMMO</text></svg>" }],
      light: { kind: "point", color: "#ffd27a", intensity: 3, distance: 14 } }); }
  run.core = { glob: gid, ship: shipId, x: ex.x, z: ex.z, sx, sy: ST0.h, sz, ammo, hands, key: ctx.now(), order: "hold", orderAt: 0, enroute: 1 }; // the core takes orders too (creator 2026-12-04: "Do I have no orders control at all?")
  run.ship = { hp: D.hp, max: D.hp };
}
// THE GLOB's anatomy (creator 2026-11-27): a slime lump per eye, black tentacle-guts hands on its edges
function globSection(x, y, z, R, ctx) {
  return { tags: ["arcstage", "globsection"], feetPosition: { x, y: y - R * 0.35, z }, scale: { x: 1, y: 0.42, z: 1 }, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "lobe", r: R, n: 24, h: 12 } }, castShadow: false,
    material: { kind: "scripted", script: "scripts/glob-film.js", params: { part: "lobe" }, color: "#1b8fb0", emissive: "#0a6a80", emissiveIntensity: 0.6, transparent: true, opacity: 0.85, roughness: 0.1 },
    children: [{ id: "ink", scale: 1.06, primitive: { kind: "scripted", script: "scripts/glob-shell.js", params: { part: "detail", r: R, n: 24, h: 12 } }, material: { color: "#000000", unlit: true, side: "back" }, castShadow: false }, { id: "inkrim", feetPosition: { x: 0, y: R, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: R * 0.92, outerRadius: R * 1.3, thetaSegments: 40 }, material: { color: "#000000", unlit: true }, castShadow: false }, ...[0, 1, 2, 3].map((i) => { const a = i * 1.571 + ctx.random() * 0.6; return { id: "h" + i, ...blackHand(ctx, Math.cos(a) * R * 0.9, 0.3, Math.sin(a) * R * 0.9, a, 1.6 + ctx.random()) }; })] };
}
function populateCore(ctx, run, players) {
  shadowWing(ctx, run, players);
  const F = AR.foes, pilots = Math.max(1, players.length), more = squadMore(F, pilots), pool = (FIN.sludges ?? []).filter((k) => ENEMIES[k]);
  const count = Math.round((F.base + run.g * F.perStage) * more * (DIFF.foeCount ?? 1) * (FIN.foeMul ?? 1));
  for (let i = 0; i < count && pool.length; i++) ctx.spawn(mech(ctx, pick(ctx, pool), spot(ctx, run), { faction: "threat" }));
  run.news.push("PURE SLUDGE pours toward the SKS ARCADIA · keep it flying", "THE GLOB waits at the core · it IS the floor");
}
function coreTick(ctx, run, players, hostile, now) {
  const C = run.core; if (!C) return false;
  const ship = ctx.getObject(C.ship), glob = ctx.getObject(C.glob);
  if (now >= (C.stalkScan ?? 0)) { C.stalkScan = now + 400; for (const r of ctx.query({ tags: ["globstalk"] })) { if ((r.state?.hp ?? 1) > 0) continue; const f = r.feetPosition, at = { x: f.x, y: f.y + 3, z: f.z }; // a sludge stalk cut down
    ctx.emit("fx", { position: at, script: "fx\npop slime burst=30 life=.5..1 v=up(4..8)+sdir()*4 size=.3..0.6 acc=grav()*1.1 col=<.2,1.3,1.1> a=1>0 sz=$size floor=stick r=sprite(soft-disc,add)" });
    ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-tentacles-burst-wet-slam.mp3", position: at, volume: 0.7 }); ctx.emit("damageNumber", { position: at, text: "STALK CUT", color: "#5affe0" }); ctx.destroy(r.id); } }
  if (C.hands?.length) for (const id of C.hands) { const h = ctx.getObject(id); if (!h || h.state.gone || (h.state.hp ?? 1) > 0) continue; h.state.gone = true; const f = h.feetPosition, at = { x: f.x, y: f.y + 3, z: f.z }; // a rim arm torn off
    ctx.emit("fx", { position: at, script: "fx\npop goo burst=34 life=.6..1.2 v=up(4..9)+sdir()*4 size=.3..0.7 acc=grav()*1.1+drag(.6) col=<.25,.08,.3> a=1>0 sz=$size floor=stick r=sprite(soft-disc,alpha)\npop slime burst=16 life=.5..0.9 v=sdir()*(3..6) size=.2..0.4 acc=grav() col=<.2,1.4,1.2> a=1>0 sz=$size r=sprite(soft-disc,add)" });
    ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-tentacles-burst-wet-slam.mp3", position: at, volume: 0.9 }); ctx.emit("damageNumber", { position: at, text: "ARM TORN OFF", color: "#c08aff" });
    if (glob) glob.state.hp = Math.max(1, (glob.state.hp ?? 0) - (FIN.glob?.handToGlob ?? 1500)); ctx.destroy(id); C.hands = C.hands.filter((q) => q !== id); break; }
  if (ship && C.key) { for (const p of players) { const v = p.state.cmdVote; if (!v || v.key !== C.key || !v.order || (v.at ?? 0) <= (C.orderAt ?? 0)) continue;
      const STN = FIN.ship.stations ?? {}, st = STN[v.order]; if (!st) continue; C.order = v.order; C.orderAt = v.at; C.brk = null; C.enroute = 0;
      if (st.stay) { const f = ship.feetPosition; C.sx = f.x; C.sz = f.z; C.sy = f.y; animate(ctx.raw ?? ctx, ship, { "feetPosition.x": f.x }, { duration: 0.05 }); clog(ctx, `${p.displayName ?? "a pilot"}: NORICH, ARCADIA · ${st.label}`, "#ffd84a"); continue; } // stops her where she is
      const R0 = FIN.glob.radius + st.d, nx = C.x + R0 * 0.7071, nz = C.z + R0 * 0.7071; C.sx = nx; C.sz = nz; C.sy = st.h;
      animate(ctx.raw ?? ctx, ship, { "feetPosition.x": nx, "feetPosition.y": st.h, "feetPosition.z": nz }, { duration: st.moveS ?? 4, easing: "easeInOutSine" });
      clog(ctx, `${p.displayName ?? "a pilot"}: NORICH, ARCADIA · ${st.label ?? v.order.toUpperCase()}`, "#ffd84a"); } }
  if (ship && C.enroute === 1 && players.length && !(ctx.place.timeScale === 0)) { const f = ship.feetPosition, d = Math.hypot(C.sx - f.x, C.sz - f.z), T = Math.max(2, d / cruise(run.diff)); C.enroute = now + T * 1000; // the run in: straight at the engagement area
    animate(ctx.raw ?? ctx, ship, { "feetPosition.x": C.sx, "feetPosition.y": C.sy ?? 18, "feetPosition.z": C.sz }, { duration: T, easing: "easeInOutSine" }); clog(ctx, `NORICH: ARCADIA UNDER WAY · straight for THE GLOB · ${Math.round(T)} s out`, "#5affe0"); }
  if (C.enroute > 1 && now >= C.enroute) C.enroute = 0;
  if (ship && !(ctx.place.timeScale === 0) && !(C.enroute > 1)) { // BREAK AWAY (creator 2026-12-04): under half hull she pulls off station, dogfights whatever chases her nearby, then returns to the ordered station
    const BK = FIN.ship.breakAway ?? {}, sf = ship.feetPosition, mx = ship.state.maxHp ?? FIN.ship.hp, frac = (ship.state.hp ?? 0) / mx;
    const chasers = hostile.filter((e) => !e.state.boss && !e.state.gone && Math.hypot(e.feetPosition.x - sf.x, e.feetPosition.z - sf.z) < (BK.fightR ?? 45));
    if (!C.brk && frac < (BK.below ?? 0.5) && chasers.length) { C.brk = { at: now, leg: 0, clear: 0, foes: chasers.slice(0, 12).map((e) => e.id) }; clog(ctx, "NORICH: ARCADIA BREAKING AWAY · hull under half · she'll dogfight them off and come back", "#ff9a3a"); }
    if (C.brk) { const far = (BK.leash ?? 60) + (BK.fightR ?? 45), foes = new Set(C.brk.foes ?? []); for (const e of chasers) if (foes.size < 16) foes.add(e.id); // she keeps the pack that chased her and hunts it down before going back (creator 2026-12-04: "dog-fighting whatever enemies it is running from until it has destroyed them")
      const pack = hostile.filter((e) => foes.has(e.id) && !e.state.gone && !e.state.dead && !(e.state.hp <= 0) && Math.hypot(e.feetPosition.x - C.sx, e.feetPosition.z - C.sz) < far); C.brk.foes = pack.map((e) => e.id);
      if (pack.length || chasers.length) C.brk.clear = 0; else if (!C.brk.clear) C.brk.clear = now;
      if (C.brk.clear && now - C.brk.clear > (BK.clearMs ?? 4000)) { C.brk = null; animate(ctx.raw ?? ctx, ship, { "feetPosition.x": C.sx, "feetPosition.y": C.sy ?? 18, "feetPosition.z": C.sz }, { duration: BK.returnS ?? 5, easing: "easeInOutSine" }); clog(ctx, `NORICH: ARCADIA SHOT DOWN HER PURSUERS · returning to ${String(FIN.ship.stations?.[C.order]?.label ?? "STATION")}`, "#5affe0"); }
      else if (now >= C.brk.leg) { const tgt = pack.length ? pack : chasers; let ax = 0, az = 0; for (const e of tgt) { ax += e.feetPosition.x; az += e.feetPosition.z; } // a jink away from the pack's centre, kept on a leash around her station
        const n = tgt.length || 1, cx = tgt.length ? ax / n : C.x, cz = tgt.length ? az / n : C.z, pd = Math.hypot(sf.x - cx, sf.z - cz), chase = tgt.length && pd > (BK.fightR ?? 45) * 0.55 ? -1 : 1, dx = (sf.x - cx) * chase, dz = (sf.z - cz) * chase, dl = Math.hypot(dx, dz) || 1, j = (ctx.random() - 0.5) * 1.4, ca = Math.cos(j), sa = Math.sin(j);
        let nx = sf.x + (dx / dl * ca - dz / dl * sa) * (BK.jink ?? 22), nz = sf.z + (dx / dl * sa + dz / dl * ca) * (BK.jink ?? 22); const lx = nx - C.sx, lz = nz - C.sz, ll = Math.hypot(lx, lz), L = BK.leash ?? 60; if (ll > L) { nx = C.sx + lx / ll * L; nz = C.sz + lz / ll * L; }
        if (Math.hypot(nx - C.x, nz - C.z) < FIN.glob.radius + 6) { const ga = Math.atan2(nz - C.z, nx - C.x), gr = FIN.glob.radius + 6; nx = C.x + Math.cos(ga) * gr; nz = C.z + Math.sin(ga) * gr; } // never over the glob
        C.brk.leg = now + (BK.legMs ?? 2600); animate(ctx.raw ?? ctx, ship, { "feetPosition.x": nx, "feetPosition.y": (C.sy ?? 18) + 4 + ctx.random() * 6, "feetPosition.z": nz }, { duration: (BK.legMs ?? 2600) / 1000, easing: "easeInOutSine" }); } } }
  if (ship) { const hardish = !["easy", "normal"].includes(run.diff ?? "normal"), near = hostile.filter((e) => !e.state.boss && Math.hypot(e.feetPosition.x - ((C.brk || C.enroute) ? ship.feetPosition.x : C.sx), e.feetPosition.z - ((C.brk || C.enroute) ? ship.feetPosition.z : C.sz)) < FIN.ship.reach * (hardish ? (FIN.ship.hardReach ?? 1.8) : 1)).length; // Hard and up: the sludge claws the hull from farther (creator 2026-12-04: "isn't taking ANY damage at all")
    if (near) ship.state.hp = Math.max(0, (ship.state.hp ?? 0) - Math.round(near * FIN.ship.dps * 0.25));
    const hp = ship.state.hp ?? 0; if (run.ship?.hp !== hp) run.ship = { hp, max: ship.state.maxHp ?? FIN.ship.hp };
    if (hp > 0 && !(ctx.place.timeScale === 0)) shipGuns(ctx, C.ship, (C.brk || C.enroute) ? ship.feetPosition : { x: C.sx, y: C.sy ?? 7, z: C.sz }, hostile.filter((e) => !e.state.gone && !e.state.dead), now, CORE_GUN); if (hardish && CORE_GUN.fire !== CORE_GUN.seen) { CORE_GUN.fire += (FIN.ship.hardGunMs ?? 1400); CORE_GUN.seen = CORE_GUN.fire; } // Hard and up: her guns cycle slower, so sludge gets through // the core's Arcadia fires back (creator 2026-12-04: "wasn't really even shooting at anything")
    if (hp <= 0 && !ctx.place.state.arcCrash?.at || hp <= 0 && ctx.place.state.arcCrash.done) { clog(ctx, "THE SKS ARCADIA IS DOWN · the push to the core starts over", "#ff3030"); shipDown(ctx, run, "the sludge ate through the hull"); return true; } }
  for (const st of C.ammo ?? []) for (const p of players) { const f = p.feetPosition, q = p.state; if (!q.frame || q.dead || Math.hypot(f.x - st.x, f.z - st.z) > 4.5) continue; // AMMO STATIONS (creator 2026-12-04: "a couple ammo reload stations here and there on the moon near the boss"): free full ammo, once per pilot every 25 s (my pick)
    const k = p.id + "|" + st.x, last = AMMO_DONE.get(k) ?? 0; if (now - last < 25000) continue; AMMO_DONE.set(k, now);
    q.c4Ammo = 3; q.coins = Math.max(q.coins ?? 0, 160); q.arrows = Math.max(q.arrows ?? 0, 20); q.dockFix = (q.dockFix ?? 0) + 1;
    ctx.emit("fx", { position: { x: f.x, y: f.y + 2, z: f.z }, script: "fx\npop ammo burst=36 life=.6..1.1 on=disc(1.5) v=up(3..6) size=.12..0.25 col=<1.8,1.4,.3> a=1>0 r=sprite(soft-disc,add)" });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-ammo-crate-reload-clack.mp3", position: { x: f.x, y: 2, z: f.z }, volume: 0.9 });
    clog(ctx, `${p.displayName ?? "pilot"} reloads at the ammo station · full ammo`, "#ffd84a"); }
  if (glob && glob.state.spawnQ?.length) { const q = glob.state.spawnQ; glob.state.spawnQ = []; const pool = (FIN.sludges ?? []).filter((k) => ENEMIES[k]); // the eyes birth sludges; the sim builds the body
    for (const at of q) if (pool.length) ctx.spawn(mech(ctx, pick(ctx, pool), at, { faction: "threat" })); }
  if (glob) { const g = glob.state, G = FIN.glob, nx = g.ph === "idle" ? (g.phAt ?? 0) + G.idleMs + G.teleMs : g.ph === "tele" ? (g.phAt ?? 0) + G.teleMs : 0;
    const hud = { hp: Math.max(0, Math.round(g.hp ?? 0)), max: g.maxHp ?? G.hp, ph: g.ph ?? "sleep", next: nx, winAt: g.wokeAt ? g.wokeAt + G.winMs : 0 };
    const o = run.globHud; if (!o || o.hp !== hud.hp || o.ph !== hud.ph || o.next !== hud.next || o.winAt !== hud.winAt) run.globHud = hud;
    if (g.beaten) { for (const e of hostile) if (!e.state.boss) e.state.hp = 0;
      finishClock(ctx, run, now); // the last stage's time joins the run clock before its report row (Savi 2026-12-03, campaign run-through: the core fight's time was left off)
      snapStage(run, players); run.allyEnd = alliesLeft(ctx); run.phase = "credits"; run.at = now; run.globHud = { ...hud, beaten: g.beaten };
      for (const q of players) if (q.state.frame) { unlockAny(ctx, q, [q.state.frame]); q.state.clears = { ...(q.state.clears ?? {}), arcade: (q.state.clears?.arcade ?? 0) + 1 }; if (q.state.arcSave) q.state[q.state.arcSave.story ? "storySave" : "arcadeSave"] = null; q.state.arcSave = null; q.state.ngCode = encodeSave(  /* any clear, Arcade or Story, prints NG+ (creator 2026-11-30) */ { frame: frameKey(q.state), idx: 0, diff: run.diff, story: true, ng: true, unl: q.state.unlocked, aar: q.state.aar, execs: q.state.execsCaught, clears: q.state.clears?.arcade, ngRuns: q.state.ngRuns, /* the run report rides the clear code (creator 2026-12-08) */ flags: {} }); }
      logRun(ctx, run, players, "HEALED"); clog(ctx, g.beaten === "hp" ? "THE GLOB BREAKS · the Arcadia charges the Massive Heal" : "THE GLOB TIRES · you held the core · the Arcadia charges the Massive Heal", "#ffd84a"); return true; } }
  return false;
}
// the records (creator 2026-11-26): each run's AAR totals into player.state.runLog (last N) and lifetime runTotals
const RUNKEYS = ["shotsR", "hitsR", "shotsM", "hitsM", "dmg", "taken", "deaths", "retreats", "repairs", "caches", "contacts"];
// WORLD RECORDS (creator 2026-11-26): every room's runs in one table; the top ten ride world.state.arcBoard
const BOARD_Q = (ctx) => ctx.sql`SELECT name, frame, mode, diff, reached, total, result, kills, dmg, code, date FROM arc_runs WHERE test = 0 ORDER BY (result = 'HEALED') DESC, reached DESC, kills DESC, dmg DESC LIMIT 10`;
function boardRead(ctx) { BOARD_Q(ctx).then((r) => { ctx.world.state.arcBoard = r.rows; }).catch((e) => ctx.log("board read", String(e))); }
function boardWrite(ctx, p, r) {
  ctx.sql`INSERT INTO arc_runs (user_id, name, frame, mode, diff, reached, total, result, kills, dmg, code, date, test) VALUES (${p.userId ?? "guest"}, ${p.displayName ?? "pilot"}, ${r.frame ?? ""}, ${r.mode ?? ""}, ${r.diff}, ${r.reached}, ${r.total}, ${r.result}, ${r.kills}, ${Math.round(r.dmg ?? 0)}, ${r.code}, ${r.date ?? ""}, ${p.isTestAccount ? 1 : 0})`
    .then(() => boardRead(ctx)).catch((e) => ctx.log("board write", String(e)));
}
let boardLoaded = false;
// ---- RANKED RECORDS (creator 2026-12-03: "only read off of what they do in the moment then attach that to their account ... any wriggling to boost over max breaks it"): a fresh run, started at stage 1, never seeded by a typed code; every number inside what a machine can do, or the record is void
function rankCheck(ctx, run, st, A, row) {
  const s = ctx.place.state; if (!s.arcRanked || A.seeded || (A.from ?? 0) !== 0 || run.mode) return "unranked";
  const ms = (s.arcTime ?? 0) + (run.tMs ?? 0) + (run.tSince != null ? ctx.now() - run.tSince : 0); row.time = Math.round(ms / 1000);
  for (const k of RUNKEYS) { const v = row[k]; if (!Number.isFinite(v) || v < 0) return `bad ${k}`; }
  // hits can outnumber shots: piercing rounds and splash strike several foes (creator 2026-12-03)
  if (row.time < 8 * row.reached) return "faster than the stages can be fought";
  if (row.kills > (s.arcSeen ?? 0) + 10) return `more kills (${row.kills}) than foes that took the field (${s.arcSeen ?? 0})`; // the cap is the run's own foe count plus 10 (creator 2026-12-03)
  const L = st.storyLv ?? {}; for (const [k, v] of Object.entries(L)) if (!Number.isFinite(v) || v < 0 || v > 20) return `${k} over max`;
  if ((st.storyPP ?? 0) > 9999 || (st.maxHp ?? 0) > 200000 || (st.maxEn ?? 0) > 20000) return "stats over max";
  return null;
}
function rankWrite(ctx, p, r) {
  ctx.sql`INSERT INTO arc_ranked (user_id, name, frame, diff, result, reached, total, time_s, kills, shots, hits, mhits, dmg, date, test) VALUES (${p.userId ?? "guest"}, ${p.displayName ?? "pilot"}, ${r.frame ?? ""}, ${r.diff}, ${r.result}, ${r.reached}, ${r.total}, ${r.time}, ${r.kills}, ${r.shotsR}, ${r.hitsR}, ${r.hitsM}, ${Math.round(r.dmg ?? 0)}, ${r.date ?? ""}, ${p.isTestAccount ? 1 : 0})`
    .then(() => rankRead(ctx)).catch((e) => ctx.log("rank write", String(e)));
}
async function rankRead(ctx) { try {
  const q = (x) => x.then((r) => r.rows);
  ctx.world.state.arcRanks = {
    fast: await q(ctx.sql`SELECT frame, name, diff, MIN(time_s) AS v FROM arc_ranked WHERE test = 0 AND result = 'HEALED' GROUP BY frame ORDER BY v LIMIT 16`),
    kills: await q(ctx.sql`SELECT name, frame, kills AS v FROM arc_ranked WHERE test = 0 ORDER BY kills DESC LIMIT 5`),
    aim: await q(ctx.sql`SELECT name, frame, ROUND(100.0 * hits / shots, 1) AS v FROM arc_ranked WHERE test = 0 AND shots >= 200 ORDER BY 1.0 * hits / shots DESC, kills DESC LIMIT 5`),
    dmg: await q(ctx.sql`SELECT name, frame, dmg AS v FROM arc_ranked WHERE test = 0 ORDER BY dmg DESC LIMIT 5`),
    melee: await q(ctx.sql`SELECT name, frame, mhits AS v FROM arc_ranked WHERE test = 0 ORDER BY mhits DESC LIMIT 5`) };
} catch (e) { ctx.log("rank read", String(e)); } }
function logRun(ctx, run, players, result) {
  for (const p of players) { const st = p.state, A = st?.aar; if (!A || (A.run != null && A.run !== ctx.place.state.arcRunId)) continue; if (st.runLogged === A.run && A.run != null) continue;
    const n = {}; for (const k of RUNKEYS) n[k] = A[k] ?? 0; const kills = Object.values(A.kills ?? {}).reduce((x, y) => x + y, 0);
    const row = { date: ctx.world.date, frame: A.frame ?? st.frame, mode: A.mode ?? null, diff: run.diff ?? "normal", reached: run.arrest ? 1 : (run.idx ?? 0) + 1, total: run.total ?? LADDER.length, result, kills, ...n };
    row.code = encodeRun(row); st.lastCode = row.code; // the run's password (creator 2026-11-26)
    boardWrite(ctx, p, row);
    { const why = rankCheck(ctx, run, st, A, row); if (why) { if (why !== "unranked") clog(ctx, `RECORD VOIDED · ${p.displayName ?? "pilot"} · ${why}`, "#ff6a6a"); } else rankWrite(ctx, p, row); }
    st.runLog = [...(st.runLog ?? []), row].slice(-(FIN.runLog ?? 20));
    const T0 = st.runTotals ?? {}, T1 = { ...T0, runs: (T0.runs ?? 0) + 1, wins: (T0.wins ?? 0) + (result === "HEALED" ? 1 : 0), kills: (T0.kills ?? 0) + kills, stages: (T0.stages ?? 0) + row.reached };
    for (const k of RUNKEYS) T1[k] = (T0[k] ?? 0) + n[k]; st.runTotals = T1; st.runLogged = A.run; }
}

// ---- STORY MODE VOYAGE (creator 2026-11-27): every won fight is one roll; 1 in 8 rolls is a peaceful watch; 2 rolls end a day and the pilots train
function storyNext(ctx, run) {
  const s = ctx.place.state, V = s.arcVoy ? { ...s.arcVoy } : null, ST = AR.story;
  if (!s.arcStory || !V || !ST) return stage(ctx, run.idx + 1);
  const remain = LADDER.slice(run.idx + 1).filter((L) => L.planet === run.planet).length; // the leg's own stages still ahead keep their rolls
  let peace = 0, ended = 0;
  const use = () => { V.rollsLeft = Math.max(0, V.rollsLeft - 1); V.rollInDay++; if (V.rollInDay >= ST.rollsPerDay) { V.rollInDay = 0; V.day++; V.totalDay++; ended++; } };
  const seg = V.seg != null; if (seg) V.seg--;
  if (run.forceDayEnd) { V.rollInDay = Math.max(0, ST.rollsPerDay - 1); run.forceDayEnd = false; } // the rolled-back stage was the day's last fight
  use();
  while ((seg ? V.seg > (run.sunWatch ? 1 : 0) : V.rollsLeft > remain) && ctx.random() < ST.peaceChance) { use(); if (seg) V.seg--; peace++; }
  if (peace) clog(ctx, `PEACEFUL WATCH · ${peace} quiet roll${peace > 1 ? "s" : ""}, nothing on the scopes`, "#9fe3e8");
  s.arcVoy = V;
  if (ended) for (const p of ctx.place.players) if (p.state?.frame) { p.state.storyPP = (p.state.storyPP ?? 0) + ST.ppPerDay * ended + ST.peaceBonus * peace; p.state.storyTrain = { day: V.totalDay - 1, at: ctx.now() };
    clog(ctx, `END OF DAY ${V.totalDay - 1} · TRAINING STOP · ${p.state.storyPP} PP to spend`, "#ffd84a", p.id); }
  const next = (seg ? V.seg > 0 : V.rollsLeft > remain) ? { idx: run.idx, voyage: true } : { idx: run.idx + 1, voyage: false };
  if (ended && ctx.place.players.some((p) => p.state?.frame)) return hangarStage(ctx, run, next); // the day ends aboard: the Arcadia's hangar in flight, then the next fight (creator 2026-11-29)
  return next.voyage ? stage(ctx, next.idx, false, undefined, true) : stage(ctx, next.idx);
}

// ---- THE ARCADIA HANGAR IN FLIGHT (creator 2026-11-29: "teleport you to sks arcadia hangar but as intermission because the ship is inflight to the next mission. The Hangar on the ship is where the player should be able to upgrade their mech and train their pilot up. It should have a totally different feel and vibe")
// warm sodium work lights, deck plates, mechs racked in gantries, the stars streaking past the bay window; the catapult at the far end launches the next fight
const HG = { deck: { color: "#3a3f47", roughness: 0.85, metalness: 0.55 }, wall: { color: "#4a4f58", roughness: 0.6, metalness: 0.6 }, rib: { color: "#2a2d33", roughness: 0.5, metalness: 0.8 }, yellow: { color: "#e8b13a", roughness: 0.6, metalness: 0.2 },
  lamp: { color: "#ffcf8a", emissive: "#ffb456", emissiveIntensity: 3 }, teal: { color: "#7fe8ff", emissive: "#3ad4ff", emissiveIntensity: 2.4 }, glass: { color: "#0a1430", emissive: "#0a1a44", emissiveIntensity: 0.6, roughness: 0.1, metalness: 0.2 } };
const HSTARS = "fx\npop streak rate=?low:24|mobile:40|90 on=box(<70,26,2>) life=.5..0.9 v=<0,0,1>*(60..110) size=.05..0.12 col=hdr(2.2,2.6,3.4) a=0>.1:1>.8:1>0 r=sprite(ember,add,velocity,.12)";
function hangarStage(ctx, run, next) {
  const s = ctx.place.state, now = ctx.now(); sweep(ctx);
  const put = (spec) => ctx.spawn({ ...scenery(spec), tags: ["arcstage", ...(spec.tags ?? [])] }), W = 84, D = 124, H = 30, z0 = -40;
  const rock = ["easy", "normal"].includes(diffOf(run.diff ?? "normal").base ?? run.diff ?? "normal"); // Easy and Normal: the island-ship's bay is set on its own rock, granite and graystone over packed dirt (creator 2026-11-30); lights and every hangar piece stay
  if (!rock) put({ feetPosition: { x: 0, y: -1, z: z0 }, primitive: { kind: "box", width: W, height: 1, depth: D }, material: { ...HG.deck, texture: "cdn/texture-metal-deck-plate-diamond.png", wrap: "repeat", repeat: [0.25, 0.25] }, physics: "static", receiveShadow: true });
  else { put({ feetPosition: { x: 0, y: -1, z: z0 }, primitive: { kind: "box", width: W, height: 1, depth: D }, material: { color: "#8a7a66", roughness: 0.95, metalness: 0, texture: "cdn/texture-packed-dirt-ground-trodden.png", wrap: "repeat", repeat: [0.2, 0.2] }, physics: "static", receiveShadow: true }); // packed dirt between the stones
    const R = (a, b) => a + ctx.random() * (b - a), GRAN = { color: "#9a9a96", roughness: 0.75, metalness: 0.05, texture: "cdn/texture-granite-speckled-gray-stone.png", wrap: "repeat", repeat: [0.35, 0.35] }, GRAY = { color: "#6f7276", roughness: 0.9, metalness: 0, texture: "cdn/texture-graystone-rough-rock.png", wrap: "repeat", repeat: [0.4, 0.4] };
    for (let gx = -W / 2 + 6; gx < W / 2 - 3; gx += 12) for (let gz = z0 - D / 2 + 6; gz < z0 + D / 2 - 3; gz += 12) { // big laid granite slabs, worn gaps of dirt between, no two the same
      if (Math.abs(gx) < 4 && gz < z0 - D / 2 + 46) continue; // the catapult rail runs over dirt to the lip
      const g = ctx.random() < 0.72; put({ feetPosition: { x: gx + R(-0.6, 0.6), y: -0.04, z: gz + R(-0.6, 0.6) }, rotation: { yaw: R(-4, 4) }, primitive: { kind: "box", width: R(9.6, 11.2), height: 0.06, depth: R(9.6, 11.2) }, material: { ...(g ? GRAN : GRAY), color: g ? ["#9a9a96", "#a4a29c", "#8d8f8e"][Math.floor(ctx.random() * 3)] : ["#6f7276", "#7a7c7e", "#62666a"][Math.floor(ctx.random() * 3)] }, castShadow: false, receiveShadow: true }); }
    for (let i = 0; i < 26; i++) { const sd = ctx.random() < 0.5 ? -1 : 1, r = R(0.4, 1.4); // graystone rocks kicked to the walls and corners, out of the walkway
      put({ feetPosition: { x: sd * R(W / 2 - 6, W / 2 - 2.5), y: -r * 0.35, z: R(z0 - D / 2 + 4, z0 + D / 2 - 4) }, rotation: { yaw: R(0, 360), pitch: R(-20, 20), roll: R(-20, 20) }, primitive: { kind: "dodecahedron", radius: r }, material: GRAY, physics: r > 1 ? "static" : "none", receiveShadow: true }); } }
  put({ feetPosition: { x: 0, y: H, z: z0 }, primitive: { kind: "box", width: W, height: 1, depth: D }, material: HG.rib, physics: "static" });
  for (const sd of [-1, 1]) put({ feetPosition: { x: sd * W / 2, y: 0, z: z0 }, primitive: { kind: "box", width: 1, height: H, depth: D }, material: HG.wall, physics: "static" });
  put({ feetPosition: { x: 0, y: 0, z: z0 + D / 2 }, primitive: { kind: "box", width: W, height: H, depth: 1 }, material: HG.wall, physics: "static" });
  const zl = z0 - D / 2, SW = 16, SH = 18, SL = 70, sx = (W - SW) / 2; // the bay's end: a waist-high lip either side of the launch shaft's mouth (creator 2026-11-29: "the waist high wall open up where the launch shaft would open through")
  for (const sd of [-1, 1]) { put({ feetPosition: { x: sd * (SW / 2 + sx / 2), y: 0, z: zl }, primitive: { kind: "box", width: sx, height: 6, depth: 1 }, material: HG.wall, physics: "static" });
    put({ feetPosition: { x: sd * (SW / 2 + sx / 2), y: 6, z: zl - 0.4 }, primitive: { kind: "box", width: sx, height: H - 6, depth: 0.4 }, material: HG.glass, physics: "static", tags: ["hgwin"] }); // the bay window: space going by
    put({ feetPosition: { x: sd * SW / 4, y: 0, z: zl }, primitive: { kind: "box", width: SW / 2, height: 6, depth: 1.4 }, material: { ...HG.wall, color: "#5a5f66" }, physics: "static", tags: ["hgdoor"], state: { side: sd } }); // the lip's centre: two blast doors that part for the launch
    put({ feetPosition: { x: sd * SW / 4, y: 5.6, z: zl + 0.75 }, primitive: { kind: "box", width: SW / 2, height: 0.35, depth: 0.05 }, material: HG.yellow, castShadow: false, tags: ["hgdoor"], state: { side: sd } }); // hazard band on each door
    put({ feetPosition: { x: sd * (SW / 2 + 0.6), y: 0, z: zl - SL / 2 }, primitive: { kind: "box", width: 1.2, height: SH, depth: SL }, material: HG.wall, physics: "static" }); // the shaft's walls
    for (let i = 0; i < 6; i++) put({ feetPosition: { x: sd * (SW / 2 - 0.05), y: 1.5, z: zl - 6 - i * 11 }, primitive: { kind: "box", width: 0.1, height: 0.5, depth: 4 }, material: HG.lamp, castShadow: false }); } // run lights down both walls
  put({ feetPosition: { x: 0, y: SH, z: zl - SL / 2 }, primitive: { kind: "box", width: SW + 2.4, height: 1, depth: SL }, material: HG.rib, physics: "static" }); // the shaft roof
  put({ feetPosition: { x: 0, y: SH, z: zl }, primitive: { kind: "box", width: SW + 2.4, height: H - SH, depth: 1.2 }, material: HG.wall, physics: "static",
    ui: `<div face="back" width="16m" style="color:#e8b13a;font-family:monospace;font-size:2200px;font-weight:bold;text-align:center;letter-spacing:400px">CAT · 1</div>` }); // the header over the mouth
  put({ feetPosition: { x: 0, y: -1, z: zl - SL / 2 }, primitive: { kind: "box", width: SW, height: 1, depth: SL }, material: { ...HG.deck, texture: "cdn/texture-metal-deck-plate-diamond.png", wrap: "repeat", repeat: [0.25, 0.25] }, physics: "static" });
  put({ feetPosition: { x: 0, y: 0.03, z: zl - SL / 2 }, primitive: { kind: "box", width: 3, height: 0.05, depth: SL }, material: HG.teal, castShadow: false }); // the rail runs on down the shaft
  for (let i = 0; i < 4; i++) put({ feetPosition: { x: 0, y: SH - 1.5, z: zl - 8 - i * 18 }, light: { kind: "point", color: "#ffb456", intensity: 40, distance: 26 } });
  put({ feetPosition: { x: 0, y: 0, z: zl - SL }, primitive: { kind: "box", width: SW, height: SH, depth: 0.3 }, material: { color: "#3ad4ff", emissive: "#3ad4ff", emissiveIntensity: 1.2, transparent: true, opacity: 0.25 }, physics: "static", castShadow: false }); // the shaft's far end: an air curtain, space past it
  put({ feetPosition: { x: 0, y: 6, z: zl - SL - 40 }, fx: { script: HSTARS } });
  for (let i = 0; i < 7; i++) { const z = z0 + D / 2 - 8 - i * 18; // ribs and the work lights hung under them
    for (const sd of [-1, 1]) put({ feetPosition: { x: sd * (W / 2 - 1.5), y: 0, z }, primitive: { kind: "box", width: 2, height: H, depth: 2 }, material: HG.rib });
    put({ feetPosition: { x: 0, y: H - 2, z }, primitive: { kind: "box", width: W, height: 2, depth: 2 }, material: HG.rib });
    put({ feetPosition: { x: 0, y: H - 3.2, z }, primitive: { kind: "box", width: 30, height: 0.4, depth: 1.2 }, material: HG.lamp, castShadow: false });
    for (const lx of [-22, 0, 22]) put({ feetPosition: { x: lx, y: H - 5, z }, light: { kind: "point", color: lx ? "#ffe2b8" : "#ffc98a", intensity: 90, distance: 55 } }); // a working hangar is lit bright, every rib (creator 2026-11-29: "the hangar is kinda dark")
    for (const sd of [-1, 1]) put({ feetPosition: { x: sd * (W / 2 - 2.6), y: 10, z }, primitive: { kind: "box", width: 0.3, height: 6, depth: 0.8 }, material: HG.lamp, castShadow: false, light: { kind: "point", color: "#ffd9a8", intensity: 30, distance: 30 } }); } // wall lamps wash the gantries
  put({ feetPosition: { x: 0, y: 12, z: z0 }, light: { kind: "hemisphere", color: "#ffe9cc", groundColor: "#3a3f4a", intensity: 1.1 } }); // fill: no black corners on the deck
  put({ feetPosition: { x: 0, y: 12, z: z0 }, light: { kind: "ambient", color: "#c8d4e8", intensity: 0.5 } });
  for (let i = 0; i < 4; i++) for (const sd of [-1, 1]) { const z = z0 + D / 2 - 18 - i * 22, x = sd * (W / 2 - 9); // mech gantries along both walls, one rack a fit-out bay
    for (const dz of [-6, 6]) put({ feetPosition: { x, y: 0, z: z + dz }, primitive: { kind: "box", width: 1.2, height: 22, depth: 1.2 }, material: HG.yellow });
    for (const y of [8, 15, 21]) put({ feetPosition: { x, y, z }, primitive: { kind: "box", width: 3.2, height: 0.6, depth: 13 }, material: HG.yellow, physics: "static" });
    put({ feetPosition: { x: x - sd * 2, y: 0.02, z }, primitive: { kind: "box", width: 10, height: 0.04, depth: 14 }, material: { color: "#e8b13a", emissive: "#a06a10", emissiveIntensity: 0.4 }, castShadow: false });
    put({ feetPosition: { x: x - sd * 6, y: 0, z: z + 8 }, primitive: { kind: "box", width: 3, height: 3, depth: 3 }, material: { color: "#55606c", roughness: 0.8 }, physics: "static" }); }
  const term = (x, z, yaw, title, sub, col) => put({ feetPosition: { x, y: 0, z }, rotation: { yaw }, primitive: { kind: "box", width: 6, height: 4, depth: 1.2 }, material: HG.rib, physics: "static",
    ui: `<div face="front" width="5.6m" style="background:#0b1620;color:${col};font-family:monospace;padding:120px;text-align:center"><div style="font-size:720px;font-weight:bold">${title}</div><div style="font-size:380px;opacity:.8">${sub}</div></div>` });
  term(-14, -6, 20, "MECH WORKS", "repair money buys upgrades", "#ffcf8a"); term(14, -6, -20, "PILOT SIM", "pilot points train your pilot", "#7fe8ff");
  put({ feetPosition: { x: 0, y: 0.03, z: z0 - D / 2 + 22 }, primitive: { kind: "box", width: 3, height: 0.05, depth: 44 }, material: HG.teal, castShadow: false }); // the catapult rail, on to the lip
  put({ feetPosition: { x: 0, y: 0.06, z: -48 }, primitive: { kind: "cylinder", radiusTop: 6, radiusBottom: 6, height: 0.1 }, material: { color: "#3cff7a", emissive: "#1fd45a", emissiveIntensity: 2 }, castShadow: false,
    ui: `<div face="top" width="10m" style="color:#0b2a14;font-family:monospace;font-size:1500px;font-weight:bold;text-align:center">LAUNCH</div>` });
  put({ feetPosition: { x: 0, y: 3, z: -48 }, light: { kind: "point", color: "#5aff9a", intensity: 2, distance: 24 } });
  put({ feetPosition: { x: 0, y: 6, z: 0 }, audio: { clip: "cdn/moodboard-realistic-gritty/sfx-starship-hangar-engine-hum-loop.mp3", loop: true, gain: 0.18, spatial: false } });
  const V = s.arcVoy ?? {};
  s.arc = { ...run, phase: "hangar", at: now, hangarNext: next, hangarTo: NAME[LADDER[next.idx]?.planet] ?? "", warpN: (run.warpN ?? 0) + 1, news: [] };
  for (const p of ctx.place.players) if (p.state) { p.state.arcWarp = { x: (ctx.random() - 0.5) * 8, y: 1, z: 8, n: s.arc.warpN }; if (p.state.frame && !p.state.storyTrain) p.state.storyTrain = { day: (V.totalDay ?? 1) - 1, at: now }; }
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warp-whoosh.mp3", position: { x: 0, y: 2, z: 8 } });
  clog(ctx, `ABOARD THE SKS ARCADIA · in flight to ${NAME[LADDER[next.idx]?.planet] ?? "the next fight"} · train, upgrade, then walk onto LAUNCH`, "#ffcf8a");
}
// AAR counters the sim adds (retreats, caches, contacts, repairs) go through a flat running count the pilot's own player-gun.js folds into its report: a write into the nested report was lost under the pilot's own writes (Savi 11-30, tester: a hail answered, CONTACTS read 0)
function aarBump(p, k) { if (!p?.state) return; const I = p.state.aarInc ?? {}; p.state.aarInc = { ...I, [k]: (I[k] ?? 0) + 1 }; }
const HG_RADIO = [[0, "cdn/moodboard-realistic-gritty/sfx-walkie-talkie-squelch-click.mp3"], [650, "cdn/moodboard-realistic-gritty/sfx-ship-radio-open-channel-beep.mp3"], [700, "cdn/moodboard-realistic-gritty/sfx-radio-static-burst-crackle.mp3"], [1700, "cdn/moodboard-scifi-neon/sfx-incoming-transmission-chirp.mp3"]]; // leaving a stage for the hangar: squelch, open channel and static, old chirp (creator 2026-11-29). gaps my picks
function hangarRadio(ctx, run) { const n = run.radioN ?? 0; if (n >= HG_RADIO.length || ctx.now() - run.at < HG_RADIO[n][0]) return;
  run.radioN = n + 1; for (const p of ctx.place.players) ctx.emit("playSound", { clip: HG_RADIO[n][1], position: p.feetPosition, volume: 0.9, refDistance: 50, maxDistance: 500 }, { audience: { player: p.id } }); }
function hangarTick(ctx, run, players) {
  hangarRadio(ctx, run);
  { const key = String(run.at ?? run.idx); for (const p of players) if (p.state.frame && !p.state.dead && p.state.hgSeen !== key) { p.state.hgSeen = key; if (!p.state.storyTrain) p.state.storyTrain = { day: Math.max(0, (ctx.place.state.arcVoy?.totalDay ?? 1) - 1), at: ctx.now() }; p.state.hgLaunch = null; } } // every arrival aboard opens the hangar MENU first, CONTINUE included; closing it leaves you to walk (creator 2026-12-10: "it is supposed to be more menu like")
  for (const p of players) { const free = !!p.state.storyTrain; if (!!p.state.arcFree !== free) p.state.arcFree = free; }
  const pilots = players.filter((p) => p.state.frame && !p.state.dead), onPad = pilots.find((p) => p.state.hgGo || (Math.hypot(p.feetPosition.x, p.feetPosition.z + 48) < 6.5 && p.feetPosition.y < 4)); // hgGo: the hangar menu's CONTINUE TO LAUNCH played its catapult (creator 2026-11-29)
  for (const p of pilots) { const f = p.feetPosition, near = [-14, 14].some((x) => Math.hypot(f.x - x, f.z + 2) < 5); // MECH WORKS / PILOT SIM terminals reopen the training board
    if (near && !p.state.hgNear && !p.state.storyTrain) p.state.storyTrain = { day: (ctx.place.state.arcVoy?.totalDay ?? 1) - 1, at: ctx.now() };
    if (!!p.state.hgNear !== near) p.state.hgNear = near; }
  if (!onPad) return; // only the catapult launches: closing the board leaves you aboard to walk (Savi 2026-11-29)
  for (const p of players) if (p.state.storyTrain) p.state.storyTrain = null;
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", position: { x: 0, y: 2, z: -48 }, volume: 0.9 });
  const N = run.hangarNext ?? { idx: run.idx + 1 }; clog(ctx, "CATAPULT LAUNCH · SKS ARCADIA", "#3cff7a");
  if (run.warrant) return warrantStage(ctx, !!run.arrest, run.rolls); // a mid-mission hangar trip relaunches into the warrant/arrest at its landing (tester 2026-12-07: it dropped the pilot at 0,0,6 on the B9 floor)
  return N.voyage ? stage(ctx, N.idx, false, undefined, true) : stage(ctx, N.idx);
}

// OPEN SPACE's D4 thruster pods (creator 2026-11-27): VOTOMS ball thrusters, cut as four-sided dice, on both hips
const D4MAT = { color: "#c9ccd4", metalness: 0.7, roughness: 0.35 }, D4RIM = { color: "#2a2f3a", metalness: 0.5, roughness: 0.5 };
function d4Pods(w, h) { const r = Math.max(0.75, w * 0.24);
  return [-1, 1].map((sd) => ({ id: "d4" + (sd < 0 ? "l" : "r"), feetPosition: { x: sd * (w * 0.42 + r * 0.6), y: h * 0.45, z: r * 0.4 }, rotation: { yaw: 45 * sd, pitch: 35, roll: 0 }, primitive: { kind: "tetrahedron", radius: r }, material: D4MAT, castShadow: false,
    children: [{ id: "nz", feetPosition: { x: 0, y: -r * 0.5, z: 0 }, primitive: { kind: "cylinder", radiusTop: r * 0.22, radiusBottom: r * 0.35, height: r * 0.4 }, material: D4RIM, castShadow: false }],
    fx: { script: "fx\npop jet rate=?mobile:12|24 on=point() life=.15..0.25 v=<0,-1,0>*(5..8)+sdir() size=.25..0.45 sz=$size*(1>.2) col=hdr(1.2,2.6,4)>hdr(.4,.8,2) a=.9>0 r=sprite(soft-disc,add)" } })); }
function podPlayers(ctx, run) { // JunkDog's own pods (creator 2026-11-28): only a JunkDog with SPACE MODE on keeps them; any other pilot's are cleared
  for (const q of ctx.query({ tags: ["d4pod"] })) { const p = ctx.place.players.find((pp) => pp.id === q.state?.owner); if (!p || p.state?.frame !== "junk" || !p.state?.spaceMode) ctx.destroy(q.id); } }
const D4_IDLE_SIM = "fx\npop glow n=1 at=point() size=.5 col=<.3,.8,1.6> a=.6 sz=$size*flick(3,.2) r=sprite(soft-disc,add)";

// ---- CAPITAL SHIP (creator 2026-11-27): Saturn and Jupiter, on the story training stop. Hull first, then the interior to the reactor, then the 2D escape
function ppCard(ctx, run, players) { // PILOT POINTS at the intermission teleport: shot downs, mech HP, Arcadia HP; a result card with a random Arcadia interior (creator 2026-11-27)
  const P = AR.story?.pp ?? {}, shots = P.shots ?? [], ship = ctx.query({ tags: ["arcship"] })[0], shipPct = ship && ship.state?.maxHp ? Math.max(0, Math.min(1, ship.state.hp / ship.state.maxHp)) : 1;
  for (const p of players) { const st = p.state; if (!st?.frame) continue; const S = st.aarStages ?? st.aar?.stages ?? [], cur = S[S.length - 1], prev = S[S.length - 2];
    const sum = (k) => Object.values(k ?? {}).reduce((x, y) => x + y, 0), kills = cur?.dk ? sum(cur.dk) : Math.max(0, sum(cur?.kills) - sum(prev?.kills)), mechPct = st.dead ? 0 : Math.max(0, Math.min(1, (st.hp ?? 0) / (st.maxHp || 1)));
    const parts = { kills: st.ppKill ?? 0, mech: Math.round(mechPct * (P.mechHp ?? 10)), ship: Math.round(shipPct * (P.shipHp ?? 10)), planet: run.planetEnd && !run.capital ? (P.planetBonus ?? 15) : 0 }, pp = parts.kills + parts.mech + parts.ship + parts.planet;
    if (run.story) st.storyPP = (st.storyPP ?? 0) + pp - parts.kills; st.ppKill = 0; // kill PP already paid at each kill (creator 2026-11-28)
    const row = { at: ctx.now(), day: ctx.place.state.arcVoy?.totalDay ?? null, idx: run.idx, planet: run.planetName, label: run.label, cap: run.capital ?? null, kills, mechPct: Math.round(mechPct * 100), shipPct: Math.round(shipPct * 100), parts, pp, total: st.storyPP ?? 0, planetEnd: !!run.planetEnd && !run.capital, shot: shots.length ? Math.floor(ctx.random() * shots.length) : 0, story: !!run.story };
    st.ppCard = row; st.ppLog = [...(st.ppLog ?? []), row].slice(-200);
    clog(ctx, `INTERMISSION · +${pp} PILOT POINTS`, "#ffd84a", p.id); }
}
function capitalStage(ctx, run, type) {
  ctx.place.state.arc = { ...run, type }; stage(ctx, run.idx, true, run.diff, run.voyage);
  const a = ctx.place.state.arc; a.capital = type === "capital-hull" ? "hull" : "core"; a.last = false;
  const wk = AR.story?.capital?.weak?.[run.planet]; if (wk) a.news.push(`a lighter ship · its crew is weaker (x${wk})`); // foes scale in mech() (creator 2026-11-27: Mars and Uranus)
  a.news.unshift(type === "capital-hull" ? `CAPITAL SHIP · ${NAME[run.planet]} · land on the hull and fight to the breach` : "BREACHED · inside the capital ship · fight to the reactor");
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-capital-ship-arrives-engine-rumble.mp3", position: { x: 0, y: 6, z: 0 }, volume: 0.9, maxDistance: 400 });
}
function engineRoom(put, ctx, p, S, H, D) { // roofed deck: two turbine drums on the closed walls, glowing intakes, a pipe run overhead, steam
  const h = S / 2, DARK = { color: "#1c1418", roughness: 0.8, metalness: 0.6 }, STEEL = { color: "#55484c", roughness: 0.45, metalness: 0.85 }, HOT = { color: "#3a0c08", emissive: "#ff5a1a", emissiveIntensity: 2.2 };
  put({ feetPosition: { x: p.x, y: H, z: p.z }, primitive: { kind: "box", width: S + 2, height: 1.5, depth: S + 2 }, material: DARK, physics: "static", castShadow: false });
  for (const [side, open] of [["e", D.e], ["w", D.w], ["n", D.n], ["s", D.s]]) {
    if (open) continue; const ew = side === "e" || side === "w", sg = side === "e" || side === "s" ? 1 : -1, len = S - 14;
    const at = ew ? { x: p.x + sg * (h - 5), z: p.z } : { x: p.x, z: p.z + sg * (h - 5) };
    put({ feetPosition: { x: at.x, y: 4.5, z: at.z }, pivot: "center", rotation: ew ? { pitch: 90 } : { roll: 90 }, primitive: { kind: "cylinder", radiusTop: 3.6, radiusBottom: 3.6, height: len, radialSegments: 20 }, material: STEEL, physics: "static", castShadow: true });
    for (let q = -2; q <= 2; q++) { const o = q * len / 5; put({ feetPosition: ew ? { x: at.x, y: 4.5, z: at.z + o } : { x: at.x + o, y: 4.5, z: at.z }, pivot: "center", rotation: ew ? { pitch: 90 } : { roll: 90 }, primitive: { kind: "cylinder", radiusTop: 3.9, radiusBottom: 3.9, height: 0.8, radialSegments: 20 }, material: q === 0 ? HOT : DARK }); }
    put({ feetPosition: { x: at.x, y: 4.5, z: at.z }, light: { kind: "point", color: "#ff6a2a", intensity: 4, distance: 30 }, audio: { clip: "cdn/moodboard-scifi-neon/sfx-starship-engine-room-low-hum-loop.mp3", gain: 0.25, loop: true, spatial: true, maxDistance: 60 } });
  }
  for (const o of [-h / 3, h / 3]) for (const ax of [0, 1]) put({ feetPosition: ax ? { x: p.x + o, y: H - 2.5, z: p.z } : { x: p.x, y: H - 3.6, z: p.z + o }, pivot: "center", rotation: ax ? { pitch: 90 } : { roll: 90 }, primitive: { kind: "cylinder", radiusTop: 0.7, radiusBottom: 0.7, height: S - 4, radialSegments: 10 }, material: STEEL });
  put({ feetPosition: { x: p.x + (ctx.random() - 0.5) * h, y: H - 3, z: p.z + (ctx.random() - 0.5) * h }, fx: { script: "fx\npop steam rate=?mobile:3|7 on=disc(.6) life=1.5..2.5 v=up(-1.5..-0.8)+sdir()*.6 size=.8..1.4 acc=buoy(.4)+drag(1) sz=$size*(.6>2.4) col=<.8,.7,.68> a=0>.25:.3>.7:.15>0 r=sprite(smoke-puff,alpha)" } });
}
function reactor(ctx, at) { // the core: a red column the gate sits in
  ctx.spawn({ tags: ["arcstage"], feetPosition: { x: at.x, y: 0, z: at.z - 14 }, primitive: { kind: "cylinder", radiusTop: 5, radiusBottom: 6, height: 26, radialSegments: 16 }, material: { color: "#401010", emissive: "#ff3a1a", emissiveIntensity: 2.4, metalness: 0.6, roughness: 0.3 }, physics: "static",
    light: { kind: "point", color: "#ff4a20", intensity: 12, distance: 70 },
    fx: { script: "fx\npop arcs rate=?mobile:4|10 on=sphere(6).c(13) life=.15..0.3 size=.4 col=hdr(5,1.6,.6) a=1>0 r=sprite(ember,add,axis,8,0,axis=<0,1,0>)\npop sparks rate=?mobile:10|30 on=disc(6) life=.6..1.2 v=up(3..8)+sdir()*2 size=.08..0.16 acc=grav()*.5 col=hdr(4,1.8,.4) a=1>0 r=sprite(ember,add,velocity,.03)" } });
}

// LEGION's body (creator #61574): its fused limbs seal the core; the core broken, the rest tears free for the Moon
function legionTick(ctx, run) {
  const L = run.legion, b = ctx.getObject(L.id), alive = (id) => { const o = ctx.getObject(id); return o && o.tags?.includes("enemy") && !o.state.dead && (o.state.hp ?? 1) > 0; }; // a limb's leftover wreck (no enemy tag) never holds the core shut (Savi 11-29: one did, and sealed it for good)
  const live = L.limbs.filter(alive).length;
  if (!b || b.state.dead || (b.state.hp ?? 1) <= 0) { run.legion = null; clog(ctx, "LEGION'S CORE CRACKS · what's left of it tears free and falls back toward the Moon", "#7dff5a"); ctx.emit("shockwave", { position: b?.feetPosition ?? { x: 0, y: 0, z: 0 }, speed: 40, thickness: 3, intensity: 1 }, { audience: { place: "arcade" } }); return; }
  if (live > 0) { const floor = Math.round((b.state.maxHp ?? 0) * 0.7); if ((b.state.hp ?? 0) < floor) b.state.hp = floor; }
  else if (!L.open) { L.open = true; clog(ctx, "LEGION'S LIMBS ARE DOWN · the core is open: pour it on", "#ffd04a"); ctx.emit("screenFlash", { color: "#7dff5a", duration: 0.3, intensity: 0.6 }, { audience: { place: "arcade" } }); }
}

// the allies still flying when the journey ends (creator 2026-12-01: "each ally that didn't get shot down" says goodbye on the ending)
function alliesLeft(ctx) { const out = []; for (const a of ctx.query({ tags: ["arcally"] })) { const st = a.state ?? {}; if (st.gone || (st.hp ?? 1) <= 0) continue; const n = String(st.label ?? st.name ?? st.boss ?? st.kind ?? "ally"); if (!out.includes(n)) out.push(n); if (out.length >= 24) break; } return out; }
// PROF-TEMP: per-function timing of a stage roll (Savi 2026-12-02 profiling the stage-start spike)
let PROF = null;
const timed = (name, f) => function (...a) { if (!PROF) return f.apply(this, a); const t = nowMs(), r = f.apply(this, a), d = nowMs() - t, P = PROF[name] ?? (PROF[name] = [0, 0]); P[0] += d; P[1]++; return r; };
sweep = timed("sweep", sweep); build = timed("build", build); hexCity = timed("hexCity", hexCity); stageSky = timed("stageSky", stageSky); layout = timed("layout", layout); architect = timed("architect", architect); cover = timed("cover", cover); planetProps = timed("planetProps", planetProps); mechPart = timed("mechPart", mechPart); mechYard = timed("mechYard", mechYard); ringMash = timed("ringMash", ringMash); ringBlocks = timed("ringBlocks", ringBlocks); greenhouse = timed("greenhouse", greenhouse); plutoTop = timed("plutoTop", plutoTop); populate = timed("populate", populate); placeGods = timed("placeGods", placeGods); sunGods = timed("sunGods", sunGods); sunForces = timed("sunForces", sunForces); mech = timed("mech", mech); allyMech = timed("allyMech", allyMech); spot = timed("spot", spot); rollType = timed("rollType", rollType); contact = timed("contact", contact); coreDress = timed("coreDress", coreDress); populateCore = timed("populateCore", populateCore); foeBoost = timed("foeBoost", foeBoost); engineRoom = timed("engineRoom", engineRoom); reactor = timed("reactor", reactor); logRun = timed("logRun", logRun); stage = timed("stage", stage); hangarStage = timed("hangarStage", hangarStage); modeStage = timed("modeStage", modeStage); storyNext = timed("storyNext", storyNext);

// THE FLOOR HATCHES (creator 2026-12-07): ground floor and B2 each keep a sealed iris at the crossing nearest the ark's heart. Every foe on that floor
// down, it opens green with a klaxon; stand on it and you drop to the next floor, onto the stairs down (B2: the wall ramp's head; B3: the spiral's head). Sizes and spots Savi's picks
const ARKH = { r: 11, apron: { x: 30, z: 42 } };
function arkHatches(ctx, s, run, players, now, foes) {
  const Ys = run.arkYs; if (!run.arkHatch) { run.arkHatch = [];
    for (let f = 0; f < 3; f++) { const band = run.rooms.filter((r) => r.y >= Ys[f] - 2 && r.y < (f ? Ys[f - 1] - 2 : Ys[f] + 130)); /* each floor's own crossings only: B3's band stops under B2 */ if (!band.length) continue;
      const c = band.reduce((a, r) => Math.hypot(r.x - ARKH.apron.x, r.z - ARKH.apron.z) < Math.hypot(a.x - ARKH.apron.x, a.z - ARKH.apron.z) ? r : a);
      const id = ctx.spawn({ tags: ["arcstage", "arkhatch"], feetPosition: { x: c.x, y: c.y + 0.05, z: c.z }, primitive: { kind: "cylinder", radiusTop: ARKH.r, radiusBottom: ARKH.r, height: 0.3, radialSegments: 6 }, material: { color: "#2a1414", emissive: "#ff2a10", emissiveIntensity: 1.4, metalness: 0.7, roughness: 0.4 }, receiveShadow: true,
        children: [{ feetPosition: { x: 0, y: 0.32, z: 0 }, primitive: { kind: "torus", radius: ARKH.r - 0.6, tube: 0.5, radialSegments: 6, tubularSegments: 6 }, rotation: { pitch: 90 }, material: { color: "#ff3a2a", emissive: "#ff3a2a", emissiveIntensity: 3 } }],
        state: { f } });
      const to = f === 0 ? { x: run.ramps?.[1]?.top?.x ?? (ARKH.apron.x - 660), y: Ys[1] + 14, z: (run.ramps?.[1]?.top?.z ?? (ARKH.apron.z - 300)) - 20 } : f === 1 ? { x: ARKH.apron.x + 15, y: Ys[2] + 14, z: ARKH.apron.z - 54 } : { x: ARKH.apron.x + 100, y: (run.helix?.y ?? 300) + 14, z: ARKH.apron.z + 10 };
      run.arkHatch.push({ id, f, x: c.x, y: c.y, z: c.z, to, open: false }); }
    s.arc = { ...run }; return; }
  if (now - (run.hatchAt ?? 0) < 1000) return; run.hatchAt = now; let dirty = false;
  let floors;

  for (const h of run.arkHatch) {
    if (!h.open) { const lo = Ys[h.f] - 5, hi = h.f === 0 ? Ys[0] + 400 : Ys[h.f - 1] - 5;
      floors ??= foes.filter(e=>{const t=e.state;return !t.dead && (t.hp??1)>0 && !t.neutral && !t.ally && t.faction!=='sks' && !/^ceo_/.test(t.kind??'');}).map(e=>e.feetPosition.y);
      const left=floors.some(y=>y>lo && y<hi)?1:0;
      if (left === 0) { s.coverEpoch=now; h.open = true; dirty = true; const o = ctx.getObject(h.id);
        if (o) { o.material = { color: "#020404", emissive: "#3cff7a", emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.9 }; const ring = ctx.getObject(h.id + "/" + (o.children?.[0]?.id?.split("/").pop() ?? "")); if (ring) ring.material = { color: "#3cff7a", emissive: "#3cff7a", emissiveIntensity: 4 }; }
        clog(ctx, `${["GROUND FLOOR", "B2", "B3"][h.f]} CLEAR · THE HATCH OPENS · drop through to ${["B2", "B3", "B4 · THE HEX CITY"][h.f]}`, "#3cff7a");
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-klaxon-hatch-iris-open.mp3", position: { x: h.x, y: h.y + 2, z: h.z }, volume: 1, maxDistance: 400 });
        ctx.emit("fx", { position: { x: h.x, y: h.y + 0.5, z: h.z }, script: `fx\npop steam burst=40 on=disc(${ARKH.r}) life=1..2 v=up(3..6) size=1..2 acc=buoy(.5)+drag(1) col=<.6,.9,.7> a=0>.4:.3>0 sz=$size*(1>3) r=sprite(smoke-puff,alpha)` }); } continue; }
    for (const p of players) { const f = p.feetPosition; if (Math.hypot(f.x - h.x, f.z - h.z) < ARKH.r - 1 && Math.abs(f.y - h.y) < 4) { p.feetPosition = { ...h.to }; p.velocity = { x: 0, y: -4, z: 0 };
      ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-wind-rush-falling-whoosh.mp3", position: { ...h.to }, volume: 0.8 }); } }
  }
  if (dirty) s.arc = { ...run };
}
