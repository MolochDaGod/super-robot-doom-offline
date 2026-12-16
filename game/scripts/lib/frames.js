// What a pilot's robot is right now: the frame they picked and, for Gate Robot, its mode.
import FRAMES from "./data/frames.yml";
import WEAPONS from "./data/weapons.yml";
const REAL = [1, 2, 3, 4, 5, 6].map((i) => ({ ...WEAPONS[i], slot: i }));
export function frameOf(s) { return FRAMES[s?.frame] ?? null; }
export function modeOf(s) { const F = frameOf(s); return F?.modes ? F.modes[s.mode ?? 1] ?? F.modes[1] : null; }
// Immutable equipment recipes only. Pilot health, ammo, buffs and timers never live here.
const recipes = new WeakMap();
export function current(s) {
  const F = frameOf(s); if (!F) return null;
  const mode = (F.forms && s.form && F.forms[s.form]) || (F.modes && (F.modes[s.mode ?? 1] ?? F.modes[1])) || null; // Sun Titan's tank / jet ride the mode slot (creator 2026-11-25)
  const key=mode || F, slot=(s.weapon ?? 1)-1;
  let bySlot=recipes.get(key);
  if(!bySlot){bySlot=new Map();recipes.set(key,bySlot);}
  const hit=bySlot.get(slot); if(hit) return hit;
  const M=mode || {};
  const A = M.arms ?? F.arms, arms00 = A === "real" ? REAL : (A ?? []);
  const RC = { name: "ROBOT CHANGE", kind: "formSwap", to: null, en: 0, rateMs: 700, vm: "none" };
  const arms0 = M.arms ? arms00 : M.armsDrop ? arms00.filter((w) => w.kind !== "formSwap" && !(M.dropMode === "remove" && M.armsDrop.includes(w.kind))).map((w) => M.armsDrop.includes(w.kind) ? RC : M.armsScale ? { ...w, damage: Math.round((w.damage ?? 0) * M.armsScale), name: `JET ${w.name}` } : w) : arms00; // SUN TITAN forms, getter style: the hands' slot is ROBOT CHANGE in the tank; the jet folds it away and fires the guns at the jet ratio (creator 2026-11-26)
  const arms = F.withBeetle ? arms0.map((w) => (w.withBeetle ? { ...w, ...w.withBeetle } : w)) : arms0; // HIKER ATLANTA: slot 3 is the elemental grenade launcher (creator 2026-11-26: "this weapon should be a grenade launcher")
  const recipe={ F, M, arms, melee: M.melee ?? F.melee, special: M.special ?? F.special ?? null,
    speed: (M.speed ?? F.speed ?? 1) * (arms[(s.weapon ?? 1) - 1]?.dock ?? 1), jump: (M.jump ?? F.jump ?? 1) * (arms[(s.weapon ?? 1) - 1]?.dock ? 0.5 : 1), agility: M.agility ?? F.agility ?? 1, fly: !!(M.fly ?? F.fly), dodge: M.dodge ?? F.dodge, split: M.split ?? F.split ?? null }; // a mode's own split (Gate 2's SAMURAI STEP) over the frame's (Savi 2026-11-30: it was always JET SPLIT)
  if(Number.isInteger(slot) && slot>=0 && slot<arms.length) bySlot.set(slot,recipe);
  return recipe;
}
// HALO GUARD's owner: BeetleBirdMan always, or a mode that carries its own (GATOROBO's tiger, creator 2026-12-04)
export function guardOf(s) { if (!s) return null; if (s.frame === "beetle") return FRAMES.beetle?.guard ?? null; const F = frameOf(s); return F?.modes ? ((!s.ownSel ? modeOf(s)?.arms?.[(s.weapon ?? 1) - 1]?.guard : null) ?? modeOf(s)?.guard ?? null) : null; } // an arm can carry its own guard: Lion's uzis hold the halo (creator 2026-12-09)
export { FRAMES };
