// MIMI's mini mechs (creator 2026-11-17): three little dragonfly mechs fly out, hover by Mimi and shoot the nearest mech,
// each a tiny version of its own attack (gun, laser, missile). They pull aggro: a mech near one may turn on it instead.
// state: { ownerId, slot 0..2, kind "gun"|"laser"|"missile", hp, born, life }. numbers in frames.yml mimi.drones, my picks
import { raycast } from "./lib/ray.js";
import { rotationFromDirection } from "builtin/vec3";
import { hurt } from "./lib/combat.js";
import { FRAMES } from "./lib/frames.js";
import { BOOM, SPARKS } from "./lib/fxprogs.js";
const D = () => FRAMES.mimi.drones;
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const me = ctx.self, s = me.state, K = D(), now = ctx.now(), p = me.feetPosition;
  const owner = ctx.getObject(s.ownerId);
  if (!owner || owner.state?.frame !== "mimi" || owner.state?.dead || (s.hp ?? 0) <= 0 || now - s.born > K.lifeMs) return pop(ctx, s.hp <= 0);
  // hover in a ring above and behind the pilot, bobbing
  const o = owner.feetPosition, a = s.slot * 2.094 + now / 2400, bob = Math.sin(now / 380 + s.slot) * 0.35;
  const goal = { x: o.x + Math.cos(a) * K.ring, y: o.y + K.hover + bob, z: o.z + Math.sin(a) * K.ring };
  const k = Math.min(1, dt * 4);
  me.feetPosition = { x: p.x + (goal.x - p.x) * k, y: p.y + (goal.y - p.y) * k, z: p.z + (goal.z - p.z) * k };
  // nearest live mech in reach
  let t = null;
  for (const e of ctx.query({ tags: ["enemy"], center: p, radius: K.range })) { if (e.id !== s.ownerId && !e.state?.dead && (e.state?.hp ?? 1) > 0) { t = e; break; } }
  if (!t) return;
  const eh = t.state?.size ? 2.5 : 2, aim = { x: t.feetPosition.x, y: t.feetPosition.y + eh, z: t.feetPosition.z };
  const v = { x: aim.x - p.x, y: aim.y - p.y, z: aim.z - p.z }, l = Math.hypot(v.x, v.y, v.z) || 1, dir = { x: v.x / l, y: v.y / l, z: v.z / l };
  me.rotation = rotationFromDirection({ x: dir.x, y: 0, z: dir.z });
  // aggro: now and then a mech close to it turns on this little one
  if (now >= (s.nextTaunt ?? 0)) {
    s.nextTaunt = now + K.tauntMs;
    for (const e of ctx.query({ tags: ["enemy"], center: p, radius: K.tauntRadius })) {
      const es = e.state; if (es?.dead || now < (es.aggroUntil ?? 0)) continue;
      if (ctx.random() < K.tauntChance) { es.aggroOn = me.id; es.aggroUntil = now + K.aggroMs; ctx.emit("damageNumber", { position: { ...e.feetPosition, y: e.feetPosition.y + 4 }, text: "!", color: "#ff8ad8" }); }
    }
  }
  const W = K.kinds[s.kind];
  if (now < (s.nextShot ?? 0)) return;
  s.nextShot = now + W.rateMs;
  const from = { x: p.x + dir.x * 0.5, y: p.y + 0.3, z: p.z + dir.z * 0.5 };
  if (s.kind === "missile") {
    ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: from, rotation: rotationFromDirection(dir), scale: 0.5,
      children: [
        { feetPosition: { x: 0, y: -0.13, z: -0.45 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.13, radiusBottom: 0.13, height: 0.9, radialSegments: 10 }, material: { color: "#e8e2d0", metalness: 0.5 } },
        { feetPosition: { x: 0, y: -0.13, z: -0.45 }, primitive: { kind: "sphere", radius: 0.13, widthSegments: 10, heightSegments: 6 }, material: { color: "#ff6ab8" } }],
      behavior: "scripts/rocket-punch.js", state: { name: W.name, vel: { x: dir.x * 40, y: dir.y * 40, z: dir.z * 40 }, ownerId: s.ownerId, damage: W.damage, splash: W.splash, homing: t.id, turn: 6 } });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-missile-launch-whoosh-short.mp3", position: from, volume: 0.3, pitch: 1.7 });
    return;
  }
  const hit = raycast(ctx, from, dir, { distance: K.range, ignoreEntities: [me.id, s.ownerId], excludeTags: ["minimech", "projectile"] });
  const end = hit ? hit.position : { x: from.x + dir.x * K.range, y: from.y + dir.y * K.range, z: from.z + dir.z * K.range };
  const ht = hit?.id ? ctx.getObject(hit.id) : null;
  if (ht?.tags?.includes("enemy")) hurt(ctx, s.ownerId, ht.id, W.damage, hit.position, true, `${W.name}[mini mech]`);
  if (hit) ctx.emit("fx", { position: hit.position, script: SPARKS, params: W.spark });
  tracer(ctx, from, end, W);
  ctx.emit("playSound", { clip: W.sound, position: from, volume: 0.25, pitch: W.pitch ?? 1.6 });
}
function tracer(ctx, a, b, W) {
  const v = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(v.x, v.y, v.z) || 1;
  ctx.spawn({ lifetime: W.life ?? 0.06, physics: "none", castShadow: false, pivot: "center",
    feetPosition: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, rotation: rotationFromDirection({ x: v.x / l, y: v.y / l, z: v.z / l }),
    primitive: { kind: "box", width: W.width, height: W.width, depth: l }, material: { color: W.color, emissive: W.color, emissiveIntensity: 6 } });
}
function pop(ctx, shot) {
  const p = ctx.self.feetPosition;
  ctx.emit("fx", { position: p, script: shot ? BOOM : SPARKS, params: shot ? undefined : { r: 3, g: 1, b: 2.4 } });
  if (shot) ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: p, volume: 0.35, pitch: 1.8 });
  ctx.destroy(ctx.self.id);
}
// a mini mech from the sheet: a stick body, a pink box belly, a red head with a pink halo, a pointed tail, four thin wings
export function body(slot, kind) {
  const grey = { color: "#8d8f96", metalness: 0.7, roughness: 0.4 }, wing = { color: "#c9d2dc", metalness: 0.4, roughness: 0.3, transparent: true, opacity: 0.75 };
  const tip = kind === "gun" ? { primitive: { kind: "cylinder", radiusTop: 0.04, radiusBottom: 0.04, height: 0.5 }, rotation: { pitch: 90 }, material: { color: "#222" } }
    : kind === "laser" ? { primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#ff4fb4", emissive: "#ff4fb4", emissiveIntensity: 4 } }
    : { primitive: { kind: "box", width: 0.2, height: 0.12, depth: 0.3 }, material: { color: "#e8e2d0" } };
  return [
    { id: "core", feetPosition: { x: 0, y: -0.5, z: 0 }, primitive: { kind: "capsule", radius: 0.07, halfHeight: 0.35 }, material: grey },
    { id: "belly", feetPosition: { x: 0, y: -0.55, z: 0 }, primitive: { kind: "box", width: 0.32, height: 0.42, depth: 0.22 }, material: { color: "#e8a6bf", roughness: 0.6 } },
    { id: "tail", feetPosition: { x: 0, y: -0.95, z: 0 }, rotation: { pitch: 180 }, primitive: { kind: "cone", radius: 0.1, height: 0.4, radialSegments: 6 }, material: grey },
    { id: "head", feetPosition: { x: 0, y: 0.25, z: 0 }, primitive: { kind: "sphere", radius: 0.16 }, material: { color: "#e2452a", emissive: "#ff5a2a", emissiveIntensity: 0.6 } },
    { id: "halo", feetPosition: { x: 0, y: 0.4, z: 0 }, primitive: { kind: "torus", radius: 0.24, tube: 0.025 }, rotation: { pitch: 90 }, material: { color: "#ff9ad0", emissive: "#ff8ad8", emissiveIntensity: 3 } },
    ...[[1, 18], [1, -14], [-1, 18], [-1, -14]].map(([sd, r], i) => ({ id: "w" + i, feetPosition: { x: sd * 0.45, y: 0.12, z: r < 0 ? 0.08 : -0.02 }, rotation: { roll: sd * r, yaw: r < 0 ? sd * 20 : 0 }, primitive: { kind: "box", width: 0.9, height: 0.02, depth: 0.12 }, material: wing })),
    { id: "gun", feetPosition: { x: 0, y: -0.25, z: -0.2 }, ...tip },
  ];
}
