// Super Robot DOOM · offline runtime: what an object looks like. Primitives, the creator's scripted meshes and
// materials, sprites, vector signs, text panels, lights and stand-in figures, built as three.js objects.
// Original code for this port, written from the field shapes in the game's tree and Spawn's public API reference.
import * as THREE from "three";
import * as TSL from "three/tsl";
import { MeshStandardNodeMaterial, MeshBasicNodeMaterial } from "three";
import { parseColor, toColor, cssColor, DEG, treePath, clone } from "./spec.js";
import { modSync, loadModule, fault, report, mulberry32, unwrap } from "./core.js";
import * as assets from "./assets.js";

const { texture: texNode, uniform, attribute, uv, vec2, vec3, vec4, float } = TSL;

// ------------------------------------------------------------------ caches
const geoCache = new Map();
const matCache = new Map();
const scriptedCache = new Map(); // script|params|seed|quality -> { parts:[{geometry, albedo, mode}], bones, tris }
const stable = (v) => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((y) => [y, x[y]])) : x));

// ------------------------------------------------------------------ primitives
const FLAT = new Set(["plane", "circle", "ring", "torus"]);
function primitiveGeometry(p) {
  const k = p.kind || "box";
  switch (k) {
    case "cube": { const s = p.size ?? 1; return new THREE.BoxGeometry(s, s, s); }
    case "box": return new THREE.BoxGeometry(p.width ?? 1, p.height ?? 1, p.depth ?? 1, p.widthSegments ?? 1, p.heightSegments ?? 1, p.depthSegments ?? 1);
    case "sphere": return new THREE.SphereGeometry(p.radius ?? 0.5, p.widthSegments ?? 24, p.heightSegments ?? 16, p.phiStart ?? 0, p.phiLength ?? Math.PI * 2, p.thetaStart ?? 0, p.thetaLength ?? Math.PI);
    case "cylinder": { const r = p.radius ?? 0.5; return new THREE.CylinderGeometry(p.radiusTop ?? r, p.radiusBottom ?? r, p.height ?? 1, p.radialSegments ?? 24, p.heightSegments ?? 1, !!p.openEnded, p.thetaStart ?? 0, p.thetaLength ?? Math.PI * 2); }
    case "frustum": return new THREE.CylinderGeometry(p.radiusTop ?? 0.3, p.radiusBottom ?? 0.5, p.height ?? 1, p.segments ?? 24);
    case "hollowCylinder": { const o = p.outerRadius ?? 0.5, i = p.innerRadius ?? 0.4, h = p.height ?? 1; const s = new THREE.Shape(); s.absarc(0, 0, o, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absarc(0, 0, i, 0, Math.PI * 2, true); s.holes.push(hole); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: p.radialSegments ?? 32 }); g.rotateX(-Math.PI / 2); return g; }
    case "capsule": return new THREE.CapsuleGeometry(p.radius ?? 0.5, (p.halfHeight ?? (p.height != null ? p.height / 2 : 0.5)) * 2, p.capSegments ?? 6, p.radialSegments ?? 16);
    case "plane": return new THREE.PlaneGeometry(p.width ?? 1, p.height ?? 1, p.widthSegments ?? 1, p.heightSegments ?? 1);
    case "torus": return new THREE.TorusGeometry(p.radius ?? 0.5, p.tube ?? 0.15, p.radialSegments ?? 12, p.tubularSegments ?? 48, (p.arc ?? 360) > 7 ? (p.arc ?? 360) * DEG : p.arc);
    case "torusKnot": return new THREE.TorusKnotGeometry(p.radius ?? 0.5, p.tube ?? 0.15, p.tubularSegments ?? 64, p.radialSegments ?? 8, p.p ?? 2, p.q ?? 3);
    case "cone": return new THREE.ConeGeometry(p.radius ?? 0.5, p.height ?? 1, p.radialSegments ?? 24, p.heightSegments ?? 1, !!p.openEnded, p.thetaStart ?? 0, p.thetaLength ?? Math.PI * 2);
    case "pyramid": return new THREE.ConeGeometry(p.radius ?? (p.width ?? 1) * 0.7071, p.height ?? 1, p.segments ?? 4, 1, false, p.thetaStart ?? Math.PI / 4);
    case "ring": return new THREE.RingGeometry(p.innerRadius ?? 0.25, p.outerRadius ?? 0.5, p.thetaSegments ?? 32, p.phiSegments ?? 1, p.thetaStart ?? 0, p.thetaLength ?? Math.PI * 2);
    case "circle": return new THREE.CircleGeometry(p.radius ?? 0.5, p.segments ?? 32, p.thetaStart ?? 0, p.thetaLength ?? Math.PI * 2);
    case "octahedron": return new THREE.OctahedronGeometry(p.radius ?? 0.5, p.detail ?? 0);
    case "tetrahedron": return new THREE.TetrahedronGeometry(p.radius ?? 0.5, p.detail ?? 0);
    case "icosahedron": return new THREE.IcosahedronGeometry(p.radius ?? 0.5, p.detail ?? 0);
    case "dodecahedron": return new THREE.DodecahedronGeometry(p.radius ?? 0.5, p.detail ?? 0);
    case "hemisphere": { const g = new THREE.SphereGeometry(p.radius ?? 0.5, p.segments ?? 24, Math.max(4, (p.segments ?? 24) >> 1), 0, Math.PI * 2, 0, Math.PI / 2); if (p.direction === "down") g.rotateX(Math.PI); return g; }
    case "ellipsoid": { const g = new THREE.SphereGeometry(1, p.widthSegments ?? 24, p.heightSegments ?? 16); g.scale(p.radiusX ?? 0.5, p.radiusY ?? 0.5, p.radiusZ ?? 0.5); return g; }
    case "superellipsoid": { const g = new THREE.SphereGeometry(1, p.segments ?? 24, p.segments ?? 16); g.scale(p.a ?? 0.5, p.b ?? 0.5, p.c ?? 0.5); return g; }
    case "lathe": return new THREE.LatheGeometry((p.points || []).map(([x, y]) => new THREE.Vector2(x, y)), p.segments ?? 24, p.phiStart ?? 0, p.phiLength ?? Math.PI * 2);
    case "tube": {
      const pts = (p.points || []).map((q) => new THREE.Vector3(q[0], q[1], q[2]));
      if (pts.length < 2) return new THREE.BufferGeometry();
      const curve = p.straight ? new THREE.CurvePath() : new THREE.CatmullRomCurve3(pts, !!p.closed);
      if (p.straight) for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      return new THREE.TubeGeometry(curve, p.tubularSegments ?? Math.max(8, pts.length * 8), p.radius ?? 0.1, p.radialSegments ?? 8, !!p.closed);
    }
    case "extrude": {
      if (!Array.isArray(p.shape)) return new THREE.BoxGeometry(1, 1, 1);
      const s = new THREE.Shape(p.shape.map(([x, y]) => new THREE.Vector2(x, y)));
      for (const h of p.holes || []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
      return new THREE.ExtrudeGeometry(s, { depth: p.depth ?? 0.2, bevelEnabled: !!p.bevelEnabled, bevelThickness: p.bevelThickness ?? 0.02, bevelSize: p.bevelSize ?? 0.02, bevelSegments: p.bevelSegments ?? 2, curveSegments: p.curveSegments ?? 12 });
    }
    case "arch": case "archway": case "squareArch": {
      const w = p.width ?? 2, h = p.height ?? 3, d = p.depth ?? 0.4, t = p.thickness ?? 0.3;
      const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
      const hole = new THREE.Path(), iw = w / 2 - t, ih = h - t;
      if (k === "squareArch") { const aw = (p.archWidth ?? w - 2 * t) / 2, ah = p.archHeight ?? ih; hole.moveTo(-aw, 0); hole.lineTo(aw, 0); hole.lineTo(aw, ah); hole.lineTo(-aw, ah); hole.closePath(); }
      else { hole.moveTo(-iw, 0); hole.lineTo(iw, 0); hole.lineTo(iw, Math.max(0, ih - iw)); hole.absarc(0, Math.max(0, ih - iw), iw, 0, Math.PI, false); hole.lineTo(-iw, 0); }
      s.holes.push(hole);
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: p.segments ?? 16 }); g.translate(0, 0, -d / 2); return g;
    }
    case "wall": {
      const w = p.width ?? 4, h = p.height ?? 3, d = p.depth ?? 0.2;
      if (!p.holes?.length) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, h / 2, 0); return g; }
      const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
      for (const o of p.holes) { const y0 = o.bottomY ?? o.y ?? 0, hp = new THREE.Path(); hp.moveTo(o.x - o.w / 2, y0); hp.lineTo(o.x + o.w / 2, y0); hp.lineTo(o.x + o.w / 2, y0 + o.h); hp.lineTo(o.x - o.w / 2, y0 + o.h); hp.closePath(); s.holes.push(hp); }
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); if (p.facing === "x") g.rotateY(Math.PI / 2); return g;
    }
    default: report(`primitive kind ${k} drawn as a box`); return new THREE.BoxGeometry(1, 1, 1);
  }
}
// built-in primitives stand on their feet (the bottom centre); flat ones and pivot:center sit on their middle
function placedPrimitive(p, pivot) {
  const key = stable(p) + "|" + (pivot === "center" ? "c" : pivot === "top" ? "t" : "f");
  let g = geoCache.get(key);
  if (g) return g;
  g = primitiveGeometry(p);
  g.computeBoundingBox();
  const b = g.boundingBox;
  if (b && isFinite(b.min.x)) {
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, cy = (b.min.y + b.max.y) / 2;
    if (pivot === "center" || (FLAT.has(p.kind) && pivot == null)) g.translate(-cx, -cy, -cz);
    else if (pivot === "top") g.translate(-cx, -b.max.y, -cz);
    else if (p.kind !== "wall" && p.kind !== "arch" && p.kind !== "archway" && p.kind !== "squareArch") g.translate(-cx, -b.min.y, -cz);
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  geoCache.set(key, g);
  return g;
}

// ------------------------------------------------------------------ material specs
const SIDE = { double: THREE.DoubleSide, back: THREE.BackSide, front: THREE.FrontSide };
function repeatOf(spec) { const r = spec.repeat ?? spec.textureRepeat; if (r == null) return null; if (typeof r === "number") return [r, r]; if (Array.isArray(r)) return [r[0] ?? 1, r[1] ?? r[0] ?? 1]; return [r.x ?? 1, r.y ?? 1]; }
export function materialFromSpec(spec = {}, opts = {}) {
  spec = unwrap(spec) || {};
  const key = stable(spec) + "|" + (opts.vertexColors ? "vc" : "") + (opts.basic ? "b" : "");
  let m = matCache.get(key);
  if (m) return m;
  const unlit = spec.unlit || spec.kind === "basic" || spec.lit === false || opts.basic;
  m = unlit ? new MeshBasicNodeMaterial() : new MeshStandardNodeMaterial();
  const c = parseColor(spec.color ?? "#ffffff");
  m.color.setRGB(c.r, c.g, c.b);
  if (!unlit) {
    m.roughness = spec.roughness ?? 0.8;
    m.metalness = spec.metalness ?? 0;
    if (spec.emissive != null) { const e = parseColor(spec.emissive); m.emissive.setRGB(e.r, e.g, e.b); m.emissiveIntensity = spec.emissiveIntensity ?? 1; }
    if (spec.flatShading) m.flatShading = true;
  }
  const opacity = (spec.opacity ?? 1) * (c.a ?? 1);
  if (spec.transparent || opacity < 1) { m.transparent = true; m.opacity = opacity; m.depthWrite = spec.depthWrite ?? false; }
  if (spec.depthWrite === false) m.depthWrite = false;
  if (spec.depthTest === false) m.depthTest = false;
  if (spec.alphaTest != null) m.alphaTest = spec.alphaTest;
  m.side = SIDE[spec.side] ?? (opts.side ?? THREE.FrontSide);
  if (spec.blending === "additive" || spec.blend === "add") { m.blending = THREE.AdditiveBlending; m.transparent = true; m.depthWrite = false; }
  const tex = spec.texture || spec.map || spec.albedo;
  if (tex) {
    const t = assets.texture(typeof tex === "object" ? tex.texture || tex.url : tex, { pixel: spec.filter === "pixel", repeat: true });
    const rep = repeatOf(spec);
    const tn = texNode(t, rep ? uv().mul(vec2(rep[0], rep[1])) : uv());
    m.colorNode = tn.rgb.mul(TSL.materialColor ?? vec3(c.r, c.g, c.b));
    if (spec.alphaTest != null || spec.transparent) m.opacityNode = tn.a.mul(opacity);
  }
  if (opts.vertexColors) {
    const vc = attribute("color", "vec4");
    m.colorNode = (m.colorNode ?? vec3(c.r, c.g, c.b)).mul(vc.rgb);
  }
  m.userData.spec = spec;
  matCache.set(key, m);
  return m;
}

// ------------------------------------------------------------------ the scripted material ctx
function texHandle(t) {
  const h = {
    isTexture: true, raw: t,
    get colorSpace() { return t.colorSpace; }, set colorSpace(v) { t.colorSpace = v; t.needsUpdate = true; },
    get wrapS() { return t.wrapS; }, set wrapS(v) { t.wrapS = v; },
    get wrapT() { return t.wrapT; }, set wrapT(v) { t.wrapT = v; },
    get magFilter() { return t.magFilter; }, set magFilter(v) { t.magFilter = v; },
    get minFilter() { return t.minFilter; }, set minFilter(v) { t.minFilter = v; },
    sample(c) {
      if (t.isDataArrayTexture) {
        const n = texNode(t.userData.replacement ?? t, c.xy).depth(c.z);
        if (!t.userData.replacement) (t.userData.onReplace ??= []).push((nt) => { n.value = nt; });
        return n;
      }
      return texNode(t, c);
    },
    get node() { return texNode(t); },
  };
  return h;
}
export function makeMaterialCtx(engine, spec, vis, extra = {}) {
  const params = clone(unwrap(spec.params) || {});
  const uniforms = (vis.uniforms ??= new Map());
  const ctx = {
    params, quality: engine.quality, device: engine.device, lod: 1,
    param(name, def = 0) {
      let u = uniforms.get(name);
      if (!u) { const v = params[name]; u = uniform(typeof v === "number" ? v : typeof v === "boolean" ? +v : +def || 0); uniforms.set(name, u); }
      return u;
    },
    texture(ref, o = {}) {
      if (Array.isArray(ref)) return texHandle(assets.textureArray(ref.map((r) => String(r)), { pixel: o.filter === "pixel" }));
      return texHandle(assets.texture(String(ref), { repeat: o.wrap !== "clamp", pixel: o.filter === "pixel" }));
    },
    random: mulberry32(1234),
    ...extra,
  };
  return ctx;
}
function runMaterialScript(engine, mod, spec, vis, extra) {
  const ctx = makeMaterialCtx(engine, spec, vis, extra);
  const m = mod.material(ctx);
  if (!m) return null;
  if (m.side === THREE.FrontSide && extra.side != null) m.side = extra.side;
  return m;
}

// ------------------------------------------------------------------ the scripted geometry recorder
class GeoRecorder {
  constructor(params, seed, quality, forCollider) {
    this.params = params; this.quality = quality; this.lod = 1; this.forCollider = forCollider;
    this.rng = mulberry32((seed ?? 1) * 2654435761 >>> 0);
    this.cur = { color: [1, 1, 1, 1], emis: [0, 0, 0], rough: 0.8, metal: 0, smooth: false, albedo: null, bone: "" };
    this.tris = []; // { v:[9], c, e, r, m, s, a, bone, corners:[i,i,i] }
    this.corner = 0;
    const self = this;
    this.ctx = {
      params, quality, lod: 1, seed: seed ?? 1,
      device: { quality, class: "desktop" },
      random: () => self.rng(),
      tri(...a) { self.addTri(a, 0, 3, 6, [self.corner, self.corner + 1, self.corner + 2]); self.corner += 3; },
      quad(...a) { const c = self.corner; self.addTri(a, 0, 3, 6, [c, c + 1, c + 2]); self.addTri(a, 0, 6, 9, [c, c + 2, c + 3]); self.corner += 4; self.quads = true; },
      color(c, alpha) { const p = parseColor(c); self.cur.color = [p.r, p.g, p.b, alpha ?? p.a ?? 1]; },
      emissive(c) { if (c == null) self.cur.emis = [0, 0, 0]; else { const p = parseColor(c); self.cur.emis = [p.r, p.g, p.b]; } },
      roughness(v) { self.cur.rough = +v; },
      metalness(v) { self.cur.metal = +v; },
      smooth() { self.cur.smooth = true; },
      flat() { self.cur.smooth = false; },
      albedo(t) { self.cur.albedo = t == null ? null : typeof t === "string" ? { texture: t, pbr: true } : { texture: t.texture, pbr: t.pbr !== false }; },
      sway() {}, bone(name) { self.cur.bone = String(name || ""); },
      canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c.getContext("2d"); },
      groundY: 0, groundNormal: { x: 0, y: 1, z: 0 },
      instances() {}, socket() {},
    };
  }
  addTri(a, i0, i1, i2, corners) {
    const v = [a[i0], a[i0 + 1], a[i0 + 2], a[i1], a[i1 + 1], a[i1 + 2], a[i2], a[i2 + 1], a[i2 + 2]].map((x) => +x || 0);
    const c = this.cur;
    this.tris.push({ v, c: c.color, e: c.emis, r: c.rough, m: c.metal, s: c.smooth, a: c.albedo, bone: c.bone, corners });
  }
  // one BufferGeometry per albedo + blend mode (+ bone)
  finish(ret) {
    const uvs = ret && ret.uvs, normals = ret && ret.normals;
    const totalCorners = this.corner;
    const uvAt = (t, j, triIndex) => {
      if (!uvs) return null;
      if (uvs.length >= this.tris.length * 6) return [uvs[triIndex * 6 + j * 2], uvs[triIndex * 6 + j * 2 + 1]];
      if (uvs.length >= totalCorners * 2) { const k = t.corners[j]; return [uvs[k * 2], uvs[k * 2 + 1]]; }
      return null;
    };
    const groups = new Map();
    this.tris.forEach((t, i) => {
      const mode = t.c[3] < 0.999 ? "blend" : t.a ? "cut" : "solid";
      const k = (t.a ? t.a.texture : "") + "|" + mode + "|" + (t.a?.pbr ? 1 : 0) + "|" + t.bone;
      let g = groups.get(k);
      if (!g) groups.set(k, (g = { albedo: t.a, mode, bone: t.bone, list: [] }));
      g.list.push(i);
    });
    const parts = [];
    for (const g of groups.values()) {
      const n = g.list.length * 3;
      const pos = new Float32Array(n * 3), col = new Float32Array(n * 4), emi = new Float32Array(n * 3), rm = new Float32Array(n * 2), uv = new Float32Array(n * 2), nor = new Float32Array(n * 3);
      let smoothAny = false, hasEmis = false;
      g.list.forEach((ti, q) => {
        const t = this.tris[ti];
        for (let j = 0; j < 3; j++) {
          const o = q * 3 + j;
          pos.set(t.v.slice(j * 3, j * 3 + 3), o * 3);
          col.set(t.c, o * 4);
          emi.set(t.e, o * 3); if (t.e[0] + t.e[1] + t.e[2] > 0) hasEmis = true;
          rm[o * 2] = t.r; rm[o * 2 + 1] = t.m;
          const u = uvAt(t, j, ti); if (u) { uv[o * 2] = u[0]; uv[o * 2 + 1] = u[1]; }
          if (normals && normals.length >= this.tris.length * 9) nor.set(normals.slice(ti * 9 + j * 3, ti * 9 + j * 3 + 3), o * 3);
        }
        if (t.s) smoothAny = true;
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(col, 4));
      geo.setAttribute("emis", new THREE.BufferAttribute(emi, 3));
      geo.setAttribute("rm", new THREE.BufferAttribute(rm, 2));
      geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
      if (normals && normals.length >= this.tris.length * 9) geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
      else {
        geo.computeVertexNormals(); // flat: the face normal
        if (smoothAny) smoothNormals(geo, g.list.map((ti) => this.tris[ti].s));
      }
      geo.computeBoundingBox(); geo.computeBoundingSphere();
      parts.push({ geometry: geo, albedo: g.albedo, mode: g.mode, bone: g.bone, hasEmis });
    }
    return parts;
  }
}
function smoothNormals(geo, smoothFlags) {
  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
  const acc = new Map(), key = (i) => `${Math.round(pos[i * 3] * 1000)},${Math.round(pos[i * 3 + 1] * 1000)},${Math.round(pos[i * 3 + 2] * 1000)}`;
  const n = pos.length / 3;
  for (let i = 0; i < n; i++) { if (!smoothFlags[(i / 3) | 0]) continue; const k = key(i); let a = acc.get(k); if (!a) acc.set(k, (a = [0, 0, 0])); a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2]; }
  for (let i = 0; i < n; i++) { if (!smoothFlags[(i / 3) | 0]) continue; const a = acc.get(key(i)); const l = Math.hypot(a[0], a[1], a[2]) || 1; nor[i * 3] = a[0] / l; nor[i * 3 + 1] = a[1] / l; nor[i * 3 + 2] = a[2] / l; }
}

// a recorder used by colliders: tris only
export function runColliderScript(mod, prim, quality) {
  const rec = new GeoRecorder(clone(prim.params || {}), prim.seed, quality, true);
  let ret;
  try { ret = mod.collider(rec.ctx); } catch (e) { fault(`collider ${prim.script}`, e); return { shapes: [], tris: null }; }
  const shapes = ret == null ? [] : Array.isArray(ret) ? ret : [ret];
  return { shapes: shapes.filter(Boolean), tris: rec.tris.length ? rec.tris.map((t) => t.v) : null, returnedNull: ret == null && !rec.tris.length };
}
export function scriptedMeshTris(engine, prim) {
  const sc = getScripted(engine, prim);
  return sc ? sc.parts.map((p) => p.geometry) : null;
}

function getScripted(engine, prim) {
  const path = treePath(prim.script);
  const mod = modSync.get(path);
  if (!mod) return null;
  const key = path + "|" + stable(prim.params || {}) + "|" + (prim.seed ?? "") + "|" + engine.quality;
  let sc = scriptedCache.get(key);
  if (sc) return sc;
  const rec = new GeoRecorder(clone(prim.params || {}), prim.seed, engine.quality, false);
  let ret = null, skeleton = null;
  try { if (typeof mod.geometry === "function") ret = mod.geometry(rec.ctx); } catch (e) { fault(`geometry ${path}`, e); }
  try { if (typeof mod.skeleton === "function") skeleton = mod.skeleton({ params: clone(prim.params || {}), quality: engine.quality }); } catch (e) { fault(`skeleton ${path}`, e); }
  sc = { parts: rec.finish(ret), skeleton, path };
  scriptedCache.set(key, sc);
  return sc;
}

const partMats = new Map();
function scriptedPartMaterial(part, side = THREE.DoubleSide) {
  const key = (part.albedo ? part.albedo.texture : "") + "|" + part.mode + "|" + (part.albedo?.pbr ? 1 : 0) + "|" + part.hasEmis + "|" + side;
  let m = partMats.get(key);
  if (m) return m;
  m = new MeshStandardNodeMaterial();
  const vc = attribute("color", "vec4");
  let col = vc.rgb, alpha = vc.a;
  if (part.albedo) {
    const t = assets.texture(part.albedo.texture, { repeat: true });
    const s = texNode(t, uv());
    col = col.mul(s.rgb); alpha = alpha.mul(s.a);
  }
  m.colorNode = col;
  const rm = attribute("rm", "vec2");
  m.roughnessNode = rm.x; m.metalnessNode = rm.y;
  if (part.hasEmis) m.emissiveNode = attribute("emis", "vec3");
  if (part.mode === "blend") { m.transparent = true; m.opacityNode = alpha; m.depthWrite = false; }
  else if (part.mode === "cut") { m.opacityNode = alpha; m.alphaTest = 0.5; }
  m.side = side;
  partMats.set(key, m);
  return m;
}

// ------------------------------------------------------------------ text panels (world "ui") and vector signs
function svgImage(svg) { return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg); }); }
function metres(v) { if (v == null) return null; const m = String(v).match(/([\d.]+)\s*m\b/); return m ? +m[1] : null; }
function buildVector(svg) {
  const g = new THREE.Group();
  const vb = svg.match(/viewBox=['"]([\d.\s-]+)['"]/);
  const [, , vw, vh] = vb ? vb[1].trim().split(/\s+/).map(Number) : [0, 0, 100, 100];
  const w = metres(svg.match(/\swidth=['"]([^'"]+)['"]/)?.[1]) ?? vw / 100, h = w * (vh / vw);
  const fixed = svg.replace(/font-family=['"]display['"]/g, "font-family='monospace'").replace(/(<svg[^>]*?)\swidth=['"][^'"]+['"]/, `$1 width='${Math.round(vw * 4)}'`).replace(/(<svg[^>]*?)\sheight=['"][^'"]+['"]/, "$1").replace(/<svg/, (m) => (/xmlns=/.test(svg) ? m : m + " xmlns='http://www.w3.org/2000/svg'")).replace(/(<svg[^>]*?)>/, `$1 height='${Math.round(vh * 4)}'>`);
  const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new MeshBasicNodeMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  mat.alphaTest = 0.02;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  plane.position.y = h / 2;
  svgImage(fixed).then((im) => { const c = document.createElement("canvas"); c.width = im.width || vw * 4; c.height = im.height || vh * 4; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); tex.image = c; tex.needsUpdate = true; }).catch(() => report("vector sign failed to draw"));
  g.add(plane);
  g.userData.billboard = /billboard=['"]yaw['"]/.test(svg) ? "yaw" : null;
  return g;
}
function buildPanel(html, ent) {
  // a world panel's words, drawn once onto a canvas (plain text in the panel's own colours)
  const root = html.match(/<div([^>]*)>/i)?.[1] || "";
  const style = root.match(/style=["']([^"']*)["']/i)?.[1] || "";
  const face = root.match(/face=["'](\w+)["']/i)?.[1] || "front";
  const css = Object.fromEntries(style.split(";").map((s) => s.split(":").map((x) => x && x.trim())).filter((x) => x[0]));
  const pxW = parseFloat(css.width) || 1600, pxH = parseFloat(css.height) || 0;
  const fontPx = parseFloat(css["font-size"]) || 100;
  const lines = html.replace(/<br\s*\/?>/gi, "\n").replace(/<\/div>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").split("\n").map((s) => s.trim()).filter(Boolean);
  const scale = Math.min(1, 1024 / pxW);
  const W = Math.round(pxW * scale), fs = Math.max(8, fontPx * scale);
  const H = Math.round(pxH ? pxH * scale : (lines.length * fs * 1.25 + fs));
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  if (css.background) { g.fillStyle = css.background; g.fillRect(0, 0, W, H); }
  g.fillStyle = css.color || "#ffffff"; g.font = `${css["font-weight"] || ""} ${fs}px ${/mono/.test(css["font-family"] || "") ? "monospace" : "'Geist Pixel Square', monospace"}`;
  g.textAlign = css["text-align"] === "center" ? "center" : "left"; g.textBaseline = "top";
  lines.forEach((l, i) => g.fillText(l, g.textAlign === "center" ? W / 2 : fs * 0.5, fs * 0.5 + i * fs * 1.25, W - fs));
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  // the panel's size on the object: width="Nm", or the host box's face
  let wm = metres(root.match(/width=["']([^"']+)["']/i)?.[1]);
  const p = ent.props.primitive;
  const hostW = p?.kind === "box" ? (face === "top" || face === "bottom" ? p.width : face === "left" || face === "right" ? p.depth : p.width) : null;
  wm = wm ?? hostW ?? 2;
  const hm = wm * H / W;
  const mat = new MeshBasicNodeMaterial({ map: tex, transparent: !css.background, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wm, hm), mat);
  const hh = p?.kind === "box" ? (p.height ?? 1) : 0, hd = p?.kind === "box" ? (p.depth ?? 1) : 0, hw = p?.kind === "box" ? (p.width ?? 1) : 0;
  const lift = p?.kind === "box" ? hh / 2 : hm / 2;
  if (face === "front") mesh.position.set(0, lift, hd / 2 + 0.005);
  else if (face === "back") { mesh.position.set(0, lift, -hd / 2 - 0.005); mesh.rotation.y = Math.PI; }
  else if (face === "top") { mesh.position.set(0, hh + 0.005, 0); mesh.rotation.x = -Math.PI / 2; }
  else if (face === "left") { mesh.position.set(-hw / 2 - 0.005, lift, 0); mesh.rotation.y = -Math.PI / 2; }
  else if (face === "right") { mesh.position.set(hw / 2 + 0.005, lift, 0); mesh.rotation.y = Math.PI / 2; }
  return mesh;
}

// ------------------------------------------------------------------ stand-in figures for Spawn library models (original, procedural)
function standInFigure(name) {
  const n = String(name).toLowerCase();
  const g = new THREE.Group();
  const mat = (c, r = 0.7, m = 0) => materialFromSpec({ color: c, roughness: r, metalness: m });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  let suit = "#d8772a", skin = "#c99a78", hair = "#2a2018", trim = "#2a2a30";
  if (/scientist|lab coat/.test(n)) { suit = "#e8eaee"; hair = "#d9d4c8"; trim = "#1c1c24"; }
  if (/centaur/.test(n)) { suit = "#2f4a32"; hair = "#e8e6e0"; trim = "#8a2020"; }
  const centaur = /centaur/.test(n);
  const base = centaur ? 1.05 : 0;
  if (centaur) { // the horse body: barrel, four legs, black-and-white
    const hide = mat("#efe9df"), patch = mat("#1a1a1c");
    const barrel = add(new THREE.CapsuleGeometry(0.42, 1.2, 4, 12), hide, 0, 1.15, 0.25); barrel.rotation.x = Math.PI / 2;
    add(new THREE.SphereGeometry(0.3, 10, 8), patch, 0.18, 1.3, 0.55);
    for (const [x, z] of [[-0.25, -0.35], [0.25, -0.35], [-0.25, 0.85], [0.25, 0.85]]) add(new THREE.CylinderGeometry(0.08, 0.07, 1.0, 8), z > 0 ? patch : hide, x, 0.5, z);
  }
  // torso, legs, arms, head
  if (!centaur) { add(new THREE.CapsuleGeometry(0.1, 0.7, 4, 8), mat(trim), -0.12, 0.45, 0); add(new THREE.CapsuleGeometry(0.1, 0.7, 4, 8), mat(trim), 0.12, 0.45, 0); }
  const torso = add(new THREE.CapsuleGeometry(0.22, 0.45, 4, 12), mat(suit), 0, base + 1.15, 0);
  if (/scientist/.test(n)) { const coat = add(new THREE.CylinderGeometry(0.26, 0.34, 0.9, 14, 1, true), mat("#f4f4f6"), 0, base + 0.75, 0); coat.material.side = THREE.DoubleSide; }
  add(new THREE.CapsuleGeometry(0.07, 0.5, 4, 8), mat(suit), -0.32, base + 1.15, 0).rotation.z = 0.15;
  add(new THREE.CapsuleGeometry(0.07, 0.5, 4, 8), mat(suit), 0.32, base + 1.15, 0).rotation.z = -0.15;
  add(new THREE.SphereGeometry(0.15, 14, 12), mat(skin), 0, base + 1.62, 0);
  add(new THREE.SphereGeometry(0.16, 14, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(hair), 0, base + 1.65, 0.01);
  if (/centaur/.test(n)) { const sword = add(new THREE.BoxGeometry(0.05, 1.1, 0.03), mat("#9a9aa4", 0.3, 0.9), 0.1, base + 1.25, 0.25); sword.rotation.z = 0.7; }
  if (/scientist/.test(n)) add(new THREE.BoxGeometry(0.22, 0.3, 0.02), mat("#20242c", 0.3), 0.2, base + 1.05, -0.2);
  torso.userData.standIn = true;
  g.userData.standIn = name;
  return g;
}

// ------------------------------------------------------------------ the builder
export class Builder {
  constructor(engine, render) {
    this.engine = engine; this.render = render;
    this.billboards = new Set(); // { ent, node, mode }
    this.lights = new Set();     // virtual lights (render pools them)
    this.waiting = new Map();    // script path -> Set(ent): rebuilt when the script lands
  }
  wait(ent, path) {
    let s = this.waiting.get(path);
    if (!s) { this.waiting.set(path, (s = new Set())); loadModule(path).then(() => { const set = this.waiting.get(path); this.waiting.delete(path); for (const e of set || []) if (!e.destroyed) this.build(e); }).catch(() => this.waiting.delete(path)); }
    s.add(ent);
  }
  dispose(ent) {
    if (ent.vis) { for (const b of ent.vis.billboards || []) this.billboards.delete(b); for (const l of ent.vis.lights || []) this.lights.delete(l); }
    if (ent.visualRoot) ent.visualRoot.removeFromParent();
    ent.visualRoot = null; ent.vis = null;
  }
  // a param-only change to a scripted material reaches its uniforms without a rebuild
  tryParams(ent, key) {
    const vis = ent.vis; if (!vis || !vis.uniforms || vis.matKey == null) return false;
    const spec = key === "sprite" ? ent.props.sprite?.material : ent.props.material;
    if (!spec || spec.kind !== "scripted") return false;
    const shape = stable({ ...spec, params: undefined }) + (key === "sprite" ? stable({ ...ent.props.sprite, material: undefined }) : "");
    if (shape !== vis.matShape) return false;
    const p = spec.params || {};
    for (const [k, v] of Object.entries(p)) {
      const u = vis.uniforms.get(k);
      if (u) { const n = typeof v === "number" ? v : typeof v === "boolean" ? +v : null; if (n == null) continue; u.value = n; }
      else if (vis.paramSnap && stable(vis.paramSnap[k]) !== stable(v) && typeof v !== "number") return false;
    }
    vis.paramSnap = clone(p);
    return true;
  }
  refresh(ent, keys) {
    if (!keys || !keys.size) return;
    let rebuild = false;
    for (const k of keys) {
      if (k === "visible") { this.applyVisible(ent); continue; }
      if (k === "castShadow" || k === "receiveShadow") { this.applyShadows(ent); continue; }
      if ((k === "sprite" || k === "material") && this.tryParams(ent, k)) continue;
      if (k === "light" && ent.vis?.lights?.length && this.updateLight(ent)) continue;
      if (k === "mixer" || k === "anim" || k === "bones") { if (ent.vis?.rig) ent.vis.rig.dirty = true; continue; }
      if (["physics", "audio", "fx", "morph", "pivot"].includes(k)) continue;
      rebuild = true;
    }
    if (rebuild) this.build(ent);
  }
  applyVisible(ent) { if (ent.visualRoot) ent.visualRoot.visible = ent.visible && ent.props.render !== false; for (const l of ent.vis?.lights || []) l.on = ent.visible; }
  applyShadows(ent) {
    if (!ent.visualRoot) return;
    const cs = ent.props.castShadow ?? inheritShadow(ent, "castShadow"), rs = ent.props.receiveShadow ?? inheritShadow(ent, "receiveShadow");
    ent.visualRoot.traverse((o) => { if (o.isMesh) { o.castShadow = cs !== false && !!this.render?.shadowsOn; o.receiveShadow = rs !== false; } });
  }

  build(ent) {
    const P = ent.props;
    const old = ent.visualRoot, oldVis = ent.vis;
    if (oldVis) { for (const b of oldVis.billboards || []) this.billboards.delete(b); for (const l of oldVis.lights || []) this.lights.delete(l); }
    const root = new THREE.Group();
    root.name = "vis";
    const vis = { billboards: [], lights: [], uniforms: null, matKey: null };
    ent.vis = vis;
    let pending = false;
    try {
      if (P.primitive) pending = this.buildPrimitive(ent, root, vis) || pending;
      if (P.sprite) pending = this.buildSprite(ent, root, vis) || pending;
      if (P.model) this.buildModel(ent, root, vis);
      if (P.vector) { const v = buildVector(String(P.vector)); root.add(v); if (v.userData.billboard) { const b = { ent, node: v, mode: "yaw" }; vis.billboards.push(b); this.billboards.add(b); } }
      if (P.ui && typeof P.ui === "string") root.add(buildPanel(P.ui, ent));
      if (P.light) this.buildLight(ent, root, vis);
    } catch (e) { fault(`build ${ent.id}`, e); }
    if (old) old.removeFromParent();
    ent.visualRoot = root;
    ent.obj.add(root);
    this.applyPivot(ent);
    this.applyVisible(ent);
    this.applyShadows(ent);
    return !pending;
  }
  applyPivot(ent) {
    const pv = ent.props.pivot, root = ent.visualRoot;
    if (!root || pv == null || pv === "feet" || pv === "center" || pv === "top") return;
    // a hinge: the drawn part turns about this point of its own box, its feet staying put when unturned
    const box = new THREE.Box3().setFromObject(root, true);
    if (box.isEmpty()) return;
    const a = Array.isArray(pv) ? pv : [pv.x ?? 0.5, pv.y ?? 0, pv.z ?? 0.5];
    const inv = new THREE.Matrix4().copy(ent.obj.matrixWorld).invert();
    box.applyMatrix4(inv);
    root.userData.hinge = new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, a[0]), THREE.MathUtils.lerp(box.min.y, box.max.y, a[1]), THREE.MathUtils.lerp(box.min.z, box.max.z, a[2]));
  }

  buildPrimitive(ent, root, vis) {
    const P = ent.props, prim = P.primitive;
    if (prim.kind === "scripted") {
      const path = treePath(prim.script);
      const mod = modSync.get(path);
      if (!mod) { this.wait(ent, path); return true; }
      const sc = getScripted(this.engine, prim);
      if (!sc) return true;
      const matSpec = P.material;
      let override = null;
      if (matSpec && matSpec.kind === "scripted") override = this.scriptedMaterial(ent, matSpec, vis, { part: sc.parts[0] });
      if (override === "wait") return true;
      const parts = new Map(); // bone -> Group
      const boneRoot = new THREE.Group();
      const sk = sc.skeleton;
      if (sk && typeof sk === "object") {
        // each joint a group at its pivot, nested by parent; a face rides the joint it was drawn under
        const made = {};
        const mk = (name) => {
          if (made[name]) return made[name];
          const j = sk[name] || {}, gp = new THREE.Group(); gp.name = name; made[name] = gp;
          const pv = j.pivot || [0, 0, 0];
          const par = j.parent && sk[j.parent] ? mk(j.parent) : null;
          const ppv = par ? (sk[j.parent].pivot || [0, 0, 0]) : [0, 0, 0];
          gp.position.set(pv[0] - ppv[0], pv[1] - ppv[1], pv[2] - ppv[2]);
          (par || boneRoot).add(gp);
          gp.userData.pivot = pv;
          return gp;
        };
        for (const n of Object.keys(sk)) mk(n);
        vis.rig = { joints: made, dirty: true, base: {} };
        for (const part of sc.parts) {
          const m = override || this.partMaterial(part, P.material);
          const mesh = new THREE.Mesh(part.geometry, m);
          const j = made[part.bone] || made.root || null;
          if (j) { const pv = j.userData.pivot; mesh.position.set(-pv[0], -pv[1], -pv[2]); j.add(mesh); } else boneRoot.add(mesh);
        }
      } else {
        for (const part of sc.parts) { const m = override || this.partMaterial(part, P.material); boneRoot.add(new THREE.Mesh(part.geometry, m)); }
      }
      root.add(boneRoot);
      return false;
    }
    const geo = placedPrimitive(prim, P.pivot);
    let mat;
    if (P.material && P.material.kind === "scripted") { mat = this.scriptedMaterial(ent, P.material, vis, {}); if (mat === "wait") return true; }
    else mat = materialFromSpec(P.material || {}, { side: FLAT.has(prim.kind) ? THREE.DoubleSide : THREE.FrontSide });
    const mesh = new THREE.Mesh(geo, mat);
    root.add(mesh);
    return false;
  }
  partMaterial(part, spec) {
    let m = scriptedPartMaterial(part);
    if (spec && (spec.opacity != null && spec.opacity < 1 || spec.transparent)) {
      const key = "o|" + m.uuid + "|" + (spec.opacity ?? 1);
      let mm = matCache.get(key);
      if (!mm) { mm = m.clone(); mm.transparent = true; mm.depthWrite = false; mm.opacityNode = (m.opacityNode ?? float(1)).mul(spec.opacity ?? 1); matCache.set(key, mm); }
      m = mm;
    }
    return m;
  }
  scriptedMaterial(ent, spec, vis, { part, side, sprite } = {}) {
    const path = treePath(spec.script);
    const mod = modSync.get(path);
    if (!mod) { this.wait(ent, path); return "wait"; }
    if (typeof mod.material !== "function") return materialFromSpec({});
    const extra = { side };
    if (part?.albedo) { const t = assets.texture(part.albedo.texture, { repeat: true }); extra.map = { texture: texHandle(t), uv: uv() }; }
    else if (sprite) { const t = assets.texture(sprite.texture, { pixel: sprite.filter === "pixel" }); extra.map = { texture: texHandle(t), uv: uv() }; }
    else extra.map = { texture: texHandle(assets.texture(null)), uv: uv() };
    try {
      const m = runMaterialScript(this.engine, mod, spec, vis, extra);
      vis.matKey = path;
      vis.matShape = stable({ ...spec, params: undefined }) + (sprite ? stable({ ...sprite, material: undefined }) : "");
      vis.paramSnap = clone(spec.params || {});
      if (m && side != null) m.side = side;
      if (m && part && m.side === THREE.FrontSide) m.side = THREE.DoubleSide;
      return m || materialFromSpec({});
    } catch (e) { fault(`material ${path}`, e); return materialFromSpec({}); }
  }

  buildSprite(ent, root, vis) {
    const S = ent.props.sprite;
    if (!S || !S.texture && !S.material) return false;
    let w, h;
    if (Array.isArray(S.size)) { w = +S.size[0] || 1; h = +(S.size[1] ?? S.size[0]) || 1; }
    else if (typeof S.size === "number") { w = h = S.size; }
    else { w = 1; h = 1; }
    const anchor = S.anchor || [0.5, 0];
    const geo = new THREE.PlaneGeometry(w, h);
    const u0 = S.uvRect;
    if (u0 || S.flipX || S.flipY) {
      const a = geo.attributes.uv;
      for (let i = 0; i < a.count; i++) {
        let x = a.getX(i), y = a.getY(i);
        if (S.flipX) x = 1 - x; if (S.flipY) y = 1 - y;
        if (u0) { x = u0.x + x * u0.width; y = u0.y + y * u0.height; }
        a.setXY(i, x, y);
      }
    }
    geo.translate((0.5 - anchor[0]) * w, (0.5 - anchor[1]) * h, 0);
    let mat;
    if (S.material && S.material.kind === "scripted") {
      mat = this.scriptedMaterial(ent, S.material, vis, { sprite: S, side: THREE.DoubleSide });
      if (mat === "wait") return true;
    } else mat = spriteMaterial(S);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = S.sortingOrder ?? 0;
    const holder = new THREE.Group();
    holder.add(mesh);
    root.add(holder);
    const mode = S.billboard ?? "yaw";
    if (mode === "yaw" || mode === "full") { const b = { ent, node: holder, mode }; vis.billboards.push(b); this.billboards.add(b); }
    return false;
  }

  buildModel(ent, root, vis) {
    const ref = typeof ent.props.model === "string" ? ent.props.model : ent.props.model?.id;
    if (!ref) return;
    if (/model-/.test(ref) || !/value\./.test(ref)) { // a Spawn library model: an original stand-in figure
      const fig = standInFigure(ref);
      root.add(fig);
      return;
    }
    assets.loadModel(ref).then((g) => {
      if (!g || ent.destroyed || ent.vis !== vis) return;
      const sc = g.scene.clone(true);
      root.add(sc);
      this.applyShadows(ent);
    });
  }

  buildLight(ent, root, vis) {
    const L = ent.props.light;
    const kind = L.kind || "point";
    const node = new THREE.Object3D();
    root.add(node);
    const l = { ent, node, kind, spec: L, on: ent.visible, color: toColor(L.color ?? "#ffffff"), intensity: L.intensity ?? 1, distance: L.distance ?? L.range ?? 0, angle: (L.angle ?? 45) * (L.angle > 3.2 ? DEG : 1), penumbra: L.penumbra ?? 0.3, groundColor: toColor(L.groundColor ?? L.ground ?? "#202020"), decay: L.decay };
    vis.lights.push(l);
    this.lights.add(l);
  }
  updateLight(ent) {
    const L = ent.props.light, l = ent.vis?.lights?.[0];
    if (!L || !l || (L.kind || "point") !== l.kind) return false;
    l.spec = L; l.color = toColor(L.color ?? "#ffffff"); l.intensity = L.intensity ?? 1; l.distance = L.distance ?? L.range ?? 0;
    return true;
  }

  // per frame: billboards face the eye, rigs pose
  frame(camera, clockS) {
    const cp = camera.getWorldPosition(_v1);
    for (const b of this.billboards) {
      const n = b.node; if (!n.parent) continue;
      const par = n.parent;
      par.updateWorldMatrix(true, false);
      par.matrixWorld.decompose(_v2, _q1, _v3);
      if (b.mode === "yaw") {
        const a = Math.atan2(cp.x - _v2.x, cp.z - _v2.z);
        _q2.setFromAxisAngle(_up, a);
      } else {
        _m1.lookAt(cp, _v2, _up); _q2.setFromRotationMatrix(_m1);
      }
      n.quaternion.copy(_q1.invert().multiply(_q2));
    }
  }
}
function inheritShadow(ent, key) { let p = ent.parent; while (p) { if (p.props[key] != null) return p.props[key]; p = p.parent; } return undefined; }
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m1 = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

const spriteMats = new Map();
function spriteMaterial(S) {
  const key = stable({ t: S.texture, c: S.cutout, a: S.alphaCutoff, ti: S.tint, o: S.opacity, b: S.blend, l: S.lit, e: S.emissive, f: S.filter });
  let m = spriteMats.get(key);
  if (m) return m;
  const t = assets.texture(S.texture, { pixel: S.filter === "pixel" });
  m = S.lit ? new MeshStandardNodeMaterial({ roughness: 0.9 }) : new MeshBasicNodeMaterial();
  m.map = t;
  if (S.tint != null) { const c = parseColor(S.tint); m.color.setRGB(c.r, c.g, c.b); }
  m.side = THREE.DoubleSide;
  if (S.cutout !== false && S.blend == null) { m.alphaTest = S.alphaCutoff ?? 0.5; m.transparent = (S.opacity ?? 1) < 1; }
  else { m.transparent = true; m.depthWrite = false; }
  if (S.opacity != null && S.opacity < 1) { m.opacity = S.opacity; m.transparent = true; }
  if (S.blend === "add") m.blending = THREE.AdditiveBlending;
  if (S.blend === "multiply") m.blending = THREE.MultiplyBlending;
  spriteMats.set(key, m);
  return m;
}

// clips for the scripted mech rig ({duration, tracks:{joint:{pitch|yaw|roll:[keys deg]}}}), applied by render each frame
export function poseRig(ent, nowS) {
  const rig = ent.vis?.rig; if (!rig) return;
  const mix = ent.props.mixer; const J = rig.joints;
  for (const g of Object.values(J)) g.rotation.set(0, 0, 0);
  if (!mix) return;
  for (const [ch, c] of Object.entries(mix)) {
    if (!c || typeof c.clip !== "object" || !c.clip?.tracks) continue;
    const st = (rig.ch ??= {})[ch] ??= {};
    if (st.clip !== c.clip || st.ref !== c) { st.clip = c.clip; st.ref = c; st.t0 = nowS - (c.time ?? 0); }
    const dur = c.clip.duration || 1, speed = c.speed ?? 1;
    let t = (nowS - st.t0) * speed / dur;
    if (c.loop === "once") t = Math.min(1, t); else t = t - Math.floor(t);
    const w = c.weight ?? 1;
    for (const [jn, tr] of Object.entries(c.clip.tracks)) {
      const g = J[jn]; if (!g) continue;
      for (const [ax, keys] of Object.entries(tr)) {
        if (!Array.isArray(keys) || !keys.length) continue;
        const f = t * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(f)), k = keys.length === 1 ? keys[0] : keys[Math.max(0, i)] + (keys[Math.max(0, i) + 1] - keys[Math.max(0, i)]) * (f - Math.max(0, i));
        const r = k * DEG * w;
        if (ax === "pitch") g.rotation.x += r; else if (ax === "yaw") g.rotation.y += r; else if (ax === "roll") g.rotation.z += r;
      }
    }
  }
}
