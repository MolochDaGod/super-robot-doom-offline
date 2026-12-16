// An ace's thrown or fired heavy round (creator 2026-11-26): FUSION BAZOOKA (bursts into a fusion fire zone) or TEK LANCE spin-throw (boomerangs home).
import { raycast } from "./lib/ray-root.js";
import { victims, strikeOn } from "./lib/ace.js";
import { BOOM, BIGBOOM } from "./lib/fxprogs.js";
export function update(ctx, dt) {
  const me = ctx.self, s = me.state, M = s.move, p = me.feetPosition, now = ctx.now();
  if (!M || !s.vel) return;
  s.born ??= now;
  const own = ctx.getObject(s.ownerId), src = { id: s.ownerId, name: s.ownerName, h: s.ownerH, pos: { ...p }, faction: s.faction, body: own };
  if (s.kind === "lance") {
    const ss = me.session; ss.hit ??= {}; ss.back ??= false; ss.v ??= { ...s.vel };
    const out = Math.hypot(p.x - s.origin.x, p.z - s.origin.z);
    if (!ss.back && (out > (M.range ?? 30) || now - s.born > 2500)) { ss.back = true; ss.hit = {}; }
    if (ss.back) { if (!own) return ctx.destroy(me.id); const op = own.feetPosition, dx = op.x - p.x, dy = op.y + 3 - p.y, dz = op.z - p.z, l = Math.hypot(dx, dy, dz) || 1;
      if (l < 2.5) { ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: { ...op }, volume: 0.5, pitch: 1.4 }); return ctx.destroy(me.id); }
      ss.v = { x: dx / l * M.speed, y: dy / l * M.speed, z: dz / l * M.speed }; }
    me.feetPosition = { x: p.x + ss.v.x * dt, y: p.y + ss.v.y * dt, z: p.z + ss.v.z * dt };
    me.rotation = { yaw: ((now / 1000) * 1440) % 360 };
    for (const v of victims(ctx, src)) { if (ss.hit[v.id]) continue; const dd = Math.hypot(v.feetPosition.x - p.x, v.feetPosition.y + 1.3 - p.y, v.feetPosition.z - p.z);
      if (dd < 2.6) { ss.hit[v.id] = 1; strikeOn(ctx, src, v, M.damage, ss.back ? `${M.name}[returning]` : M.name, { knock: 5, color: M.color });
        ctx.emit("slash", { position: { x: v.feetPosition.x, y: v.feetPosition.y + 1.4, z: v.feetPosition.z }, size: 3, shape: "circle" });
        ctx.emit("playSound", { clip: M.sound, position: { ...p }, volume: 0.8, pitch: 1.2 }); } }
    return;
  }
  // FUSION BAZOOKA: slow heavy round, a little drop
  s.vel = { x: s.vel.x, y: s.vel.y - 3 * dt, z: s.vel.z };
  const step = Math.hypot(s.vel.x, s.vel.y, s.vel.z) * dt, dir = { x: s.vel.x * dt / step, y: s.vel.y * dt / step, z: s.vel.z * dt / step };
  const hit = raycast(ctx, p, dir, { distance: step + 0.8, ignoreEntities: [me.id, s.ownerId], physicsOnly: true });
  let near = false; for (const v of victims(ctx, src)) if (Math.hypot(v.feetPosition.x - p.x, v.feetPosition.y + 1.3 - p.y, v.feetPosition.z - p.z) < 2.4) { near = true; break; }
  if (hit || near || now - s.born > 5500) return burst(ctx, me, s, M, hit ? hit.position : p, src);
  me.feetPosition = { x: p.x + s.vel.x * dt, y: p.y + s.vel.y * dt, z: p.z + s.vel.z * dt };
}
function burst(ctx, me, s, M, at, src) {
  const c = { x: at.x, y: at.y, z: at.z }, Z = M.zone;
  ctx.emit("fx", { position: c, script: BIGBOOM }); ctx.emit("shockwave", { position: c, speed: 26, thickness: 2, intensity: 0.8 });
  ctx.emit("screenShake", { intensity: 0.7, duration: 0.5 }, { audience: { nearby: c, radius: 60 } });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: c, volume: 1, pitch: 0.8 });
  for (const v of victims(ctx, src)) { const dd = Math.hypot(v.feetPosition.x - c.x, v.feetPosition.z - c.z); if (dd < Z.radius * 0.6) strikeOn(ctx, src, v, Math.round(M.damage * (1 - dd / Z.radius)), M.name, { knock: 10, color: M.color }); }
  const ms = Z.ms[0] + ctx.random() * (Z.ms[1] - Z.ms[0]); // rolled 5-10 s (creator 2026-11-26)
  const g = ctx.place.terrain?.heightAt?.(c.x, c.z);
  ctx.spawn({ tags: ["fusionzone"], lifetime: ms / 1000 + 1, physics: "none", feetPosition: { x: c.x, y: g != null && Math.abs(g - c.y) < 6 ? g : c.y, z: c.z },
    fx: { script: `fx\npop fire rate=?mobile:16|30 on=disc(${Z.radius}) life=.6..1.1 v=up(2..4) size=.4..0.9 acc=buoy(1.5)+curl(.5) col=hdr(.8,4,3.4)>hdr(.3,2,2.2)>hdr(.1,.5,.6) a=0>.2:1>.7:.6>0 sz=$size*(.6>1.4) r=sprite(flame-wisp,add)\npop glow n=1 at=disc(.1).c(1) r=light(<.4,1,.9>,25,${Z.radius * 2})` },
    behavior: "scripts/fusion-zone.js", state: { until: ctx.now() + ms, every: Z.everyMs, dmg: Z.damage, r: Z.radius, br: Z.blastRadius, sound: Z.sound, ownerId: s.ownerId, ownerName: s.ownerName, ownerH: s.ownerH, faction: s.faction } });
  ctx.destroy(me.id);
}
