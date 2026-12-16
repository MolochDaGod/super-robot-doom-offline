// a floating water globe on the Arcadia's recreation deck: drifts up and down, slow, on the room's clock
import { animate } from "builtin/tween";
export function onSpawn(ctx) {
  const a = ctx.self.state.amp ?? 0.35, d = ctx.self.state.period ?? 3.2;
  animate(ctx, ctx.self, { "feetPosition.y": `+=${a}` }, { duration: d, easing: "easeInOutSine", direction: "alternate", loop: true, delay: ctx.random() * d });
}
