// Super Robot DOOM · offline runtime: ORIGINAL stand-ins for Spawn library assets.
// Spawn's own library (cdn/texture-*, cdn/sfx-*, cdn/music-*, cdn/model-*, cdn/clip-*, moodboard sprites) is not covered by the
// creator's permission, so none of it ships. Each name the game asks for is answered here by something made in code:
// textures painted from noise, sounds and music synthesized from the words in their names. CREDITS.md lists every swap.

// ------------------------------------------------------------------ is a name Spawn's library (not the creator's upload)?
export function isLibrary(name) {
  const n = String(name || "").replace(/^\/+/, "").replace(/^cdn\//, "");
  if (!n) return false;
  if (/^value\.[0-9a-f]{64}\./.test(n)) return false;
  return true;
}

// ------------------------------------------------------------------ seeded noise
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function valueNoise(W, H, cell, r) {
  const gw = Math.ceil(W / cell) + 1, gh = Math.ceil(H / cell) + 1, g = new Float32Array(gw * gh);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx) % (gw - 1), y0 = Math.floor(fy) % (gh - 1), tx = fx - Math.floor(fx), ty = fy - Math.floor(fy);
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const x1 = (x0 + 1) % (gw - 1), y1 = (y0 + 1) % (gh - 1);
    const a = g[y0 * gw + x0], b = g[y0 * gw + x1], c = g[y1 * gw + x0], d = g[y1 * gw + x1];
    out[y * W + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}
function fbm(W, H, r, cells = [64, 32, 16, 8, 4]) {
  const out = new Float32Array(W * H); let tot = 0, amp = 1;
  for (const c of cells) { const n = valueNoise(W, H, c, r); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= 0.55; }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

// ------------------------------------------------------------------ textures
const PALETTE = [
  [/snow|frost|ice/, [226, 234, 242], 0.18],
  [/sand|regolith|lunar/, [196, 186, 160], 0.22],
  [/gravel|pebble|dirt/, [128, 116, 98], 0.35],
  [/rock|granite|stone|graystone|cliff/, [120, 120, 124], 0.4],
  [/grass|meadow/, [86, 128, 60], 0.3],
  [/bark|oak|wood|plank/, [118, 84, 56], 0.35],
  [/cork|cardboard/, [176, 136, 92], 0.3],
  [/metal|deck|rivet|panel/, [128, 132, 140], 0.2],
  [/concrete|linoleum|tile|paving/, [168, 166, 160], 0.2],
  [/skyscraper|facade/, [30, 34, 46], 0.15],
];
const texCanvases = new Map();
export function textureCanvas(name) {
  const key = String(name);
  let c = texCanvases.get(key);
  if (c) return c;
  const n = key.toLowerCase();
  if (/sprite-fox/.test(n)) return (texCanvases.set(key, (c = foxSprite())), c);
  const S = 256, r = rng(hashStr(n));
  c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"), img = g.createImageData(S, S), d = img.data;
  const [, base, vary] = PALETTE.find(([re]) => re.test(n)) || [null, [150, 150, 150], 0.3];
  const N = fbm(S, S, r);
  const fine = valueNoise(S, S, 2, r);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = y * S + x;
    let v = 1 + (N[i] - 0.5) * vary * 2 + (fine[i] - 0.5) * vary * 0.6;
    if (/plank|wood/.test(n)) v *= 0.85 + 0.15 * Math.sin((y / S) * Math.PI * 16 + N[i] * 6);
    if (/deck|diamond/.test(n)) { const u = (x % 32) - 16, w = (y % 32) - 16; if (Math.abs(Math.abs(u) - Math.abs(w)) < 2 && Math.abs(u) < 10) v *= 1.25; }
    if (/rivet|panel/.test(n)) { const u = x % 64, w = y % 64; if (u < 2 || w < 2) v *= 0.6; if ((u - 6) ** 2 + (w - 6) ** 2 < 6) v *= 1.4; }
    if (/tile|linoleum|paving|hexagonal/.test(n)) { if (x % 32 < 1 || y % 32 < 1) v *= 0.7; }
    if (/skyscraper|facade/.test(n)) { const u = x % 16, w = y % 24; if (u > 3 && u < 13 && w > 4 && w < 18 && r() < 0.55) { d[i * 4] = 255; d[i * 4 + 1] = 214; d[i * 4 + 2] = 140; d[i * 4 + 3] = 255; continue; } }
    if (/crater|lunar/.test(n)) { const cx = (x % 96) - 48, cy = (y % 96) - 48, rr = Math.hypot(cx, cy); if (rr < 20) v *= 0.8 + rr / 100; }
    d[i * 4] = Math.max(0, Math.min(255, base[0] * v)); d[i * 4 + 1] = Math.max(0, Math.min(255, base[1] * v)); d[i * 4 + 2] = Math.max(0, Math.min(255, base[2] * v)); d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  texCanvases.set(key, c);
  return c;
}
function foxSprite() {
  const c = document.createElement("canvas"); c.width = c.height = 32;
  const g = c.getContext("2d");
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  px(8, 14, 14, 8, "#d8742c"); px(20, 10, 8, 8, "#d8742c"); px(20, 7, 3, 4, "#d8742c"); px(25, 7, 3, 4, "#d8742c");
  px(26, 14, 3, 2, "#f2e6d8"); px(24, 12, 1, 1, "#101010"); px(2, 12, 7, 4, "#d8742c"); px(1, 11, 3, 3, "#f2e6d8");
  px(9, 22, 2, 5, "#3a2418"); px(18, 22, 2, 5, "#3a2418"); px(10, 19, 10, 3, "#f2e6d8");
  return c;
}

// ------------------------------------------------------------------ sounds, synthesized from the words in a name
const RATE = 44100;
const soundCache = new Map();
function env(t, a, d) { return t < a ? t / a : Math.exp(-(t - a) / d); }
export function synthSound(name) {
  const key = String(name);
  let buf = soundCache.get(key);
  if (buf) return buf;
  const n = key.toLowerCase().replace(/^.*\//, "");
  const r = rng(hashStr(n));
  const has = (re) => re.test(n);
  let dur = 0.35, gen;
  const noise = () => r() * 2 - 1;
  let lp = 0, lp2 = 0;
  const pitchJ = 0.85 + r() * 0.3;
  if (has(/explosion|boom|collapse|reactor|wrecking|thunder|blast-boom|map-weapon|capital-ship-explosion/)) {
    dur = 1.6; gen = (t) => { lp += (noise() - lp) * 0.06; lp2 += (lp - lp2) * 0.2; return (lp2 * 3 + Math.sin(t * 2 * Math.PI * 48 * pitchJ * (1 - t * 0.3)) * 0.6) * env(t, 0.005, 0.45); };
  } else if (has(/shot|rifle|gun|cannon|magnum|revolver|shotgun|vulcan|gatling|autocannon|machine|slug|bazooka|launcher-thump|pile-bunker/) && !has(/beam/)) {
    dur = 0.45; gen = (t) => { lp += (noise() - lp) * 0.35; return (lp * 0.9 + Math.sin(t * 2 * Math.PI * 90 * pitchJ * (1 - t)) * 0.7 * env(t, 0.002, 0.05)) * env(t, 0.001, 0.09); };
  } else if (has(/beam|zap|laser|plasma|electric|arc|bolt|getter|buster|dober|tick-short/)) {
    dur = has(/charge|whine/) ? 1.0 : 0.5; const f0 = 1400 * pitchJ, rise = has(/charge|whine|build/);
    gen = (t) => { const f = rise ? 300 + 1600 * (t / dur) : f0 * Math.exp(-t * 5) + 120; const ph = (t * f) % 1; return ((ph < 0.5 ? 1 : -1) * 0.35 + Math.sin(2 * Math.PI * f * 1.5 * t) * 0.3 + noise() * 0.12) * env(t, 0.004, rise ? dur : 0.14); };
  } else if (has(/missile|rocket|whoosh|swing|jet|flyby|dash|lancer|funnel|launch/)) {
    dur = 0.7; gen = (t) => { const k = 0.05 + 0.4 * Math.sin(Math.PI * Math.min(1, t / dur)); lp += (noise() - lp) * k; return lp * 1.2 * Math.sin(Math.PI * Math.min(1, t / dur)); };
  } else if (has(/chime|bell|ping|powerup|power-up|pickup|confirm|charm|halo|divine|choir|shimmer|transmission|chirp/)) {
    dur = has(/temple|huge|choir/) ? 2.4 : 0.9; const f = (has(/temple|huge/) ? 180 : 880) * pitchJ;
    gen = (t) => (Math.sin(2 * Math.PI * f * t) * 0.5 + Math.sin(2 * Math.PI * f * 2.76 * t) * 0.25 + Math.sin(2 * Math.PI * f * 5.4 * t) * 0.12) * env(t, 0.003, dur * 0.35);
  } else if (has(/tick|click|cursor|typewriter|empty/)) {
    dur = 0.06; gen = (t) => noise() * env(t, 0.0005, 0.012) + Math.sin(2 * Math.PI * 2400 * t) * env(t, 0.0005, 0.01) * 0.4;
  } else if (has(/klaxon|alarm|horn|warning|siren|buzz|denied|error/)) {
    dur = has(/short|buzz|denied|error/) ? 0.5 : 1.4; gen = (t) => { const f = (Math.floor(t * 4) % 2 ? 440 : 330) * pitchJ * (has(/error|denied|buzz/) ? 0.4 : 1); return ((t * f) % 1 < 0.5 ? 0.35 : -0.35) * env(t, 0.01, dur); };
  } else if (has(/hum|charge|whine|surge|swell|boot|power|recharge|warp|gravity|servo/)) {
    dur = 1.1; const down = has(/down/); gen = (t) => { const f = down ? 600 - 450 * (t / dur) : 140 + 500 * (t / dur); return (Math.sin(2 * Math.PI * f * t) * 0.4 + Math.sin(2 * Math.PI * f * 0.5 * t) * 0.2) * Math.sin(Math.PI * Math.min(1, t / dur)); };
  } else if (has(/roar|growl|rumble|engine|tornado|hurricane|wind|flood|ocean|wave|furnace|flame/)) {
    dur = 1.5; gen = (t) => { lp += (noise() - lp) * 0.08; return (lp * 2.2 + Math.sin(2 * Math.PI * 60 * t) * 0.2) * Math.sin(Math.PI * Math.min(1, t / dur)); };
  } else if (has(/shatter|crack|glass|ice|crystal|shard/)) {
    dur = 0.8; gen = (t) => (noise() * (r() < 0.3 ? 1 : 0.2) + Math.sin(2 * Math.PI * (2600 + r() * 2000) * t) * 0.2) * env(t, 0.001, 0.18);
  } else if (has(/clang|clank|clunk|clamp|lock|thud|thunk|slam|punch|impact|footstep|chunk|hit|hammer/)) {
    dur = 0.5; const f = (has(/footstep|thud|punch/) ? 70 : 320) * pitchJ; gen = (t) => (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2.3 * t) * 0.3 + noise() * 0.4 * env(t, 0.001, 0.02)) * env(t, 0.001, 0.12);
  } else if (has(/splash|spit|acid|liquid|wet/)) {
    dur = 0.5; gen = (t) => { lp += (noise() - lp) * 0.3; return lp * env(t, 0.005, 0.12) * (1 + Math.sin(t * 90)); };
  } else if (has(/laugh|crowd|shriek|voice/)) {
    dur = 0.8; gen = (t) => Math.sin(2 * Math.PI * (220 + 60 * Math.sin(t * 30)) * t) * 0.3 * env(t, 0.02, 0.3);
  } else {
    dur = 0.25; gen = (t) => Math.sin(2 * Math.PI * 660 * pitchJ * t) * env(t, 0.003, 0.07) * 0.5;
  }
  const len = Math.ceil(dur * RATE), data = new Float32Array(len);
  for (let i = 0; i < len; i++) data[i] = gen(i / RATE);
  let peak = 0; for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(data[i]));
  const k = peak > 0 ? 0.8 / peak : 1; for (let i = 0; i < len; i++) data[i] *= k;
  buf = { data, rate: RATE };
  soundCache.set(key, buf);
  return buf;
}

// ------------------------------------------------------------------ music: an original generative loop per track name
const musicCache = new Map();
export function synthMusic(name) {
  const key = String(name);
  let m = musicCache.get(key);
  if (m) return m;
  const n = key.toLowerCase();
  const r = rng(hashStr(n));
  const ambient = /ambient|pad|ambience|ambient-/.test(n);
  const bpm = ambient ? 70 : 96 + Math.floor(r() * 40);
  const beat = 60 / bpm, bars = 8, steps = bars * 16, dur = steps * beat / 4;
  const len = Math.ceil(dur * RATE), L = new Float32Array(len), R = new Float32Array(len);
  const roots = [0, -3, -5, -7, 2, -2];
  const scale = /swing|abundance|prosperity|good/.test(n) ? [0, 2, 4, 7, 9, 12] : [0, 3, 5, 7, 10, 12];
  const base = 110 * Math.pow(2, Math.floor(r() * 5) / 12);
  const prog = [0, 1, 2, 3].map(() => roots[Math.floor(r() * roots.length)]);
  const add = (buf, i0, len2, fn) => { for (let i = 0; i < len2 && i0 + i < len; i++) buf[i0 + i] += fn(i / RATE); };
  for (let s = 0; s < steps; s++) {
    const t0 = Math.floor(s * beat / 4 * RATE), bar = Math.floor(s / 16), root = prog[bar % 4], f = base * Math.pow(2, root / 12);
    if (ambient) {
      if (s % 16 === 0) for (const iv of [0, 7, 12, 16]) { const ff = f * Math.pow(2, iv / 12); const l = Math.floor(beat * 4 * RATE * 1.1); add(L, t0, l, (t) => Math.sin(2 * Math.PI * ff * t) * 0.05 * Math.sin(Math.PI * Math.min(1, t / (beat * 4.4)))); add(R, t0, l, (t) => Math.sin(2 * Math.PI * ff * 1.003 * t) * 0.05 * Math.sin(Math.PI * Math.min(1, t / (beat * 4.4)))); }
      if (s % 4 === 2 && r() < 0.4) { const ff = f * 2 * Math.pow(2, scale[Math.floor(r() * scale.length)] / 12); add(r() < 0.5 ? L : R, t0, Math.floor(RATE * 1.2), (t) => Math.sin(2 * Math.PI * ff * t) * 0.05 * Math.exp(-t * 3)); }
      continue;
    }
    // kick, snare, hats, bass, arp
    if (s % 4 === 0) { const kl = Math.floor(0.25 * RATE); add(L, t0, kl, (t) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * 0.35 * Math.exp(-t * 12)); add(R, t0, kl, (t) => Math.sin(2 * Math.PI * (50 + 90 * Math.exp(-t * 30)) * t) * 0.35 * Math.exp(-t * 12)); }
    if (s % 8 === 4) { const sl = Math.floor(0.2 * RATE); add(L, t0, sl, () => (r() * 2 - 1) * 0.12); add(R, t0, sl, (t) => (r() * 2 - 1) * 0.12 * Math.exp(-t * 18)); }
    if (s % 2 === 1) { const hl = Math.floor(0.04 * RATE); add(s % 4 === 1 ? L : R, t0, hl, (t) => (r() * 2 - 1) * 0.05 * Math.exp(-t * 80)); }
    if (s % 4 === 0 || (s % 4 === 3 && r() < 0.5)) { const bl = Math.floor(beat * 0.9 * RATE), bf = f / 2; add(L, t0, bl, (t) => (((t * bf) % 1) * 2 - 1) * 0.1 * Math.exp(-t * 4)); add(R, t0, bl, (t) => (((t * bf) % 1) * 2 - 1) * 0.1 * Math.exp(-t * 4)); }
    if (s % 2 === 0) { const ff = f * 2 * Math.pow(2, scale[(s / 2 + bar) % scale.length] / 12), al = Math.floor(beat / 2 * RATE); add(s % 4 === 0 ? L : R, t0, al, (t) => ((t * ff) % 1 < 0.5 ? 0.04 : -0.04) * Math.exp(-t * 9)); }
  }
  m = { left: L, right: R, rate: RATE, duration: dur };
  musicCache.set(key, m);
  return m;
}
