import { wreck } from "./lib/prop-bake.js";
// A crashed SKS Arcadia drop pod: a lofted hull nose-down in the ice, a torn tail, one fin snapped,
// scorch along the belly. −Z is the nose.
function loft(ctx, rings) { for (let k = 0; k < rings.length - 1; k++) { const A = rings[k], B = rings[k + 1]; for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; ctx.quad(A[i][0], A[i][1], A[i][2], A[j][0], A[j][1], A[j][2], B[j][0], B[j][1], B[j][2], B[i][0], B[i][1], B[i][2]); } } }
function section(z, rx, ry, cy, N, tear = 0, seed = 0) {
  const p = []; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283; const jag = tear ? (Math.sin(i * 7.3 + seed) * 0.5 + 0.5) * tear : 0; p.push([Math.cos(a) * rx, cy + Math.sin(a) * ry, z + jag]); } return p;
}
export function geometry(ctx) {
  if(ctx.quality==="low")return wreck(ctx);
  const N = ctx.lod >= 3 ? 10 : 20;
  ctx.metalness(0.6); ctx.roughness(0.5); ctx.smooth();
  const prof = [[-6, 0.05, 0.05], [-5.6, 0.9, 0.8], [-4.6, 1.7, 1.5], [-3, 2.2, 1.9], [0, 2.4, 2.1], [3, 2.3, 2], [4.4, 2.1, 1.85]];
  const rings = prof.map(([z, rx, ry]) => section(z, rx, ry, 2.1, N));
  ctx.color("#d8d4cc"); loft(ctx, rings);
  // torn tail: ragged edge, dark interior
  ctx.color("#2a2228"); ctx.flat();
  const torn = section(4.9, 2.05, 1.8, 2.1, N, 0.9, 1.7), inner = section(4.4, 1.85, 1.6, 2.1, N);
  loft(ctx, [rings[rings.length - 1], torn]); loft(ctx, [torn, inner]);
  // hull bands, Arcadia orange
  ctx.color("#e07b39"); ctx.smooth();
  loft(ctx, [section(-2.2, 2.08, 1.82, 2.1, N), section(-1.6, 2.24, 1.97, 2.1, N)]);
  loft(ctx, [section(1.2, 2.42, 2.12, 2.1, N), section(1.8, 2.42, 2.12, 2.1, N)]);
  // canopy
  ctx.flat(); ctx.color("#1a2a44"); ctx.emissive("#0a2440"); ctx.roughness(0.1); ctx.metalness(0.2);
  ctx.quad(-0.8, 3.85, -4.4, 0.8, 3.85, -4.4, 0.9, 4.05, -3.2, -0.9, 4.05, -3.2);
  ctx.emissive(null); ctx.roughness(0.5); ctx.metalness(0.6);
  // fins: one whole, one snapped
  ctx.color("#bdb8b0");
  ctx.quad(1.9, 2.4, 1.5, 4.2, 2.6, 3.6, 4.2, 2.3, 4.6, 1.9, 2.0, 4.3); ctx.quad(1.9, 2.0, 4.3, 4.2, 2.3, 4.6, 4.2, 2.6, 3.6, 1.9, 2.4, 1.5);
  ctx.quad(-1.9, 2.4, 1.5, -2.9, 2.5, 2.6, -2.9, 2.3, 3.1, -1.9, 2.0, 4.3); ctx.quad(-1.9, 2.0, 4.3, -2.9, 2.3, 3.1, -2.9, 2.5, 2.6, -1.9, 2.4, 1.5);
  // scorch on the belly
  ctx.color("#1a1418", 0.85); ctx.roughness(1);
  ctx.quad(-1.6, 0.6, -3.5, 1.6, 0.6, -3.5, 1.7, 0.2, 2.5, -1.7, 0.2, 2.5);
  // ice heaped round the nose
  ctx.color("#cfe6ff"); ctx.metalness(0); ctx.roughness(0.6); ctx.smooth();
  const M = 12; for (let i = 0; i < M; i++) { const a = (i / M) * 6.283, b = ((i + 1) / M) * 6.283, R = 3.2 + Math.sin(i * 2.7) * 0.5;
    ctx.tri(0, 1.2, -5.2, Math.cos(b) * R, -0.2, -5.2 + Math.sin(b) * R, Math.cos(a) * R, -0.2, -5.2 + Math.sin(a) * R); }
}
export function collider() { return [{ kind: "capsule", radius: 2.1, halfHeight: 3.6, center: [0, 2.1, -0.5] }]; }
