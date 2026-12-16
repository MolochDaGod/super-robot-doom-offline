// Super Robot DOOM · offline runtime core: the world, its places, objects, behaviours, sims, timers and events.
// Original code for this port. It runs the creator's tree (game/) as Spawn's public API describes it, for one local pilot.
import * as THREE from "three";
import { DEG, rotationToQuat, quatToRotation, vec, deepMerge, clone, isPlain, treePath, finite } from "./spec.js";

export const TICK = 1 / 30;
// Who plays. The public app is a generic offline pilot. A pilot.json in the save folder can name a Spawn account
// instead (the server hands it over at /api/pilot): the creator's gifts bound to that account (front-door.js) then apply.
export const PILOT = {
  userId: "offline-pilot",
  displayName: "Pilot",
  id: "pilot-offline",
};
export const ACTS = new Set(["damageNumber", "playSound", "stopSound", "preload", "fx", "decal", "slash", "shockwave", "screenShake", "screenFlash", "hitstop", "cameraPunch", "slowMo", "replay", "zoomTo", "flash", "shake", "squash", "impulse", "highlightSet", "highlightClear", "outlinePage", "uiEvent", "haptic", "milestone", "stat", "voxelMarkSet", "voxelMarkClear", "partyAdd", "partyCancel", "partyLeave", "partyJoin", "partyPortal", "guildAdd", "guildKick", "guildRank", "openSettings", "openAvatarEditor", "openInvite", "openShare", "openChat", "openGodMode"]);

// ---------------------------------------------------------------- modules of the tree
const modPromises = new Map();
export const modSync = new Map();
export const loadStats = { asked: 0, done: 0 }; // the boot screen's progress bar reads these
export function loadModule(path) {
  path = treePath(path);
  let p = modPromises.get(path);
  if (!p) {
    loadStats.asked++;
    p = import("/game/" + path).then((m) => { loadStats.done++; modSync.set(path, m); return m; }, (e) => { loadStats.done++; console.error("[srd] module failed", path, e); report(`module ${path}: ${e && e.message}`); modPromises.delete(path); throw e; });
    modPromises.set(path, p);
  }
  return p;
}

// ---------------------------------------------------------------- reporting
const reported = new Map();
export function report(msg) {
  const k = String(msg).slice(0, 300);
  const n = (reported.get(k) || 0) + 1; reported.set(k, n);
  if (n === 1 || n === 10 || n === 100) { try { fetch("/api/log", { method: "POST", body: (n > 1 ? `(x${n}) ` : "") + k }); } catch {} }
}
export function fault(where, e) {
  const msg = `${where}: ${e && (e.stack || e.message) || e}`;
  const k = `${where}: ${e && e.message}`;
  if (!reported.has(k)) console.error("[srd]", msg);
  report(k + (e && e.stack ? "\n" + String(e.stack).split("\n").slice(1, 4).join("\n") : ""));
}

// ---------------------------------------------------------------- live proxies (writes into nested props reach the object)
const RAW = new WeakMap();
export const unwrap = (v) => (v && typeof v === "object" && RAW.has(v) ? RAW.get(v) : v);
function deepUnwrap(v) {
  v = unwrap(v);
  if (!v || typeof v !== "object" || ArrayBuffer.isView(v)) return v;
  if (Array.isArray(v)) { let ch = false; const a = v.map((x) => { const y = deepUnwrap(x); if (y !== x) ch = true; return y; }); return ch ? a : v; }
  return v;
}
function live(ent, key, target) {
  if (target === null || typeof target !== "object" || ArrayBuffer.isView(target)) return target;
  let p = ent.live.get(target);
  if (p) return p;
  p = new Proxy(target, {
    get(t, k) { const v = t[k]; return v && typeof v === "object" && !ArrayBuffer.isView(v) ? live(ent, key, v) : v; },
    set(t, k, v) { v = deepUnwrap(v); if (t[k] === v && typeof v !== "object") return true; t[k] = v; ent.propChanged(key, t, k); return true; },
    deleteProperty(t, k) { delete t[k]; ent.propChanged(key, t, k); return true; },
  });
  RAW.set(p, target);
  ent.live.set(target, p);
  return p;
}

// ---------------------------------------------------------------- seeded randomness
export function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- the object (entity)
const VISUAL_KEYS = new Set(["primitive", "material", "sprite", "model", "light", "ui", "room", "path", "boxart", "wisp", "vector", "scatter", "castShadow", "receiveShadow", "visibleInFirstPerson", "pivot", "render", "visibleRange", "layers", "visibleTo", "mixer", "bones", "morph", "attachment", "jiggle"]);
let autoId = 0;

export class Entity {
  constructor(engine, id, spec, place, parent) {
    this.engine = engine;
    this.id = id;
    this.place = place;           // Place
    this.parent = parent || null; // Entity
    this.children = [];
    this.tags = Array.isArray(spec.tags) ? spec.tags.slice() : [];
    this.state = isPlain(spec.state) ? clone(spec.state) : {};
    this.session = {};
    this.props = {};
    this.live = new WeakMap();
    for (const k of Object.keys(spec)) if (!["id", "tags", "state", "behavior", "children", "parent", "place", "feetPosition", "rotation", "yaw", "scale", "template", "overrides", "lifetime", "audience", "visibility", "tick"].includes(k)) this.props[k] = clone(spec[k]);
    this.pos = new THREE.Vector3();
    this.quat = new THREE.Quaternion();
    this.scl = new THREE.Vector3(1, 1, 1);
    this.vel = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.grounded = false;
    this.touching = { wallLeft: false, wallRight: false, ceiling: false };
    this.liquid = { in: false, level: 0 };
    this.visible = spec.visible !== false;
    const p = vec(spec.feetPosition);
    if (!parent && spec.feetPosition && spec.feetPosition.y && typeof spec.feetPosition.y === "object" && place?.terrain) p.y += place.terrain.heightAt(p.x, p.z);
    this.pos.set(p.x, p.y, p.z);
    if (spec.rotation != null) rotationToQuat(spec.rotation, this.quat, p);
    else if (spec.yaw != null) rotationToQuat(+spec.yaw, this.quat);
    if (spec.scale != null) { if (typeof spec.scale === "number") this.scl.setScalar(spec.scale); else this.scl.set(spec.scale.x ?? 1, spec.scale.y ?? 1, spec.scale.z ?? 1); }
    this.behaviorPaths = (Array.isArray(spec.behavior) ? spec.behavior : spec.behavior ? [spec.behavior] : []).map(treePath);
    this.behaviors = []; // [{ path, mod, ctx, schedule, phase }]
    this.started = false;
    this.destroyed = false;
    this.diesAt = spec.lifetime ? engine.clock + spec.lifetime * 1000 : 0;
    this.obj = new THREE.Group();
    this.obj.name = id;
    this.obj.userData.entity = this;
    this.visualRoot = null;
    this.body = null;
    this.isPlayer = false;
    this.handle = new Handle(this);
  }
  get worldPos() { this.obj.updateWorldMatrix(true, false); return new THREE.Vector3().setFromMatrixPosition(this.obj.matrixWorld); }
  syncObj() { this.obj.position.copy(this.pos); this.obj.quaternion.copy(this.quat); this.obj.scale.copy(this.scl); }
  propChanged(key) { this.engine.dirty.add(this); (this.dirtyKeys ??= new Set()).add(key); }
  setProp(key, value) { value = deepUnwrap(value); if (value === undefined || value === null) delete this.props[key]; else this.props[key] = clone(value); this.propChanged(key); }
  hasTag(t) { return this.tags.includes(t); }
}

// ---------------------------------------------------------------- the handle every script sees (ObjectView)
export class Handle {
  constructor(ent) { Object.defineProperty(this, "_e", { value: ent, enumerable: false }); }
  get id() { return this._e.id; }
  get objectId() { return this._e.id; }
  get place() { return this._e.place?.name; }
  get tags() { return this._e.tags; }
  set tags(v) { this._e.tags = Array.isArray(v) ? v.slice() : []; }
  get state() { return this._e.state; }
  set state(v) { this._e.state = isPlain(v) ? v : {}; }
  get session() { return this._e.session; }
  set session(v) { this._e.session = v || {}; }
  get feetPosition() { const p = this._e.pos; return { x: p.x, y: p.y, z: p.z }; }
  set feetPosition(v) { if (!v) return; const p = vec(v, this._e.pos); if (v.y && typeof v.y === "object" && this._e.place?.terrain) p.y += this._e.place.terrain.heightAt(p.x, p.z); if (!isFinite(p.x + p.y + p.z)) return; this._e.engine.teleport(this._e, p); }
  get worldFeetPosition() { const p = this._e.worldPos; return { x: p.x, y: p.y, z: p.z }; }
  get position() { return this.feetPosition; }
  set position(v) { this.feetPosition = v; }
  get rotation() { return quatToRotation(this._e.quat); }
  set rotation(v) { if (v == null) return; const e = this._e; rotationToQuat(v, e.quat, e.pos); e.engine.rotated(e); }
  get yaw() { return quatToRotation(this._e.quat).yaw; }
  set yaw(v) { this.rotation = { ...quatToRotation(this._e.quat), yaw: +v || 0 }; }
  get quaternion() { const q = this._e.quat; return { x: q.x, y: q.y, z: q.z, w: q.w }; }
  get scale() { const s = this._e.scl; return { x: s.x, y: s.y, z: s.z }; }
  set scale(v) { const e = this._e; if (typeof v === "number") e.scl.setScalar(v); else if (v) e.scl.set(v.x ?? 1, v.y ?? 1, v.z ?? 1); e.syncObj(); e.engine.physics?.rescale(e); }
  get effectiveScale() { const s = new THREE.Vector3(); this._e.obj.updateWorldMatrix(true, false); this._e.obj.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), s); return { x: s.x, y: s.y, z: s.z }; }
  get visible() { return this._e.visible; }
  set visible(v) { this._e.visible = v !== false; this._e.engine.dirty.add(this._e); (this._e.dirtyKeys ??= new Set()).add("visible"); }
  get velocity() { const v = this._e.vel; return { x: v.x, y: v.y, z: v.z }; }
  set velocity(v) { if (!v) return; const e = this._e; e.vel.set(finite(+v.x), finite(+v.y), finite(+v.z)); e.velSet = true; e.engine.physics?.setVelocity(e); }
  get angularVelocity() { const v = this._e.angVel; return { x: v.x, y: v.y, z: v.z }; }
  set angularVelocity(v) { if (!v) return; this._e.angVel.set(+v.x || 0, +v.y || 0, +v.z || 0); this._e.engine.physics?.setAngVel(this._e); }
  get grounded() { return this._e.grounded; }
  get touching() { return this._e.touching; }
  get liquid() { return this._e.liquid; }
  get overlapping() { return this._e.engine.physics?.overlapping(this._e) ?? []; }
  get forces() { return (this._e.forces ??= {}); }
  get children() { return this._e.children.filter((c) => !c.destroyed).map((c) => c.handle); }
  get parent() { return this._e.parent && !this._e.parent.destroyed ? this._e.parent.handle : null; }
  get bounds() { return this._e.engine.boundsOf(this._e); }
  get controller() { return this._e.controller ?? null; }
  set controller(v) { this._e.controller = v && typeof v === "object" ? v.id : v ?? null; }
  get controlling() { return this._e.controlling ?? null; }
  get physics() { return this._e.props.physics; }
  set physics(v) { this._e.setProp("physics", v); }
  // the drawn parts: live objects whose writes reach the object
  get primitive() { return live(this._e, "primitive", this._e.props.primitive); }
  set primitive(v) { this._e.setProp("primitive", v); }
  get material() { return live(this._e, "material", this._e.props.material); }
  set material(v) { this._e.setProp("material", v); }
  get sprite() { return live(this._e, "sprite", this._e.props.sprite); }
  set sprite(v) { this._e.setProp("sprite", v); }
  get model() { return this._e.props.model; }
  set model(v) { this._e.setProp("model", v); }
  get light() { return live(this._e, "light", this._e.props.light); }
  set light(v) { this._e.setProp("light", v); }
  get audio() { if (this._e.props.audio && !this._e.props.audio.params) this._e.props.audio.params = {}; return live(this._e, "audio", this._e.props.audio); }
  set audio(v) { this._e.setProp("audio", v); }
  get fx() { return live(this._e, "fx", this._e.props.fx); }
  set fx(v) { this._e.setProp("fx", v); }
  get ui() { return this._e.props.ui; }
  set ui(v) { this._e.setProp("ui", v); }
  get mixer() { return live(this._e, "mixer", this._e.props.mixer ??= {}); }
  set mixer(v) { this._e.setProp("mixer", v); }
  get anim() { return live(this._e, "mixer", this._e.props.mixer ??= {}); }
  set anim(v) { this._e.setProp("mixer", v); }
  get bones() { return live(this._e, "bones", this._e.props.bones ??= {}); }
  set bones(v) { this._e.setProp("bones", v); }
  get morph() { return live(this._e, "morph", this._e.props.morph ??= {}); }
  set morph(v) { this._e.setProp("morph", v); }
  get castShadow() { return this._e.props.castShadow; }
  set castShadow(v) { this._e.setProp("castShadow", v); }
  get receiveShadow() { return this._e.props.receiveShadow; }
  set receiveShadow(v) { this._e.setProp("receiveShadow", v); }
  get layers() { return this._e.props.layers; }
  set layers(v) { this._e.setProp("layers", v); }
  get vector() { return this._e.props.vector; }
  set vector(v) { this._e.setProp("vector", v); }
  // players
  get userId() { return this._e.userId; }
  get displayName() { return this._e.displayName; }
  get isLocal() { return !!this._e.isLocal; }
  get isEditor() { return false; }
  get isGodMode() { return false; }
  get arrival() { return this._e.arrival ?? { kind: "join" }; }
  get pocket() { return null; }
  get camera() { return this._e.camera ?? null; }
  set camera(v) { this._e.camera = v ?? null; }
  get look() { return (this._e.look ??= []); }
  set look(v) { this._e.look = Array.isArray(v) ? v : []; }
  get vignette() { return this._e.vignette ?? 0; }
  set vignette(v) { this._e.vignette = v; }
  get letterbox() { return this._e.letterbox ?? 0; }
  set letterbox(v) { this._e.letterbox = v; }
  get effects() { return (this._e.effects ??= {}); }
  get hidden() { return (this._e.hiddenIds ??= []); }
  set hidden(v) { this._e.hiddenIds = Array.isArray(v) ? v : []; this._e.engine.hiddenChanged = true; }
  get music() { return this._e.music ?? null; }
  set music(v) { this._e.music = v ?? null; this._e.engine.audio?.setMusic(v); }
  get ambience() { return this._e.ambience ?? null; }
  set ambience(v) { this._e.ambience = v ?? null; this._e.engine.audio?.setAmbience(v); }
  get atmosphere() { return (this._e.atmosOverride ??= {}); }
  get selection() { return this._e.selection ?? null; }
  set selection(v) { this._e.selection = v ? { id: typeof v === "string" ? v : v.id } : null; }
  toJSON() { return { id: this.id, place: this.place, tags: this.tags, feetPosition: this.feetPosition, state: this.state }; }
}
// a camera rig's own members (on its handle)
export class CameraHandle extends Handle {
  get view() { const v = this._e.engine.view; return v ? { yaw: v.yaw, pitch: v.pitch } : undefined; }
  get target() { const t = this._e.engine.localPlayer; return t && !t.destroyed ? t.handle : null; }
  get pointerLock() { return this._e.cam.pointerLock; }
  set pointerLock(v) { this._e.cam.pointerLock = v; }
  get fov() { return this._e.cam.fov; }
  set fov(v) { this._e.cam.fov = v; }
  get sensitivity() { return this._e.cam.sensitivity; }
  set sensitivity(v) { this._e.cam.sensitivity = v; }
  get hideLocalPlayer() { return this._e.cam.hideLocalPlayer; }
  set hideLocalPlayer(v) { this._e.cam.hideLocalPlayer = v; }
  get minPitch() { return this._e.cam.minPitch; } set minPitch(v) { this._e.cam.minPitch = v; }
  get maxPitch() { return this._e.cam.maxPitch; } set maxPitch(v) { this._e.cam.maxPitch = v; }
  get minYaw() { return this._e.cam.minYaw; } set minYaw(v) { this._e.cam.minYaw = v; }
  get maxYaw() { return this._e.cam.maxYaw; } set maxYaw(v) { this._e.cam.maxYaw = v; }
  get clip() { return this._e.cam.clip; } set clip(v) { this._e.cam.clip = v; }
  get projection() { return this._e.cam.projection; } set projection(v) { this._e.cam.projection = v; }
  get frame() { return this._e.cam.frame; } set frame(v) { this._e.cam.frame = v; }
  get up() { return this._e.cam.up ?? null; } set up(v) { this._e.cam.up = v; }
  get orientation() { return this._e.cam.orientation; } set orientation(v) { this._e.cam.orientation = v; }
  get pixelSnap() { return this._e.cam.pixelSnap; } set pixelSnap(v) { this._e.cam.pixelSnap = v; }
}

// ---------------------------------------------------------------- a place
export class Place {
  constructor(engine, name, config) {
    this.engine = engine;
    this.name = name;
    this.config = config || {};
    this.state = {};
    this.timeScale = 1;
    this.entities = new Set();
    this.loaded = false;
    this.sim = null; // { mod, ctx, every, lastAt }
    const g = this.config.gravity || { x: 0, y: -9.81, z: 0 };
    this.gravity = { x: g.x ?? 0, y: g.y ?? -9.81, z: g.z ?? 0 };
    this.view = makePlaceView(this);
  }
  players() { const p = this.engine.localPlayer; return p && !p.destroyed && p.place === this ? [p.handle] : []; }
  spawnPoint() {
    const sp = this.config.defaultSpawnPoint || { x: 0, y: 0, z: 0 };
    const p = vec(sp);
    if (sp.y && typeof sp.y === "object" && this.terrain) p.y += this.terrain.heightAt(p.x, p.z);
    return p;
  }
}
function makePlaceView(place) {
  const v = {
    get name() { return place.name; },
    get id() { return place.name; },
    get state() { return place.state; },
    set state(s) { place.state = isPlain(s) ? s : {}; },
    get players() { return place.players(); },
    get playerCount() { return place.players().length; },
    get timeScale() { return place.timeScale; },
    set timeScale(t) { place.timeScale = Math.max(0, +t || 0); },
    get gravity() { return place.gravity; },
    set gravity(g) { place.gravity = vec(g, place.gravity); place.engine.physics?.setGravity(place); },
    get terrain() { return place.terrain?.view ?? null; },
    get atmosphere() { return (place.atmos ??= clone(place.config.atmosphere || {})); },
    set atmosphere(a) { place.atmos = a || {}; place.engine.render?.atmosphereChanged(place); },
    get objects() { return [...place.entities].filter((e) => !e.destroyed && !e.parent).map((e) => e.handle); },
    get fields() { return {}; },
    get tiles() { return {}; },
  };
  return v;
}

// ---------------------------------------------------------------- the engine
export class Engine {
  constructor(opts) {
    this.config = opts.config;
    this.placeConfigs = opts.places; // name -> config
    this.clock = 0;                  // world clock, ms
    this.tickNo = 0;
    this.places = new Map();
    this.entities = new Map();
    this.dirty = new Set();
    this.timers = new Map();
    this.timerSeq = 0;
    this.listeners = new Map(); // topic -> Set(fn)
    this.worldState = {};
    this.rng = mulberry32((Date.now() ^ 0x5eed) >>> 0);
    this.view = { yaw: 0, pitch: 0 };
    this.quality = opts.quality || "high";
    this.render = null; this.physics = null; this.input = null; this.hud = null; this.fx = null; this.audio = null;
    this.localPlayer = null; this.cameraRig = null;
    this.pending = [];
    this.deferred = [];
    this.worldBehaviors = [];
    this.rootSim = null;
    this.tweens = new Set();
    this.rigged = new Set();
    this.settings = {};
    this.device = { quality: this.quality, class: "desktop", hold: 1, touch: false, platform: "windows", offline: true };
    this.sqlStub = makeSql(this);
    this.viewApi = {};
    this.worldView = makeWorldView(this);
    this.dateStr = new Date().toISOString().slice(0, 10);
    for (const [name, cfg] of Object.entries(this.placeConfigs)) this.places.set(name, new Place(this, name, cfg));
  }

  // ---- ids
  newId(base = "obj") { let id; do id = `${base}-${(++autoId).toString(36)}`; while (this.entities.has(id)); return id; }

  // ---- templates
  async resolveTemplate(spec) {
    if (!spec || !spec.template) return spec;
    const [file, exp] = String(spec.template).split("#");
    try {
      const m = await loadModule(file);
      const base = m[exp || "default"];
      const { template, overrides, ...rest } = spec;
      return deepMerge(deepMerge(base || {}, rest), overrides || {});
    } catch (e) { fault(`template ${spec.template}`, e); const { template, overrides, ...rest } = spec; return deepMerge(rest, overrides || {}); }
  }
  templateSync(spec) {
    if (!spec || !spec.template) return spec;
    const [file, exp] = String(spec.template).split("#");
    const m = modSync.get(treePath(file));
    if (!m) return null;
    const { template, overrides, ...rest } = spec;
    return deepMerge(deepMerge(m[exp || "default"] || {}, rest), overrides || {});
  }

  // ---- spawning
  spawn(spec, place, parent = null, forcedId = null) {
    spec = unwrapSpec(spec);
    if (spec.template) {
      const r = this.templateSync(spec);
      if (!r) { // its template file is still on the way: the object stands as soon as it lands
        const id = forcedId || spec.id && (parent ? `${parent.id}/${spec.id}` : spec.id) || this.newId(tagBase(spec));
        this.resolveTemplate(spec).then((full) => { if (!this.entities.has(id)) this.spawn({ ...full, template: undefined }, place, parent, id); });
        return id;
      }
      spec = r;
    }
    if (spec.place && this.places.has(spec.place) && !parent) place = this.places.get(spec.place);
    if (!parent && spec.parent) { const pe = this.entities.get(String(spec.parent && typeof spec.parent === "object" ? spec.parent.id : spec.parent)); if (pe) { parent = pe; place = pe.place; } }
    let id = forcedId || null;
    if (!id && spec.id != null) { const sid = String(spec.id); id = parent && !sid.startsWith(parent.id + "/") ? `${parent.id}/${sid}` : sid; }
    if (!id) id = parent ? `${parent.id}/${parent.children.length}` : this.newId(tagBase(spec));
    if (this.entities.has(id)) {
      // a second spawn of a standing id replaces it
      this.destroy(this.entities.get(id), true);
    }
    const ent = new Entity(this, id, spec, place, parent);
    this.entities.set(id, ent);
    place.entities.add(ent);
    ent.syncObj();
    if (parent) { parent.children.push(ent); parent.obj.add(ent.obj); }
    else this.render?.addToPlace(place, ent.obj);
    try { this.render?.build(ent); } catch (e) { fault(`build ${id}`, e); }
    if (Array.isArray(spec.children)) spec.children.forEach((c, i) => { if (c) this.spawn(c.id != null ? c : { ...c, id: String(i) }, place, ent); });
    try { this.physics?.add(ent); } catch (e) { fault(`physics ${id}`, e); }
    if (ent.props.fx) this.fx?.attach(ent);
    if (ent.props.audio) this.audio?.entityAudio(ent);
    if (ent.behaviorPaths.length) this.attachBehaviors(ent);
    return id;
  }
  attachBehaviors(ent) {
    ent.behaviors = ent.behaviorPaths.map((path) => ({ path, mod: modSync.get(path) || null, ctx: null, schedule: null, phase: 0, lastRun: 0 }));
    for (const b of ent.behaviors) b.ctx = makeCtx(this, ent, b);
    const missing = ent.behaviors.filter((b) => !b.mod);
    if (!missing.length) { this.pending.push(ent); return; }
    Promise.all(missing.map((b) => loadModule(b.path).then((m) => { b.mod = m; }).catch(() => {}))).then(() => { if (!ent.destroyed) this.pending.push(ent); });
  }
  start(ent) {
    if (ent.started || ent.destroyed) return;
    ent.started = true;
    for (const b of ent.behaviors) {
      if (!b.mod) continue;
      const sch = b.mod.updateSchedule;
      if (sch && sch.every) b.schedule = typeof sch.every === "number" ? sch.every * TICK : (sch.every.seconds ?? TICK);
      b.phase = this.rng() * (b.schedule || 0);
      if (b.mod.onSpawn) this.call(b, "onSpawn");
    }
  }
  call(b, hook, ...args) {
    const fn = b.mod && b.mod[hook];
    if (typeof fn !== "function") return;
    try {
      const r = fn(b.ctx, ...args);
      if (r && typeof r.then === "function") r.catch((e) => fault(`${b.path} ${hook}`, e));
      return r;
    } catch (e) { fault(`${b.path} ${hook}`, e); }
  }
  destroy(ent, quiet = false) {
    if (!ent || ent.destroyed) return;
    for (const c of ent.children.slice()) this.destroy(c, true);
    if (!quiet || true) for (const b of ent.behaviors) if (b.mod?.onDestroy && ent.started) this.call(b, "onDestroy");
    ent.destroyed = true;
    this.entities.delete(ent.id);
    ent.place?.entities.delete(ent);
    if (ent.parent) { const i = ent.parent.children.indexOf(ent); if (i >= 0) ent.parent.children.splice(i, 1); }
    try { this.physics?.remove(ent); } catch (e) { fault("physics remove", e); }
    try { this.render?.dispose(ent); } catch (e) { fault("render dispose", e); }
    ent.obj.removeFromParent();
    for (const [id, t] of this.timers) if (t.owner === ent) this.timers.delete(id);
  }
  // a hook on every behaviour of an object (triggers, sound ends)
  hook(ent, name, ...args) { if (!ent || ent.destroyed) return; for (const b of ent.behaviors) if (b.mod?.[name]) this.call(b, name, ...args); }
  // ctx.changed(glob): what moved under a path since this cursor last asked ("place.players.*.state.dead")
  changedFor(b, glob) {
    if (!b) return [];
    const cur = (b.changed ??= new Map());
    const now = new Map();
    const parts = String(glob).split(".");
    const place = b.place ?? this.activePlace;
    const walk = (obj, i, path) => {
      if (i >= parts.length) { now.set(path.join("."), obj); return; }
      if (obj == null || typeof obj !== "object") return;
      const k = parts[i];
      if (k === "*") { for (const [kk, v] of Object.entries(obj)) walk(v, i + 1, [...path, kk]); }
      else walk(obj[k], i + 1, [...path, k]);
    };
    if (parts[0] === "place") {
      const root = { players: Object.fromEntries(place ? place.players().map((h) => [h.id, { state: h.state, id: h.id }]) : []), state: place?.state ?? {} };
      walk(root, 1, ["place"]);
    } else if (parts[0] === "world") walk({ state: this.worldState }, 1, ["world"]);
    const prev = cur.get(glob) ?? new Map();
    const out = [];
    for (const [path, v] of now) { const ser = JSON.stringify(v ?? null); const was = prev.get(path); if (was === undefined ? v != null : was.ser !== ser) out.push({ path, value: v, prev: was?.value }); }
    const snap = new Map(); for (const [path, v] of now) snap.set(path, { ser: JSON.stringify(v ?? null), value: clone(v) });
    cur.set(glob, snap);
    return out;
  }
  getEntity(id) { if (id && typeof id === "object") id = id.id; return this.entities.get(String(id)) || null; }

  // ---- moving
  teleport(ent, p) {
    ent.pos.set(p.x, p.y, p.z); ent.teleported = true;
    ent.syncObj();
    this.physics?.teleport(ent);
  }
  rotated(ent) { ent.syncObj(); this.physics?.rotate(ent); }
  boundsOf(ent) {
    const box = new THREE.Box3();
    ent.obj.updateWorldMatrix(true, true);
    const vr = ent.visualRoot;
    if (vr) box.setFromObject(vr, true);
    if (box.isEmpty()) { const r = ent.physRadius ?? 0.5, h = ent.physHeight ?? 1.8, p = ent.worldPos; box.min.set(p.x - r, p.y, p.z - r); box.max.set(p.x + r, p.y + h, p.z + r); }
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const hs = ent.physHeight ? ent.physHeight / 2 * ent.scl.y : size.y / 2;
    return { min: { x: box.min.x, y: box.min.y, z: box.min.z }, max: { x: box.max.x, y: box.max.y, z: box.max.z }, size: { x: size.x, y: size.y, z: size.z }, center: { x: c.x, y: c.y, z: c.z }, obb: { center: { x: c.x, y: c.y, z: c.z }, halfExtents: { x: size.x / 2, y: hs, z: size.z / 2 } } };
  }

  // ---- queries
  query(opts = {}, self = null, place = null) {
    opts = unwrap(opts) || {};
    let out = [];
    const tags = opts.tags ? (Array.isArray(opts.tags) ? opts.tags : [opts.tags]) : null;
    const anyTags = opts.anyTags || opts.tagsAny;
    const near = opts.near || opts.within;
    const radius = opts.radius ?? near?.radius;
    const center = near ? (near.position || near.center || near) : null;
    const pl = opts.place ? this.places.get(opts.place) : place;
    const pool = pl ? pl.entities : this.entities.values();
    for (const e of pool) {
      if (e.destroyed) continue;
      if (self && e === self && opts.ignoreSelf !== false) continue;
      if (tags && !tags.every((t) => e.tags.includes(t))) continue;
      if (anyTags && !anyTags.some((t) => e.tags.includes(t))) continue;
      if (opts.id && e.id !== opts.id) continue;
      if (opts.ids && !opts.ids.includes(e.id)) continue;
      if (opts.behavior && !e.behaviorPaths.includes(treePath(opts.behavior))) continue;
      if (center && radius != null) { const dx = e.pos.x - center.x, dy = e.pos.y - (center.y ?? e.pos.y), dz = e.pos.z - center.z; if (dx * dx + dy * dy + dz * dz > radius * radius) continue; }
      if (opts.parent !== undefined) { const pid = opts.parent && typeof opts.parent === "object" ? opts.parent.id : opts.parent; if ((e.parent?.id ?? null) !== (pid ?? null)) continue; }
      if (typeof opts.where === "function") { try { if (!opts.where(e.handle)) continue; } catch { continue; } }
      out.push(e);
    }
    if (center && opts.sort !== false) out.sort((a, b) => a.pos.distanceToSquared(center) - b.pos.distanceToSquared(center));
    if (opts.limit) out = out.slice(0, opts.limit);
    return opts.select === "ids" ? out.map((e) => e.id) : out.map((e) => e.handle);
  }

  // ---- events and acts
  emit(name, payload, options, from) {
    payload = deepUnwrap(payload);
    if (ACTS.has(name)) {
      const aud = options?.audience;
      if (aud && aud.kind === "player" && aud.id && aud.id !== this.localPlayer?.id) return;
      if (aud && aud.player && aud.player !== this.localPlayer?.id) return;
      if (aud && aud.kind === "nearby" && aud.position && this.localPlayer) { const r = aud.radius ?? 60, p = aud.position, q = this.localPlayer.pos; if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > r * r) return; }
      try { return this.act(name, payload, from); } catch (e) { fault(`act ${name}`, e); }
      return;
    }
    const to = options?.to;
    const deliver = () => {
      const ls = this.listeners.get(name);
      if (ls) for (const fn of [...ls]) { try { fn(payload, from?.handle); } catch (e) { fault(`on ${name}`, e); } }
      const targets = to ? [this.getEntity(to)].filter(Boolean) : [...this.entities.values()];
      for (const e of targets) for (const b of e.behaviors) { const ear = b.mod?.ears?.[name]; if (typeof ear === "function") { try { const r = ear(b.ctx, payload, from?.handle); if (r?.then) r.catch((x) => fault(`ear ${name}`, x)); } catch (x) { fault(`ear ${b.path} ${name}`, x); } } }
      for (const pl of this.places.values()) { const ear = pl.sim?.mod?.ears?.[name]; if (typeof ear === "function") { try { ear(pl.sim.ctx, payload, from?.handle); } catch (x) { fault(`sim ear ${name}`, x); } } }
      const rear = this.rootSim?.mod?.ears?.[name]; if (typeof rear === "function") { try { rear(this.rootSim.ctx, payload, from?.handle); } catch (x) { fault(`root ear ${name}`, x); } }
    };
    this.deferred.push(deliver);
    return `ev-${++this.timerSeq}`;
  }
  act(name, p, from) {
    switch (name) {
      case "playSound": return this.audio?.play(p, from);
      case "stopSound": return this.audio?.stop(p?.soundId);
      case "preload": return this.assets?.preload(p?.refs || []);
      case "fx": return this.fx?.spawnEffect(p, from);
      case "damageNumber": return this.hud?.damageNumber(p);
      case "screenShake": return this.render?.shake(p.intensity ?? 0.3, p.duration ?? 0.2);
      case "screenFlash": return this.hud?.flash(p.color ?? "#ffffff", p.duration ?? 0.15, p.intensity ?? 0.35);
      case "cameraPunch": return this.render?.punch(p.direction, p.intensity ?? 0.3);
      case "hitstop": return this.render?.hitstop(p.duration ?? 0.05);
      case "slowMo": return this.render?.slowMo(p.scale ?? 0.5, p.duration ?? 0.5);
      case "shockwave": return this.fx?.shockwave(p);
      case "slash": return this.fx?.slash(p);
      case "decal": return this.fx?.decal(p);
      case "flash": case "shake": case "squash": case "highlightSet": case "highlightClear": return this.fx?.objectJuice(name, p);
      case "impulse": { const e = this.getEntity(p.target); if (e && p.impulse) { e.vel.x += p.impulse.x ?? 0; e.vel.y += p.impulse.y ?? 0; e.vel.z += p.impulse.z ?? 0; this.physics?.impulse(e, p.impulse); } return; }
      case "uiEvent": return this.hud?.uiEvent(p);
      case "openSettings": return this.hud?.openSettings(p);
      default: return;
    }
  }
  on(name, fn) { let s = this.listeners.get(name); if (!s) this.listeners.set(name, (s = new Set())); s.add(fn); return () => s.delete(fn); }

  // ---- timers
  after(seconds, owner, b, hook, payload) {
    const id = `t${++this.timerSeq}`;
    this.timers.set(id, { at: this.clock + Math.max(0, +seconds || 0) * 1000, owner, b, hook, payload });
    return id;
  }
  sleep(seconds) { return new Promise((res) => { const id = `s${++this.timerSeq}`; this.timers.set(id, { at: this.clock + Math.max(0, +seconds || 0) * 1000, fn: res }); }); }

  // ---- places
  async enterPlace(ent, placeName, at) {
    const place = this.places.get(placeName);
    if (!place || !ent) return null;
    const from = ent.place;
    if (from === place) return placeName;
    await this.loadPlace(place);
    if (ent.destroyed || ent.place === place) return placeName;
    // the body and its children move into the new place
    const move = (e) => { e.place?.entities.delete(e); e.place = place; place.entities.add(e); e.children.forEach(move); };
    move(ent);
    this.render?.addToPlace(place, ent.obj);
    const sp = at || place.spawnPoint();
    this.teleport(ent, sp);
    ent.vel.set(0, 0, 0);
    if (ent === this.localPlayer) this.activatePlace(place, from);
    for (const b of ent.behaviors) if (b.mod?.onArrive) this.call(b, "onArrive", ent.handle);
    return placeName;
  }
  activatePlace(place, from) {
    this.activePlace = place;
    if (this.cameraRig) { this.cameraRig.place = place; }
    this.render?.showPlace(place);
    this.physics?.activate(place);
    if (from && from !== place) for (const b of [...this.worldBehaviors]) this.call(b, "onLeave", this.localPlayer?.handle);
  }
}

function tagBase(spec) { return (spec.tags && spec.tags[0]) || (spec.behavior ? String(Array.isArray(spec.behavior) ? spec.behavior[0] : spec.behavior).split("/").pop().replace(/\.js$/, "") : "obj"); }
function unwrapSpec(spec) { spec = deepUnwrap(spec); if (!spec || typeof spec !== "object") return {}; return spec; }

function makeWorldView(engine) {
  return {
    get state() { return engine.worldState; },
    set state(s) { engine.worldState = isPlain(s) ? s : {}; },
    get date() { return engine.dateStr; },
    get mode() { return "live"; },
    get privateRoom() { return true; },
    get version() { return 1; },
    get id() { return "super-robot-doom-offline"; },
    get address() { return "@beetlebirdman/super-robot-doom"; },
    get players() { return engine.localPlayer ? [engine.localPlayer.handle] : []; },
    get playerCount() { return engine.localPlayer ? 1 : 0; },
    get onlineCount() { return engine.localPlayer ? 1 : 0; },
    get assets() { return engine.assets?.metadata ?? {}; },
    get places() { const o = {}; for (const [n, p] of engine.places) o[n] = p.view; return o; },
    get defaultPlace() { return engine.config.defaultPlace || "main"; },
    get buyables() { return engine.config.buyables || {}; },
    get engine() { return engine.config.engine || {}; },
    get camera() { return engine.cameraView ?? {}; },
    get inputs() { return engine.config.inputs || {}; },
    get ui() { return engine.config.ui || {}; },
    get player() { return engine.config.player || {}; },
    get godMode() { return {}; },
    get creatorTabs() { return []; },
    get settling() { return false; },
    get files() { return []; },
    get passThrough() { return {}; },
    get routing() { return null; },
  };
}

// ---------------------------------------------------------------- ctx.sql: the world's tables in a local SQLite file (server /api/sql)
function makeSql(engine) {
  let chain = Promise.resolve();
  const send = (strings, values) => {
    let q = "", params = [];
    const bind = (v) => (typeof v === "boolean" ? (v ? 1 : 0) : v === undefined ? null : v !== null && typeof v === "object" ? JSON.stringify(v) : v);
    strings.forEach((part, i) => {
      const bits = String(part).split(/@caller\b/);
      bits.forEach((b, j) => { q += b; if (j < bits.length - 1) { q += "?"; params.push(PILOT.userId); } });
      if (i < values.length) { q += "?"; params.push(bind(values[i])); }
    });
    // one at a time, as the platform answers them
    const run = chain.then(() => fetch("/api/sql", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ q, params }) })).then(async (r) => { const j = await r.json(); if (!r.ok) { const e = new Error(j.error || "sql"); e.detail = j.error; throw e; } return j; });
    chain = run.catch(() => {});
    return run;
  };
  const raw = (strings, ...values) => send(strings, values);
  let ready = null;
  const migrate = () => (ready ??= loadModule("scripts/db.js").then((m) => m.migrate?.(raw)).catch((e) => fault("db migrate", e)));
  const tag = (strings, ...values) => {
    if (!Array.isArray(strings)) return tag; // ctx.sql({ mode: "live" })`…`
    return migrate().then(() => send(strings, values));
  };
  return tag;
}

// ---------------------------------------------------------------- the ctx a behaviour receives
export function makeCtx(engine, ent, b) {
  const self = ent ? ent.handle : null;
  const ctx = {
    get self() { return self; },
    get state() { return ent ? ent.state : {}; },
    set state(v) { if (ent) ent.state = v; },
    get world() { return engine.worldView; },
    get place() { return (b?.place ?? ent?.place ?? engine.activePlace)?.view; },
    get session() { return ent ? ent.session : (b.session ??= {}); },
    get player() { const p = engine.localPlayer; return p && !p.destroyed ? p.handle : null; },
    get quality() { return engine.quality; },
    get device() { return engine.device; },
    get dtMs() { return TICK * 1000; },
    get gapMs() { return TICK * 1000; },
    get lod() { return 1; },
    get view() { return engine.viewApi; },
    get music() { return engine.audio?.api ?? {}; },
    get files() { return { read: () => null, write: () => {}, delete: () => {} }; },
    get sql() { return engine.sqlStub; },
    now: () => engine.clock,
    random: () => engine.rng(),
    log: (...a) => console.log("[game]", ...a),
    warn: (...a) => console.warn("[game]", ...a),
    error: (...a) => { console.error("[game]", ...a); report("game error: " + a.map(String).join(" ")); },
    spawn: (a, b2) => { const spec = typeof a === "string" ? { ...(unwrap(b2) || {}), id: a } : a; const pl = spec?.place && engine.places.get(spec.place) || ent?.place || b?.place || engine.activePlace; return engine.spawn(spec, pl); },
    destroy: (id, opts) => { if (id == null) { if (ent) engine.destroy(ent); return; } for (const one of Array.isArray(id) ? id : [id]) engine.destroy(engine.getEntity(one)); },
    getObject: (id) => { const e = engine.getEntity(id); return e && !e.destroyed ? e.handle : null; },
    query: (opts) => engine.query(opts, ent, opts?.place ? null : (ent?.place ?? b?.place ?? null)),
    emit: (name, payload, options) => engine.emit(name, payload, options, ent),
    on: (name, fn) => engine.on(name, fn),
    after: (seconds, hook, payload) => engine.after(seconds, ent, b, hook, payload),
    cancel: (id) => { engine.timers.delete(id); },
    getTimers: () => [],
    sleep: (s) => engine.sleep(s),
    cross: (who, link) => { const e = engine.getEntity(who); const name = typeof link === "string" ? link : link?.place ?? link?.to; if (e && name) engine.enterPlace(e, name, link?.at ? vec(link.at) : null); return { crossed: true }; },
    enterPlace: (a, o) => { const e = typeof a === "string" && o ? engine.getEntity(a) : ent; const opts = typeof a === "string" && o ? o : a; const name = opts?.place ?? opts?.to; if (e && name) engine.enterPlace(e, name, opts?.at ? vec(opts.at) : null); return name ?? null; },
    attach: (who, parent, offset) => engine.attach?.(who, parent, offset),
    worldToScreen: (p) => engine.render?.worldToScreen(p) ?? null,
    getTerrainNormal: (x, z) => (ent?.place ?? engine.activePlace)?.terrain?.normalAt(x, z) ?? { x: 0, y: 1, z: 0 },
    getWaterLevelAt: (x, z) => (ent?.place ?? engine.activePlace)?.terrain?.waterAt?.(x, z) ?? null,
    readField: () => 0,
    getRoomId: () => "offline",
    presence: async () => [],
    changed: (glob) => engine.changedFor(b, glob),
    commit: () => {},
    notifyDm: () => {}, notifyDmOnce: () => {},
    proposePurchase: (buyer, itemId) => engine.hud?.purchaseUnavailable(itemId),
    purchase: () => null,
    job: () => null, awaitJob: async () => ({ ok: false, error: "offline" }),
    trade: () => null,
    resolveControls: () => ({ surface: {}, diagnostics: [] }),
    getObjectBoneNames: (id) => engine.render?.boneNames(id) ?? [],
    getObjectMorphTargetNames: () => [],
    getObjectSocket: () => null,
    stopFx: (id) => engine.fx?.stop(id),
    pulseFx: () => {},
    getFxState: () => null,
    getVibeAudio: () => null,
    getTimersFor: () => [],
  };
  return ctx;
}
