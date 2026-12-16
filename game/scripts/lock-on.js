// lock-on (creator 2026-11-19): the nearest enemy inside 2x your melee reach wears green corner brackets around its hitbox,
// and the centre reticle locks when an attack would land now: melee in reach and arc (the same test player-gun.js hitArc uses),
// or the gun in hand pointed at a mech inside its range. One rule for every frame. Runs only on the pilot's own machine.
import { current } from "./lib/frames.js";
import { raycast } from "./lib/ray.js";
const MUL = 2; // creator: "near melee range x2"
const CORNERS = (c) => `<svg viewBox='0 0 100 100' width='1m' billboard='full'><g fill='none' stroke='${c}' stroke-width='3' stroke-linecap='square' filter='drop-shadow(0 0 2 ${c})'><path d='M2 20 L2 2 L20 2'/><path d='M80 2 L98 2 L98 20'/><path d='M98 80 L98 98 L80 98'/><path d='M20 98 L2 98 L2 80'/></g></svg>`;
const DIM = CORNERS("#3cff7a"), HOT = CORNERS("#b6ffcb");
function meleeOf(c, s) {
  const H = c.melee ?? {};
  const AM = !s.ownSel ? c.arms[(s.weapon ?? 1) - 1]?.melee : null;
  return { reach: AM?.reach ?? H.reach ?? 5.5, arc: AM?.arc ?? H.arc ?? 0.45 };
}
export function update(ctx) {
  const me = ctx.self, s = me.state, ss = me.session;
  if (!me.isLocal) return ctx.sleep(5);
  const c = s.frame && !s.screen && !s.dead && !s.paused && !s.menu && !s.warOpen && !s.arcFree ? current(s) : null;
  if (!c) { // a menu, a pause or a wreck brackets nothing: hide, tell the reticle once, and rest until the pilot is back in the seat (Savi 2026-12-03, lightweight pass)
    const m0 = ss.lockId && ctx.getObject(ss.lockId); if (m0 && m0.visible !== false) m0.visible = false;
    if (ss.lockSent !== 0) { ss.lockSent = 0; ctx.emit("uiEvent", { name: "lock", payload: { hit: false } }, { audience: { player: me.id } }); }
    ss.lockScanAt = 0; ss.lockRayAt = 0; ss.lockRay = false;
    return ctx.sleep(0.25);
  }
  let best = null, H = meleeOf(c, s);
  // Savi 2026-12-04, lag fix: the full scan (query + every foe's bounds) runs ~7 times a second on the nearest 24 foes;
  // between scans only the chosen target's box is read, so the brackets still ride it every frame.
  const p = me.feetPosition, Rm = H.reach * MUL, gunR = Math.min(160, c.arms[(s.weapon ?? 1) - 1]?.range ?? 0), R = Math.max(Rm, gunR);
  const rot = me.camera?.rotation, ly = (rot?.yaw ?? 0) * Math.PI / 180, lf = { x: -Math.sin(ly), z: -Math.cos(ly) };
  const faction = s.faction;
  const friendly = t => faction ? t?.faction===faction : t?.ally && t.faction==='sks';
  const judge = (t) => {
    const st = t?.state; if (!st || st.dead || st.neutral || friendly(st)) return null;
    const b = t.bounds; if (!b) return null;
    const dx = b.center.x - p.x, dz = b.center.z - p.z, d = Math.hypot(dx, dz), r = Math.max(b.size.x, b.size.z) / 2;
    if (d - r > R) return null;
    const off = d > 0.5 ? 1 - (dx * lf.x + dz * lf.z) / d : 0; // 0 dead ahead, 2 behind
    if (d - r > Rm && off > 0.12) return null; // far ones only when roughly in your sights (~28°)
    const score = d - r <= Rm ? (d - r) * 0.02 + off : 1 + off * 10 + d * 0.002;
    if (best && score>=best.score) return null;
    return { t, b, dx, dz, d, r, score };
  };
  const now = ctx.now();
  if ((ss.lockScanAt ?? 0) <= now) {
    ss.lockScanAt = now + 140;
    let n = 0;
    for (const id of ctx.query({ tags: ["enemy"], radius: R + 12, select:"ids" })) {
      if (++n > 24) break;
      const j = judge(ctx.getObject(id));
      if (j && (!best || j.score < best.score)) best = j;
    }
    ss.lockTgt = best?.t.id ?? null;
  } else if (ss.lockTgt) {
    best = judge(ctx.getObject(ss.lockTgt));
    if (!best) ss.lockScanAt = 0;
  }
  // will a press land?
  let hit = false;
  {
    const f = lf;
    if (best && (best.d - best.r <= H.reach) && (best.d <= 0.5 || (best.dx * f.x + best.dz * f.z) / best.d >= H.arc)) hit = true;
    if (!hit) {
      const W = c.arms[(s.weapon ?? 1) - 1], range = W?.range ?? 0;
      if (range > 0 && (ss.lockRayAt ?? 0) <= now) {
        ss.lockRayAt = now + 100;
        const pit = (rot?.pitch ?? 0) * Math.PI / 180, eye = { x: p.x, y: p.y + 1.6, z: p.z };
        const dir = { x: f.x * Math.cos(pit), y: Math.sin(pit), z: f.z * Math.cos(pit) };
        const h = raycast(ctx, eye, dir, { distance: range, radius: 0.6, anyTags: ["enemy"] });
        const struck = h && ctx.getObject(h.id)?.state; ss.lockRay = !!struck && !struck.dead && !friendly(struck);
      }
      hit = range > 0 && !!ss.lockRay;
    }
  }
  // the brackets: one local marker, moved onto the target's box each tick
  let m = ss.lockId && ctx.getObject(ss.lockId);
  if (best) {
    const b = best.b, w = Math.max(b.size.x, b.size.z) * 1.08, h = b.size.y * 1.08;
    if (!m) { ss.lockId = ctx.spawn({ audience: "local", scope: "session", interpolation: null, feetPosition: b.center, vector: DIM }); m = ctx.getObject(ss.lockId); ss.lockHot = false; ss.lockW = null; ss.lockX=null; }
    if (m) {
      const {x,y,z}=b.center;
      if(x!==ss.lockX || y!==ss.lockY || z!==ss.lockZ){
        m.feetPosition={x,y,z}; ss.lockX=x; ss.lockY=y; ss.lockZ=z;
      }
      if (ss.lockW !== w || ss.lockH !== h) { m.scale = { x: w, y: h, z: 1 }; ss.lockW = w; ss.lockH = h; }
      const hot = hit && best.d - best.r <= H.reach;
      if (hot !== ss.lockHot) { ss.lockHot = hot; m.vector = hot ? HOT : DIM; }
      if (m.visible === false) m.visible = true;
    }
  } else if (m && m.visible !== false) m.visible = false;
  if (!c && m) m.visible = false;
  const lk = hit ? 1 : 0;
  if (lk !== ss.lockSent) { ss.lockSent = lk; ctx.emit("uiEvent", { name: "lock", payload: { hit: !!hit } }, { audience: { player: me.id } }); }
}
