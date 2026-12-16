// A Martian grazer (creator 2026-11-23: terraformed Mars has flora and fauna): wanders its patch, stops to graze.
import { animate } from "builtin/tween";
export function onSpawn(ctx) { ctx.after(1 + ctx.random() * 3, "wander"); }
export function wander(ctx) {
  const h = ctx.self.state.home, a = ctx.random() * 6.283, r = 3 + ctx.random() * 10, to = { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r };
  const f = ctx.self.feetPosition, d = Math.hypot(to.x - f.x, to.z - f.z), t = Math.max(1.5, d / 1.6);
  ctx.self.rotation = { lookAt: { x: to.x, y: f.y, z: to.z } };
  animate(ctx, ctx.self, { "feetPosition.x": to.x, "feetPosition.z": to.z }, { duration: t, easing: "easeInOutSine" });
  ctx.after(t + 2 + ctx.random() * 5, "wander");
}
