// a fired Getter drill, stuck in the ice: its pilot walks into it to pull it back on
import { clog } from "./lib/clog.js";
export function onTriggerEnter(ctx, other) {
  const s = ctx.self.state; if (s.taken || other.id !== s.ownerId || other.state.dead) return;
  s.taken = true; other.state.drillOut = null;
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", position: ctx.self.feetPosition, volume: 0.8 });
  ctx.emit("damageNumber", { position: { ...ctx.self.feetPosition, y: ctx.self.feetPosition.y + 2 }, text: "DRILL RECOVERED", color: "#ff7a3a" });
  clog(ctx, "DRILL RECOVERED", "#ff7a3a", other.id);
  ctx.destroy(ctx.self.id);
}
