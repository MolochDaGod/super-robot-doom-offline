// Super Robot DOOM · offline runtime: the picture. WebGPU renderer (three.js), one group per place, sky and fog from the
// place's atmosphere, a fixed pool of lights fed by the objects' lights, the creator's look pass, and camera juice.
// Original code for this port.
import * as THREE from "three";
import * as TSL from "three/tsl";
import { WebGPURenderer, RenderPipeline, MeshBasicNodeMaterial, PointsNodeMaterial } from "three";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { Builder, poseRig } from "./build.js";
import { parseColor, toColor, DEG } from "./spec.js";
import { loadModule, fault, report, makeCtx } from "./core.js";

const POINTS = 12, SPOTS = 3;

export class Render {
  constructor(engine, canvas) {
    this.engine = engine;
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 6000);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);
    this.groups = new Map();
    this.builder = new Builder(engine, this);
    this.shakeT = 0; this.shakeI = 0; this.shakeDur = 0;
    this.punchV = new THREE.Vector2(); this.punchT = 0;
    this.shadowsOn = false;
  }
  async init() {
    const r = new WebGPURenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    await r.init();
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.engine.quality === "low" ? 1 : 1.5));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1;
    r.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = r;
    this.resize();
    addEventListener("resize", () => this.resize());
    this.makeSky();
    this.makeLights();
    this.pipeline = new RenderPipeline(r);
    this.scenePass = TSL.pass(this.scene, this.camera);
    this.pipeline.outputNode = this.scenePass;
  }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer?.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- places
  groupOf(place) {
    let g = this.groups.get(place);
    if (!g) { g = new THREE.Group(); g.name = "place:" + place.name; g.visible = false; this.scene.add(g); this.groups.set(place, g); }
    return g;
  }
  addToPlace(place, obj) { this.groupOf(place).add(obj); }
  showPlace(place) {
    for (const [p, g] of this.groups) g.visible = p === place;
    this.groupOf(place).visible = true;
    this.place = place;
    this.atmosphereChanged(place);
    this.setLook(place);
  }
  build(ent) { this.builder.build(ent); }
  dispose(ent) { this.builder.dispose(ent); }
  boneNames(id) { const e = this.engine.getEntity(id); return e?.vis?.rig ? Object.keys(e.vis.rig.joints) : []; }

  // ---------------------------------------------------------------- sky, fog, sun, stars
  makeSky() {
    this.skyU = { horizon: TSL.uniform(new THREE.Color(0.3, 0.4, 0.6)), zenith: TSL.uniform(new THREE.Color(0.05, 0.08, 0.18)), sunDir: TSL.uniform(new THREE.Vector3(0, 1, 0)), sunCol: TSL.uniform(new THREE.Color(1, 0.8, 0.6)), sunOn: TSL.uniform(1) };
    const m = new MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false });
    const dir = TSL.positionLocal.normalize();
    const up = dir.y.max(0);
    const sky = TSL.mix(this.skyU.horizon, this.skyU.zenith, up.pow(0.55));
    const below = TSL.mix(this.skyU.horizon, this.skyU.horizon.mul(0.35), dir.y.negate().max(0).pow(0.5));
    const sd = TSL.dot(dir, this.skyU.sunDir).max(0);
    const glow = this.skyU.sunCol.mul(sd.pow(64).mul(0.6).add(sd.pow(2000).mul(8))).mul(this.skyU.sunOn);
    m.colorNode = TSL.select(dir.y.greaterThan(0), sky, below).add(glow);
    m.fog = false;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), m);
    this.sky.frustumCulled = false; this.sky.renderOrder = -10;
    this.scene.add(this.sky);
    // stars: one fixed field, faded by the sky
    const n = 4000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let s = 12345; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      const band = Math.abs(u) < 0.25 && rnd() < 0.5; // a milky band
      pos[i * 3] = Math.cos(a) * r * 4800; pos[i * 3 + 1] = u * 4800; pos[i * 3 + 2] = Math.sin(a) * r * 4800;
      const b = (band ? 0.35 : 0.5) + rnd() * 0.8; col[i * 3] = b * (0.85 + rnd() * 0.2); col[i * 3 + 1] = b * 0.92; col[i * 3 + 2] = b;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const sm = new PointsNodeMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, sizeAttenuation: false });
    this.starU = TSL.uniform(1);
    sm.colorNode = TSL.vertexColor().rgb.mul(this.starU);
    sm.opacityNode = this.starU;
    sm.sizeNode = TSL.float(2);
    this.stars = new THREE.Points(g, sm); this.stars.frustumCulled = false; this.stars.renderOrder = -9;
    this.scene.add(this.stars);
  }
  makeLights() {
    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.position.set(30, 60, 20);
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0x8899bb, 0x222233, 0.8);
    this.scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffffff, 0.15);
    this.scene.add(this.ambient);
    this.points = [];
    for (let i = 0; i < POINTS; i++) { const l = new THREE.PointLight(0xffffff, 0, 10, 1.4); l.position.set(0, -9999, 0); this.scene.add(l); this.points.push(l); }
    this.spots = [];
    for (let i = 0; i < SPOTS; i++) { const l = new THREE.SpotLight(0xffffff, 0, 20, 0.6, 0.3, 1.4); l.position.set(0, -9999, 0); this.scene.add(l, l.target); this.spots.push(l); }
  }
  atmosphereChanged(place) {
    if (place !== this.place) return;
    const A = place.atmos ?? place.config.atmosphere ?? {};
    const tod = typeof A.cycle?.frozen === "number" ? A.cycle.frozen : (A.timeOfDay ?? 12);
    // the sun's arc: up from 6 to 18
    const ang = ((tod - 6) / 12) * Math.PI, elev = Math.sin(ang) * (A.sun?.orbit?.maxElevation ?? 62) * DEG;
    const az = ((A.sun?.rotation?.yaw ?? A.sun?.orbit?.noonYaw ?? 200) * DEG) + Math.cos(ang) * 1.2;
    const sd = new THREE.Vector3(Math.cos(elev) * Math.sin(az), Math.sin(elev), Math.cos(elev) * Math.cos(az)).normalize();
    const day = Math.max(0, Math.min(1, sd.y * 4 + 0.15));
    const fog = A.fog?.color != null ? toColor(A.fog.color) : null;
    let horizon, zenith;
    if (A.sky?.kind === "color") { horizon = toColor(A.sky.color ?? "#000000"); zenith = horizon.clone(); }
    else if (A.sky?.kind === "gradient") { horizon = toColor(A.sky.horizon ?? "#8899aa"); zenith = toColor(A.sky.zenith ?? "#223355"); }
    else {
      horizon = fog ? fog.clone() : new THREE.Color().setRGB(0.35, 0.45, 0.65);
      zenith = horizon.clone().multiplyScalar(0.28).lerp(new THREE.Color(0.01, 0.02, 0.08), 0.35);
      const dusk = new THREE.Color(0.9, 0.45, 0.25);
      if (day > 0 && day < 0.6) horizon.lerp(dusk, 0.25 * (1 - day / 0.6));
      if (day <= 0) { horizon.multiplyScalar(0.45); zenith.multiplyScalar(0.3); }
    }
    this.skyU.horizon.value.copy(horizon); this.skyU.zenith.value.copy(zenith);
    this.skyU.sunDir.value.copy(sd);
    this.skyU.sunOn.value = A.sky?.kind === "color" ? 0 : Math.max(0, Math.min(1, sd.y * 6 + 0.3));
    // stars show in the dark
    const st = A.stars?.enabled === false ? 0 : (A.stars?.density ?? (A.stars ? 0.8 : 0));
    const dark = A.sky?.kind === "color" ? 1 : Math.max(0, 1 - day * 1.6);
    this.starU.value = st * (A.stars?.brightness ?? 1) * Math.max(0.15, dark);
    this.stars.visible = this.starU.value > 0.01;
    // fog
    if (A.fog && A.fog.kind !== "off") {
      const c = fog ?? horizon;
      this.scene.fog = A.fog.kind === "exp2" ? new THREE.FogExp2(c, A.fog.density ?? 0.002) : new THREE.Fog(c, A.fog.near ?? 50, A.fog.far ?? 800);
    } else this.scene.fog = null;
    this.camera.far = Math.max(6000, (A.fog?.far ?? 0) * 1.2);
    this.camera.updateProjectionMatrix();
    // the sun (or the moon by night), sky light, ambient
    const sunCol = A.sun?.light?.color != null ? toColor(A.sun.light.color) : new THREE.Color(1, 0.92, 0.82).lerp(new THREE.Color(1, 0.55, 0.3), Math.max(0, 1 - sd.y * 3));
    const moonI = (A.moon?.intensity ?? 1) * 0.18;
    if (sd.y > -0.05) { this.sun.color.copy(sunCol); this.sun.intensity = (A.sun?.light?.intensity ?? 2.6) * Math.max(0.15, Math.min(1, sd.y * 3 + 0.2)); this.sun.position.copy(sd).multiplyScalar(100); }
    else { this.sun.color.setRGB(0.6, 0.7, 1); this.sun.intensity = moonI; this.sun.position.set(-sd.x, Math.abs(sd.y) + 0.4, -sd.z).multiplyScalar(100); }
    this.skyU.sunCol.value.copy(sunCol);
    const h = A.hemisphere;
    this.hemiBase = { sky: h?.skyColor != null ? toColor(h.skyColor) : zenith.clone().lerp(horizon, 0.5).multiplyScalar(1.4).addScalar(0.05), ground: h?.groundColor != null ? toColor(h.groundColor) : horizon.clone().multiplyScalar(0.25), intensity: h?.intensity ?? 1.1 * (A.environmentIntensity ?? 1) };
    this.ambBase = { color: A.ambient?.light?.color != null ? toColor(A.ambient.light.color) : new THREE.Color(1, 1, 1), intensity: A.ambient?.light?.intensity ?? 0.12 };
    // the look's tone map
    const tm = A.look?.toneMapping;
    this.renderer.toneMapping = tm === "none" || tm === "linear" ? THREE.NoToneMapping : tm === "neutral" ? THREE.NeutralToneMapping : tm === "agx" ? THREE.AgXToneMapping : tm === "reinhard" ? THREE.ReinhardToneMapping : tm === "cineon" ? THREE.CineonToneMapping : THREE.ACESFilmicToneMapping;
    if (this.pipeline) this.pipeline.needsUpdate = true;
  }
  async setLook(place) {
    const A = place.atmos ?? place.config.atmosphere ?? {};
    const path = A.look?.script;
    const key = (path || "") + "|" + this.engine.quality;
    if (this.lookKey === key) return;
    this.lookKey = key;
    let out = this.scenePass;
    if (this.engine.quality === "high" && (A.look?.params?.bloomStrength ?? 0.12) > 0) {
      try { const sp = this.scenePass; out = sp.add(bloom(sp, A.look?.params?.bloomStrength ?? 0.12, 0.35, 0.85)); } catch (e) { fault("bloom", e); }
    }
    if (path) {
      try {
        const mod = await loadModule(path);
        const params = A.look?.params || {};
        const ctx = { scene: out, quality: this.engine.quality, device: this.engine.device, params, param: (n, d = 0) => TSL.uniform(typeof params[n] === "number" ? params[n] : d), time: TSL.time };
        const node = mod.look?.(ctx);
        if (node) out = node;
      } catch (e) { fault(`look ${path}`, e); }
    }
    this.pipeline.outputNode = out;
    this.pipeline.needsUpdate = true;
  }

  // ---------------------------------------------------------------- juice
  shake(intensity, duration) { this.shakeI = Math.max(this.shakeI * (this.shakeT / Math.max(0.001, this.shakeDur)), intensity); this.shakeT = this.shakeDur = Math.max(0.05, duration); }
  punch(dir, intensity) { const d = dir || { x: 0, y: 1 }; this.punchV.set((d.x ?? 0) * intensity, (d.y ?? 1) * intensity); this.punchT = 0.18; }
  hitstop(d) { this.engine.hitstopUntil = performance.now() + Math.min(0.3, d) * 1000; }
  slowMo(scale, duration) { this.engine.slowMo = { scale: Math.max(0.05, scale), until: performance.now() + duration * 1000 }; }
  worldToScreen(p) {
    const v = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    const vis = v.z < 1 && v.z > -1 && Math.abs(v.x) <= 1.2 && Math.abs(v.y) <= 1.2;
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, visible: vis, onScreen: vis, behind: v.z >= 1, depth: v.z };
  }

  // ---------------------------------------------------------------- each frame
  frame(dt, nowS) {
    const E = this.engine, rig = E.cameraRig, cam = this.camera;
    if (rig) {
      cam.position.copy(rig.pos);
      cam.quaternion.copy(this.camView ?? rig.quat);
      if (rig.camOffset) cam.position.add(rig.camOffset);
      const C = rig.cam || {};
      const fov = C.fov ?? 70;
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    }
    // shake and punch
    if (this.shakeT > 0) { this.shakeT -= dt; const k = this.shakeI * Math.max(0, this.shakeT / this.shakeDur); cam.position.x += (Math.random() - 0.5) * k * 0.5; cam.position.y += (Math.random() - 0.5) * k * 0.5; cam.rotation.z += (Math.random() - 0.5) * k * 0.04; }
    if (this.punchT > 0) { this.punchT -= dt; const k = Math.max(0, this.punchT / 0.18); cam.rotateX(this.punchV.y * 0.05 * k); cam.rotateY(-this.punchV.x * 0.05 * k); }
    this.sky.position.copy(cam.position); this.stars.position.copy(cam.position);
    // the local body hides from its own eye
    const lp = E.localPlayer;
    if (lp && lp.obj) {
      const hide = !!rig?.cam?.hideLocalPlayer;
      if (lp.visualRoot) lp.visualRoot.visible = !hide && lp.visible;
      for (const c of lp.children) c.obj.visible = !hide || c.props.visibleInFirstPerson === true;
      if (E.hiddenChanged) { E.hiddenChanged = false; for (const id of this.hiddenNow || []) { const e = E.entities.get(id); if (e) e.obj.visible = true; } this.hiddenNow = (lp.hiddenIds || []).slice(); }
      for (const id of this.hiddenNow || []) { const e = E.entities.get(id); if (e) e.obj.visible = false; }
    }
    cam.updateMatrixWorld();
    this.builder.frame(cam, nowS);
    for (const e of E.rigged) { if (e.destroyed || !e.vis?.rig) { E.rigged.delete(e); continue; } poseRig(e, nowS); }
    this.poolLights(cam);
    this.renderer.toneMappingExposure = 1;
    this.pipeline.render();
  }
  poolLights(cam) {
    const cp = cam.position;
    const pts = [], spots = [];
    let hemiAdd = null, ambAdd = 0;
    const g = this.place ? this.groupOf(this.place) : null;
    for (const l of this.builder.lights) {
      if (!l.on || l.ent.destroyed || l.ent.place !== this.place || !l.node.parent) continue;
      if (l.kind === "point" || l.kind === "spot") {
        l.node.getWorldPosition(l.wp ??= new THREE.Vector3());
        if (!isVisible(l.node)) continue;
        const d = l.wp.distanceToSquared(cp);
        const range = l.distance || 30;
        if (d > (range + 60) ** 2) continue;
        (l.kind === "spot" ? spots : pts).push([d / Math.max(1, l.intensity), l]);
      } else if (l.kind === "hemisphere") { hemiAdd = l; }
      else if (l.kind === "ambient") { ambAdd += l.intensity; }
    }
    pts.sort((a, b) => a[0] - b[0]); spots.sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < POINTS; i++) {
      const p = this.points[i], l = pts[i]?.[1];
      if (!l) { p.intensity = 0; continue; }
      p.position.copy(l.wp); p.color.copy(l.color); p.intensity = l.intensity * LIGHT_SCALE; p.distance = l.distance || 0; p.decay = l.decay ?? 1.4;
    }
    for (let i = 0; i < SPOTS; i++) {
      const s = this.spots[i], l = spots[i]?.[1];
      if (!l) { s.intensity = 0; continue; }
      s.position.copy(l.wp); s.color.copy(l.color); s.intensity = l.intensity * LIGHT_SCALE * 1.5; s.distance = l.distance || 0; s.angle = Math.min(1.5, l.angle); s.penumbra = l.penumbra;
      l.node.getWorldDirection(_d); s.target.position.copy(l.wp).addScaledVector(_d, 5);
    }
    const hb = this.hemiBase;
    if (hb) {
      if (hemiAdd) { this.hemi.color.copy(hemiAdd.color); this.hemi.groundColor.copy(hemiAdd.groundColor); this.hemi.intensity = hemiAdd.intensity; }
      else { this.hemi.color.copy(hb.sky); this.hemi.groundColor.copy(hb.ground); this.hemi.intensity = hb.intensity; }
      this.ambient.color.copy(this.ambBase.color); this.ambient.intensity = this.ambBase.intensity + ambAdd * 0.5;
    }
  }
}
const LIGHT_SCALE = 1.6;
const _d = new THREE.Vector3();
function isVisible(o) { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; }
