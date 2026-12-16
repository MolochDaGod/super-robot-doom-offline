// A hangar buy lands: the flash, the chime and a log line at the buyer's screen. The platform keeps the record.
import { clog } from "../lib/clog.js";
const NAMES = { "route-pass": "SIDE ROUTE PASS · every moon run and derelict is open", "merc-slot": "MERC SLOT OPEN · pick its mech on the difficulty screen", "arena-pass": "ARENA PASS · every battlefield is open", "story-mode": "STORY MODE OPEN · thank you, pilot. pick STORY on the menu", "unlock-beetle": "BEETLEBIRDMAN UNLOCKED", "unlock-aura": "AURA KNIGHT UNLOCKED", "unlock-sun": "SUN TITAN UNLOCKED", "unlock-gato": "GATOROBO UNLOCKED · the secret unit steps out of JunkDog", "paint-garage": "PAINT GARAGE OPEN · pick a mech, pick a part, pick a colour" };
export function onPurchase(ctx, buyer) {
  if (ctx.purchase?.buyableId === "story-mode" && buyer.state) buyer.state.storyGate = null;
  const id = ctx.purchase?.buyableId, p = buyer.feetPosition;
  if (id === "arena-pass" && buyer.state) buyer.state.arenaGate = null;
  if (id === "merc-slot" && buyer.state) buyer.state.mercSlots = Math.min(6, (buyer.state.mercSlots ?? 0) + 1); // a slot past the free one (creator 2026-12-09)
  clog(ctx, id === "commander-tip-jar" ? `${buyer.displayName ?? "a pilot"} tipped the Commander · thank you, pilot!` : NAMES[id] ?? "purchase complete", "#ffd84a");
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-mech-boot-up-power-on.mp3", position: p, volume: 0.9 });
  ctx.emit("screenFlash", { color: "#ffd84a", duration: 0.3, intensity: 0.35 }, { audience: { player: buyer.id } });
}
