import { tingsha } from "./lib/tingsha.js";
// Pilot figures: the tiny person who flies each mech, for the gallery stands. params.pilot picks who.
// Mimi Carr (creator 2026-11-19): a mimic with its chest body armored, a wrench in hand, chattering high-pitched nonsense.
// her father was a sentient mimic who ran the train Box Carr. sizes: about 0.9 m tall, a little chest on legs.
function box(ctx, cx, cy, cz, w, h, d, c = 0.02) { // a chamfered box, feet at cy
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h, z0 = cz - d / 2, z1 = cz + d / 2;
  const P = [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];
  for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8]; ctx.quad(a[0], y0, a[1], a[0], y1, a[1], b[0], y1, b[1], b[0], y0, b[1]); }
  for (let i = 1; i < 7; i++) { const a = P[0], b = P[i], e = P[i + 1]; ctx.tri(a[0], y1, a[1], e[0], y1, e[1], b[0], y1, b[1]); ctx.tri(a[0], y0, a[1], b[0], y0, b[1], e[0], y0, e[1]); }
}
function ell(ctx, cx, cy, cz, rx, ry, rz, n = 10) { // an ellipsoid centred at cy
  for (let i = 0; i < n / 2; i++) for (let j = 0; j < n; j++) {
    const p = (a, b) => { const t = Math.PI * a / (n / 2) - Math.PI / 2, f = 2 * Math.PI * b / n; return [cx + rx * Math.cos(t) * Math.cos(f), cy + ry * Math.sin(t), cz + rz * Math.cos(t) * Math.sin(f)]; };
    const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), D = p(i, j + 1);
    ctx.quad(...A, ...D, ...C, ...B);
  }
}
function cyl(ctx, ax, ay, az, bx, by, bz, r, n = 8) { // a rod between two points
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz), ux = dx / L, uy = dy / L, uz = dz / L;
  let px = -uz, py = 0, pz = ux; if (Math.hypot(px, pz) < 1e-3) { px = 1; pz = 0; } const pl = Math.hypot(px, py, pz); px /= pl; py /= pl; pz /= pl;
  const qx = uy * pz - uz * py, qy = uz * px - ux * pz, qz = ux * py - uy * px;
  for (let i = 0; i < n; i++) {
    const a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n, o = (t) => [r * (Math.cos(t) * px + Math.sin(t) * qx), r * (Math.cos(t) * py + Math.sin(t) * qy), r * (Math.cos(t) * pz + Math.sin(t) * qz)];
    const A = o(a), B = o(b);
    ctx.quad(ax + A[0], ay + A[1], az + A[2], bx + A[0], by + A[1], bz + A[2], bx + B[0], by + B[1], bz + B[2], ax + B[0], ay + B[1], az + B[2]);
  }
}
const mirror = (f) => { f(1); f(-1); };

function mimiCarr(ctx) {
  const lod = ctx.lod ?? 1;
  const FLESH = "#c46a84", FLESH2 = "#a8506c", WOOD = "#8a5a2e", DARK = "#5c3a1c", IRON = "#3a3c44", STEEL = "#a8adb8", GOLD = "#d8a838", MAW = "#2a0a10", TONGUE = "#d0607a", TOOTH = "#f2ead8";
  // two nubbly black cartoon legs, Mr. Game & Watch style (creator 2026-11-28): plain round tubes, round black shoe-feet, no toes
  ctx.smooth(); ctx.color("#111114"); ctx.roughness(0.85);
  mirror((s) => { ell(ctx, s * 0.12, 0.17, 0, 0.045, 0.12, 0.045, 10); ell(ctx, s * 0.13, 0.04, -0.03, 0.08, 0.045, 0.11, 12); });
  ctx.flat();
  // the chest body: a wooden box, iron corner bands
  ctx.color(WOOD); box(ctx, 0, 0.3, 0, 0.56, 0.32, 0.4, 0.03);
  if (lod <= 2) { ctx.color(DARK); for (let i = 1; i < 4; i++) box(ctx, 0, 0.3 + i * 0.08, 0, 0.565, 0.006, 0.405, 0.002); } // plank seams
  ctx.color(IRON); ctx.metalness(0.4); ctx.roughness(0.6);
  mirror((s) => { box(ctx, s * 0.27, 0.3, -0.19, 0.04, 0.33, 0.04, 0.01); box(ctx, s * 0.27, 0.3, 0.19, 0.04, 0.33, 0.04, 0.01); box(ctx, s * 0.282, 0.42, 0, 0.012, 0.05, 0.4, 0.005); }); // corner posts and a side strap
  // the armor: a dented steel plate strapped over her front with leather belts, worn like a vest
  ctx.color("#5a3a22"); mirror((s) => box(ctx, s * 0.14, 0.3, 0, 0.04, 0.32, 0.43, 0.005)); // straps around her
  ctx.color(STEEL); ctx.metalness(0.85); ctx.roughness(0.3);
  box(ctx, 0, 0.36, -0.205, 0.38, 0.22, 0.03, 0.05);
  box(ctx, 0, 0.42, -0.222, 0.24, 0.1, 0.015, 0.03); // raised centre plate
  if (lod <= 2) { ctx.color(GOLD); for (const [x, y] of [[-0.16, 0.38], [0.16, 0.38], [-0.16, 0.55], [0.16, 0.55]]) ell(ctx, x, y, -0.225, 0.014, 0.014, 0.01, 6); } // rivets
  ctx.color(GOLD); box(ctx, 0, 0.56, -0.23, 0.08, 0.07, 0.03, 0.01); // the old lock hasp, kept
  ctx.metalness(null); ctx.roughness(null);
  // the maw: lid hinged at the back, open ~35 degrees, rows of teeth, the tongue lolling out the front
  const hy = 0.62, hz = 0.2, open = 35 * Math.PI / 180, lid = (y, z) => [hy + y * Math.cos(open) - (z - hz) * Math.sin(open), hz + (z - hz) * Math.cos(open) + y * Math.sin(open)]; // swings UP about the back hinge (it was folding down into the box)
  ctx.color(MAW); box(ctx, 0, 0.6, 0, 0.5, 0.025, 0.34, 0.02); // dark throat
  // the lid: swung up and back like an open mouth, a thick plank slab you can see from every side
  { const [y0, z0] = lid(0, -0.2), [y1, z1] = lid(0, 0.2), [y2, z2] = lid(0.06, 0.2), [y3, z3] = lid(0.06, -0.2);
    ctx.color(WOOD); for (const [xa, xb] of [[-0.29, 0.29], [0.29, -0.29]]) { ctx.quad(xa, y0, z0, xa, y1, z1, xb, y1, z1, xb, y0, z0); ctx.quad(xa, y3, z3, xb, y3, z3, xb, y2, z2, xa, y2, z2); }
    mirror((sx) => { const x = sx * 0.29; ctx.quad(x, y0, z0, x, y3, z3, x, y2, z2, x, y1, z1); ctx.quad(x, y0, z0, x, y1, z1, x, y2, z2, x, y3, z3); });
    ctx.color(MAW); ctx.quad(-0.27, y0 - 0.002, z0 + 0.01, 0.27, y0 - 0.002, z0 + 0.01, 0.27, y1 - 0.002, z1 - 0.01, -0.27, y1 - 0.002, z1 - 0.01); } // the roof of her mouth
  // the old barrel top above it
  const N = lod <= 2 ? 6 : 3;
  for (let i = 0; i < N; i++) {
    const a0 = Math.PI * i / N, a1 = Math.PI * (i + 1) / N;
    const pt = (a, x) => { const zz = -Math.cos(a) * 0.2, yy = Math.sin(a) * 0.1; const [Y, Z] = lid(yy, zz); return [x, Y, Z]; };
    ctx.color(i === Math.floor(N / 2) ? IRON : WOOD);
    ctx.quad(...pt(a0, -0.28), ...pt(a0, 0.28), ...pt(a1, 0.28), ...pt(a1, -0.28));
    ctx.quad(...pt(a0, 0.28), ...pt(a0, -0.28), ...pt(a1, -0.28), ...pt(a1, 0.28));
  }
  // teeth: a row down from the lid's front lip and a row up from the chest's rim
  ctx.color(TOOTH);
  const T = lod <= 2 ? 7 : 4;
  for (let i = 0; i < T; i++) {
    const x = -0.22 + 0.44 * i / (T - 1);
    { const [Y, Z] = lid(0, -0.19); ctx.tri(x - 0.03, Y, Z, x + 0.03, Y, Z, x, Y - 0.07, Z + 0.02); ctx.tri(x + 0.03, Y, Z, x - 0.03, Y, Z, x, Y - 0.07, Z + 0.02); }
    ctx.tri(x - 0.03, 0.62, -0.18, x, 0.69, -0.17, x + 0.03, 0.62, -0.18); ctx.tri(x + 0.03, 0.62, -0.18, x, 0.69, -0.17, x - 0.03, 0.62, -0.18);
  }
  // the eyes: two yellow glows in the dark under the lid, a little uneven (she's never sure what she's looking at)
  ctx.emissive("#ffd040"); ctx.color("#ffe070");
  ell(ctx, -0.09, 0.71, -0.02, 0.045, 0.04, 0.03, 8); ell(ctx, 0.1, 0.72, -0.02, 0.035, 0.032, 0.03, 8);
  ctx.emissive(null); ctx.color("#1a0a00"); ell(ctx, -0.09, 0.71, -0.05, 0.015, 0.025, 0.01, 6); ell(ctx, 0.1, 0.72, -0.05, 0.012, 0.02, 0.01, 6);
  // the tongue, out over the breastplate, mid-chatter
  ctx.color(TONGUE); ctx.smooth();
  ell(ctx, 0.04, 0.6, -0.2, 0.08, 0.025, 0.09, 10); ell(ctx, 0.06, 0.56, -0.29, 0.06, 0.02, 0.06, 8);
  ctx.flat();
  // arms: pink fleshy limbs out the sides (the creature inside the box); the right holds a big wrench, the left waves mid-babble
  ctx.color(FLESH); ctx.smooth();
  cyl(ctx, 0.28, 0.48, 0, 0.42, 0.36, -0.08, 0.035); cyl(ctx, 0.42, 0.36, -0.08, 0.44, 0.3, -0.2, 0.03);
  cyl(ctx, -0.28, 0.48, 0, -0.42, 0.6, -0.02, 0.035); cyl(ctx, -0.42, 0.6, -0.02, -0.46, 0.75, -0.08, 0.03);
  ctx.color(FLESH2); ell(ctx, 0.44, 0.3, -0.21, 0.05, 0.05, 0.05, 8); ell(ctx, -0.46, 0.77, -0.08, 0.05, 0.05, 0.05, 8); // soft fists
  mirror(() => {}); ctx.flat();
  // the wrench: a long steel handle, an open jaw on top, the knurled worm screw in gold
  ctx.color(STEEL); ctx.metalness(0.9); ctx.roughness(0.25);
  box(ctx, 0.44, 0.08, -0.22, 0.04, 0.42, 0.025, 0.01); // handle, hanging down, head up
  box(ctx, 0.44, 0.48, -0.22, 0.1, 0.06, 0.03, 0.01); // head
  mirror((s) => box(ctx, 0.44 + s * 0.04, 0.54, -0.22, 0.025, 0.07, 0.03, 0.005)); // open jaws
  ctx.color(GOLD); if (lod <= 2) cyl(ctx, 0.41, 0.5, -0.24, 0.47, 0.5, -0.24, 0.012, 6);
  ctx.metalness(null); ctx.roughness(null);
}

// a small person: legs, body, arms, head; the parts that make each one who they are come in by options
function person(ctx, o) {
  const H = o.h, sk = o.skin; ctx.smooth();
  ctx.color(o.boots); mirror((s) => ell(ctx, s * 0.07 * H, 0.04 * H, -0.02 * H, 0.05 * H, 0.04 * H, 0.08 * H, 8));
  ctx.color(o.legs); mirror((s) => cyl(ctx, s * 0.07 * H, 0.06 * H, 0, s * 0.07 * H, 0.46 * H, 0, 0.045 * H, 8));
  const W = o.w ?? 1; ctx.color(o.suit); ell(ctx, 0, 0.62 * H, 0, 0.14 * H * W, 0.2 * H, 0.09 * H * W, 12);
  if (o.trim) { ctx.color(o.trim); ell(ctx, 0, 0.47 * H, 0, 0.145 * H * W, 0.03 * H, 0.095 * H * W, 12); }
  ctx.color(o.suit); mirror((s) => { if (!(o.armOut && s > 0) && !o.noArms) cyl(ctx, s * 0.15 * H * W, 0.76 * H, 0, s * 0.19 * H * W, 0.5 * H, -0.02 * H, 0.035 * H * W, 8); }); // armOut: the right arm is drawn by the caller, raised
  ctx.color(sk); mirror((s) => { if (!(o.armOut && s > 0) && !o.noArms) ell(ctx, s * 0.19 * H * W, 0.48 * H, -0.02 * H, 0.03 * H, 0.03 * H, 0.03 * H, 6); });
  ell(ctx, 0, 0.92 * H, 0, 0.1 * H * (o.headW ?? 1), 0.12 * H, 0.1 * H, 12);
  if (o.ears) mirror((s) => { ctx.tri(s * 0.09 * H, 0.95 * H, 0.01 * H, s * 0.09 * H, 0.89 * H, 0.03 * H, s * 0.22 * H, 1.02 * H, 0.02 * H); ctx.tri(s * 0.09 * H, 0.89 * H, 0.03 * H, s * 0.09 * H, 0.95 * H, 0.01 * H, s * 0.22 * H, 1.02 * H, 0.02 * H); });
  ctx.color("#1a1a22"); mirror((s) => ell(ctx, s * 0.035 * H, 0.94 * H, -0.095 * H, 0.012 * H, 0.016 * H, 0.008 * H, 6));
  ctx.color(o.hair); ell(ctx, 0, 0.97 * H, 0.015 * H, 0.105 * H * (o.headW ?? 1), 0.09 * H, 0.1 * H, 12);
  if (o.longHair) ell(ctx, 0, 0.82 * H, 0.07 * H, 0.09 * H, 0.16 * H, 0.04 * H, 10);
  if (o.beard) { ctx.color(o.beard); ell(ctx, 0, 0.84 * H, -0.06 * H, 0.08 * H, 0.08 * H, 0.05 * H, 10); }
  if (o.hat) { ctx.color(o.hat); const n = 10, r = 0.115 * H, y0 = 1.0 * H, tip = [0, 1.36 * H, 0.08 * H]; // a tall pointed gnome cap, tip flopping back
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, b = 2 * Math.PI * (i + 1) / n; ctx.tri(Math.cos(a) * r, y0, Math.sin(a) * r, ...tip, Math.cos(b) * r, y0, Math.sin(b) * r); ctx.tri(Math.cos(a) * r, y0, Math.sin(a) * r, Math.cos(b) * r, y0, Math.sin(b) * r, ...tip); } }
  ctx.flat();
}
// Gate 2's pilot (creator): Chirico Varthalon, an elf samurai from the Moon in Mountain Plate, with two swords and a bow and arrows. red lamellar like Gate 2, light-blue skirt plates, gold trim
const elf = (ctx) => { const H = 1.12;
  person(ctx, { h: H, w: 0.9, skin: "#f0d6c4", suit: "#a82222", trim: "#c83030", legs: "#8a1a1a", boots: "#4a2a16", hair: "#e8eaf2", longHair: true, ears: true });
  ctx.smooth();
  ctx.color("#b82828"); mirror((s) => { ell(ctx, s * 0.15 * H, 0.75 * H, 0, 0.08 * H, 0.06 * H, 0.09 * H, 10); // big sode shoulder plates
    for (let k = 0; k < 3; k++) { ctx.color(k % 2 ? "#e04040" : "#b82828"); ell(ctx, s * 0.17 * H, (0.7 - k * 0.04) * H, 0, 0.075 * H, 0.012 * H, 0.08 * H, 8); } });
  for (let k = 0; k < 4; k++) { ctx.color(k % 2 ? "#c83030" : "#8a1a1a"); ell(ctx, 0, (0.72 - k * 0.055) * H, 0, 0.135 * H, 0.012 * H, 0.09 * H, 12); } // mountain-plate lamellar bands
  ctx.color("#9a1e1e"); for (let i = -2; i <= 2; i++) { const a = i * 0.55; ell(ctx, Math.sin(a) * 0.12 * H, 0.4 * H, -Math.cos(a) * 0.08 * H, 0.05 * H, 0.07 * H, 0.02 * H, 8); ell(ctx, Math.sin(a) * 0.12 * H, 0.4 * H, Math.cos(a) * 0.08 * H, 0.05 * H, 0.07 * H, 0.02 * H, 8); } // light-blue kusazuri skirt plates
  ctx.color("#b82828"); ell(ctx, 0, 1.02 * H, 0.0, 0.12 * H, 0.05 * H, 0.12 * H, 12); // kabuto bowl over the silver hair
  ctx.color("#d8b860"); mirror((s) => cyl(ctx, s * 0.03 * H, 1.05 * H, -0.1 * H, s * 0.12 * H, 1.16 * H, -0.12 * H, 0.008 * H, 4)); // gold crest horns
  ctx.color("#141418"); cyl(ctx, 0.13 * H, 0.5 * H, -0.04 * H, -0.2 * H, 0.42 * H, 0.1 * H, 0.012 * H, 6); cyl(ctx, 0.13 * H, 0.47 * H, -0.02 * H, -0.12 * H, 0.42 * H, 0.08 * H, 0.011 * H, 6); // katana and wakizashi at the left hip
  ctx.color("#d8b860"); ell(ctx, 0.1 * H, 0.495 * H, -0.03 * H, 0.012 * H, 0.025 * H, 0.025 * H, 6); ell(ctx, 0.1 * H, 0.465 * H, -0.012 * H, 0.01 * H, 0.02 * H, 0.02 * H, 6);
  ctx.color("#6a3a1a"); const bowP = []; for (let i = 0; i <= 8; i++) { const t = i / 8 - 0.5; bowP.push([-0.12 * H + t * 0.5 * H, (0.62 + t * 0.6) * H, 0.13 * H + (0.25 - t * t) * 0.12 * H]); } // the bow slung on the back
  for (let i = 0; i < 8; i++) cyl(ctx, ...bowP[i], ...bowP[i + 1], 0.01 * H, 5);
  ctx.color("#3a2a1a"); cyl(ctx, 0.07 * H, 0.5 * H, 0.1 * H, 0.12 * H, 0.82 * H, 0.11 * H, 0.03 * H, 8); // quiver
  ctx.color("#e8eaf2"); for (let k = 0; k < 3; k++) cyl(ctx, (0.11 + k * 0.012) * H, 0.82 * H, 0.11 * H, (0.12 + k * 0.012) * H, 0.88 * H, 0.11 * H, 0.008 * H, 4); // fletching
  ctx.flat();
};
// Gate 3's pilot (creator): Poshment Tell, a gnome (Earth or Venus, laid back, tired of fighting) in full plate armor with a halberd and a bow and arrows. steel plate, teal tabard like Gate 3, red boots
const gnome = (ctx) => { const H = 0.72, steel = "#9cc8f0";
  person(ctx, { h: H, w: 1.15, skin: "#e8b89a", suit: steel, trim: "#bfe0ff", legs: steel, boots: "#7ab0e0", hair: "#8a6a4a", beard: "#d8d4cc", headW: 1.25 });
  ctx.smooth(); ctx.color(steel);
  mirror((s) => { ell(ctx, s * 0.17 * H, 0.76 * H, 0, 0.08 * H, 0.06 * H, 0.08 * H, 10); ell(ctx, s * 0.2 * H, 0.6 * H, -0.01 * H, 0.04 * H, 0.04 * H, 0.04 * H, 8); ell(ctx, s * 0.07 * H, 0.28 * H, -0.03 * H, 0.04 * H, 0.04 * H, 0.03 * H, 8); }); // pauldrons, couters, poleyns
  ell(ctx, 0, 1.0 * H, 0.01 * H, 0.13 * H, 0.08 * H, 0.13 * H, 12); // sallet helm over the hair, face and beard left showing
  ctx.color("#7ab8e8"); ell(ctx, 0, 0.55 * H, -0.06 * H, 0.08 * H, 0.15 * H, 0.03 * H, 10); // light blue tabard
  ctx.color("#6a4a2a"); cyl(ctx, 0.24 * H, 0.0, -0.06 * H, 0.24 * H, 1.6 * H, -0.06 * H, 0.016 * H, 6); // halberd haft, taller than him
  ctx.color("#d0d6de"); ctx.flat(); { const x = 0.24 * H, z = -0.06 * H, y = 1.5 * H; ctx.tri(x, y, z, x + 0.16 * H, y - 0.06 * H, z, x + 0.16 * H, y + 0.1 * H, z); ctx.tri(x, y, z, x + 0.16 * H, y + 0.1 * H, z, x + 0.16 * H, y - 0.06 * H, z); ctx.tri(x - 0.02 * H, y + 0.06 * H, z, x + 0.02 * H, y + 0.06 * H, z, x, y + 0.24 * H, z); ctx.tri(x + 0.02 * H, y + 0.06 * H, z, x - 0.02 * H, y + 0.06 * H, z, x, y + 0.24 * H, z); ctx.tri(x, y + 0.02 * H, z, x - 0.08 * H, y - 0.02 * H, z, x, y - 0.04 * H, z); ctx.tri(x - 0.08 * H, y - 0.02 * H, z, x, y + 0.02 * H, z, x, y - 0.04 * H, z); } // axe blade, spike, back hook
  ctx.smooth(); ctx.color("#6a3a1a"); const bp = []; for (let k = 0; k <= 8; k++) { const t = k / 8 - 0.5; bp.push([-0.1 * H + t * 0.45 * H, (0.62 + t * 0.55) * H, 0.14 * H + (0.25 - t * t) * 0.12 * H]); }
  for (let k = 0; k < 8; k++) cyl(ctx, ...bp[k], ...bp[k + 1], 0.012 * H, 5); // bow on his back
  ctx.color("#3a2a1a"); cyl(ctx, 0.08 * H, 0.45 * H, 0.12 * H, 0.12 * H, 0.8 * H, 0.13 * H, 0.035 * H, 8); ctx.color("#e8eaf2"); for (let k = 0; k < 3; k++) cyl(ctx, (0.11 + k * 0.014) * H, 0.8 * H, 0.13 * H, (0.12 + k * 0.014) * H, 0.87 * H, 0.13 * H, 0.009 * H, 4); // quiver
  ctx.flat();
};
// Gate 1's pilot (creator): Azua Wrobaj, "Coin Shot", laundromat owner and superhero from SpaceTime Metro: grey hood, kevlar plates, red chest coin, coin-tube belt, khaki legs, grey mist tassels on the arms
// Gate 1's pilot (creator): Azua Wrobaj, "Coin Shot". slight of build, tan skin, Mistborn-like; outfit almost matching Gate 1's top half:
// black hood and shoulders, red scaled torso, the red "1" coin, light-blue pouch belt, and the grey ragged mistcloak tassels from the mech's mantle
const coinshot = (ctx) => { const H = 1.05, W = 0.78, sk = "#b98a62";
  person(ctx, { h: H, w: W, skin: sk, suit: "#141418", trim: "#26272e", legs: "#1c1d22", boots: "#141418", hair: "#141418" });
  ctx.smooth();
  ctx.color("#18191e"); mirror((s) => ell(ctx, s * 0.1 * H * W, 0.77 * H, 0, 0.07 * H, 0.05 * H, 0.08 * H, 10)); // black shoulders
  ell(ctx, 0, 0.97 * H, 0.02 * H, 0.12 * H, 0.14 * H, 0.115 * H, 12); // black hood
  ctx.color(sk); ell(ctx, 0, 0.92 * H, -0.055 * H, 0.075 * H, 0.09 * H, 0.06 * H, 10);
  ctx.color("#e8c040"); mirror((s) => ell(ctx, s * 0.033 * H, 0.94 * H, -0.112 * H, 0.012 * H, 0.012 * H, 0.008 * H, 6)); // the mech's yellow eyes, as a glint
  ctx.color("#c8202a"); cyl(ctx, 0.04 * H, 0.7 * H, -0.075 * H, 0.04 * H, 0.7 * H, -0.095 * H, 0.03 * H, 12); // red "1" coin
  ctx.color("#e8c040"); cyl(ctx, 0.04 * H, 0.7 * H, -0.096 * H, 0.04 * H, 0.7 * H, -0.1 * H, 0.012 * H, 6);
  ctx.color("#2a2b32"); ell(ctx, 0, 0.58 * H, -0.075 * H, 0.018 * H, 0.018 * H, 0.012 * H, 8); // pink belly gem
  ctx.color("#1c1d22"); for (let i = -2; i <= 2; i++) { const a = i * 0.45; cyl(ctx, Math.sin(a) * 0.115 * H, 0.44 * H, -Math.cos(a) * 0.075 * H, Math.sin(a) * 0.115 * H, 0.51 * H, -Math.cos(a) * 0.075 * H, 0.018 * H, 6); } // pouches, coin tubes inside
  ctx.smooth(); ctx.color("#a8acb4"); ell(ctx, 0, 0.79 * H, 0.005 * H, 0.165 * H * W / 0.78, 0.045 * H, 0.105 * H, 14); // mantle: the cloak wraps over both shoulders (creator 11-19)
  ctx.flat(); ctx.color("#a8acb4"); // mistcloak: grey tassels hang from the mantle all round, back and sides, wrapping to the chest (creator 11-19)
  for (let k = 0; k < 13; k++) { const t = k / 12, a = Math.PI * (-0.12 + 1.24 * t), x = Math.cos(a) * 0.16 * H, z = Math.sin(a) * 0.1 * H + 0.01 * H, len = (Math.sin(a) > 0 ? 0.42 : 0.22) + 0.12 * ((k * 37) % 5) / 4;
    const x2 = x * 1.35, z2 = z * 1.4 + 0.03 * H, y0 = 0.8 * H, y1 = (0.8 - len) * H, d = 0.035 * H;
    ctx.tri(x - d, y0, z, x + d, y0, z, x2, y1, z2); ctx.tri(x + d, y0, z, x - d, y0, z, x2, y1, z2); }
  mirror((s) => { for (let k = 0; k < 3; k++) { const z = (k - 1) * 0.02 * H, y = 0.72 - k * 0.05; ctx.tri(s * 0.14 * H, y * H, z, s * 0.15 * H, (y - 0.03) * H, z, s * 0.22 * H, (y - 0.24) * H, z + 0.02 * H); ctx.tri(s * 0.15 * H, (y - 0.03) * H, z, s * 0.14 * H, y * H, z, s * 0.22 * H, (y - 0.24) * H, z + 0.02 * H); } }); // tassels off the arms
};
// JunkDog's pilot (creator 2026-11-20): Kajune Mizuki 水木華寿音, family from Iga. tiny, slight; a Votoms-style jockey suit:
// orange flight suit as on the card (creator 2026-11-20), tan padded vest and harness, dark gloves and boots; a short black bob with straight bangs. kanji for her given name: my pick
const jockey = (ctx) => { const H = 0.95, W = 0.8, sk = "#efd2b8", hair = "#0c0c10";
  person(ctx, { h: H, w: W, skin: sk, suit: "#e0702a", trim: "#b8541c", legs: "#d0641f", boots: "#24201c", hair, headW: 0.95 });
  ctx.smooth();
  ctx.color(hair); // the bob: one shell round the head, face left open, cut level at the chin; straight bangs to the brows
  ell(ctx, 0, 0.92 * H, 0.025 * H, 0.112 * H, 0.122 * H, 0.105 * H, 16);
  ell(ctx, 0, 0.995 * H, -0.065 * H, 0.092 * H, 0.04 * H, 0.04 * H, 12);
  ctx.color("#3a2a20"); mirror((s) => ell(ctx, s * 0.035 * H, 0.958 * H, -0.098 * H, 0.016 * H, 0.004 * H, 0.004 * H, 6)); // brows under the bangs
  ctx.color("#8a7a52"); ell(ctx, 0, 0.64 * H, -0.01 * H, 0.125 * H * W, 0.14 * H, 0.098 * H * W, 12); // tan padded vest
  ctx.color("#6a5e3e"); for (let k = 0; k < 3; k++) ell(ctx, 0, (0.58 + k * 0.06) * H, -0.08 * H * W, 0.1 * H * W, 0.008 * H, 0.012 * H, 10); // vest quilting
  ctx.color("#2a2a26"); ell(ctx, 0, 0.475 * H, 0, 0.125 * H * W, 0.022 * H, 0.085 * H * W, 12); // belt
  ctx.color("#6a6e72"); ell(ctx, 0, 0.475 * H, -0.075 * H, 0.025 * H, 0.02 * H, 0.012 * H, 8); // buckle
  ctx.color("#d0641f"); ell(ctx, 0, 0.8 * H, 0, 0.07 * H, 0.025 * H, 0.06 * H, 10); // high suit collar
  ctx.color("#24201c"); mirror((s) => ell(ctx, s * 0.19 * H * W, 0.48 * H, -0.02 * H, 0.034 * H, 0.034 * H, 0.034 * H, 6)); // gloves
  mirror((s) => cyl(ctx, s * 0.07 * H, 0.04 * H, 0, s * 0.07 * H, 0.2 * H, 0, 0.052 * H, 8)); // tall boots
  ctx.color("#b8541c"); ell(ctx, -0.11 * H, 0.32 * H, 0, 0.018 * H, 0.05 * H, 0.035 * H, 8); // thigh pocket
  ctx.flat();
};
// BeetleBirdMan's pilot (creator 2026-11-20, "beetle bird man is THIS guy", their own photos): long brown hair, full red-brown beard,
// alpenflage hooded field jacket with chest harness and a stars-and-stripes strap, green cap with a red patch, grey digital camo pants, blue sneakers; right fist up
const birdman = (ctx) => { const H = 1.15, sk = "#e6bfa4", beard = "#7a4626", tan = "#cdb48c", G = "#5e7a3e", R = "#c4402a", B = "#4a3424";
  const camo = (pts, rx, ry, rz) => { const cs = [G, R, B, G, R]; pts.forEach(([x, y, z], i) => { ctx.color(cs[i % 5]); ell(ctx, x * H, y * H, z * H, rx * H, ry * H, rz * H, 6); }); };
  ctx.smooth();
  ctx.color("#2e4a7a"); mirror((s) => ell(ctx, s * 0.075 * H, 0.035 * H, -0.02 * H, 0.05 * H, 0.035 * H, 0.085 * H, 8)); // blue sneakers
  ctx.color("#eeeeea"); mirror((s) => ell(ctx, s * 0.075 * H, 0.012 * H, -0.02 * H, 0.052 * H, 0.012 * H, 0.087 * H, 8)); // white soles
  ctx.color("#6a5440"); mirror((s) => cyl(ctx, s * 0.075 * H, 0.06 * H, 0, s * 0.075 * H, 0.085 * H, 0, 0.056 * H, 8)); // brown cuffs at the ankle
  ctx.color("#8a9088"); mirror((s) => cyl(ctx, s * 0.075 * H, 0.085 * H, 0, s * 0.08 * H, 0.53 * H, 0, 0.062 * H, 8)); // baggy grey digital camo cargo pants
  mirror((s) => { for (let k = 0; k < 40; k++) { const a = k * 2.399, y = 0.1 + ((k * 23) % 31) / 31 * 0.42; ctx.color(["#9ea398", "#6e746c", "#b4b8ae"][k % 3]); box(ctx, (s * 0.078 + Math.cos(a) * 0.058) * H, y * H, Math.sin(a) * 0.058 * H, 0.022 * H, 0.016 * H, 0.012 * H, 0.002 * H); } }); // digital camo pixels
  ctx.color("#6e746c"); mirror((s) => { ell(ctx, s * 0.135 * H, 0.32 * H, -0.005 * H, 0.022 * H, 0.06 * H, 0.045 * H, 8); for (let k = 0; k < 5; k++) ell(ctx, s * (0.07 + (k % 3) * 0.015) * H, (0.16 + k * 0.08) * H, -0.06 * H, 0.012 * H, 0.016 * H, 0.004 * H, 6); }); // cargo pockets, pixel patches
  ctx.color("#1a1a1a"); ell(ctx, -0.075 * H, 0.3 * H, -0.062 * H, 0.02 * H, 0.025 * H, 0.006 * H, 6); // the knee tear
  ctx.color(tan); box(ctx, 0, 0.47 * H, 0, 0.32 * H, 0.3 * H, 0.2 * H, 0.05 * H); ell(ctx, 0, 0.77 * H, 0, 0.165 * H, 0.05 * H, 0.1 * H, 12); mirror((s) => ell(ctx, s * 0.15 * H, 0.77 * H, 0, 0.05 * H, 0.05 * H, 0.06 * H, 8)); // loose field jacket, rounded shoulders
  for (let k = 0; k < 130; k++) { const t = (k * 0.618) % 1, y = 0.49 + ((k * 37) % 29) / 29 * 0.3, per = t * 4; let x, z; // camo blobs all round the jacket: front, side, back, side
    if (per < 1) { x = (per - 0.5) * 0.3; z = -0.103; } else if (per < 2) { x = 0.163; z = (per - 1.5) * 0.19; } else if (per < 3) { x = (2.5 - per) * 0.3; z = 0.103; } else { x = -0.163; z = (3.5 - per) * 0.19; }
    ctx.color([R, G, R, B, R][k % 5]); ell(ctx, x * H, y * H, z * H, (0.022 + (k % 3) * 0.008) * H, (0.016 + (k % 4) * 0.005) * H, 0.01 * H, 6); }
  ctx.color("#b8a07a"); mirror((s) => { box(ctx, s * 0.075 * H, 0.52 * H, -0.105 * H, 0.1 * H, 0.08 * H, 0.02 * H, 0.008 * H); box(ctx, s * 0.075 * H, 0.66 * H, -0.105 * H, 0.08 * H, 0.07 * H, 0.02 * H, 0.008 * H); }); // flap pockets
  ctx.color(G); ell(ctx, -0.07 * H, 0.57 * H, -0.117 * H, 0.025 * H, 0.015 * H, 0.004 * H, 4); ctx.color(R); ell(ctx, 0.08 * H, 0.7 * H, -0.117 * H, 0.022 * H, 0.014 * H, 0.004 * H, 4);
  ctx.color("#e8e4da"); mirror((s) => cyl(ctx, s * 0.03 * H, 0.5 * H, -0.1 * H, s * 0.035 * H, 0.43 * H, -0.105 * H, 0.004 * H, 4)); // hem drawstrings
  ctx.color("#2a2622"); mirror((s) => { cyl(ctx, s * 0.1 * H, 0.81 * H, -0.06 * H, s * 0.1 * H, 0.78 * H, -0.106 * H, 0.009 * H, 4); cyl(ctx, s * 0.1 * H, 0.78 * H, -0.106 * H, s * 0.1 * H, 0.58 * H, -0.106 * H, 0.009 * H, 4); }); // pack straps over the shoulders
  cyl(ctx, -0.1 * H, 0.69 * H, -0.108 * H, 0.1 * H, 0.69 * H, -0.108 * H, 0.008 * H, 4); ctx.color("#111"); box(ctx, 0, 0.68 * H, -0.112 * H, 0.03 * H, 0.02 * H, 0.008 * H, 0.002 * H); // chest strap and buckle
  ctx.color("#d8c49a"); box(ctx, -0.1 * H, 0.74 * H, -0.118 * H, 0.025 * H, 0.03 * H, 0.006 * H, 0.002 * H); // the tag the flag hangs from
  ctx.flat(); { const x = -0.1 * H, z = -0.124 * H, w = 0.016 * H; // stars-and-stripes strap off the wearer's left shoulder strap, past the hem
    ctx.color("#24408a"); ctx.quad(x - w, 0.74 * H, z, x - w, 0.56 * H, z, x + w, 0.56 * H, z, x + w, 0.74 * H, z);
    for (let k = 0; k < 6; k++) { const y0 = (0.56 - k * 0.025) * H; ctx.color(k % 2 ? "#f2f2ee" : "#c0262a"); ctx.quad(x - w, y0, z, x - w, y0 - 0.025 * H, z, x + w, y0 - 0.025 * H, z, x + w, y0, z); }
    ctx.color("#f2f2ee"); for (let k = 0; k < 5; k++) { const y = (0.72 - k * 0.034) * H, r = 0.006 * H; ctx.tri(x, y + r, z - 0.002 * H, x - r, y - r, z - 0.002 * H, x + r, y - r, z - 0.002 * H); } }
  ctx.smooth();
  // the raised right arm (+X): upper arm out and down to the elbow, forearm up, fist beside the head
  const sh = [0.16, 0.78, 0], el = [0.26, 0.66, -0.03], wr = [0.24, 0.9, -0.05], L = (v) => v.map((n) => n * H);
  ctx.color(tan); cyl(ctx, ...L(sh), ...L(el), 0.045 * H, 8); ell(ctx, ...L(el), 0.045 * H, 0.045 * H, 0.045 * H, 8); cyl(ctx, ...L(el), ...L(wr), 0.042 * H, 8);
  for (const [p0, p1] of [[sh, el], [el, wr]]) for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, a = k * 2.1; ctx.color([R, G, R][k % 3]); ell(ctx, (p0[0] + (p1[0] - p0[0]) * t + Math.cos(a) * 0.04) * H, (p0[1] + (p1[1] - p0[1]) * t) * H, (p0[2] + (p1[2] - p0[2]) * t + Math.sin(a) * 0.04) * H, 0.02 * H, 0.02 * H, 0.012 * H, 6); }
  ctx.color(R); ell(ctx, 0.21 * H, 0.72 * H, -0.02 * H, 0.03 * H, 0.025 * H, 0.04 * H, 6); ctx.color(G); ell(ctx, 0.255 * H, 0.77 * H, -0.06 * H, 0.025 * H, 0.03 * H, 0.03 * H, 6);
  ctx.color("#6a5440"); cyl(ctx, 0.245 * H, 0.84 * H, -0.045 * H, 0.24 * H, 0.91 * H, -0.05 * H, 0.04 * H, 8); // long knit cuff
  ctx.color(sk); ell(ctx, 0.24 * H, 0.925 * H, -0.05 * H, 0.04 * H, 0.042 * H, 0.04 * H, 8);
  // the left arm (-X): elbow out, fist clenched at the hip
  const lsh = [-0.16, 0.78, 0], lel = [-0.23, 0.62, 0.0], lwr = [-0.2, 0.47, -0.03];
  ctx.color(tan); cyl(ctx, ...L(lsh), ...L(lel), 0.045 * H, 8); ell(ctx, ...L(lel), 0.045 * H, 0.045 * H, 0.045 * H, 8); cyl(ctx, ...L(lel), ...L(lwr), 0.042 * H, 8);
  for (const [p0, p1] of [[lsh, lel], [lel, lwr]]) for (let k = 0; k < 6; k++) { const t = (k + 0.5) / 6, a = k * 2.1 + 1; ctx.color([R, B, R][k % 3]); ell(ctx, (p0[0] + (p1[0] - p0[0]) * t + Math.cos(a) * 0.04) * H, (p0[1] + (p1[1] - p0[1]) * t) * H, (p0[2] + (p1[2] - p0[2]) * t + Math.sin(a) * 0.04) * H, 0.02 * H, 0.02 * H, 0.012 * H, 6); }
  ctx.color(B); ell(ctx, -0.2 * H, 0.7 * H, -0.03 * H, 0.03 * H, 0.03 * H, 0.04 * H, 6);
  ctx.color("#6a5440"); cyl(ctx, -0.22 * H, 0.56 * H, -0.01 * H, -0.205 * H, 0.48 * H, -0.03 * H, 0.04 * H, 8);
  ctx.color(sk); ell(ctx, -0.2 * H, 0.45 * H, -0.03 * H, 0.035 * H, 0.04 * H, 0.035 * H, 6);
  if (ctx.params.chimes) tingsha(ctx, -.2*H, .45*H, -.052*H, .57*H);
  // head inside the hood: the hood a shell behind and around, the face set forward in its opening
  ctx.color(tan); ell(ctx, 0, 0.935 * H, -0.01 * H, 0.088 * H, 0.105 * H, 0.088 * H, 12); // hood shell, snug, up over the cap
  for (let k = 0; k < 14; k++) { const a = 2 * Math.PI * k / 14; ctx.color(tan); ell(ctx, Math.cos(a) * 0.075 * H, (0.915 + Math.sin(a) * 0.085) * H, -0.078 * H, 0.022 * H, 0.022 * H, 0.016 * H, 6); } // the hood's rim ringing the face
  for (let k = 0; k < 22; k++) { const a = k * 2.399, h = 0.84 + ((k * 37) % 19) / 19 * 0.18, r = Math.sqrt(Math.max(0, 1 - ((h - 0.935) / 0.105) ** 2)); if (Math.sin(a) < 0.1) continue; ctx.color([R, G, R, B][k % 4]); ell(ctx, Math.cos(a) * 0.088 * r * H, h * H, (-0.01 + Math.sin(a) * 0.088 * r) * H, 0.02 * H, 0.016 * H, 0.02 * H, 6); } // camo over the hood
  ctx.color("#3c2818"); ell(ctx, 0, 0.9 * H, -0.04 * H, 0.072 * H, 0.09 * H, 0.05 * H, 10); // shadowed hood opening, hair inside
  ctx.color(sk); ell(ctx, 0, 0.92 * H, -0.055 * H, 0.055 * H, 0.068 * H, 0.04 * H, 10); // face
  ctx.color("#1a1a22"); mirror((s) => ell(ctx, s * 0.022 * H, 0.93 * H, -0.093 * H, 0.008 * H, 0.008 * H, 0.004 * H, 6));
  ctx.color("#5a3a22"); mirror((s) => ell(ctx, s * 0.022 * H, 0.945 * H, -0.092 * H, 0.012 * H, 0.003 * H, 0.004 * H, 4)); // brows
  ctx.color(beard); ell(ctx, 0, 0.86 * H, -0.07 * H, 0.055 * H, 0.075 * H, 0.04 * H, 10); // long scraggly beard
  ell(ctx, 0, 0.8 * H, -0.08 * H, 0.03 * H, 0.04 * H, 0.025 * H, 8); ell(ctx, 0, 0.9 * H, -0.098 * H, 0.032 * H, 0.009 * H, 0.008 * H, 8); // tuft and moustache
  ctx.color("#1e7a6a"); ell(ctx, 0, 0.982 * H, -0.06 * H, 0.06 * H, 0.022 * H, 0.035 * H, 10); ell(ctx, 0, 0.968 * H, -0.1 * H, 0.055 * H, 0.007 * H, 0.03 * H, 10); // teal cap and brim under the hood
  ctx.color("#c0262a"); box(ctx, 0, 0.972 * H, -0.093 * H, 0.026 * H, 0.016 * H, 0.006 * H, 0.002 * H); // red patch
  ctx.flat();
};
// a helmeted gunman: shared by the SKS trooper and the Djinn's pilot. o: suit, plate, helmet, visor, gun ("pistol" | "uzi")
const gunman = (ctx, o) => { const H = 1.1;
  person(ctx, { h: H, w: 0.95, skin: "#d8b090", suit: o.suit, trim: o.plate, legs: o.suit, boots: "#121214", hair: "#2a2018", armOut: true });
  ctx.smooth();
  ctx.color(o.plate); box(ctx, 0, 0.5 * H, 0, 0.3 * H, 0.28 * H, 0.21 * H, 0.03 * H); // armored vest
  for (let i = -1; i <= 1; i++) box(ctx, i * 0.08 * H, 0.54 * H, -0.11 * H, 0.06 * H, 0.08 * H, 0.03 * H, 0.008 * H); // mag pouches
  mirror((s) => { ell(ctx, s * 0.16 * H, 0.77 * H, 0, 0.06 * H, 0.045 * H, 0.07 * H, 8); ell(ctx, s * 0.07 * H, 0.27 * H, -0.035 * H, 0.04 * H, 0.04 * H, 0.03 * H, 8); }); // shoulder plates, knee pads
  ctx.color(o.helmet); ell(ctx, 0, 0.97 * H, 0.005 * H, 0.125 * H, 0.1 * H, 0.125 * H, 14); ell(ctx, 0, 0.92 * H, 0.03 * H, 0.12 * H, 0.06 * H, 0.1 * H, 12); // armored helmet
  ctx.color(o.visor); ell(ctx, 0, 0.915 * H, -0.1 * H, 0.09 * H, 0.05 * H, 0.04 * H, 12); // visor, out past the shell
  if (o.badge) { ctx.color(o.badge); box(ctx, -0.12 * H, 0.66 * H, -0.12 * H, 0.04 * H, 0.03 * H, 0.006 * H, 0.002 * H); }
  ctx.color(o.suit); cyl(ctx, 0.15 * H, 0.76 * H, 0, 0.14 * H, 0.68 * H, -0.19 * H, 0.035 * H, 8); // gun arm forward
  ctx.color("#18181a"); ell(ctx, 0.14 * H, 0.68 * H, -0.2 * H, 0.03 * H, 0.03 * H, 0.03 * H, 6); // glove
  ctx.color("#141416");
  if (o.gun === "uzi") { box(ctx, 0.14 * H, 0.68 * H, -0.36 * H, 0.04 * H, 0.06 * H, 0.2 * H, 0.004 * H); box(ctx, 0.14 * H, 0.6 * H, -0.24 * H, 0.03 * H, 0.09 * H, 0.035 * H, 0.004 * H); box(ctx, 0.14 * H, 0.56 * H, -0.32 * H, 0.025 * H, 0.12 * H, 0.03 * H, 0.004 * H); cyl(ctx, 0.14 * H, 0.71 * H, -0.46 * H, 0.14 * H, 0.71 * H, -0.5 * H, 0.008 * H, 6); } // receiver, grip, mag, barrel
  else { box(ctx, 0.14 * H, 0.69 * H, -0.32 * H, 0.03 * H, 0.04 * H, 0.14 * H, 0.004 * H); box(ctx, 0.14 * H, 0.63 * H, -0.22 * H, 0.028 * H, 0.07 * H, 0.035 * H, 0.004 * H); } // pistol
  ctx.flat();
};
// SKS Ace's pilot (creator 2026-11-20): a random grunt, armored helmet, handgun. navy and amber visor: my picks
const grunt = (ctx) => gunman(ctx, { suit: "#2a3448", plate: "#3c4658", helmet: "#3a4456", visor: "#e8a030", badge: "#d0b030", gun: "pistol" });
// Stardust Djinn's pilot (creator 2026-11-20): a normal guy, black kevlar armored pilot suit, black helmet, uzi in hand
const djinnman = (ctx) => gunman(ctx, { suit: "#16161a", plate: "#222228", helmet: "#0e0e10", visor: "#3a2a5a", badge: "#7a3ad8", gun: "uzi" });
// Aura Knight's pilot (creator 2026-11-20): the Dunbine OVA hero look: young, dark brown hair, white pilot suit, blue armor, sword at the hip
const aurapilot = (ctx) => { const H = 1.12, blue = "#2a5aa8";
  person(ctx, { h: H, w: 0.92, skin: "#eac8a8", suit: "#e8e8ea", trim: "#c8a040", legs: "#e8e8ea", boots: blue, hair: "#3a2414", headW: 0.95 });
  ctx.smooth();
  ctx.color("#3a2414"); ell(ctx, 0, 0.99 * H, 0, 0.11 * H, 0.08 * H, 0.11 * H, 12); ell(ctx, 0, 0.92 * H, 0.035 * H, 0.105 * H, 0.1 * H, 0.085 * H, 12); ell(ctx, 0, 0.99 * H, -0.08 * H, 0.08 * H, 0.03 * H, 0.03 * H, 10); // shaggy hair down the back, bangs
  ctx.color(blue); box(ctx, 0, 0.6 * H, -0.02 * H, 0.26 * H, 0.18 * H, 0.18 * H, 0.04 * H);
  mirror((s) => { ell(ctx, s * 0.16 * H, 0.77 * H, 0, 0.07 * H, 0.05 * H, 0.08 * H, 10); cyl(ctx, s * 0.18 * H, 0.62 * H, -0.01 * H, s * 0.19 * H, 0.52 * H, -0.02 * H, 0.042 * H, 8); cyl(ctx, s * 0.07 * H, 0.08 * H, 0, s * 0.07 * H, 0.24 * H, 0, 0.055 * H, 8); });
  ctx.color("#c8a040"); ell(ctx, 0, 0.66 * H, -0.112 * H, 0.03 * H, 0.03 * H, 0.008 * H, 8); ell(ctx, 0, 0.475 * H, 0, 0.14 * H, 0.025 * H, 0.095 * H, 12);
  ctx.color("#e8e8ea"); ell(ctx, 0, 0.8 * H, 0, 0.075 * H, 0.03 * H, 0.065 * H, 10);
  ctx.color("#cfd6de"); cyl(ctx, -0.14 * H, 0.47 * H, -0.04 * H, -0.16 * H, 0.08 * H, 0.12 * H, 0.012 * H, 6); ctx.color("#c8a040"); cyl(ctx, -0.13 * H, 0.5 * H, -0.06 * H, -0.14 * H, 0.47 * H, -0.04 * H, 0.03 * H, 6);
  ctx.flat();
};
// Sun Titan's pilot (creator 2026-11-20): a guy in an open pink blazer, blue undershirt, red tie, khakis, black hair, Walther P38 in hand. shades and shoe colour: my picks
const sunman = (ctx) => { const H = 1.12, pink = "#e87aa8", pinkD = "#c85a8a", W = 0.95;
  person(ctx, { h: H, w: W, skin: "#e2b896", suit: pink, trim: "#3a2a1e", legs: "#c9b58a", boots: "#3a2418", hair: "#0e0e12", armOut: true });
  ctx.smooth();
  ctx.color(pink); ell(ctx, 0, 0.6 * H, 0.004 * H, 0.15 * H * W, 0.2 * H, 0.096 * H * W, 12); // the blazer body, hanging to the hip
  ctx.color("#3a6ad0"); ell(ctx, 0, 0.64 * H, -0.06 * H, 0.055 * H, 0.15 * H, 0.04 * H, 10); // blue undershirt showing where it hangs open
  ctx.color("#c41e2a"); ell(ctx, 0, 0.74 * H, -0.098 * H, 0.014 * H, 0.012 * H, 0.008 * H, 6); cyl(ctx, 0, 0.73 * H, -0.098 * H, 0, 0.55 * H, -0.096 * H, 0.014 * H, 6); // red tie: knot and blade
  ctx.flat(); ctx.color(pinkD); mirror((s) => { const z = -0.093 * H; ctx.tri(s * 0.02 * H, 0.78 * H, z, s * 0.07 * H, 0.78 * H, z, s * 0.05 * H, 0.6 * H, z); ctx.tri(s * 0.07 * H, 0.78 * H, z, s * 0.02 * H, 0.78 * H, z, s * 0.05 * H, 0.6 * H, z); }); // lapels
  ctx.smooth(); ctx.color("#3a6ad0"); ell(ctx, 0, 0.8 * H, -0.02 * H, 0.06 * H, 0.025 * H, 0.055 * H, 10); // shirt collar
  ctx.color(pink); mirror((s) => ell(ctx, s * 0.15 * H * W, 0.76 * H, 0, 0.05 * H, 0.04 * H, 0.06 * H, 8)); // padded blazer shoulders
  ctx.color("#2a2018"); ell(ctx, 0, 0.475 * H, 0, 0.13 * H * W, 0.018 * H, 0.085 * H * W, 12); // belt over the khakis
  ctx.color("#0e0e12"); ell(ctx, 0, 1.0 * H, 0.005 * H, 0.105 * H, 0.06 * H, 0.105 * H, 12); ell(ctx, 0.02 * H, 1.0 * H, -0.075 * H, 0.08 * H, 0.03 * H, 0.03 * H, 10); // black hair, swept forelock
  ctx.color(pink); cyl(ctx, 0.15 * H, 0.76 * H, 0, 0.14 * H, 0.68 * H, -0.19 * H, 0.038 * H, 8); // gun arm out front
  ctx.color("#3a6ad0"); ell(ctx, 0.14 * H, 0.68 * H, -0.19 * H, 0.03 * H, 0.03 * H, 0.012 * H, 6); // shirt cuff
  ctx.color("#e2b896"); ell(ctx, 0.14 * H, 0.68 * H, -0.21 * H, 0.03 * H, 0.03 * H, 0.03 * H, 6); // bare hand
  ctx.color("#1a1a1c"); // Walther P38: slim slide, the barrel standing out past it, raked grip
  box(ctx, 0.14 * H, 0.695 * H, -0.3 * H, 0.026 * H, 0.032 * H, 0.12 * H, 0.004 * H);
  cyl(ctx, 0.14 * H, 0.71 * H, -0.36 * H, 0.14 * H, 0.71 * H, -0.42 * H, 0.011 * H, 8);
  ctx.color("#3a2a20"); box(ctx, 0.14 * H, 0.62 * H, -0.22 * H, 0.026 * H, 0.08 * H, 0.034 * H, 0.004 * H);
  ctx.color("#1a1a1c"); cyl(ctx, 0.14 * H, 0.675 * H, -0.27 * H, 0.14 * H, 0.66 * H, -0.25 * H, 0.006 * H, 5); // trigger guard
  ctx.flat();
};
// EMP V's five (creator 2026-11-20): a crew in the spirit of Combattler V and Voltes V: a pair of athletic guys, a ninja girl,
// a tiny androgynous genius and a big guy. white team flight suits, each pilot's own colour on chest, legs and boots: my picks
const crewSuit = (ctx, H, W, c, folded) => { // the team suit's colour panels over the white
  ctx.smooth(); ctx.color(c); ell(ctx, 0, 0.68 * H, -0.005 * H, 0.142 * H * W, 0.075 * H, 0.093 * H * W, 12); // chest yoke
  ctx.color("#d8a830"); ell(ctx, 0, 0.66 * H, -0.09 * H * W, 0.025 * H, 0.025 * H, 0.008 * H, 8); // the V badge
  ctx.color(c); mirror((s) => { ell(ctx, s * 0.15 * H * W, 0.76 * H, 0, 0.045 * H * W, 0.035 * H, 0.05 * H * W, 8); if (!folded) ell(ctx, s * 0.19 * H * W, 0.52 * H, -0.02 * H, 0.038 * H * W, 0.03 * H, 0.038 * H * W, 8); }); // shoulders, cuffs (a folded pose draws its own)
  ctx.color("#24242a"); ell(ctx, 0, 0.475 * H, 0, 0.145 * H * W, 0.022 * H, 0.095 * H * W, 12); // belt
};
// the hot-blooded lead: red, spiky black hair, a long white scarf
const empLead = (ctx) => { const H = 1.08, W = 1.0, R = "#d8282a";
  person(ctx, { h: H, w: W, skin: "#e6bc98", suit: "#eeeef0", legs: R, boots: R, hair: "#101014" }); crewSuit(ctx, H, W, R);
  ctx.flat(); ctx.color("#101014"); for (let k = 0; k < 7; k++) { const a = (k / 6 - 0.5) * 2.4, x = Math.sin(a) * 0.08 * H, z = Math.cos(a) * 0.06 * H, y = 1.0 * H; ctx.tri(x - 0.03 * H, y, z, x + 0.03 * H, y, z, x * 1.6, y + 0.1 * H, z * 1.8 + 0.03 * H); ctx.tri(x + 0.03 * H, y, z, x - 0.03 * H, y, z, x * 1.6, y + 0.1 * H, z * 1.8 + 0.03 * H); } // spikes swept back
  ctx.smooth(); ctx.color("#f6f6f2"); ell(ctx, 0, 0.8 * H, 0, 0.085 * H, 0.03 * H, 0.075 * H, 10); ctx.flat(); { const z0 = 0.07 * H; ctx.quad(-0.03 * H, 0.8 * H, z0, 0.05 * H, 0.8 * H, z0, 0.1 * H, 0.5 * H, 0.16 * H, 0.03 * H, 0.48 * H, 0.15 * H); ctx.quad(0.05 * H, 0.8 * H, z0, -0.03 * H, 0.8 * H, z0, 0.03 * H, 0.48 * H, 0.15 * H, 0.1 * H, 0.5 * H, 0.16 * H); } // scarf tail hanging down his back, lifted by the wind
  ctx.flat(); };
// the cool rival: blue, longer swept brown hair, arms folded
const empRival = (ctx) => { const H = 1.1, W = 0.95, B = "#2a5ac8";
  person(ctx, { h: H, w: W, skin: "#e2b894", suit: "#eeeef0", legs: B, boots: B, hair: "#4a2c18", noArms: true }); crewSuit(ctx, H, W, B, true);
  ctx.color("#4a2c18"); ell(ctx, 0, 0.92 * H, 0.04 * H, 0.108 * H, 0.11 * H, 0.08 * H, 12); ell(ctx, -0.03 * H, 0.99 * H, -0.08 * H, 0.08 * H, 0.03 * H, 0.03 * H, 10); // hair to the collar, a fringe over one eye
  ctx.color("#eeeef0"); mirror((s) => cyl(ctx, s * 0.15 * H * W, 0.76 * H, 0, s * 0.15 * H, 0.6 * H, -0.06 * H, 0.036 * H, 8)); cyl(ctx, -0.15 * H, 0.61 * H, -0.08 * H, 0.15 * H, 0.63 * H, -0.08 * H, 0.04 * H, 8); // folded arms: upper arms down, forearms crossed
  ctx.color(B); mirror((s) => ell(ctx, s * 0.12 * H, 0.62 * H, -0.085 * H, 0.03 * H, 0.03 * H, 0.03 * H, 6));
  ctx.flat(); };
// the ninja girl: pink, a long black ponytail, a mask pulled down at the neck, a kunai in her hand
const empNinja = (ctx) => { const H = 1.0, W = 0.82, P = "#e85a9a";
  person(ctx, { h: H, w: W, skin: "#f0d0b6", suit: "#eeeef0", legs: P, boots: "#3a2a3a", hair: "#0c0c12", headW: 0.92 }); crewSuit(ctx, H, W, P);
  ctx.color("#0c0c12"); ell(ctx, 0, 0.99 * H, -0.075 * H, 0.08 * H, 0.03 * H, 0.03 * H, 10); cyl(ctx, 0, 1.0 * H, 0.09 * H, 0, 0.62 * H, 0.16 * H, 0.03 * H, 8); ell(ctx, 0, 0.6 * H, 0.165 * H, 0.03 * H, 0.05 * H, 0.025 * H, 8); // bangs, ponytail
  ctx.color(P); cyl(ctx, -0.1 * H, 1.0 * H, 0.03 * H, 0.1 * H, 1.0 * H, 0.03 * H, 0.012 * H, 6); ell(ctx, 0, 1.0 * H, 0.1 * H, 0.03 * H, 0.02 * H, 0.02 * H, 6); // headband and its knot
  ctx.color("#3a2a3a"); ell(ctx, 0, 0.82 * H, -0.01 * H, 0.08 * H, 0.035 * H, 0.075 * H, 10); // the mask at her neck
  ctx.color("#b8bec8"); ctx.flat(); { const x = 0.155, y = 0.47, z = -0.03; ctx.tri(x * H, y * H, z * H, x * H, (y - 0.14) * H, (z - 0.02) * H, (x + 0.02) * H, (y - 0.02) * H, z * H); ctx.tri(x * H, (y - 0.14) * H, (z - 0.02) * H, x * H, y * H, z * H, (x + 0.02) * H, (y - 0.02) * H, z * H); } // kunai point-down
  ctx.flat(); };
// the tiny genius: yellow, round glasses, a mop of hair, a tablet hugged to the chest
const empKid = (ctx) => { const H = 0.78, W = 0.9, Y = "#e8c020";
  person(ctx, { h: H, w: W, skin: "#f2d4ba", suit: "#eeeef0", legs: Y, boots: Y, hair: "#7a4a24", headW: 1.18, noArms: true }); crewSuit(ctx, H, W, Y, true);
  ctx.color("#7a4a24"); ell(ctx, 0, 0.98 * H, 0, 0.13 * H, 0.08 * H, 0.12 * H, 12); ell(ctx, 0, 0.98 * H, -0.08 * H, 0.1 * H, 0.04 * H, 0.04 * H, 10); // round mop, heavy bangs
  ctx.color("#1a1a20"); mirror((s) => cyl(ctx, s * 0.04 * H, 0.94 * H, -0.103 * H, s * 0.04 * H, 0.94 * H, -0.115 * H, 0.03 * H, 10)); cyl(ctx, -0.012 * H, 0.945 * H, -0.112 * H, 0.012 * H, 0.945 * H, -0.112 * H, 0.004 * H, 4); // big round glasses
  ctx.color("#d8f0ff"); mirror((s) => cyl(ctx, s * 0.04 * H, 0.94 * H, -0.116 * H, s * 0.04 * H, 0.94 * H, -0.118 * H, 0.024 * H, 10));
  ctx.color("#30343c"); box(ctx, 0, 0.55 * H, -0.105 * H, 0.15 * H, 0.18 * H, 0.02 * H, 0.008 * H); ctx.color("#60e0ff"); box(ctx, 0, 0.57 * H, -0.116 * H, 0.12 * H, 0.13 * H, 0.004 * H, 0.004 * H); // tablet
  ctx.color("#eeeef0"); mirror((s) => cyl(ctx, s * 0.15 * H, 0.72 * H, 0, s * 0.08 * H, 0.6 * H, -0.11 * H, 0.035 * H, 8)); ctx.color("#f2d4ba"); mirror((s) => ell(ctx, s * 0.08 * H, 0.6 * H, -0.125 * H, 0.028 * H, 0.028 * H, 0.025 * H, 6));
  ctx.flat(); };
// the big guy: green, a head taller and twice as wide, buzz cut, fists on his hips
const empBig = (ctx) => { const H = 1.3, W = 1.45, G = "#2e9a48";
  person(ctx, { h: H, w: W, skin: "#c8946a", suit: "#eeeef0", legs: G, boots: G, hair: "#18140e", headW: 1.1 }); crewSuit(ctx, H, W, G);
  ctx.color("#eeeef0"); ell(ctx, 0, 0.56 * H, -0.02 * H, 0.17 * H, 0.12 * H, 0.12 * H, 12); // the belly
  ctx.color(G); ell(ctx, 0, 0.475 * H, 0, 0.2 * H, 0.026 * H, 0.13 * H, 12);
  ctx.color("#18140e"); ell(ctx, 0, 1.0 * H, 0.0, 0.11 * H, 0.04 * H, 0.105 * H, 12); mirror((s) => ell(ctx, s * 0.04 * H, 0.97 * H, -0.098 * H, 0.025 * H, 0.006 * H, 0.006 * H, 6)); // buzz cut, heavy brows
  ctx.flat(); };
export function geometry(ctx) {
  if (ctx.params.pilot === "empLead") return empLead(ctx);
  if (ctx.params.pilot === "empRival") return empRival(ctx);
  if (ctx.params.pilot === "empNinja") return empNinja(ctx);
  if (ctx.params.pilot === "empKid") return empKid(ctx);
  if (ctx.params.pilot === "empBig") return empBig(ctx);
  if (ctx.params.pilot === "sunman") return sunman(ctx);
  if (ctx.params.pilot === "djinnman") return djinnman(ctx);
  if (ctx.params.pilot === "grunt") return grunt(ctx);
  if (ctx.params.pilot === "aurapilot") return aurapilot(ctx);
  if (ctx.params.pilot === "birdman") return birdman(ctx);
  if (ctx.params.pilot === "jockey") return jockey(ctx);
  if (ctx.params.pilot === "coinshot") return coinshot(ctx);
  if (ctx.params.pilot === "elf") return elf(ctx);
  if (ctx.params.pilot === "gnome") return gnome(ctx);
  const who = ctx.params.pilot ?? "mimi";
  if (who === "mimi") return mimiCarr(ctx);
  mimiCarr(ctx);
}
export function collider() { return { kind: "box", width: 0.6, height: 0.8, depth: 0.45, center: [0, 0.4, 0] }; }
