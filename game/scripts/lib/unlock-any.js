// clearAny unlocks (creator 2026-12-04, GatoRobo): an unlock that opens on any one of several clears.
// events: what this pilot just beat, e.g. ["junk"] (the credits as JunkDog), ["arrest"], ["sun", "gato"].
import UNL from "./data/unlocks.yml";
import { clog } from "./clog.js";
export function unlockAny(ctx, p, events) {
  const st = p?.state; if (!st) return;
  for (const [k, L] of Object.entries(UNL.locked ?? {})) {
    if (!L.clearAny || st.unlocked?.[k] || !L.clearAny.some((e) => events.includes(e))) continue;
    st.unlocked = { ...(st.unlocked ?? {}), [k]: true };
    clog(ctx, L.secret ? `${p.displayName ?? "a pilot"} · SECRET UNIT UNLOCKED · ${k === "gato" ? "GATOROBO stepped out of JunkDog" : k.toUpperCase()}` : `${k.toUpperCase()} UNLOCKED`, "#ffd84a");
  }
}
