// Spec helpers for the offline runtime: colours (oklch and CSS), rotations, positions, deep merges.
// Original code for this port; it follows the field shapes the game's tree uses.
import * as THREE from "three";

export const DEG = Math.PI / 180;

// ---- colours --------------------------------------------------------------------------------
const named = new THREE.Color();
function oklchToLinear(L, C, h) {
  const hr = h * DEG, a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}
const colorCache = new Map();
// returns { r, g, b } in LINEAR working space (three's ColorManagement), and alpha
export function parseColor(input, fallback = "#ffffff") {
  if (input == null || input === "") input = fallback;
  if (typeof input === "number") { const c = new THREE.Color(input); return { r: c.r, g: c.g, b: c.b, a: 1 }; }
  if (Array.isArray(input)) return { r: +input[0] || 0, g: +input[1] || 0, b: +input[2] || 0, a: input[3] ?? 1 };
  if (typeof input === "object") { if ("r" in input) return { r: input.r, g: input.g, b: input.b, a: input.a ?? 1 }; return parseColor(fallback); }
  const key = String(input).trim();
  const hit = colorCache.get(key); if (hit) return hit;
  let out;
  const m = key.match(/^oklch\(\s*([\d.+-]+)(%?)\s+([\d.+-]+)\s+([\d.+-]+)(?:deg)?\s*(?:\/\s*([\d.]+)(%?))?\s*\)$/i);
  if (m) {
    let L = parseFloat(m[1]); if (m[2] === "%") L /= 100;
    const [r, g, b] = oklchToLinear(L, parseFloat(m[3]), parseFloat(m[4]));
    let a = m[5] != null ? parseFloat(m[5]) : 1; if (m[6] === "%") a /= 100;
    out = { r: Math.max(0, r), g: Math.max(0, g), b: Math.max(0, b), a };
  } else {
    const rgba = key.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i);
    if (rgba) {
      named.setRGB(+rgba[1] / 255, +rgba[2] / 255, +rgba[3] / 255, THREE.SRGBColorSpace);
      let a = rgba[4] != null ? parseFloat(rgba[4]) : 1; if (String(rgba[4]).endsWith("%")) a /= 100;
      out = { r: named.r, g: named.g, b: named.b, a };
    } else {
      let hex = key;
      let a = 1;
      if (/^#[0-9a-f]{8}$/i.test(hex)) { a = parseInt(hex.slice(7, 9), 16) / 255; hex = hex.slice(0, 7); }
      else if (/^#[0-9a-f]{4}$/i.test(hex)) { a = parseInt(hex[4] + hex[4], 16) / 255; hex = hex.slice(0, 4); }
      try { named.setStyle(hex, THREE.SRGBColorSpace); } catch { named.set(0xffffff); }
      out = { r: named.r, g: named.g, b: named.b, a };
    }
  }
  if (colorCache.size > 5000) colorCache.clear();
  colorCache.set(key, out);
  return out;
}
export function toColor(input, fallback) { const c = parseColor(input, fallback); return new THREE.Color(c.r, c.g, c.b); }
export function cssColor(input, fallback) { const c = toColor(input, fallback); return "#" + c.getHexString(THREE.SRGBColorSpace); }

// ---- rotation ---------------------------------------------------------------------------------
const e = new THREE.Euler(0, 0, 0, "YXZ");
// a RotationSpec (degrees number = yaw | {yaw,pitch,roll} | {x,y,z,w} | {lookAt}) onto a quaternion
export function rotationToQuat(spec, out = new THREE.Quaternion(), from = null) {
  if (spec == null) return out.identity();
  if (typeof spec === "number") { e.set(0, spec * DEG, 0, "YXZ"); return out.setFromEuler(e); }
  if (typeof spec === "object") {
    if ("w" in spec && "x" in spec) return out.set(+spec.x || 0, +spec.y || 0, +spec.z || 0, spec.w ?? 1).normalize();
    if (spec.lookAt && from) {
      const t = spec.lookAt, dx = (t.x ?? 0) - from.x, dy = (t.y ?? from.y) - from.y, dz = (t.z ?? 0) - from.z;
      const inc = spec.include || ["yaw", "pitch"];
      const yaw = Math.atan2(-dx, -dz), pitch = inc.includes("pitch") ? Math.atan2(dy, Math.hypot(dx, dz)) : 0;
      e.set(pitch, inc.includes("yaw") ? yaw : 0, 0, "YXZ"); return out.setFromEuler(e);
    }
    e.set((+spec.pitch || 0) * DEG, (+spec.yaw || 0) * DEG, (+spec.roll || 0) * DEG, "YXZ");
    return out.setFromEuler(e);
  }
  return out.identity();
}
export function quatToRotation(q) {
  e.setFromQuaternion(q, "YXZ");
  return { yaw: e.y / DEG, pitch: e.x / DEG, roll: e.z / DEG };
}

// ---- positions --------------------------------------------------------------------------------
export function vec(p, fb = { x: 0, y: 0, z: 0 }) {
  if (!p) return { x: fb.x, y: fb.y, z: fb.z };
  if (Array.isArray(p)) return { x: +p[0] || 0, y: +p[1] || 0, z: +p[2] || 0 };
  const y = typeof p.y === "object" && p.y ? (p.y.terrain ?? 0) : p.y;
  return { x: +p.x || 0, y: +y || 0, z: +p.z || 0 };
}
export const finite = (v, fb = 0) => (typeof v === "number" && isFinite(v) ? v : fb);

// ---- objects ----------------------------------------------------------------------------------
export function isPlain(o) { return o !== null && typeof o === "object" && !Array.isArray(o) && Object.getPrototypeOf(o) === Object.prototype; }
export function deepMerge(base, over) {
  if (!isPlain(base) || !isPlain(over)) return over === undefined ? clone(base) : clone(over);
  const out = clone(base);
  for (const k of Object.keys(over)) out[k] = isPlain(out[k]) && isPlain(over[k]) ? deepMerge(out[k], over[k]) : clone(over[k]);
  return out;
}
export function clone(v) {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(clone);
  if (!isPlain(v)) return v;
  const o = {}; for (const k of Object.keys(v)) o[k] = clone(v[k]); return o;
}
// tree paths: "scripts/x.js", "./scripts/x.js", "/scripts/x.js" -> "scripts/x.js"
export function treePath(p) { return String(p || "").replace(/\\/g, "/").replace(/^\.\//, "").replace(/^\/+/, ""); }
