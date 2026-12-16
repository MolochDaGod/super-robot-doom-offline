import { crystals } from "./lib/prop-bake.js";
// A cluster of frozen methane crystals: tilted hex prisms with pointed caps, faintly lit from inside.
function spire(ctx, x, z, h, r, tx, tz, k) {
  const N = 6, pts = [], top = [];
  const ox = tx * h, oz = tz * h;
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2 + k; pts.push([x + Math.cos(a) * r, -0.6, z + Math.sin(a) * r]); top.push([x + ox + Math.cos(a) * r * 0.8, h, z + oz + Math.sin(a) * r * 0.8]); }
  const tip = [x + ox * 1.25, h + r * 2.2, z + oz * 1.25];
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N, a = pts[i], b = pts[j], c = top[j], d = top[i];
    ctx.color(i % 2 ? "#a9d8ff" : "#7fb8f0"); ctx.emissive(i % 2 ? "#0a3050" : "#06243e");
    ctx.quad(a[0], a[1], a[2], d[0], d[1], d[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    ctx.color("#d8f0ff"); ctx.emissive("#1a5a88");
    ctx.tri(d[0], d[1], d[2], tip[0], tip[1], tip[2], c[0], c[1], c[2]);
  }
}
const LAYOUT = (ctx) => {
  const out = [], n = ctx.lod >= 4 ? 2 : 5 + Math.floor(ctx.random() * 3);
  for (let i = 0; i < n; i++) {
    const a = ctx.random() * 6.28, d = i === 0 ? 0 : 0.8 + ctx.random() * 1.8;
    const h = i === 0 ? 5 + ctx.random() * 2.5 : 1.6 + ctx.random() * 3;
    out.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, h, r: i === 0 ? 0.75 : 0.3 + ctx.random() * 0.35, tx: Math.cos(a) * 0.12 * (i ? 1 : 0.3), tz: Math.sin(a) * 0.12 * (i ? 1 : 0.3), k: ctx.random() });
  }
  return out;
};
export function geometry(ctx) {
  if(ctx.quality==="low")return crystals(ctx,LAYOUT(ctx));
  ctx.roughness(0.15); ctx.metalness(0.05);
  for (const s of LAYOUT(ctx)) spire(ctx, s.x, s.z, s.h, s.r, s.tx, s.tz, s.k);
  // frost skirt at the base
  ctx.color("#cfe6ff"); ctx.emissive(null); ctx.roughness(0.6);
  const N = 10;
  for (let i = 0; i < N; i++) { const a = (i / N) * 6.283, b = ((i + 1) / N) * 6.283, R = 2.6 + Math.sin(i * 3.1) * 0.4;
    ctx.tri(0, 0.25, 0, Math.cos(b) * R, -0.1, Math.sin(b) * R, Math.cos(a) * R, -0.1, Math.sin(a) * R); }
}
export function collider() { return [{ kind: "cylinder", radiusTop: 0.6, radiusBottom: 1.4, height: 6, center: [0, 3, 0] }]; }
