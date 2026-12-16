// Stardust Djinn's Rocket FISTS: flies out through every mech in its path, turns at its range (or a wall),
// and flies home through them again. One per hand, so two out at most; the gun counts fists by tag.
import { raycast } from "./lib/ray.js";
import { hurt } from "./lib/combat.js";
import { SPARKS, TRAIL } from "./lib/fxprogs.js";
export function onSpawn(ctx) { if (ctx.self.state.name !== "ICE DRAGON") ctx.self.fx = { script: TRAIL }; } // the ice dragon wears its own frost trail
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const s = ctx.self.state, me = ctx.self, p = me.feetPosition, now = ctx.now();
  const ss = me.session;
  ss.leg ??= "out"; ss.hit ??= []; ss.flown ??= 0;
  const owner = ctx.getObject(s.ownerId);
  if (!owner || now - (s.born ?? now) > (s.hold ? 40000 : 8000)) { ctx.destroy(me.id); return; }
  let dir;
  if (ss.leg === "hold") { // hangs in the air, spinning, till the owner's magnetism yanks it home
    if (!s.recall) { ss.spinAng = ((ss.spinAng ?? 0) + 540 * dt) % 360; me.rotation = { yaw: ss.yaw ?? 0, pitch: -ss.spinAng, roll: 0 }; return; }
    ss.leg = "back"; ss.hit = [];
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", position: p, volume: 0.8 });
  }
  if (ss.leg === "out") dir = s.dir;
  else {
    const o = owner.feetPosition, to = { x: o.x - p.x, y: o.y + 1.3 - p.y, z: o.z - p.z }, d = Math.hypot(to.x, to.y, to.z);
    if (d < 1.6) { ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-clamp-lock-clunk.mp3", position: p, volume: 0.6 }); ctx.destroy(me.id); return; }
    dir = { x: to.x / d, y: to.y / d, z: to.z / d };
  }
  const step = (now < (ss.turnUntil ?? 0) ? 0.15 : 1) * s.speed * (ss.leg === "out" ? 1 : s.hold ? 1.7 : 1.25) * dt;
  // punches through: each mech is struck once per leg
  // a thrown tomahawk going out strikes the whole column: every mech under or over its path, ground to sky (creator 2026-11-16)
  const column = s.column && ss.leg === "out";
  for (const e of ctx.query({ tags: ["enemy"], radius: column ? 40 : 4.5 })) {
    if (e.state.dead || ss.hit.includes(e.id)) continue;
    const t = ctx.getObject(e.id), b = t?.bounds; if (!b) continue;
    const pad = 0.6;
    if (p.x < b.min.x - pad || p.x > b.max.x + pad || p.z < b.min.z - pad || p.z > b.max.z + pad || (!column && (p.y < b.min.y - pad || p.y > b.max.y + pad))) continue;
    ss.hit.push(e.id);
    hurt(ctx, s.ownerId, e.id, s.damage, { ...p }, undefined, `${s.name ?? "FIST"}[${ss.leg === "out" ? (s.name === "TOMAHAWK" || s.name === "HALBERD" ? "thrown" : "out") : s.hold ? "magnet recall" : "returning"}]`);
    ctx.emit("fx", { position: { ...p }, script: SPARKS, params: { r: 4, g: 3, b: 1 } });
    ctx.emit("squash", { target: e.id, axis: "y", intensity: 0.3, duration: 0.2 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: p, volume: 0.8, pitch: ss.leg === "out" ? 1 : 1.2 });
    ctx.emit("hitstop", { duration: 0.03 }, { audience: { player: s.ownerId } });
  }
  if (ss.leg === "out") {
    const wall = raycast(ctx, p, dir, { distance: step * 1.5, ignoreEntities: [s.ownerId, me.id], tags: [] , physicsOnly: true, bodies: "static", excludeTags: ["pickup"] });
    ss.flown += step;
    if (ss.flown >= s.range || (wall && !(wall.id && ctx.getObject(wall.id)?.tags?.includes("enemy")))) {
      ss.leg = s.hold && !s.recall ? "hold" : "back"; ss.hit = []; ss.turnUntil = now + 220;
      if (wall) ctx.emit("fx", { position: wall.position, script: SPARKS, params: { r: 3, g: 2.5, b: 1.5 } });
      ctx.emit("playSound", { clip: "cdn/moodboard-toon-vibrant/sfx-rocket-punch-launch-whoosh.mp3", position: p, volume: 0.5, pitch: 0.8 });
      return;
    }
  }
  me.feetPosition = { x: p.x + dir.x * step, y: p.y + dir.y * step, z: p.z + dir.z * step };
  // knuckles always lead: at the turn it swings round 180 over ~0.2 s, then flies home fist-first
  const want = Math.atan2(-dir.x, -dir.z) * 180 / Math.PI;
  ss.yaw ??= want;
  let d = ((want - ss.yaw + 540) % 360) - 180;
  ss.yaw += Math.sign(d) * Math.min(Math.abs(d), 900 * dt);
  if (s.spin) { ss.spinAng = ((ss.spinAng ?? 0) + s.spin * dt) % 360; me.rotation = { yaw: ss.yaw, pitch: -ss.spinAng, roll: 0 }; return; } // a thrown axe tumbles end over end
  me.rotation = { yaw: ss.yaw, pitch: Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180 / Math.PI, roll: 0 };
}
