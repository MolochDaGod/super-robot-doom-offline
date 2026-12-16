// THE GLOB's sludge stalk as a living tongue of black teeth (creator 2026-12-08: "a tongue made of black teeth over the slime and it looks like it wants to lick you to death")
// Grows up from its feet along +Y and curls toward -Z at the top, so a yaw aims the lick. Flat like a tongue, rows of black fangs all along it.
import {sheet} from "./glob-attack.js";
export function geometry(ctx) {
  const h = ctx.params?.h ?? 8, far = (ctx.lod ?? 1) >= 4, SEG = far ? 6 : 14, SIDES = far ? 6 : 10;
  const spine = (t) => [0, h * t * (1 - 0.18 * t * t), -h * 0.42 * t * t * t];
  const frame = (t) => { const a = spine(Math.max(0, t - 0.01)), b = spine(Math.min(1, t + 0.01)); let T = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...T); T = T.map((v) => v / l); const N = [1, 0, 0], B = [T[1] * N[2] - T[2] * N[1], T[2] * N[0] - T[0] * N[2], T[0] * N[1] - T[1] * N[0]]; return { N, B }; };
  if(ctx.quality==='low'){
    // Two ribbons share the original curl; the fang rows bend with the tip during the lick.
    const {panel,uvs}=sheet(ctx);
    for(const side of [false,true]){
      function edge(t){const c=spine(t),axis=side?frame(t).B:[1,0,0];return [-1,1].map(f=>c.map((v,j)=>v+f*axis[j]*(side?1.45:2.25)*h/8));}
      for(let j=0;j<6;j++)panel(...edge(j/6),...edge((j+1)/6).reverse(),side?322:2,258+j*127.3,side?510:318,258+(j+1)*127.3);
    }
    return {uvs};
  }
  const rad = (t) => (0.95 - 0.7 * t) * (h / 8) * (t > 0.92 ? Math.sqrt(Math.max(0.05, (1 - t) / 0.08)) : 1);
  const ring = (t) => { const c = spine(t), { N, B } = frame(t), r = rad(t), out = []; for (let i = 0; i < SIDES; i++) { const a = (i / SIDES) * Math.PI * 2, cx = Math.cos(a) * r * 1.45, cz = Math.sin(a) * r * 0.75; out.push({ p: [c[0] + N[0] * cx + B[0] * cz, c[1] + N[1] * cx + B[1] * cz, c[2] + N[2] * cx + B[2] * cz], n: [N[0] * Math.cos(a) + B[0] * Math.sin(a), N[1] * Math.cos(a) + B[1] * Math.sin(a), N[2] * Math.cos(a) + B[2] * Math.sin(a)] }); } return out; };
  ctx.roughness(0.25); ctx.metalness(0.05);
  let prev = ring(0); const rings = [prev];
  for (let s = 1; s <= SEG; s++) { const cur = ring(s / SEG); rings.push(cur);
    for (let i = 0; i < SIDES; i++) { const j = (i + 1) % SIDES, A = prev[i].p, Bp = prev[j].p, C = cur[j].p, D = cur[i].p;
      ctx.color(i % 2 ? "#4a0f22" : "#5c1830"); ctx.emissive("#1a0208");
      ctx.quad(A[0], A[1], A[2], D[0], D[1], D[2], C[0], C[1], C[2], Bp[0], Bp[1], Bp[2]); }
    prev = cur; }
  const tip = spine(1); ctx.color("#3a0a1a"); for (let i = 0; i < SIDES; i++) { const j = (i + 1) % SIDES, A = prev[i].p, Bp = prev[j].p; ctx.tri(A[0], A[1], A[2], tip[0], tip[1], tip[2], Bp[0], Bp[1], Bp[2]); }
  // the teeth: black glossy fangs jutting off every other ring, offset so they read as a crawling row
  ctx.color("#050505"); ctx.emissive("#000000"); ctx.roughness(0.15);
  for (let s = 1; s < SEG; s += far ? 2 : 1) for (let i = s % 2; i < SIDES; i += 2) {
    const q = rings[s][i], t = s / SEG, L = (0.5 + 0.35 * Math.sin(i * 7.3 + s * 3.1)) * (h / 8) * (1 - 0.5 * t), w = 0.16 * (h / 8) * (1 - 0.4 * t);
    const up = [0, 1, 0], ap = [q.p[0] + q.n[0] * L + 0.25 * L * 0, q.p[1] + q.n[1] * L + L * 0.35, q.p[2] + q.n[2] * L];
    const u = [q.n[1] * up[2] - q.n[2] * up[1], q.n[2] * up[0] - q.n[0] * up[2], q.n[0] * up[1] - q.n[1] * up[0]], ul = Math.hypot(...u) || 1, U = u.map((v) => (v / ul) * w);
    const b0 = [q.p[0] - U[0], q.p[1] - U[1] - w, q.p[2] - U[2]], b1 = [q.p[0] + U[0], q.p[1] + U[1] - w, q.p[2] + U[2]], b2 = [q.p[0], q.p[1] + w, q.p[2]];
    for (const [x, y] of [[b0, b1], [b1, b2], [b2, b0]]) { ctx.tri(x[0], x[1], x[2], y[0], y[1], y[2], ap[0], ap[1], ap[2]); ctx.tri(y[0], y[1], y[2], x[0], x[1], x[2], ap[0], ap[1], ap[2]); }
  }
}
