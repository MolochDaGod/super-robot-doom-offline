// One mech's stats at its rolled size: k scales body, reach, hp and damage (creator 2026-11-16).
const cache = new Map();
const dm = (o, k, keys) => o ? { ...o, ...Object.fromEntries(keys.filter((x) => o[x] != null).map((x) => [x, o[x] * k])) } : o;
export function sized(E, k) {
  if (!E || !k || k === 1) return E;
  const key = E.name + k; let S = cache.get(key);
  if (!S) {
    S = { ...E, height: E.height * k, width: E.width * k, radius: E.radius * k, reach: (E.reach ?? 0) * k,
      hp: Math.round(E.hp * k), damage: Math.round(E.damage * k), blast: Math.round((E.blast ?? 0) * k), blastRadius: (E.blastRadius ?? 0) * Math.sqrt(k), score: Math.round((E.score ?? 0) * k),
      close: dm(E.close, k, ["reach", "damage"]), pounce: dm(E.pounce, k, ["damage", "range", "radius"]), spit: dm(E.spit, k, ["damage", "size"]), tangle: dm(E.tangle, k, ["damage"]) };
    for (const m of ["close", "pounce", "spit", "tangle"]) if (S[m]?.damage) S[m].damage = Math.round(S[m].damage);
    cache.set(key, S);
  }
  return S;
}
export function rollSize(ctx, E) {
  if (!E.sizes) return 1;
  let r = ctx.random() * E.sizes.reduce((a, s) => a + s.weight, 0);
  for (const s of E.sizes) { if ((r -= s.weight) < 0) return s.height / E.height; }
  return 1;
}

// a T.h.R.E.A.T. ace (creator 2026-11-21): a tier from rules.yml aces, tougher, quicker on the trigger, worth more
import RULES from "./data/rules.yml";
const acache = new Map();
export function aced(E, tier) {
  const T = tier && RULES.aces?.tiers?.[tier - 1]; if (!E || !T) return E;
  const key = E.name + E.height + "|" + tier; let S = acache.get(key);
  if (!S) {
    const m = T.mul, q = 1 + 0.06 * tier;
    S = { ...E, name: `${T.name} ACE ${E.name.replace(/^THREAT /, "")}`, ace: tier, aceColor: T.color, hp: Math.round(E.hp * m), damage: Math.round(E.damage * m), speed: E.speed * q, cooldownMs: Math.round(E.cooldownMs / q), score: Math.round((E.score ?? 0) * m * 1.5),
      close: dm(E.close, m, ["damage"]), pounce: dm(E.pounce, m, ["damage"]), spit: dm(E.spit, m, ["damage"]), tangle: dm(E.tangle, m, ["damage"]) };
    for (const k of ["close", "pounce", "spit", "tangle"]) if (S[k]?.damage) S[k].damage = Math.round(S[k].damage);
    acache.set(key, S);
  }
  return S;
}
export function rollAce(ctx, wave, waves, mul = 1) { // mul: ACE/EXTREME difficulty multiplies the ace chance
  const A = RULES.aces; if (!A) return 0;
  const f = Math.min(1, Math.max(0, (wave - 1) / Math.max(1, waves - 1))), chance = Math.min(0.85, (A.chance[0] + (A.chance[1] - A.chance[0]) * f) * mul);
  if (ctx.random() >= chance) return 0;
  const n = A.tiers.length, r = Math.pow(ctx.random(), 2.2 - 1.2 * f); // the low tiers are common; the rose ace is rare and comes late
  return 1 + Math.min(n - 1, Math.floor(r * n));
}
