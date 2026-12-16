// EMP V's EM YOYO (creator 2026-11-18): loops round the hand, dips low along the ground, then uppercuts
// up into the enemy, and reels home. One per hand: tagged "fist" so the gun's two-out limit holds.
// Timings and damage split are my picks: sweep 50%, uppercut 100% + a pop upward.
import { hurt } from "./lib/combat.js";
import { current } from "./lib/frames.js";
import { SPARKS } from "./lib/fxprogs.js";
const SPIN_MS = 420, TURNS = 1.25, RETURN = 1.5;
const TRAIL = `fx
pop arc rate=90 life=.18..0.3 v=sdir()*.3 size=.25..0.4 acc=drag(3) col=hdr(.6,3.2,4.5)>hdr(.1,.5,1.4) a=1>0 sz=$size*(1>.2) r=sprite(soft-disc,add)`;
function handOf(ctx, s, owner) {
  const o = owner.feetPosition, eye = current(owner.state)?.F?.eye ?? 6, f = s.fwd;
  return { x: o.x + f.x * eye * 0.18 - f.z * eye * 0.12 * s.hand, y: o.y + eye * 0.72, z: o.z + f.z * eye * 0.18 + f.x * eye * 0.12 * s.hand, eye };
}
function strike(ctx, s, ss, p, leg, mul) {
  for (const e of ctx.query({ tags: ["enemy"], radius: 6 })) {
    if (e.state.dead || ss.hit.includes(e.id + leg)) continue;
    const t = ctx.getObject(e.id), b = t?.bounds; if (!b) continue;
    const pad = 0.7;
    if (p.x < b.min.x - pad || p.x > b.max.x + pad || p.z < b.min.z - pad || p.z > b.max.z + pad || p.y < b.min.y - pad || p.y > b.max.y + pad) continue;
    ss.hit.push(e.id + leg);
    hurt(ctx, s.ownerId, e.id, Math.round(s.damage * mul), { ...p }, undefined, `${s.name}[${leg}]`);
    ctx.emit("fx", { position: { ...p }, script: SPARKS, params: { r: 1, g: 3.5, b: 5 } });
    ctx.emit("squash", { target: e.id, axis: "y", intensity: leg === "uppercut" ? 0.45 : 0.25, duration: 0.2 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: p, volume: 0.8, pitch: leg === "uppercut" ? 0.9 : 1.25 });
    if (leg === "uppercut") {
      ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: s.ownerId } });
      ctx.emit("shockwave", { position: { ...p }, speed: 12, thickness: 0.4, intensity: 0.4 });
      t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, ctx.now() + 500);
      t.velocity = { x: s.fwd.x * 3, y: 7, z: s.fwd.z * 3 };
    } else ctx.emit("hitstop", { duration: 0.02 }, { audience: { player: s.ownerId } });
  }
}
export function onSpawn(ctx) { ctx.self.fx = { script: TRAIL }; }
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const s = ctx.self.state, me = ctx.self, now = ctx.now(), ss = me.session;
  ss.hit ??= []; ss.leg ??= "spin";
  const owner = ctx.getObject(s.ownerId);
  if (s.orbit) { // held fire: the pair circles the mech on wandering loops, hitting what they cross (creator 2026-11-18)
    if (!owner || !owner.state.yoyoOrbit || owner.state.dead) { ctx.emit("fx", { position: me.feetPosition, script: SPARKS, params: { r: 1, g: 3.5, b: 5 } }); ctx.destroy(me.id); return; }
    const o = owner.feetPosition, eye = current(owner.state)?.F?.eye ?? 6, t = (now - s.born) / 1000;
    ss.ph ??= ctx.random() * 6.283; ss.f1 ??= 0.6 + ctx.random() * 0.8; ss.f2 ??= 1.4 + ctx.random() * 1.2;
    const a = ss.ph + s.hand * (t * 3.2 + Math.sin(t * ss.f1 + ss.ph) * 1.4), r = eye * (0.75 + 0.3 * Math.sin(t * ss.f2 + ss.ph * 2));
    const p = { x: o.x + Math.cos(a) * r, y: o.y + eye * (0.45 + 0.35 * Math.sin(t * (ss.f1 + ss.f2) + ss.ph)), z: o.z + Math.sin(a) * r };
    const bucket = "o" + Math.floor((now - s.born) / 450); if (ss.bk !== bucket) { ss.bk = bucket; ss.hit = []; }
    strike(ctx, s, ss, p, bucket, 1);
    ss.roll = ((ss.roll ?? 0) + 1440 * dt) % 360;
    me.feetPosition = p; me.rotation = { yaw: (-a * 180 / Math.PI) % 360, pitch: 0, roll: ss.roll };
    return;
  }
  if (!owner || now - s.born > 6000) { ctx.destroy(me.id); return; }
  const h = handOf(ctx, s, owner), age = now - s.born;
  ss.roll = ((ss.roll ?? 0) + 1440 * dt) % 360;
  let p;
  if (ss.leg === "spin") { // a loop-the-loop beside the hand, in the plane of the aim
    const a = (age / SPIN_MS) * TURNS * Math.PI * 2, r = h.eye * 0.22;
    p = { x: h.x + s.fwd.x * Math.sin(a) * r, y: h.y + Math.cos(a) * r - r * 0.2, z: h.z + s.fwd.z * Math.sin(a) * r };
    if (age >= SPIN_MS) {
      ss.leg = "sweep"; ss.t = 0; ss.p0 = p;
      ctx.emit("playSound", { clip: "cdn/moodboard-toon-vibrant/sfx-rocket-punch-launch-whoosh.mp3", position: p, volume: 0.6, pitch: 1.3 });
    }
  } else if (ss.leg === "sweep") { // quadratic arc: hand → low along the ground → up into the target
    const tgt = s.targetId && ctx.getObject(s.targetId), tb = tgt && !tgt.state?.dead ? tgt.bounds : null;
    const end = tb ? { x: tb.center.x, y: tb.center.y, z: tb.center.z } : s.aimEnd;
    const mid = { x: ss.p0.x + (end.x - ss.p0.x) * 0.55, z: ss.p0.z + (end.z - ss.p0.z) * 0.55 };
    const gy = ctx.place.terrain?.heightAt?.(mid.x, mid.z) ?? owner.feetPosition.y;
    const low = { x: mid.x, y: gy - 0.6, z: mid.z };
    const len = Math.hypot(end.x - ss.p0.x, end.z - ss.p0.z) + Math.abs(ss.p0.y - gy) + Math.abs(end.y - gy);
    ss.t = Math.min(1, ss.t + (s.speed * dt) / Math.max(4, len));
    const t = ss.t, u = 1 - t;
    p = { x: u * u * ss.p0.x + 2 * u * t * low.x + t * t * end.x, y: u * u * ss.p0.y + 2 * u * t * low.y + t * t * end.y, z: u * u * ss.p0.z + 2 * u * t * low.z + t * t * end.z };
    const leg = t < 0.55 ? "sweep" : "uppercut";
    if (leg === "uppercut" && !ss.upSnd) { ss.upSnd = true; ctx.emit("playSound", { clip: "cdn/moodboard-toon-vibrant/sfx-rocket-punch-launch-whoosh.mp3", position: p, volume: 0.7, pitch: 0.9 }); }
    strike(ctx, s, ss, p, leg, leg === "uppercut" ? 1 : 0.5);
    if (t >= 1) { strike(ctx, s, ss, end, "uppercut", 1); ss.leg = "back"; }
  } else { // reel home
    const q = me.feetPosition, to = { x: h.x - q.x, y: h.y - q.y, z: h.z - q.z }, d = Math.hypot(to.x, to.y, to.z);
    if (d < 1.2) { ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-clamp-lock-clunk.mp3", position: q, volume: 0.5, pitch: 1.4 }); ctx.destroy(me.id); return; }
    const step = Math.min(d, s.speed * RETURN * dt);
    p = { x: q.x + to.x / d * step, y: q.y + to.y / d * step, z: q.z + to.z / d * step };
  }
  me.feetPosition = p;
  me.rotation = { yaw: Math.atan2(-s.fwd.x, -s.fwd.z) * 180 / Math.PI, pitch: 0, roll: ss.roll };
}
