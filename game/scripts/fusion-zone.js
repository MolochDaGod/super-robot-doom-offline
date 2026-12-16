// TITAN ACE's fusion fire (creator 2026-11-26): where the FUSION BAZOOKA lands it keeps erupting in small random blasts for its rolled 5-10 s.
import { victims, strikeOn } from "./lib/ace.js";
import { POP } from "./lib/fxprogs.js";
export const updateSchedule = { every: 3 };
export function update(ctx) {
  const me = ctx.self, s = me.state, now = ctx.now(), ss = me.session;
  if (now > s.until) return ctx.destroy(me.id);
  if (now < (ss.next ?? 0)) return;
  ss.next = now + s.every * (0.6 + ctx.random() * 0.8);
  const a = ctx.random() * 6.283, rr = Math.sqrt(ctx.random()) * s.r, p = me.feetPosition, c = { x: p.x + Math.cos(a) * rr, y: p.y + 0.3, z: p.z + Math.sin(a) * rr };
  ctx.emit("fx", { position: c, script: POP });
  ctx.emit("shockwave", { position: c, speed: 12, thickness: 0.6, intensity: 0.35 });
  ctx.emit("playSound", { clip: s.sound, position: c, volume: 0.6, pitch: 0.85 + ctx.random() * 0.3 });
  const src = { id: s.ownerId, name: s.ownerName, h: s.ownerH, pos: c, faction: s.faction, body: null };
  for (const v of victims(ctx, src)) if (Math.hypot(v.feetPosition.x - c.x, v.feetPosition.z - c.z) < s.br) strikeOn(ctx, src, v, s.dmg, "FUSION FIRE", { knock: 3, color: "#9affea" });
}
