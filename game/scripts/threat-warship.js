import { shipCards } from "./ship-cards.js";
// The T.h.R.E.A.T. warship that duels the SKS Arcadia in the Arcade sky (creator 2026-11-26): a dark wedge dreadnought,
// red running lights, a ridge of turrets, engine bells glowing at the stern. About 3.6 m long at scale 1 (nose to -z); a backdrop, no collider.
function tri(ctx, a, b, c, o) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], m = [(a[0] + b[0] + c[0]) / 3 - o[0], (a[1] + b[1] + c[1]) / 3 - o[1], (a[2] + b[2] + c[2]) / 3 - o[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) ctx.tri(...a, ...b, ...c); else ctx.tri(...a, ...c, ...b);
}
function quad(ctx, a, b, c, d, o) { tri(ctx, a, b, c, o); tri(ctx, a, c, d, o); }
function box(ctx, x0, y0, z0, x1, y1, z1) {
  const o = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], v = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) quad(ctx, v(a), v(b), v(c), v(d), o);
}
// a hull section: a lofted chain of cross-sections [z, halfWidthBottom, halfWidthTop, yBottom, yTop]
function loft(ctx, secs, o) {
  const ring = (s) => [[-s[1], s[3], s[0]], [s[1], s[3], s[0]], [s[2], s[4], s[0]], [-s[2], s[4], s[0]]];
  for (let i = 0; i < secs.length - 1; i++) { const a = ring(secs[i]), b = ring(secs[i + 1]);
    for (let k = 0; k < 4; k++) quad(ctx, a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k], o); }
  const f = ring(secs[0]), l = ring(secs[secs.length - 1]); quad(ctx, f[0], f[1], f[2], f[3], o); quad(ctx, l[0], l[1], l[2], l[3], o);
}
function drum(ctx, x, y, z, r, h, sides) { // a vertical cylinder (turret base, engine bell turned by caller)
  const o = [x, y + h / 2, z];
  for (let i = 0; i < sides; i++) { const a = i / sides * 6.283, b = (i + 1) / sides * 6.283, p = [x + Math.cos(a) * r, y, z + Math.sin(a) * r], q = [x + Math.cos(b) * r, y, z + Math.sin(b) * r];
    const P = [p[0], y + h, p[2]], Q = [q[0], y + h, q[2]]; quad(ctx, p, q, Q, P, o); tri(ctx, P, Q, [x, y + h, z], o); tri(ctx, p, q, [x, y, z], o); }
}
function bell(ctx, x, y, z, r0, r1, len, sides) { // an engine bell along +z
  const o = [x, y, z + len / 2];
  for (let i = 0; i < sides; i++) { const a = i / sides * 6.283, b = (i + 1) / sides * 6.283;
    quad(ctx, [x + Math.cos(a) * r0, y + Math.sin(a) * r0, z], [x + Math.cos(b) * r0, y + Math.sin(b) * r0, z], [x + Math.cos(b) * r1, y + Math.sin(b) * r1, z + len], [x + Math.cos(a) * r1, y + Math.sin(a) * r1, z + len], o); }
}
export function geometry(ctx) {
  if (ctx.quality === "low") return shipCards(ctx, "warship");
  const far = (ctx.lod ?? 1) >= 4, O = [0, 1.2, 0.2];
  ctx.metalness?.(0.7); ctx.roughness?.(0.45);
  // the hull: a long armoured wedge, nose forward (-z), a keel under it
  ctx.color("#24262d");
  loft(ctx, [[-1.9, 0.02, 0.02, 1.05, 1.15], [-1.2, 0.35, 0.22, 0.9, 1.35], [0.2, 0.62, 0.42, 0.78, 1.5], [1.35, 0.66, 0.5, 0.82, 1.48], [1.7, 0.5, 0.4, 0.9, 1.4]], O);
  ctx.color("#17181d");
  loft(ctx, [[-1.5, 0.02, 0.12, 0.55, 0.9], [0.0, 0.18, 0.4, 0.45, 0.8], [1.4, 0.16, 0.36, 0.55, 0.84]], O); // the keel blade
  if (far) { ctx.emissive("#ff2020"); box(ctx, -0.64, 1.0, -0.2, -0.6, 1.06, 1.3); box(ctx, 0.6, 1.0, -0.2, 0.64, 1.06, 1.3); ctx.emissive("#ff5a2a"); box(ctx, -0.35, 0.95, 1.7, 0.35, 1.3, 1.74); ctx.emissive(null); return; }
  // armour plates down the flanks, a step at each
  ctx.color("#2f323b");
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z0 = -0.9 + i * 0.6; box(ctx, s > 0 ? 0.5 : -0.66, 1.08, z0, s > 0 ? 0.66 : -0.5, 1.3, z0 + 0.48); }
  // the command tower: stacked blocks, a slit bridge glowing red
  ctx.color("#1d1f25"); box(ctx, -0.22, 1.45, 0.55, 0.22, 1.85, 1.2); box(ctx, -0.15, 1.85, 0.65, 0.15, 2.1, 1.05); box(ctx, -0.04, 2.1, 0.8, 0.04, 2.5, 0.86);
  ctx.emissive("#ff1e1e"); box(ctx, -0.18, 1.74, 0.53, 0.18, 1.78, 0.56); box(ctx, -0.05, 2.46, 0.79, 0.05, 2.52, 0.87); ctx.emissive(null);
  // the turret ridge: drums with twin barrels pointing forward
  for (const [x, z] of [[0, -0.9], [0, -0.35], [0, 0.15], [-0.36, 1.35], [0.36, 1.35]]) {
    ctx.color("#2a2c33"); drum(ctx, x, 1.42, z, 0.13, 0.08, 8); box(ctx, x - 0.1, 1.5, z - 0.08, x + 0.1, 1.6, z + 0.1);
    ctx.color("#111216"); box(ctx, x - 0.06, 1.53, z - 0.36, x - 0.03, 1.56, z - 0.06); box(ctx, x + 0.03, 1.53, z - 0.36, x + 0.06, 1.56, z - 0.06);
  }
  // red running lights along both flanks and a red eye at the prow
  ctx.emissive("#ff2020");
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -1.1 + i * 0.4, w = 0.66 * Math.min(1, (z + 1.9) / 2.1) + 0.02; box(ctx, s * w - 0.02, 1.0, z, s * w + 0.02, 1.05, z + 0.12); }
  box(ctx, -0.05, 1.1, -1.92, 0.05, 1.16, -1.86);
  ctx.emissive(null);
  // the stern: four engine bells burning orange-red
  ctx.color("#18191e");
  for (const [x, y] of [[-0.3, 1.0], [0.3, 1.0], [-0.3, 1.28], [0.3, 1.28]]) bell(ctx, x, y, 1.68, 0.1, 0.14, 0.22, 10);
  ctx.emissive("#ff5a2a"); for (const [x, y] of [[-0.3, 1.0], [0.3, 1.0], [-0.3, 1.28], [0.3, 1.28]]) drum(ctx, x, y - 0.11, 1.86, 0.11, 0.01, 10); ctx.emissive(null);
}
