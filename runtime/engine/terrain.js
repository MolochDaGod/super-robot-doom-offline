// Super Robot DOOM · offline runtime: heightmap ground. Runs the creator's generator (heightAt / materialAt),
// applies the place's marks, draws the ground through its scripted material, and gives physics its collider.
// Original code for this port (noise included).
import * as THREE from "three";
import * as TSL from "three/tsl";
import { MeshStandardNodeMaterial } from "three";
import RAPIER from "rapier";
import { parseColor, treePath } from "./spec.js";
import { loadModule, fault } from "./core.js";
import * as assets from "./assets.js";
import { makeMaterialCtx } from "./build.js";

// ------------------------------------------------------------------ seeded 2D simplex noise (original implementation)
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
const permCache = new Map();
function perm(seed) {
  let p = permCache.get(seed);
  if (p) return p;
  p = new Uint8Array(512);
  const a = new Uint8Array(256); for (let i = 0; i < 256; i++) a[i] = i;
  let s = (seed * 2654435761) >>> 0 || 1;
  for (let i = 255; i > 0; i--) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const j = (s >>> 0) % (i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255];
  permCache.set(seed, p);
  return p;
}
const GRAD = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
function simplex2(x, y, seed) {
  const P = perm(seed | 0);
  const s = (x + y) * F2, i = Math.floor(x + s), j = Math.floor(y + s), t = (i + j) * G2;
  const x0 = x - (i - t), y0 = y - (j - t);
  const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
  const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
  const ii = i & 255, jj = j & 255;
  let n = 0;
  let t0 = 0.5 - x0 * x0 - y0 * y0; if (t0 > 0) { const g = GRAD[P[ii + P[jj]] & 7]; t0 *= t0; n += t0 * t0 * (g[0] * x0 + g[1] * y0); }
  let t1 = 0.5 - x1 * x1 - y1 * y1; if (t1 > 0) { const g = GRAD[P[ii + i1 + P[jj + j1]] & 7]; t1 *= t1; n += t1 * t1 * (g[0] * x1 + g[1] * y1); }
  let t2 = 0.5 - x2 * x2 - y2 * y2; if (t2 > 0) { const g = GRAD[P[ii + 1 + P[jj + 1]] & 7]; t2 *= t2; n += t2 * t2 * (g[0] * x2 + g[1] * y2); }
  return 70 * n;
}
export const noise = {
  simplex2: (o) => simplex2(o.x * (o.frequency ?? 1), (o.z ?? o.y) * (o.frequency ?? 1), o.seed ?? 0),
  fbm2(o) {
    const oct = o.octaves ?? 4, lac = o.lacunarity ?? 2, gain = o.gain ?? o.persistence ?? 0.5;
    let f = o.frequency ?? 1, a = 1, sum = 0, norm = 0;
    for (let i = 0; i < oct; i++) { sum += a * simplex2(o.x * f, (o.z ?? o.y) * f, (o.seed ?? 0) + i * 101); norm += a; f *= lac; a *= gain; }
    return sum / norm;
  },
  ridged2(o) { return 1 - Math.abs(noise.fbm2(o)); },
};

// ------------------------------------------------------------------ the ground of a place
const HALF = 240, STEP = 1.5;        // the walked ground: ±240 m at 1.5 m
const FAR = 2400, FAR_STEP = 30;     // the horizon: ±2.4 km at 30 m

export class Terrain {
  constructor(engine, place, def) {
    this.engine = engine; this.place = place; this.def = def;
    this.seed = typeof def.seed === "number" ? def.seed : hashSeed(String(def.seed ?? 1));
    this.mod = null; this.group = new THREE.Group(); this.group.name = "terrain";
    const self = this;
    this.view = {
      heightAt: (x, z) => self.heightAt(x, z),
      normalAt: (x, z) => self.normalAt(x, z),
      materialAt: (x, z) => self.materialWeights(x, z),
      get kind() { return "heightmap"; },
    };
  }
  async load() {
    if (this.def.generator) { try { this.mod = await loadModule(this.def.generator); } catch (e) { fault("terrain generator", e); } }
    if (this.def.material?.kind === "scripted" && this.def.material.script) { try { this.matMod = await loadModule(this.def.material.script); } catch (e) { fault("terrain material", e); } }
    this.build();
  }
  seedOffset = (n) => this.seed * 7919 + n * 104729;
  rawHeight(x, z) {
    let h = 0;
    if (this.mod?.heightAt) { try { h = this.mod.heightAt({ x, z, noise, seed: this.seed, seedOffset: this.seedOffset, params: this.def.params ?? {} }); } catch (e) { fault("heightAt", e); this.mod = { ...this.mod, heightAt: null }; } }
    if (!isFinite(h)) h = 0;
    for (const m of Object.values(this.def.marks || {})) {
      if (m.kind !== "flatten") continue;
      const dx = x - (m.center?.x ?? 0), dz = z - (m.center?.z ?? 0);
      let d;
      const sh = m.shape || { kind: "circle", radius: 4 };
      if (sh.kind === "circle") d = Math.hypot(dx, dz) - (sh.radius ?? 4);
      else if (sh.kind === "ellipse") d = (Math.hypot(dx / (sh.radiusX ?? 4), dz / (sh.radiusZ ?? 4)) - 1) * Math.min(sh.radiusX ?? 4, sh.radiusZ ?? 4);
      else if (sh.kind === "rectangle") { const a = -(sh.rotation ?? 0) * Math.PI / 180, rx = dx * Math.cos(a) - dz * Math.sin(a), rz = dx * Math.sin(a) + dz * Math.cos(a); d = Math.max(Math.abs(rx) - (sh.width ?? 4) / 2, Math.abs(rz) - (sh.depth ?? 4) / 2); }
      else continue;
      const f = m.falloff ?? 2;
      const w = d <= 0 ? 1 : d >= f ? 0 : 1 - smooth(d / f);
      if (w <= 0) continue;
      const target = typeof m.height === "number" ? m.height : (m.height?.terrain ?? 0);
      h = h + (target - h) * w;
    }
    return h;
  }
  build() {
    const mats = this.def.materials || [];
    // the walked ground
    const N = Math.round((HALF * 2) / STEP) + 1;
    this.N = N;
    const H = new Float32Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = this.rawHeight(-HALF + i * STEP, -HALF + j * STEP);
    this.H = H;
    const inner = this.gridMesh(N, STEP, -HALF, (i, j) => H[j * N + i], mats);
    // the horizon ring (below the walked ground where they overlap)
    const M = Math.round((FAR * 2) / FAR_STEP) + 1;
    const outer = this.gridMesh(M, FAR_STEP, -FAR, (i, j) => { const x = -FAR + i * FAR_STEP, z = -FAR + j * FAR_STEP; const inside = Math.abs(x) < HALF - FAR_STEP && Math.abs(z) < HALF - FAR_STEP; return this.rawHeight(x, z) - (inside ? 3 : 0.15); }, mats);
    const mat = this.material(mats);
    for (const g of [inner, outer]) { const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; this.group.add(mesh); }
    this.place.terrain = this;
  }
  gridMesh(N, step, origin, hAt, mats) {
    const pos = new Float32Array(N * N * 3), col = new Float32Array(N * N * 3), spl = new Float32Array(N * N * 4);
    const tints = mats.map((m) => parseColor(m.tint ?? "#ffffff"));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i, x = origin + i * step, z = origin + j * step, y = hAt(i, j);
      pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    let q = 0;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeVertexNormals();
    const nor = geo.attributes.normal.array;
    for (let k = 0; k < N * N; k++) {
      const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
      const slope = 1 - nor[k * 3 + 1];
      const w = this.weights(x, z, y, slope, mats);
      let r = 0, g = 0, b = 0;
      for (let m = 0; m < mats.length && m < 4; m++) { r += tints[m].r * w[m]; g += tints[m].g * w[m]; b += tints[m].b * w[m]; spl[k * 4 + m] = w[m]; }
      if (!mats.length) { r = g = b = 0.5; spl[k * 4] = 1; }
      col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("splat", new THREE.BufferAttribute(spl, 4));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    return geo;
  }
  weights(x, z, y, slope, mats) {
    const out = new Array(Math.max(1, mats.length)).fill(0);
    let w = null;
    if (this.mod?.materialAt) { try { w = this.mod.materialAt({ x, z, worldHeight: y, height: y, slope, noise, seed: this.seed, seedOffset: this.seedOffset }); } catch (e) { fault("materialAt", e); this.mod = { ...this.mod, materialAt: null }; } }
    if (w && typeof w === "object") {
      let sum = 0;
      mats.forEach((m, i) => { const v = Math.max(0, +w[m.id] || 0); out[i] = v; sum += v; });
      if (sum > 0) for (let i = 0; i < out.length; i++) out[i] /= sum; else out[0] = 1;
    } else if (typeof w === "string") { const i = mats.findIndex((m) => m.id === w); out[Math.max(0, i)] = 1; }
    else out[0] = 1;
    return out;
  }
  materialWeights(x, z) { const y = this.heightAt(x, z), n = this.normalAt(x, z); const w = this.weights(x, z, y, 1 - n.y, this.def.materials || []); const o = {}; (this.def.materials || []).forEach((m, i) => (o[m.id] = w[i])); return o; }
  material(mats) {
    // the engine's own ground: each layer's picture, tinted, blended by the generator's weights
    const sp = TSL.attribute("splat", "vec4");
    const pw = TSL.positionWorld;
    let color = null;
    mats.slice(0, 4).forEach((m, i) => {
      const t = assets.texture(m.albedo, { repeat: true });
      const scale = 1 / (4 * (m.textureScale ?? 1));
      const tint = parseColor(m.tint ?? "#ffffff");
      const layer = TSL.texture(t, pw.xz.mul(scale)).rgb.mul(TSL.vec3(tint.r, tint.g, tint.b)).mul(1.6);
      const term = layer.mul(sp.element(i));
      color = color ? color.add(term) : term;
    });
    const ground = { color: color ?? TSL.vertexColor().rgb, normal: undefined, roughness: TSL.float(0.92), metalness: TSL.float(0), emissive: TSL.vec3(0, 0, 0) };
    if (this.matMod?.material) {
      try {
        const vis = {};
        const ctx = makeMaterialCtx(this.engine, this.def.material, vis, { terrain: { ground }, map: null });
        const m = this.matMod.material(ctx);
        if (m) return m;
      } catch (e) { fault("terrain material script", e); }
    }
    const m = new MeshStandardNodeMaterial();
    m.colorNode = ground.color; m.roughnessNode = ground.roughness;
    return m;
  }
  heightAt(x, z) {
    const N = this.N, H = this.H;
    if (!H) return 0;
    const fx = (x + HALF) / STEP, fz = (z + HALF) / STEP;
    if (fx < 0 || fz < 0 || fx >= N - 1 || fz >= N - 1) return this.rawHeight(x, z);
    const i = Math.floor(fx), j = Math.floor(fz), tx = fx - i, tz = fz - j;
    const a = H[j * N + i], b = H[j * N + i + 1], c = H[(j + 1) * N + i], d = H[(j + 1) * N + i + 1];
    // the same two triangles the mesh draws
    if (tx + tz <= 1) return a + (b - a) * tx + (c - a) * tz;
    return d + (c - d) * (1 - tx) + (b - d) * (1 - tz);
  }
  normalAt(x, z) {
    const e = 0.75, hx = this.heightAt(x + e, z) - this.heightAt(x - e, z), hz = this.heightAt(x, z + e) - this.heightAt(x, z - e);
    const n = new THREE.Vector3(-hx, 2 * e, -hz).normalize();
    return { x: n.x, y: n.y, z: n.z };
  }
  raycast() { return null; } // the walked ground is a collider in the place's physics world
  addCollider(world) {
    const N = this.N, H = this.H;
    const v = new Float32Array(N * N * 3);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * N + i; v[k * 3] = -HALF + i * STEP; v[k * 3 + 1] = H[k]; v[k * 3 + 2] = -HALF + j * STEP; }
    const idx = new Uint32Array((N - 1) * (N - 1) * 6);
    let q = 0;
    for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
    world.createCollider(RAPIER.ColliderDesc.trimesh(v, idx), body);
  }
}
function smooth(t) { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }
function hashSeed(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// ------------------------------------------------------------------ vec helpers for "y: {terrain: n}"
export function resolveY(place, p) {
  if (p && typeof p.y === "object" && p.y && "terrain" in p.y) return { x: p.x, y: (place?.terrain?.heightAt(p.x, p.z) ?? 0) + (+p.y.terrain || 0), z: p.z };
  return p;
}
