// Super Robot DOOM · offline runtime: particle effects. Interprets the FX programs in the creator's scripts
// ("fx\npop name burst=.. life=.. v=.. col=.. a=.. r=sprite(..)") on the CPU and draws them as instanced camera-facing cards.
// Original code for this port, written from the public FX grammar; the particle pictures are drawn in code.
import * as THREE from "three";
import * as TSL from "three/tsl";
import { MeshBasicNodeMaterial } from "three";
import { parseColor, toColor, DEG } from "./spec.js";
import { fault, report } from "./core.js";

// ------------------------------------------------------------------ particle pictures (original, drawn in code)
function pic(name) {
  const S = 64, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"); g.clearRect(0, 0, S, S);
  const rad = (stops) => { const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); for (const [o, a] of stops) gr.addColorStop(o, `rgba(255,255,255,${a})`); g.fillStyle = gr; g.fillRect(0, 0, S, S); };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  switch (name) {
    case "ember": rad([[0, 1], [0.18, 0.95], [0.4, 0.35], [1, 0]]); break;
    case "mote": rad([[0, 1], [0.25, 0.6], [1, 0]]); break;
    case "smoke-puff": for (let i = 0; i < 14; i++) { const x = S / 2 + (rnd() - 0.5) * S * 0.35, y = S / 2 + (rnd() - 0.5) * S * 0.35, r = S * (0.18 + rnd() * 0.16); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, "rgba(255,255,255,.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, S, S); } break;
    case "flame-wisp": { g.fillStyle = "#fff"; const gr = g.createLinearGradient(0, S, 0, 0); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.moveTo(S / 2, 4); g.bezierCurveTo(S * 0.85, S * 0.45, S * 0.8, S * 0.9, S / 2, S - 4); g.bezierCurveTo(S * 0.2, S * 0.9, S * 0.15, S * 0.45, S / 2, 4); g.fill(); break; }
    case "chip": case "shard": case "splinter": case "grain": { g.fillStyle = "#fff"; g.beginPath(); const k = name === "shard" ? 3 : 5; for (let i = 0; i < k; i++) { const a = (i / k) * Math.PI * 2 + rnd() * 0.6, r = S * (0.25 + rnd() * 0.22); g.lineTo(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r * (name === "shard" ? 1.6 : 1)); } g.fill(); break; }
    case "stalk": g.fillStyle = "#fff"; g.fillRect(S / 2 - 2, 4, 4, S - 8); break;
    case "droplet": { g.fillStyle = "#fff"; g.beginPath(); g.moveTo(S / 2, 6); g.quadraticCurveTo(S * 0.8, S * 0.6, S / 2, S - 8); g.quadraticCurveTo(S * 0.2, S * 0.6, S / 2, 6); g.fill(); break; }
    case "leaf": case "petal": case "snowflake": rad([[0, 1], [0.5, 0.8], [0.7, 0]]); break;
    default: rad([[0, 1], [0.35, 0.55], [1, 0]]); // soft-disc
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ the expression language
const MAXP = 4096;
let nodeIds = 0;
function lex(src) {
  const out = []; let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    const num = src.slice(i).match(/^(\d+(\.\d+)?|\.\d+)/);
    if (num) { out.push({ t: "n", v: +num[0] }); i += num[0].length; continue; }
    if (src.startsWith("..", i)) { out.push({ t: ".." }); i += 2; continue; }
    const id = src.slice(i).match(/^[A-Za-z_][\w-]*/);
    if (id) { let w = id[0]; while (w.endsWith("-")) w = w.slice(0, -1); out.push({ t: "id", v: w }); i += w.length; continue; }
    out.push({ t: ch }); i++;
  }
  return out;
}
const isVec = (x) => Array.isArray(x);
const V = (x) => (isVec(x) ? x : [x, x, x]);
function bin(a, b, f) { if (isVec(a) || isVec(b)) { const A = V(a), B = V(b); return [f(A[0], B[0]), f(A[1], B[1]), f(A[2], B[2])]; } return f(a, b); }
const num = (x) => (isVec(x) ? x[0] : +x || 0);
function randUnit(r) { const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s, u, Math.sin(a) * s]; }

class Parser {
  constructor(src) { this.tk = lex(src); this.i = 0; }
  peek(o = 0) { return this.tk[this.i + o]; }
  eat(t) { const k = this.tk[this.i]; if (k && k.t === t) { this.i++; return k; } return null; }
  expect(t) { const k = this.eat(t); if (!k) throw new Error(`fx: expected ${t}`); return k; }
  track() {
    const first = this.sum();
    if (!this.peek() || this.peek().t !== ">") return first;
    const keys = [{ t: 0, v: first }];
    while (this.eat(">")) {
      const a = this.sum();
      if (this.eat(":")) { const v = this.sum(); keys.push({ tc: a, v }); }
      else keys.push({ v: a });
    }
    keys[keys.length - 1].tc ??= () => 1;
    return (env) => {
      const k = keys.map((x, i) => ({ t: x.tc ? num(x.tc(env)) : i === 0 ? 0 : null, v: x.v }));
      // untimed points spread evenly between timed ones
      for (let i = 0; i < k.length; i++) if (k[i].t == null) { let j = i; while (k[j].t == null) j++; const a = k[i - 1].t, b = k[j].t; for (let q = i; q < j; q++) k[q].t = a + (b - a) * (q - i + 1) / (j - i + 1); }
      const t = env.t ?? 0;
      if (t <= k[0].t) return k[0].v(env);
      for (let i = 1; i < k.length; i++) if (t <= k[i].t) { const f = (t - k[i - 1].t) / Math.max(1e-6, k[i].t - k[i - 1].t), A = k[i - 1].v(env), B = k[i].v(env); return bin(A, B, (x, y) => x + (y - x) * f); }
      return k[k.length - 1].v(env);
    };
  }
  sum() { let a = this.prod(); for (;;) { if (this.eat("+")) { const l = a, r = this.prod(); a = (e) => bin(l(e), r(e), (x, y) => x + y); } else if (this.peek()?.t === "-" ) { this.i++; const l = a, r = this.prod(); a = (e) => bin(l(e), r(e), (x, y) => x - y); } else return a; } }
  prod() { let a = this.unary(); for (;;) { if (this.eat("*")) { const l = a, r = this.unary(); a = (e) => bin(l(e), r(e), (x, y) => x * y); } else if (this.eat("/")) { const l = a, r = this.unary(); a = (e) => bin(l(e), r(e), (x, y) => x / (y || 1e-9)); } else return a; } }
  unary() { if (this.peek()?.t === "-" && this.peek(1)?.t !== "n") { this.i++; const a = this.unary(); return (e) => bin(a(e), -1, (x, y) => x * y); } return this.postfix(this.primary()); }
  postfix(a) {
    for (;;) {
      if (this.peek()?.t === "." && this.peek(1)?.t === "id") {
        this.i++; const m = this.eat("id").v, args = this.args();
        const base = a;
        if (m === "c") a = (e) => { const s = base(e); if (s && s.shape) return { ...s, cy: num(args[0]?.(e) ?? 0) }; return s; };
        else a = (e) => callFn(m, [base, ...args], e);
        continue;
      }
      return a;
    }
  }
  args() { const out = []; if (!this.eat("(")) return out; if (this.eat(")")) return out; do out.push(this.track()); while (this.eat(",")); this.expect(")"); return out; }
  numberLit() {
    let neg = false; if (this.peek()?.t === "-" && this.peek(1)?.t === "n") { this.i++; neg = true; }
    const n = this.eat("n"); return n ? (neg ? -n.v : n.v) : null;
  }
  primary() {
    const k = this.peek();
    if (!k) return () => 0;
    if (k.t === "n" || (k.t === "-" && this.peek(1)?.t === "n")) {
      const a = this.numberLit();
      if (this.eat("..")) { const b = this.numberLit() ?? a; const id = ++nodeIds; return (e) => e.roll(id, () => a + (b - a) * e.rand()); }
      return () => a;
    }
    if (this.eat("(")) { const a = this.track(); this.expect(")"); if (this.eat("..")) { const b = this.primary(); const id = ++nodeIds; return (e) => e.roll(id, () => { const x = num(a(e)), y = num(b(e)); return x + (y - x) * e.rand(); }); } return a; }
    if (this.eat("<")) { const x = this.sum(); this.expect(","); const y = this.sum(); this.expect(","); const z = this.sum(); this.expect(">"); return (e) => [num(x(e)), num(y(e)), num(z(e))]; }
    if (this.eat("$")) { const n = this.eat("id")?.v ?? ""; return (e) => e.var(n); }
    if (this.eat("%")) { const n = this.eat("id")?.v ?? ""; let d = 0; if (this.eat("|")) d = this.numberLit() ?? 0; return (e) => { const v = e.params?.[n]; return typeof v === "number" ? v : v && typeof v === "object" && "x" in v ? [v.x, v.y, v.z] : d; }; }
    if (this.eat("#")) { const n = this.eat("id")?.v ?? ""; return (e) => e.count(n); }
    if (this.eat("?")) { const cond = this.eat("id")?.v; this.expect(":"); const a = this.sum(); this.expect("|"); const b = this.sum(); return (e) => ((cond === "mobile" || cond === "phone") ? b(e) : cond === "low" ? (e.quality === "low" ? a(e) : b(e)) : b(e)); }
    if (this.eat("@")) { this.eat("id"); if (this.eat("?")) this.numberLit(); return () => ({ shape: "point" }); }
    if (k.t === "id") {
      this.i++;
      const name = k.v;
      if (this.peek()?.t === "(") {
        const args = this.args();
        const id = ++nodeIds;
        return (e) => callFn(name, args, e, id);
      }
      return (e) => e.var(name);
    }
    this.i++; return () => 0;
  }
}
const SHAPES = new Set(["disc", "sphere", "box", "arc", "line", "point", "path"]);
function callFn(name, args, e, id) {
  const a = (i, d = 0) => (args[i] ? args[i](e) : d);
  if (SHAPES.has(name)) return { shape: name, a: args.map((f) => num(f(e))) };
  switch (name) {
    case "hdr": case "rgb": { const v = [num(a(0)), num(a(1)), num(a(2))]; return name === "rgb" && v.some((x) => x > 1.5) ? v.map((x) => x / 255) : v; }
    case "sdir": return e.roll(id, () => randUnit(e.rand));
    case "up": return [0, num(a(0, 1)), 0];
    case "cone": return e.roll(id, () => { const c = Math.cos(num(a(0, 30)) * DEG), y = c + (1 - c) * e.rand(), s = Math.sqrt(1 - y * y), t = e.rand() * Math.PI * 2; return [Math.cos(t) * s, y, Math.sin(t) * s]; });
    case "blast": case "radial": { const p = e.rel(); const l = Math.hypot(p[0], p[1], p[2]) || 1; const s = num(a(0, 1)); return [p[0] / l * s, p[1] / l * s, p[2] / l * s]; }
    case "attract": { const p = e.rel(), k = num(a(0, 1)); return [-p[0] * k, -p[1] * k, -p[2] * k]; }
    case "vortex": { const p = e.rel(), k = num(a(0, 1)); return [-p[2] * k, 0, p[0] * k]; }
    case "grav": return [0, -9.81 * num(a(0, 1)), 0];
    case "buoy": return [0, num(a(0, 1)), 0];
    case "drag": { const v = e.vel(), k = num(a(0, 1)); return [-v[0] * k, -v[1] * k, -v[2] * k]; }
    case "force": return V(a(0));
    case "curl": { const p = e.pos(), f = num(a(0, 1)), t = e.time; return [Math.sin(p[1] * f * 3 + t * 1.7) * 1.5, Math.sin(p[2] * f * 3 + t * 1.3) * 0.6, Math.cos(p[0] * f * 3 + t * 1.9) * 1.5]; }
    case "wind": return [1.2, 0, 0.4];
    case "spin": return e.age * num(a(0, 0.2)) * Math.PI * 2;
    case "flick": { const hz = num(a(0, 1)), amt = num(a(1, 0.2)), t = e.time + (e.p?.seed ?? 0); return 1 + amt * (Math.sin(t * hz * 6.28) * 0.6 + Math.sin(t * hz * 15.1 + 1.3) * 0.4); }
    case "fire": { const t = e.time; return 0.8 + 0.2 * Math.sin(t * 17) * Math.sin(t * 7.3 + 1); }
    case "time": return e.time;
    case "noise": { const x = num(a(0, e.time)); return Math.sin(x * 12.9898) * 0.5 + Math.sin(x * 4.1414 + 2) * 0.5; }
    case "env": return 1;
    case "orbit": { const r = num(a(0, 1)), rps = num(a(1, 0.2)), ph = num(a(2, 0)), ang = (e.age * rps + ph) * Math.PI * 2; return [Math.cos(ang) * r, 0, Math.sin(ang) * r]; }
    case "floorh": return e.floorY();
    case "bounce": return { bounce: num(a(0, 0.4)) };
    case "sin": return Math.sin(num(a(0))); case "cos": return Math.cos(num(a(0))); case "abs": return bin(a(0), 0, (x) => Math.abs(x));
    case "floor": return Math.floor(num(a(0))); case "fract": { const x = num(a(0)); return x - Math.floor(x); } case "sqrt": return Math.sqrt(Math.max(0, num(a(0))));
    case "min": return bin(a(0), a(1), Math.min); case "max": return bin(a(0), a(1), Math.max);
    case "mix": { const x = a(0), y = a(1), t = num(a(2, 0.5)); return bin(x, y, (p, q) => p + (q - p) * t); }
    case "pow": return Math.pow(num(a(0)), num(a(1, 1))); case "neg": return bin(a(0), -1, (x, y) => x * y);
    case "len": { const v = V(a(0)); return Math.hypot(v[0], v[1], v[2]); }
    case "norm": { const v = V(a(0)), l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
    case "step": return num(a(1)) >= num(a(0)) ? 1 : 0;
    case "smooth": { const t = Math.min(1, Math.max(0, num(a(0)))); return t * t * (3 - 2 * t); }
    case "atan2": return Math.atan2(num(a(0)), num(a(1)));
    case "ci": return e.p?.index ?? 0;
    default: return 0;
  }
}
function compile(src) { try { const p = new Parser(String(src)); const f = p.track(); return f; } catch (x) { report(`fx expr "${String(src).slice(0, 60)}": ${x.message}`); return () => 0; } }

// a renderer spec: sprite(tex, blend, velocity, stretch) | light(col, intensity, range) | mesh(..)
function parseRenderer(src) {
  const m = String(src).match(/^(\w+)\((.*)\)$/s);
  if (!m) return { kind: "sprite", tex: "soft-disc", blend: "add" };
  const kind = m[1], inner = m[2];
  const parts = splitTop(inner, ",");
  if (kind === "sprite") return { kind, tex: parts[0]?.trim() || "soft-disc", blend: (parts[1] || "add").trim(), velocity: parts.some((p) => p.trim() === "velocity") };
  if (kind === "light") return { kind, col: compile(parts[0] || "<1,1,1>"), intensity: compile(parts[1] || "10"), range: compile(parts[2] || "10") };
  return { kind };
}
function splitTop(s, sep = " ") {
  const out = []; let d = 0, v = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") d++;
    if (ch === ")") d--;
    // a <x,y,z> vector keeps its commas when arguments are split on ","
    if (sep === ",") { if (ch === "<") v++; else if (ch === ">" && v > 0) { v--; cur += ch; continue; } }
    if (d === 0 && v === 0 && (sep === " " ? /\s/.test(ch) : ch === sep)) { if (cur) out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
// "fx\npop a ...\n  continued\npop b ..." -> [{name, attrs, flags}]
const progCache = new Map();
export function parseProgram(src) {
  let p = progCache.get(src);
  if (p) return p;
  const lines = String(src).split("\n").map((l) => l.replace(/\/\/.*$/, ""));
  const pops = [];
  let cur = null;
  for (const raw of lines) {
    const l = raw.trim();
    if (!l || l === "fx") continue;
    if (l.startsWith("pop ")) {
      const toks = splitTop(l.slice(4));
      cur = { name: toks.shift(), attrs: {}, flags: new Set() };
      pops.push(cur);
      for (const t of toks) addAttr(cur, t);
    } else if (cur && /^\s/.test(raw)) for (const t of splitTop(l)) addAttr(cur, t);
  }
  for (const q of pops) {
    const A = q.attrs;
    q.f = {};
    for (const [k, v] of Object.entries(A)) if (k !== "r" && k !== "win" && k !== "floor" && k !== "inh") q.f[k] = compile(v);
    q.r = parseRenderer(A.r || "sprite(soft-disc,add)");
    if (A.win) { const [a, b] = A.win.split(";").map(Number); q.win = [a || 0, isFinite(b) ? b : 1e9]; }
    if (A.floor) q.floor = A.floor.startsWith("bounce") ? { bounce: +(A.floor.match(/[\d.]+/)?.[0] ?? 0.4) } : A.floor;
  }
  p = pops;
  progCache.set(src, p);
  return p;
}
function addAttr(cur, t) { const i = t.indexOf("="); if (i < 0) { cur.flags.add(t); return; } cur.attrs[t.slice(0, i)] = t.slice(i + 1); }

// ------------------------------------------------------------------ the effect system
export class FX {
  constructor(engine, render) {
    this.engine = engine; this.render = render;
    this.effects = new Set();
    this.pools = new Map();
    this.juice = new Set();
    this.byId = new Map();
    this.seq = 0;
    this.time = 0;
  }
  pool(tex, blend) {
    const key = tex + "|" + blend;
    let p = this.pools.get(key);
    if (p) return p;
    const geo = new THREE.PlaneGeometry(1, 1);
    const icol = new THREE.InstancedBufferAttribute(new Float32Array(MAXP * 4), 4);
    icol.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("icol", icol);
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const t = pic(tex);
    const s = TSL.texture(t, TSL.uv());
    const c = TSL.attribute("icol", "vec4");
    if (blend === "add") { m.blending = THREE.AdditiveBlending; m.colorNode = c.rgb.mul(s.rgb).mul(s.a).mul(c.a); m.opacityNode = TSL.float(1); }
    else { m.colorNode = c.rgb.mul(s.rgb); m.opacityNode = s.a.mul(c.a); }
    m.fog = blend !== "add";
    const mesh = new THREE.InstancedMesh(geo, m, MAXP);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = blend === "add" ? 5 : 4;
    this.render.scene.add(mesh);
    p = { mesh, icol, n: 0 };
    this.pools.set(key, p);
    return p;
  }
  // ctx.emit("fx", { position, script, params })
  spawnEffect(p, from, opts = {}) {
    if (!p || !p.script) return;
    let pops;
    try { pops = parseProgram(p.script); } catch (e) { fault("fx parse", e); return; }
    if (!pops.length) return;
    const pos = p.position ? [p.position.x ?? 0, p.position.y ?? 0, p.position.z ?? 0] : from ? [from.pos.x, from.pos.y, from.pos.z] : [0, 0, 0];
    const eff = { id: p.id ?? `fx-${++this.seq}`, pops: pops.map((q) => ({ q, born: 0, acc: 0, parts: [] })), origin: pos, params: p.params || {}, t: 0, follow: opts.follow || null, place: opts.place ?? from?.place ?? this.engine.activePlace, persistent: !!opts.follow, rand: rngFrom(this.seq * 7919 + 13), lights: [] };
    this.effects.add(eff);
    this.byId.set(eff.id, eff);
    return eff.id;
  }
  stop(id) { const e = this.byId.get(id); if (e) { e.stopped = true; } }
  // an object's fx: plays at its feet and follows it
  attach(ent) {
    const spec = ent.props.fx;
    if (ent.fxEff) { ent.fxEff.stopped = true; ent.fxEff = null; }
    if (!spec || spec.enabled === false || !spec.script) return;
    const id = this.spawnEffect({ script: spec.script, params: spec.params }, ent, { follow: ent, place: ent.place });
    ent.fxEff = this.byId.get(id);
  }

  step(dt) {
    this.time += dt;
    const E = this.engine, active = E.activePlace;
    for (const eff of this.effects) {
      if (eff.place !== active) { if (!eff.persistent) this.kill(eff); continue; }
      if (eff.follow) { if (eff.follow.destroyed) eff.stopped = true; else { const w = eff.follow.worldPos; eff.origin = [w.x, w.y, w.z]; } }
      eff.t += dt;
      let alive = false;
      for (const P of eff.pops) {
        const q = P.q, f = q.f;
        const env = this.emitterEnv(eff, P);
        const delay = f.delay ? num(f.delay(env)) : 0;
        const tt = eff.t - delay;
        // births
        if (!eff.stopped && tt >= 0) {
          if (f.burst && !P.burstDone) { P.burstDone = true; const n = Math.round(num(f.burst(env))); for (let i = 0; i < n; i++) this.birth(eff, P); }
          if (f.n) { const want = Math.round(num(f.n(env))); while (P.parts.length < want && P.born < want * 50) this.birth(eff, P); }
          if (f.rate) {
            const inWin = q.win ? tt >= q.win[0] && tt <= q.win[1] : (eff.persistent || tt <= (eff.params.duration ?? 0.6));
            if (inWin) { P.acc += Math.max(0, num(f.rate(env))) * dt * (E.quality === "low" ? 0.5 : 1); while (P.acc >= 1) { P.acc -= 1; this.birth(eff, P); } }
          }
        }
        // the living
        for (let i = P.parts.length - 1; i >= 0; i--) {
          const pt = P.parts[i];
          pt.age += dt;
          if (pt.life > 0 && pt.age >= pt.life) { P.parts.splice(i, 1); continue; }
          if (eff.stopped && !(pt.life > 0)) { P.parts.splice(i, 1); continue; }
          const pe = this.partEnv(eff, P, pt);
          if (f.acc) { const a = V(f.acc(pe)); pt.v[0] += a[0] * dt; pt.v[1] += a[1] * dt; pt.v[2] += a[2] * dt; }
          pt.p[0] += pt.v[0] * dt; pt.p[1] += pt.v[1] * dt; pt.p[2] += pt.v[2] * dt;
          if (q.floor) {
            const base = pt.local ? eff.origin : [0, 0, 0];
            const gy = this.groundY(base[0] + pt.p[0], base[2] + pt.p[2]) - base[1];
            if (pt.p[1] < gy) { pt.p[1] = gy; if (q.floor.bounce) { pt.v[1] = Math.abs(pt.v[1]) * q.floor.bounce; pt.v[0] *= 0.7; pt.v[2] *= 0.7; } else { pt.v[0] = pt.v[1] = pt.v[2] = 0; } }
          }
        }
        if (P.parts.length || (!eff.stopped && ((f.rate && (eff.persistent || (q.win ? eff.t - delay <= q.win[1] : eff.t - delay <= (eff.params.duration ?? 0.6)))) || (f.burst && !P.burstDone) || (f.n && eff.persistent)))) alive = true;
        if (f.n && !eff.persistent && !q.attrs.life && eff.t > 2) { P.parts.length = 0; }
      }
      if (!alive) this.kill(eff);
    }
    // juice on objects
    for (const j of this.juice) {
      j.t += dt;
      const k = Math.max(0, 1 - j.t / j.d);
      const vr = j.ent.visualRoot;
      if (j.ent.destroyed || !vr || k <= 0) { if (vr) { vr.scale.set(1, 1, 1); vr.position.set(0, 0, 0); } this.juice.delete(j); continue; }
      if (j.kind === "squash") { const s = 1 + j.i * Math.sin(j.t / j.d * Math.PI) * 0.6; const ax = j.axis; vr.scale.set(ax === "x" ? s : 1 / Math.sqrt(s), ax === "y" ? s : 1 / Math.sqrt(s), ax === "z" ? s : 1 / Math.sqrt(s)); }
      if (j.kind === "shake") vr.position.set((Math.random() - 0.5) * j.i * k * 0.4, 0, (Math.random() - 0.5) * j.i * k * 0.4);
    }
  }
  groundY(x, z) { const T = this.engine.activePlace?.terrain; return T ? T.heightAt(x, z) : 0; }
  kill(eff) { this.effects.delete(eff); this.byId.delete(eff.id); for (const P of eff.pops) P.parts.length = 0; }
  emitterEnv(eff, P) {
    const self = this;
    return { t: 0, age: eff.t, time: this.time, quality: this.engine.quality, params: eff.params, rand: eff.rand, p: null,
      roll: (id, mk) => mk(), var: (n) => (eff.params[n] ?? 0), count: (n) => eff.pops.find((x) => x.q.name === n)?.parts.length ?? 0,
      rel: () => [0, 0, 0], vel: () => [0, 0, 0], pos: () => eff.origin, floorY: () => self.groundY(eff.origin[0], eff.origin[2]) };
  }
  partEnv(eff, P, pt) {
    const self = this, f = P.q.f;
    const env = {
      p: pt, age: pt.age, life: pt.life, t: pt.life > 0 ? pt.age / pt.life : 0, time: this.time, quality: this.engine.quality, params: eff.params, rand: pt.rand,
      roll(id, mk) { let v = pt.rolls.get(id); if (v === undefined) { v = mk(); pt.rolls.set(id, v); } return v; },
      var(n) {
        if (n === "age") return pt.age; if (n === "life") return pt.life; if (n === "t") return env.t; if (n === "v") return pt.v.slice();
        if (n in pt.vars) return pt.vars[n];
        if (f[n] && !pt.busy?.has(n)) { (pt.busy ??= new Set()).add(n); const v = f[n](env); pt.busy.delete(n); return v; }
        const pv = eff.params[n]; return typeof pv === "number" ? pv : 0;
      },
      count: (n) => eff.pops.find((x) => x.q.name === n)?.parts.length ?? 0,
      rel: () => pt.p.slice(), vel: () => pt.v, pos: () => [eff.origin[0] + pt.p[0], eff.origin[1] + pt.p[1], eff.origin[2] + pt.p[2]],
      floorY: () => self.groundY(eff.origin[0] + pt.p[0], eff.origin[2] + pt.p[2]),
    };
    return env;
  }
  birth(eff, P) {
    if (P.parts.length > 600) return;
    const q = P.q, f = q.f;
    const pt = { age: 0, life: 0, p: [0, 0, 0], v: [0, 0, 0], rolls: new Map(), vars: {}, rand: rngFrom(Math.floor(eff.rand() * 1e9)), seed: eff.rand() * 10, index: P.born, local: q.flags.has("local") };
    P.born++;
    const env = this.partEnv(eff, P, pt);
    pt.life = f.life ? Math.max(0.01, num(f.life(env))) : 0;
    // where it is born: on=/at= shape, plus pos=
    const sh = (f.on || f.at) ? (f.on || f.at)(env) : null;
    if (sh && sh.shape) {
      const a = sh.a || [], r = pt.rand;
      let x = 0, y = 0, z = 0;
      if (sh.shape === "disc") { const R = (a[0] ?? 1) * Math.sqrt(r()), t = r() * Math.PI * 2; x = Math.cos(t) * R; z = Math.sin(t) * R; }
      else if (sh.shape === "sphere") { const d = randUnit(r), R = (a[0] ?? 1) * Math.cbrt(r()); x = d[0] * R; y = d[1] * R; z = d[2] * R; }
      else if (sh.shape === "box") { x = (r() * 2 - 1) * (a[0] ?? 1); y = (r() * 2 - 1) * (a[1] ?? a[0] ?? 1); z = (r() * 2 - 1) * (a[2] ?? a[0] ?? 1); }
      else if (sh.shape === "arc") { const R = a[0] ?? 1, span = a[1] ?? Math.PI, w = a[2] ?? 0; const t = (r() - 0.5) * span; const rr = R + (r() - 0.5) * w; x = Math.sin(t) * rr; z = Math.cos(t) * rr; }
      else if (sh.shape === "line") { const L = a[0] ?? 1, s = (r() - 0.5) * L; let ax = a[1] ?? 0, ay = a[2] ?? 1, az = a[3] ?? 0; const l = Math.hypot(ax, ay, az) || 1; x = ax / l * s; y = ay / l * s; z = az / l * s; }
      y += sh.cy ?? 0;
      pt.p = [x, y, z];
    }
    if (f.pos) { const o = V(f.pos(env)); pt.p[0] += o[0]; pt.p[1] += o[1]; pt.p[2] += o[2]; }
    if (f.v) pt.v = V(f.v(env)).slice();
    if (!pt.local) { pt.p[0] += eff.origin[0]; pt.p[1] += eff.origin[1]; pt.p[2] += eff.origin[2]; pt.world = true; }
    P.parts.push(pt);
  }
  // per frame: write every living card into its pool
  draw(camera) {
    for (const p of this.pools.values()) p.n = 0;
    const cq = camera.quaternion;
    const lights = this.render.builder.lights;
    for (const eff of this.effects) {
      for (const l of eff.lights) lights.delete(l);
      eff.lights.length = 0;
      for (const P of eff.pops) {
        const q = P.q, f = q.f, r = q.r;
        if (r.kind === "light") {
          for (const pt of P.parts) {
            const env = this.partEnv(eff, P, pt);
            const pos = pt.world ? pt.p : [eff.origin[0] + pt.p[0], eff.origin[1] + pt.p[1], eff.origin[2] + pt.p[2]];
            const col = V(r.col(env)), I = num(r.intensity(env)), R = num(r.range(env));
            if (I <= 0.01) continue;
            const node = (pt.lnode ??= new THREE.Object3D()); node.position.set(pos[0], pos[1], pos[2]); if (!node.parent) this.render.scene.add(node);
            const l = { ent: { place: eff.place, destroyed: false }, node, kind: "point", on: true, color: new THREE.Color(col[0], col[1], col[2]), intensity: I * 0.08, distance: R, decay: 1.4 };
            l.ent.place = this.engine.activePlace;
            eff.lights.push(l); lights.add(l);
          }
          continue;
        }
        if (r.kind !== "sprite") continue;
        const pool = this.pool(r.tex, r.blend === "alpha" ? "alpha" : "add");
        for (const pt of P.parts) {
          if (pool.n >= MAXP) break;
          const env = this.partEnv(eff, P, pt);
          const col = f.col ? V(f.col(env)) : [1, 1, 1];
          const a = f.a ? num(f.a(env)) : 1;
          if (a <= 0.003) continue;
          let s = f.sz ? num(f.sz(env)) : f.size ? num(f.size(env)) : 0.2;
          if (!(s > 0)) continue;
          const rot = f.rot ? num(f.rot(env)) : 0;
          const pos = pt.world ? pt.p : [eff.origin[0] + pt.p[0], eff.origin[1] + pt.p[1], eff.origin[2] + pt.p[2]];
          _q.copy(cq); if (rot) _q.multiply(_qz.setFromAxisAngle(_z, rot));
          let sy = s;
          if (r.velocity) { const sp = Math.hypot(pt.v[0], pt.v[1], pt.v[2]); sy = s + sp * 0.04; }
          _m.compose(_p.set(pos[0], pos[1], pos[2]), _q, _s.set(s, sy, s));
          pool.mesh.setMatrixAt(pool.n, _m);
          const o = pool.n * 4; pool.icol.array[o] = col[0]; pool.icol.array[o + 1] = col[1]; pool.icol.array[o + 2] = col[2]; pool.icol.array[o + 3] = Math.min(1, a);
          pool.n++;
        }
      }
    }
    for (const p of this.pools.values()) { p.mesh.count = p.n; p.mesh.instanceMatrix.needsUpdate = true; p.icol.needsUpdate = true; if (p.n) { p.icol.addUpdateRange?.(0, p.n * 4); } }
  }

  // ---------------------------------------------------------------- one-off shapes
  shockwave(p) {
    const pos = p.position || p.at; if (!pos) return;
    const r = p.radius ?? p.size ?? 6, dur = p.duration ?? 0.45, col = toColor(p.color ?? "#9ad8ff");
    const m = new MeshBasicNodeMaterial({ color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), m);
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, (pos.y ?? 0) + 0.15, pos.z);
    this.render.scene.add(ring);
    this.tween(dur, (k) => { const s = 0.2 + k * r; ring.scale.set(s, s, s); m.opacity = (1 - k) * (p.intensity ?? 0.9); }, () => { ring.removeFromParent(); m.dispose(); });
  }
  slash(p) {
    const pos = p.position; if (!pos) return;
    const size = p.size ?? 2, col = toColor(p.color ?? "#cfe8ff");
    const m = new MeshBasicNodeMaterial({ color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const arc = new THREE.Mesh(new THREE.RingGeometry(size * 0.75, size, 32, 1, -Math.PI * 0.45, Math.PI * 0.9), m);
    arc.position.set(pos.x, pos.y ?? 0, pos.z);
    const cam = this.render.camera; arc.quaternion.copy(cam.quaternion); arc.rotateZ(Math.random() * Math.PI);
    this.render.scene.add(arc);
    this.tween(p.duration ?? 0.22, (k) => { m.opacity = 1 - k; arc.rotateZ(0.05); }, () => { arc.removeFromParent(); m.dispose(); });
  }
  decal() {}
  tween(d, fn, done) { const t0 = performance.now(); const tick = () => { const k = Math.min(1, (performance.now() - t0) / 1000 / d); fn(k); if (k < 1) requestAnimationFrame(tick); else done?.(); }; requestAnimationFrame(tick); }
  objectJuice(kind, p) {
    const ent = this.engine.getEntity(p?.target ?? p?.id ?? p?.object);
    if (!ent) return;
    if (kind === "squash" || kind === "shake") { this.juice.add({ ent, kind, t: 0, d: p.duration ?? 0.2, i: p.intensity ?? 0.3, axis: p.axis ?? "y" }); return; }
    if (kind === "flash") {
      const vr = ent.visualRoot; if (!vr) return;
      const col = toColor(p.color ?? "#ffffff"), d = p.duration ?? 0.1;
      const mats = [];
      vr.traverse((o) => { if (o.isMesh && o.material && !o.material.userData.flashing) mats.push(o); });
      for (const o of mats) { const orig = o.material, fm = flashMat(col); o.material = fm; setTimeout(() => { if (o.material === fm) o.material = orig; }, d * 1000); }
    }
  }
}
const flashMats = new Map();
function flashMat(col) { const k = col.getHexString(); let m = flashMats.get(k); if (!m) { m = new MeshBasicNodeMaterial({ color: col, side: THREE.DoubleSide }); m.userData.flashing = true; flashMats.set(k, m); } return m; }
function rngFrom(seed) { let a = seed >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _qz = new THREE.Quaternion(), _s = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);
