// AURA KNIGHT's WIRE CLAW head (creator 2026-11-26): the claw leaves the arm and flies; what it bites decides who gets reeled in
import { raycast } from "./lib/ray.js";
const TRAIL = `fx
pop glint rate=?mobile:20|40 on=point() life=.15..0.3 v=sdir()*.4 size=.08..0.14 col=hdr(1.6,2.6,1.4) a=1>0 r=sprite(ember,add)`;
export function onSpawn(ctx) { ctx.self.fx = { script: TRAIL }; }
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return;
  const s = ctx.self.state; if (s.done) return;
  const v = s.vel, sp = Math.hypot(v.x, v.y, v.z) || 1, step = sp * dt, p = ctx.self.feetPosition;
  const hit = raycast(ctx, p, { x: v.x / sp, y: v.y / sp, z: v.z / sp }, { distance: step * 1.5, ignoreEntities: [s.ownerId, ctx.self.id] });
  const t = hit?.id ? ctx.getObject(hit.id) : null;
  if (hit) { s.done = true; ctx.emit(t?.tags?.includes("enemy") && !t.state?.dead ? "grappleHit" : "grappleMiss", { target: t?.tags?.includes("enemy") ? t.id : null, at: hit.position }, { to: s.ownerId }); ctx.destroy(ctx.self.id); return; }
  s.dist = (s.dist ?? 0) + step;
  if (s.dist > s.reach) { s.done = true; ctx.emit("grappleMiss", { target: null, at: p }, { to: s.ownerId }); ctx.destroy(ctx.self.id); return; }
  ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt };
}
