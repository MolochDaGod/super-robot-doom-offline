import PSPR from "./data/psprites.yml";
// The gallery (creator 2026-11-19): every mech's card art full size, zoomable, no schematic lines. One list for input and UI.
import FRAMES from "./data/frames.yml";
import ARC from "./data/arcade.yml";
import TUT from "./data/tutorial.yml";
import ENEMIES from "./data/enemies.yml";
import WIND from "./data/windup.yml";
import { sizeChartUrl } from "./size-chart.js";
const ORDER = ["junk", "beetle", "real", "gate", "aura", "solara", "hiker", "djinn", "emp", "sun", "gato"]; // the hangar's order
const NO_BASE = ["gate", "gato"]; // GatoRobo too: no base card, its Lion card stands for mode 1 (creator 2026-12-09)
const PREFIX = { gato: "GATOROBO" }; // its three cards read GATOROBO LION / TIGER / SABERTOOTH (creator 2026-12-09) // the all-black Gate Robot card left the gallery (creator 2026-11-20); its Gate 1/2/3 cards stay
export const MARQUEE = "/cdn/value.a5b69bea43d544ddea15e824319d123c4549036eea07cdfe1493ba440f9c65df.png"; // v21 beetlebird with TenSeiGa bell sword per card (creator 2026-12-09); v18 5a95e4a0 solid cel layers, beetlebird near camera (creator 2026-12-09); v17 480b2059 clean full repaint (creator 2026-12-09 "finish updating the banner"); v15 63037162; v13 solid hawk; v12 (creator 2026-12-09 "i trust your judgement"): off the aura knight fix acd071, beetlebird behind EMP V, mechanical grunts
export const BOX = "/cdn/value.f48ea4b9cdf3eacaa0a090232e382b2ca765379fbe054308b29192b4609a4d39.png";
// smallest to largest by eye height (creator 2026-11-20), beetlebird ahead of junkdog as asked; the three gates stay together 1, 2, 3 (creator 2026-11-20)
const BY_SIZE = ["gato:1", "gato:3", "gato:2", "beetle:1", "junk:1", /* GatoRobo's three side by side: Lion, Tiger, SaberTooth (creator 2026-12-09) */ "real:1", "aura:1", "solara:1", "hiker:1", "gate:1", "gate:2", "gate:3", "djinn:1", "sun:1", "emp:1"];
// Cards depend only on imported art tables. No player or progress belongs here.
let catalogue;
export function galleryItems() {
  if(catalogue) return catalogue;
  const all = [];
  for (const k of Object.keys(FRAMES)) {
    const F = FRAMES[k]; if (!F?.card) continue;
    if (!NO_BASE.includes(k)) all.push({ name: F.name, card: F.card, frame: k, mode: 1 });
    for (const [mk, m] of Object.entries(F.modes ?? {})) if (m?.card) all.push({ name: PREFIX[k] ? `${PREFIX[k]} ${m.name}` : m.name, card: m.card, frame: k, mode: Number(mk) || 1 });
  }
  const rank = (it) => { const i = BY_SIZE.indexOf(`${it.frame}:${it.mode}`); return i < 0 ? 99 : i; };
  const out = all.map((it, i) => [it, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0]);
  out.push({ name: "SUPER ROBOT DOOM · BOX ART", card: BOX });
  out.push({ name: "SIZE & SPEED CHART", card: sizeChartUrl(), chart: true }); // every mech side by side, from lib/data/sizes.yml (creator 2026-12-08)
  out.push({ name: "SUPER ROBOT DOOM · MARQUEE", card: MARQUEE }); // the cabinet's marquee: the roster firing on a heap of T.h.R.E.A.T. wrecks (creator 2026-12-04)
  for (const sh of SHIPS) out.push(sh); // the three SKS Arcadias, one per difficulty (creator 2026-11-22)
  for (const c of CREW) out.push(c); // the pilots off duty (creator 2026-11-27)
  for (const a of artItems()) out.push(a);
  for (const w of weaponItems()) out.push(w); // the armory: every weapon, swing and pose, captioned; Y shows the mech in 3D with ANIMATE (creator 2026-12-09)
  const foes=foeItems();
  for (const f of foes) if (!f.home) out.push(f);
  const route=['neptune','uranus','saturn','jupiter','mars','earth','moon','venus','mercury','sun','pluto'];
  for (const f of foes.filter(f=>f.home).sort((a,b)=>route.indexOf(a.home)-route.indexOf(b.home))) out.push(f); // every foe and its attacks (creator 2026-12-03)
  out.push(CINE); // the ending cinematic, with a player (creator 2026-11-26)
  catalogue=out;return catalogue;
}
export const SHIPS = [
  { name: "SKS ARCADIA · SUPER ROBOT SHIP (EASY)", card: "/cdn/value.e9d524004e307a976e080148674bb484388496218901435c85ba8d904eedddbe.png", ship: "island", note: "a flying island in a near-indestructible bubble, powered by enslaved psychics" },
  { name: "SKS ARCADIA · MEDIUM ROBOT SHIP (MEDIUM)", card: "/cdn/value.e98e8410b75465b2d5d796f56c980378538b64a5edc2e84104ec8b82686357ec.png", ship: "islandship", note: "a ship made of island, able to take a capital ship; volunteer blue psychics" },
  { name: "SKS ARCADIA · REAL ROBOT SHIP (HARD)", card: "/cdn/value.6d720bf8feed9d5166e6c44d0bf346fbcf434d3e9a2ce57f7ade74d7a8a68596.png", ship: "frigate", note: "a cramped mars-surplus frigate: weakest guns and shields, toughest armor" } ];
export const CREW = [ // scene cards of the pilots together (creator 2026-11-27)
  { name: "OFF DUTY · THE ARCADIA MESS HALL", card: "/cdn/value.fcdfae80240aa60b3cb3110f885e9cba8f83184544389c09bc9ae9e889aa8798.png", crew: true },
  { name: "OFF DUTY · HANGAR CART RACE", card: "/cdn/value.4031d30c5bbc55e7d4396173e3513fed0cc5b57120abb421592f89cceb87d32c.png", crew: true },
  { name: "OFF DUTY · COIN TOSS IN THE HANGAR", card: "/cdn/value.03f5562f4093ab206c313c1a87c60b505b96c539610974922b42432b2bcfa60d.png", crew: true },
  { name: "BRIEFING · THE SHERIFF'S STAR MAP", card: "/cdn/value.a122281bd295fd2c0f2f418b692a802909af6421024e6c73bc255626dc1fed92.png", crew: true },
  { name: "THE MASSIVE HEAL · THE SOLAR SYSTEM LIGHTS UP", card: "/cdn/value.34cc16f663b389f1cf0987d4976f0927d183ec4150b8adab83c8717d3113ecd1.png", crew: true } ]; // creator 2026-11-26: map the healing spell lighting up the system
export const CINE = { name: "ENDING CINEMATIC · THE MASSIVE HEAL", card: "/cdn/value.2ff5ff14f721e99e7c0b4188d454ee66b6502d924ae64166503ae56cc6ac5dea.png", cine: true };
export const ZOOMS = [1, 2, 3.2]; // fit, 2x, 3.2x: my picks
// the 3D stand (creator 2026-11-19): each mech's model on a pedestal, its pilot tiny on the ground before it.
// a pilot is listed here once the creator names them; the rest stand alone until then
export const PILOTS = {
  "gate:1": { card: "/cdn/value.a6e3bd7b15c80f6f30e17c0255773d8c5173ba507a6439d49e25d5f9ff5f64b3.png", figure: "coinshot", name: "AZUA WROBAJ · COIN SHOT", note: "laundromat owner and superhero, slight of build" },
  "gate:2": { card: "/cdn/value.39cb0782226ae9af5d17aaf0d34b518f0b71a082177ed98222d6c906356b05af.png", figure: "elf", name: "CHIRICO VARTHALON", note: "elf samurai in mountain plate, two swords and a bow" },
  "gate:3": { card: "/cdn/value.ee0a1d64685f866deaff9c5039afd8cdef1adb9cfa7f05fb592f107e70693509.png", figure: "gnome", name: "POSHMENT TELL", note: "gnome in full plate, halberd and bow" },
  beetle: { card: "/cdn/value.a19ad6de82f833cc19add1be02539890292b76b00b77423c98d97cbd44bcf6b2.png", figure: "birdman", name: "BEETLEBIRDMAN", note: "the man himself: long beard, teal cap, Alpenflage hood, flag strap, fist up" },
  junk: { card: "/cdn/value.b28ffd9eb5ae423d8bdb5bec9e730cca63388fbc5ffb7ef4503656bdc623d8dd.png", figure: "jockey", name: "KAJUNE MIZUKI · 水木華寿音", note: "jockey from a family of Iga, Japan; tiny, black bob" },
  gato: { card: "/cdn/value.ddd5ddfe183cda4316bfa4aff67bdfb5caf0d758d7dfa55bca176804496414da.png", figure: "jockey", name: "KAJUNE MIZUKI · 水木華寿音", note: "GatoRobo’s jockey from Iga, Japan. Off the flight deck, Kajune keeps her blue headphones on and her pack tuned to Arcadia Radio." },
  real: { card: "/cdn/value.d792c06730852987c87c7ba65d0b35240bfa36bd6717c89770e218e9e0995967.png", figure: "grunt", name: "SKS TROOPER", note: "a random star knight security grunt: armored helmet, handgun" },
  aura: { card: "/cdn/value.af46280ccf28612f960602627d3a615f8c2483b721139c01b222422f8b36cea7.png", figure: "aurapilot", name: "AURA KNIGHT PILOT", note: "aura knight look: white pilot suit, blue armor, sword" },
  djinn: { card: "/cdn/value.f1f937e8309a955996a6a15f10305d3ecb5282b6ae709696b5418190f9b7fa4b.png", figure: "djinnman", name: "MASS", note: "a normal guy in black kevlar, black helmet, uzi in hand" },
  sun: { card: "/cdn/value.b8311aa41b14b408d5a413caf53abc0ed25135be99d31d8918173c59b7a5e1bb.png", figure: "sunman", name: "LUTE WOLF XIII", note: "open pink blazer, red tie, blue shirt, khakis, walther p38 in hand" },
  emp: { card: "/cdn/value.6096b88c0ad7c7a7acafb1c2469c85ae4b6d0ec025dd9af5698a93c710ca7f6f.png", figure: "empLead", crew: ["empRival", "empLead", "empBig", "empNinja", "empKid"], name: "EMP V CREW", note: "five pilots in the old combining-team spirit: two athletes, a ninja girl, a tiny genius, a big guy" },
  hiker: { card: "/cdn/value.0df130fb8599b73f252bc562fbac5a5388922dea86415b95acb748f052b6ea19.png", figure: "grunt", name: "HIKER ATLANTA", note: "SKS Arcadia crew · Neptunian space sheriff born on Pluto, the Ace's support gun; knows what the big bad evil guys are really up to" }, // (creator 2026-11-26) stands in the grunt figure until he has his own
  solara: { card: "/cdn/value.88c7470f6ea40eddb1ded8fd66e15695e82797e6f911114ecad9927e62949fa6.png", figure: "elf", name: "SOLARA NUIT", note: "Elven Moon Cleric, Shrine-carrier of Selene: green hooded robe over white armor, blonde braids, a crescent circlet, a moonstone shrine lantern at her hip. Her mech was built in her image, made to run on her moon energies best" },
  mimi: { card: "/cdn/value.a4ff78c6ec3a50a0d46efdb1069ebdbf27008ec7f85586e75465be98b350b4e5.png", figure: "mimi", name: "MIMI CARR", note: "a mimic, chest armored, wrench in hand, chattering high-pitched nonsense" } };
export const pilotOf = (it) => PILOTS[`${it.frame}:${it.mode}`] ?? PILOTS[it.frame];

// THE MASTER ART LIST (creator 2026-11-30: "if the one in gallery is changed, the rest have the changes take effect from gallery").
// Every anime frame the game shows is read from ONE entry: the HUD reads FACES here; intermission shots, alien contacts and
// training cards are read by the game AND this gallery from their own data rows, so a change to that row moves both.
export const FACES = {
  calm: {"solara": "/cdn/value.5056a9bccea4e7a38ec5c08657ffeb8cbeefc6ad005e758d10a0cd8c59b90f17.png",  sun: "/cdn/value.fadfafc976cad6e142567d9bdbccc8516f3c0575acfce78d73662b9bd21ca114.png", "hiker": "/cdn/value.e6b22df4f265cd754fc09403010c3389993f78ddad7b4148641569aa03b08b88.png", "junk": "/cdn/value.c253a61c96bfa08b34eee2eeff896dbfc6527d56da720103d4f052d34f812939.png", "gate:1": "/cdn/value.5f17ff7f7f63cf6339924723439d275fb5a093f8c182bfb2c5ad2cb318918dfc.png", "gate:2": "/cdn/value.49f17c48a6d2086229b295698453b5fc954a19dfa98f55790b4e44232d9d986c.png", "gate:3": "/cdn/value.9f785f9f2d343d665a4c419db29dac555e4d0f405a663c62d90305c17cc3e295.png", "emp": "/cdn/value.c8b4f4694f3f6b91f6c8f71ad0f8aa83a71574a04c75d32fde29410204481942.png", "aura": "/cdn/value.49061ada51c8eaa897f1cb1929e41e63b91165d9c243e29dcdef8dcfd7a54136.png", "mimi": "/cdn/value.dc912d78b6ee48decec98c3231200bdc280d28bdbe154aad45c2f1d6d184eef7.png", "djinn": "/cdn/value.f041ce3f29fea53996e1acd4f86407c660e73a4fe574e23cddd9bead807883f3.png", "beetle": "/cdn/value.9aebca00ac905238f80315de2d8468c72643e1e6ee24bb55e1f761976752d917.png", "real": "/cdn/value.93ab682c72258a8bd5608f83eee8bc1cc78dbbb4d4595829c6c2aa8334e83ec5.png" }, // each pilot in their own cockpit, calm (the HUD portrait)
  panic: {"solara": "/cdn/value.2dfc60e2528f74cb544912f4d1712cbc4001cd8adb23c1edac98a9527b2e8299.png",  "sun": "/cdn/value.1ecb42bfcea26b8e91aea88bbd058fb57c9ee0ce9d89299057136c7ae8dca7e9.png", "hiker": "/cdn/value.c8b33c959ca3a6e53cfb184d1b657d3727350b660019566f9cfd1aa0fe5e4d84.png", "junk": "/cdn/value.622de0a0a75ba027db6fdcbb0b23be85bb1edf9213ef752a300c888f7759f9d5.png", "gate:2": "/cdn/value.74d0445b2738a768c8e9dafdc0940b064ff14575bf16cb4beff0b6e326bf37b9.png", "gate:3": "/cdn/value.00dd0e7cabe3cc57b712d9456f8f9d7bceab6e94c0a696df3a66ca8ec2487e8a.png", "gate:1": "/cdn/value.a1e0b3bb4495bc081157baab974cb523b5b1b65749e7a90b93f560aaae4ae362.png", "emp": "/cdn/value.bf4649a7c1e8df63ad9486cc51d0687ec6ae0144e7d224e3ab6d8f35af725e20.png", "aura": "/cdn/value.6f5a4fd55002182de3a082da1474f5b837c80deb77b654dafdb90f6f12b2795e.png", "mimi": "/cdn/value.0733347b85f153d9b379d588f3d26493b10d4424e5968d77a79d24397964250d.png", "djinn": "/cdn/value.368c63a640f8265e4aab61a92486ee77267ff77c68752b660417997547dbb965.png", "beetle": "/cdn/value.d921ee50b10bd1a40665bcf42816d9f0de4913439a2c3fc9ef27d1ea34e84fa8.png", "real": "/cdn/value.e80f3f0ce18d8c27710a9b8d443bf90e5b70e48f1cc29b91bed0a0d9d40ff56f.png" }, // the same pilot when the mech takes a hit
  // the DOOM face (creator 2026-11-30): what the pilot is doing, then how beaten up the cockpit is
  shoot: {"solara": "/cdn/value.c6142ba77415e870285e80de34e5c654ea28fb4a4b6d30772eed6b61d3bf7f82.png", "hiker": "/cdn/value.e1d53b7e6a8de56d2f5ed1bd449093f81c6dfb5dfecfc13934814f9ab553fa1f.png", "junk": "/cdn/value.c47eee53ed3adb5f084329bd8688e645ec290d9c8f31a4f6dea759c0f6d6b03a.png", "gate:1": "/cdn/value.50b48f50c28dee2a5271b91fe28f4b4f796a1d5e582e3925e82d7d6ddaf43bb9.png", "gate:2": "/cdn/value.1a69c1124a0cbd1af1dc619d930edfcfb31e86084842965f52be2a91ef2f7851.png", "gate:3": "/cdn/value.59f4317c2b0573d042efcd38f4ec50671e280b85c9fe71ed91b7dbb0245de5f1.png", "emp": "/cdn/value.035992f4c0276b9a718ac82696f007c55a847cb42babaffe66b09a4a91099710.png", "aura": "/cdn/value.048c855e682e86883e7f753f9d0baf51284c9ea3d247764cbd19896ce67e0c41.png", "mimi": "/cdn/value.18972f46b0815f5420ad743a5a2cf369bafbd1b1ddd0b023ce4c1ef132437f56.png", "djinn": "/cdn/value.15dcb25f7b8f86f9a08443db607300824e27afff61153e246fd86d6abfa486b9.png", "beetle": "/cdn/value.29d130b05abd160ba87662161717439f608b2fb9c1d4accb696141be2d690bff.png", "real": "/cdn/value.ccb66ac8dae192fc1d8810039f35ca320185a571ee64e1da77814207c20c5400.png", "sun": "/cdn/value.5a1d58e55581441b89329660f0eb22b236568a2cbfb66d2ab08448c9c65fd66d.png"},
  fly: {"solara": "/cdn/value.8f5315930b5a545b1195cefba1e6230a291b919d7edd4fbfefc15e6a26bb46b3.png", "hiker": "/cdn/value.2a4d9eec84bad0f43e7d89f427e6b105775ac5505529c917458c486b0c84928f.png", "junk": "/cdn/value.c4a5ca0cb62d34dc3049db5189e74a7dbfa9a10f8c188f0234b59479e995659b.png", "gate:1": "/cdn/value.da736ef56ee29edb2e631ac1d87b5cc6de42c96e7b46bec90dfca5534970728b.png", "gate:2": "/cdn/value.40ac3d39781cb6d00cade704caa1968b65e2d5028189c8e4aaff880afcf4e208.png", "gate:3": "/cdn/value.8466e799177b9a3205a55a0413fc7ed908936615816ed9279123cd3d7eee3dc6.png", "emp": "/cdn/value.ace8f66a762c5eeae8a8f18e386aa1359ca1293f436dd2e1e5b054b6db556619.png", "mimi": "/cdn/value.e7cb3c45994c8a76c0e53402a61f2fccf0db45ffa3aa861cff9439f13dc49287.png", "aura": "/cdn/value.ad3abd9a722d518553846936f0bb276ea2b8703fcc51651fc4dda95dbfdf238f.png", "djinn": "/cdn/value.109ff2257f582cb6a55b976049f2b5c50a3bc3b043444c7bf5bd1c2df9c9474d.png", "beetle": "/cdn/value.2a9dea3625b207862c153f036ef5e35886a8aecad5059de141410eb9fa07ac2a.png", "real": "/cdn/value.2f396278a216255438a494a353291465a15cf6717b82feae0a9752a23b1a30af.png", "sun": "/cdn/value.3ea5721db691476fa5594a7c0faaaa44426256428745fae96adf3bdcdb46709b.png"},
  shootfly: {"solara": "/cdn/value.02e831a17fb586bf2bcc9baa1a903151746e0a667ef0a12789483f1a562607bf.png", "junk": "/cdn/value.af84b1257fd84f8f659032b6edb9eead72c3c996682929a9f511440ff1fd907d.png", "hiker": "/cdn/value.e869b47a1425c091c91249bb4bedead7dcd0656571a67c9e47097d8e546073d0.png", "gate:1": "/cdn/value.320465d7756e61476425f64bf798667c405c75758fc920e0069d58c49deda85e.png", "gate:2": "/cdn/value.4505e386fe56cb46c1019b82c10d6cb269297b60ea4c63df0296b63050e79682.png", "gate:3": "/cdn/value.79fcf85cb8e04e8e3580a07c3a79f8c950a7a0454c22befe50fbdd7aec676a7a.png", "emp": "/cdn/value.b8039409ede61df2a9aae0d2478d84cda7a98e1ff81a242bcdc77ff00f808711.png", "aura": "/cdn/value.7a10eb3d8ba843ad57cc6b677e7d1fa3b58c5b6c8025a77d289d920875bdfbba.png", "mimi": "/cdn/value.e1f4ed262c1c6969f2735a611ba8f2b01b21bc8474585743b06b7ee893599bb9.png", "djinn": "/cdn/value.76bdade733e051083304c524e43de63fbaeed876b336126376b808cecb60103e.png", "real": "/cdn/value.6b6db0b9b942933d71dd1ccca41c7f9c54f839818f6662967e72da6d6e432bb7.png", "beetle": "/cdn/value.9821829332061ff95eb71076b82f2941d42542c20a054b027dd63bbabcaafbb2.png", "sun": "/cdn/value.e0661d2c4f8eca2eec2306cc68321f96f02efcd5c5788a2705914a0ead66641c.png"},
  melee: {"solara": "/cdn/value.9ec5c828cfa732a870d205f8536039e1543dc242b2e1bccd66135560b0d26ccf.png", "junk": "/cdn/value.f81a9e8da9d447cb92d5a6ea953038eec050595383a4f5145a4b5c721b33ff6f.png", "hiker": "/cdn/value.ba85354b537cc75d998d8aaea7007f03d9740bb16ca8a5d494f288a83d8b3552.png", "gate:1": "/cdn/value.0b9a1c283f111d328b57fb7c326479d15abf97cece3c42195ba9ff7a0bec5d06.png", "gate:2": "/cdn/value.ce128cc69b1e1c51b2e9675ca9c7ea87309316a6629b079df1c3d5bd39011fc1.png", "gate:3": "/cdn/value.84d1a56f97355c509b4227af5e2c4e52a2a76704dbe86fddf1a7ae0fb59b86ca.png", "emp": "/cdn/value.6e8f4e9c8aff213b261fdbe3d59b000cc59ff7dc10f54b06c438cb0dc51951ba.png", "aura": "/cdn/value.827de8890224aaba74c637ffb44d43c53ef6386266d0e527657955eb401f2150.png", "mimi": "/cdn/value.56f620c52d7e06043d27850e5c988e7665ffea9671af47efe880e271c124cc66.png", "djinn": "/cdn/value.aa88bd28afb5f13b935233d598cb63b80b6dcbc3047b0377c3aa7b3531a6e109.png", "beetle": "/cdn/value.ec95cd535cc0ec184485ad94d8d5856e97f3549e57fb0ce648dd757e4722aa80.png", "real": "/cdn/value.064c390a92d23291275d8edec4f7c2003c5e9d75431b7e6c2b7142f5edf5f626.png", "sun": "/cdn/value.e21ef6a00e60d1f2307136abf71979b44ce499863d92596818c763ae546b48cb.png"},
  dmg1: {"solara": "/cdn/value.5c957c2ae01a0cf55d0dc74fe4311e29ffe277d0666843a4f388afd6a883d07d.png", "hiker": "/cdn/value.757175800cf4bc0ecf6df14e2f918d7c9ad7489d122d719819873b0ef7402309.png", "junk": "/cdn/value.fc38aa42998791160b07ff33b083c4294f65ed360ee85b86f25250ed2b8c8b6d.png", "gate:2": "/cdn/value.58c8e0628e38e190f38aa39b85377dcc334fee85ccae150de7049d18cd287f3c.png", "gate:1": "/cdn/value.55c213de928fd898ecca60a3d735412d5cc9e9cf824cea5857c086bfdeefc660.png", "gate:3": "/cdn/value.cdade619a5d344e46fb306fcdd11031b580b49a3d712a710a3e8fc226202c005.png", "emp": "/cdn/value.8b0423bccc6c4b42a0e67d76627ff2219b5b1f8f8005b127ff32ae884fc176d5.png", "aura": "/cdn/value.512da06c4d269ee1c0f5ce7842727f6acbe0606185d8031206e5a509d099ad18.png", "mimi": "/cdn/value.53f9fa64f089bd978cc14992e788a92ef5837767375527e6c3aa70403dfb03e5.png", "djinn": "/cdn/value.46ab8c6d980b9b0eb3d97ed5b36368efce1a1378914868b6341e89a2b00a7f2c.png", "beetle": "/cdn/value.1b077e140515eb2d11d504c41251d422bfd48ed3c5a36c4d46205646745094f4.png", "real": "/cdn/value.784b8a942144c4b16a63d034935707116b1e77e0e5a2eec04a91d325a6a54810.png", "sun": "/cdn/value.96a297d1d05470afb7f51faab14bc61e946b47e8b0415a6fe2cc7805fd7996c0.png"},
  dmg2: {"solara": "/cdn/value.3468d54b8771d8b8cf663c778cb00eacab510df36a3b6ffa130bb15ffd46a9fa.png", "junk": "/cdn/value.bc85ff944573286e211c7e13fe01130b8e5ae26bd24732e5acad3429fd9e1dfc.png", "hiker": "/cdn/value.ee027ead8735b094f0b5858d48427f5a0511477a93775a6d28ea681ce939a05d.png", "gate:1": "/cdn/value.8ac8fc5d843be654cd5052070fa8791f0e48bae0d73900f9d212527d664f567d.png", "gate:2": "/cdn/value.d608044b00f4e8669612b0a7a4c9c535baca5ec10d94c613fd2b869a112e31f6.png", "emp": "/cdn/value.fae611a48fb89fbffe8a35d6ba91560eef7ca0e29393595160cf479594bb7f73.png", "gate:3": "/cdn/value.763ddeee885ecc46f41b918d3b215d4a0cbaa4402afe0748119370aa19b6d546.png", "aura": "/cdn/value.a1b28075032a79157e5b2c7d99b15047f65f0ce97f346e5d7184144cdc467826.png", "mimi": "/cdn/value.4c2465ab752348164224fcc239c17171d75b697523f72afd46c1b11c2a75dc22.png", "djinn": "/cdn/value.44560b25a817e4d0db37f59d9fbc1eb4171091a2ea23547af860c9496b6364fe.png", "beetle": "/cdn/value.b367eca378122eca69d07eb17319d57fe0c7aac8df3fea51811abbf61f65bf0b.png", "real": "/cdn/value.ac30861f2bc734efc71f81d1b895a92d518517c070b94e2b03b211267dfa724c.png", "sun": "/cdn/value.1e0bca1c57e55abed26d5c6be97379654f66c1b0a140a0cf2fd53f97fdbb61b6.png"},
  dmg3: {"solara": "/cdn/value.5c36e453c9aa8c992e0bbc493f97dc7206067d90942c4a8bf3ce59038089f129.png", "junk": "/cdn/value.509f9052f17c31f1ec658973c1be42c6bdeb3eb5a7cb91788b9501d4b56a7d6f.png", "hiker": "/cdn/value.1cec9caf40003b4a823a745d5f0f50dc6303f0054b39a8da859f9e46e5010b01.png", "gate:1": "/cdn/value.a46f0520a9f24c9d076be21ff679c651c02cea1c5f8425c9e774c4fdd2d191e2.png", "gate:2": "/cdn/value.0b2912d2b1bb3939991565bcb33fb4b3f1e63c96c1cc3ba9c9baca6f8ec102d7.png", "gate:3": "/cdn/value.c7527f746f6e1a9e1a91914cbe349fff8546e90fa79c7b53d6dd992397143035.png", "emp": "/cdn/value.6cb6604903a0915d980b4bf4e9138b43f9c9643ddf10dec9c5cb9eae331eeb21.png", "aura": "/cdn/value.b00870a703551de2d17d532c4c111e0e05b257f5e95fbc20d285a18fa5bd0518.png", "mimi": "/cdn/value.d9a146b2310dc3a6ae763203146ce1063be03681141cc75ce733d971aa287e1e.png", "djinn": "/cdn/value.69511ccc01671d80174c05b2510632fe2cdf62e101904780e32fb48bcdc92908.png", "beetle": "/cdn/value.4d7195b82cc3ef110d23c645a90a840227fd3ef812c3bcd309c75375222eed2f.png", "real": "/cdn/value.85561c527477758249cf6c5ba05ef34ecd38360cdd627a8dd05d0769f0dea893.png", "sun": "/cdn/value.831b2ffbccf6c4f58f1d51d49de8e6452fe9fcdec42915cac09038f77cf8cd90.png"},
};
// GatoRobo's cockpit (creator 2026-12-09): Kajune in her all-blue GatoRobo outfit (headphones, knuckle gloves, backpack antenna), the screens behind her gold with lines of tiny alien runes, damage stages too
{ const G = { calm: "a4937b9aba5a6776eb5b296ab390f91dda68cdc1c9fd2cc4f1349f59e8c030ec", panic: "430fc3e2749edbbd21985378068498e82673b6b174b972b0feaa2fd8353e9e77", shoot: "81728552e02e9d2c322e5f2e5d3dbc5b58ddd4b1f99be230598d43fa65328151", fly: "df332c5c646e3c034658a8d09b871ae3d8f154dc79f39172c46d694952833337", shootfly: "b80fd636b850af8110c756d0b58931ba8e6a45b012cd3ba2571f91889b4ef955", melee: "2b569bcb0d9a3f8d9f675c3ff3f5b5a790d27ee085127c2f91c17a91fc723c13", dmg1: "b4d0afe12b32bcda6128ddd5695c7ac87d5b64795bbcdbc770c60b05b8159966", dmg2: "665e20c0231047782bdf3f50727ac18e4b692a2726b924be4e9e12bc567b11c4", dmg3: "5462c5102ed00d3015b79af29298bc0b45961611cff47f8615bec8af0188573b" };
  for (const [k, h] of Object.entries(G)) { const u = `/cdn/value.${h}.png`; FACES[k] ??= {}; for (const key of ["gato", "gato:1", "gato:2", "gato:3"]) FACES[k][key] = u; } }
const FACE_SETS = [["shoot", "SHOOTING"], ["fly", "FLYING"], ["shootfly", "SHOOTING WHILE FLYING"], ["melee", "MELEE"], ["dmg1", "SCUFFED · 50-75%"], ["dmg2", "WORRIED · 25-50%"], ["dmg3", "CRITICAL · 1-25%"]];
const FACE_ORDER = ["junk", "beetle", "real", "gate:1", "gate:2", "gate:3", "aura", "solara", "hiker", "djinn", "emp", "sun", "gato"];
// THE ARMORY (creator 2026-12-09: "same with all the weapons animations ... firing, not firing, kicking one way or the other ... explained when it is just
// the same button but different weapon or mode ... when it appears or how it is used"): every view-model, swing, pose and other-pilot sprite, read live off
// frames.yml / psprites.yml, so a repaint there shows here at once. Each card carries a note: the button, what that state is, where it shows in play.
const KEY_FIRE = "FIRE: LEFT CLICK / RIGHT CTRL / RT", KEY_MELEE = "MELEE: RIGHT CLICK / F / RB";
const slotKey = (n) => `SLOT ${n}: press ${n}, or E/Q · wheel · Y/X to cycle`;
const numbers = (a) => [a.kind && a.kind.toUpperCase(), a.damage && `${a.damage} DMG`, a.range && `${a.range} M`, a.reach && `REACH ${a.reach} M`, a.rateMs && `EVERY ${(a.rateMs / 1000).toFixed(2)} S`, a.cooldownMs && `EVERY ${(a.cooldownMs / 1000).toFixed(2)} S`, a.en ? `${a.en} EN` : null, a.rounds && `${a.rounds} ROUNDS`, a.akimbo && "TWO-HANDED AKIMBO"].filter(Boolean).join(" · ");
const isArt = (u) => typeof u === "string" && u.startsWith("/cdn/");
export function weaponItems() {
  const out = [], seen = new Set();
  let cur = {}; // the mech these cards belong to: the 3D stand (Y) shows it in third person
  const add = (name, card, n, extra = {}) => { if (!isArt(card)) return; const key = card + (extra.flip ? "|f" : ""); if (seen.has(key)) return; seen.add(key);
    out.push({ name: `ARMORY · ${name}`, card, note: [n.button, n.slot, n.stats, n.state, n.where].filter(Boolean), art: "armory", ...cur, ...extra }); };
  const armSet = (who, arms, where, startSlot = 1) => (Array.isArray(arms) ? arms : []).forEach((a, i) => { if (!a) return; const n = startSlot + i, nm = `${who} · ${a.name ?? `WEAPON ${n}`}`, base = { slot: slotKey(n), stats: numbers(a), where };
    add(`${nm} · HELD`, a.vm, { ...base, state: "Held, not firing: the first-person arm on your screen while this slot is up.", button: KEY_FIRE });
    add(`${nm} · FIRING`, a.vmFire, { ...base, state: "Firing: swaps in for the held art the instant you shoot, then drops back.", button: KEY_FIRE });
    add(`${nm} · SPINNING`, a.vmSpin, { ...base, state: "Spin-up: plays while the barrel or blade winds before the hit.", button: KEY_FIRE });
    add(`${nm} · DRILL`, a.vmDrill, { ...base, state: "Drill: the drill version of this arm, shown while it bores.", button: KEY_FIRE });
    add(`${nm} · BACK`, a.vmBack, { ...base, state: "Back view: the arm turned away, used when it recoils or reloads.", button: KEY_FIRE });
    add(`${nm} · HORN READY`, a.hornRest, { ...base, state: "Resting horn: the horn at rest over the screen.", button: KEY_FIRE });
    add(`${nm} · HORN STRIKE`, a.hornVm, { ...base, state: "Horn strike: the horn swinging into the hit.", button: KEY_FIRE });
    add(`${nm} · HORN ARCS`, a.hornArcs, { ...base, state: "Plasma arcs: flicker and flip around the horn while it fires.", button: KEY_FIRE });
    add(`${nm} · ART`, a.art, { ...base, state: "This weapon's own art.", button: KEY_FIRE });
    add(`${nm} · TIPS`, a.tips, { ...base, state: "Fingertip overlays that slide in over this arm.", button: KEY_FIRE });
    add(`${nm} · WITH BEETLE`, a.withBeetle?.vm, { ...base, stats: a.withBeetle ? `${a.withBeetle.name ?? ""} · ${numbers(a.withBeetle)}` : base.stats, state: "Same slot, different weapon: with BeetleBirdMan riding along this slot becomes this.", button: KEY_FIRE });
    for (const [k, l] of Object.entries(a.loot ?? {})) add(`${nm} · STOLEN ${k.toUpperCase()} GUN`, l?.vm, { ...base, state: `Same slot, different weapon: after stealing a ${k}'s gun, this slot fires it with this art.`, button: KEY_FIRE });
    for (const [k, g] of Object.entries(a.gearArt ?? {})) add(`${nm} · ${k.toUpperCase()}`, g, { ...base, state: `Gear: the ${k} this weapon swaps to.`, button: KEY_FIRE });
    if (a.melee) add(`${nm} · MELEE ${a.melee.name ?? ""}`.trim(), a.melee.art, { ...base, stats: numbers(a.melee), state: `Same melee button, different blow: with this slot up, melee becomes ${a.melee.name ?? "this swing"}.`, button: KEY_MELEE }); });
  const meleeSet = (who, M, where) => { if (!M) return;
    add(`${who} · MELEE ${M.name ?? ""}`.trim(), M.art, { stats: numbers(M), where, state: "The swing across your screen when you strike up close.", button: KEY_MELEE });
    if (M.twoHand) add(`${who} · TWO-HAND MELEE ${M.twoHand.name ?? ""}`.trim(), M.twoHand.art, { stats: numbers(M.twoHand), where, state: "Same melee button: with a two-handed weapon up, the blow changes to this.", button: KEY_MELEE });
    if (M.fistsOut) add(`${who} · MELEE, FISTS OUT`, M.fistsOut.art, { stats: numbers(M.fistsOut), where, state: "Same melee button: while the fists are flying, the push-kick plays instead of a punch.", button: KEY_MELEE }); };
  for (const k of ORDER) { const F = FRAMES[k]; if (!F) continue; const where = `Shows in every fight as ${F.name}.`; cur = { frame: k, mode: 1 };
    armSet(F.name, F.arms, where); meleeSet(F.name, F.melee, where);
    if (F.mimic) { add(`${F.name} · MIMIC`, F.mimic.vm, { where, state: "Mimic: the copied attack held ready.", button: KEY_FIRE }); add(`${F.name} · MIMIC CHARGING`, F.mimic.vmCharge, { where, state: "Mimic charging before release.", button: KEY_FIRE }); }
    for (const [mk, m] of Object.entries(F.modes ?? {})) { if (!m) continue; cur = { frame: k, mode: Number(mk) || 1 }; const who = `${F.name} · ${m.name ?? `MODE ${mk}`}`, w2 = `Shows only in ${m.name ?? `mode ${mk}`}; switch modes with slots 4-6 or R / LB. Same buttons, this mode's weapons.`;
      armSet(who, m.arms, w2); meleeSet(who, m.melee, w2);
      if (m.axeSwing) add(`${who} · AXE SWING`, m.axeSwing.art, { where: w2, state: "The heavy axe blow of this mode.", button: KEY_MELEE });
      if (m.halberdSwing) add(`${who} · HALBERD SWING`, m.halberdSwing.art, { where: w2, state: "The halberd sweep of this mode.", button: KEY_MELEE });
      if (m.self) { add(`${who} · OWN BODY`, m.self.vm ?? m.self.art, { where: w2, state: "The mech itself in view: the transformed body as you see it.", button: "" }); add(`${who} · OWN BODY, BACK`, m.self.artBack, { where: w2, state: "The transformed body from behind.", button: "" }); }
      add(`${who} · OPEN HANDS`, m.openHands, { where: w2, state: "Empty hands raised: no weapon out in this mode.", button: "" });
      add(`${who} · SPRITE`, m.sprite, { where: w2, state: "This mode as a flat sprite.", button: "" }); }
    for (const [fk, f] of Object.entries(F.forms ?? {})) { if (!f) continue; cur = { frame: k, mode: 1 }; const who = `${F.name} · ${fk.toUpperCase()} FORM`, w3 = `Shows only in ${fk} form: the same buttons, this form's weapons.`;
      armSet(who, f.arms, w3); meleeSet(who, f.melee, w3); add(`${who} · HUD`, f.hud, { where: w3, state: "The form's own cockpit overlay.", button: "" }); } }
  cur = { frame: "hiker", mode: 1 }; // HIKER's roundhouse alternates sides each kick: both shown
  const KICK = "/cdn/value.d1bad39c783d063a28d5dd7855293d81d4695bb0009c8af75254017f5cf6ca4d.png", kn = { stats: "SHERIFF KICK · 1800 DMG · REACH 6 M · EVERY 0.60 S", where: "Hiker Atlanta with both handcannons out (slot 1).", button: KEY_MELEE };
  add("HIKER · SHERIFF KICK · RIGHT LEG", KICK, { ...kn, state: "Same melee button, different blow: hands full of pistols, so he roundhouses. Odd kicks sweep this way, the guns dip down." });
  add("HIKER · SHERIFF KICK · LEFT LEG", KICK, { ...kn, state: "The next kick comes from the other side: the roundhouse alternates every press." }, { flip: true });
  cur = {}; // how OTHER pilots see each mech
  for (const [k, u] of Object.entries(PSPR.art ?? {})) { const [fk, mk] = k.split(":"), F = FRAMES[fk], m = mk && (F?.modes?.[mk] ?? F?.forms?.[mk]);
    add(`${F?.name ?? fk}${m?.name ? ` · ${m.name}` : mk ? ` · ${mk.toUpperCase()}` : ""} · AS OTHERS SEE IT`, u, { where: "Co-op and the Pit: what every other pilot sees standing beside you.", state: "The mech's sprite in the world, weapons in hand.", button: "" }); }
  for (const [grp, map] of Object.entries(PSPR)) if (grp !== "art" && map && typeof map === "object") for (const [k, u] of Object.entries(map)) if (isArt(u)) { const F = FRAMES[k.split(":")[0]];
    add(`${F?.name ?? k} · ${grp.toUpperCase()} POSE · AS OTHERS SEE IT`, u, { where: "Co-op and the Pit: swaps in on other screens while you do this.", state: `The ${grp} pose other pilots see.`, button: "" }); }
  return out;
}
export function artItems() {
  const out = [];
  for (const k of FACE_ORDER) { const P = PILOTS[k] ?? (k === "gato" && PILOTS.junk ? { name: `${PILOTS.junk.name} · GATOROBO` } : null); if (!P) continue; /* GatoRobo's gold-rune cockpit gets its own row (creator 2026-12-09) */
    if (P.card) out.push({ name: `PILOT · ${P.name}`, card: P.card, art: "pilot" });
    if (FACES.calm[k]) out.push({ name: `COCKPIT · ${P.name}`, card: FACES.calm[k], art: "face" });
    if (FACES.panic[k]) out.push({ name: `HIT! · ${P.name}`, card: FACES.panic[k], art: "panic" });
    for (const [f, label] of FACE_SETS) if (FACES[f]?.[k]) out.push({ name: `${label} · ${P.name}`, card: FACES[f][k], art: f }); }
  for (const s of ARC.story?.pp?.shots ?? []) if (s.img) out.push({ name: `INTERMISSION · ${s.cap}`, card: s.img, art: "aar" });
  for (const r of ARC.contact?.races ?? []) if (r.portrait) out.push({ name: `CONTACT · ${r.name} · ${r.aka}`, card: r.portrait, art: "contact" });
  for (const p of TUT.pages ?? []) if (p.img) out.push({ name: `BASIC TRAINING · ${p.tag} · ${p.title}`, card: p.img, art: "training" });
  return out;
}

// THE FOES (creator 2026-12-03: "what are all the enemies attacks now? Can we list them in the gallery?"): every foe card with
// each attack read live off enemies.yml, so a tuning change shows here too; wind-up from windup.yml
const secs = (ms) => ms ? `${(ms / 1000).toFixed(1)} s` : "";
export function foeAttacks(E) {
  const out = [], heavy = (E.height ?? 0) >= 9, wind = E.windMs ?? (heavy ? WIND.heavy : E.attack === "melee" ? WIND.melee : WIND.ranged);
  const add = (name, kind, bits, tell) => out.push({ name: String(name ?? "ATTACK").toUpperCase(), kind, bits: bits.filter(Boolean).join(" · "), tell });
  if (E.attack === "melee") add(E.weapon ?? "STRIKE", "MELEE", [E.damage && `${E.damage} DMG`, E.reach && `${E.reach} M REACH`, E.cooldownMs && `EVERY ${secs(E.cooldownMs)}`], `wind-up ${secs(wind)}`);
  else if (E.attack === "ranged") add(E.shotName ?? E.weapon ?? "SHOT", "RANGED", [E.damage && `${E.damage} DMG`, E.range && `${E.range} M`, E.cooldownMs && `EVERY ${secs(E.cooldownMs)}`, E.slug && `${Math.round(E.slug * 100)}% STEEL SHELLS`], `wind-up ${secs(wind)}`);
  if (E.close) add(E.close.name, "CLOSE", [`${E.close.damage} DMG`, `${E.close.reach} M`, E.close.knock && "KNOCKBACK"], `wind-up ${secs(wind)}`);
  if (E.starSpray) add(E.starSpray.name, "BULLET HELL", [`${E.starSpray.rings ?? 3} RINGS × ${E.starSpray.count ?? 13} STARS`, `${E.starSpray.damage} DMG EACH`, `EVERY ${E.starSpray.every ?? 3}RD SHOT`, "PUSHES BACK"], "weave the gaps");
  if (E.pounce) add(E.pounce.name, "LEAP", [`${E.pounce.damage} DMG`, `${E.pounce.minRange}-${E.pounce.range} M`], `rears up ${secs((E.pounce.rearMs ?? 0) + (E.pounce.crouchMs ?? 0))}`);
  if (E.spit) add(E.spit.name, "RANGED", [`${E.spit.damage} DMG`, `${E.spit.range} M`], "");
  if (E.tangle) add(E.tangle.name, "GRAB", [`${E.tangle.damage} DMG`, `SLOWS ${Math.round((1 - (E.tangle.slow ?? 0.4)) * 100)}%`], "hit it to break free");
  if (E.dive) add("DIVE BOMB", "DIVE", [`${E.dive.range} M`, `EVERY ${secs(E.dive.everyMs)}`], `climbs ${secs(E.dive.climbMs)} first`);
  for (const [k, m] of Object.entries(E.moves ?? {})) if (m && typeof m === "object") add(m.name ?? k, String(m.kind ?? "SPECIAL").toUpperCase(), [m.damage && `${m.damage} DMG${m.hits > 1 ? ` × ${m.hits}` : ""}`, m.max && `${m.max} M`, m.cooldownMs && `EVERY ${secs(m.cooldownMs)}`], m.windMs ? `wind-up ${secs(m.windMs)}` : "");
  if (E.saber && typeof E.saber === "object") add(E.saber.name ?? "SABER MODE", "MELEE", [E.saber.damage && `${E.saber.damage} DMG`], "");
  for (const G of (Array.isArray(E.sig) ? E.sig : E.sig ? [E.sig] : [])) add(G.name, "MYTH MOVE", [G.damage && `${G.damage} DMG`, G.kind === "nova" ? `${G.radius} M RING` : `${G.range} M`, G.cooldownMs && `EVERY ${secs(G.cooldownMs)}`], G.kind === "smite" ? "marked spot: move off it" : G.kind === "charge" ? "sidestep the rush" : G.kind === "nova" ? "keep out of the ring" : "weave the fan"); // (creator 2026-12-08)
  if (E.blast) add("DEATH BLAST", "ON DEATH", [`${E.blast} DMG`, `${E.blastRadius ?? 6} M`], "back off when it burns");
  return out;
}
export function foeItems() {
  const out = [], seen = new Set();
  for (const [k, E] of Object.entries(ENEMIES)) { if (!E || typeof E !== "object" || !E.sprite || !E.name || (seen.has(E.name) && !k.startsWith("god_"))) continue; seen.add(E.name);
    out.push({ name: `FOE · ${E.name}`, card: E.sprite, foe: k, home:k.startsWith("god_")?E.pantheon:null }); }
  return out;
}
