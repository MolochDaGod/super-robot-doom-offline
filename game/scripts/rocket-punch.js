// Mazinger's Rocket Punch: flies straight, blows up on the first mech or wall it meets.
import { raycast } from "./lib/ray.js";
import { rotationFromDirection } from "builtin/vec3";
import { hurt, splash } from "./lib/combat.js";
import { BOOM, TRAIL } from "./lib/fxprogs.js";
const AURA_TRAIL = `fx
pop wind rate=?mobile:30|60 on=disc(2.6) life=.25..0.45 v=sdir()*(.6..1.4) size=.5..0.9 acc=drag(2) col=<.75,1,.88> a=0>.35:.4>0 sz=$size*(1>1.8) r=sprite(smoke-puff,add)
pop sparks rate=?mobile:12|24 on=disc(2.8) life=.08..0.16 v=sdir()*(4..8) size=.05..0.09 col=hdr(4,3.6,1.2) a=1>0 r=sprite(ember,add,velocity,.05)
pop glow n=1 r=light(<.25,1,.55>,8,10)`; // AURA SLASH: wind off the blade and lightning crawling on it (creator 2026-11-26)
const STAR_SPARK = `fx\npop spark burst=8..12 life=.12..0.3 v=sdir()*(4..8) size=.03..0.06 acc=drag(2) col=hdr(3,3.2,4)>hdr(1,1,1.4) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)`;
export function onSpawn(ctx) { if (ctx.self.state?.noTrail) return; ctx.self.fx = { script: ctx.self.state?.crescent ? AURA_TRAIL : TRAIL }; }
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const s = ctx.self.state;
  if (s.shwing && !ctx.self.session.shwung) { const born = (ctx.self.session.born ??= ctx.now()); // NINJA STARS: a rolling SHWING-SHWING-SHWING, one per blade, 55 ms apart, each a touch higher (creator 2026-12-08)
    if (ctx.now() - born >= s.shwing.k * 55) { ctx.self.session.shwung = true; ctx.emit("playSound", { clip: s.shwing.clip, position: s.shwing.at, volume: 0.55, pitch: 0.9 + s.shwing.k * 0.04 + ctx.random() * 0.02 }); } }
  if (s.done) return;
  if (s.seek && !s.homing && ctx.now() >= (ctx.self.session.seekAt ?? 0)) { // an unlocked missile glances ahead for a mech to drift onto (creator 2026-11-20)
    ctx.self.session.seekAt = ctx.now() + 200; const sp0 = Math.hypot(s.vel.x, s.vel.y, s.vel.z) || 1, p0 = ctx.self.feetPosition
    for (const e of ctx.query({ tags: ["enemy"], center: p0, radius: 70 })) { if (e.state?.dead || e.id === s.ownerId) continue
      const dx = e.feetPosition.x - p0.x, dy = e.feetPosition.y + 2 - p0.y, dz = e.feetPosition.z - p0.z, dl = Math.hypot(dx, dy, dz) || 1
      if ((dx * s.vel.x + dy * s.vel.y + dz * s.vel.z) / (dl * sp0) >= s.seek) { s.homing = e.id; break } } }
  if (s.homing) { const h = ctx.getObject(s.homing); if (h && !h.state.dead) { const p0 = ctx.self.feetPosition, sp = Math.hypot(s.vel.x, s.vel.y, s.vel.z), c = h.bounds?.center ?? { x: h.feetPosition.x, y: h.feetPosition.y + 2, z: h.feetPosition.z }, tx = c.x - p0.x, ty = c.y - p0.y, tz = c.z - p0.z, tl = Math.hypot(tx, ty, tz) || 1, age = (ctx.self.session.age = (ctx.self.session.age ?? 0) + dt), k = Math.min(1, (s.turn ?? 4) * (1 + age * 3 + Math.max(0, 30 - tl) / 10) * dt); // aims at the mech's middle; the turn tightens with flight time and closeness so it bites down instead of looping over (creator 2026-11-20)
    const nx = s.vel.x / sp + (tx / tl - s.vel.x / sp) * k, ny = s.vel.y / sp + (ty / tl - s.vel.y / sp) * k, nz = s.vel.z / sp + (tz / tl - s.vel.z / sp) * k, nl = Math.hypot(nx, ny, nz) || 1;
    s.vel = { x: nx / nl * sp, y: ny / nl * sp, z: nz / nl * sp }; ctx.self.rotation = rotationFromDirection(s.vel); } else s.homing = null; } // a locked missile curves onto its mech
  const v = s.vel, step = Math.hypot(v.x, v.y, v.z) * dt, p = ctx.self.feetPosition;
  const dir = { x: v.x / (step / dt), y: v.y / (step / dt), z: v.z / (step / dt) };
  const hit = raycast(ctx, p, dir, { distance: step * 1.5, ignoreEntities: [s.ownerId, ctx.self.id, ...(s.hits ?? [])] });
  if (hit && s.through) { const t0 = hit.id ? ctx.getObject(hit.id) : null; // NINJA STARS (creator 2026-12-08): pierce through mechs, no blast
    if (t0 && t0.tags?.includes("enemy")) { s.hits = [...(s.hits ?? []), t0.id]; hurt(ctx, s.ownerId, t0.id, s.damage, hit.position, undefined, `${s.name ?? "SHOT"}[pierce]`);
      ctx.emit("fx", { position: hit.position, script: STAR_SPARK }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-steel-spike-punching-into-metal-plate.mp3", position: hit.position, volume: 0.6, pitch: 0.92 + ctx.random() * 0.16 }); // metal punching into metal (creator 2026-12-08)
      if (s.hits.length < s.through) { ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt }; return; }
      ctx.destroy(ctx.self.id); return; } } // the last mech it pierces stops it: one hit, never a second on the same plate
  if (hit) {
    s.done = true;
    const t = hit.id ? ctx.getObject(hit.id) : null;
    if (t && t.tags?.includes("enemy") && s.pierce) { // mimi's grenade: punched into the armor it blows up inside; glanced, it pops on the surface (creator 2026-11-17)
      const inside = ctx.random() < s.pierce.chance, d = Math.round(s.damage * (inside ? s.pierce.mul : s.pierce.glance));
      hurt(ctx, s.ownerId, t.id, d, hit.position, undefined, `${s.name ?? "SHOT"}[${inside ? "penetrated" : "glanced"}]`);
      ctx.emit("damageNumber", { position: { x: hit.position.x, y: hit.position.y + 2, z: hit.position.z }, text: inside ? "PENETRATED!" : "GLANCED", color: inside ? "#ff4fb4" : "#b8b0c0" });
      if (inside) { ctx.emit("shockwave", { position: hit.position, speed: 25, thickness: 1.5, intensity: 0.8 }); ctx.emit("flash", { target: t.id, color: "#ff8a40", duration: 0.25 }); }
    } else if (t && t.tags?.includes("enemy")) hurt(ctx, s.ownerId, t.id, s.damage, hit.position, s.raw || undefined, `${s.name ?? "SHOT"}[${s.homing ? "locked" : "direct"}]`);
    if (s.splash) splash(ctx, s.ownerId, hit.position, s.splash, s.damage, t ? [t.id] : [], `${s.name ?? "SHOT"}[splash]`);
    if (s.elements?.length) { // HIKER ATLANTA's grenade: the wing song's random element on everything in the blast (creator 2026-11-26)
      const now = ctx.now(), hp = hit.position; for (const el of (s.allEl ? s.elements : [s.elements[Math.floor(ctx.random() * s.elements.length)]])) { // allEl: the aura slash lands every element at once (creator 2026-11-26)
      ctx.emit("damageNumber", { position: { x: hp.x, y: hp.y + 3, z: hp.z }, text: el.name, color: el.color });
      for (const e of ctx.query({ tags: ["enemy"], center: hp, radius: s.splash ?? 3 })) { if (e.state?.dead) continue;
        if (el.burn) e.state.acid = { until: now + el.burn.seconds * 1000, dps: el.burn.dps, slow: 1, by: s.ownerId };
        if (el.stun) e.state.stunUntil = Math.max(e.state.stunUntil ?? 0, now + el.stun);
        if (el.slow) { e.state.slowUntil = now + el.slow.ms; e.state.slowMul = el.slow.mul; }
        if (el.knock && e.velocity) { const dx = e.feetPosition.x - hp.x, dz = e.feetPosition.z - hp.z, l = Math.hypot(dx, dz) || 1; e.velocity = { x: e.velocity.x + dx / l * el.knock, y: 5, z: e.velocity.z + dz / l * el.knock }; }
        ctx.emit("flash", { target: e.id, color: el.color, duration: 0.25 }); } } }
    if (s.recover) dropDrill(ctx, s, hit.position, hit.normal);
    if (s.crescent) { ctx.emit("slash", { position: hit.position, size: 7, shape: "crescent" }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-electric-arc-zap-crackle.mp3", position: hit.position, volume: 0.7 }); }
    if (s.noBoom) { ctx.emit("fx", { position: hit.position, script: STAR_SPARK }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-steel-spike-punching-into-metal-plate.mp3", position: hit.position, volume: 0.45, pitch: 1.05 }); ctx.destroy(ctx.self.id); return; } // a star that hits a wall just sticks and sparks
    ctx.emit("fx", { position: hit.position, script: BOOM });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: hit.position, volume: s.small ? 0.35 : 0.8, pitch: s.small ? 1.3 : 1 });
    if (!s.small) ctx.emit("screenShake", { intensity: s.raw ? 0.7 : 0.25, duration: s.raw ? 0.5 : 0.25 }, { audience: { nearby: hit.position, radius: s.raw ? 60 : 25 } });
    if (s.raw) ctx.emit("shockwave", { position: hit.position, speed: 40, thickness: 3, intensity: 1 });
    ctx.destroy(ctx.self.id);
    return;
  }
  s.dist = (s.dist ?? 0) + step;
  if (s.recover && s.dist > 90) { s.done = true; const gy = ctx.place.terrain?.heightAt?.(p.x, p.z) ?? 0; dropDrill(ctx, s, { x: p.x, y: gy, z: p.z }, { x: 0, y: 1, z: 0 }); ctx.destroy(ctx.self.id); return; } // spent: it digs into the ice where it ran out
  ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt };
}
// Getter's drill is a real object: the pilot's own script plants it (a thing this shot spawned would die with the shot)
function dropDrill(ctx, s, at, n) {
  ctx.emit("drillLanded", { at }, { to: s.ownerId });
  ctx.emit("fx", { position: at, script: BOOM });
}
