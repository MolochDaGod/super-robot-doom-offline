// the Arcadia recreation deck's see-through roof (creator 11-19): it reads as a night sky for a while,
// then the fake sun kicks on and it's a day on Earth, then dusk back to night. One loop on the room's clock.
// Timings are my picks: 100 s night, 15 s sunrise, 100 s day, 15 s sunset.
const NIGHT = 100, RISE = 15, DAY = 100, SET = 15, LOOP = NIGHT + RISE + DAY + SET;
const lerp = (a, b, t) => a + (b - a) * t;
const hex = (a, b, t) => { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16); return "#" + [0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), t)).toString(16).padStart(2, "0")).join(""); };
function dayness(ctx) {
  const t = (ctx.now() / 1000) % LOOP;
  if (t < NIGHT) return 0;
  if (t < NIGHT + RISE) return (t - NIGHT) / RISE;
  if (t < NIGHT + RISE + DAY) return 1;
  return 1 - (t - NIGHT - RISE - DAY) / SET;
}
export function update(ctx) {
  const d = Math.round(dayness(ctx) * 20) / 20, ss = ctx.self.session;
  if (d !== ss.d || !ss.skyBlend) {
    ss.skyBlend = true;
    ss.d = d;
    const id = ctx.self.id, o = (k) => ctx.getObject(`${id}/${k}`);
    const sky = o("space"); if (sky) sky.material = { ...sky.material, color: hex("#02040c", "#6fb4ff", d), emissive: hex("#050b22", "#8ccaff", d), emissiveIntensity: lerp(1, 1.6, d) };
    const sun = o("fakeSun"); if (sun) { sun.visible = d > 0.05; sun.material = { ...sun.material, emissiveIntensity: lerp(0.5, 6, d) }; }
    const nep = o("neptune"); if (nep) nep.visible = d < 0.6;
    const day = o("dayDome"), night = o("nightDome");
    // Only the crossfade needs two full-screen painted layers.
    if (day && night) {
      day.visible = d > 0;
      night.visible = d < 1;
    }
    if (day) day.material = { ...day.material, opacity: d, transparent: d < 1, depthWrite: d === 1 }; // the painted Earth sky fades in over the painted stars
    const sl = o("skyLight"); if (sl) sl.light = { ...sl.light, color: hex("#bcd8ff", "#fff1d6", d), intensity: lerp(16, 45, d) };
    const sw = o("skyWash"); if (sw) sw.light = { ...sw.light, color: hex("#6a9cff", "#ffe8c0", d), intensity: lerp(5, 22, d) };
  }
  const t = (ctx.now() / 1000) % LOOP, inTurn = (t >= NIGHT && t < NIGHT + RISE) || t >= NIGHT + RISE + DAY;
  ctx.sleep(inTurn ? 0.5 : 2);
}
