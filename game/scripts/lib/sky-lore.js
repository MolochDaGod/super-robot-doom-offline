// SKY LORE (creator 2026-12-09): the real pictures, the folklore and the beings' own lines for the voyage sky.
// All the words and numbers live in ./data/sky-lore.yml; this file only reads them. Pure: no engine imports.
import LORE from "./data/sky-lore.yml";
export { LORE };
const BODIES = LORE.bodies ?? {}, TALK = LORE.talk ?? [], CHOICES = LORE.choices ?? [];
const key = (name) => String(name ?? "").toLowerCase();
// one body's sheet (au, radiusKm, tiltDeg, scope, features, moons), or null
export function bodyOf(name) { return BODIES[key(name)] ?? null; }
// its features, each carrying its body's name; kind = "real" | "folklore" narrows
export function featuresOf(name, kind) {
  const b = bodyOf(name);
  if (!b) return [];
  return (b.features ?? []).filter((f) => !kind || f.kind === kind).map((f) => ({ ...f, body: key(name) }));
}
export function featureOf(name, id) { return featuresOf(name).find((f) => f.id === id) ?? null; }
// every line for a body (+ when, + who)
export function linesOf(body, when, who) {
  const b = key(body);
  return TALK.filter((t) => t.body === b && (!when || t.when === when) && (!who || t.who === who));
}
// one line for body + when that is not in seen (ids, or line objects), picked by ctx.random(); null when none is left
export function loreLine(ctx, body, when, seen = []) {
  const had = new Set((seen ?? []).map((s) => (s && typeof s === "object" ? s.id : s)));
  const pool = linesOf(body, when).filter((t) => !had.has(t.id));
  if (!pool.length) return null;
  const r = typeof ctx?.random === "function" ? ctx.random() : 0;
  return pool[Math.min(pool.length - 1, Math.max(0, Math.floor(r * pool.length)))];
}
// the dialogue decisions of a body (all), and the first one
export function choicesFor(body) { return CHOICES.filter((c) => c.body === key(body)); }
export function choiceFor(body) { return choicesFor(body)[0] ?? null; }
// count an ending's picked tags: tallyTags(["listen","laugh","listen"]) → { listen: 2, answer: 0, refuse: 0, laugh: 1, top: "listen" }
export function tallyTags(tags = []) {
  const out = { listen: 0, answer: 0, refuse: 0, laugh: 0 };
  for (const t of tags) if (t in out) out[t] += 1;
  let top = null;
  for (const k of Object.keys(out)) if (out[k] > 0 && (top === null || out[k] > out[top])) top = k;
  return { ...out, top };
}
// a record from the shelf (the documents the signal lines wink at)
export function recordOf(id) { return (LORE.records ?? []).find((r) => r.id === id) ?? null; }
