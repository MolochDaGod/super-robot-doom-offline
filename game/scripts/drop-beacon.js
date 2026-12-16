// T.h.R.E.A.T. drop beacon: an octagonal landing plate, four braced struts, a mast with a red lens.
// The mechs of each wave come down on these.
function ring(ctx, y, r, N, off = 0) { const p = []; for (let i = 0; i < N; i++) { const a = (i / N) * 6.283 + off; p.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return p; }
function band(ctx, A, B) { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; ctx.quad(A[i][0], A[i][1], A[i][2], B[i][0], B[i][1], B[i][2], B[j][0], B[j][1], B[j][2], A[j][0], A[j][1], A[j][2]); } }
function cap(ctx, A, up) { const y = A[0][1]; for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; up ? ctx.tri(0, y, 0, A[j][0], y, A[j][2], A[i][0], y, A[i][2]) : ctx.tri(0, y, 0, A[i][0], y, A[i][2], A[j][0], y, A[j][2]); } }
function box(ctx, cx, cy, cz, w, h, d) {
  const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy, y1 = cy + h, z0 = cz - d / 2, z1 = cz + d / 2;
  ctx.quad(x0, y1, z0, x0, y1, z1, x1, y1, z1, x1, y1, z0); ctx.quad(x0, y0, z1, x0, y1, z1, x0, y1, z0, x0, y0, z0);
  ctx.quad(x1, y0, z0, x1, y1, z0, x1, y1, z1, x1, y0, z1); ctx.quad(x0, y0, z0, x0, y1, z0, x1, y1, z0, x1, y0, z0);
  ctx.quad(x1, y0, z1, x1, y1, z1, x0, y1, z1, x0, y0, z1);
}
export function geometry(ctx) {
  const off = Math.PI / 8;
  ctx.metalness(0.7); ctx.roughness(0.45);
  // plate: chamfered octagon
  ctx.color("#3a3442");
  const a = ring(ctx, -0.3, 4.2, 8, off), b = ring(ctx, 0.25, 4.2, 8, off), c = ring(ctx, 0.4, 3.9, 8, off);
  band(ctx, a, b); band(ctx, b, c); cap(ctx, c, true);
  // hazard ring
  ctx.color("#e8a628"); ctx.roughness(0.6);
  const h0 = ring(ctx, 0.41, 3.6, 16), h1 = ring(ctx, 0.41, 3.2, 16);
  for (let i = 0; i < 16; i += 2) { const j = i + 1; ctx.quad(h0[i][0], .41, h0[i][2], h1[i][0], .41, h1[i][2], h1[j][0], .41, h1[j][2], h0[j][0], .41, h0[j][2]); }
  ctx.color("#1d1a22"); for (let i = 1; i < 16; i += 2) { const j = (i + 1) % 16; ctx.quad(h0[i][0], .41, h0[i][2], h1[i][0], .41, h1[i][2], h1[j][0], .41, h1[j][2], h0[j][0], .41, h0[j][2]); }
  // struts leaning onto the mast
  ctx.color("#544c5c"); ctx.roughness(0.4);
  if (ctx.lod <= 3) for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2 + Math.PI / 4, ca = Math.cos(ang), sa = Math.sin(ang);
    const bx = ca * 2.6, bz = sa * 2.6, tx = ca * 0.45, tz = sa * 0.45, w = 0.18;
    ctx.quad(bx - sa * w, 0.4, bz + ca * w, tx - sa * w, 5, tz + ca * w, tx + sa * w, 5, tz - ca * w, bx + sa * w, 0.4, bz - ca * w);
    ctx.quad(bx + sa * w, 0.4, bz - ca * w, tx + sa * w, 5, tz - ca * w, tx - sa * w, 5, tz + ca * w, bx - sa * w, 0.4, bz + ca * w);
    box(ctx, bx, 0.4, bz, 0.6, 0.35, 0.6); }
  // mast
  ctx.color("#2c2832"); ctx.smooth();
  const m0 = ring(ctx, 0.4, 0.45, 12), m1 = ring(ctx, 6.5, 0.32, 12);
  band(ctx, m0, m1); ctx.flat();
  // lens housing + red lens
  ctx.color("#1a161e"); box(ctx, 0, 6.5, 0, 1, 0.3, 1);
  ctx.color("#ff3a2a"); ctx.emissive("#ff2010");
  const l0 = ring(ctx, 6.8, 0.38, 10), l1 = ring(ctx, 7.4, 0.3, 10); band(ctx, l0, l1); cap(ctx, l1, true);
  ctx.emissive(null);
  // T.h.R.E.A.T. chevrons glowing on the plate
  ctx.color("#ff4a30"); ctx.emissive("#a01808");
  for (let k = 0; k < 4; k++) { const ang = k * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), r0 = 1.4, r1 = 2.4, w = 0.5;
    const p = (r, s) => [ca * r - sa * s, 0.42, sa * r + ca * s];
    const A = p(r0, -w), B = p(r1, 0), C = p(r0, w), D = p(r0 + 0.35, 0);
    ctx.tri(A[0], A[1], A[2], D[0], D[1], D[2], B[0], B[1], B[2]); ctx.tri(B[0], B[1], B[2], D[0], D[1], D[2], C[0], C[1], C[2]); }
  ctx.emissive(null);
}
export function collider() { return [{ kind: "cylinder", radiusTop: 4.1, radiusBottom: 4.2, height: 0.7, center: [0, 0.05, 0] }, { kind: "cylinder", radiusTop: 0.4, radiusBottom: 0.5, height: 7, center: [0, 3.9, 0] }]; }
