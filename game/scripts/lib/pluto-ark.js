// PLUTO HQ · the three ark floors above the hex city: a GIANT version of the creator's ark, built for mechs,
// with a tinier ark inside every residential block where the people actually live (creator 2026-12-07).
// arkFloors(ctx, put, o) lays all three floors, the two wall ramps, the shaft down to the apron, and returns where pilots land.
import ARC from "./data/arcade.yml";
import { grid, topOf, nearest, R } from "./pluto-ark-shape.js";
const segD = (o, c, ax, az) => { const dx = ax - c.x, dz = az - c.z, t = Math.max(0, Math.min(1, ((o.x - c.x) * dx + (o.z - c.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(o.x - c.x - dx * t, o.z - c.z - dz * t); };
const GEO = "scripts/pluto-ark-geo.js", FROST = "/cdn/value.50ae7fce7f7289cc0657b62c882c9b169ccb0b5bc0e9b80cb7a48524b6d7878e.png";
const TINT = ["#ffffff", "#9fd8a8", "#d8b090"], MINI = ["#ffffff", "#ffe2c0", "#c8e6ff", "#d8ffd0"];
const sign = (t, w, col) => `<svg viewBox='0 0 340 48' width='${w}m' billboard='yaw'><path d='M14 2 H326 L338 24 L326 46 H14 L2 24 Z' fill='#0c0a12' stroke='${col}' stroke-width='3'/><text x='170' y='33' text-anchor='middle' font-family='display' font-size='24' fill='${col}' filter='drop-shadow(0 0 4 ${col})'>${t}</text></svg>`;
export function arkFloors(ctx, put, o) {
  const A = ARC.plutoArk, cx = o.apron.x, cz = o.apron.z, [hw, hd] = A.half, Ys = A.floors, T = A.slabT, RP = A.ramp, w = hw * 2, d = hd * 2, gap = Ys[0] - Ys[1];
  const geo = (part, params, x, y, z, more = {}) => put({ feetPosition: { x: cx + x, y, z: cz + z }, primitive: { kind: "scripted", script: GEO, params: { part, ...params }, seed: more.seed ?? 7 }, physics: more.solid ? "static" : "none", material: more.material ?? { roughness: 0.85, metalness: 0.1, emissiveIntensity: 2.2 }, castShadow: !!more.shadow, receiveShadow: true, ...(more.rotation != null ? { rotation: more.rotation } : {}), ...(more.tags ? { tags: more.tags } : {}) });
  const slot = (r) => r.yaw ? [r.x - RP.w / 2, r.z, r.x + RP.w / 2, r.z + RP.slot] : [r.x, r.z - RP.w / 2, r.x + RP.slot, r.z + RP.w / 2];
  const P = A.pit, holes = [[slot(A.r1)], [slot(A.r2)], [[-P, -P, P, P]]], cuts = [[], [], [A.pitCut]], rooms = [];
  const say = (t, x, y, z, wd = 44, col = "#ffd84a") => put({ feetPosition: { x: cx + x, y, z: cz + z }, vector: sign(t, wd, col) });
  for (let f = 0; f < 3; f++) {
    const y = Ys[f], cut = cuts[f], cells = grid(cut), hue = A.hues[f], SH = [].concat(A.stepH)[f] ?? 5.5, base = { skin: f, cut, stepH: SH, inset: [].concat(A.inset)[f] ?? 7 };
    geo("slab", { w, d, t: T, holes: holes[f] }, 0, y, 0, { solid: true, shadow: true });
    geo("ground", { w, d, holes: holes[f], tex: FROST, tint: TINT[f] }, 0, y, 0);
    geo("hill", base, 0, y, 0, { solid: true, shadow: true });
    geo("city", { ...base, resMax: A.resMax, ceil: f ? gap - T : undefined }, 0, y, 0, { solid: true, shadow: true });
    { const ceil = f ? gap - T : 1e9; // a warm lamp on each 24 m floor of every hollow tower, the same cells pluto-ark-geo.js hollows (creator 2026-12-09 "go for it": inside was only glow strips)
      for (const c of cells) { if (c.col !== 0 || c.lv <= A.resMax) continue; const hs = (k) => { const v = Math.sin(c.q * 12.9898 + c.r * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); }, ty = topOf(c.lv, SH);
        const h = Math.max(8, Math.min(20 + (c.lv - 4) * 7 + hs(1) * 6, ceil - ty - (6 + hs(2) * 6) - 4)); if (!(hs(4) < 0.45 && h >= 24)) continue;
        for (let k = 0; k < Math.floor(h / 24); k++) put({ feetPosition: { x: cx + c.x, y: y + ty + k * 24 + 12, z: cz + c.z }, light: { kind: "point", color: "#ffd8a0", intensity: 30, distance: 48 } }); } }
    geo("frame", { ...base, resMax: A.resMax, ceil: f ? gap - T : undefined }, 0, y, 0, { solid: true, shadow: true }); // the arcology frame off the creator's ark file: elevator cores, plaza columns, trapezoid buttresses, sky-decks
    geo("flora", { ...base, woods: f < 2 ? A.woods : A.woods.slice(0, 3), hw, hd, keepOut: holes[f] }, 0, y, 0);
    // a tinier ark under every residential frame: the people's own town, ants beside a mech
    cells.filter((c) => c.col === 0 && c.lv <= A.resMax).forEach((c, i) => geo("miniark", { scale: A.miniScale }, c.x, y + topOf(c.lv, SH) + 0.05, c.z, { seed: 3, rotation: { yaw: 60 * ((ctx.random() * 6) | 0) }, material: { roughness: 0.8, emissiveIntensity: 2.6, color: MINI[(i + f) % MINI.length] }, tags: ["tinyark"] }));
    // the mound's rim is a cliff (creator 2026-12-07: the stepped hex mound at mech scale): a ramp up from where you arrive and
    // down to where you leave, each off the lowest open terrace nearest the way on, starting on its flat top (past the rim a pilot slid under it), running clear of every block (Savi's picks)
    for (const [ax, az, vx, vz] of A.climbs?.[f] ?? []) { let best = null;
      for (const c of cells) { if (c.col === 0) continue; const dx = ax - c.x, dz = az - c.z, dd = Math.hypot(dx, dz), h = topOf(c.lv, SH), L = h / Math.tan(A.climbDeg * Math.PI / 180);
        if (L + R * 0.35 > dd || cells.some((o) => o !== c && segD(o, c, ax, az) < R * 1.05)) continue;
        const sc = h + Math.hypot(vx - c.x, vz - c.z) * 0.25; if (!best || sc < best.sc) best = { sc, c, ux: dx / dd, uz: dz / dd, h, L }; }
      if (best) geo("climb", { run: best.L, drop: best.h, w: A.ramp.w, yaw: Math.atan2(best.uz, best.ux) * 180 / Math.PI, skin: f }, best.c.x + best.ux * R * 0.35, y + best.h, best.c.z + best.uz * R * 0.35, { solid: true, shadow: true, seed: 1 }); }
    // street crossings and plazas, in walking order
    for (const [rx, rz] of A.rooms[f]) { const c = nearest(cells, rx, rz, 2); rooms.push({ x: cx + c.x, z: cz + c.z, y: y + topOf(c.lv, SH), S: 30 }); }
    if (f === 2) rooms.push({ x: cx + A.forecourt[0], z: cz + A.forecourt[1], y, S: 30 });
    // the wild west at the edges: scrap heaps under a lantern, rope lamps along the way in
    A.scrap.forEach(([sx, sz], i) => { if (i % 3 !== f % 3 || f === 2) geo("scrap", { hue }, sx, y, sz, { seed: 1 + ((i + f) % 4), rotation: { yaw: (i * 77 + f * 40) % 360 } }); });
    geo("lampline", { pts: A.lampline[f], hues: [hue, "#8fe4ff", "#ff7ad9"] }, 0, y, 0);
    // caverns: hex lamps hung from the slab above, three fills so nothing is a void
    if (f > 0) { geo("lamps", { w: w - 120, d: d - 120, nx: 7, nz: 5, drop: 10, hues: [hue, "#fff2d0", f === 1 ? "#ff7ad9" : "#ff5a3a"] }, 0, Ys[f - 1] - T, 0, { material: { roughness: 0.6, emissiveIntensity: 4 } });
      const L = A.lights, at = rooms.slice(-(f === 2 ? 4 : 4)); for (const r of at) put({ feetPosition: { x: r.x, y: r.y + L.up, z: r.z }, light: { kind: "point", color: hue, intensity: L.intensity, distance: L.distance } }); }
    // a hex gate over the first and last crossing of each floor
    const first = rooms[rooms.length - (f === 2 ? 4 : A.rooms[f].length)], last = rooms[rooms.length - (f === 2 ? 2 : 1)];
    for (const [g, i] of [[first, 0], [last, 1]]) geo("gate", { hue, yaw: i * 60 + f * 30 }, g.x - cx + 0.01, g.y, g.z - cz, { seed: 1 });
  }
  // ground floor: the landing pad at the city's north-east edge
  const [sx, sz] = A.start; geo("pad", { r: 30, hue: "#8fe4ff" }, sx, Ys[0], sz, { seed: 1 });
  say("PLUTO HQ · GROUND FLOOR · ARK CITY", sx, Ys[0] + 20, sz + 40, 60, "#8fe4ff");
  // the two wall ramps (each across the floor from where you arrive) and the shaft to the apron
  [A.r1, A.r2].forEach((r, i) => { const y = Ys[i];
    geo("ramp", { run: RP.run, drop: gap, w: RP.w, slot: RP.slot, yaw: r.yaw, hue: "#ffb020" }, r.x, y, r.z, { solid: true, shadow: true, seed: 1 });
    const ux = r.yaw ? 0 : 1, uz = r.yaw ? 1 : 0; say(`DOWN · B${i + 2}`, r.x - ux * 14, y + 18, r.z - uz * 14, 44, "#ffb040");
    say(`${A.names[i + 1]}`, r.x + ux * (RP.run + 30), Ys[i + 1] + 18, r.z + uz * (RP.run + 30), 50, A.hues[i + 1]); });
  const hx = A.helix, top = Ys[2];
  geo("helix", { half: P, w: hx.w, rise: top - o.apron.y, hue: "#ffb020" }, 0, o.apron.y, 0, { solid: true, shadow: true, seed: 1 });
  say("DOWN · B4 · THE HEX CITY", P + 14, top + 18, -P - 14, 50, "#ffb040");
  put({ feetPosition: { x: cx, y: o.apron.y - 3, z: cz }, primitive: { kind: "box", width: 2 * (P + hx.w + 40), height: 3, depth: 2 * (P + hx.w + 40) }, material: { texture: "cdn/texture-riveted-metal-panels.png", wrap: "repeat", repeat: [1 / 8, 1 / 8], color: "#6a6f80", roughness: 0.7, metalness: 0.4 }, physics: "static", receiveShadow: true });
  // the apron's ground (creator 2026-12-07 "there should be dirt and a map here"): packed dirt tracked off the spiral, rubble at the edges, and a YOU ARE HERE board. Sizes Savi's picks
  { const DIRT = { texture: "cdn/texture-packed-dirt-ground-pebbles.png", wrap: "repeat", repeat: [1 / 10, 1 / 10], color: "#8a6a50", roughness: 1 }, R0 = P + hx.w, ay = o.apron.y;
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = R0 + 6 + (i % 3) * 9, s = 14 + (i * 7) % 13;
      put({ feetPosition: { x: cx + Math.cos(a) * r, y: ay + 0.02 + i * 0.01, z: cz + Math.sin(a) * r }, rotation: { yaw: i * 37 }, primitive: { kind: "cylinder", radiusTop: s, radiusBottom: s, height: 0.04, radialSegments: 7 }, material: DIRT, receiveShadow: true }); }
    for (let i = 0; i < 14; i++) { const a = i * 0.45, r = R0 + 30 + (i % 4) * 2.5, s = 1.5 + (i * 5) % 4;
      put({ feetPosition: { x: cx + Math.cos(a) * r, y: ay, z: cz + Math.sin(a) * r }, rotation: { yaw: i * 53, roll: (i % 3) * 8 }, primitive: { kind: "dodecahedron", radius: s }, material: { color: "#5a4a40", roughness: 0.95 }, physics: "static", castShadow: true }); }
    const mx = cx + R0 + 22, mz = cz + 10, fl = ["GROUND FLOOR · ARK CITY", "B2 · GREENHOUSE WARD", "B3 · MECH DEPOT"], cols = ["#8fe4ff", ...A.hues.slice(1)];
    const rows = fl.map((t, i) => `<rect x='${40 + i * 14}' y='${30 + i * 34}' width='${220 - i * 28}' height='22' fill='#141020' stroke='${cols[i] ?? "#ffd84a"}' stroke-width='2'/><text x='150' y='${46 + i * 34}' text-anchor='middle' font-family='sans-serif' font-size='11' fill='${cols[i] ?? "#ffd84a"}'>${t}</text>`).join("")
      + Array.from({ length: 6 }, (_, k) => `<polygon points='${150 - 70 + k * 4},${150 + k * 20} ${150 + 70 - k * 4},${150 + k * 20} ${150 + 60 - k * 4},${165 + k * 20} ${150 - 60 + k * 4},${165 + k * 20}' fill='${k === 5 ? "#3a0e14" : "#1a1826"}' stroke='${k === 5 ? "#ff4a3a" : "#ffb040"}' stroke-width='1.5'/><text x='150' y='${161 + k * 20}' text-anchor='middle' font-family='sans-serif' font-size='9' fill='${k === 5 ? "#ff8a7a" : "#ffd8a0"}'>${k === 5 ? "B9 · THE BOARDROOM" : `B${k + 4} · HEX CITY`}</text>`).join("");
    const svg = `<svg viewBox='0 0 300 290' width='26m'><rect x='3' y='3' width='294' height='284' rx='6' fill='#0a0810' stroke='#ffd84a' stroke-width='4'/><text x='150' y='22' text-anchor='middle' font-family='display' font-size='16' fill='#ffd84a'>PLUTO HQ · DIRECTORY</text>${rows}<path d='M150 128 q 14 6 0 12 q -14 6 0 12' stroke='#ffb020' stroke-width='3' fill='none'/><circle cx='232' cy='157' r='7' fill='#ff3a2a' filter='drop-shadow(0 0 4 #ff3a2a)'/><text x='244' y='147' font-family='display' font-size='10' fill='#ff6a5a'>YOU</text><text x='244' y='159' font-family='display' font-size='10' fill='#ff6a5a'>ARE</text><text x='244' y='171' font-family='display' font-size='10' fill='#ff6a5a'>HERE</text><text x='150' y='280' text-anchor='middle' font-family='sans-serif' font-size='9' fill='#a8a0c0'>stairs down on every floor · executives' level restricted</text></svg>`;
    put({ feetPosition: { x: mx, y: ay, z: mz }, primitive: { kind: "box", width: 1.2, height: 10, depth: 1.2 }, material: { color: "#2a2630", metalness: 0.8, roughness: 0.4 }, physics: "static" });
    put({ feetPosition: { x: mx, y: ay + 22, z: mz }, rotation: { yaw: 90 }, primitive: { kind: "box", width: 28, height: 26, depth: 0.8 }, material: { color: "#1a1622", metalness: 0.6, roughness: 0.5 }, physics: "static", castShadow: true });
    put({ feetPosition: { x: mx - 0.6, y: ay + 22, z: mz }, rotation: { yaw: -90 }, vector: svg });
    put({ feetPosition: { x: mx - 6, y: ay + 34, z: mz }, light: { kind: "spot", color: "#ffe0b0", intensity: 6, distance: 40, angle: 50, penumbra: 0.6, aim: { x: mx, y: ay + 22, z: mz } } }); }
  // the ring cliff: one wall a side, from under B3 to over the ground floor
  const y0 = Ys[2] - T, wh = Ys[0] + A.wallTop - y0, ROCK = { texture: "cdn/texture-frosted-rock-cliff.png", wrap: "repeat", repeat: [1 / 40, 1 / 40], color: "#8a90a0", roughness: 0.95 };
  for (const [x, z, ww, dd] of [[0, -hd - 10, w + 40, 20], [0, hd + 10, w + 40, 20], [-hw - 10, 0, 20, d], [hw + 10, 0, 20, d]]) put({ feetPosition: { x: cx + x, y: y0, z: cz + z }, primitive: { kind: "box", width: ww, height: wh, depth: dd }, material: ROCK, physics: "static", receiveShadow: true });
  // Pluto's own light: a cold dim sun over the ground floor and a faint sky fill so no wall is a black cut-out
  put({ feetPosition: { x: cx, y: Ys[0] + 300, z: cz }, light: { kind: "hemisphere", color: A.sky.fill, intensity: A.sky.fillI } });
  put({ feetPosition: { x: cx + 500, y: Ys[0] + 700, z: cz - 600 }, light: { kind: "directional", color: A.sky.sun, intensity: A.sky.sunI, aim: { x: cx, y: Ys[0], z: cz } } });
  const a1 = A.r1, len = Math.hypot(a1.x - sx, a1.z - sz) || 1;
  return { start: { x: cx + sx, y: Ys[0], z: cz + sz, facing: { x: (a1.x - sx) / len, z: (a1.z - sz) / len } }, rooms, floorYs: [...Ys], ramps: [{ top: { x: cx + a1.x, y: Ys[0], z: cz + a1.z }, yaw: a1.yaw, run: RP.run, drop: gap }, { top: { x: cx + A.r2.x, y: Ys[1], z: cz + A.r2.z }, yaw: A.r2.yaw, run: RP.run, drop: gap }], helix: { x: cx, y: o.apron.y, z: cz, half: P, w: hx.w, rise: top - o.apron.y } };
}
