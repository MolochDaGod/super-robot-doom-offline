import { findPath } from "builtin/nav";
import { raycast } from "builtin/physics";
// SAVI'S TEST AUTOPILOT (dev only): hung on a tester's body by run_script, never on a player. It turns the tester's
// look onto the nearest live foe, or onto the stage exit once the field is clear; the tester's page holds the keys.
export function update(ctx, dt) {
  const me = ctx.self, cam = me.camera; if (!cam) return;
  const p = me.feetPosition, eye = { x: p.x, y: p.y + 3, z: p.z };
  const A = ctx.place.state?.arc; // read before the foe loop (it skips foes on a clear stage)
  let best = null, bd = 1e9;
  for (const r of ctx.query({ tags: ["enemy"], center: p, radius: 260 })) {
    const s = r.state ?? {}; if (A?.phase === "clear" || s.neutral || s.dead || s.ally || s.faction === "ally" || s.faction === "sks" || s.faction === "edf") continue;
    const d = Math.hypot(r.feetPosition.x - p.x, r.feetPosition.z - p.z); if (d < bd) { bd = d; best = r; }
  }
  let goal = null, gy = eye.y;
  if (best) { goal = best.feetPosition; gy = best.feetPosition.y + Math.min(2.5, (best.state?.aimH ?? 2)); me.session.apMode = "fight"; const o = { x: eye.x, y: eye.y, z: eye.z }, bx = goal.x - o.x, by = gy - o.y, bz = goal.z - o.z, bl = Math.hypot(bx, by, bz) || 1, wall = raycast(ctx, o, { x: bx / bl, y: by / bl, z: bz / bl }, { distance: bl, tags: ["arcstage"] }); if (wall && bd > 6) { const n = navTo(ctx, me, p, goal); if (n) { goal = n; gy = eye.y; me.session.apMode = "around"; } } } // a wall between: walk the path round it (Savi 2026-11-29: pinned 20 min on an engine-room wall)
  else if (A?.gate) { goal = navTo(ctx, me, p, A.gate) ?? route(A, p) ?? A.gate; gy = eye.y; me.session.apMode = "exit"; }
  if (!goal) { me.session.apDir = null; return; }
  if (best) { const c = ctx.getObject(best.id)?.bounds?.center ?? { x: goal.x, y: gy, z: goal.z }, ax = c.x - eye.x, ay = c.y - eye.y, az = c.z - eye.z, al = Math.hypot(ax, ay, az) || 1; me.session.apDir = { x: ax / al, y: ay / al, z: az / al }; } else me.session.apDir = null; // the guns follow the look: aim only, every hit and hp real
  const dx = goal.x - p.x, dz = goal.z - p.z, L = Math.max(0.5, Math.hypot(dx, dz));
  cam.rotation = { yaw: Math.atan2(-dx, -dz) * 180 / Math.PI, pitch: Math.max(-60, Math.min(40, Math.atan2(gy - eye.y, L) * 180 / Math.PI)) };
  me.state.apInfo = { mode: me.session.apMode, d: Math.round(bd < 1e9 ? bd : L) };
}

// the exit by the bridges (Savi 2026-11-28: the tester walked the straight line into open space 71 times): rooms + links graph,
// to the current room's centre until on the line to the next room's centre, then along it
function route(A, p) {
  const R = A.rooms, L = A.links; if (!R?.length || A.exitRoom == null) return null;
  const inR = (r) => Math.abs(p.x - r.x) <= r.S / 2 + 1 && Math.abs(p.z - r.z) <= r.S / 2 + 1;
  let cur = R.findIndex(inR); if (cur < 0) { let bd = 1e9; R.forEach((r, i) => { const d = Math.hypot(p.x - r.x, p.z - r.z); if (d < bd) { bd = d; cur = i; } }); }
  if (cur === A.exitRoom) return null;
  const prev = { [cur]: -1 }, q = [cur];
  while (q.length) { const a = q.shift(); for (const [u, v] of L ?? []) { const b = u === a ? v : v === a ? u : null; if (b != null && !(b in prev)) { prev[b] = a; q.push(b); } } }
  if (!(A.exitRoom in prev)) return null;
  let nx = A.exitRoom; while (prev[nx] !== cur) nx = prev[nx];
  const c = R[cur], n = R[nx], dx = n.x - c.x, dz = n.z - c.z, len = Math.hypot(dx, dz) || 1;
  const off = Math.abs((p.x - c.x) * dz - (p.z - c.z) * dx) / len; // distance off the centre-to-centre line, where the bridge runs
  return off > 8 && Math.hypot(p.x - c.x, p.z - c.z) > 9 ? { x: c.x, z: c.z } : { x: n.x, z: n.z };
}


// a walked path to the gate (Savi 2026-11-29: the room graph left the tester circling one wall on Uranus for 20 min); re-asked every 2 s
function navTo(ctx, me, p, g) {
  const ss = me.session, now = ctx.now();
  if (!ss.apPath || now - (ss.apPathAt ?? 0) > 2000) { const r = findPath(ctx, p, { x: g.x, y: 0, z: g.z }, {}); if (r?.partial) return ss.apPath?.[0] ?? null; ss.apPathAt = now; ss.apPath = r?.points?.length ? r.points.map((q) => ({ x: q.x, z: q.z })) : null; }
  const P = ss.apPath; if (!P) return null;
  while (P.length > 1 && Math.hypot(P[0].x - p.x, P[0].z - p.z) < 4) P.shift();
  return P[0];
}
