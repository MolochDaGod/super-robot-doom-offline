import { raycast } from "builtin/physics";
// SAVI'S TEST AIMBOT (dev only): hung on a tester's body by run_script, never on a player.
// A hitscan gunner 25 m off at accuracy 200: no spread, the ray is cast from the gun to the body's chest and lands
// on whatever it meets first (creator 2026-11-30: "200 accuracy", "use a hit scan weapon"). A blocked ray is a miss.
// damage 280 a shot (my pick: a shoulder missile's hit), about 3 shots a second (my pick)
const DMG = 280, EVERY = 330;
export function update(ctx) {
  const me = ctx.self, s = me.state, now = ctx.now(); if (s.dead || !s.frame) return;
  const se = me.session; if (now - (se.abAt ?? 0) < EVERY) return; se.abAt = now;
  const p = me.feetPosition, from = { x: p.x + 18, y: p.y + 6, z: p.z + 18 }, aim = { x: p.x, y: p.y + 2, z: p.z };
  const dx = aim.x - from.x, dy = aim.y - from.y, dz = aim.z - from.z, len = Math.hypot(dx, dy, dz);
  const hit = raycast(ctx, from, { x: dx / len, y: dy / len, z: dz / len }, { distance: len + 4, ignoreSelf: false });
  const landed = !hit || hit.id === me.id || String(hit.id ?? "").startsWith(me.id) || (hit.distance >= len - 1.2 && hit.position.y > p.y + 0.6); // reached the chest: nothing in between, and not the ground at its feet (Savi 11-30: a terrain hit near the end was counted before)
  const to = hit ? hit.position : aim, L = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  ctx.spawn({ lifetime: 0.08, physics: "none", castShadow: false, pivot: "center", feetPosition: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2, z: (from.z + to.z) / 2 },
    rotation: { lookAt: to, include: ["yaw", "pitch"] }, primitive: { kind: "box", width: 0.12, height: 0.12, depth: L }, material: { color: "oklch(0.8 0.2 30)", emissive: "oklch(0.8 0.2 30)", emissiveIntensity: 3 } });
  s.abShots = (s.abShots ?? 0) + 1;
  if (landed) { s.hp -= DMG; s.abHits = (s.abHits ?? 0) + 1; } else { s.abMiss = (s.abMiss ?? 0) + 1; s.abLast = hit ? String(hit.id) + "@" + Math.round(hit.distance) : "none"; }
}
