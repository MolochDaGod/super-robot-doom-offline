// ARENA LOCKS (creator 2026-12-09): "have the extra routes cost money to unlock early, but let them know through effort they can just
// unlock those by beating the game stretches that contain them ... or would probabilistically contain them so they're not reloading the game".
// A battlefield opens for good once a pilot clears a leg of the voyage that could have rolled it; the arena pass opens every one early.
import AR from "./data/arcade.yml";
const LEGS = []; for (const P of [...(AR.route ?? []), ...(AR.bonus ?? [])]) for (let i = 0; i < P.stages.length; i++) LEGS.push({ planet: P.planet, last: i === P.stages.length - 1 });
const MAIN = new Set((AR.route ?? []).map((P) => P.planet)), BONUS = new Set((AR.bonus ?? []).map((P) => P.planet));
export const GATE = AR.arena?.gate ?? {};
// every leg this pilot has cleared, from the record the clears keep plus any checkpoint already past it
export function legsOf(st = {}) {
  const L = { ...(st.legs ?? {}) };
  if ((st.clears?.arcade ?? 0) > 0 || (st.clears?.story ?? 0) > 0) for (const p of MAIN) L[p] = 1;
  if ((st.clears?.bonus ?? 0) > 0) for (const p of BONUS) L[p] = 1;
  for (const v of [st.arcadeSave, st.storySave, st.arcSave, ...(st.storySlots ?? [])]) { const n = v?.idx ?? 0; for (let i = 0; i < Math.min(n, LEGS.length); i++) if (LEGS[i].last) L[LEGS[i].planet] = 1; }
  return L;
}
// what the stage needs: a planet leg ("mars"), "any" leg, or nothing (always open)
export function needOf(id) { return GATE.needs?.[id] ?? null; }
export function arenaOpen(st, id, dev = false) {
  const need = needOf(id); if (!need || dev || st?.pilotGift) return true;
  if (GATE.buy && st?.purchases?.[GATE.buy]) return true;
  const L = legsOf(st); return need === "any" ? Object.keys(L).length > 0 : !!L[need];
}
export function needText(id) { const n = needOf(id); if (!n) return ""; return n === "any" ? "clear any planet leg of Arcade or Story" : `clear the ${n.toUpperCase()} leg of Arcade or Story`; }
