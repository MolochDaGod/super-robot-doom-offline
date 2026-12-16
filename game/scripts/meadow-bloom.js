import { prints } from "./lib/prop-bake.js";
// the recreation meadow's flowers and grass tufts as one mesh (light to send, one draw). params { w, d, flowers, tufts, holeX, holeZ, holeR }
const PET = ["oklch(0.72 0.17 355)", "oklch(0.9 0.16 95)", "oklch(0.97 0.01 90)", "oklch(0.66 0.17 300)", "oklch(0.75 0.16 55)", "oklch(0.75 0.12 240)"];
export function geometry(ctx) {
  const ink=ctx.quality==="low"?prints(ctx,true):null;
  const p = { w: 38, d: 30, flowers: 120, tufts: 140, holeX: -8, holeZ: 2, holeR: 4.6, ...ctx.params }, R = () => ctx.random(), normals = [];
  const tri = (a, b, c) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map((k) => k / l);
    ctx.tri(...a, ...b, ...c); normals.push(...n, ...n, ...n);
  };
  const spot = () => { let x, z; do { x = (R() - 0.5) * p.w; z = (R() - 0.5) * p.d; } while (Math.hypot(x - p.holeX, z - p.holeZ) < p.holeR); return [x, z]; };
  const n = ctx.lod >= 4 ? 0.35 : 1;
  for (let i = 0; i < p.tufts * n; i++) {
    const [x, z] = spot(); (ink?ink.tint:c=>ctx.color(c))(R() < 0.5 ? "oklch(0.55 0.15 135)" : "oklch(0.68 0.15 125)");
    for (let k = 0; k < 4; k++) { const a = R() * 6.283, h = 0.25 + R() * 0.4, lean = 0.12, w = 0.04;
      if(ink){if(k<2)ink.card('tuft',x,0,z,.23,h,k,.06*Math.cos(a),.06*Math.sin(a));continue;}
      const cx = Math.cos(a), sz = Math.sin(a), base1 = [x - sz * w, 0, z + cx * w], base2 = [x + sz * w, 0, z - cx * w], tip = [x + cx * lean, h, z + sz * lean];
      tri(base1, base2, tip); tri(base2, base1, tip); }
  }
  for (let i = 0; i < p.flowers * n; i++) {
    const [x, z] = spot(), h = 0.25 + R() * 0.35, r = 0.07 + R() * 0.05;
    if(ink){
      ink.tint();ink.card('stem',x,0,z,.024,h);
      ink.tint(PET[Math.floor(R()*PET.length)]);ink.cap('flower',x,h,z,r*2,r*1.73);
      ink.card('flower',x,h-r*.32,z,r*2,r*.67);continue;
    }
    ctx.color("oklch(0.45 0.12 140)"); const s = 0.012; tri([x - s, 0, z], [x + s, 0, z], [x, h, z]); tri([x + s, 0, z], [x - s, 0, z], [x, h, z]);
    ctx.color(PET[Math.floor(R() * PET.length)]);
    const c = [x, h, z], top = [x, h + r * 0.35, z], bot = [x, h - r * 0.25, z];
    for (let k = 0; k < 6; k++) { const a0 = k / 6 * 6.283, a1 = (k + 1) / 6 * 6.283, e0 = [x + Math.cos(a0) * r, h, z + Math.sin(a0) * r], e1 = [x + Math.cos(a1) * r, h, z + Math.sin(a1) * r];
      tri(top, e1, e0); tri(bot, e0, e1); }
    ctx.color("oklch(0.85 0.17 85)"); const cr = r * 0.3; tri([x - cr, h + r * 0.37, z], [x, h + r * 0.37, z - cr], [x + cr, h + r * 0.37, z]);
  }
  return ink?ink.result:{ normals };
}
