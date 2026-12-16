import { speedway } from "./lib/prop-bake.js";
// IRL SPEED TEST TRACK: one 500 m stretch of the endless Neptune test road (creator 2026-11-19: "an empty repeating road
// with some landmarks to the side to allow parallax"). Laid along -Z from its feet; the same seed every 3 km so the
// loop never shows its seam. Near: posts every 20 m, rocks; mid: light poles, spires, masts; far: mountains.
function face(ctx, a, b, c, d, n) { // a quad turned so its normal points along n
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (cx * n[0] + cy * n[1] + cz * n[2] >= 0) ctx.quad(...a, ...b, ...c, ...d); else ctx.quad(...d, ...c, ...b, ...a);
}
function box(ctx, x0, y0, z0, x1, y1, z1) {
  [x0, x1] = [Math.min(x0, x1), Math.max(x0, x1)]; [z0, z1] = [Math.min(z0, z1), Math.max(z0, z1)];
  face(ctx, [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
  face(ctx, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face(ctx, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  face(ctx, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  face(ctx, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
}
function spire(ctx, x, z, r, h, sides = 5, tw = 0) { // a tapered crystal/peak, base at y=-1
  const pts = []; for (let i = 0; i < sides; i++) { const a = tw + i / sides * Math.PI * 2; pts.push([x + Math.cos(a) * r, -1, z + Math.sin(a) * r]); }
  const top = [x + r * 0.1, h, z - r * 0.05];
  for (let i = 0; i < sides; i++) { const p = pts[i], q = pts[(i + 1) % sides], mx = (p[0] + q[0]) / 2 - x, mz = (p[2] + q[2]) / 2 - z;
    const ux = q[0] - p[0], uy = 0, uz = q[2] - p[2], vx = top[0] - p[0], vy = top[1] - p[1], vz = top[2] - p[2];
    if ((uy * vz - uz * vy) * mx + (ux * vy - uy * vx) * mz >= 0) ctx.tri(...p, ...q, ...top); else ctx.tri(...q, ...p, ...top); }
}
export function geometry(ctx) {
  if(ctx.quality==="low")return speedway(ctx);
  const L = 500, lod = ctx.lod;
  // the road: dark asphalt, pale shoulders, white edge lines, yellow dashes
  ctx.roughness(0.85); ctx.color("#262b36"); box(ctx, -12, -0.2, 0, 12, 0.05, -L);
  ctx.color("#56627a"); box(ctx, -15, -0.2, 0, -12, 0.03, -L); box(ctx, 12, -0.2, 0, 15, 0.03, -L);
  ctx.color("#e8eef8"); ctx.emissive("#3a4050"); box(ctx, -11.5, 0.05, 0, -11.1, 0.07, -L); box(ctx, 11.1, 0.05, 0, 11.5, 0.07, -L);
  ctx.color("#ffd84a"); ctx.emissive("#6a5010");
  for (let z = 0; z < L; z += 12) box(ctx, -0.18, 0.05, -z, 0.18, 0.07, -z - 6);
  ctx.emissive(null);
  // reflector posts every 20 m, both sides: the near blur that sells the speed
  for (let z = 0; z < L; z += 20) for (const sx of [-1, 1]) {
    ctx.color("#dfe6f0"); box(ctx, sx * 17 - 0.15, 0, -z - 0.15, sx * 17 + 0.15, 1.6, -z + 0.15);
    ctx.color(z % 100 === 0 ? "#ff3a3a" : "#ff8a2a"); ctx.emissive(z % 100 === 0 ? "#ff2020" : "#e06010"); box(ctx, sx * 17 - 0.17, 1.15, -z - 0.17, sx * 17 + 0.17, 1.45, -z + 0.17); ctx.emissive(null);
  }
  // light poles every 100 m with an arm over the road
  ctx.metalness(0.6); ctx.roughness(0.4);
  for (let z = 50; z < L; z += 100) for (const sx of [-1, 1]) {
    ctx.color("#4a5468"); box(ctx, sx * 19.5 - 0.25, 0, -z - 0.25, sx * 19.5 + 0.25, 11, -z + 0.25);
    box(ctx, sx * 19.5, 10.6, -z - 0.15, sx * 9, 11, -z + 0.15);
    ctx.color("#f4f8ff"); ctx.emissive("#c8e0ff"); box(ctx, sx * 9.5 - 0.6, 10.3, -z - 0.35, sx * 9.5 + 0.6, 10.6, -z + 0.35); ctx.emissive(null);
  }
  // the gantry at the stretch's start: orange-banded pillars, a black beam with a red light strip
  ctx.color("#e07b39"); box(ctx, -17.5, 0, -0.8, -15.5, 13, 0.8); box(ctx, 15.5, 0, -0.8, 17.5, 13, 0.8);
  ctx.color("#1a1d26"); for (const y of [3, 7, 11]) { box(ctx, -17.6, y, -0.85, -15.4, y + 0.6, 0.85); box(ctx, 15.4, y, -0.85, 17.6, y + 0.6, 0.85); }
  ctx.color("#20242e"); box(ctx, -18, 13, -1, 18, 15, 1);
  ctx.color("#ff3a3a"); ctx.emissive("#ff2828"); box(ctx, -16, 12.7, -0.6, 16, 13, 0.6); ctx.emissive(null);
  ctx.metalness(null);
  // close rocks: fast parallax
  ctx.roughness(0.95);
  for (let i = 0; i < 14; i++) { const sx = ctx.random() < 0.5 ? -1 : 1, x = sx * (22 + ctx.random() * 40), z = -ctx.random() * L, r = 1 + ctx.random() * 3;
    ctx.color(ctx.random() < 0.5 ? "#3a4258" : "#4c5670"); spire(ctx, x, z, r, r * (0.6 + ctx.random() * 0.6), 6, ctx.random() * 3); }
  // ice spires: mid parallax
  for (let i = 0; i < 10; i++) { const sx = ctx.random() < 0.5 ? -1 : 1, x = sx * (35 + ctx.random() * 160), z = -ctx.random() * L, r = 3 + ctx.random() * 6, h = 12 + ctx.random() * 50;
    ctx.color(i % 2 ? "#a9d8ff" : "#7fb8f0"); ctx.emissive(i % 2 ? "#0a3050" : "#06243e"); spire(ctx, x, z, r, h, 5, ctx.random() * 3);
    if (lod <= 2) spire(ctx, x + r * 1.2, z + r * 0.6, r * 0.5, h * 0.55, 5, 1); }
  ctx.emissive(null);
  // comms masts: tall, a red beacon on top
  ctx.metalness(0.5); ctx.roughness(0.5);
  for (let i = 0; i < 2; i++) { const sx = i ? 1 : -1, x = sx * (70 + ctx.random() * 90), z = -60 - ctx.random() * (L - 120), h = 45 + ctx.random() * 45;
    ctx.color("#8a93a8"); spire(ctx, x, z, 2.2, h, 4, 0.785);
    ctx.color("#ff3030"); ctx.emissive("#ff1010"); box(ctx, x - 0.8, h - 1, z - 0.8, x + 0.8, h + 0.6, z + 0.8); ctx.emissive(null);
    ctx.color("#5a6478"); box(ctx, x - 6, 0, z - 4, x + 6, 3, z + 4); }
  ctx.metalness(null);
  // far mountains: slow parallax, the horizon you measure against
  ctx.roughness(1);
  for (let i = 0; i < 3; i++) { const sx = i % 2 ? 1 : -1, x = sx * (420 + ctx.random() * 260), z = -ctx.random() * L, r = 90 + ctx.random() * 120;
    ctx.color("#2e3a5c"); spire(ctx, x, z, r, 80 + ctx.random() * 180, 7, ctx.random() * 3);
    ctx.color("#dfe8ff"); ctx.emissive("#202840"); }
  ctx.emissive(null);
}
export function collider() { return null; } // open running: nothing on the track stops you
