// builtin/tween for the offline runtime (original code): eased writes to an object's fields over time.
const E = () => globalThis.SRD;
const EASE = {
  linear: (t) => t,
  easeInQuad: (t) => t * t, easeOutQuad: (t) => t * (2 - t), easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeInCubic: (t) => t * t * t, easeOutCubic: (t) => 1 - Math.pow(1 - t, 3), easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeInSine: (t) => 1 - Math.cos((t * Math.PI) / 2), easeOutSine: (t) => Math.sin((t * Math.PI) / 2), easeInOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  easeOutBack: (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
  easeOutElastic: (t) => (t === 0 || t === 1 ? t : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  easeOutBounce: (t) => { const n1 = 7.5625, d1 = 2.75; if (t < 1 / d1) return n1 * t * t; if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75; if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375; return n1 * (t -= 2.625 / d1) * t + 0.984375; },
};
function getPath(o, path) { let v = o; for (const k of path) { if (v == null) return undefined; v = v[k]; } return v; }
function setPath(h, path, val) {
  if (path.length === 1) { h[path[0]] = val; return; }
  const head = path[0];
  const top = h[head];
  if (top == null) return;
  // writes through the object's live views (sprite.material.params.x reaches the shader)
  let o = top; for (let i = 1; i < path.length - 1; i++) { if (o[path[i]] == null) return; o = o[path[i]]; }
  if (typeof top === "object" && (head === "feetPosition" || head === "rotation" || head === "scale" || head === "velocity")) { const c = { ...top }; let q = c; for (let i = 1; i < path.length - 1; i++) { q[path[i]] = { ...q[path[i]] }; q = q[path[i]]; } q[path[path.length - 1]] = val; h[head] = c; return; }
  o[path[path.length - 1]] = val;
}
export function animate(ctx, target, props, opts = {}) {
  const e = E(); if (!e) return null;
  const ent = e.getEntity(typeof target === "string" ? target : target?.id);
  if (!ent) return null;
  const h = ent.handle;
  const tracks = [];
  for (const [k, v] of Object.entries(props || {})) {
    const path = k.split(".");
    const cur = getPath(h, path);
    if (Array.isArray(v)) { tracks.push({ path, keys: v }); continue; }
    if (v && typeof v === "object") { for (const [kk, vv] of Object.entries(v)) { const p2 = [...path, kk]; const c2 = getPath(h, p2); tracks.push({ path: p2, keys: [typeof c2 === "number" ? c2 : 0, rel(c2, vv)] }); } continue; }
    tracks.push({ path, keys: [typeof cur === "number" ? cur : 0, rel(cur, v)] });
  }
  const tw = { ent, tracks, t0: e.clock + (opts.delay ?? 0) * 1000, dur: Math.max(0.001, opts.duration ?? 0.3) * 1000, ease: EASE[opts.easing] || EASE.easeOutQuad, loop: !!opts.loop, alt: opts.direction === "alternate", id: `tw${++e.timerSeq}` };
  // a new tween on the same field takes it over
  for (const o of e.tweens) if (o.ent === ent && o.tracks.some((a) => tracks.some((b) => a.path.join(".") === b.path.join(".")))) e.tweens.delete(o);
  e.tweens.add(tw);
  return tw.id;
}
function rel(cur, v) { if (typeof v === "string") { const m = v.match(/^([+-])=(.+)$/); if (m) return (typeof cur === "number" ? cur : 0) + (m[1] === "+" ? 1 : -1) * +m[2]; return +v || 0; } return v; }
export function stepTweens(e) {
  for (const tw of e.tweens) {
    if (tw.ent.destroyed) { e.tweens.delete(tw); continue; }
    let k = (e.clock - tw.t0) / tw.dur;
    if (k < 0) continue;
    let done = false;
    if (tw.loop) { const n = Math.floor(k); k = k - n; if (tw.alt && n % 2) k = 1 - k; }
    else if (k >= 1) { k = 1; done = true; }
    const f = tw.ease(k);
    for (const t of tw.tracks) {
      const K = t.keys, seg = f * (K.length - 1), i = Math.min(K.length - 2, Math.max(0, Math.floor(seg))), u = seg - i;
      const a = K[i], b = K[i + 1] ?? a;
      let v;
      if (typeof a === "number" && typeof b === "number") v = a + (b - a) * u;
      else if (a && b && typeof a === "object") { v = {}; for (const kk of Object.keys(b)) v[kk] = (a[kk] ?? 0) + ((b[kk] ?? 0) - (a[kk] ?? 0)) * u; }
      else v = u < 0.5 ? a : b;
      try { setPath(tw.ent.handle, t.path, v); } catch {}
    }
    if (done) e.tweens.delete(tw);
  }
}
export function cancel(id) { const e = E(); for (const t of e.tweens) if (t.id === id) e.tweens.delete(t); }
