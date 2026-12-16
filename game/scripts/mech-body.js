import { tingsha } from "./lib/tingsha.js";
// Each pilot's robot as other players see it: one script, params { frame, mode }. Feet at origin, −Z forward,
// ~2.3 m tall so it fills the 1.9 m character capsule. Shapes are chamfered blocks: armour plates, not boxes.
function cbox(ctx, cx, cy, cz, w, h, d, c = 0.06) {
  // a block with its vertical edges chamfered
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h, z0 = cz - d / 2, z1 = cz + d / 2;
  const P = [[x0 + c, z0], [x1 - c, z0], [x1, z0 + c], [x1, z1 - c], [x1 - c, z1], [x0 + c, z1], [x0, z1 - c], [x0, z0 + c]];
  for (let i = 0; i < 8; i++) { const a = P[i], b = P[(i + 1) % 8]; ctx.quad(a[0], y0, a[1], a[0], y1, a[1], b[0], y1, b[1], b[0], y0, b[1]); }
  for (let i = 1; i < 7; i++) { ctx.tri(P[0][0], y1, P[0][1], P[i + 1][0], y1, P[i + 1][1], P[i][0], y1, P[i][1]); ctx.tri(P[0][0], y0, P[0][1], P[i][0], y0, P[i][1], P[i + 1][0], y0, P[i + 1][1]); }
}
function wedge(ctx, ax, ay, az, bx, by, bz, cx, cy, cz, t = 0.03) { ctx.tri(ax, ay, az - t, bx, by, bz - t, cx, cy, cz - t); ctx.tri(ax, ay, az + t, cx, cy, cz + t, bx, by, bz + t); }
const mirror = (f) => { f(1); f(-1); };
function legs(ctx, col, trim, hip = 1.0, w = 0.26, sp = 0.17, foot = "#2a2a32") {
  mirror((s) => {
    ctx.color(col); cbox(ctx, s * sp, 0.5, 0, w, hip - 0.5, w * 1.05); // thigh
    ctx.color(trim); cbox(ctx, s * sp, 0.08, 0, w * 1.1, 0.46, w * 1.2); // shin
    cbox(ctx, s * sp, 0.42, -w * 0.62, w * 0.8, 0.16, 0.08, 0.02); // knee guard
    ctx.color(foot); cbox(ctx, s * sp, 0, -0.05, w * 1.15, 0.1, w * 1.7, 0.03); // foot
  });
}
function seg(ctx, p0, p1, w, d) { // a block laid from p0 to p1 at any angle: w across x-ish, d across the rest; faces wound outward
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const u = nrm(sub(p1, p0)), a = nrm(sub([1, 0, 0], u.map((v) => v * u[0]))), b = crs(u, a);
  const C = []; for (const e of [p0, p1]) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) C.push(e.map((v, k) => v + a[k] * i * w / 2 + b[k] * j * d / 2));
  const mid = [0, 1, 2].map((k) => (p0[k] + p1[k]) / 2);
  for (const f of [[0, 1, 2, 3], [4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]]) {
    let [q0, q1, q2, q3] = f.map((i) => C[i]); const n = crs(sub(q1, q0), sub(q2, q0)), c = [0, 1, 2].map((k) => (q0[k] + q2[k]) / 2);
    if (dot(n, sub(c, mid)) < 0) [q1, q3] = [q3, q1];
    ctx.quad(...q0, ...q1, ...q2, ...q3);
  }
}
function arms(ctx, col, trim, sh = 1.62, len = 0.72, w = 0.2, sx = 0.44) {
  mirror((s) => {
    ctx.color(trim); cbox(ctx, s * sx, sh - 0.12, 0, w * 1.6, 0.26, w * 1.6); // shoulder
    ctx.color(col); cbox(ctx, s * sx, sh - 0.12 - len * 0.5, 0, w, len * 0.5, w);
    ctx.color(trim); cbox(ctx, s * sx, sh - 0.12 - len, 0, w * 1.15, len * 0.5, w * 1.15);
    ctx.color("#2a2a32"); cbox(ctx, s * sx, sh - 0.12 - len - 0.16, 0, w, 0.16, w * 0.9, 0.03); // fist
  });
}
function eyes(ctx, y, z, col, sp = 0.06, w = 0.05) { ctx.emissive(col); ctx.color(col); mirror((s) => cbox(ctx, s * sp, y, z - 0.005, w, 0.03, 0.02, 0.005)); ctx.emissive(null); }

function real(ctx) {
  const W = "#e8e8ec", B = "#2a4aa8", R = "#c8282a", Y = "#f0c020";
  legs(ctx, W, W); arms(ctx, W, B);
  ctx.color(R); cbox(ctx, 0, 0.9, 0, 0.42, 0.2, 0.3); // waist
  ctx.color(B); cbox(ctx, 0, 1.1, 0, 0.6, 0.45, 0.4); // chest
  ctx.color(Y); mirror((s) => cbox(ctx, s * 0.14, 1.32, -0.2, 0.14, 0.08, 0.04, 0.01)); // vents
  ctx.color(W); cbox(ctx, 0, 1.55, 0.04, 0.3, 0.06, 0.28); // collar
  ctx.color(W); cbox(ctx, 0, 1.6, 0, 0.26, 0.24, 0.26); // head
  ctx.color(R); cbox(ctx, 0, 1.6, -0.13, 0.08, 0.06, 0.03, 0.01); // chin
  eyes(ctx, 1.71, -0.13, "#40ffb0");
  ctx.color(Y); mirror((s) => wedge(ctx, 0, 1.78, -0.14, s * 0.26, 1.96, -0.12, s * 0.04, 1.8, -0.14)); // V-fin
  ctx.color("#d0d0d6"); cbox(ctx, 0, 1.0, 0.3, 0.44, 0.5, 0.22); // backpack
  ctx.color("#38383e"); mirror((s) => cbox(ctx, s * 0.12, 1.42, 0.38, 0.08, 0.36, 0.08, 0.02)); // beam-saber hilts
}
function djinn(ctx) {
  const K = "#1c1c26", S = "#9aa2b0", R = "#7a2ee0"; // royal violet, not red (creator 2026-11-16)
  legs(ctx, K, S, 1.0, 0.32, 0.2); arms(ctx, K, S, 1.66, 0.74, 0.25, 0.52);
  ctx.color(S); cbox(ctx, 0, 0.88, 0, 0.5, 0.22, 0.36);
  ctx.color(K); cbox(ctx, 0, 1.08, 0, 0.76, 0.52, 0.46);
  ctx.color(R); ctx.emissive("#301060"); // the Chest Fire V
  wedge(ctx, -0.34, 1.52, -0.25, 0, 1.22, -0.25, 0, 1.36, -0.25); wedge(ctx, 0.34, 1.52, -0.25, 0, 1.36, -0.25, 0, 1.22, -0.25);
  ctx.emissive(null);
  ctx.color(S); cbox(ctx, 0, 1.6, 0, 0.3, 0.3, 0.3); // head
  ctx.color(K); cbox(ctx, 0, 1.86, 0, 0.12, 0.08, 0.3, 0.02); // crest
  eyes(ctx, 1.74, -0.15, "#ffe060", 0.07, 0.07);
  ctx.color(S); mirror((s) => wedge(ctx, s * 0.15, 1.72, 0, s * 0.34, 1.98, 0.02, s * 0.15, 1.84, 0.06, 0.02)); // ear fins
  ctx.color("#e0d0a0"); cbox(ctx, 0, 1.62, -0.15, 0.12, 0.06, 0.03, 0.01); // grille
}
// Gate Robot is Coin Shot (Azua Wrobaj, @beetlebirdman's SpaceTime Metro) grown to giant size: kevlar-dark plates,
// grey khaki legs, a cloak of loose grey strips like mist (the tassels), a tilted red coin on the chest,
// a brown belt of silver coin-dispenser tubes, the hood down at the collar. Each mode reshapes the same man.
const CS = { K: "#2c3038", P: "#7d7a70", T: "#8d8f94", H: "#6f7176", B: "#3a2a18", M: "#b8b8c0", C: "#d41e1e", F: "#a87650" };
function tassels(ctx, y, r, n, from, step, len, w = 0.09) { // hanging cloth strips fanned round the back, each its own length and sway
  for (let i = 0; i < n; i++) {
    const a = (from + i * step) * Math.PI / 180, l = len * (0.85 + ((i * 37) % 7) * 0.05), sway = (((i * 29) % 9) - 4) * 0.025, out = 0.06 + ((i * 53) % 5) * 0.02;
    const x = Math.sin(a) * r, z = -Math.cos(a) * r, ox = Math.sin(a) * out, oz = -Math.cos(a) * out, tx = Math.cos(a) * w / 2, tz = Math.sin(a) * w / 2;
    ctx.color(i % 3 === 1 ? CS.H : CS.T);
    const x2 = x + ox + sway, z2 = z + oz, y2 = y - l;
    ctx.quad(x - tx, y, z - tz, x + tx, y, z + tz, x2 + tx * 0.6, y2, z2 + tz * 0.6, x2 - tx * 0.6, y2, z2 - tz * 0.6);
    ctx.quad(x + tx, y, z + tz, x - tx, y, z - tz, x2 - tx * 0.6, y2, z2 - tz * 0.6, x2 + tx * 0.6, y2, z2 + tz * 0.6);
  }
}
function coin(ctx, x, y, z, r = 0.11) { // the tilted red coin with its pale rim
  ctx.color(CS.C); ctx.emissive("#3a0404"); ctx.smooth();
  const N = 16, tilt = -0.35; for (let i = 0; i < N; i++) { const a = i / N * 6.283, b = (i + 1) / N * 6.283;
    const pa = [x + Math.cos(a) * r, y + Math.sin(a) * r + Math.cos(a) * r * tilt], pb = [x + Math.cos(b) * r, y + Math.sin(b) * r + Math.cos(b) * r * tilt];
    ctx.tri(x, y, z, pa[0], pa[1], z, pb[0], pb[1], z); }
  ctx.emissive(null); ctx.color("#ffd3a0");
  for (let i = 0; i < N; i++) { const a = i / N * 6.283, b = (i + 1) / N * 6.283, r0 = r * 0.62, r1 = r * 0.74;
    const P = (q, rr) => [x + Math.cos(q) * rr, y + Math.sin(q) * rr + Math.cos(q) * rr * tilt];
    const A0 = P(a, r0), A1 = P(a, r1), B0 = P(b, r0), B1 = P(b, r1); ctx.quad(A0[0], A0[1], z - 0.004, A1[0], A1[1], z - 0.004, B1[0], B1[1], z - 0.004, B0[0], B0[1], z - 0.004); }
  ctx.flat();
}
function coinBelt(ctx, y, r, n = 7) { // the coin dispenser: a brown band ringed with steel tubes
  ctx.color(CS.B); cbox(ctx, 0, y - 0.04, 0, r * 2.05, 0.12, r * 1.6, 0.05);
  ctx.metalness(0.85); ctx.roughness(0.3); ctx.color(CS.M);
  for (let i = 0; i < n; i++) { const a = (-75 + i * 150 / (n - 1)) * Math.PI / 180; cbox(ctx, Math.sin(a) * r, y - 0.12, -Math.cos(a) * r * 0.8, 0.06, 0.24, 0.06, 0.02); }
  ctx.metalness(0.45); ctx.roughness(0.4);
}
function kevlar(ctx, y, h, w, z) { ctx.color("#24272e"); const n = 6; for (let i = 0; i < n; i++) cbox(ctx, -w / 2 + (i + 0.5) * w / n, y, z, w / n * 0.8, h, 0.03, 0.01); }
function hood(ctx, y, r = 0.17) { ctx.color(CS.H); cbox(ctx, 0, y, 0.06, r * 2.2, 0.12, r * 1.6, 0.06); cbox(ctx, 0, y + 0.08, 0.14, r * 1.6, 0.2, r * 0.8, 0.06); }
function csHead(ctx, y, s = 1) { // a helmeted man's head: dark crown like his hair, a bronze face plate, slit eyes
  ctx.color(CS.K); cbox(ctx, 0, y, 0, 0.24 * s, 0.26 * s, 0.26 * s);
  ctx.color(CS.F); cbox(ctx, 0, y + 0.02 * s, -0.12 * s, 0.18 * s, 0.16 * s, 0.03, 0.02);
  ctx.color(CS.H); cbox(ctx, 0, y + 0.16 * s, 0.03, 0.28 * s, 0.14 * s, 0.3 * s, 0.07); cbox(ctx, 0, y - 0.02 * s, 0.1 * s, 0.28 * s, 0.24 * s, 0.14 * s, 0.05); // the hood up over the helmet
}
function gate(ctx, mode) {
  if (mode === 1) { // Gate 1: Coin Shot in flight, the strip cloak spread like bat wings, the gem in the belly
    const G2 = "#c81e1e", G3 = "#a9bad6"; // the jets it's built from: gate 2's red mid-body and thighs, gate 3's blue-silver waist, shins and feet (creator 2026-11-16)
    legs(ctx, G2, G3, 1.0, 0.26, 0.17, G3); arms(ctx, CS.P, CS.K, 1.62, 0.7, 0.17);
    coinBelt(ctx, 0.98, 0.23); ctx.color(G3); cbox(ctx, 0, 0.93, 0, 0.5, 0.08, 0.38, 0.03); // waist plate
    ctx.color(CS.K); cbox(ctx, 0, 1.28, 0, 0.62, 0.26, 0.4);
    ctx.color(G2); cbox(ctx, 0, 1.06, 0, 0.6, 0.23, 0.39, 0.03); // red lower torso
    kevlar(ctx, 1.12, 0.36, 0.44, -0.21);
    coin(ctx, 0.12, 1.36, -0.235);
    ctx.color("#ff2050"); ctx.emissive("#ff1060"); cbox(ctx, 0, 0.9, -0.24, 0.12, 0.12, 0.05, 0.04); ctx.emissive(null); // the gem
    hood(ctx, 1.52); csHead(ctx, 1.58);
    eyes(ctx, 1.68, -0.135, "#ffe040");
    tassels(ctx, 1.56, 0.3, 15, 95, 12, 1.15, 0.1); // back cloak
    mirror((s) => { ctx.color(CS.T); for (let i = 0; i < 6; i++) { const x0 = s * (0.3 + i * 0.15), top = 1.62 - i * 0.02, l = 0.9 - i * 0.06 + ((i * 31) % 4) * 0.05; // strip wings off each arm
      ctx.color(i % 2 ? CS.H : CS.T); const xa = x0, xb = x0 + s * 0.12, d = s * 0.02 * (i % 3), y1 = top - l; ctx.quad(xa, top, 0.25, xb, top, 0.25, xb + d, y1, 0.3, xa + d, y1, 0.3); ctx.quad(xb, top, 0.25, xa, top, 0.25, xa + d, y1, 0.3, xb + d, y1, 0.3); } });
  } else if (mode === 2) { // Gate 2: a red samurai in Mountain Plate (yamamichi lamellar), no tassels, black kick armor, the drill right arm
    const R = "#b4161c", RD = "#7a0c10", GOLD = "#d8a838", BK = "#1c1c22", LB = "#8cc4ec"; // jet stack top to bottom: red, light blue, black (creator #7875)
    const mountain = (x0, y0, z, w, h, rows, cols) => { ctx.color(RD); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = x0 - w / 2 + (c + 0.5 + (r % 2) * 0.5) * w / (cols + 0.5), y = y0 + (r + 0.5) * h / rows; ctx.tri(x - w / cols * 0.4, y - h / rows * 0.3, z, x + w / cols * 0.4, y - h / rows * 0.3, z, x, y + h / rows * 0.35, z); } }; // rows of little peaks: the mountain pattern
    mirror((s2) => { ctx.color(LB); cbox(ctx, s2 * 0.15, 0.48, 0, 0.22, 0.5, 0.23); ctx.color(BK); cbox(ctx, s2 * 0.15, 0.08, 0, 0.24, 0.42, 0.26); cbox(ctx, s2 * 0.15, 0, -0.05, 0.26, 0.1, 0.38, 0.03); ctx.color(GOLD); cbox(ctx, s2 * 0.15, 0.4, -0.14, 0.18, 0.05, 0.03, 0.01); }); // red thighs, black shins and feet
    ctx.color(LB); mirror((s2) => { for (let i = 0; i < 3; i++) cbox(ctx, s2 * (0.08 + i * 0.1), 0.66, -0.02, 0.1, 0.3 - i * 0.03, 0.4, 0.02); }); // kusazuri skirt plates
    ctx.color(LB); cbox(ctx, 0, 0.94, 0, 0.5, 0.08, 0.34, 0.03); ctx.color(BK); cbox(ctx, 0, 0.84, 0, 0.5, 0.05, 0.35, 0.02); // obi: the light-blue middle jet
    ctx.color(R); cbox(ctx, 0, 1.02, 0, 0.52, 0.48, 0.34, 0.06); mountain(0, 1.04, -0.175, 0.46, 0.4, 5, 6); // do: the chest in mountain plate
    ctx.color(R); mirror((s2) => { cbox(ctx, s2 * 0.42, 1.18, 0, 0.32, 0.34, 0.34, 0.04); mountain(s2 * 0.42, 1.2, -0.175, 0.28, 0.28, 3, 4); }); // big sode shoulder plates
    ctx.color(BK); cbox(ctx, -0.4, 0.86, 0, 0.17, 0.34, 0.17); ctx.color(R); cbox(ctx, -0.4, 0.72, 0, 0.18, 0.16, 0.18); // left arm, red kote
    ctx.color(BK); cbox(ctx, 0.4, 1.0, 0, 0.2, 0.2, 0.2);
    ctx.color(CS.M); ctx.metalness(0.85); ctx.smooth();
    const N = 10; for (let i = 0; i < N; i++) { const a2 = i / N * 6.283, b2 = (i + 1) / N * 6.283, r = 0.16;
      ctx.tri(0.4, 0.2, 0, 0.4 + Math.cos(b2) * r, 0.98, Math.sin(b2) * r, 0.4 + Math.cos(a2) * r, 0.98, Math.sin(a2) * r); }
    ctx.flat(); ctx.metalness(0.45);
    ctx.color(BK); cbox(ctx, 0, 1.5, 0, 0.22, 0.22, 0.24); ctx.color("#2a1810"); cbox(ctx, 0, 1.52, -0.12, 0.16, 0.1, 0.02, 0.01); // menpo face
    ctx.color(R); cbox(ctx, 0, 1.68, 0.02, 0.34, 0.1, 0.34, 0.04); mirror((s2) => cbox(ctx, s2 * 0.2, 1.52, 0.03, 0.08, 0.18, 0.3, 0.02)); // kabuto bowl and fukigaeshi
    ctx.color(GOLD); ctx.metalness(0.8); mirror((s2) => wedge(ctx, s2 * 0.03, 1.72, -0.16, s2 * 0.28, 1.98, -0.2, s2 * 0.12, 1.76, -0.18, 0.02)); ctx.metalness(0.45); // golden crescent maedate
    eyes(ctx, 1.56, -0.125, "#40c0ff", 0.05, 0.04);
  } else { // Gate 3: a tiny stocky gnome knight in blue-silver full plate, broad shoulders, extra-long extendo arms, stubby plated gnome feet with red trim
    const BS = "#a9bad6", BD = "#6d7fa0", RT = "#c42020", BK3 = "#151518", RD3 = "#8a1414"; // jet stack top to bottom: light blue, black, red (creator #7875)
    ctx.metalness(0.8); ctx.roughness(0.3);
    mirror((s2) => { ctx.color(RT); cbox(ctx, s2 * 0.18, 0.07, 0, 0.2, 0.28, 0.22, 0.04); ctx.color(RD3); cbox(ctx, s2 * 0.18, 0, -0.07, 0.29, 0.11, 0.44, 0.04); ctx.color(BS); cbox(ctx, s2 * 0.18, 0.055, -0.28, 0.18, 0.055, 0.06, 0.02); }); // stubby plated gnome boots, curled red toe caps
    ctx.color(RT); cbox(ctx, 0, 0.36, 0, 0.7, 0.14, 0.52, 0.04); // fauld, red bottom jet
    ctx.color(BK3); cbox(ctx, 0, 0.48, 0, 0.82, 0.5, 0.6, 0.14); ctx.color(BS); cbox(ctx, 0, 0.86, 0, 0.7, 0.17, 0.5, 0.07); // black belly jet under a light-blue chest
    ctx.color(BD); cbox(ctx, 0, 0.84, -0.265, 0.04, 0.2, 0.02, 0.01); for (let i = 0; i < 3; i++) cbox(ctx, 0, 0.52 + i * 0.1, -0.305, 0.6 - i * 0.06, 0.03, 0.02, 0.01); // ridge and lames
    ctx.color(RT); ctx.emissive("#3a0404"); cbox(ctx, 0, 0.66, -0.31, 0.12, 0.12, 0.03, 0.03); ctx.emissive(null); // a red boss
    mirror((s2) => { ctx.color(BS); cbox(ctx, s2 * 0.5, 0.94, 0, 0.42, 0.26, 0.5, 0.1); ctx.color(BD); cbox(ctx, s2 * 0.5, 0.88, 0, 0.44, 0.06, 0.52, 0.02); }); // huge pauldrons
    arms(ctx, BD, BS, 1.12, 0.95, 0.24, 0.58); // long extendo arms
    mirror((s2) => { ctx.color("#e8c020"); cbox(ctx, s2 * 0.58, 0.52, -0.13, 0.2, 0.06, 0.02, 0.01); ctx.color(BK3); cbox(ctx, s2 * 0.58, 0.46, -0.13, 0.2, 0.06, 0.02, 0.01); }); // a glimpse of the checkered shredder between the forearm plates
    ctx.color(BS); cbox(ctx, 0, 1.03, 0, 0.25, 0.22, 0.25, 0.05); // great helm, gnome-small (creator 2026-11-16)
    ctx.color(BD); cbox(ctx, 0, 1.25, 0.02, 0.05, 0.28, 0.2, 0.02); // the gnome's tall pointed crest
    ctx.color(BS); wedge(ctx, -0.11, 1.23, 0.02, 0.11, 1.23, 0.02, 0, 1.43, 0.05, 0.02);
    ctx.metalness(0.45); ctx.roughness(0.4);
    eyes(ctx, 1.14, -0.13, "#ff3020", 0.06, 0.06);
  }
}
// JET BURST: the three Gate jets flying a wing, nose −Z: black stealth wedge left, red racer centre, light-blue winged brick right
function jets(ctx) {
  ctx.color("#1c1c24"); ctx.metalness(0.6); // black stealth jet: a flat delta
  wedge(ctx, -1.5, 1.4, -0.9, -2.3, 1.35, 0.6, -0.7, 1.35, 0.6, 0.08); cbox(ctx, -1.5, 1.32, 0.1, 0.32, 0.2, 1.4, 0.08);
  ctx.emissive("#ff4fc8"); ctx.color("#ff4fc8"); cbox(ctx, -1.5, 1.52, -0.2, 0.14, 0.04, 0.3, 0.02); ctx.emissive(null);
  ctx.color("#c8282a"); cbox(ctx, 0, 1.9, 0, 0.42, 0.34, 1.9, 0.12); // red racer: long hull, swept fins, a cockpit
  wedge(ctx, -0.2, 1.98, 0.2, -1.0, 1.98, 0.9, -0.2, 1.98, 0.9, 0.05); wedge(ctx, 0.2, 1.98, 0.2, 0.2, 1.98, 0.9, 1.0, 1.98, 0.9, 0.05);
  ctx.color("#2a2a32"); cbox(ctx, 0, 1.9, -1.15, 0.18, 0.18, 0.4, 0.05); ctx.color("#9fe8ff"); cbox(ctx, 0, 2.22, -0.3, 0.24, 0.12, 0.5, 0.05);
  ctx.color("#8fc6e6"); cbox(ctx, 1.5, 1.2, 0.1, 0.7, 0.5, 1.2, 0.14); // light-blue winged brick with guns
  cbox(ctx, 1.5, 1.4, 0.2, 1.9, 0.08, 0.55, 0.04);
  ctx.color("#2a2a32"); mirror((k) => cbox(ctx, 1.5 + k * 0.7, 1.34, -0.35, 0.08, 0.08, 0.6, 0.02)); ctx.color("#9fe8ff"); cbox(ctx, 1.5, 1.55, -0.3, 0.36, 0.16, 0.22, 0.04);
  ctx.emissive("#6ad8ff"); ctx.color("#6ad8ff"); for (const x of [-1.5, 0, 1.5]) cbox(ctx, x, x ? 1.3 : 1.85, 0.85, 0.2, 0.16, 0.08, 0.03); ctx.emissive(null);
}
function emp(ctx) { // EMP V: white and navy combiner, red chest plate round a cyan coil, copper coil shoulders, tread shins, yellow V crest
  const W = "#e8e8ee", N = "#1e2f6e", R = "#c8282a", Y = "#f0c020", K = "#26262c";
  legs(ctx, W, N, 1.0, 0.3, 0.19, N); arms(ctx, W, N, 1.64, 0.72, 0.23, 0.5);
  ctx.color(K); mirror((s) => cbox(ctx, s * 0.19, 0.1, 0.17, 0.3, 0.38, 0.06, 0.02)); // tank treads on the shins' backs
  ctx.color("#b8642a"); mirror((s) => cbox(ctx, s * 0.5, 1.42, 0, 0.3, 0.14, 0.3, 0.05)); // copper coil bands
  ctx.color(N); cbox(ctx, 0, 0.88, 0, 0.48, 0.22, 0.34); ctx.color(Y); cbox(ctx, 0, 0.94, -0.18, 0.12, 0.1, 0.03, 0.01); // belt buckle
  ctx.color(N); cbox(ctx, 0, 1.1, 0, 0.72, 0.5, 0.44);
  ctx.color(R); cbox(ctx, 0, 1.22, -0.23, 0.5, 0.34, 0.04, 0.08); // red chest plate
  ctx.emissive("#3fe8ff"); ctx.color("#5ff0ff"); cbox(ctx, 0, 1.3, -0.26, 0.18, 0.18, 0.03, 0.06); ctx.emissive(null); // the coil
  ctx.color(W); cbox(ctx, 0, 1.6, 0, 0.28, 0.28, 0.28); ctx.color(N); cbox(ctx, 0, 1.6, -0.14, 0.2, 0.08, 0.03, 0.01);
  eyes(ctx, 1.74, -0.14, "#ffe060");
  ctx.color(Y); mirror((s) => wedge(ctx, 0, 1.8, -0.15, s * 0.24, 2.0, -0.12, s * 0.04, 1.82, -0.15)); // V crest
  // Twin Lancer (creator 2026-11-23, combattler v): one navy shaft, red grips, gold collars, a leaf spear blade at each end; held in the right fist, tipped forward (creator 2026-11-25)
  const FX = 0.5, FY = 0.64, FZ = 0, th = 65 * Math.PI / 180, ca = Math.cos(th), sa = Math.sin(th); // the fist; the shaft leans 65° off upright, top blade forward
  const P = (a, u = 0, t = 0) => [FX + u, FY + a * ca + t * sa, FZ - a * sa + t * ca]; // a: along the shaft, u: across, t: blade thickness
  const G = 0.29;
  ctx.color(N); seg(ctx, P(-G), P(G), 0.028, 0.028);
  ctx.color(R); seg(ctx, P(-0.12), P(0.12), 0.042, 0.042); // grip, inside the fist
  for (const d of [1, -1]) {
    const b = d * G;
    ctx.color(Y); seg(ctx, P(b - d * 0.04), P(b + d * 0.04), 0.08, 0.08); // collar guard
    ctx.color("#dfe3ea"); const y0 = b + d * 0.02, yw = b + d * 0.22, ys = b + d * 0.55, yt = b + d * 0.78, hw = 0.12, hs = 0.07;
    for (const t of [0.014, -0.014]) {
      const Q = [[0, y0], [hw, yw], [hs, ys], [0, yt], [-hs, ys], [-hw, yw]].map(([u, a]) => P(a, u, t));
      for (let k = 1; k < Q.length - 1; k++) { const A = Q[0], B = Q[k], C = Q[k + 1]; ctx.tri(...A, ...B, ...C); ctx.tri(...A, ...C, ...B); }
    }
    ctx.color("#9aa2b0"); seg(ctx, P(y0), P(b + d * 0.7), 0.022, 0.034); // the blade's ridge
  }
}
function aura(ctx) { // Aura Knight: sage chitin, violet joints, amber eyes, pink dragonfly wings
  const G = "#8fa77a", V = "#4a2a78", A = "#ffb030";
  legs(ctx, G, G, 1.0, 0.2, 0.15, V); arms(ctx, G, V, 1.62, 0.72, 0.17, 0.4);
  ctx.color(V); cbox(ctx, 0, 0.86, 0, 0.32, 0.22, 0.26);
  ctx.color(G); cbox(ctx, 0, 1.06, 0, 0.5, 0.5, 0.34, 0.1);
  ctx.color(A); ctx.emissive("#a05010"); cbox(ctx, 0, 1.3, -0.18, 0.08, 0.12, 0.03, 0.02); ctx.emissive(null);
  ctx.color(G); cbox(ctx, 0, 1.58, 0, 0.22, 0.26, 0.26, 0.07);
  eyes(ctx, 1.72, -0.13, A, 0.065, 0.07);
  ctx.color(V); mirror((s) => wedge(ctx, s * 0.05, 1.82, -0.05, s * 0.16, 2.12, -0.15, s * 0.08, 1.84, 0.02, 0.015)); // antennae horns
  ctx.color("#ff9ae0"); ctx.emissive("#a0306a"); // four wings off the back
  mirror((s) => { wedge(ctx, s * 0.1, 1.4, 0.2, s * 1.3, 1.95, 0.35, s * 1.1, 1.55, 0.3, 0.01); wedge(ctx, s * 0.1, 1.25, 0.2, s * 1.0, 0.75, 0.32, s * 1.15, 1.05, 0.3, 0.01); });
  ctx.emissive(null);
}
function solara(ctx) { // SOLARA NUIT's shrine mech (creator 2026-12-03): built in her pilot's image, a green-robed, hooded, blonde elven maiden in armor, moonbow in hand
  const G = "#2f5a34", Gd = "#1f3d24", W = "#e8ecf2", Au = "#d8b860", H = "#e8cf78", I = "#8fe0ff";
  legs(ctx, W, W, 1.0, 0.17, 0.12, Au); arms(ctx, W, Au, 1.6, 0.7, 0.12, 0.34);
  ctx.color(G); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, b = ((i + 1) / 8) * Math.PI * 2, r0 = 0.24, r1 = 0.5; // the robe's skirt: eight hanging panels, flaring to the hem
    ctx.color(i % 2 ? W : G); wedge(ctx, Math.sin(a) * r0, 1.02, Math.cos(a) * r0, Math.sin(a) * r1, 0.18, Math.cos(a) * r1, Math.sin(b) * r1, 0.24, Math.cos(b) * r1, 0.012);
    wedge(ctx, Math.sin(a) * r0, 1.02, Math.cos(a) * r0, Math.sin(b) * r1, 0.24, Math.cos(b) * r1, Math.sin(b) * r0, 1.02, Math.cos(b) * r0, 0.012); }
  ctx.color(Au); cbox(ctx, 0, 0.94, 0, 0.42, 0.08, 0.3, 0.06); // the sash
  ctx.color(W); cbox(ctx, 0, 1.02, 0, 0.36, 0.42, 0.26, 0.09); // breastplate
  ctx.color(G); mirror((s) => cbox(ctx, s * 0.16, 1.1, 0.02, 0.1, 0.42, 0.3, 0.04)); // the robe over the shoulders
  ctx.color(I); ctx.emissive("#3aa0d0"); cbox(ctx, 0, 1.28, -0.14, 0.07, 0.07, 0.03, 0.02); ctx.emissive(null); // moonstone
  ctx.color(W); cbox(ctx, 0, 1.5, 0, 0.18, 0.24, 0.2, 0.06); // face
  eyes(ctx, 1.62, -0.11, I, 0.05, 0.05);
  ctx.color(G); cbox(ctx, 0, 1.44, 0.08, 0.3, 0.42, 0.26, 0.1); mirror((s) => cbox(ctx, s * 0.125, 1.44, -0.06, 0.05, 0.4, 0.1, 0.02)); wedge(ctx, -0.15, 1.86, -0.08, 0.15, 1.86, -0.08, 0, 1.96, 0.16, 0.04); // the hood, open at the face
  ctx.color(Au); wedge(ctx, -0.1, 1.74, -0.12, 0, 1.92, -0.13, -0.02, 1.76, -0.12, 0.01); wedge(ctx, 0.1, 1.74, -0.12, 0.02, 1.76, -0.12, 0, 1.92, -0.13, 0.01); // crescent crest
  ctx.color(W); mirror((s) => wedge(ctx, s * 0.13, 1.62, -0.02, s * 0.34, 1.86, 0.06, s * 0.14, 1.7, 0.06, 0.01)); // elven ear fins out of the hood
  ctx.color(H); mirror((s) => { wedge(ctx, s * 0.1, 1.5, 0.12, s * 0.22, 0.6, 0.24, s * 0.02, 0.7, 0.2, 0.015); cbox(ctx, s * 0.11, 1.12, -0.12, 0.05, 0.32, 0.04, 0.01); }); // blonde hair spilling out the hood, down the back and over the chest
  ctx.color(W); const bx = -0.46, by = 1.0, bz = -0.12; let last = null; // the moonbow in the left hand
  for (let i = 0; i <= 8; i++) { const t = (i / 8 - 0.5) * 2.2, p = [bx, by + Math.sin(t) * 0.82, bz - Math.cos(t) * 0.16 + 0.12]; if (last) { ctx.color(i === 4 || i === 5 ? Au : W); seg(ctx, last, p, 0.05, 0.04); } last = p; }
  ctx.color(I); ctx.emissive("#3aa0d0"); seg(ctx, [bx, by + Math.sin(-1.1) * 0.82, bz - Math.cos(-1.1) * 0.16 + 0.12], [bx, by + Math.sin(1.1) * 0.82, bz - Math.cos(1.1) * 0.16 + 0.12], 0.012, 0.012); ctx.emissive(null); // the frost string
}
function sun(ctx) { // Sun Titan: crimson and white, sun-gold trim and crest, tread shins, back wings
  const R = "#b8222a", W = "#ececf0", Y = "#f0c020", K = "#2a2a30";
  legs(ctx, W, R, 1.0, 0.31, 0.2, Y); arms(ctx, W, R, 1.66, 0.74, 0.24, 0.52);
  ctx.color(K); mirror((s) => cbox(ctx, s * 0.2, 0.1, -0.2, 0.18, 0.36, 0.04, 0.01));
  ctx.color(R); cbox(ctx, 0, 0.88, 0, 0.5, 0.22, 0.36);
  ctx.color(R); cbox(ctx, 0, 1.08, 0, 0.76, 0.52, 0.46);
  ctx.color(Y); ctx.emissive("#7a4a00"); cbox(ctx, 0, 1.24, -0.25, 0.22, 0.22, 0.04, 0.08); // the sun emblem
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, cx = Math.cos(a), cy = Math.sin(a); wedge(ctx, cx * 0.1, 1.35 + cy * 0.1, -0.27, cx * 0.24, 1.35 + cy * 0.24, -0.27, cx * 0.1 - cy * 0.03, 1.35 + cy * 0.1 + cx * 0.03, -0.27, 0.01); }
  ctx.emissive(null);
  ctx.color(W); cbox(ctx, 0, 1.6, 0, 0.3, 0.3, 0.3); ctx.color(R); cbox(ctx, 0, 1.62, 0.02, 0.34, 0.2, 0.3, 0.06);
  eyes(ctx, 1.74, -0.16, "#ffe060", 0.07, 0.07);
  ctx.color(Y); for (let i = -2; i <= 2; i++) wedge(ctx, i * 0.05, 1.86, -0.15, i * 0.16, 2.12 - Math.abs(i) * 0.06, -0.15, i * 0.05 + 0.04, 1.86, -0.15, 0.015); // sunburst crest
  ctx.color(R); mirror((s) => wedge(ctx, s * 0.2, 1.5, 0.25, s * 0.85, 2.1, 0.4, s * 0.3, 0.9, 0.35, 0.02)); ctx.color(W); mirror((s) => wedge(ctx, s * 0.25, 1.4, 0.27, s * 0.7, 1.9, 0.42, s * 0.35, 1.05, 0.37, 0.02)); // back wings
}
function sunJet(ctx) { // SUN JET: the titan folded flat, nose forward (-Z): crimson fuselage, white swept wings, gold sun on the nose, twin tails (creator 2026-11-26)
  const R = "#b8222a", W = "#ececf0", Y = "#f0c020", K = "#2a2a30";
  ctx.color(R); cbox(ctx, 0, 0.55, 0.1, 0.62, 0.42, 2.6, 0.12); // fuselage: the torso laid down
  ctx.color(W); cbox(ctx, 0, 0.6, -1.35, 0.42, 0.3, 0.5, 0.1); ctx.color(R); wedge(ctx, -0.2, 0.55, -1.6, 0.2, 0.55, -1.6, 0, 0.58, -2.15, 0.12); // the head folds into the nose
  ctx.color("#ffe060"); ctx.emissive("#7a5a00"); cbox(ctx, 0, 0.86, -0.75, 0.3, 0.14, 0.6, 0.06); ctx.emissive(null); // canopy
  ctx.color(Y); ctx.emissive("#7a4a00"); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; wedge(ctx, Math.cos(a) * 0.06, 0.58 + Math.sin(a) * 0.06, -2.0, Math.cos(a) * 0.18, 0.58 + Math.sin(a) * 0.18, -1.9, Math.cos(a + 0.3) * 0.06, 0.58 + Math.sin(a + 0.3) * 0.06, -2.0, 0.01); } ctx.emissive(null);
  ctx.color(W); mirror((s) => { ctx.tri(s * 0.3, 0.52, -0.6, s * 1.9, 0.48, 0.7, s * 0.3, 0.52, 0.9); ctx.tri(s * 0.3, 0.5, -0.6, s * 0.3, 0.5, 0.9, s * 1.9, 0.46, 0.7); }); // swept wings (the back wings, spread)
  ctx.color(R); mirror((s) => cbox(ctx, s * 1.4, 0.5, 0.45, 0.5, 0.06, 0.32, 0.02)); // red wing tips
  ctx.color(R); mirror((s) => wedge(ctx, s * 0.25, 0.75, 1.0, s * 0.42, 1.45, 1.4, s * 0.25, 0.75, 1.4, 0.02)); // twin tails: the legs folded up
  ctx.color(K); mirror((s) => cbox(ctx, s * 0.2, 0.5, 1.45, 0.22, 0.24, 0.2, 0.04)); ctx.color("#ffb040"); ctx.emissive("#ff7a10"); mirror((s) => cbox(ctx, s * 0.2, 0.5, 1.56, 0.16, 0.16, 0.04, 0.02)); ctx.emissive(null); // engines glowing at the back
}
function sunTank(ctx) { // SUN TANK: the shins' treads down flat, torso riding on them, arms tucked, head low (creator 2026-11-25); knee high (creator 2026-11-28: about half its old height)
  const R = "#b8222a", W = "#ececf0", Y = "#f0c020", K = "#2a2a30", k = 0.5;
  ctx.color(K); mirror((s) => cbox(ctx, s * 0.6, 0.11, 0, 0.46, 0.24, 2.3, 0.08)); ctx.color("#4a4a52"); mirror((s) => { for (let i = -4; i <= 4; i++) cbox(ctx, s * 0.6, 0.11, i * 0.25, 0.5, 0.05, 0.06, 0.01); }); // treads
  ctx.color(W); mirror((s) => cbox(ctx, s * 0.6, 0.26, 0, 0.4, 0.08, 2.0, 0.03));
  ctx.color(R); cbox(ctx, 0, 0.4, 0.1, 1.0, 0.26, 1.6, 0.08); // hull: the chest, low and wide
  ctx.color(Y); ctx.emissive("#7a4a00"); cbox(ctx, 0, 0.42, -0.71, 0.24, 0.14, 0.04, 0.05); ctx.emissive(null);
  ctx.color(W); cbox(ctx, 0, 0.6, -0.1, 0.4, 0.16, 0.42); eyes(ctx, 0.62, -0.32, "#ffe060", 0.06, 0.05); // turret: the head
  ctx.color(R); cbox(ctx, 0, 0.58, -0.45, 0.34, 0.16, 0.2, 0.04); // mantlet
  ctx.color(R); mirror((s) => cbox(ctx, s * 0.27, 0.58, -0.62, 0.16, 0.16, 0.36, 0.03)); ctx.color(Y); mirror((s) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) seg(ctx, [s * (0.23 + c * 0.08), 0.55 + r * 0.07, -0.78], [s * (0.23 + c * 0.08), 0.55 + r * 0.07, -0.81], 0.03, 0.03); }); // the pod hatches beside the barrel, four tubes each (creator 2026-11-28)
  ctx.color(R); seg(ctx, [0, 0.6, -0.55], [0, 0.6, -2.2], 0.13, 0.13); ctx.color(Y); seg(ctx, [0, 0.6, -1.4], [0, 0.6, -1.5], 0.16, 0.16); ctx.color(K); seg(ctx, [0, 0.6, -2.1], [0, 0.6, -2.35], 0.18, 0.18); // a plain tank cannon, super robot sized, muzzle
}
function beetle(ctx) { // BeetleBirdMan: red ladybug shell with black spots, cardinal head with black mask and orange beak, H-tipped horn, amber wings
  const R = "#c41e1e", K = "#1a1a1e", S = "#9aa0a8", O = "#f0a020";
  legs(ctx, R, S, 0.95, 0.24, 0.16, R);
  ctx.color(S); cbox(ctx, -0.42, 1.38, 0, 0.32, 0.26, 0.32); ctx.color(R); cbox(ctx, -0.42, 1.05, 0, 0.2, 0.33, 0.2); ctx.color(S); cbox(ctx, -0.42, 0.72, 0, 0.23, 0.33, 0.23); ctx.color("#2a2a32"); cbox(ctx, -0.42, 0.56, 0, 0.2, 0.16, 0.18, 0.03); // left arm hangs
  if (ctx.params.chimes) tingsha(ctx, -.42, .61, -.055, 1);
  // right arm (creator 2026-11-20): hangs straight down at his side, the fist at the hip holds the bell blade level and forward, 90° to the arm like a natural grip
  const SH = [0.42, 1.42, 0], EL = [0.44, 1.08, 0], WR = [0.46, 0.8, 0];
  const G = [0.47, 0.71, -0.13], D = [0.08, 0, -1], L = (t) => [G[0] + D[0] * t, G[1] + D[1] * t, G[2] + D[2] * t];
  ctx.color(S); cbox(ctx, 0.42, 1.38, 0, 0.32, 0.26, 0.32); // shoulder
  ctx.color(R); seg(ctx, SH, EL, 0.2, 0.2); ctx.color(S); cbox(ctx, EL[0], EL[1], EL[2], 0.2, 0.12, 0.2, 0.04); seg(ctx, EL, WR, 0.23, 0.23); // upper arm, elbow, forearm in one straight line
  ctx.color("#3a2a18"); seg(ctx, [0.46, 0.71, 0.12], L(0.02), 0.07, 0.07); // the wrapped grip through the fist, pommel peeking out behind
  ctx.color("#2a2a32"); seg(ctx, [0.46, 0.82, 0], [0.46, 0.62, 0], 0.22, 0.22); cbox(ctx, 0.465, 0.71, -0.02, 0.2, 0.2, 0.2, 0.04); // fist closed round the grip, knuckles forward
  ctx.color("#d4a838"); seg(ctx, L(0), L(0.06), 0.26, 0.16); // guard ahead of the fist
  ctx.color("#c9a040"); seg(ctx, L(0.05), L(0.95), 0.12, 0.34); // tenseiga's blunt gold bell blade, forward and down
  ctx.color("#4f6a48"); seg(ctx, L(0.14), L(0.86), 0.14, 0.24); // the green-bronze panel down its face
  ctx.color("#e0b848"); for (const t of [0.35, 0.65]) seg(ctx, L(t), L(t + 0.05), 0.16, 0.3); // gold cross studs
  ctx.color(R); cbox(ctx, 0, 0.85, 0.05, 0.6, 0.75, 0.6, 0.18); // the carapace
  ctx.color(K); for (const [x, y] of [[-0.18, 1.3], [0.18, 1.3], [-0.2, 1.0], [0.2, 1.0], [0, 1.45]]) cbox(ctx, x, y, 0.355, 0.12, 0.12, 0.02, 0.03); // spots on the back
  mirror((s) => cbox(ctx, s * 0.002, 0.88, 0.355, 0.012, 0.7, 0.02, 0.003)); // the shell's seam
  ctx.color(R); cbox(ctx, 0, 1.4, -0.22, 0.28, 0.28, 0.26, 0.08); // cardinal head
  ctx.color(K); cbox(ctx, 0, 1.46, -0.36, 0.24, 0.12, 0.03, 0.02); // black mask
  ctx.color(O); wedge(ctx, -0.06, 1.48, -0.37, 0.06, 1.48, -0.37, 0, 1.4, -0.55, 0.03); // beak
  eyes(ctx, 1.52, -0.38, "#ffffff", 0.08, 0.04);
  ctx.color(R); cbox(ctx, 0, 1.68, -0.28, 0.05, 0.4, 0.05, 0.01); cbox(ctx, 0, 2.08, -0.28, 0.22, 0.04, 0.04, 0.01); mirror((s) => cbox(ctx, s * 0.11, 1.98, -0.28, 0.04, 0.24, 0.04, 0.01)); // the H horn
  mirror((s) => { // wing shield carapace (creator 2026-11-19): two domed red ladybug shells riding high over the shoulders and back, black spots, flared out over the wings like the card
    ctx.color(R); ell(ctx, s * 0.34, 1.6, 0.2, 0.3, 0.13, 0.42, 12); ell(ctx, s * 0.5, 1.5, 0.3, 0.16, 0.1, 0.3, 10); // the shell and its flared outer lip
    ctx.color(K); ell(ctx, s * 0.34, 1.585, 0.2, 0.31, 0.11, 0.43, 12); // dark underside rim
    ctx.color(R); ell(ctx, s * 0.34, 1.62, 0.2, 0.29, 0.12, 0.41, 12);
    ctx.color(K); for (const [x, z] of [[0.28, 0.0], [0.42, 0.22], [0.26, 0.4], [0.48, 0.42]]) { const k = 1 - ((x - 0.34) / 0.29) ** 2 - ((z - 0.2) / 0.41) ** 2; ell(ctx, s * x, 1.62 + 0.12 * Math.sqrt(Math.max(0, k)) - 0.005, z, 0.065, 0.018, 0.065, 8); } // spots, flush on the shell's curve
  });
  ctx.color("#f0c070"); ctx.emissive("#3a2008"); mirror((s) => { wedge(ctx, s * 0.15, 1.3, 0.3, s * 1.0, 1.7, 0.45, s * 0.9, 1.0, 0.42, 0.01); wedge(ctx, s * 0.15, 1.1, 0.3, s * 0.75, 0.6, 0.42, s * 0.85, 0.95, 0.42, 0.01); }); ctx.emissive(null);
}
function ell(ctx, cx, cy, cz, rx, ry, rz, n = 14) {
  // a smooth ellipsoid: Mimi's grown, rounded plates
  const pt = (i, j) => { const t = Math.PI * i / n, f = 2 * Math.PI * j / n; return [cx + rx * Math.sin(t) * Math.cos(f), cy + ry * Math.cos(t), cz + rz * Math.sin(t) * Math.sin(f)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const A = pt(i, j), B = pt(i + 1, j), C = pt(i + 1, j + 1), D = pt(i, j + 1); ctx.quad(...A, ...D, ...C, ...B); }
}
function cyl(ctx, x, y0, y1, z, r0, r1, n = 20, rz0 = r0, rz1 = r1) {
  // a round limb segment, r0 at y0 to r1 at y1 (creator 2026-11-19: Mimi's arms and legs are cylindrical, not blocky)
  for (let j = 0; j < n; j++) {
    const f0 = 2 * Math.PI * j / n, f1 = 2 * Math.PI * (j + 1) / n;
    const T = (f, r, rz) => [x + r * Math.cos(f), 0, z + rz * Math.sin(f)];
    const a = T(f0, r1, rz1), b = T(f1, r1, rz1), c = T(f1, r0, rz0), d = T(f0, r0, rz0);
    ctx.quad(a[0], y1, a[2], b[0], y1, b[2], c[0], y0, c[2], d[0], y0, d[2]);
  }
}
function band(ctx, x, y, z, r, h = 0.035, rz = r) { cyl(ctx, x, y - h / 2, y + h / 2, z, r * 1.03, r * 1.03, 14, rz * 1.03, rz * 1.03); }
function mimi(ctx) { // Mimi Mech, grown not built (creator 2026-11-18): rounded plates, a Kangaskhan-ish snout and brow, rabbit ears, the mimic in the chest pouch
  // creator's note 2026-11-19: round limbs, wings mount on the back at the ruby spheres, open in flight / closed on the ground,
  // forehead plate salmon-pink with a touch of brown; one pilot, Mimi Carr (the held gem is hers, not the mech's)
  const G = "#ecebf0", P = "#f2a0bc", B = "#9cd0f2", K = "#3a3a44", F = "#d48a76", RU = "#b81828";
  mirror((s) => { // legs: round thighs, a knee dome, shins that flare into big padded feet
    const x = s * 0.19;
    ctx.color(G); cyl(ctx, x, 0.6, 0.98, 0, 0.13, 0.16); ell(ctx, x, 0.98, 0, 0.16, 0.05, 0.16, 10);
    ctx.color(P); band(ctx, x, 0.86, 0, 0.15); ctx.color(B); band(ctx, x, 0.78, 0, 0.14);
    ctx.color(K); cyl(ctx, x, 0.5, 0.62, 0, 0.09, 0.09, 10);
    ctx.color(P); ell(ctx, x, 0.56, -0.05, 0.12, 0.1, 0.11); // knee dome
    ctx.color(G); cyl(ctx, x, 0.14, 0.52, 0, 0.17, 0.12, 14, 0.19, 0.13);
    ctx.color(P); band(ctx, x, 0.4, 0, 0.14, 0.04, 0.15); ctx.color(B); band(ctx, x, 0.3, 0, 0.155, 0.04, 0.17);
    ctx.color(P); ell(ctx, x, 0.07, -0.08, 0.17, 0.08, 0.25); // padded foot
    ctx.color(G); for (const dx of [-0.07, 0, 0.07]) ell(ctx, x + dx, 0.05, -0.31, 0.045, 0.04, 0.055, 6); // toe claws
    ctx.color(P); ell(ctx, s * 0.32, 0.22, 0, 0.05, 0.07, 0.07, 8); // ankle disc
  });
  ctx.color(G); ell(ctx, 0, 0.98, 0, 0.27, 0.16, 0.2); // hips
  ctx.color(G); ell(ctx, 0, 1.28, 0, 0.29, 0.28, 0.22); // swelling chest
  ctx.color(P); ell(ctx, 0, 1.12, -0.12, 0.2, 0.16, 0.12); // the pouch
  ctx.color(K); ell(ctx, 0, 1.2, -0.2, 0.13, 0.07, 0.05, 8); // pouch mouth
  ctx.color("#8a5a2a"); cbox(ctx, 0, 1.17, -0.24, 0.16, 0.1, 0.06, 0.02); ctx.color("#d8a830"); cbox(ctx, 0, 1.27, -0.24, 0.17, 0.02, 0.07, 0.005);
  ctx.color("#f0e0c0"); for (const dx of [-0.05, -0.017, 0.017, 0.05]) wedge(ctx, dx - 0.012, 1.26, -0.275, dx + 0.012, 1.26, -0.275, dx, 1.225, -0.275, 0.004); // the mimic's teeth
  ctx.emissive("#ffd040"); ctx.color("#ffd040"); mirror((s) => ell(ctx, s * 0.03, 1.21, -0.27, 0.012, 0.012, 0.01, 6)); ctx.emissive(null);
  mirror((s) => { // arms: big domed shoulders, round upper and fore-arms with pink and blue bands, dark hands
    const x = s * 0.46;
    ctx.color(G); ell(ctx, s * 0.41, 1.5, 0, 0.15, 0.14, 0.16);
    ctx.color(P); ell(ctx, s * 0.41, 1.53, 0, 0.1, 0.04, 0.11, 8);
    ctx.color(G); cyl(ctx, x, 1.06, 1.4, 0, 0.085, 0.095);
    ctx.color(K); ell(ctx, x, 1.04, 0, 0.08, 0.06, 0.08, 8); // elbow
    ctx.color(G); cyl(ctx, s * 0.47, 0.72, 1.0, -0.02, 0.1, 0.12);
    ctx.color(P); band(ctx, s * 0.47, 0.93, -0.02, 0.118, 0.04); ctx.color(B); band(ctx, s * 0.47, 0.86, -0.02, 0.112, 0.035); ctx.color(P); band(ctx, s * 0.47, 0.79, -0.02, 0.106, 0.03);
    ctx.color(K); ell(ctx, s * 0.47, 0.64, -0.02, 0.08, 0.09, 0.08, 8); // hand
  });
  ctx.color(G); ell(ctx, 0, 1.68, 0.02, 0.15, 0.14, 0.15); // head
  ctx.color(G); ell(ctx, 0, 1.64, -0.15, 0.09, 0.07, 0.11); // the snout
  ctx.color(K); ell(ctx, 0, 1.6, -0.2, 0.06, 0.02, 0.06, 8); // mouth line
  ctx.color(F); ell(ctx, 0, 1.765, -0.1, 0.13, 0.04, 0.075, 10); // the forehead plate: salmon pink, a touch of brown
  eyes(ctx, 1.71, -0.135, "#ffe060", 0.06, 0.045);
  ctx.color(P); mirror((s) => { ell(ctx, s * 0.08, 1.92, 0.04, 0.045, 0.14, 0.03, 8); ctx.color(G); ell(ctx, s * 0.08, 1.92, 0.025, 0.05, 0.15, 0.03, 8); ctx.color(P); }); // rounded rabbit ears
  ctx.color("#b8b4c0"); ell(ctx, 0, 1.2, 0.24, 0.18, 0.26, 0.08); // grown back plate
  ctx.color(K); mirror((s) => cbox(ctx, s * 0.12, 1.02, 0.28, 0.1, 0.22, 0.08, 0.03)); // missile pods low on the back
  // the crystal wings (creator's note 2026-11-19): four broad crystal blades a side, mounted on two ruby spheres on the upper back
  // between the shoulders; flying they fan out sideways, landed they fold straight down the back
  const open = Math.max(0, Math.min(1, Number(ctx.params.open) || 0)), mix = (a, b) => a + (b - a) * open; // 0 folded .. 1 spread, tweened in quarters
  const leaf = (hx, hy, z, s, a, L, W) => { // a broad pointed blade: hub, widest at 40%, tip; two-sided
    const c = Math.cos(a), si = Math.sin(a), px = -si, py = c;
    const m = [hx + s * c * L * 0.4, hy + si * L * 0.4], t = [hx + s * c * L, hy + si * L];
    const l = [m[0] + s * px * W, m[1] + py * W], r = [m[0] - s * px * W, m[1] - py * W];
    wedge(ctx, hx, hy, z, l[0], l[1], z, t[0], t[1], z, 0.012); wedge(ctx, hx, hy, z, t[0], t[1], z, r[0], r[1], z, 0.012);
  };
  mirror((s) => {
    const hx = s * 0.13, hy = 1.3, hz = 0.4; // the ruby gems sit low on the back, hidden from the front (creator 2026-11-20)
    const os = s > 0 && ctx.params.foldRight ? 0 : open, mix = (a, b) => a + (b - a) * os; // the gallery stand folds her right wing (+x) as on her card (creator 2026-11-19)
    ctx.color(RU); ctx.emissive("#300004"); ell(ctx, hx, hy, hz, 0.075, 0.075, 0.06, 12); ctx.emissive(null); // the ruby sphere
    for (let i = 0; i < 4; i++) {
      const a = mix(-84 - i * 3, 48 - i * 30) * Math.PI / 180, L = mix(0.95 - i * 0.07, 1.0 - Math.abs(i - 1.2) * 0.13);
      ctx.color(i % 2 ? "#a8d4f8" : "#d4ecff"); ctx.emissive(i % 2 ? "#2a4a80" : "#3a5a90");
      leaf(hx, hy, hz + 0.05 + i * 0.02, s, a, L, mix(0.07, 0.11));
    }
    ctx.emissive(null);
  });
}
function junk(ctx) { // JunkDog from his card (creator 2026-11-19): olive scrap trooper, long legs on wheeled feet, rust and tan patch plates, 2x2 missile pod and long rifle on his right, red eye cluster, hip rockets. proportions my read of the card
  const O = "#5f6b3a", OD = "#454f2a", TAN = "#c9b48a", RUST = "#9a4e28", DK = "#26282c", RED = "#ff3030", U = 0.42; // U lifts the body over the longer legs
  const lamp = (x, y, z, w = 0.045) => { ctx.emissive("#ff2a20"); ctx.color("#e02420"); cbox(ctx, x, y, z, w, w, 0.05, w / 2); ctx.emissive(null); };
  mirror((s) => { // legs: thigh, tan/rust knee plate, olive shin, wheel truck
    const x = s * 0.2;
    ctx.color(OD); cbox(ctx, x, 0.78, 0, 0.2, 0.42, 0.22); // thigh
    ctx.color(s > 0 ? TAN : RUST); cbox(ctx, x, 0.66, -0.13, 0.2, 0.18, 0.06, 0.02); // knee plate
    ctx.color(O); cbox(ctx, x, 0.2, 0, 0.26, 0.46, 0.3, 0.04); ctx.color(s > 0 ? RUST : TAN); cbox(ctx, x, 0.4, -0.16, 0.18, 0.18, 0.04, 0.01); // shin and its patch
    ctx.color(TAN); cbox(ctx, x, 0.08, -0.12, 0.22, 0.14, 0.12, 0.02); // tan foot cap
    ctx.color(DK); cbox(ctx, x, 0.06, 0, 0.2, 0.08, 0.46, 0.02); // the truck under the foot
    for (const wz of [-0.18, 0.16]) for (const wx of [-1, 1]) { ctx.color("#18181b"); cbox(ctx, x + wx * 0.13, 0.0, wz, 0.06, 0.13, 0.13, 0.06); ctx.color("#8a8a90"); cbox(ctx, x + wx * 0.165, 0.04, wz, 0.012, 0.05, 0.05, 0.02); }
  });
  ctx.color(DK); cbox(ctx, 0, 0.98, 0, 0.42, 0.14, 0.3); // hips
  mirror((s) => { // hip rockets (creator 2026-11-19): a green tube pod each side, four red missile tips poking out the front
    const H = 0.17; // raised up the hip (creator 2026-11-19)
    ctx.color(O); cbox(ctx, s * 0.33, 0.9 + H, -0.02, 0.17, 0.2, 0.34, 0.05); ctx.color(OD); cbox(ctx, s * 0.33, 0.9 + H, -0.195, 0.16, 0.19, 0.02, 0.01);
    for (const [tx, ty0] of [[-0.042, 0.95], [0.042, 0.95], [-0.042, 0.865], [0.042, 0.865]]) { const ty = ty0 + H; ctx.color("#2f3a1e"); cbox(ctx, s * 0.33 + tx, ty, -0.205, 0.065, 0.065, 0.03, 0.03); lamp(s * 0.33 + tx, ty + 0.008, -0.23, 0.045); }
  });
  ctx.color(O); cbox(ctx, 0, 0.7 + U, 0, 0.58, 0.48, 0.42, 0.08); // boxy torso
  ctx.color(OD); cbox(ctx, 0, 1.18 + U, 0, 0.46, 0.06, 0.36); // collar
  ctx.color("#3a3d42"); cbox(ctx, -0.12, 0.9 + U, -0.215, 0.13, 0.14, 0.03, 0.02); ctx.color(RUST); cbox(ctx, 0.0, 0.76 + U, -0.215, 0.13, 0.13, 0.03, 0.02); ctx.color(TAN); cbox(ctx, 0.14, 0.78 + U, -0.215, 0.1, 0.1, 0.03, 0.01); // patch plates
  ctx.emissive("#e8e0c0"); ctx.color("#e8e0c0"); cbox(ctx, 0.11, 1.0 + U, -0.225, 0.035, 0.07, 0.01, 0.005); cbox(ctx, 0.16, 1.0 + U, -0.225, 0.035, 0.07, 0.01, 0.005); ctx.emissive(null); // the "03" stencil
  ctx.color(O); cbox(ctx, -0.02, 1.24 + U, 0.02, 0.22, 0.15, 0.22, 0.07); // small dome head
  ctx.color(DK); cbox(ctx, -0.02, 1.27 + U, -0.1, 0.15, 0.09, 0.04, 0.02);
  ctx.emissive(RED); ctx.color(RED); for (const [ex, ey] of [[-0.055, 1.3], [0.015, 1.3], [-0.02, 1.265], [0.04, 1.27]]) cbox(ctx, ex, ey + U, -0.125, 0.032, 0.032, 0.02, 0.012); ctx.emissive(null); // red eye cluster
  ctx.color(DK); cbox(ctx, 0.07, 1.36 + U, 0.04, 0.012, 0.18, 0.012, 0.004); // antenna off to one side
  ctx.color(O); cbox(ctx, 0.3, 1.22 + U, 0.02, 0.26, 0.24, 0.3, 0.04); ctx.color(TAN); cbox(ctx, 0.3, 1.22 + U, -0.14, 0.22, 0.2, 0.03, 0.02); // missile pod on his right shoulder, 2x2 tubes
  ctx.color("#1a1a1e"); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) cbox(ctx, 0.26 + i * 0.08, 1.18 + j * 0.08 + U, -0.16, 0.055, 0.055, 0.02, 0.027);
  mirror((s) => { // arms: rusty tan shoulder pads, olive upper arm, red lamp pod forearm, black fist
    ctx.color(s > 0 ? TAN : RUST); cbox(ctx, s * 0.41, 0.96 + U, 0, 0.22, 0.22, 0.28, 0.04);
    ctx.color(OD); cbox(ctx, s * 0.42, 0.74 + U, 0, 0.14, 0.22, 0.14);
    if (s > 0) { // right arm bent at the elbow, forearm forward, fist on the rifle grip (creator 2026-11-19)
      ctx.color(OD); cbox(ctx, 0.43, 0.66 + U, -0.02, 0.15, 0.14, 0.16, 0.04); // elbow
      ctx.color(O); cbox(ctx, 0.43, 0.66 + U, -0.2, 0.18, 0.18, 0.3, 0.04); // forearm reaching forward
      ctx.color(DK); cbox(ctx, 0.53, 0.68 + U, -0.2, 0.02, 0.1, 0.18, 0.01); for (let k = 0; k < 3; k++) lamp(0.545, 0.73 + U, -0.26 + k * 0.06, 0.035);
      ctx.color(DK); cbox(ctx, 0.43, 0.6 + U, -0.34, 0.14, 0.13, 0.12, 0.03); // fist wrapped round the pistol grip (creator 2026-11-20: held by the handle)
    } else {
      ctx.color(O); cbox(ctx, s * 0.43, 0.48 + U, 0, 0.18, 0.26, 0.2, 0.04);
      ctx.color(DK); cbox(ctx, s * 0.43, 0.6 + U, -0.105, 0.08, 0.16, 0.02, 0.01); for (let k = 0; k < 3; k++) lamp(s * 0.43, 0.62 + k * 0.05 + U, -0.125, 0.035);
      ctx.color(DK); cbox(ctx, s * 0.43, 0.34 + U, -0.02, 0.14, 0.13, 0.14, 0.03); // fist
    }
  });
  ctx.color("#2e3034"); cbox(ctx, 0.43, 0.69 + U, -0.42, 0.07, 0.1, 0.62, 0.02); cbox(ctx, 0.43, 0.72 + U, -1.03, 0.035, 0.035, 0.6, 0.01); cbox(ctx, 0.43, 0.79 + U, -0.48, 0.05, 0.06, 0.22, 0.01); cbox(ctx, 0.43, 0.58 + U, -0.62, 0.05, 0.12, 0.06, 0.01); ctx.color("#2a2c30"); cbox(ctx, 0.43, 0.56 + U, -0.335, 0.05, 0.16, 0.06, 0.01); cbox(ctx, 0.43, 0.6 + U, -0.42, 0.04, 0.012, 0.08, 0.004); // pistol grip under the receiver and its trigger guard
  // long rifle held level in the right fist, stock back along the forearm, magazine ahead of the hand
}

// HIKER ATLANTA (creator 2026-11-26): the card's look in 3D: navy round armour, gold vernier ports, Neptune silver and sea-teal bands (rainbow removed, creator 2026-11-26),
// gold-rimmed sheriff hat with a star, white chest star, a handcannon in each hand, shotgun on the back, axe at the hip
function hiker(ctx) {
  const N = "#1f2a6b", G = "#d4a83a", K = "#24242a", W = "#f2f2f4", BANDS = ["#e6ebf0", "#1fa89a", "#2a4fc0"];
  const port = (x, y, z, r = 0.065, face = "z") => { ctx.color(G); face === "x" ? ell(ctx, x, y, z, 0.025, r, r, 10) : ell(ctx, x, y, z, r, r, 0.025, 10); ctx.color(K); face === "x" ? ell(ctx, x + Math.sign(x) * 0.012, y, z, 0.02, r * 0.5, r * 0.5, 8) : ell(ctx, x, y, z - 0.012, r * 0.5, r * 0.5, 0.02, 8); }; // round gold port, dark core
  const bands = (x, y, z, r, rz) => BANDS.forEach((c, i) => { ctx.color(c); band(ctx, x, y + i * 0.03, z, r, 0.03, rz); });
  mirror((s) => { // legs: bulbous navy thighs and calves, gold hip/knee ports, white-teal-blue bands, a vernier pod each side of the calf
    ctx.color(N); ell(ctx, s * 0.19, 0.66, 0, 0.15, 0.2, 0.15); cyl(ctx, s * 0.19, 0.42, 0.62, 0, 0.11, 0.13);
    bands(s * 0.19, 0.56, 0, 0.13, 0.13);
    port(s * 0.2, 0.8, -0.14, 0.06); port(s * 0.19, 0.42, -0.13, 0.07);
    ctx.color(N); ell(ctx, s * 0.19, 0.27, 0, 0.16, 0.19, 0.16); cyl(ctx, s * 0.19, 0.06, 0.24, 0, 0.13, 0.15);
    bands(s * 0.19, 0.2, 0, 0.155, 0.155);
    [[s * 0.38, 0.03], [s * 0.19, 0.2]].forEach(([px, pz]) => { ctx.color(K); cyl(ctx, px, 0.14, 0.3, pz, 0.055, 0.055, 12); ctx.color(G); band(ctx, px, 0.15, pz, 0.055, 0.03); ctx.color("#7ff6ff"); ctx.emissive("#3fc8e0"); ell(ctx, px, 0.135, pz, 0.04, 0.01, 0.04, 8); ctx.emissive(null); }); // calf vernier pods: outside and behind, gold rims, blue glow
    ctx.color(K); cbox(ctx, s * 0.19, 0, 0.02, 0.26, 0.1, 0.3, 0.04); cbox(ctx, s * 0.19, 0, -0.2, 0.2, 0.08, 0.16, 0.05); cbox(ctx, s * 0.19, 0, -0.3, 0.12, 0.06, 0.08, 0.03); // angular foot, toe narrowing forward
  });
  ctx.color(N); cbox(ctx, 0, 0.9, 0, 0.42, 0.2, 0.3, 0.06); cbox(ctx, 0, 0.78, -0.12, 0.14, 0.22, 0.06, 0.03); // waist, front plate
  ctx.color(G); cbox(ctx, 0, 0.96, -0.17, 0.12, 0.12, 0.03, 0.02); // belt buckle
  ctx.color(K); for (let i = 0; i < 4; i++) cbox(ctx, 0, 1.0 + i * 0.045, -0.13, 0.3 - i * 0.02, 0.03, 0.06, 0.01); cbox(ctx, 0, 1.08, 0.03, 0.36, 0.16, 0.26, 0.04); // ribbed black abdomen
  ctx.color(N); cbox(ctx, 0, 1.17, 0, 0.6, 0.38, 0.4, 0.12); // tapered chest
  ctx.color(W); ctx.emissive("#202020"); // the white sheriff star
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5, b = a + Math.PI / 5; wedge(ctx, 0, 1.38, -0.215, Math.cos(a) * 0.1, 1.38 - Math.sin(a) * 0.1, -0.215, Math.cos(b) * 0.04, 1.38 - Math.sin(b) * 0.04, -0.215, 0.01); wedge(ctx, 0, 1.38, -0.215, Math.cos(b) * 0.04, 1.38 - Math.sin(b) * 0.04, -0.215, Math.cos(a + 2 * Math.PI / 5) * 0.1, 1.38 - Math.sin(a + 2 * Math.PI / 5) * 0.1, -0.215, 0.01); }
  ctx.emissive(null);
  ctx.color(G); mirror((s) => { for (let i = 0; i < 3; i++) cbox(ctx, s * 0.17, 1.2 + i * 0.035, -0.21, 0.11, 0.022, 0.02, 0.005); }); // ribbed gold chest vents
  ctx.color(N); ell(ctx, 0, 1.6, 0, 0.13, 0.13, 0.14); // round navy helmet
  ctx.color(K); cbox(ctx, 0, 1.55, -0.1, 0.18, 0.13, 0.06, 0.03); // black faceplate
  ctx.color("#7ff6ff"); ctx.emissive("#7ff6ff"); cbox(ctx, 0, 1.6, -0.135, 0.13, 0.025, 0.02, 0.008); ctx.emissive(null); // glowing visor slit
  ctx.color(N); ell(ctx, 0, 1.71, 0, 0.34, 0.025, 0.28, 20); // brim, navy disc
  ctx.color(G); band(ctx, 0, 1.715, 0, 0.335, 0.03, 0.275); mirror((s) => { ctx.color(N); seg(ctx, [s * 0.26, 1.71, 0], [s * 0.37, 1.78, 0], 0.05, 0.42); ctx.color(G); seg(ctx, [s * 0.36, 1.77, 0], [s * 0.38, 1.8, 0], 0.03, 0.42); }); // gold rim, sides curled up
  ctx.color(N); cyl(ctx, 0, 1.71, 1.84, 0.01, 0.15, 0.12, 18, 0.14, 0.11); ctx.color(G); band(ctx, 0, 1.735, 0.01, 0.15, 0.03, 0.14); // crown, gold hatband
  ctx.color(G); ctx.emissive("#3a2a00"); for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * 2 * Math.PI / 5; wedge(ctx, 0, 1.79, -0.135, Math.cos(a) * 0.05, 1.79 - Math.sin(a) * 0.05, -0.135, Math.cos(a + 0.63) * 0.02, 1.79 - Math.sin(a + 0.63) * 0.02, -0.135, 0.008); wedge(ctx, 0, 1.79, -0.135, Math.cos(a - 0.63) * 0.02, 1.79 - Math.sin(a - 0.63) * 0.02, -0.135, Math.cos(a) * 0.05, 1.79 - Math.sin(a) * 0.05, -0.135, 0.008); } ctx.emissive(null); // gold hat star
  mirror((s) => { // arms: big spherical shoulders with a side port and mid band, round navy arms, elbow ports, a revolver in each hand
    ctx.color(N); ell(ctx, s * 0.5, 1.36, 0, 0.2, 0.19, 0.19);
    bands(s * 0.5, 1.31, 0, 0.19, 0.19);
    port(s * 0.7, 1.38, 0, 0.07, "x");
    ctx.color(N); cyl(ctx, s * 0.5, 0.98, 1.2, 0, 0.09, 0.1);
    port(s * 0.5, 1.0, 0.1, 0.05);
    ctx.color(N); cbox(ctx, s * 0.5, 0.92, -0.14, 0.18, 0.17, 0.3, 0.07); // forearm reaching forward
    ctx.color(K); cbox(ctx, s * 0.5, 0.88, -0.32, 0.14, 0.14, 0.12, 0.04); // fist on the grip
    ctx.color("#2a2a30"); cbox(ctx, s * 0.5, 0.94, -0.44, 0.08, 0.1, 0.18, 0.02); ell(ctx, s * 0.5, 0.95, -0.46, 0.055, 0.055, 0.06, 10); // revolver frame and cylinder
    cyl(ctx, s * 0.5, 0.965, 0.965, -0.6, 0.03, 0.03); for (let i = 0; i < 12; i++) { const f0 = i / 12 * Math.PI * 2, f1 = (i + 1) / 12 * Math.PI * 2; ctx.quad(s * 0.5 + Math.cos(f0) * 0.03, 0.965 + Math.sin(f0) * 0.03, -0.52, s * 0.5 + Math.cos(f1) * 0.03, 0.965 + Math.sin(f1) * 0.03, -0.52, s * 0.5 + Math.cos(f1) * 0.03, 0.965 + Math.sin(f1) * 0.03, -0.82, s * 0.5 + Math.cos(f0) * 0.03, 0.965 + Math.sin(f0) * 0.03, -0.82); } // long round barrel
    cbox(ctx, s * 0.5, 0.995, -0.8, 0.015, 0.03, 0.03, 0.005); // front sight
    ctx.color(G); cbox(ctx, s * 0.5, 0.86, -0.33, 0.05, 0.09, 0.06, 0.01); // brass grip plate
  });
  ctx.color("#2a2a30"); seg(ctx, [0.22, 0.85, 0.3], [-0.24, 2.0, 0.3], 0.09, 0.09); seg(ctx, [0.3, 0.85, 0.3], [-0.14, 1.95, 0.3], 0.08, 0.08); cbox(ctx, 0.18, 1.0, 0.3, 0.2, 0.3, 0.1, 0.03); // double-barrel shotgun slung across the back, muzzles past the left shoulder
  ctx.color(G); cbox(ctx, -0.36, 0.78, -0.02, 0.06, 0.22, 0.12, 0.02); cbox(ctx, -0.38, 0.6, -0.02, 0.04, 0.44, 0.04, 0.01); // gold holster and axe haft at the left hip
  ctx.color("#c8ccd2"); ctx.emissive("#0a2a3a"); wedge(ctx, -0.39, 0.5, -0.02, -0.39, 0.32, 0.14, -0.39, 0.32, -0.18, 0.012); wedge(ctx, -0.39, 0.5, -0.02, -0.39, 0.66, -0.12, -0.39, 0.66, 0.08, 0.012); ctx.emissive(null); // vibro-axe head: a broad blade off the haft
}
// THE RIG (creator 2026-11-30: "animations for each other to see the action"): every frame is cut into hips, torso,
// two arms and two legs by where each face sits, so one walk, flight, recoil and swing clip moves them all. A first
// silent pass measures the body's height; hips sit at 45% of it, shoulders at 76%. Faces out past the torso and
// not behind the back ride an arm; faces below the hips ride the leg on their side. My pick of cuts.
const SILENT = { tri() {}, quad() {}, color() {}, emissive() {}, flat() {}, smooth() {}, metalness() {}, roughness() {} };

function catHead(ctx, y, z, col, trim, earH, earW, fang, flare = 0, back = 0) { // GATOROBO's animal-eared helm (creator's CoH pictures): a rounded cat skull, visor, ears up
  ctx.color(col); ell(ctx, 0, y + 0.13, z, 0.15, 0.14, 0.15, 12); cbox(ctx, 0, y + 0.02, z - 0.08, 0.2, 0.1, 0.14, 0.05); // skull and muzzle
  ctx.color("#1a1a1e"); cbox(ctx, 0, y + 0.13, z - 0.145, 0.22, 0.05, 0.03, 0.01); // the dark visor band
  eyes(ctx, y + 0.14, z - 0.16, "#7dffb0", 0.06, 0.05);
  mirror((sd) => { ctx.color(col); wedge(ctx, sd * 0.05, y + 0.22, z, sd * (0.05 + earW), y + 0.22, z, sd * (0.07 + earW * 0.6 + flare), y + 0.22 + earH, z + 0.02 + back, 0.03); ctx.color(trim); wedge(ctx, sd * 0.07, y + 0.24, z - 0.035, sd * (0.03 + earW), y + 0.24, z - 0.035, sd * (0.07 + earW * 0.6 + flare * 0.85), y + 0.2 + earH * 0.85, z - 0.015 + back * 0.85, 0.005); }); // ears, inner plate
  if (fang) { ctx.color("#f2ead8"); mirror((sd) => wedge(ctx, sd * 0.05, y + 0.0, z - 0.14, sd * 0.09, y + 0.0, z - 0.14, sd * 0.07, y - fang, z - 0.16, 0.02)); } // saber fangs
}
function hexes(ctx, x, y, z, w, h, col) { ctx.color(col); ctx.emissive("#2a3008"); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) cbox(ctx, x - w / 3 + i * w / 3 + (j % 2) * w / 6, y + j * h / 2, z, w / 4.2, h / 2.6, 0.015, 0.02); ctx.emissive(null); } // the suit's yellow-green hex weave
function gato(ctx, m) { // GATOROBO (creator 2026-12-04/09): Kheldian magitech suit, three forms. 1 LION small gold speedster with long bunny ears; 2 SABERTOOTH hulking dire cat; 3 TIGER orange and black flying tiger
  const GOLD = "#d4a838", GREY = "#8a8f98", HEX = "#b8c040", K = "#1a1a1e";
  if (m === 2) { // SABERTOOTH (creator 2026-12-09): a hulking musclebound cat-man mech: bone and amber plate over swollen muscle, dark stripes, saber fangs, a tail
    const B = "#c9a46a", M = "#a87c48", D = "#3a2818";
    mirror((sd) => { // thick digitigrade legs
      ctx.color(M); ell(ctx, sd * 0.24, 0.78, 0, 0.2, 0.3, 0.22, 12); // bulging thigh
      ctx.color(B); seg(ctx, [sd * 0.25, 0.55, 0.02], [sd * 0.26, 0.2, 0.12], 0.24, 0.26); // shin raked back like a cat's hock
      ctx.color(GREY); cbox(ctx, sd * 0.26, 0.48, -0.12, 0.2, 0.14, 0.06, 0.02); // knee plate
      ctx.color(K); cbox(ctx, sd * 0.26, 0, -0.04, 0.3, 0.12, 0.42, 0.04); ctx.color("#f2ead8"); for (let i = -1; i <= 1; i++) wedge(ctx, sd * 0.26 + i * 0.08 - 0.025, 0.04, -0.25, sd * 0.26 + i * 0.08 + 0.025, 0.04, -0.25, sd * 0.26 + i * 0.08, 0.02, -0.33, 0.02); // paw boot, toe claws
    });
    ctx.color(GREY); cbox(ctx, 0, 0.9, 0.02, 0.5, 0.18, 0.4, 0.06); // waist
    ctx.color(M); for (let r = 0; r < 3; r++) mirror((sd) => cbox(ctx, sd * 0.08, 0.98 + r * 0.1, -0.2, 0.13, 0.08, 0.06, 0.03)); // abs
    ctx.color(B); cbox(ctx, 0, 1.02, 0.04, 0.56, 0.42, 0.42, 0.14); // core
    ctx.color(M); mirror((sd) => ell(ctx, sd * 0.17, 1.46, -0.12, 0.22, 0.15, 0.16, 12)); // pecs
    ctx.color(B); ell(ctx, 0, 1.52, 0.08, 0.52, 0.26, 0.3, 14); // the broad back and chest plate
    ctx.color(M); ell(ctx, 0, 1.7, 0.08, 0.3, 0.12, 0.2, 12); // trapezius mound
    hexes(ctx, 0, 1.34, -0.26, 0.26, 0.14, HEX);
    ctx.color(D); for (const y of [1.08, 1.2]) mirror((sd) => cbox(ctx, sd * 0.24, y, -0.215, 0.08, 0.035, 0.02, 0.01)); mirror((sd) => { for (const y of [1.3, 1.42]) cbox(ctx, sd * 0.34, y, -0.25, 0.1, 0.03, 0.04, 0.01); }); // dark stripes laid flat on the plate
    mirror((sd) => { // arms as thick as her legs
      ctx.color(B); ell(ctx, sd * 0.6, 1.56, 0.04, 0.24, 0.2, 0.24, 12); // deltoid cap
      ctx.color(M); ell(ctx, sd * 0.66, 1.26, 0.02, 0.15, 0.24, 0.16, 12); // bicep
      ctx.color(GREY); cbox(ctx, sd * 0.68, 1.0, 0.02, 0.18, 0.1, 0.18, 0.04); // elbow
      ctx.color(B); seg(ctx, [sd * 0.68, 1.0, 0.02], [sd * 0.7, 0.66, -0.04], 0.3, 0.28); // forearm, swollen at the wrist
      ctx.color(D); for (const y of [0.78, 0.9]) cbox(ctx, sd * 0.69, y, -0.16, 0.24, 0.04, 0.02, 0.01);
      ctx.color(K); cbox(ctx, sd * 0.7, 0.5, -0.04, 0.26, 0.18, 0.26, 0.06); // paw-fist
      ctx.color("#f2ead8"); for (let i = 0; i < 3; i++) wedge(ctx, sd * (0.61 + i * 0.08), 0.52, -0.17, sd * (0.65 + i * 0.08), 0.52, -0.17, sd * (0.63 + i * 0.08), 0.36, -0.28, 0.02); // claws
    });
    ctx.color(B); seg(ctx, [0, 0.95, 0.24], [0, 0.6, 0.6], 0.16, 0.16); seg(ctx, [0, 0.6, 0.6], [0, 0.42, 0.95], 0.12, 0.12); ctx.color(D); cbox(ctx, 0, 0.36, 0.98, 0.12, 0.1, 0.12, 0.03); // short heavy tail
    catHead(ctx, 1.66, -0.16, B, D, 0.36, 0.08, 0.2, 0.07, 0.1); // ears as in the creator's CoH pictures: tall narrow blades flared out and swept back
    ctx.color(M); ell(ctx, 0, 1.66, -0.24, 0.15, 0.08, 0.1, 10); // heavy jaw under the fangs
    return;
  }
  if (m === 3) { // TIGER: the flying form, orange with black stripes, vibro claws, swept wings
    const O = "#e07020";
    legs(ctx, O, K, 0.98, 0.22, 0.15, K);
    ctx.color(O); cbox(ctx, 0, 0.98, 0, 0.56, 0.64, 0.42, 0.14); ctx.color(K); for (const y of [1.08, 1.24, 1.4]) mirror((sd) => { cbox(ctx, sd * 0.19, y, -0.215, 0.16, 0.04, 0.02, 0.01); cbox(ctx, sd * 0.285, y - 0.04, 0, 0.02, 0.04, 0.3, 0.01); }); // stripes laid flat across chest and flanks
    for (const y of [0.3, 0.62]) mirror((sd) => cbox(ctx, sd * 0.15, y, -0.12, 0.2, 0.04, 0.02, 0.01)); // stripes on the shins and thighs
    arms(ctx, O, K, 1.6, 0.7, 0.18, 0.38);
    ctx.color("#ff5020"); ctx.emissive("#601000"); mirror((sd) => { for (let i = 0; i < 3; i++) wedge(ctx, sd * (0.33 + i * 0.05), 0.78, -0.08, sd * (0.36 + i * 0.05), 0.78, -0.08, sd * (0.35 + i * 0.05), 0.58, -0.2, 0.015); }); ctx.emissive(null); // heat-vibro claws
    ctx.color(GREY); cbox(ctx, 0, 1.2, 0.28, 0.34, 0.4, 0.14, 0.05); ctx.color("#ff8a30"); ctx.emissive("#a03000"); mirror((sd) => cyl(ctx, sd * 0.1, 0.98, 1.06, 0.33, 0.06, 0.07, 10)); ctx.emissive(null); // jet pack, glowing nozzles
    mirror((sd) => { ctx.color(O); wedge(ctx, sd * 0.16, 1.5, 0.32, sd * 0.85, 1.62, 0.78, sd * 0.58, 1.22, 0.6, 0.02); ctx.color(K); wedge(ctx, sd * 0.4, 1.47, 0.46, sd * 0.72, 1.56, 0.7, sd * 0.56, 1.36, 0.6, 0.025); }); // fighter wings swept back off the jet pack, black bar
    ctx.color(O); seg(ctx, [0, 0.95, 0.2], [0, 0.75, 0.55], 0.08, 0.08); seg(ctx, [0, 0.75, 0.55], [0, 0.9, 0.95], 0.07, 0.07); ctx.color(K); seg(ctx, [0, 0.9, 0.95], [0, 1.08, 1.1], 0.07, 0.07); // a long tiger tail, black tip
    catHead(ctx, 1.62, -0.05, O, K, 0.16, 0.1, 0);
    ctx.color(K); for (const x of [-0.06, 0, 0.06]) cbox(ctx, x, 1.82, -0.06, 0.02, 0.02, 0.22, 0.005);
    return;
  }
  // LION: the small gold speedster, grey joints, hex weave, spotted cape, mane collar, extra long bunny ears
  legs(ctx, GOLD, GREY, 0.9, 0.2, 0.14, GREY);
  ctx.color(GOLD); cbox(ctx, 0, 0.9, 0, 0.5, 0.56, 0.36, 0.12); ctx.color(GREY); cbox(ctx, 0, 0.88, 0, 0.4, 0.1, 0.38, 0.04);
  hexes(ctx, 0, 1.08, -0.185, 0.3, 0.2, HEX);
  arms(ctx, GOLD, GREY, 1.42, 0.62, 0.16, 0.34);
  ctx.color("#e8c050"); cyl(ctx, 0, 1.38, 1.5, 0, 0.26, 0.2, 16); // the mane collar
  ctx.color("#c8a060"); wedge(ctx, -0.24, 1.42, 0.2, 0.24, 1.42, 0.2, 0, 0.35, 0.34, 0.01); wedge(ctx, -0.24, 1.42, 0.2, 0, 0.35, 0.34, -0.36, 0.45, 0.28, 0.01); wedge(ctx, 0.24, 1.42, 0.2, 0.36, 0.45, 0.28, 0, 0.35, 0.34, 0.01); // the spotted cape
  ctx.color("#5a3818"); for (const [x, y] of [[-0.12, 1.1], [0.1, 0.95], [-0.05, 0.72], [0.18, 0.6], [-0.2, 0.62], [0.02, 1.25]]) ell(ctx, x, y, 0.29 + (1.42 - y) * 0.05, 0.04, 0.035, 0.01, 6);
  catHead(ctx, 1.48, -0.04, GOLD, "#f0e0a0", 0.5, 0.07, 0);
}
function build(ctx) {
  const f = ctx.params.frame ?? "real", m = ctx.params.mode ?? 1;
  if (f === "gate" && ctx.params.jets) return jets(ctx);
  if (f === "djinn") djinn(ctx); else if (f === "emp") emp(ctx); else if (f === "aura") aura(ctx); else if (f === "sun") (ctx.params.form === "jet" ? sunJet : ctx.params.form === "tank" ? sunTank : sun)(ctx); else if (f === "beetle") beetle(ctx); else if (f === "mimi") mimi(ctx); else if (f === "hiker") hiker(ctx); else if (f === "solara") solara(ctx); else if (f === "gate") gate(ctx, m); else if (f === "gato") gato(ctx, m); else if (f === "junk" || (f === "real" && m === 0)) junk(ctx); else real(ctx);
}
function measure(params) {
  let top = 0.5; const see = (...a) => { for (let i = 1; i < a.length; i += 3) if (a[i] > top) top = a[i]; };
  build({ ...SILENT, params, tri: see, quad: see });
  const H = Math.min(4, top), sx = { emp: 0.42, djinn: 0.4, hiker: 0.36, solara: 0.32, beetle: 0.3, mimi: 0.34 }[params.frame] ?? 0.34;
  return { H, hip: H * 0.45, sh: H * 0.76, sx };
}
export function skeleton(ctx) {
  const R = measure(ctx.params ?? {});
  return {
    root: { pivot: [0, 0, 0] },
    hips: { parent: "root", pivot: [0, R.hip, 0] },
    torso: { parent: "hips", pivot: [0, R.hip + 0.05, 0] },
    armL: { parent: "torso", pivot: [-(R.sx + 0.08), R.sh, 0] },
    armR: { parent: "torso", pivot: [R.sx + 0.08, R.sh, 0] },
    legL: { parent: "hips", pivot: [-0.18, R.hip, 0] },
    legR: { parent: "hips", pivot: [0.18, R.hip, 0] },
  };
}
export function geometry(ctx) {
  if (ctx.params.remap) { // the paint garage: each original colour this mech is painted in swaps for the pilot's pick
    const R = ctx.params.remap, base = ctx.color.bind(ctx);
    ctx.color = (c) => base(typeof c === "string" ? R[c.toLowerCase()] ?? c : c);
  }
  const R = measure(ctx.params), T = ctx.tri.bind(ctx), Q = ctx.quad.bind(ctx), B = ctx.bone.bind(ctx);
  let cur = "";
  const pick = (a) => { // the bone a face rides, by its centre
    let x = 0, y = 0, z = 0; const n = a.length / 3; for (let i = 0; i < a.length; i += 3) { x += a[i]; y += a[i + 1]; z += a[i + 2]; } x /= n; y /= n; z /= n;
    const b = ctx.params.frame === "beetle" && x < -.34 && z < -.047 && y < .65 ? "armL" : Math.abs(x) > R.sx && y > R.H * 0.22 && z < 0.16 ? (x < 0 ? "armL" : "armR") : y < R.hip ? (Math.abs(x) < 0.05 ? "hips" : x < 0 ? "legL" : "legR") : "torso";
    if (b !== cur) { cur = b; B(b); }
  };
  ctx.tri = (...a) => { pick(a); T(...a); };
  ctx.quad = (...a) => { pick(a); Q(...a); };
  ctx.metalness(0.45); ctx.roughness(0.4);
  build(ctx);
}
export function collider() { return null; }
