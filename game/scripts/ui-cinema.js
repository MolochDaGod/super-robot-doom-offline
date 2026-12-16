import { glyphSet } from "./lib/pad-glyphs.js";
// THE ENDING CINEMATIC (Savi 2026-12-03, lightweight pass): the healing, its credit roll and the gallery's player, moved whole out of scripts/ui.js.
// ui.js asks for this file the first time the credits or the gallery's player draw; no fight carries it. Nothing here changed but its address.
import ARC from "./lib/data/arcade.yml";
let cineLen = () => 0; // ui.js keeps the one cineLen (its door answers it at once) and hands it over
export function wire(d) { cineLen = d.cineLen; }
const ARC_CREDITS = "/cdn/value.2ff5ff14f721e99e7c0b4188d454ee66b6502d924ae64166503ae56cc6ac5dea.png"; // the kaiju on Earth's shore, the Moon and the Cerebrastar overhead (creator 2026-11-27: no second Earth in the sky)
const PIMG = { // photoreal discs for the ending (creator 2026-11-27: "give the planets more photo realism")
  mercury: "/cdn/value.5a32c3a7399f5babf17ec6227ac80a069a291a910f1a66b27c6914173fff6ebf.png", venus: "/cdn/value.a46692babf5f367b42795eeb722be4c684a3d349fa53bf303f39c55a2a07eceb.png",
  earth: "/cdn/value.2a0a6f51debc7d7a9056c41aa9677bf4697f5c24e569d938843653f41e137159.png", moon: "/cdn/value.8bee6e13e25026b00d90b60f920010b324e9b67db10e46f5d42a1f4d896e608b.png",
  mars: "/cdn/value.11ce453d085314d6bf9f1ae70d6befe1cc8a098db9e38513e10ecf5f3d817509.png", jupiter: "/cdn/value.35c34a33d05aa49ebf96fc817408bdf7215f2047000e751cb4c39ff150d381ff.png",
  saturn: "/cdn/value.1975dc492bdf959bac24e2f6eac7d264b284eb37cf909db8196888510fee3796.png", uranus: "/cdn/value.1297e5fd8344d88a6e98693c02989bdb266250ec657419ab12a3bb42e4981147.png",
  neptune: "/cdn/value.d1dcc18f06092c1a59c1d0605a6d9953420081a525b20e0a0fb45cadc31af3b2.png", pluto: "/cdn/value.4f16433518a107b95f126499641f37dfd14e47dd47c922399e30832290a0ce06.png" };
const RING_IMG = "/cdn/value.8781ab7d9f3cdf24f78a6143c6a548da07a93fb85320bd5070dc36fd03fc634b.png";
let GLOBE_N = 0;
const globe = (k, x, y, r) => { const id = `cg${GLOBE_N++}`; return `<clipPath id="${id}"><circle cx="${x}" cy="${y}" r="${r}"/></clipPath><image href="${PIMG[k]}" x="${x - r * 1.03}" y="${y - r * 1.03}" width="${r * 2.06}" height="${r * 2.06}" clip-path="url(#${id})" preserveAspectRatio="none"/>`; };
const ringHalf = (x, y, Ro, front) => { const id = `cr${GLOBE_N++}`, h = Ro * 0.22; return `<clipPath id="${id}"><rect x="${x - Ro}" y="${front ? y : y - h}" width="${Ro * 2}" height="${h}"/></clipPath><image href="${RING_IMG}" x="${x - Ro}" y="${y - h}" width="${Ro * 2}" height="${h * 2}" clip-path="url(#${id})" preserveAspectRatio="none"/>`; };
const CINE_PLANETS = [ // the healing's roll call, Sun outward; big moons named, every other known moon (all:, counts as of 2025) drawn as an unnamed swarm (creator 2026-11-26: "each planet having its moons")
  { n: "MERCURY", c: ["#8c7a6b", "#b8a99a"], m: [] },
  { n: "VENUS", c: ["#e8b86d", "#f2d49b"], m: [] },
  { n: "EARTH", c: ["#1f4fb0", "#5fa8ff"], m: [["Moon", 16, "#c8c8cc"]] },
  { n: "MARS", c: ["#a8381c", "#ff8a5a"], m: [["Phobos", 6, "#8a7a6a"], ["Deimos", 5, "#9a8a7a"]] },
  { n: "JUPITER", all: 97, c: ["#a8643c", "#e8c49a"], m: [["Io", 10, "#e8d060"], ["Europa", 9, "#d8c8a8"], ["Ganymede", 13, "#9a9088"], ["Callisto", 12, "#6a6058"]] },
  { n: "SATURN", all: 274, c: ["#c9a85e", "#f0dca8"], ring: true, m: [["Mimas", 5, "#c8c8c8"], ["Enceladus", 6, "#f4f8ff"], ["Tethys", 7, "#d8d8d8"], ["Dione", 7, "#c8c4c0"], ["Rhea", 9, "#bcb8b4"], ["Titan", 14, "#e0a040"], ["Iapetus", 8, "#8a7a68"]] },
  { n: "URANUS", all: 29, c: ["#4fc3d0", "#a8f0f0"], m: [["Miranda", 5, "#b8b8b8"], ["Ariel", 7, "#c8c8c8"], ["Umbriel", 7, "#6a6a6a"], ["Titania", 9, "#b0a8a0"], ["Oberon", 9, "#9a8a80"]] },
  { n: "NEPTUNE", all: 16, c: ["#2a44c0", "#6f8fff"], m: [["Proteus", 5, "#7a7a7a"], ["Triton", 12, "#d8c0c8"], ["Nereid", 4, "#9a9a9a"]] },
  { n: "PLUTO", c: ["#a8907a", "#f0e6dc"], m: [["Charon", 11, "#a8a0a0"], ["Nix", 3, "#d0d0d0"], ["Hydra", 3, "#d0d0d0"], ["Kerberos", 2.5, "#c0c0c0"], ["Styx", 2.5, "#c0c0c0"]] } ];
export function cinePlayer(ctx, s) { // the gallery's ending cinematic (creator 2026-11-26): play, pause, rewind, skip, scrub, mute, back to the gallery
  const F = ARC.finale ?? {}, CIN = F.cinemaMs ?? 61500, SLOW = F.creditSlow ?? 1.8, L = cineLen(), c = s.cine, t = Math.max(0, Math.min(L, c.pos ?? ctx.now() - c.at)), playing = c.pos == null && t < L;
  const rawC = t - CIN, cAge = rawC / SLOW, mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  const pic = t < CIN ? cinema(t, F.cinema ?? {}) : `<div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ffe9c0;text-align:center;padding:2vh 6vw 150px">${rollHtml(cAge)}</div>`;
  const B = (act, label, on) => `<button class="pointer-events-auto" onclick="sendAction('title',{cine:${act}})" style="padding:8px 14px;white-space:nowrap;background:${on ? "#ffd84a" : "#0c1220"};color:${on ? "#0c1220" : "#ffd84a"};border:0;box-shadow:0 0 0 2px #ffd84a,3px 3px 0 #000;font:inherit;font-size:16px;letter-spacing:.08em;cursor:pointer">${label}</button>`;
  const beats = [[0, "ARCADIA"], [F.cinema?.e ?? 20000, "PLANETS"], [F.cinema?.f ?? 43400, "HEAL MAP"], [CIN, "CREDITS"]].map(([at, l]) => `<span style="position:absolute;left:${(at / L) * 100}%;top:-16px;font-size:10px;color:#8a8680;transform:translateX(${at ? -50 : 0}%);white-space:nowrap">▼ ${l}</span>`).join("");
  return `<div data-modal class="pointer-events-auto" style="position:fixed;inset:0;z-index:70;background:#000;font-family:monospace;overflow:hidden">${pic}
  <div style="position:absolute;left:0;right:0;bottom:0;padding:22px calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px) 12px 24px;background:linear-gradient(transparent,rgba(0,0,0,.92) 35%);z-index:5">
   <div style="position:relative;margin:0 0 10px"><input type="range" min="0" max="${Math.round(L)}" step="250" value="${Math.round(t)}" onchange="sendAction('title',{cine:{seek:+this.value}})" style="width:100%;accent-color:#ffd84a;cursor:pointer">${beats}</div>
   <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">${B("'start'", "⏮")}${B("'rew'", "⏪ 5s")}${B("'play'", playing ? "❚❚ PAUSE" : t >= L ? "↻ REPLAY" : "▶ PLAY", playing)}${B("'fwd'", "5s ⏩")}<span style="color:#dff6ff;font-size:16px;min-width:110px">${mmss(t)} / ${mmss(L)}</span>${B("'mute'", c.mute ? "🔇 MUSIC OFF" : "🔊 MUSIC ON", c.mute)}<span style="flex:1"></span>${B("'close'", "↩ RETURN TO GALLERY")}</div>
   <div style="margin-top:8px;font-size:12px;color:#8a8680;letter-spacing:.08em">${glyphSet(s.padGlyphs).A} / SPACE play-pause · D-PAD ◀ ▶ 5 s · STICK or A/D scrubs · D-PAD ▲ music · ${glyphSet(s.padGlyphs).B} / H gallery · loudness: Spawn Settings › sound</div></div>
  <style>#clog,.srd-rad,.srd-lock,.srd-arrows,.front-radio,#srd-more{visibility:hidden!important}@keyframes fadein{from{opacity:0}}</style></div>`;
}
export function rollHtml(cAge) { // the credit text over the healing art: the end card and the gallery player share it
  return `<img decoding="async" src="${ARC_CREDITS}" style="max-width:86vw;max-height:min(40vh,calc(100vh - 420px));min-height:90px;object-fit:contain;box-shadow:0 0 0 3px #ffd84a">${[["the pilots join hands across the Arcadia and cast one Massive Heal.", 0], ["it rolls out from every moon and planet. the undead are gone.", 6], ["back home, the Neptunian kaiju eats the Pacific trash patch, and trees take root on the shore.", 12], ["▸ EARTH SPHERE GOVERNMENT · calls for help are coming in from other star systems. between the Earth and the Moon, the Cerebrastar is completed.", 19], ["SUPER ROBOT DOOM · thank you for playing", 27], ["THE END? ALREADY CONTINUED!", 32]].filter(([, t]) => cAge / 1000 > t).map(([l], i, arr) => `<div style="font-size:${i === 4 ? "clamp(18px,4vh,30px)" : i === 5 ? "clamp(20px,4.5vh,34px)" : "clamp(12px,2.4vh,18px)"};${i === 5 ? "color:#ffd84a;" : ""}${l.startsWith("▸") ? "color:#9fe3e8;" : ""}margin-top:min(10px,1.2vh);max-width:min(900px,86vw);${i === arr.length - 1 ? "animation:fadein 1.5s" : "opacity:.75"}">${l}</div>`).join("")}`;
}
// iPhone Safari crashes on an SVG filter redrawn every frame (creator #70868, iPhone 16 / iOS 27.2.1): phones get the healing without the blur glow
let CINE_COARSE = null;
export function cinema(t, C) { if (CINE_COARSE === null) { try { CINE_COARSE = matchMedia("(pointer:coarse)").matches; } catch { CINE_COARSE = false; } }
  const out = cinemaFull(t, C); return CINE_COARSE ? out.replace(/ filter="url\(#cGlow\)"/g, "").replace(/<filter id="cGlow"[\s\S]*?<\/filter>/, "") : out; }
function cinemaFull(t, C) { // the healing (creator 2026-11-26): show, not say. Beat times: arcade.yml finale.cinema
  const B = { b: C.b ?? 6000, c: C.c ?? 11000, d: C.d ?? 15000, e: C.e ?? 20000, pm: C.planetMs ?? 2600, f: C.f ?? 43400, g: C.g ?? 55400, h: C.h ?? 56900 };
  const k = (a, b) => Math.max(0, Math.min(1, (t - a) / (b - a)));
  let stars = ""; for (let i = 0; i < 70; i++) stars += `<circle cx="${(i * 347) % 1600}" cy="${(i * 211 + i * i * 7) % 900}" r="${1 + (i % 3) * 0.6}" fill="#fff" opacity="${0.35 + (i % 4) * 0.15}"/>`;
  GLOBE_N = 0; const earth = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.03}" fill="#6fb8ff" opacity=".35" filter="url(#cGlow)"/>${globe("earth", x, y, r)}`;
  let g = "";
  if (t < B.b) { // (a) the Arcadia beside the glob: it glows, then fires its beam into the ground
    const glow = k(0, 2500), beam = k(3000, 3500), s = 1 + 0.06 * k(0, B.b);
    let eyes = ""; for (let i = 0; i < 7; i++) { const x = 300 + i * 120, y = 640 + (i % 2) * 22, r = 16 + (i % 3) * 5; eyes += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + r * 0.3}" cy="${y - r * 0.2}" r="${r * 0.45}" fill="#05060a"/>`; }
    g = `<g transform="translate(800 450) scale(${s}) translate(-800 -450)">${earth(1360, 170, 90)}<rect x="0" y="610" width="1600" height="300" fill="#6f6e73"/><ellipse cx="700" cy="664" rx="600" ry="112" fill="#000"/><ellipse cx="700" cy="660" rx="560" ry="96" fill="#2aa7c9" opacity="1"/><ellipse cx="660" cy="630" rx="420" ry="40" fill="#7fe8f0" opacity=".35"/>${eyes}
    <g filter="url(#cGlow)" opacity="${0.6 + 0.4 * glow}"><path d="M1040 430 l220 -40 l90 30 l-70 40 l-230 10 z" fill="${glow > 0.5 ? "#f4fbff" : "#9fb4c8"}"/><path d="M1100 400 l60 -50 l40 20 l-30 40 z" fill="#c8d8e8"/></g>
    ${beam ? `<polygon points="1170,470 1200,470 ${720 + 40 * beam},652 ${680 - 40 * beam},652" fill="#fff" opacity="${beam}" filter="url(#cGlow)"/><ellipse cx="700" cy="652" rx="${160 * beam}" ry="${30 * beam}" fill="#fff" filter="url(#cGlow)"/>` : ""}</g>`;
  } else if (t < B.d) { // (b) far out: the Moon, the glob a zit, ooze radiating; (c) the whole Moon glows white
    const s = 1 + 2.4 * (1 - k(B.b, B.b + 3000)) ** 2, ooze = 1 - k(B.c, B.c + 2500), white = k(B.c, B.d - 400);
    let tent = "", ink = "", cores = ""; const CO = [[690, 330, 46], [600, 420, 30], [760, 250, 28], [580, 290, 24], [700, 470, 26], [820, 360, 22], [540, 360, 18]]; // creator 2026-12-01: slime over a third of the moon, each glob a black-inked ring with a see-through middle, tentacles distending from the cores
    CO.forEach(([cx, cy, cr], c) => { const n = c === 0 ? 12 : 7; for (let i = 0; i < n; i++) { const a = i * (6.283 / n) + c * 0.7, L = cr * 2.4 + ((i * 53 + c * 31) % 90), w = Math.max(4, cr * 0.28 - (i % 3) * 2), d = `M${cx + Math.cos(a) * cr} ${cy + Math.sin(a) * cr} Q${cx + Math.cos(a + 0.35) * L * 0.6} ${cy + Math.sin(a + 0.35) * L * 0.6} ${cx + Math.cos(a) * L} ${cy + Math.sin(a) * L}`;
      ink += `<path d="${d}" stroke="#000" stroke-width="${w + 7}" fill="none" stroke-linecap="round"/>`; tent += `<path d="${d}" stroke="#20d8a8" stroke-width="${w}" fill="none" stroke-linecap="round"/>`; }
      cores += `<circle cx="${cx}" cy="${cy}" r="${cr}" fill="none" stroke="#000" stroke-width="${cr * 0.55 + 8}"/><circle cx="${cx}" cy="${cy}" r="${cr}" fill="none" stroke="#18b893" stroke-width="${cr * 0.3}"/><circle cx="${cx}" cy="${cy}" r="${cr * 0.78}" fill="none" stroke="#2aa7c9" stroke-width="${cr * 0.16}"/>`; });
    const base = CO.map(([cx, cy, cr]) => `<circle cx="${cx}" cy="${cy}" r="${cr * 1.2 + 4}" fill="none" stroke="#000" stroke-width="${cr * 0.75 + 12}"/>`).join(""); // the base (creator 2026-12-01): a thick cel-black band where the slime meets the ground; each middle still sees down to the moon
    tent = ink + base + tent + cores;
    g = `<g transform="translate(800 450) scale(${s}) translate(-800 -450)">${globe("moon", 800, 450, 300)}<g clip-path="url(#cMoonClip)" opacity="${ooze}">${tent}</g>
    <circle cx="${712}" cy="${318}" r="${3 + 2 * Math.abs(Math.sin(t / 90))}" fill="#fff" filter="url(#cGlow)"/><circle cx="800" cy="450" r="${300 + 60 * white}" fill="#fff" opacity="${white}" filter="url(#cGlow)"/></g>`;
  } else if (t < B.e) { // (d) pull out: Earth glows white-gold, the Moon turns silver and sparkles
    const w = k(B.d, B.d + 2500); let sp = "";
    for (let i = 0; i < 14; i++) { const x = 1180 + Math.cos(i * 2.4) * (40 + (i * 13) % 70), y = 320 + Math.sin(i * 2.4) * (40 + (i * 13) % 70), o = 0.5 + 0.5 * Math.sin(t / 130 + i * 1.7), r = 6 + (i % 3) * 4; sp += `<path d="M${x} ${y - r} L${x + r * 0.25} ${y} L${x} ${y + r} L${x - r * 0.25} ${y} Z M${x - r} ${y} L${x} ${y + r * 0.25} L${x + r} ${y} L${x} ${y - r * 0.25} Z" fill="#fff" opacity="${o * w}"/>`; }
    g = `<circle cx="520" cy="480" r="${220 + 60 * w}" fill="#fff2c0" opacity="${0.75 * w}" filter="url(#cGlow)"/>${earth(520, 480, 200)}<circle cx="520" cy="480" r="200" fill="#fff6d8" opacity="${0.45 * w}"/>${globe("moon", 1180, 320, 70)}<circle cx="1180" cy="320" r="70" fill="#fff" opacity="${0.3 * w}"/>${sp}`;
  } else if (t < B.f) { // (e) each planet, close, then pulled back to show its moons round it; the heal rolls out through them, then its light fills the frame (creator 2026-11-26)
    const i = Math.min(8, Math.floor((t - B.e) / B.pm)), u = ((t - B.e) % B.pm) / B.pm, PL = CINE_PLANETS[i], [c1, c2] = PL.c, e = Math.max(0, (u - 0.82) / 0.18) ** 2;
    const z = 1 + 1.6 * (1 - Math.min(1, u / 0.45)) ** 2, heal = Math.max(0, Math.min(1, (u - 0.45) / 0.35)), R = 130;
    let moons = "", orbs = "";
    PL.m.forEach(([nm, mr, mc], j) => { const n = PL.m.length, orx = R + 70 + j * (330 / Math.max(1, n)), ory = orx * 0.34, an = j * 2.3 + t / (900 + j * 260), mx = 800 + Math.cos(an) * orx, my = 450 + Math.sin(an) * ory, lit = heal * (R + 70 + 360) > orx - R + 40;
      orbs += `<ellipse cx="800" cy="450" rx="${orx}" ry="${ory}" fill="none" stroke="${lit ? "#bfffc8" : "#5a6c88"}" stroke-width="${lit ? 2 : 1.2}" opacity="${lit ? 0.8 : 0.4}"/>`;
      moons += `${lit ? `<circle cx="${mx}" cy="${my}" r="${mr * 2.4}" fill="#d8ffb0" opacity=".45" filter="url(#cGlow)"/>` : ""}<circle cx="${mx}" cy="${my}" r="${mr}" fill="${mc}"/><text x="${mx}" y="${my - mr - 6}" fill="#cfe6ff" font-family="sans-serif" font-size="15" text-anchor="middle" opacity=".85">${nm}</text>`; });
    for (let j = 0, n = Math.max(0, (PL.all ?? 0) - PL.m.length); j < n; j++) { const h = Math.sin(j * 12.9898 + i * 78.233) * 43758.5453, f = h - Math.floor(h), orx = R + 26 + f * 430, ory = orx * 0.34, an = j * 2.399 + t / (700 + f * 2600) * (j % 7 === 0 ? -1 : 1), mx = 800 + Math.cos(an) * orx, my = 450 + Math.sin(an) * ory, lit = heal * (R + 70 + 360) > orx - R + 40;
      moons += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="${(1.1 + f * 1.3).toFixed(2)}" fill="${lit ? "#eaffc8" : "#8a94a8"}" opacity="${lit ? 0.95 : 0.6}"/>`; } // the small moons, retrograde every seventh
    const ring = heal > 0 && heal < 1 ? `<ellipse cx="800" cy="450" rx="${R + heal * 460}" ry="${(R + heal * 460) * 0.34}" fill="none" stroke="#e8ffb0" stroke-width="${10 * (1 - heal) + 2}" opacity="${0.9 * (1 - heal * 0.6)}" filter="url(#cGlow)"/><ellipse cx="800" cy="450" rx="${R + heal * 460}" ry="${(R + heal * 460) * 0.34}" fill="none" stroke="#fffbe0" stroke-width="2"/>` : "";
    const sat = PL.ring ? [ringHalf(800, 450, R * 2.2, false), ringHalf(800, 450, R * 2.2, true)] : ["", ""];
    g = `<radialGradient id="cP" cx="40%" cy="35%"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></radialGradient><g transform="translate(800 450) scale(${z}) translate(-800 -450)">${orbs}${sat[0]}${globe(PL.n.toLowerCase(), 800, 450, R)}<circle cx="800" cy="450" r="${R}" fill="#fff6c8" opacity="${0.35 * heal}"/>${sat[1]}${ring}${moons}</g>
    <text x="800" y="110" fill="#ffd84a" font-family="monospace" font-size="44" letter-spacing="10" text-anchor="middle" opacity="${Math.min(1, u * 5) * (1 - e)}">${PL.n}</text><text x="800" y="148" fill="#9fe3e8" font-family="monospace" font-size="20" text-anchor="middle" opacity="${Math.min(1, u * 5) * (1 - e)}">${(() => { const N = PL.all ?? PL.m.length; return N ? N + (N > 1 ? " moons" : " moon") + " · healed" : "no moons · healed"; })()}</text>
    <circle cx="800" cy="450" r="${R + e * 1500}" fill="${c2}" opacity="${0.9 * Math.min(1, e * 3)}" filter="url(#cGlow)"/><circle cx="800" cy="450" r="${e * 900}" fill="#fff" opacity="${0.7 * e}"/>`;
  } else if (t < B.g) { // (f) the whole map: the solar system as it is, a flat disk, the heal spiralling out from the Sun and every world lighting as it passes (creator 2026-11-26)
    const D = B.g - B.f, w = k(B.f, B.f + D * 0.62), strobe = t > B.g - D * 0.22 && Math.floor((t - B.f) / 300) % 2 === 1, cx = 800, cy = 470, R9 = [5, 8, 9, 7, 24, 20, 14, 14, 5], front = w * 820;
    g = "";
    let helix = ""; for (let j = 0; j < 60; j++) { const x0 = 800 - j * 14, y0 = 470 + Math.sin(j * 0.45 - t / 600) * (120 - j * 1.6) * 0.3, x1 = 800 - (j + 1) * 14, y1 = 470 + Math.sin((j + 1) * 0.45 - t / 600) * (120 - (j + 1) * 1.6) * 0.3; helix += `<line x1="${x0}" y1="${y0 - 160}" x2="${x1}" y2="${y1 - 160}" stroke="#7f9fd8" stroke-width="1.5" opacity="${0.35 * (1 - j / 60)}"/>`; }
    g += `<g opacity=".7">${helix}<text x="150" y="250" fill="#7f9fd8" font-family="sans-serif" font-size="15" opacity=".8">a flat disk riding around the galaxy, bobbing through its plane</text></g>`;
    let arms = ""; for (let j = 0; j < 4; j++) { let d = ""; for (let q = 0; q <= 40; q++) { const rr = (q / 40) * front, an = j * 1.571 + q * 0.16 - t / 1400; d += `${q ? "L" : "M"}${cx + Math.cos(an) * rr} ${cy + Math.sin(an) * rr * 0.24}`; } arms += `<path d="${d}" fill="none" stroke="#e8ffb0" stroke-width="5" opacity=".55" filter="url(#cGlow)"/><path d="${d}" fill="none" stroke="#fffbe0" stroke-width="1.5" opacity=".9"/>`; }
    g += `<ellipse cx="${cx}" cy="${cy}" rx="${front}" ry="${front * 0.24}" fill="#d8ffb0" opacity="${0.08 + 0.1 * (1 - w)}"/>${arms}<circle cx="${cx}" cy="${cy}" r="${46 + 10 * Math.sin(t / 200)}" fill="${strobe ? "#fff" : "url(#cSun)"}" filter="url(#cGlow)"/><circle cx="${cx}" cy="${cy}" r="40" fill="${strobe ? "#fff" : "url(#cSun)"}"/>`;
    CINE_PLANETS.forEach((PL, i) => { const rx = 95 + i * 80, ry = rx * 0.24, a = i * 1.9 + t / (3000 + i * 1100), x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry, lit = front > rx, r = R9[i];
      g += `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${lit ? "#bfffc8" : "#5a6c88"}" stroke-width="${lit ? 2 : 1.2}" opacity="${lit ? 0.75 : 0.4}"/>`;
      if (lit) g += `<circle cx="${x}" cy="${y}" r="${r * 3 + 6 * Math.sin(t / 160 + i)}" fill="#e8ffb0" opacity=".5" filter="url(#cGlow)"/>`;
      if (PL.ring) g += ringHalf(x, y, r * 2.2, false);
      g += strobe ? `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>` : globe(PL.n.toLowerCase(), x, y, r);
      if (PL.ring) g += ringHalf(x, y, r * 2.2, true);
      PL.m.slice(0, 5).forEach(([, mr, mc], j) => { const ma = j * 2.1 + t / (500 + j * 150), md = r + 6 + j * 4; g += `<circle cx="${x + Math.cos(ma) * md}" cy="${y + Math.sin(ma) * md * 0.5}" r="${Math.max(1.4, mr / 4)}" fill="${lit ? "#fffbe0" : mc}"/>`; });
      g += `<text x="${x}" y="${y + r + 18}" fill="${lit ? "#e8ffb0" : "#9fb4c8"}" font-family="sans-serif" font-size="14" text-anchor="middle">${PL.n}</text>`; });
    g += `<text x="800" y="110" fill="#ffd84a" font-family="monospace" font-size="30" letter-spacing="8" text-anchor="middle" opacity="${k(B.f, B.f + 1500)}">THE MASSIVE HEAL</text><text x="800" y="142" fill="#9fe3e8" font-family="monospace" font-size="16" text-anchor="middle" opacity="${k(B.f + 800, B.f + 2300)}">every world in one flat disk · from the Sun to Pluto · the undead are gone</text>`;
  } else if (t < B.h) g = `<rect width="1600" height="900" fill="#fff"/>`; // (g) the one gigantic flash
  else g = `${earth(700, 500, 260)}${globe("moon", 1250, 250, 70)}<rect width="1600" height="900" fill="#fff" opacity="${1 - k(B.h, B.h + 1800)}"/>`; // (h) Earth and Moon, clean
  return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%"><defs><filter id="cGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="18"/></filter>
  <radialGradient id="cMoon" cx="40%" cy="35%"><stop offset="0" stop-color="#e4e4e8"/><stop offset="1" stop-color="#5e5e66"/></radialGradient><radialGradient id="cSilver" cx="40%" cy="35%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#a8b0c4"/></radialGradient>
  <radialGradient id="cEarth" cx="40%" cy="35%"><stop offset="0" stop-color="#7fc0ff"/><stop offset="1" stop-color="#173a90"/></radialGradient><radialGradient id="cSun"><stop offset="0" stop-color="#fff8d0"/><stop offset=".6" stop-color="#ffb020"/><stop offset="1" stop-color="#ff6a00"/></radialGradient>
  <clipPath id="cMoonClip"><circle cx="800" cy="450" r="300"/></clipPath></defs><rect width="1600" height="900" fill="#02030a"/>${t < B.g || t >= B.h ? stars : ""}${g}</svg>`;
}
