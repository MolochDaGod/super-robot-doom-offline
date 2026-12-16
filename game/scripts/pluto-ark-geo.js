// Pluto HQ's ark floors: every built piece of the giant hex ark city, one part per object (params.part).
// hill = the terraced hex ground · city = hex towers and residential frames · flora = parks · miniark = the tiny ark people live in
// slab / ground = a floor and its frost map · ramp / helix = the ways down · lamps / lampline / scrap / gate / pad = dressing
import { grid, DATA as D, W, R, topOf, rects } from "./lib/pluto-ark-shape.js";
const PI = Math.PI, D2R = PI / 180;
const PAVE = "cdn/texture-hexagonal-stone-paving.png", ROCK = "cdn/texture-frosted-rock-cliff.png", PLATE = "cdn/texture-riveted-metal-panels.png";
const SKIN = [
  { top: "#cfd3c8", park: "#5f9a52", skirt: "#ecebe4", body: "#565c74", trim: "#2a2d3a", win: ["#ffc46b", "#8fe4ff", "#ffe9b0"], leaf: "#2f6a34", tip: "#8fd08a", glow: "#5fe0ff" },
  { top: "#9a978a", park: "#46703f", skirt: "#a8a496", body: "#5a5e58", trim: "#2a2c26", win: ["#b6ff9a", "#ff7ad9", "#eaffc0"], leaf: "#1d4a2c", tip: "#7fe0a0", glow: "#9dff7a" },
  { top: "#5e5850", park: "#3a3628", skirt: "#4e4840", body: "#5a3626", trim: "#1c1814", win: ["#ff9a3a", "#ff5a3a", "#ffd27a"], leaf: "#3a3026", tip: "#6a5a48", glow: "#ffb020" },
];
function kit(ctx, vis = true) {
  let c = 1, s = 0, ox = 0, oy = 0, oz = 0;
  const K = {};
  K.set = (yaw = 0, x = 0, y = 0, z = 0) => { c = Math.cos(yaw * D2R); s = Math.sin(yaw * D2R); ox = x; oy = y; oz = z; };
  const T = (p) => [ox + p[0] * c - p[2] * s, oy + p[1], oz + p[0] * s + p[2] * c];
  K.col = (css, a) => { if (vis) ctx.color(css, a); }; K.glow = (css) => { if (vis) ctx.emissive(css ?? null); }; K.tex = (t) => { if (vis) ctx.albedo(t ?? null); };
  const quadW = (a, b, e, d, o) => { // world points; o = a point the face looks away from
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * ((a[0] + e[0]) / 2 - o[0]) + ny * ((a[1] + e[1]) / 2 - o[1]) + nz * ((a[2] + e[2]) / 2 - o[2]) >= 0) ctx.quad(a[0], a[1], a[2], b[0], b[1], b[2], e[0], e[1], e[2], d[0], d[1], d[2]);
    else ctx.quad(a[0], a[1], a[2], d[0], d[1], d[2], e[0], e[1], e[2], b[0], b[1], b[2]);
  };
  const triW = (a, b, e, o) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = e[0] - a[0], vy = e[1] - a[1], vz = e[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * (a[0] - o[0]) + ny * (a[1] - o[1]) + nz * (a[2] - o[2]) >= 0) ctx.tri(a[0], a[1], a[2], b[0], b[1], b[2], e[0], e[1], e[2]); else ctx.tri(a[0], a[1], a[2], e[0], e[1], e[2], b[0], b[1], b[2]);
  };
  K.quad = (a, b, e, d, o) => quadW(T(a), T(b), T(e), T(d), T(o));
  K.tri = (a, b, e, o) => triW(T(a), T(b), T(e), T(o));
  K.up = (a, b, e) => { const A = T(a); triW(A, T(b), T(e), [A[0], A[1] - 1e4, A[2]]); };
  K.hexa = (P) => { const Q = P.map(T), o = [0, 0, 0]; for (const q of Q) { o[0] += q[0] / 8; o[1] += q[1] / 8; o[2] += q[2] / 8; }
    for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) quadW(Q[f[0]], Q[f[1]], Q[f[2]], Q[f[3]], o); };
  K.box = (x0, y0, z0, x1, y1, z1) => K.hexa([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]);
  K.ring = (cx, cz, r, n = 6, rot = 30) => Array.from({ length: n }, (_, i) => [cx + r * Math.cos((rot + i * 360 / n) * D2R), cz + r * Math.sin((rot + i * 360 / n) * D2R)]);
  // an upright prism (hex by default), r1 = its top radius; cap: its lid
  K.prism = (cx, cz, r, y0, y1, n = 6, rot = 30, r1 = r, cap = true) => { const a = K.ring(cx, cz, r, n, rot), b = K.ring(cx, cz, r1, n, rot), o = [cx, (y0 + y1) / 2, cz];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.quad([a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]], o); if (cap && r1 > 0.01) K.tri([cx, y1, cz], [b[i][0], y1, b[i][1]], [b[j][0], y1, b[j][1]], o); } };
  K.beam = (a, b, t = 1) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1; d[0] /= L; d[1] /= L; d[2] /= L;
    let u = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [d[2], 0, -d[0]]; const ul = Math.hypot(u[0], u[1], u[2]); u = u.map((v) => v / ul * t / 2);
    const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; const P = (p, i, j) => [p[0] + u[0] * i + w[0] * j, p[1] + u[1] * i + w[1] * j, p[2] + u[2] * i + w[2] * j];
    K.hexa([P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1)]); };
  // a sloped deck from a to b, w wide; strip(t0, t1, off0, off1, y0, y1) = any band riding it (rails, paint)
  K.strip = (a, b, t0, t1, o0, o1, y0, y1) => { const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
    const P = (t, o, y) => [a[0] + dx * t + nx * o, a[1] + (b[1] - a[1]) * t + y, a[2] + dz * t + nz * o];
    K.hexa([P(t0, o0, y0), P(t1, o0, y0), P(t1, o1, y0), P(t0, o1, y0), P(t0, o0, y1), P(t1, o0, y1), P(t1, o1, y1), P(t0, o1, y1)]); };
  // a hex lamp head on a post
  K.lamp = (x, y, z, h, r, hue) => { if (!vis) return; K.col("#23252e"); K.prism(x, z, r * 0.14, y, y + h, 6); K.prism(x, z, r, y + h, y + h + r * 0.3, 6, 30, r * 0.8); K.glow(hue); K.col(hue); K.prism(x, z, r * 0.8, y + h - r * 0.12, y + h, 6); K.glow(null); };
  return K;
}
// ---------- the terraced hex ground ----------
function hill(ctx, p, vis) {
  const K = kit(ctx, vis), S = p.stepH ?? 5.5, inset = p.inset ?? 7, sk = SKIN[p.skin ?? 0], cells = grid(p.cut ?? []), k = (R - inset / Math.cos(PI / 6)) / R;
  const key = (x, z) => Math.round(x / (W / 2)) + "," + Math.round(z / D.RH), map = new Map(); cells.forEach((c, i) => map.set(key(c.x, c.z), i));
  const dir = (d) => [Math.cos(d * PI / 3), Math.sin(d * PI / 3)], cor = (d) => [R * Math.cos((d * 60 + 30) * D2R), R * Math.sin((d * 60 + 30) * D2R)];
  const at = (x, z) => map.get(key(x, z)) ?? -1, H = (i) => i < 0 ? 0 : topOf(cells[i].lv, S);
  // a cell's own corner toward the true lattice vertex V; a void cell's is pushed out so tall rims slope instead of dropping
  const ins = (X, i, V, hmax) => { const kk = i >= 0 ? k : Math.max(0.25, 1 - Math.min(20, Math.max(inset, hmax * 2.2 - inset)) / R / Math.cos(PI / 6)); return [X[0] + (V[0] - X[0]) * kk, H(i), X[1] + (V[1] - X[1]) * kk]; };
  cells.forEach((c, i) => {
    const X = [c.x, c.z], h = H(i), N = [], V = [];
    for (let d = 0; d < 6; d++) { const u = dir(d), v = cor(d); N.push([c.x + W * u[0], c.z + W * u[1]]); V.push([c.x + v[0], c.z + v[1]]); }
    const J = N.map((n) => at(n[0], n[1])), hm = (d) => Math.max(h, H(J[d]), H(J[(d + 1) % 6])), P = V.map((v, d) => ins(X, i, v, 0));
    K.tex(PAVE); K.col(c.col === 1 ? sk.park : c.col === 0 ? sk.skirt : sk.top);
    for (let d = 0; d < 6; d++) K.up([c.x, h, c.z], P[d], P[(d + 1) % 6]);
    K.tex(ROCK);
    for (let d = 0; d < 6; d++) { const j = J[d], e = (d + 5) % 6, j2 = J[(d + 1) % 6];
      if (j < 0 || j > i) { const flat = j >= 0 && cells[j].lv === c.lv; K.col(flat ? sk.top : sk.skirt); if (flat) K.tex(PAVE);
        const a = P[e], b = P[d], b2 = ins(N[d], j, V[d], hm(d)), a2 = ins(N[d], j, V[e], hm(e)); K.up(a, b, b2); K.up(a, b2, a2); if (flat) K.tex(ROCK); }
      if ((j < 0 || j > i) && (j2 < 0 || j2 > i)) { K.col(sk.skirt); K.up(P[d], ins(N[d], j, V[d], hm(d)), ins(N[(d + 1) % 6], j2, V[d], hm(d))); } }
    // a kerb of hazard light round each plaza and the block plinths
    if (vis && ctx.lod <= 2 && c.col === 2) { K.tex(null); K.glow(sk.win[0]); K.col(sk.win[0]); for (let d = 0; d < 6; d += 2) { const a = P[d], b = P[(d + 1) % 6]; K.beam([a[0] * 0.75 + b[0] * 0.25, h + 0.15, a[2] * 0.75 + b[2] * 0.25], [a[0] * 0.25 + b[0] * 0.75, h + 0.15, a[2] * 0.25 + b[2] * 0.75], 0.5); } K.glow(null); }
  });
}
// ---------- the city: hex towers on every block cell, open frames where the block is residential ----------
function city(ctx, p, vis) {
  const K = kit(ctx, vis), S = p.stepH ?? 5.5, sk = SKIN[p.skin ?? 0], cells = grid(p.cut ?? []).filter((c) => c.col === 0 && (!p.near || Math.hypot(c.x - p.near[0], c.z - p.near[1]) < p.near[2])), lod = vis ? (ctx.quality === "low" ? 4 : ctx.lod) : 1, res = p.resMax ?? 5;
  for (const c of cells) { const y = topOf(c.lv, S), hs = (k) => { const v = Math.sin(c.q * 12.9898 + c.r * 78.233 + k * 37.7) * 43758.5453; return v - Math.floor(v); }, rr = hs(1), r2 = hs(2), r3 = hs(3);
    if(vis && ctx.quality==='low' && c.lv<=res){
      K.tex(PLATE);K.col(sk.trim);K.prism(c.x,c.z,17,y+24,y+26,6);
      for(const [x,z] of K.ring(c.x,c.z,16,3))K.prism(x,z,1.25,y,y+24,3);
      continue;
    }
    if (c.lv <= res) { if (!vis) continue; // a residential block: six pylons and a ring roof, the tiny ark stands under it
      const a = K.ring(c.x, c.z, 17, 6), b = K.ring(c.x, c.z, 15, 6); K.tex(PLATE); K.col(sk.body);
      for (let i = 0; i < 6; i++) { K.prism(a[i][0], a[i][1], 1.6, y, y + 25, 6, 0, 1.1); const j = (i + 1) % 6; K.beam([a[i][0], y + 25.5, a[i][1]], [a[j][0], y + 25.5, a[j][1]], 2.4);
        if (lod <= 2) { K.beam([a[i][0], y + 25.5, a[i][1]], [c.x, y + 30, c.z], 1); K.glow(sk.win[i % 3]); K.col(sk.win[i % 3]); K.prism((b[i][0] + b[j][0]) / 2, (b[i][1] + b[j][1]) / 2, 1.3, y + 23.6, y + 24.2, 6); K.glow(null); K.col(sk.body); } }
      K.prism(c.x, c.z, 3, y + 29, y + 31, 6); continue; }
    const crown = 6 + r2 * 6, h = Math.max(8, Math.min(20 + (c.lv - 4) * 7 + rr * 6, (p.ceil ?? 1e9) - y - crown - 4)), r = 14; // under a floor above, towers stop short of its slab
    if (hs(4) < (p.hollow ?? 0.45) && h >= 24) { hollow(K, c, y, Math.floor(h / 24) * 24, r, sk, lod, vis); continue; }
    if(vis && ctx.quality==='low'){
      K.tex({texture:'/cdn/value.db2cbdb13c40d86586e02c3fa484f98581d8b5f6fa6e7f147b6b524deca78be0.png',pbr:false});
      K.col(sk.body);K.prism(c.x,c.z,r,y,y+h,6);K.tex(PLATE);K.col(sk.trim);K.prism(c.x,c.z,r,y+h,y+h+crown,6,0,8);continue;
    }
    K.tex(PLATE); K.col(sk.trim); K.prism(c.x, c.z, r + 2, y, y + 2.5, 6); K.col(sk.body); K.prism(c.x, c.z, r, y + 2.5, y + h, 6); K.col(sk.trim); K.prism(c.x, c.z, r + 0.8, y + h, y + h + 1.2, 6);
    K.col(sk.body); K.prism(c.x, c.z, r * 0.6, y + h + 1.2, y + h + crown, 6, 0);
    if (!vis) continue;
    K.tex(null); K.glow(sk.win[1]); K.col(sk.win[1]); K.prism(c.x, c.z, r * 0.45, y + h + crown, y + h + crown + 0.8, 6, 0); K.glow(null);
    if (p.skin === 2 && lod <= 3) { K.col("#c9a227"); const a = r3 * 6.28; K.beam([c.x, y + h + crown, c.z], [c.x + Math.cos(a) * 20, y + h + crown + 9, c.z + Math.sin(a) * 20], 1.4); K.beam([c.x + Math.cos(a) * 20, y + h + crown + 9, c.z + Math.sin(a) * 20], [c.x + Math.cos(a) * 20, y + h - 4, c.z + Math.sin(a) * 20], 0.4); }
    else if (lod <= 3) { K.col(sk.trim); K.prism(c.x, c.z, 0.4, y + h + crown, y + h + crown + 10 + r3 * 8, 4); }
    // hex windows, lit or dark, on all six faces; a hex doorway a mech could put an arm through
    const ring = K.ring(c.x, c.z, r + 0.12, 6), rows = Math.floor((h - 8) / 5.2), o = [c.x, y, c.z];
    for (let f = 0; f < 6; f++) { const A = ring[f], B = ring[(f + 1) % 6], tx = (B[0] - A[0]) / (r + 0.12), tz = (B[1] - A[1]) / (r + 0.12);
      const hexAt = (sx, wy, wr) => { const cx = A[0] + tx * sx, cz = A[1] + tz * sx, q = Array.from({ length: 6 }, (_, i) => [cx + tx * wr * Math.cos(i * PI / 3), wy + wr * Math.sin(i * PI / 3), cz + tz * wr * Math.cos(i * PI / 3)]); K.quad(q[0], q[1], q[2], q[3], o); K.quad(q[0], q[3], q[4], q[5], o); };
      if (lod >= 3) { K.glow(sk.win[f % 3]); K.col(sk.win[f % 3]); hexAt((r + 0.12) / 2, y + h * 0.55, 3.2); K.glow(null); continue; }
      for (let w = 0; w < rows; w++) for (let u = 0; u < 2; u++) { const lit = ctx.random() < 0.62, hue = sk.win[(ctx.random() * 3) | 0]; if (lit) { K.glow(hue); K.col(hue); } else { K.glow(null); K.col("#0b0d14"); } hexAt((r + 0.12) * (0.27 + u * 0.46) + ((w & 1) ? 1.2 : -1.2), y + 9 + w * 5.2, 1.9); }
      if (f % 3 === (c.q & 1)) { K.glow(null); K.col("#07080c"); hexAt((r + 0.12) / 2, y + 2.6 + 3.4, 3.9); K.glow(sk.win[0]); K.col(sk.win[0]); for (const dx of [-4.6, 4.6]) hexAt((r + 0.12) / 2 + dx, y + 4, 0.5); }
      K.glow(null); }
  }
}
// a tower you walk into (creator 2026-12-09: "can we go inside the buildings? with a floor every so many meters"): two mech doorways
// (10 m wide, 20 m tall), a floor every 24 m, a spiral ramp up the inside wall from the front door, the top lap onto an open roof. Numbers Savi's picks
function hollow(K, c, y, h, r, sk, lod, vis) {
  const FL = 24, ri = r - 1.4, df = c.q & 1, A = K.ring(c.x, c.z, r, 6), I = K.ring(c.x, c.z, ri, 6), Po = K.ring(c.x, c.z, r + 2, 6), Pi = K.ring(c.x, c.z, r, 6), o = [c.x, y, c.z];
  const L = (P, Q, t) => [P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t];
  const panel = (O, N, f, s0, s1, y0, y1) => { const j = (f + 1) % 6, a = L(O[f], O[j], s0), b = L(O[f], O[j], s1), e = L(N[f], N[j], s1), d = L(N[f], N[j], s0);
    K.hexa([[a[0], y0, a[1]], [b[0], y0, b[1]], [e[0], y0, e[1]], [d[0], y0, d[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [e[0], y1, e[1]], [d[0], y1, d[1]]]); };
  const door = (f) => f % 3 === df, d0 = 0.5 - 5 / r, d1 = 0.5 + 5 / r, DH = 20;
  K.tex(PLATE);
  for (let f = 0; f < 6; f++) { // walls and plinth, the doorways cut through both
    if (door(f)) { K.col(sk.body); panel(A, I, f, 0, d0, y, y + h); panel(A, I, f, d1, 1, y, y + h); panel(A, I, f, d0, d1, y + DH, y + h); K.col(sk.trim); panel(Po, Pi, f, 0, d0 - 0.05, y, y + 2.5); panel(Po, Pi, f, d1 + 0.05, 1, y, y + 2.5); }
    else { K.col(sk.body); panel(A, I, f, 0, 1, y, y + h); K.col(sk.trim); panel(Po, Pi, f, 0, 1, y, y + 2.5); } }
  K.col(sk.trim); for (let f = 0; f < 6; f++) panel(K.ring(c.x, c.z, r + 0.8, 6), I, f, 0, 1, y + h, y + h + 2); // the roof parapet
  // floors: a hex deck in the core every 24 m, the roof the last; the ramp spirals round them, one lap a floor
  const n = h / FL, rc = 7.6, rm = (6.8 + ri) / 2, rw = ri - 6.8, N = lod >= 3 ? 12 : 24, a0 = (60 * df + 60) * D2R; // ramp runs core-edge to wall: no gap to fall down beside it (Savi 2026-12-09 walk test)
  K.col(sk.trim); for (let k = 1; k <= n; k++) K.prism(c.x, c.z, rc, y + k * FL - 1, y + k * FL, 6);
  // the roof is a real landing: 180 deg of deck from where the ramp tops out, core to wall (>= 12 m headroom kept over the last lap below).
  // mid floors keep the core deck alone: any deck in the ramp's band would sit under the next lap (walk test 2026-12-09: a mech wedged there)
  for (let k = n; k <= n; k++) for (let i = 0, M = N / 2; i < M; i++) { const t0 = a0 + PI * i / M, t1 = a0 + PI * (i + 1) / M, yy = y + k * FL;
    K.strip([c.x + Math.cos(t0) * rm, yy, c.z + Math.sin(t0) * rm], [c.x + Math.cos(t1) * rm, yy, c.z + Math.sin(t1) * rm], -0.03, 1.03, -rw / 2, rw / 2 + 0.3, -1, 0); }
  K.col("#5a5f6e"); for (let k = 0; k < n; k++) for (let i = 0; i < N; i++) { const t0 = a0 + 6.2832 * i / N, t1 = a0 + 6.2832 * (i + 1) / N, y0 = y + k * FL + FL * i / N, y1 = y + k * FL + FL * (i + 1) / N;
    K.strip([c.x + Math.cos(t0) * rm, y0, c.z + Math.sin(t0) * rm], [c.x + Math.cos(t1) * rm, y1, c.z + Math.sin(t1) * rm], -0.03, 1.03, -rw / 2, rw / 2, -1, 0); }
  if (!vis) return;
  K.col(sk.body); K.prism(c.x, c.z, 3.2, y + h, y + h + 6, 6, 0, 1.6); if (lod <= 3) { K.col(sk.trim); K.prism(c.x, c.z, 0.4, y + h + 6, y + h + 18, 4); }
  K.tex(null);
  // light inside: a glowing rim on every floor, hazard kerbs up the ramp's open edge, a lit frame round each doorway
  K.glow(sk.win[1]); K.col(sk.win[1]); for (let k = 1; k <= n; k++) K.prism(c.x, c.z, rc + 0.1, y + k * FL - 0.6, y + k * FL - 0.2, 6, 30, rc + 0.1, false);
  if (lod <= 2) { K.glow(sk.win[0]); K.col(sk.win[0]); for (let k = 0; k < n; k++) for (let i = 0; i < N; i++) { const t0 = a0 + 6.2832 * i / N, t1 = a0 + 6.2832 * (i + 1) / N, y0 = y + k * FL + FL * i / N, y1 = y + k * FL + FL * (i + 1) / N;
    K.strip([c.x + Math.cos(t0) * rm, y0, c.z + Math.sin(t0) * rm], [c.x + Math.cos(t1) * rm, y1, c.z + Math.sin(t1) * rm], 0, 1, -rw / 2, -rw / 2 + 0.4, 0, 0.35); } }
  for (let f = 0; f < 6; f++) if (door(f)) { const j = (f + 1) % 6, a = L(A[f], A[j], d0), b = L(A[f], A[j], d1); K.glow(sk.win[0]); K.col(sk.win[0]);
    K.beam([a[0], y, a[1]], [a[0], y + DH, a[1]], 0.7); K.beam([b[0], y, b[1]], [b[0], y + DH, b[1]], 0.7); K.beam([a[0], y + DH, a[1]], [b[0], y + DH, b[1]], 0.7); }
  // hex windows on the outside faces, lit or dark, clear of the doorways
  const ring = K.ring(c.x, c.z, r + 0.12, 6), rows = Math.floor((h - 8) / 5.2);
  for (let f = 0; f < 6 && lod <= 2; f++) { const P0 = ring[f], P1 = ring[(f + 1) % 6], tx = (P1[0] - P0[0]) / (r + 0.12), tz = (P1[1] - P0[1]) / (r + 0.12);
    const hexAt = (sx, wy, wr) => { const cx = P0[0] + tx * sx, cz = P0[1] + tz * sx, q = Array.from({ length: 6 }, (_, i) => [cx + tx * wr * Math.cos(i * PI / 3), wy + wr * Math.sin(i * PI / 3), cz + tz * wr * Math.cos(i * PI / 3)]); K.quad(q[0], q[1], q[2], q[3], o); K.quad(q[0], q[3], q[4], q[5], o); };
    for (let w = 0; w < rows; w++) { const wy = y + 9 + w * 5.2; if (door(f) && wy < y + DH + 3) continue; for (let u = 0; u < 2; u++) { const hue = sk.win[(ctx_r(c, f, w, u) * 3) | 0]; if (ctx_r(c, u, f, w) < 0.62) { K.glow(hue); K.col(hue); } else { K.glow(null); K.col("#0b0d14"); } hexAt((r + 0.12) * (0.27 + u * 0.46) + ((w & 1) ? 1.2 : -1.2), wy, 1.9); } } }
  K.glow(null);
}
const ctx_r = (c, a, b, d) => { const v = Math.sin(c.q * 3.1 + c.r * 7.7 + a * 12.9 + b * 4.3 + d * 9.1) * 43758.5453; return v - Math.floor(v); };
// ---------- parks: the model's own trees on the park cells, the map's woods outside the ark, hex street lamps ----------
function flora(ctx, p) {
  const K = kit(ctx), S = p.stepH ?? 5.5, skin = p.skin ?? 0, sk = SKIN[skin], cells = grid(p.cut ?? []), lod = ctx.lod, n = lod >= 3 ? 4 : 6, no = p.keepOut ?? [];
  const conifer = (x, y, z, h) => { K.col("#2a2320"); if (lod <= 2) K.prism(x, z, h * 0.035, y, y + h * 0.3, 4); const tiers = lod >= 3 ? 1 : 3;
    for (let t = 0; t < tiers; t++) { const f = t / tiers; K.col(t === tiers - 1 && lod <= 2 ? sk.tip : sk.leaf); K.prism(x, z, h * 0.24 * (1 - f * 0.55), y + h * (0.2 + f * 0.52), y + h * (tiers === 1 ? 1 : 0.2 + f * 0.52 + 0.45), n, t * 20, 0, false); } };
  const shard = (x, y, z, h) => { K.glow(sk.glow); K.col(sk.glow); for (let i = 0; i < (lod >= 3 ? 1 : 3); i++) { const a = i * 2.1, o = i ? h * 0.12 : 0, hh = h * (1 - i * 0.3); K.prism(x + Math.cos(a) * o, z + Math.sin(a) * o, hh * 0.09, y, y + hh * 0.6, 4, i * 30, hh * 0.13, false); K.prism(x + Math.cos(a) * o, z + Math.sin(a) * o, hh * 0.13, y + hh * 0.6, y + hh, 4, i * 30, 0, false); } K.glow(null); };
  const shroom = (x, y, z, h) => { K.col("#c9d6c2"); K.prism(x, z, h * 0.05, y, y + h * 0.8, n, 0, h * 0.03, false); K.glow(sk.win[(x * 7 + z) & 1]); K.col(sk.win[(x * 7 + z) & 1]); K.prism(x, z, h * 0.34, y + h * 0.74, y + h * 0.8, n, 0, h * 0.3); K.glow(null); K.col("#3a5a48"); K.prism(x, z, h * 0.34, y + h * 0.8, y + h, n, 0, h * 0.05); };
  const stump = (x, y, z, h) => { K.col(sk.leaf); K.prism(x, z, h * 0.05, y, y + h * 0.45, 4, 0, h * 0.02); };
  const plant = (x, y, z, h, r) => { if (no.some((k) => x > k[0] && x < k[2] && z > k[1] && z < k[3])) return; if (skin === 2) return r < 0.4 ? stump(x, y, z, h) : r > 0.93 ? shard(x, y, z, h * 0.6) : null; if (r > 0.86) return shard(x, y, z, h * 0.8); if (skin === 1 && r < 0.45) return shroom(x, y, z, h * 0.8); conifer(x, y, z, h); };
  for (const [tx, tz, ts] of D.trees) { let b = null, bd = 1e9; for (const c of cells) { const d = (c.x - tx) ** 2 + (c.z - tz) ** 2; if (d < bd) { bd = d; b = c; } }
    const r = ctx.random(); if (!b || b.col !== 1 || bd > 900) continue; const d = Math.sqrt(bd), f = d > 14 ? 14 / d : 1; plant(b.x + (tx - b.x) * f, topOf(b.lv, S), b.z + (tz - b.z) * f, 9 + ts * 3.2, r); }
  for (const [wx, wz, wr] of p.woods ?? []) for (let i = 0, m = Math.round(wr * wr / 150); i < m; i++) { const a = ctx.random() * 6.283, d = Math.sqrt(ctx.random()) * wr, x = wx + Math.cos(a) * d, z = wz + Math.sin(a) * d, r = ctx.random(), h = 13 + ctx.random() * 11;
    if (Math.abs(x) > (p.hw ?? 700) - 12 || Math.abs(z) > (p.hd ?? 500) - 12) continue; let hit = false; for (const c of cells) if ((c.x - x) ** 2 + (c.z - z) ** 2 < 2500) { hit = true; break; } if (!hit) plant(x, 0, z, h, r); }
  if (lod <= 3) for (const [ex, ez] of D.elev) { let b = null, bd = 1e9; for (const c of cells) { const d = (c.x - ex) ** 2 + (c.z - ez) ** 2; if (d < bd) { bd = d; b = c; } } if (b && b.col === 2 && bd < 700) K.lamp(b.x + (ex - b.x) * 0.9, topOf(b.lv, S), b.z + (ez - b.z) * 0.9, 17, 2.2, sk.win[0]); }
}
// ---------- the tiny ark: the whole layout again at people scale, where the residents live and work ----------
function miniark(ctx, p) {
  const K = kit(ctx), s = p.scale ?? 1 / 24, cells = grid(), lod = ctx.lod, r = R * s * 0.97, st = 0.4, WARM = ["#ffcf7a", "#ffe6b0", "#ff9d4a"];
  K.tex(PAVE); K.col("#3a3d48"); K.prism(0, 0, 25, 0, 0.3, 6, 0); K.tex(null);
  for (const c of cells) { const x = c.x * s, z = c.z * s, h = 0.3 + (c.lv - 3) * st, a = ctx.random(), b = ctx.random();
    K.col(c.col === 1 ? "#4f7a58" : c.col === 0 ? "#8b90a0" : "#b9bcc6"); K.prism(x, z, r, 0.3, h, 6, 30, r, true);
    if (lod >= 4) continue;
    if (c.col === 0) { const th = 0.7 + a * 1.4; K.col("#6a708a"); K.prism(x, z, r * 0.55, h, h + th, 6); K.glow(WARM[(a * 3) | 0]); K.col(WARM[(a * 3) | 0]); K.prism(x, z, r * 0.57, h + th * 0.3, h + th * 0.42, 6); if (lod <= 2) K.prism(x, z, r * 0.57, h + th * 0.62, h + th * 0.74, 6); K.glow(null); }
    else if (c.col === 1) { if (a < 0.5) { K.glow("#9dff7a"); K.col("#bfffa0"); K.prism(x, z, r * 0.6, h, h + 0.45, 6, 30, r * 0.2); K.glow(null); } else { K.col("#1f4a34"); for (let i = 0; i < 3; i++) K.prism(x + Math.cos(i * 2.1 + a * 6) * r * 0.45, z + Math.sin(i * 2.1 + a * 6) * r * 0.45, 0.28, h, h + 0.9 + b * 0.5, 4, 0, 0, false); } }
    else { for (let i = 0; i < 3; i++) { const hx = x + Math.cos(i * 2.1 + a * 6) * r * 0.5, hz = z + Math.sin(i * 2.1 + a * 6) * r * 0.5; K.col(i ? "#7a5a48" : "#5a6478"); K.prism(hx, hz, 0.42, h, h + 0.5, 6); K.glow(WARM[i]); K.col(WARM[i]); K.prism(hx, hz, 0.44, h + 0.18, h + 0.34, 6, 30, 0.44, false); K.glow(null); K.col("#3a2c28"); K.prism(hx, hz, 0.46, h + 0.5, h + 0.75, 6, 30, 0); }
      if (b < 0.3) { K.col("#4a4648"); K.prism(x, z, 0.16, h, h + 1.9, 6); K.glow("#ff8a2a"); K.col("#ff8a2a"); K.prism(x, z, 0.2, h + 1.9, h + 2.1, 6); K.glow(null); }
      if (lod <= 2) for (let i = 0; i < 4; i++) { const px = x + (ctx.random() - 0.5) * r, pz = z + (ctx.random() - 0.5) * r; K.col(["#e8d0b0", "#d05a4a", "#4a8ad0", "#e0c040"][i]); K.box(px - 0.06, h, pz - 0.06, px + 0.06, h + 0.3, pz + 0.06); } }
  }
  // STAIRS (creator 2026-12-09: "make sure there are stairs in the buildings"): a flight up every terrace step the people meet, a spiral stair round every tower. Sizes Savi's picks, a 0.3 m person
  if (lod >= 3) return;
  const key = (x, z) => Math.round(x / (W / 2)) + "," + Math.round(z / D.RH), map = new Map(); cells.forEach((c) => map.set(key(c.x, c.z), c));
  const ap = W / 2 * s * 0.97, run = 0.62, sw = 0.34, NS = lod <= 1 ? 5 : 1;
  for (const c of cells) { const h = 0.3 + (c.lv - 3) * st;
    for (let d = 0; d < 6; d++) { const ux = Math.cos(d * PI / 3), uz = Math.sin(d * PI / 3), o = map.get(key(c.x + W * ux, c.z + W * uz)); if (!o || o.lv !== c.lv + 1) continue;
      K.set(d * 60, c.x * s, h, c.z * s); K.col("#a8a294");
      if (NS === 1) K.strip([ap - run, 0, 0], [ap, st, 0], 0, 1, -sw / 2, sw / 2, -0.04, 0); // far off: one ramp reads as the flight
      else for (let i = 0; i < NS; i++) K.box(ap - run + run * i / NS, 0, -sw / 2, ap, st * (i + 1) / NS, sw / 2);
      K.col("#3a3d48"); K.strip([ap - run, 0, -sw / 2 - 0.03], [ap, st, -sw / 2 - 0.03], 0, 1, -0.02, 0.02, 0, 0.16); K.strip([ap - run, 0, sw / 2 + 0.03], [ap, st, sw / 2 + 0.03], 0, 1, -0.02, 0.02, 0, 0.16); K.set(); } }
  if (lod <= 1) for (const c of cells) { if (c.col !== 0) continue; const x = c.x * s, z = c.z * s, h = 0.3 + (c.lv - 3) * st, a0 = ctx.random(), th = 0.7 + a0 * 1.4, rr = r * 0.55 + 0.14, n = Math.max(6, Math.round(th / 0.09));
    K.col("#2e3140"); for (let i = 0; i < n; i++) { const a = (i * 24 + a0 * 360) * D2R, y0 = h + th * i / n; K.set(i * 24 + a0 * 360, x, y0, z); K.box(rr - 0.12, 0, -0.07, rr + 0.12, 0.03, 0.07); K.set(); }
    K.prism(x, z, 0.03, h, h + th, 4); }
}
// ---------- floors ----------
function slab(ctx, p, vis) { const K = kit(ctx, vis); K.tex(ROCK); K.col("#7d8494"); for (const r of rects(p.w, p.d, p.holes)) K.box(r[0], -p.t, r[1], r[2], 0, r[3]); }
function ground(ctx, p) { const uv = [], w = p.w, d = p.d; ctx.albedo({ texture: p.tex, pbr: false }); ctx.color(p.tint ?? "#ffffff");
  for (const r of rects(w, d, p.holes)) { const q = [[r[0], r[1]], [r[0], r[3]], [r[2], r[3]], [r[2], r[1]]]; for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) { ctx.tri(q[i][0], 0.06, q[i][1], q[j][0], 0.06, q[j][1], q[k][0], 0.06, q[k][1]); for (const m of [i, j, k]) uv.push((q[m][0] + w / 2) / w, p.flipV ? (q[m][1] + d / 2) / d : 1 - (q[m][1] + d / 2) / d); } }
  return { uvs: uv }; }
// ---------- the ways down ----------
function ramp(ctx, p, vis) {
  const K = kit(ctx, vis), L = p.run, dr = p.drop, w = p.w, a = [0, 0, 0], b = [L, -dr, 0], hue = p.hue ?? "#ffb020"; K.set(p.yaw ?? 0);
  K.tex(PLATE); K.col("#5a5f6e"); K.strip(a, b, 0, 1, -w / 2, w / 2, -2.5, 0);
  K.col("#2a2630"); K.strip(a, b, 0.07, 0.93, -w / 2, -w / 2 + 0.9, 0, 3.6); K.strip(a, b, 0, 1, w / 2 - 0.9, w / 2, 0, 3.6);
  K.box(0, 0, -w / 2 - 1.2, p.slot, 4, -w / 2 - 0.2); K.box(p.slot, 0, -w / 2 - 1.2, p.slot + 1, 4, w / 2);
  if (!vis) return;
  for (let u = 56; u < L - 20; u += 56) { K.col("#3a3d48"); K.box(u - 1.5, -dr, -1.5, u + 1.5, -dr * u / L - 2.4, 1.5); }
  K.tex(null); K.glow(hue); K.col(hue); K.box(-3, 0.05, -w / 2, 0, 0.16, w / 2); K.strip(a, b, 0.07, 0.93, -w / 2, -w / 2 + 0.9, 3.6, 3.9); K.strip(a, b, 0, 1, w / 2 - 0.9, w / 2, 3.6, 3.9); K.box(0, 4, -w / 2 - 1.2, p.slot, 4.3, -w / 2 - 0.2);
  for (let t = 0.06; t < 0.97; t += 0.09) { K.strip(a, b, t, t + 0.004, -w / 2 + 1.5, -0.6, 0.02, 0.1); K.strip(a, b, t + 0.008, t + 0.012, 0.6, w / 2 - 1.5, 0.02, 0.1); }
  K.glow(null); for (let u = 24; u < L; u += 48) K.lamp(u, -dr * u / L, w / 2 - 1.6, 11, 2, hue);
}
// a way onto the mound (creator 2026-12-07: the stepped hex mound at mech scale; its rim is a cliff): a paved ramp from a rim
// terrace down to the slab, ~22 degrees, in the floor's own skin, kerbs and hazard light along both edges, pillars under it
function climb(ctx, p, vis) {
  const K = kit(ctx, vis), L = p.run, dr = p.drop, w = p.w ?? 22, a = [0, 0, 0], b = [L, -dr, 0], sk = SKIN[p.skin ?? 0]; K.set(p.yaw ?? 0);
  K.tex(PAVE); K.col(sk.top); K.strip(a, b, 0, 1, -w / 2, w / 2, -2.5, 0);
  K.tex(ROCK); K.col(sk.skirt); K.strip(a, b, 0, 1, -w / 2 - 1, -w / 2, -2.5, 1.6); K.strip(a, b, 0, 1, w / 2, w / 2 + 1, -2.5, 1.6);
  if (!vis) return;
  K.col(sk.trim); for (let u = 30; u < L - 8; u += 30) for (const z of [-w / 2 + 2, w / 2 - 2]) K.prism(u, z, 1.6, -dr - 0.5, -dr * u / L - 2.4, 6);
  K.tex(null); K.glow(sk.glow); K.col(sk.glow); K.strip(a, b, 0, 1, -w / 2 - 1, -w / 2, 1.6, 1.85); K.strip(a, b, 0, 1, w / 2, w / 2 + 1, 1.6, 1.85);
  for (let t = 0.05; t < 0.98; t += 0.08) K.strip(a, b, t, t + 0.006, -w / 2 + 2, w / 2 - 2, 0.02, 0.1);
  K.glow(null);
}
function helix(ctx, p, vis) {
  const K = kit(ctx, vis), m = p.half - p.w / 2, e = p.half, w = p.w, q = p.rise / 4, hue = p.hue ?? "#ffb020", g = m - w / 2;
  const land = [[m, -m, 4 * q], [-m, -m, 3 * q], [-m, m, 2 * q], [m, m, q]], legs = [[[g, 4 * q, -m], [-g, 3 * q, -m]], [[-m, 3 * q, -g], [-m, 2 * q, g]], [[-g, 2 * q, m], [g, q, m]], [[m, q, g], [m, 0, -g]]];
  K.tex(PLATE);
  for (const [x, z, y] of land) { K.col("#5a5f6e"); K.box(x - w / 2, y - 2.2, z - w / 2, x + w / 2, y, z + w / 2); K.col("#2a2630"); if (y === 4 * q) { K.box(x - w / 2, y, z + w / 2 - 0.9, x + w / 2, y + 3.6, z + w / 2); continue; }
    K.box(x + Math.sign(x) * (w / 2 - 0.9), y, z - w / 2, x + Math.sign(x) * w / 2, y + 3.6, z + w / 2); K.box(x - w / 2, y, z + Math.sign(z) * (w / 2 - 0.9), x + w / 2, y + 3.6, z + Math.sign(z) * w / 2); }
  legs.forEach(([a, b], i) => { K.col("#5a5f6e"); K.strip(a, b, 0, 1, -w / 2, w / 2, -2.2, 0); K.col("#2a2630"); const t1 = i === 3 ? 0.86 : 1; K.strip(a, b, 0, t1, -w / 2, -w / 2 + 0.9, 0, 3.6); K.strip(a, b, 0, t1, w / 2 - 0.9, w / 2, 0, 3.6); });
  // the lip of the shaft, the top landing's two outer sides left open
  const y = 4 * q, f = e + 1; K.box(-f, y, -f, g, y + 4, -e); K.box(e, y, -g, f, y + 4, f); K.box(-f, y, e, f, y + 4, f); K.box(-f, y, -f, -e, y + 4, f);
  if (!vis) return;
  K.col("#3a3d48"); for (const [x, z, yy] of land.slice(1)) K.beam([x + Math.sign(x) * (w / 2 + 0.4), yy, z + Math.sign(z) * (w / 2 + 0.4)], [x + Math.sign(x) * (w / 2 + 0.4), y - 2, z + Math.sign(z) * (w / 2 + 0.4)], 0.7);
  for (const [a, b] of legs) { const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, my = (a[1] + b[1]) / 2, ox = Math.abs(mx) > Math.abs(mz) ? Math.sign(mx) * (e + 0.3) : mx, oz = Math.abs(mz) > Math.abs(mx) ? Math.sign(mz) * (e + 0.3) : mz; K.beam([ox, my, oz], [ox, y - 2, oz], 0.7); }
  K.tex(null); K.glow(hue); K.col(hue); K.box(-f, y + 4, -f, g, y + 4.3, -e); K.box(e, y + 4, -g, f, y + 4.3, f); K.box(-f, y + 4, e, f, y + 4.3, f); K.box(-f, y + 4, -f, -e, y + 4.3, f);
  K.box(g, y + 0.05, -e, e, y + 0.16, -e + 2); K.box(e - 2, y + 0.05, -e, e, y + 0.16, -g);
  legs.forEach(([a, b], i) => { const t1 = i === 3 ? 0.86 : 1; K.strip(a, b, 0, t1, -w / 2, -w / 2 + 0.9, 3.6, 3.9); K.strip(a, b, 0, t1, w / 2 - 0.9, w / 2, 3.6, 3.9); for (let t = 0.15; t < 0.9; t += 0.25) K.strip(a, b, t, t + 0.012, -w / 2 + 1.5, w / 2 - 1.5, 0.02, 0.1); });
  K.glow(null); for (const [x, z, yy] of land) { K.glow(hue); K.col(hue); K.prism(x, z, 3, yy - 2.8, yy - 2.2, 6); K.glow(null); }
}
// ---------- dressing ----------
function lamps(ctx, p) { const K = kit(ctx); for (let i = 0; i < p.nx; i++) for (let j = 0; j < p.nz; j++) { const x = -p.w / 2 + p.w * (i + 0.5) / p.nx + ((j & 1) ? p.w / p.nx / 2 : 0) - p.w / p.nx / 4, z = -p.d / 2 + p.d * (j + 0.5) / p.nz, dr = p.drop + ((i + j) % 3) * 3;
    K.col("#23252e"); K.beam([x, 0, z], [x, -dr, z], 0.6); K.prism(x, z, 8, -dr - 1.2, -dr, 6, 30, 6.5); const hue = p.hues[(i * 3 + j) % p.hues.length]; K.glow(hue); K.col(hue); K.prism(x, z, 6, -dr - 1.6, -dr - 1.2, 6); K.glow(null); } }
function lampline(ctx, p) { const K = kit(ctx), h = p.h ?? 16, hues = p.hues ?? ["#ffc46b", "#8fe4ff", "#ff7ad9"]; let n = 0;
  p.pts.forEach((a, i) => { K.col("#3a2c22"); K.prism(a[0], a[1], 0.7, 0, h, 6, 0, 0.45); const b = p.pts[i + 1]; if (!b) return;
    for (let k = 0; k < 6; k++) { const P = (t) => [a[0] + (b[0] - a[0]) * t, h - 0.4 - Math.sin(t * PI) * 5, a[1] + (b[1] - a[1]) * t], u = P(k / 6), v = P((k + 1) / 6); K.glow(null); K.col("#8a7350"); K.beam(u, v, 0.28); const hue = hues[n++ % hues.length]; K.glow(hue); K.col(hue); K.prism(v[0], v[2], 0.9, v[1] - 1.9, v[1] - 0.5, 6, 0, 0.6); } });
  K.glow(null); }
function scrap(ctx, p) { const K = kit(ctx), pal = ["#7a4a30", "#2f6a70", "#c9a227", "#8a2f2a", "#5a5f6e", "#3d5a3a"]; K.tex(PLATE);
  for (let i = 0; i < 13; i++) { const a = ctx.random() * 6.283, d = ctx.random() * 11, sx = 2 + ctx.random() * 5, sy = 1.5 + ctx.random() * 3.5, sz = 2 + ctx.random() * 4, lift = d < 5 ? ctx.random() * 5 : 0; K.set(ctx.random() * 360, Math.cos(a) * d, lift, Math.sin(a) * d); K.col(pal[(ctx.random() * pal.length) | 0]);
    if (i % 4 === 3) K.prism(0, 0, sx * 0.6, 0, sy, 6); else K.hexa([[-sx, 0, -sz], [sx, 0, -sz], [sx, 0, sz], [-sx, 0, sz], [-sx * 0.9, sy, -sz * 0.8], [sx, sy * 0.8, -sz], [sx * 0.8, sy, sz], [-sx, sy * 1.1, sz * 0.9]].map((q) => [q[0] / 2, q[1], q[2] / 2])); }
  K.set(0); K.tex(null); K.col("#3a2c22"); K.prism(0, 0, 0.5, 0, 15, 6, 0, 0.3); K.beam([0, 14.5, 0], [4, 13, 0], 0.3); K.glow(p.hue ?? "#ffc46b"); K.col(p.hue ?? "#ffc46b"); K.prism(4, 0, 1.2, 10.6, 12.6, 6, 0, 0.9); K.glow(null); }
function gate(ctx, p) { const K = kit(ctx), ro = p.r ?? 23, ri = ro - 5, cy = ri * Math.sin(PI / 3), t = 2.5, hue = p.hue ?? "#ffc46b"; K.set(p.yaw ?? 0); K.tex(PLATE);
  for (let i = 0; i < 6; i++) { const a0 = i * PI / 3, a1 = a0 + PI / 3, P = (r, a, u) => [u, cy + r * Math.sin(a), r * Math.cos(a)]; if (i === 4) continue; // the floor side stays open
    K.col("#4a4f62"); K.hexa([P(ri, a0, -t), P(ro, a0, -t), P(ro, a1, -t), P(ri, a1, -t), P(ri, a0, t), P(ro, a0, t), P(ro, a1, t), P(ri, a1, t)]);
    K.tex(null); K.glow(hue); K.col(hue); K.hexa([P(ri - 0.3, a0, -t - 0.2), P(ri, a0, -t - 0.2), P(ri, a1, -t - 0.2), P(ri - 0.3, a1, -t - 0.2), P(ri - 0.3, a0, t + 0.2), P(ri, a0, t + 0.2), P(ri, a1, t + 0.2), P(ri - 0.3, a1, t + 0.2)]); K.glow(null); K.tex(PLATE); } }
function pad(ctx, p) { const K = kit(ctx), r = p.r ?? 30, hue = p.hue ?? "#8fe4ff"; K.tex(PAVE); K.col("#4a4f62"); K.prism(0, 0, r, 0, 0.35, 6, 0, r - 0.6); K.tex(null);
  for (const [rr, col] of [[r - 2, hue], [r * 0.55, "#ffc46b"], [r * 0.18, hue]]) { const a = K.ring(0, 0, rr, 6, 0); K.glow(col); K.col(col); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; K.beam([a[i][0], 0.45, a[i][1]], [a[j][0], 0.45, a[j][1]], 0.7); } }
  K.glow(null); for (const [x, z] of K.ring(0, 0, r + 3, 6, 0)) K.lamp(x, 0, z, 9, 1.8, hue); }
// ---------- the arcology frame, off the creator's ark file (creator 2026-12-09: "yea that's what i meant"): its columns, elevator shafts, roads, trapezoid buttresses and roofs, at mech scale ----------
// the file's ten levels each carry columns floor to floor, elevator cores, road decks, trapezoid blocks against the towers and a roof slab; here they stand over the hex terraces. Sizes Savi's picks
function frame(ctx, p, vis) {
  const K = kit(ctx, vis), S = p.stepH ?? 5.5, sk = SKIN[p.skin ?? 0], cells = grid(p.cut ?? []), lod = vis ? (ctx.quality === "low" ? 4 : ctx.lod) : 1, res = p.resMax ?? 5, top = p.ceil ?? null;
  const key = (x, z) => Math.round(x / (W / 2)) + "," + Math.round(z / D.RH), map = new Map(); cells.forEach((c) => map.set(key(c.x, c.z), c));
  const H = (c) => topOf(c.lv, S), cor = (c, d, k) => [c.x + R * k * Math.cos((d * 60 + 30) * D2R), c.z + R * k * Math.sin((d * 60 + 30) * D2R)];
  // ELEVATOR CORES at the file's own elevator spots: a ribbed hex shaft, glass lit from inside, a cab parked partway up
  const used = new Set();
  for (const [ex, ez] of D.elev) { let b = null, bd = 1e9; for (const c of cells) { const d = (c.x - ex) ** 2 + (c.z - ez) ** 2; if (d < bd) { bd = d; b = c; } }
    if (!b || bd > 900 || used.has(b) || b.col === 1 || (b.col === 0 && b.lv <= res)) continue; used.add(b); // never through a tiny ark's town
    const a = Math.atan2(ez - b.z, ex - b.x), off = b.col === 0 ? R * 0.78 : R * 0.55, x = b.x + Math.cos(a) * off, z = b.z + Math.sin(a) * off, y = H(b), y1 = top != null ? top : y + 60 + (b.lv - 4) * 6, r = 5.2;
    K.tex(PLATE); K.col(sk.trim); K.prism(x, z, r + 1.4, y, y + 3, 6); K.prism(x, z, r + 1, y1 - 3, y1, 6);
    const ring = K.ring(x, z, r, 6); for (const q of ring) K.prism(q[0], q[1], 0.7, y + 3, y1 - 3, 4, 45);
    for (let hh = y + 14; hh < y1 - 6; hh += 14) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; K.beam([ring[i][0], hh, ring[i][1]], [ring[j][0], hh, ring[j][1]], 0.8); }
    if (!vis) continue; K.tex(null);
    K.glow(sk.glow); K.col(sk.glow, 0.28); K.prism(x, z, r - 0.4, y + 3, y1 - 3, 6, 30, r - 0.4, false); K.glow(null);
    const cy = y + 3 + ((x * 13 + z * 7) % 1 + 1) % 1 * Math.max(1, y1 - y - 16); K.col(sk.body); K.prism(x, z, r - 1.2, cy, cy + 7, 6); K.glow(sk.win[0]); K.col(sk.win[0]); K.prism(x, z, r - 1.1, cy + 2.5, cy + 4.5, 6); K.glow(null); }
  // COLUMNS on the plazas: three per street cell at alternate corners, floor to the slab above underground, carrying a hex roof ring on the ground floor
  for (const c of cells) { if (c.col !== 2) continue; const y = H(c), y1 = top != null ? top : y + 34, pts = [0, 2, 4].map((d) => cor(c, d, 0.78));
    K.tex(PLATE); for (const q of pts) { K.col(sk.trim); K.prism(q[0], q[1], 3.4, y, y + 2, 6); K.col(sk.body); K.prism(q[0], q[1], 2.2, y + 2, y1 - 2, 6, 0); K.col(sk.trim); K.prism(q[0], q[1], 3.2, y1 - 2, y1, 6); }
    if (top == null) { K.col(sk.body); for (let i = 0; i < 3; i++) { const A = pts[i], B = pts[(i + 1) % 3]; K.beam([A[0], y1 + 0.8, A[1]], [B[0], y1 + 0.8, B[1]], 2.4); }
      if (vis && lod <= 2) { K.tex(null); K.glow(sk.win[1]); K.col(sk.win[1]); for (let i = 0; i < 3; i++) { const A = pts[i], B = pts[(i + 1) % 3]; K.beam([A[0], y1 - 0.6, A[1]], [B[0], y1 - 0.6, B[1]], 0.5); } K.glow(null); } } }
  // TRAPEZOIDS: sloped buttress blocks against three faces of every tower, the file's trapezoids at mech scale
  for (const c of cells) { if (c.col !== 0 || c.lv <= res) continue; const y = H(c), hh = 12 + (c.lv - 4) * 2.5;
    K.tex(PLATE); K.col(sk.skirt);
    for (const d of [(c.q & 1), 2 + (c.q & 1), 4 + (c.q & 1)]) { const a0 = (d * 60) * D2R, a1 = (d * 60 + 60) * D2R, at = (a, rr) => [c.x + rr * Math.cos(a), c.z + rr * Math.sin(a)];
      const b0 = at(a0 + 0.12, 23), b1 = at(a1 - 0.12, 23), t0 = at(a0 + 0.2, 14.5), t1 = at(a1 - 0.2, 14.5), i0 = at(a0 + 0.2, 13.5), i1 = at(a1 - 0.2, 13.5);
      K.hexa([[i0[0], y, i0[1]], [b0[0], y, b0[1]], [b1[0], y, b1[1]], [i1[0], y, i1[1]], [i0[0], y + hh, i0[1]], [t0[0], y + hh, t0[1]], [t1[0], y + hh, t1[1]], [i1[0], y + hh, i1[1]]]);
      if (vis && lod <= 2) { K.tex(null); K.glow(sk.win[d % 3]); K.col(sk.win[d % 3]); const m0 = at(a0 + 0.3, 19), m1 = at(a1 - 0.3, 19); K.beam([m0[0], y + hh * 0.42, m0[1]], [m1[0], y + hh * 0.42, m1[1]], 0.6); K.glow(null); K.tex(PLATE); K.col(sk.skirt); } } }
  // ROADS: sky-decks from plaza to plaza (street cells sit one block apart), on piers, where the ends are near level and nothing below stands taller
  const seen = new Set();
  for (const c of cells) { if (c.col !== 2) continue;
    for (let d = 0; d < 6; d++) { const a = (d * 60 + 30) * D2R, nx = c.x + Math.sqrt(3) * W * Math.cos(a), nz = c.z + Math.sqrt(3) * W * Math.sin(a), o = map.get(key(nx, nz));
      if (!o || o.col !== 2) continue; const id = [key(c.x, c.z), key(o.x, o.z)].sort().join("|"); if (seen.has(id)) continue; seen.add(id);
      const ha = H(c), hb = H(o); if (Math.abs(ha - hb) > S * 1.01) continue;
      const mids = [map.get(key(c.x + W * Math.cos(a - PI / 6), c.z + W * Math.sin(a - PI / 6))), map.get(key(c.x + W * Math.cos(a + PI / 6), c.z + W * Math.sin(a + PI / 6)))];
      const lift = Math.max(ha, hb) + 12; if (mids.some((m) => m && (m.col === 0 || H(m) > lift - 6))) continue;
      if (top != null && lift + 8 > top) continue;
      const ux = Math.cos(a), uz = Math.sin(a), A = [c.x + ux * R * 0.5, ha, c.z + uz * R * 0.5], B = [o.x - ux * R * 0.5, hb, o.z - uz * R * 0.5];
      const P0 = [A[0] + ux * 18, lift, A[2] + uz * 18], P1 = [B[0] - ux * 18, lift, B[2] - uz * 18], w = 14;
      K.tex(PAVE); K.col("#3c3f4a"); K.strip(A, P0, 0, 1, -w / 2, w / 2, -1.2, 0); K.strip(P0, P1, 0, 1, -w / 2, w / 2, -1.2, 0); K.strip(P1, B, 0, 1, -w / 2, w / 2, -1.2, 0);
      K.tex(PLATE); K.col(sk.trim); for (const [Q, R2] of [[A, P0], [P0, P1], [P1, B]]) { K.strip(Q, R2, 0, 1, -w / 2, -w / 2 + 0.8, 0, 2.4); K.strip(Q, R2, 0, 1, w / 2 - 0.8, w / 2, 0, 2.4); }
      const g = Math.max(ha, hb) - 0; for (const t of [0.3, 0.7]) { const px = P0[0] + (P1[0] - P0[0]) * t, pz = P0[2] + (P1[2] - P0[2]) * t; K.prism(px, pz, 2, Math.min(ha, hb) - 2, lift - 1.2, 6); }
      if (vis && lod <= 2) { K.tex(null); K.glow("#ffd84a"); K.col("#ffd84a"); for (let t = 0.1; t < 0.95; t += 0.16) K.strip(P0, P1, t, t + 0.07, -0.4, 0.4, 0, 0.12); K.glow(null); } } }
}
const PARTS = { frame, climb, hill, city, flora, miniark, slab, ground, ramp, helix, lamps, lampline, scrap, gate, pad }, SOLID = { frame: 1, climb: 1, hill: 1, city: 1, ramp: 1, helix: 1 };
export function geometry(ctx) { return PARTS[ctx.params.part]?.(ctx, ctx.params, true); }
export function collider(ctx) {
  const p = ctx.params;
  if (p.part === "slab") return rects(p.w, p.d, p.holes).map((r) => ({ kind: "box", width: r[2] - r[0], height: p.t, depth: r[3] - r[1], center: [(r[0] + r[2]) / 2, -p.t / 2, (r[1] + r[3]) / 2] }));
  if (!SOLID[p.part]) return null;
  PARTS[p.part](ctx, p, false);
}
