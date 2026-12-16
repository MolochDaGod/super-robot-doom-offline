import { current } from "./lib/frames.js";
// Repair kit (+1500 HP), E-pack (+80 EN) or ammo crate (reloads C4 to 3), dropped by fallen mechs.
import RULES from "./lib/data/rules.yml";
import { animate } from "builtin/tween";
import { clog } from "./lib/clog.js";
export function onSpawn(ctx) { animate(ctx, ctx.self, { "rotation.yaw": [0, 360] }, { duration: 3, loop: true, easing: "linear" }); }
export function onTriggerEnter(ctx, other) {
  if (!other.tags?.includes("player") || other.state.dead || ctx.self.state.taken) return;
  ctx.self.state.taken = true;
  const P = RULES.player;
  if (ctx.self.state.kind === "ammo") { other.state.c4Ammo = 3; other.state.mags = null; /* gold magazines full (creator 2026-12-09) */ if (other.state.frame === "gato" && other.state.nextRezAt) { other.state.nextRezAt = 0; other.state.rezWait = true; } /* GATOROBO: ammo readies her KHELDIAN REZ (creator 2026-12-09) */ { const A = current(other.state)?.arms ?? []; other.state.rounds = A.find((a) => a.rounds)?.rounds ?? 300; other.state.shells = A.find((a) => a.shells)?.shells ?? 40; other.state.knuckles = A.find((a) => a.knuckles)?.knuckles ?? 0; other.state.volAmmo = Object.fromEntries(Object.entries(current(other.state)?.F?.volleys ?? {}).map(([k, v]) => [k, v.ammo])); } other.state.coins = 160; other.state.arrows = 20; ctx.emit("damageNumber", { position: ctx.self.feetPosition, text: "AMMO RELOAD", color: "#ff9a30" }); clog(ctx, `picked up: ${"AMMO RELOAD · C4 x3 · VULCAN 300"}`, "#ff9a30", other.id); }
  else if (ctx.self.state.kind === "repair") { other.state.hp = Math.min(other.state.maxHp ?? P.hp, other.state.hp + 1500); ctx.emit("damageNumber", { position: ctx.self.feetPosition, text: "+1500 HP", color: "#3cff7a" }); clog(ctx, `picked up: ${"+1500 HP"}`, "#3cff7a", other.id); }
  else { other.state.en = Math.min(other.state.maxEn ?? P.en, other.state.en + 80); ctx.emit("damageNumber", { position: ctx.self.feetPosition, text: "+80 EN", color: "#4ab0ff" }); clog(ctx, `picked up: ${"+80 EN"}`, "#4ab0ff", other.id); }
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-pickup-power-chime.mp3", position: ctx.self.feetPosition, volume: 0.7 });
  ctx.destroy(ctx.self.id);
}
