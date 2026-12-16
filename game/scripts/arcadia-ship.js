import { shipCards } from "./ship-cards.js";
// The SKS Arcadia on the gallery stand (creator 2026-11-22: "the crappy 3d render"): a rough low-poly model per difficulty,
// about 3.4 m long so it fits the pedestal. params.ship: island (easy), islandship (medium), frigate (hard). Shapes my picks after #22176.
function tri(ctx, a, b, c, o) { // wound to face away from o
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], m = [(a[0] + b[0] + c[0]) / 3 - o[0], (a[1] + b[1] + c[1]) / 3 - o[1], (a[2] + b[2] + c[2]) / 3 - o[2]];
  if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0) ctx.tri(...a, ...b, ...c); else ctx.tri(...a, ...c, ...b);
}
function box(ctx, x0, y0, z0, x1, y1, z1) {
  const o = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], v = (i) => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 5, 7, 6], [0, 1, 5, 4], [2, 3, 7, 6], [0, 2, 6, 4], [1, 3, 7, 5]]) { tri(ctx, v(a), v(b), v(c), o); tri(ctx, v(a), v(c), v(d), o); }
}
// a cone or frustum: ring of radius (rx, rz) at y, apex (or smaller ring k) at ay; jag roughens the ring like rock
function cone(ctx, x, y, z, rx, rz, ay, sides, jag = 0, k = 0, seed = 1) {
  const ring = [], top = [], o = [x, (y + ay) / 2, z];
  for (let i = 0; i < sides; i++) { const a = i / sides * Math.PI * 2, j = 1 + jag * Math.sin(i * 2.7 + seed * 3.1) * Math.cos(i * 1.3 + seed); ring.push([x + Math.cos(a) * rx * j, y, z + Math.sin(a) * rz * j]); top.push([x + Math.cos(a) * rx * j * k, ay, z + Math.sin(a) * rz * j * k]); }
  for (let i = 0; i < sides; i++) { const p = ring[i], q = ring[(i + 1) % sides];
    if (k > 0) { const t = top[i], u = top[(i + 1) % sides]; tri(ctx, p, q, u, o); tri(ctx, p, u, t, o); tri(ctx, t, u, [x, ay, z], o); }
    else tri(ctx, p, q, [x, ay, z], o);
    tri(ctx, p, q, [x, y, z], o); }
}
function cyl(ctx, x, y, z, r, len, sides = 8) { // along +z from z
  const o = [x, y, z + len / 2], P = (i, zz) => { const a = i / sides * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r, zz]; };
  for (let i = 0; i < sides; i++) { const a = P(i, z), b = P(i + 1, z), c = P(i + 1, z + len), d = P(i, z + len); tri(ctx, a, b, c, o); tri(ctx, a, c, d, o); tri(ctx, a, b, [x, y, z], o); tri(ctx, d, c, [x, y, z + len], o); }
}
function turret(ctx, x, y, z, s = 1) {
  ctx.color("#8a8e96"); box(ctx, x - 0.12 * s, y, z - 0.1 * s, x + 0.12 * s, y + 0.1 * s, z + 0.12 * s);
  ctx.color("#5c6068"); for (const dx of [-0.04, 0.04]) box(ctx, x + dx * s - 0.015 * s, y + 0.04 * s, z - 0.34 * s, x + dx * s + 0.015 * s, y + 0.07 * s, z - 0.08 * s);
}
function island(ctx) {
  ctx.roughness(0.9);
  ctx.color("#7a6450"); cone(ctx, 0, 1.6, 0, 1.5, 1.3, 0.2, 14, 0.18, 0, 1); // the rock root, hanging point down
  ctx.color("#8d755c"); cone(ctx, 0.5, 1.5, 0.3, 0.6, 0.5, 0.55, 8, 0.2, 0, 4); cone(ctx, -0.7, 1.5, -0.4, 0.5, 0.5, 0.75, 7, 0.25, 0, 7); cone(ctx, 0.9, 1.5, -0.5, 0.4, 0.4, 0.8, 6, 0.3, 0, 11); cone(ctx, -0.4, 1.5, 0.8, 0.45, 0.4, 0.6, 6, 0.3, 0, 13); // bare jagged rock underneath, no water (creator 2026-11-22)
  ctx.color("#4f8a3a"); cone(ctx, 0, 1.6, 0, 1.5, 1.3, 1.72, 14, 0.18, 0.92, 1); // the grass lid
  ctx.color("#cfcac0"); ctx.roughness(0.6); // the temple-engine
  box(ctx, -0.5, 1.72, -0.3, 0.5, 1.9, 0.3);
  for (const [x, z, h] of [[-0.35, -0.15, 2.6], [0.35, -0.15, 2.55], [0, 0.1, 2.9], [-0.15, -0.25, 2.3], [0.2, 0.2, 2.25]]) cone(ctx, x, 1.88, z, 0.09, 0.09, h, 5);
  ctx.color("#d8b8ff"); ctx.emissive("#9a4dff"); cone(ctx, 0, 1.9, 0.1, 0.08, 0.08, 3.4, 6); ctx.emissive(null); // the psychic core beam
  ctx.color("#2a3a50"); ctx.emissive("#ffd890"); for (const x of [-0.6, 0, 0.6]) box(ctx, x - 0.17, 1.38, 1.05, x + 0.17, 1.55, 1.2); ctx.emissive(null); // hangar doors
}
function bigTurret(ctx, x, y, z, s = 1) { // the card's battleship turrets: a sloped grey house, two long barrels toward the bow
  ctx.color("#9a9ea6"); box(ctx, x - 0.16 * s, y, z - 0.14 * s, x + 0.16 * s, y + 0.12 * s, z + 0.18 * s); box(ctx, x - 0.12 * s, y + 0.12 * s, z - 0.08 * s, x + 0.12 * s, y + 0.17 * s, z + 0.14 * s);
  ctx.color("#6a6e76"); for (const dx of [-0.055, 0.055]) box(ctx, x + dx * s - 0.022 * s, y + 0.06 * s, z - 0.62 * s, x + dx * s + 0.022 * s, y + 0.1 * s, z - 0.12 * s);
}
function islandship(ctx) { // creator 2026-12-01: matched to the gallery card, a sacred temple island, not a cruise ship
  ctx.roughness(0.9);
  ctx.color("#8a7a68"); cone(ctx, 0, 1.36, 0, 0.82, 1.85, 1.6, 14, 0.12, 0.97, 2); // sheer cliff band
  ctx.color("#7d6b58"); cone(ctx, 0, 1.36, 0, 0.8, 1.82, 0.5, 14, 0.15, 0.3, 3); // the rock keel tapering down
  ctx.color("#6f5f4e"); for (const [x, z, h] of [[0.3, -1.1, 0.55], [-0.35, -0.5, 0.35], [0.2, 0.2, 0.3], [-0.25, 0.9, 0.45], [0.35, 1.3, 0.6], [0, -0.1, 0.15]]) cone(ctx, x, 1.0, z, 0.28, 0.28, h, 6, 0.3, 0, x * 7 + z * 3); // hanging rock teeth
  ctx.color("#4a7a3a"); cone(ctx, 0, 1.6, 0, 0.82, 1.85, 1.66, 14, 0.12, 0.92, 2); // the grass lid
  ctx.color("#2f5a2c"); for (let i = 0; i < 26; i++) { const a = i * 2.39, r = 0.25 + (i * 37 % 50) / 100, x = Math.cos(a) * r * 0.75, z = Math.sin(a) * r * 1.7; if (Math.abs(z + 0.1) < 0.45 && Math.abs(x) < 0.4) continue; cone(ctx, x, 1.64, z, 0.05, 0.05, 1.8 + (i % 3) * 0.04, 5); } // pine woods
  ctx.color("#8f7c66"); cone(ctx, 0, 1.64, -0.1, 0.45, 0.55, 2.45, 8, 0.25, 0, 9); cone(ctx, -0.22, 1.64, 0.15, 0.25, 0.3, 2.2, 6, 0.3, 0, 5); cone(ctx, 0.22, 1.64, -0.35, 0.22, 0.25, 2.15, 6, 0.3, 0, 6); // the sacred mountain
  ctx.color("#d8d0c0"); ctx.roughness(0.6); box(ctx, -0.12, 2.2, -0.2, 0.12, 2.42, 0.02); for (const [x, z, h] of [[0, -0.09, 2.95], [-0.08, -0.15, 2.7], [0.08, -0.15, 2.7], [-0.08, -0.02, 2.62], [0.08, -0.02, 2.62]]) cone(ctx, x, 2.4, z, 0.05, 0.05, h, 5); // the temple and its spires
  ctx.color("#9ad8ff"); ctx.emissive("#2a7aff"); box(ctx, -0.06, 2.24, -0.215, 0.06, 2.4, -0.2); // the blue crystal gate
  for (const [x, z, y0, y1] of [[0.8, -0.9, 1.2, 1.55], [0.79, 0.4, 1.15, 1.5], [-0.8, -0.3, 1.18, 1.55], [-0.78, 0.9, 1.2, 1.5]]) box(ctx, x - 0.015, y0, z - 0.02, x + 0.015, y1, z + 0.02); // crystal veins down the cliffs
  for (const [x, z] of [[0, -1.5], [0.35, 1.2]]) cone(ctx, x, 2.05, z, 0.05, 0.05, 2.35, 6); ctx.emissive(null);
  ctx.color("#c9a040"); ctx.metalness(0.8); ctx.roughness(0.3); for (const [x, z] of [[0, -1.5], [0.35, 1.2]]) { cone(ctx, x, 1.64, z, 0.09, 0.09, 2.05, 6, 0, 0.35); box(ctx, x - 0.08, 1.85, z - 0.08, x + 0.08, 1.88, z + 0.08); } // golden crystal pylons
  ctx.metalness(0.6); ctx.roughness(0.4);
  for (const [x, z, s] of [[0, -1.05, 1.3], [0.42, -0.5, 1], [-0.42, -0.45, 1], [0.38, 0.55, 1.1], [-0.38, 0.7, 1.1], [0, 1.15, 1]]) bigTurret(ctx, x, 1.65, z, s);
  ctx.color("#7a7e86"); for (const [x, y] of [[-0.3, 1.35], [0.3, 1.35], [0, 1.15]]) cyl(ctx, x, y, 1.6, 0.15, 0.4); // stern engines in the cliff
  ctx.color("#bfe4ff"); ctx.emissive("#4aa8ff"); for (const [x, y] of [[-0.3, 1.35], [0.3, 1.35], [0, 1.15]]) cyl(ctx, x, y, 2.0, 0.11, 0.04); ctx.emissive(null);
}
function frigate(ctx) { // creator 2026-11-23: Argama-style launch catapult on the flank, hangar pushed up into the hull (no box slung under)
  ctx.metalness(0.55); ctx.roughness(0.55);
  ctx.color("#7c7f86"); box(ctx, -0.45, 0.88, -1.5, 0.45, 1.55, 1.3); // the box hull, deeper now: the hangar lives inside it
  ctx.color("#6e7178"); box(ctx, -0.35, 0.95, -1.75, 0.35, 1.5, -1.5); box(ctx, -0.38, 0.8, -1.2, 0.38, 0.88, 1.1); // bow, flat keel plate
  ctx.color("#8a8d94"); box(ctx, -0.22, 1.55, 0.3, 0.22, 1.95, 0.75); box(ctx, -0.15, 1.95, 0.4, 0.15, 2.1, 0.65); // the bridge tower
  ctx.color("#a04a2a"); box(ctx, -0.46, 0.88, -0.3, 0.46, 0.96, 0.4); // mars dust stripe
  ctx.color("#2a2e36"); ctx.emissive("#ffe0a0"); for (let z = -1.3; z < 1.2; z += 0.22) for (const x of [-0.455, 0.455]) { box(ctx, x - 0.005, 1.4, z, x + 0.005, 1.45, z + 0.1); if (x < 0 || z < -0.95 || z > 0.85) box(ctx, x - 0.005, 1.02, z, x + 0.005, 1.06, z + 0.1); } ctx.emissive(null); // two decks of lit windows
  // the catapult deck on the +x flank: a flat launch deck running forward from the hangar mouth at its aft end
  ctx.color("#6a6d74"); box(ctx, 0.45, 1.08, -0.95, 0.74, 1.14, 0.62); // deck slab
  ctx.color("#5a5d64"); for (const z of [-0.7, -0.2, 0.3]) box(ctx, 0.45, 0.94, z - 0.05, 0.66, 1.08, z + 0.05); // support ribs under it
  ctx.color("#3a3d44"); box(ctx, 0.57, 1.14, -0.93, 0.62, 1.155, 0.6); // the catapult rail
  for (let i = 0, z = -0.95; z < 0.6; i++, z += 0.08) { ctx.color(i % 2 ? "#1d1f24" : "#e0b020"); box(ctx, 0.72, 1.08, z, 0.745, 1.145, z + 0.08); } // hazard stripe along the outer lip
  ctx.color("#2a2e36"); ctx.emissive("#ffb060"); for (let z = -0.88; z < 0.55; z += 0.12) box(ctx, 0.585, 1.155, z, 0.605, 1.165, z + 0.03); ctx.emissive(null); // guide lights down the rail
  ctx.color("#7c7f86"); box(ctx, 0.45, 1.14, 0.62, 0.74, 1.46, 0.9); box(ctx, 0.74, 1.08, 0.62, 0.76, 1.46, 0.9); // the hangar housing at the deck's aft end, flush into the hull
  ctx.color("#3a2a18"); ctx.emissive("#a86a28"); box(ctx, 0.47, 1.15, 0.6, 0.73, 1.42, 0.62); ctx.emissive(null); // the open, lit hangar mouth facing down the deck
  ctx.color("#8a8d94"); box(ctx, 0.44, 1.43, 0.58, 0.76, 1.47, 0.64); // its lintel
  for (const [x, z] of [[0, -1.2], [0, -0.6], [-0.3, 1.0], [0.3, 1.0]]) turret(ctx, x, 1.55, z, 0.9);
  ctx.color("#5a5d64"); for (const x of [-0.25, 0.25]) cyl(ctx, x, 1.22, 1.3, 0.17, 0.3);
  ctx.color("#ffcaa0"); ctx.emissive("#ff7a3a"); for (const x of [-0.25, 0.25]) cyl(ctx, x, 1.22, 1.6, 0.13, 0.03); ctx.emissive(null);
}
export function geometry(ctx) {
  const k = ctx.params?.ship ?? "frigate";
  if (ctx.quality === "low") return shipCards(ctx, k);
  if ((ctx.lod ?? 1) >= 4) { // far: one silhouette
    if (k === "frigate") { ctx.color("#7c7f86"); box(ctx, -0.45, 0.88, -1.75, 0.45, 1.55, 1.3); box(ctx, 0.45, 1.08, -0.95, 0.74, 1.46, 0.9); box(ctx, -0.22, 1.55, 0.3, 0.22, 1.95, 0.75); }
    else { const L = k === "island" ? [1.5, 1.3] : [0.75, 1.7]; ctx.color("#7a6450"); cone(ctx, 0, 1.6, 0, L[0], L[1], 0.2, 6); ctx.color("#4f8a3a"); cone(ctx, 0, 1.6, 0, L[0], L[1], 1.72, 6, 0, 0.92); }
    return;
  }
  if (k === "island") island(ctx); else if (k === "islandship") islandship(ctx); else frigate(ctx);
}
