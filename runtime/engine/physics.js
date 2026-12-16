// Super Robot DOOM · offline runtime: bodies, characters, triggers and ray casts on Rapier (Apache-2.0).
// Original code for this port. One Rapier world per place; only the place the pilot stands in steps.
import RAPIER from "rapier";
import * as THREE from "three";
import { modSync, loadModule, fault, report } from "./core.js";
import { runColliderScript, scriptedMeshTris } from "./build.js";
import { treePath } from "./spec.js";

let ready = null;
export function initPhysics() { return (ready ??= RAPIER.init()); }

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const FEET_CAPSULE = { radius: 0.35, height: 1.9 };

function bodyKind(spec) {
  if (spec == null || spec === false || spec === "none") return null;
  if (typeof spec === "string") return spec;
  return spec.body || "static";
}

export class Physics {
  constructor(engine) {
    this.engine = engine;
    this.worlds = new Map(); // place -> { world, cc }
    this.byHandle = new Map(); // collider handle -> ent (per world, handles are unique per world: key `${place.name}:${h}`)
    this.characters = new Set();
    this.dynamics = new Set();
    this.kinematics = new Set();
    this.sensors = new Set();
    this.active = null;
  }
  worldOf(place) {
    let w = this.worlds.get(place);
    if (!w) {
      const world = new RAPIER.World({ x: place.gravity.x, y: place.gravity.y, z: place.gravity.z });
      world.timestep = 1 / 30;
      const cc = world.createCharacterController(0.03);
      cc.enableAutostep(0.45, 0.15, true);
      cc.enableSnapToGround(0.35);
      cc.setMaxSlopeClimbAngle(50 * Math.PI / 180);
      cc.setMinSlopeSlideAngle(60 * Math.PI / 180);
      cc.setApplyImpulsesToDynamicBodies(true);
      cc.setSlideEnabled(true);
      w = { world, cc, place };
      this.worlds.set(place, w);
    }
    return w;
  }
  setGravity(place) { const w = this.worlds.get(place); if (w) w.world.gravity = { x: place.gravity.x, y: place.gravity.y, z: place.gravity.z }; }
  activate(place) { this.active = place; }
  key(place, h) { return place.name + ":" + h; }

  // ---------------------------------------------------------------- adding an object's body
  add(ent) {
    const spec = ent.props.physics;
    const kind = bodyKind(spec);
    if (!kind) return;
    const P = ent.props;
    if (P.primitive?.kind === "scripted") {
      const path = treePath(P.primitive.script);
      if (!modSync.get(path)) { loadModule(path).then(() => { if (!ent.destroyed && !ent.body) this.add(ent); }).catch(() => {}); return; }
    }
    const w = this.worldOf(ent.place);
    ent.obj.updateWorldMatrix(true, false);
    ent.obj.matrixWorld.decompose(_p, _q, _s);
    const sens = typeof spec === "object" && !!spec.trigger;
    let desc;
    if (kind === "dynamic") desc = RAPIER.RigidBodyDesc.dynamic();
    else if (kind === "kinematic" || kind === "character") desc = RAPIER.RigidBodyDesc.kinematicPositionBased();
    else desc = RAPIER.RigidBodyDesc.fixed();
    desc.setTranslation(_p.x, _p.y, _p.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w });
    if (kind === "dynamic" && typeof spec === "object") {
      if (spec.linearDamping != null) desc.setLinearDamping(spec.linearDamping);
      if (spec.angularDamping != null) desc.setAngularDamping(spec.angularDamping);
      if (spec.gravityScale != null) desc.setGravityScale(spec.gravityScale);
      if (spec.lockedAxes?.some((a) => a.startsWith("rot"))) desc.lockRotations();
      desc.setLinvel(ent.vel.x, ent.vel.y, ent.vel.z);
    }
    if (kind === "character") desc.lockRotations?.();
    const body = w.world.createRigidBody(desc);
    const colliders = [];
    const shapes = this.shapesFor(ent, kind, spec, _s);
    for (const sh of shapes) {
      let cd = sh.desc;
      if (!cd) continue;
      if (sh.t) cd.setTranslation(sh.t[0], sh.t[1], sh.t[2]);
      if (sh.r) cd.setRotation(sh.r);
      if (sens) { cd.setSensor(true); cd.setActiveCollisionTypes(RAPIER.ActiveCollisionTypes.ALL); cd.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS); }
      if (typeof spec === "object") { if (spec.friction != null) cd.setFriction(spec.friction); if (spec.restitution != null) cd.setRestitution(spec.restitution); if (spec.mass != null && kind === "dynamic") cd.setMass(spec.mass / Math.max(1, shapes.length)); if (spec.density != null) cd.setDensity(spec.density); }
      const c = w.world.createCollider(cd, body);
      colliders.push(c);
      this.byHandle.set(this.key(ent.place, c.handle), ent);
    }
    ent.body = { body, colliders, kind, world: w, sensor: sens, place: ent.place, scale: _s.clone() };
    if (kind === "character") { this.characters.add(ent); const cap = shapes[0]?.cap; if (cap) { ent.physRadius = cap.r; ent.physHeight = cap.h; } }
    else if (kind === "dynamic") this.dynamics.add(ent);
    else if (kind === "kinematic") this.kinematics.add(ent);
    if (sens) { this.sensors.add(ent); ent.inside = new Set(); }
  }
  shapesFor(ent, kind, spec, scale) {
    const P = ent.props, out = [];
    const sx = Math.abs(scale.x) || 1, sy = Math.abs(scale.y) || 1, sz = Math.abs(scale.z) || 1;
    const colliderKind = typeof spec === "object" ? (typeof spec.collider === "string" ? spec.collider : spec.collider?.kind) : null;
    if (kind === "character") {
      const prim = P.primitive;
      let r, h;
      if (typeof spec === "object" && spec.capsule) { r = (spec.capsule.radius ?? FEET_CAPSULE.radius); h = spec.capsule.height ?? FEET_CAPSULE.height; }
      else if (prim?.kind === "capsule") { r = prim.radius ?? 0.5; h = (prim.halfHeight ?? 0.5) * 2 + r * 2; }
      else if (prim?.kind === "box") { r = Math.min(prim.width ?? 1, prim.depth ?? 1) / 2; h = prim.height ?? 1; }
      else { r = FEET_CAPSULE.radius; h = FEET_CAPSULE.height; }
      r *= Math.max(sx, sz); h *= sy;
      const hh = Math.max(0.01, h / 2 - r);
      out.push({ desc: RAPIER.ColliderDesc.capsule(hh, r), t: [0, h / 2, 0], cap: { r, h } });
      return out;
    }
    const prim = P.primitive;
    if (colliderKind === "none") return out;
    if (prim && prim.kind === "scripted") {
      const mod = modSync.get(treePath(prim.script));
      if (mod && typeof mod.collider === "function") {
        const r = runColliderScript(mod, prim, this.engine.quality);
        for (const s of r.shapes) { const d = shapeDesc(s, sx, sy, sz); if (d) out.push(d); }
        if (r.tris) out.push(trimeshDesc(r.tris.flat(), sx, sy, sz, kind === "dynamic"));
        return out;
      }
      const geos = scriptedMeshTris(this.engine, prim);
      if (geos && geos.length) {
        const pts = [];
        for (const g of geos) pts.push(...g.attributes.position.array);
        if (pts.length >= 9) out.push(trimeshDesc(pts, sx, sy, sz, kind === "dynamic"));
      }
      return out;
    }
    if (prim) {
      const k = prim.kind;
      const bb = primBox(ent);
      const c = bb ? bb.getCenter(new THREE.Vector3()) : new THREE.Vector3(0, 0.5, 0);
      const size = bb ? bb.getSize(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1);
      const t = [c.x * sx, c.y * sy, c.z * sz];
      if (colliderKind === "box" || ((k === "box" || k === "cube") && colliderKind !== "mesh")) out.push({ desc: RAPIER.ColliderDesc.cuboid(Math.max(0.005, size.x * sx / 2), Math.max(0.005, size.y * sy / 2), Math.max(0.005, size.z * sz / 2)), t });
      else if (colliderKind === "sphere" || (k === "sphere" && (prim.thetaLength ?? Math.PI) >= Math.PI - 0.01 && colliderKind !== "mesh")) out.push({ desc: RAPIER.ColliderDesc.ball(Math.max(size.x * sx, size.y * sy, size.z * sz) / 2), t });
      else if ((k === "cylinder" || k === "frustum") && colliderKind !== "mesh" && Math.abs((prim.radiusTop ?? prim.radius ?? 0.5) - (prim.radiusBottom ?? prim.radius ?? 0.5)) < 0.01) out.push({ desc: RAPIER.ColliderDesc.cylinder(size.y * sy / 2, Math.max(size.x * sx, size.z * sz) / 2), t });
      else if (k === "capsule" && colliderKind !== "mesh") { const r = (prim.radius ?? 0.5) * Math.max(sx, sz); out.push({ desc: RAPIER.ColliderDesc.capsule(Math.max(0.01, size.y * sy / 2 - r), r), t }); }
      else {
        // any other shape: its own triangles (a hull when it moves)
        const mesh = ent.visualRoot?.children?.[0];
        const g = mesh?.isMesh ? mesh.geometry : null;
        if (g) {
          const pos = g.attributes.position.array, idx = g.index ? g.index.array : null;
          const pts = [];
          if (idx) for (let i = 0; i < idx.length; i++) pts.push(pos[idx[i] * 3], pos[idx[i] * 3 + 1], pos[idx[i] * 3 + 2]);
          else pts.push(...pos);
          out.push(trimeshDesc(pts, sx, sy, sz, kind === "dynamic"));
        } else out.push({ desc: RAPIER.ColliderDesc.cuboid(size.x * sx / 2, size.y * sy / 2, size.z * sz / 2), t });
      }
      return out;
    }
    // no primitive: the drawn bounds (sprite, model, sign)
    const vr = ent.visualRoot;
    if (vr) {
      const box = new THREE.Box3();
      ent.obj.updateWorldMatrix(true, true);
      const inv = new THREE.Matrix4().copy(ent.obj.matrixWorld).invert();
      box.setFromObject(vr, true).applyMatrix4(inv);
      if (!box.isEmpty()) { const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()); out.push({ desc: RAPIER.ColliderDesc.cuboid(Math.max(0.05, s.x * sx / 2), Math.max(0.05, s.y * sy / 2), Math.max(0.05, s.z * sz / 2)), t: [c.x * sx, c.y * sy, c.z * sz] }); }
    }
    return out;
  }
  remove(ent) {
    const b = ent.body; if (!b) return;
    for (const c of b.colliders) this.byHandle.delete(this.key(b.place, c.handle));
    try { b.world.world.removeRigidBody(b.body); } catch {}
    ent.body = null;
    this.characters.delete(ent); this.dynamics.delete(ent); this.kinematics.delete(ent); this.sensors.delete(ent);
  }
  rebuild(ent) { if (ent.body) { this.remove(ent); this.add(ent); } }
  rescale(ent) { if (ent.body) this.rebuild(ent); }
  worldPose(ent) { ent.obj.updateWorldMatrix(true, false); ent.obj.matrixWorld.decompose(_p, _q, _s); return { p: _p, q: _q }; }
  teleport(ent) {
    const b = ent.body; if (!b) return;
    if (b.place !== ent.place) { this.remove(ent); this.add(ent); return; }
    const { p, q } = this.worldPose(ent);
    b.body.setTranslation({ x: p.x, y: p.y, z: p.z }, true);
    if (b.kind !== "character") b.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true);
    for (const c of ent.children) if (c.body) this.teleport(c);
  }
  rotate(ent) { const b = ent.body; if (!b || b.kind === "character") { for (const c of ent.children) if (c.body) this.teleport(c); return; } const { q } = this.worldPose(ent); b.body.setRotation({ x: q.x, y: q.y, z: q.z, w: q.w }, true); for (const c of ent.children) if (c.body) this.teleport(c); }
  setVelocity(ent) { const b = ent.body; if (b?.kind === "dynamic") b.body.setLinvel({ x: ent.vel.x, y: ent.vel.y, z: ent.vel.z }, true); }
  setAngVel(ent) { const b = ent.body; if (b?.kind === "dynamic") b.body.setAngvel({ x: ent.angVel.x, y: ent.angVel.y, z: ent.angVel.z }, true); }
  impulse(ent, i) { const b = ent.body; if (b?.kind === "dynamic") b.body.applyImpulse({ x: i.x ?? 0, y: i.y ?? 0, z: i.z ?? 0 }, true); }
  overlapping(ent) { return ent.inside ? [...ent.inside].filter((e) => !e.destroyed).map((e) => e.handle) : []; }

  // ---------------------------------------------------------------- the step
  step(place, dt) {
    const w = this.worlds.get(place);
    if (!w) return;
    const world = w.world, cc = w.cc;
    // characters: the script's velocity, moved by the controller
    for (const e of this.characters) {
      if (e.destroyed || e.place !== place || !e.body) continue;
      if (e.teleported) { e.teleported = false; }
      const col = e.body.colliders[0]; if (!col) continue;
      const v = e.vel;
      const want = { x: v.x * dt, y: v.y * dt, z: v.z * dt };
      if (!isFinite(want.x + want.y + want.z)) { v.set(0, 0, 0); continue; }
      try {
        cc.computeColliderMovement(col, want, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, (c) => { const o = this.byHandle.get(this.key(place, c.handle)); return !(o && (o === e || o.parent === e || isProjectile(o))); });
      } catch (x) { fault("character move", x); continue; }
      const mv = cc.computedMovement();
      const grounded = cc.computedGrounded();
      const p = e.body.body.translation();
      const np = { x: p.x + mv.x, y: p.y + mv.y, z: p.z + mv.z };
      e.body.body.setNextKinematicTranslation(np);
      // the body's own feet follow (a parent-less body: world = local)
      if (!e.parent) e.pos.set(np.x, np.y, np.z); else { const inv = _m.copy(e.parent.obj.matrixWorld).invert(); _p.set(np.x, np.y, np.z).applyMatrix4(inv); e.pos.copy(_p); }
      e.obj.position.copy(e.pos);
      e.grounded = grounded;
      if (grounded && v.y < 0) v.y = 0;
      if (want.y > 0.0005 && mv.y < want.y * 0.5) { v.y = Math.min(v.y, 0); e.touching.ceiling = true; } else e.touching.ceiling = false;
    }
    for (const e of this.kinematics) {
      if (e.destroyed || e.place !== place || !e.body) continue;
      if (e.vel.lengthSq() > 0 && !e.velSet) { e.pos.addScaledVector(e.vel, dt); e.obj.position.copy(e.pos); }
      const { p, q } = this.worldPose(e);
      e.body.body.setNextKinematicTranslation({ x: p.x, y: p.y, z: p.z });
      e.body.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }
    world.timestep = dt;
    try { world.step(); } catch (x) { fault("physics step", x); }
    for (const e of this.dynamics) {
      if (e.destroyed || e.place !== place || !e.body) continue;
      const b = e.body.body, t = b.translation(), r = b.rotation(), lv = b.linvel(), av = b.angvel();
      e.pos.set(t.x, t.y, t.z); e.quat.set(r.x, r.y, r.z, r.w); e.vel.set(lv.x, lv.y, lv.z); e.angVel.set(av.x, av.y, av.z);
      e.syncObj();
    }
    // triggers: who stands inside
    for (const s of this.sensors) {
      if (s.destroyed || s.place !== place || !s.body) continue;
      const now = new Set();
      for (const c of s.body.colliders) {
        try { world.intersectionPairsWith(c, (other) => { const o = this.byHandle.get(this.key(place, other.handle)); if (o && o !== s && !o.destroyed) now.add(o); }); } catch {}
      }
      for (const o of now) if (!s.inside.has(o)) { s.inside.add(o); this.engine.hook(s, "onTriggerEnter", o.handle); }
      for (const o of [...s.inside]) if (!now.has(o)) { s.inside.delete(o); this.engine.hook(s, "onTriggerExit", o.handle); }
    }
  }

  // ---------------------------------------------------------------- queries (builtin/physics)
  raycast(place, origin, dir, opts = {}) {
    const w = this.worlds.get(place);
    const max = opts.distance ?? opts.maxDistance ?? 100;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    const ignore = new Set((opts.ignoreEntities || opts.ignore || []).map((x) => (x && typeof x === "object" ? x.id : x)));
    const excl = opts.excludeTags || null, only = opts.tags || null, any = opts.anyTags || null;
    let best = null;
    if (w) {
      const ray = new RAPIER.Ray(origin, d);
      const pred = (c) => {
        const o = this.byHandle.get(this.key(place, c.handle));
        if (!o) return true; // the ground
        if (o.destroyed) return false;
        for (let a = o; a; a = a.parent) if (ignore.has(a.id)) return false;
        if (excl && excl.some((t) => o.tags.includes(t))) return false;
        if (only && !only.every((t) => o.tags.includes(t))) return false;
        if (any && !any.some((t) => o.tags.includes(t))) return false;
        return true;
      };
      try {
        const h = w.world.castRayAndGetNormal(ray, max, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, undefined, undefined, undefined, pred);
        if (h) {
          const toi = h.timeOfImpact ?? h.toi;
          const o = this.byHandle.get(this.key(place, h.collider.handle));
          best = { distance: toi, position: { x: origin.x + d.x * toi, y: origin.y + d.y * toi, z: origin.z + d.z * toi }, normal: { x: h.normal.x, y: h.normal.y, z: h.normal.z }, id: o ? o.id : null, object: o ? o.handle : null, entity: o ? o.handle : null, tags: o ? o.tags : [] };
        }
      } catch (x) { fault("raycast", x); }
    }
    // the place's ground (heightmap) when no collider answers nearer
    const T = place.terrain;
    if (T && !only && !any) {
      const g = T.raycast(origin, d, best ? best.distance : max);
      if (g) best = { distance: g.distance, position: g.position, normal: g.normal, id: null, object: null, terrain: true, tags: [] };
    }
    return best;
  }
  overlapPoint(place, p) {
    const w = this.worlds.get(place), out = [];
    if (w) { try { w.world.intersectionsWithPoint(p, (c) => { const o = this.byHandle.get(this.key(place, c.handle)); if (o && !o.destroyed) out.push(o.handle); return true; }); } catch (x) { fault("overlapPoint", x); } }
    return { objects: out, hit: out.length > 0 };
  }
}
function isProjectile(o) { return o.tags.includes("projectile") || o.tags.includes("eshot") || o.tags.includes("pshot"); }
function primBox(ent) {
  const mesh = ent.visualRoot?.children?.find((c) => c.isMesh);
  if (mesh?.geometry) { mesh.geometry.computeBoundingBox(); const b = mesh.geometry.boundingBox.clone(); return b; }
  return null;
}
function shapeDesc(s, sx, sy, sz) {
  const k = s.kind;
  let d = null, t = null;
  const c = s.center ? (Array.isArray(s.center) ? s.center : [s.center.x ?? 0, s.center.y ?? 0, s.center.z ?? 0]) : null;
  if (k === "box") { const w = s.width ?? s.size?.[0] ?? 1, h = s.height ?? s.size?.[1] ?? 1, dd = s.depth ?? s.size?.[2] ?? 1; d = RAPIER.ColliderDesc.cuboid(w * sx / 2, h * sy / 2, dd * sz / 2); t = c ?? [0, h / 2, 0]; }
  else if (k === "sphere") { const r = s.radius ?? 0.5; d = RAPIER.ColliderDesc.ball(r * Math.max(sx, sy, sz)); t = c ?? [0, r, 0]; }
  else if (k === "cylinder") { const rt = s.radiusTop ?? s.radius ?? 0.5, rb = s.radiusBottom ?? s.radius ?? 0.5, h = s.height ?? 1; d = RAPIER.ColliderDesc.cylinder(h * sy / 2, Math.max(rt, rb) * Math.max(sx, sz)); t = c ?? [0, h / 2, 0]; }
  else if (k === "capsule") { const r = s.radius ?? 0.5, hh = s.halfHeight ?? (s.height != null ? Math.max(0.01, s.height / 2 - r) : 0.5); d = RAPIER.ColliderDesc.capsule(hh * sy, r * Math.max(sx, sz)); t = c ?? [0, hh + r, 0]; }
  else if (k === "heightfield") { return null; }
  else { report(`collider kind ${k} skipped`); return null; }
  const out = { desc: d, t: [t[0] * sx, t[1] * sy, t[2] * sz] };
  if (s.rotation) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((s.rotation.pitch ?? 0) * Math.PI / 180, (s.rotation.yaw ?? 0) * Math.PI / 180, (s.rotation.roll ?? 0) * Math.PI / 180, "YXZ")); out.r = { x: q.x, y: q.y, z: q.z, w: q.w }; }
  return out;
}
function trimeshDesc(pts, sx, sy, sz, hull) {
  const n = pts.length / 3 | 0;
  const v = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v[i * 3] = pts[i * 3] * sx; v[i * 3 + 1] = pts[i * 3 + 1] * sy; v[i * 3 + 2] = pts[i * 3 + 2] * sz; }
  if (hull) return { desc: RAPIER.ColliderDesc.convexHull(v) || RAPIER.ColliderDesc.ball(0.5) };
  const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i;
  return { desc: RAPIER.ColliderDesc.trimesh(v, idx) };
}
