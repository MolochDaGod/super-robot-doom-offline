import { prints } from "./lib/prop-bake.js";
// fruit hanging in a tree's crown and a few fallen under it, one mesh. params { h, base, spread, r, color, alt, n, fallen }
export function geometry(ctx) {
  const ink=ctx.quality==="low"?prints(ctx,true):null;
  const p = { h: 6, base: 0.25, spread: 1, r: 0.14, color: "oklch(0.55 0.2 28)", alt: "oklch(0.8 0.16 85)", n: 16, fallen: 4, ...ctx.params }, R = () => ctx.random(), normals = [];
  const paint=ink?ink.tint:c=>ctx.color(c);
  // One shared unit sphere per crown. Each pole fan has one face per sector,
  // not a quad with two coincident corners. The small berries use a single belt.
  const seg = ctx.lod >= 3 || p.r < .09 ? 4 : 6, bands = seg / 2, mesh = [];
  const ring = Array.from({length: bands+1}, (_,i) => Array.from({length: seg}, (_,j) => {
    const th = i / bands * Math.PI, ph = j / seg * 2 * Math.PI;
    return [Math.sin(th)*Math.cos(ph), Math.cos(th), Math.sin(th)*Math.sin(ph)];
  }));
  for (let i=0; i<bands; i++) for (let j=0; j<seg; j++) {
    const k=(j+1)%seg, a=ring[i], b=ring[i+1];
    if (i) mesh.push([a[j],a[k],b[k]]);
    if (i+1<bands) mesh.push([a[j],b[k],b[j]]);
  }
  const ball = (x,y,z,r) => {
    if(ink){
      ink.card('fruit',x,y-r,z+r*.55,2*r,2*r,0,0,-1.1*r);
      ink.card('fruit',x-r*.55,y-r,z,2*r,2*r,1,1.1*r);return;
    }
    for (const [a,b,c] of mesh) {
      ctx.tri(x+r*a[0], y+r*a[1], z+r*a[2], x+r*b[0], y+r*b[1], z+r*b[2], x+r*c[0], y+r*c[1], z+r*c[2]);
      normals.push(...a,...b,...c);
    }
  };
  const W = p.h * p.spread / 2 * 0.85, cy = (p.h * p.base + p.h) / 2, ry = (p.h - p.h * p.base) / 2 * 0.85;
  for (let j = 0; j < p.n; j++) { const a = R() * 6.283, t = -0.6 + R() * 1.2, rr = Math.sqrt(1 - t * t); paint(R() < 0.75 ? p.color : p.alt); ball(Math.cos(a) * W * rr, cy + t * ry, Math.sin(a) * W * rr, p.r); }
  for (let j = 0; j < p.fallen; j++) { const a = R() * 6.283, d = 0.8 + R() * W; paint(p.color); ball(Math.cos(a) * d, p.r * 0.8, Math.sin(a) * d, p.r); }
  return ink?ink.result:{ normals };
}
