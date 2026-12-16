// PLUTO TOWNSFOLK on foot (creator 2026-12-07: "on foot people should look like ants unless you are a Small category or Real Robot"):
// a knot of 0.45 m people beside their parked work suits; the whole knot mills round slowly, one tween, nothing per tick.
import { animate } from "builtin/tween";
export function onSpawn(ctx) {
  animate(ctx, ctx.self, { "rotation.yaw": "+=360" }, { duration: 30 + (ctx.self.state?.seed ?? 0) * 20, easing: "linear", loop: true });
}
