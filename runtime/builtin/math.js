// builtin/math for the offline runtime (original code): eased, rate-limited turning in degrees.
const wrap = (d) => ((d + 540) % 360 + 360) % 360 - 180;
export function stepAngle(from, target, dt, o = {}) {
  const diff = wrap(target - from);
  const sm = o.smoothing ?? 0;
  let step = sm > 0 ? diff * (1 - Math.exp(-dt / sm)) : diff;
  const max = (o.maxDegPerSec ?? 1e9) * dt;
  step = Math.max(-max, Math.min(max, step));
  return from + step;
}
export const wrapDegrees = wrap;
export function lerp(a, b, t) { return a + (b - a) * t; }
export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
