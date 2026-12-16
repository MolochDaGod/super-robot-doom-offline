// A pool of Acid Hurricane residue: it eats any mech standing in it, weaker than the spray, until it dries.
import { hurt, corrode } from "./lib/combat.js";
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const s = ctx.self.state, me = ctx.self.session, now = ctx.now();
  if (now < (me.next ?? 0)) return;
  me.next = now + (s.everyMs ?? 500);
  for (const e of ctx.query({ tags: ["enemy"], radius: s.radius ?? 3 })) {
    if (e.state.dead) continue;
    if (!s.burn) corrode(ctx, e.id, 0); // standing in it keeps the armour eaten; a fire patch only burns
    hurt(ctx, s.ownerId, e.id, s.damage ?? 120, { x: e.feetPosition.x, y: e.feetPosition.y + 1, z: e.feetPosition.z }, undefined, s.label ?? "ACID POOL");
  }
}
