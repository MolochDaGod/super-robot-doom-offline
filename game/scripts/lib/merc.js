// MERCENARIES (creator 2026-12-09): "if they are by themselves, they can spend spoins to hire a Mercenary Ai that they choose the
// hangar mech that would accompany them" · "they can have One Free Merc, then the rest cost money" · "an option for unlocking an
// entire slot ... up to eight". Slot one is free; every slot past it is one Spoin buy, kept for good. Solo flights only.
export const MERC_MAX = 7; // creator 2026-12-09: "is it seven wingmen actually?" you plus seven, a squad of eight
export const MERC_BUY = "merc-slot";
export const MERCS = ["junk", "beetle", "real", "gate:1", "aura", "solara", "hiker", "djinn", "emp", "sun", "mimi", "gato"];
export const MERC_NAME = { junk: "JUNKDOG", beetle: "BEETLEBIRDMAN", real: "SKS ACE", "gate:1": "GATE MECH", aura: "AURA KNIGHT", solara: "SOLARA", hiker: "HIKER", djinn: "STARDUST DJINN", emp: "EMP V", sun: "SUN TITAN", mimi: "MIMI", gato: "GATOROBO" };
export const slotsOf = (st) => st?.pilotGift ? MERC_MAX : Math.max(1, Math.min(MERC_MAX, 1 + (st?.mercSlots ?? 0)));
export const mercRows = (st) => { const n = slotsOf(st), R = []; for (let i = 0; i < n; i++) R.push({ id: `merc${i}`, slot: i }); if (n < MERC_MAX) R.push({ id: "mercbuy" }); return R; };
export const nextMerc = (cur) => { const L = [null, ...MERCS], i = L.indexOf(cur ?? null); return L[(i + 1) % L.length]; };
