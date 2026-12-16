// Super Robot DOOM · offline runtime: boot and the loop. Loads the creator's world tree from the local server, builds
// every place, seats the offline pilot with the camera rig, and runs the world at 30 ticks a second with the picture,
// sound and HUD every frame. Saves go to the app's save file (and this window's local storage as a mirror).
// Original code for this port.
import * as THREE from "three";
import { Engine, TICK, PILOT, CameraHandle, loadModule, modSync, makeCtx, fault, report, loadStats } from "./engine/core.js";
import { treePath, clone, isPlain } from "./engine/spec.js";
import { Render } from "./engine/render.js";
import { Physics, initPhysics } from "./engine/physics.js";
import { Terrain } from "./engine/terrain.js";
import { FX } from "./engine/fx.js";
import { Audio } from "./engine/audio.js";
import { Hud } from "./engine/hud.js";
import { Input } from "./engine/input.js";
import * as assets from "./engine/assets.js";
import { stepTweens } from "builtin/tween";
import { sunDirection, sunRadiance } from "builtin/lighting";

// the app's server closes once no window has pinged it for a while: ping from the first moment, start screen included
const ping = () => fetch("/api/ping").catch(() => {});
ping(); setInterval(ping, 5000);

// the boot screen: a line saying what is loading and a bar for how far along it is
let barAt = 0;
const bar = (f) => { barAt = Math.max(barAt, Math.min(1, f)); const el = document.querySelector("#boot-bar > i"); if (el) el.style.width = (barAt * 100).toFixed(1) + "%"; };
const msg = (t, f) => { const el = document.getElementById("boot-msg"); if (el) el.textContent = t; if (f != null) bar(f); };
addEventListener("error", (e) => report(`page error: ${e.message} @ ${e.filename}:${e.lineno}`));
addEventListener("unhandledrejection", (e) => report(`unhandled: ${e.reason?.stack || e.reason?.message || e.reason}`));

const SETTINGS_KEY = "srd-offline-settings";
const SAVE_KEY = "srd-offline-save";
const settings = Object.assign({ quality: "high", master: 0.9, sfx: 0.8, music: 0.7, mouse: 1, invertY: false, pad: 1 }, safeJson(localStorage.getItem(SETTINGS_KEY)) || {});

boot().catch((e) => { fault("boot", e); bootError(e); });

// a failed start says what went wrong and offers another try, instead of a stuck loading line
function bootError(e) {
  const text = String(e?.message || e || "unknown error");
  const gpu = /webgpu|webgl|adapter|gpu|context/i.test(text);
  msg("");
  document.getElementById("boot")?.classList.add("failed");
  const box = document.getElementById("boot-actions"); if (!box) return;
  box.innerHTML = "";
  const h = document.createElement("div"); h.className = "boot-err-title"; h.textContent = "Super Robot DOOM couldn't start";
  const p = document.createElement("div"); p.className = "boot-err"; p.textContent = text;
  const hint = document.createElement("div"); hint.className = "boot-note";
  hint.textContent = (gpu ? "Your graphics driver may not support WebGPU or WebGL 2: updating it usually fixes this. " : "")
    + "Details are written to %LOCALAPPDATA%\\SuperRobotDoomOffline\\app.log.";
  const again = document.createElement("button"); again.textContent = "TRY AGAIN"; again.addEventListener("click", () => location.reload());
  box.append(h, p, again, hint);
}

async function boot() {
  msg("reading the world…", 0.03);
  const W = await (await fetch("/api/world")).json();
  try { const p = await (await fetch("/api/pilot", { cache: "no-store" })).json(); if (p?.userId) Object.assign(PILOT, p); } catch {}
  if (!W?.config) throw new Error("the world's files are missing");
  const saved = await loadSave();

  const E = new Engine({ config: W.config, places: Object.fromEntries(Object.entries(W.places).map(([n, p]) => [n, p.config])), quality: settings.quality });
  globalThis.SRD = E;
  // ctx.now() is the world's clock: it keeps running between visits, so deadlines saved in the pilot's state still mean what they meant
  if (saved && isFinite(saved.clock)) E.clock = saved.clock + 2000;
  E.settings = settings;
  E.device.quality = settings.quality;
  E.assets = { ...assets, metadata: assetMeta(E) };

  msg("starting physics…", 0.1);
  await initPhysics();
  E.physics = new Physics(E);

  msg("starting the renderer…", 0.2);
  const canvas = document.getElementById("view");
  E.render = new Render(E, canvas);
  await E.render.init();
  E.fx = new FX(E, E.render);
  E.audio = new Audio(E);
  E.hud = new Hud(E);
  E.input = new Input(E, canvas);
  E.openSettings = () => openSettings(E);
  E.attach = (who, parent, offset) => attach(E, who, parent, offset);

  // places: their scenes, terrain and sim load the first time someone goes there
  const placeInfo = W.places;
  E.loadPlace = (place) => (place.loading ??= loadPlace(E, place, placeInfo[place.name]));

  // the world's own program and doorway
  if (W.rootSim) E.rootSim = await makeSim(E, W.rootSim, null);
  for (const path of W.config.engine?.behaviors || []) {
    const b = { path: treePath(path), mod: null, ctx: null, session: {} };
    try { b.mod = await loadModule(b.path); } catch {}
    b.ctx = makeCtx(E, null, b);
    E.worldBehaviors.push(b);
  }

  // the player's templates and the HUD load while the first place builds
  msg("building Neptune…", 0.3);
  // the bar follows the world's modules, scenes and art as they arrive
  const ticker = setInterval(() => { if (loadStats.asked) bar(0.3 + 0.65 * (loadStats.done / loadStats.asked)); }, 120);
  const startName = W.config.defaultPlace || "main";
  const resumeMain = saved?.player?.place === startName && saved.player.pos;
  const start = E.places.get(startName);
  await Promise.all([E.loadPlace(start), loadModule(W.config.player.split("#")[0]), loadModule(W.config.camera.split("#")[0]), E.hud.mount(W.config.ui?.render || "scripts/ui-door.js")]);

  // the pilot
  if (saved?.world && isPlain(saved.world)) E.worldState = saved.world;
  const pspec = await E.resolveTemplate({ template: W.config.player });
  const at = resumeMain ? saved.player.pos : start.spawnPoint();
  pspec.feetPosition = { x: at.x, y: at.y, z: at.z };
  if (isPlain(saved?.player?.state)) {
    pspec.state = { ...(pspec.state || {}), ...saved.player.state };
    // a pause belongs to the session it was opened in: the place it froze starts fresh, so the pilot does too
    delete pspec.state.menu;
  }
  const behaviors = pspec.behavior; delete pspec.behavior;
  E.spawn({ ...pspec, id: PILOT.id }, start, null, PILOT.id);
  const pl = E.getEntity(PILOT.id);
  Object.assign(pl, { isLocal: true, isPlayer: true, userId: PILOT.userId, displayName: PILOT.displayName, arrival: { kind: saved ? "rejoin" : "join", request: null } });
  if (resumeMain && saved.player.yaw != null) { pl.handle.yaw = saved.player.yaw; E.view.yaw = saved.player.yaw * Math.PI / 180; }
  E.localPlayer = pl;
  pl.behaviorPaths = (Array.isArray(behaviors) ? behaviors : behaviors ? [behaviors] : []).map(treePath);
  pl.session = isPlain(saved?.player?.session) ? saved.player.session : {};

  // the camera rig
  const cspec = await E.resolveTemplate({ template: W.config.camera });
  const cbeh = cspec.behavior; delete cspec.behavior;
  E.spawn({ ...cspec, id: "camera-" + PILOT.id, physics: undefined }, start, null, "camera-" + PILOT.id);
  const rig = E.getEntity("camera-" + PILOT.id);
  rig.cam = { sensitivity: cspec.sensitivity ?? 3, orientation: cspec.orientation, kind: cspec.kind, pointerLock: undefined, fov: undefined, hideLocalPlayer: false };
  rig.handle = new CameraHandle(rig);
  rig.mirror = { yaw: E.view.yaw, pitch: E.view.pitch };
  rig.state.yaw = E.view.yaw; rig.state.pitch = E.view.pitch;
  rig.isRig = true;
  E.cameraRig = rig;
  E.cameraView = rig.handle;
  pl.camera = rig.handle;
  // the pilot and the rig wake together
  rig.behaviorPaths = (Array.isArray(cbeh) ? cbeh : cbeh ? [cbeh] : []).map(treePath);
  E.attachBehaviors(pl);
  E.attachBehaviors(rig);

  // the rig follows its pilot between places
  const baseActivate = E.activatePlace.bind(E);
  E.activatePlace = (place, from) => {
    if (rig.place !== place) { rig.place?.entities.delete(rig); rig.place = place; place.entities.add(rig); E.render.addToPlace(place, rig.obj); }
    baseActivate(place, from);
    E.lastPlaceAt = performance.now();
    scheduleSave(E, 500);
  };
  E.activatePlace(start, null);
  for (const b of E.worldBehaviors) E.call(b, "onArrive", pl.handle);

  clearInterval(ticker);
  msg("ready", 1);
  await startGate(E);
  E.audio.start();
  E.userActivated = true;
  document.getElementById("boot").classList.add("gone");
  setTimeout(() => document.getElementById("boot")?.remove(), 800);
  loop(E);
  setInterval(() => saveNow(E), 15000);
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(E, true); });
  addEventListener("pagehide", () => saveNow(E, true));
}

// ---------------------------------------------------------------- places
async function loadPlace(E, place, info) {
  info = info || { cells: [], sim: null };
  const cfg = place.config;
  // terrain first: rows stand on it
  if (cfg.terrain && cfg.terrain.kind && cfg.terrain.kind !== "off") {
    try {
      const t = new Terrain(E, place, cfg.terrain);
      await t.load();
      E.render.groupOf(place).add(t.group);
      t.addCollider(E.physics.worldOf(place).world);
    } catch (e) { fault(`terrain ${place.name}`, e); }
  }
  // every cell's rows; their scripts and templates load before anything spawns
  const rows = [];
  const scenes = await Promise.all(info.cells.map((c) => loadModule(c).then((m) => m.default).catch((e) => { fault(`scene ${c}`, e); return null; })));
  for (const sc of scenes) if (sc && typeof sc === "object") for (const [id, row] of Object.entries(sc)) if (row && typeof row === "object") rows.push({ ...row, id });
  const paths = new Set();
  const collect = (r) => {
    for (const b of [].concat(r.behavior || [])) paths.add(treePath(b));
    if (r.template) paths.add(treePath(String(r.template).split("#")[0]));
    if (r.primitive?.kind === "scripted" && r.primitive.script) paths.add(treePath(r.primitive.script));
    for (const m of [r.material, r.sprite?.material]) if (m?.kind === "scripted" && m.script) paths.add(treePath(m.script));
    if (Array.isArray(r.children)) r.children.forEach((c) => c && collect(c));
  };
  rows.forEach(collect);
  await Promise.all([...paths].map((p) => loadModule(p).catch(() => null)));
  // parents before children
  const depth = (r) => (r.parent ? String(r.parent).split("/").length : 0) + (r.id.split("/").length - 1) * 0.01;
  rows.sort((a, b) => depth(a) - depth(b));
  for (const r of rows) { try { E.spawn(r, place); } catch (e) { fault(`spawn ${r.id}`, e); } }
  if (info.sim) place.sim = await makeSim(E, info.sim, place);
  place.loaded = true;
}
function cadenceOf(c) {
  if (c == null) return TICK;
  if (typeof c === "number") return c;
  const m = String(c).match(/^([\d.]+)\s*(ms|s)?$/);
  if (!m) return TICK;
  return m[2] === "ms" ? +m[1] / 1000 : +m[1];
}
async function makeSim(E, path, place) {
  try {
    const mod = await loadModule(path);
    const b = { path: treePath(path), mod, ctx: null, place, session: {} };
    b.ctx = makeCtx(E, null, b);
    return { mod, ctx: b.ctx, b, every: cadenceOf(mod.cadence), lastAt: -1e9 };
  } catch (e) { fault(`sim ${path}`, e); return null; }
}

// ---------------------------------------------------------------- the loop
function loop(E) {
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    let dt = Math.min(0.25, (now - last) / 1000); last = now;
    // hitstop holds the world; slow motion stretches it
    let scale = 1;
    if (E.hitstopUntil && now < E.hitstopUntil) scale = 0;
    else if (E.slowMo && now < E.slowMo.until) scale = E.slowMo.scale;
    acc += dt * scale;
    let n = 0;
    while (acc >= TICK && n < 8) { tick(E); acc -= TICK; n++; }
    if (n === 8) acc = 0;
    try { present(E, dt, acc / TICK, now); } catch (e) { fault("frame", e); }
  };
  requestAnimationFrame(frame);
}

function tick(E) {
  E.tickNo++;
  // where everyone stood, for the frames between ticks
  for (const e of E.entities.values()) if (!e.parent) { (e.prev ??= new THREE.Vector3()).copy(e.pos); (e.prevQ ??= new THREE.Quaternion()).copy(e.quat); }
  E.clock += TICK * 1000;
  // objects whose scripts have landed wake up
  if (E.pending.length) { const p = E.pending; E.pending = []; for (const e of p) if (!e.destroyed) E.start(e); }
  const rig = E.cameraRig, pl = E.localPlayer;
  // the view's mirror on the rig (a script's write to state.yaw / pitch turns the view)
  if (rig) { rig.state.yaw = E.view.yaw; rig.state.pitch = E.view.pitch; rig.mirror = { yaw: E.view.yaw, pitch: E.view.pitch }; }
  // input to the pilot, the rig and whatever the pilot drives
  const inp = E.input.snapshot();
  for (const ent of [pl, rig, pl?.controlling ? E.getEntity(pl.controlling) : null]) {
    if (!ent || !ent.started || ent.destroyed) continue;
    for (const b of ent.behaviors) if (b.mod?.onInput) E.call(b, "onInput", inp);
  }
  // updates
  const now = E.clock / 1000;
  for (const e of [...E.entities.values()]) {
    if (!e.started || e.destroyed) continue;
    if (e.diesAt && E.clock >= e.diesAt) { E.destroy(e); continue; }
    for (const b of e.behaviors) {
      const up = b.mod?.update;
      if (typeof up !== "function") continue;
      if (b.schedule) {
        if (now - b.lastRun < b.schedule - 1e-6) continue;
        const d = b.lastRun ? Math.min(1, now - b.lastRun) : b.schedule; b.lastRun = now;
        E.call(b, "update", d);
      } else E.call(b, "update", TICK);
      if (e.destroyed) break;
    }
  }
  if (rig && !rig.destroyed) {
    if (rig.state.yaw !== rig.mirror.yaw && isFinite(rig.state.yaw)) E.view.yaw = rig.state.yaw;
    if (rig.state.pitch !== rig.mirror.pitch && isFinite(rig.state.pitch)) E.view.pitch = rig.state.pitch;
  }
  // sims at their cadence
  const sims = [E.rootSim, ...[...E.places.values()].map((p) => p.sim)].filter(Boolean);
  for (const s of sims) if (now - s.lastAt >= s.every - 1e-6) { s.lastAt = now; E.call(s.b, "tick"); }
  // bodies
  const place = E.activePlace;
  if (place) { try { E.physics.step(place, TICK); } catch (e) { fault("physics step", e); } }
  // timers
  if (E.timers.size) {
    for (const [id, t] of [...E.timers]) {
      if (t.at > E.clock) continue;
      E.timers.delete(id);
      if (t.fn) { try { t.fn(); } catch (e) { fault("sleep", e); } continue; }
      if (t.owner?.destroyed) continue;
      const bs = t.b ? [t.b] : t.owner?.behaviors || [];
      for (const b of bs) { const fn = b.mod?.[t.hook]; if (typeof fn === "function") { try { const r = fn(b.ctx, t.payload); r?.catch?.((x) => fault(`after ${t.hook}`, x)); } catch (x) { fault(`${b.path} ${t.hook}`, x); } } else { const ear = b.mod?.ears?.[t.hook]; if (typeof ear === "function") { try { ear(b.ctx, t.payload); } catch (x) { fault(`${b.path} ${t.hook}`, x); } } } }
    }
  }
  // events said this tick
  for (let guard = 0; E.deferred.length && guard < 8; guard++) { const d = E.deferred; E.deferred = []; for (const fn of d) fn(); }
  stepTweens(E);
  // what changed reaches the picture, the bodies and the sound
  if (E.dirty.size) {
    const dirty = [...E.dirty]; E.dirty.clear();
    for (const e of dirty) {
      const keys = e.dirtyKeys || new Set(); e.dirtyKeys = null;
      if (e.destroyed) continue;
      try { E.render.builder.refresh(e, keys); } catch (x) { fault(`refresh ${e.id}`, x); }
      if (keys.has("physics") || (keys.has("primitive") && e.body)) { try { E.physics.rebuild(e.body ? e : (E.physics.add(e), e)); } catch (x) { fault(`physics ${e.id}`, x); } }
      if (keys.has("audio")) E.audio.entityAudio(e);
      if (keys.has("fx")) E.fx.attach(e);
    }
  }
  if (E.tickNo % 30 === 0) for (const e of E.audio.objAudio.keys()) if (e.destroyed) E.audio.entityAudio(e);
}

const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, "YXZ"), _v = new THREE.Vector3();
function present(E, dt, alpha, nowMs) {
  E.input.frame(dt);
  const rig = E.cameraRig, pl = E.localPlayer;
  // glide what moved between ticks
  for (const e of E.entities.values()) {
    if (e.parent || !e.prev || e === rig) continue;
    if (e.teleportedAt === E.tickNo) { e.obj.position.copy(e.pos); continue; }
    if (e.prev.distanceToSquared(e.pos) > 400) { e.obj.position.copy(e.pos); continue; }
    e.obj.position.lerpVectors(e.prev, e.pos, alpha);
    if (!e.prevQ.equals(e.quat)) e.obj.quaternion.slerpQuaternions(e.prevQ, e.quat, alpha);
  }
  if (rig && pl && pl.prev) { _v.lerpVectors(pl.prev, pl.pos, alpha).sub(pl.pos); if (_v.lengthSq() > 4) _v.set(0, 0, 0); rig.camOffset = (rig.camOffset ?? new THREE.Vector3()).copy(_v); rig.obj.position.copy(rig.pos); }
  // the eye looks where the view looks, every frame (the rig's roll on top)
  if (rig) {
    const v = E.view;
    if (rig.cam?.minYaw != null || rig.cam?.maxYaw != null) v.yaw = Math.max(rig.cam.minYaw ?? -Infinity, Math.min(rig.cam.maxYaw ?? Infinity, v.yaw));
    _e.setFromQuaternion(rig.quat, "YXZ");
    rig.present = true;
    _e.set(v.pitch, v.yaw, _e.z, "YXZ");
    rig.quatView = (rig.quatView ?? new THREE.Quaternion()).setFromEuler(_e);
  }
  E.render.camView = rig?.quatView ?? null;
  // the sun for the creator's shaders
  try { const sd = E.render.skyU?.sunDir?.value; if (sd) sunDirection.value.copy(sd); const sc = E.render.sun; if (sc) sunRadiance.value.copy(sc.color).multiplyScalar(Math.max(0, sd?.y ?? 1) > 0 ? sc.intensity / 2 : 0); } catch {}
  E.fx.step(dt);
  E.render.frame(dt, nowMs / 1000);
  E.fx.draw(E.render.camera);
  E.audio.frame(E.render.camera);
  E.hud.frame(nowMs);
  hint(E);
}

// ---------------------------------------------------------------- attaching one object to another (ctx.attach)
function attach(E, who, parent, offset) {
  const e = E.getEntity(who); if (!e) return false;
  const p = parent ? E.getEntity(parent) : null;
  if (e.parent) { const i = e.parent.children.indexOf(e); if (i >= 0) e.parent.children.splice(i, 1); }
  if (p) {
    e.parent = p; p.children.push(e); p.obj.add(e.obj);
    const o = offset?.position || offset || { x: 0, y: 0, z: 0 };
    e.pos.set(o.x ?? 0, o.y ?? 0, o.z ?? 0); e.syncObj();
  } else {
    const wp = e.worldPos; e.parent = null; E.render.addToPlace(e.place, e.obj); e.pos.copy(wp); e.syncObj();
  }
  E.physics.teleport(e);
  return true;
}

// ---------------------------------------------------------------- the start gate (a click lets the sound play)
const KEYS = [["WASD", "move"], ["Mouse", "look"], ["Left click", "fire"], ["Right click / F", "melee"], ["Space", "jump · fly"], ["Shift", "dodge"],
  ["G", "special"], ["R", "transform"], ["Q / E · wheel", "weapons"], ["H", "hangar"], ["M", "radio"], ["Esc / P", "pause"]];
function startGate(E) {
  return new Promise((res) => {
    const box = document.getElementById("boot-actions");
    box.innerHTML = "";
    const btn = document.createElement("button");
    btn.className = "boot-start"; btn.textContent = "START";
    const set = document.createElement("button");
    set.className = "boot-sub"; set.textContent = "SETTINGS";
    set.addEventListener("click", () => openSettings(E));
    const row = document.createElement("div"); row.className = "boot-row"; row.append(btn, set);
    const keys = document.createElement("div"); keys.className = "boot-keys";
    for (const [k, v] of KEYS) { const c = document.createElement("div"); const b = document.createElement("b"); b.textContent = k; const t = document.createElement("span"); t.textContent = v; c.append(b, t); keys.appendChild(c); }
    const pad = document.createElement("div"); pad.className = "boot-note"; pad.textContent = "A controller works too. The game's own menus show every control.";
    const note = document.createElement("div");
    note.className = "boot-note";
    note.textContent = "Super Robot DOOM is @beetlebirdman's Spawn world, in an offline edition made with the creator's permission (relayed by the player). Everything plays on this PC with no network; progress saves on its own.";
    box.append(row, keys, pad, note);
    btn.focus();
    const go = () => { btn.disabled = true; res(); };
    btn.addEventListener("click", go, { once: true });
    addEventListener("keydown", function k(e) { if (document.getElementById("srd-dialog")?.open) return; if (e.code === "Enter" || e.code === "Space") { removeEventListener("keydown", k); go(); } });
  });
}

let hintEl = null;
function hint(E) {
  hintEl ??= document.getElementById("srd-hint");
  const show = E.input.wantLock && !E.input.locked && !document.getElementById("srd-dialog")?.open;
  if (hintEl && hintEl.classList.contains("on") !== show) hintEl.classList.toggle("on", show);
}

// ---------------------------------------------------------------- saves
async function loadSave() {
  let disk = null, local = null;
  try { const r = await fetch("/api/save", { cache: "no-store" }); if (r.ok) disk = await r.json(); } catch {}
  local = safeJson(localStorage.getItem(SAVE_KEY));
  const best = [disk, local].filter((s) => s && s.v === 1).sort((a, b) => (b.at || 0) - (a.at || 0))[0];
  return best || null;
}
function snapshot(E) {
  const pl = E.localPlayer;
  if (!pl || pl.destroyed) return null;
  return {
    v: 1, at: Date.now(), pilot: PILOT.displayName, clock: E.clock,
    player: { place: pl.place?.name, pos: { x: pl.pos.x, y: pl.pos.y, z: pl.pos.z }, yaw: pl.handle.yaw, state: safeClone(pl.state), session: safeClone(pl.session) },
    world: safeClone(E.worldState),
  };
}
let saveTimer = 0;
function scheduleSave(E, ms) { clearTimeout(saveTimer); saveTimer = setTimeout(() => saveNow(E), ms); }
let savingStopped = false; // after a reset, nothing writes the old pilot back on the way out
function saveNow(E, leaving = false) {
  if (savingStopped) return;
  const s = snapshot(E); if (!s) return;
  const text = JSON.stringify(s);
  try { localStorage.setItem(SAVE_KEY, text); } catch {}
  if (leaving && navigator.sendBeacon) { navigator.sendBeacon("/api/save", new Blob([text], { type: "application/json" })); return; }
  fetch("/api/save", { method: "PUT", body: text, headers: { "Content-Type": "application/json" } }).catch(() => {});
}
function safeClone(v) { try { return JSON.parse(JSON.stringify(v ?? {})); } catch { return {}; } }
function safeJson(t) { try { return t ? JSON.parse(t) : null; } catch { return null; } }

// ---------------------------------------------------------------- asset facts (song lengths for the radio)
function assetMeta(E) {
  const asked = new Set();
  return new Proxy({}, {
    get(_, ref) {
      if (typeof ref !== "string") return undefined;
      const d = E.audio?.durations.get(ref);
      if (d) return { duration: d };
      if (/\.(mp3|ogg|wav)$/i.test(ref) && !asked.has(ref)) { asked.add(ref); E.audio?.buffer(ref); }
      return undefined;
    },
    has() { return true; },
  });
}

// ---------------------------------------------------------------- settings (the in-page dialog)
function openSettings(E) {
  const d = document.getElementById("srd-dialog");
  const s = E.settings;
  const body = document.createElement("div");
  const row = (label, el) => { const l = document.createElement("label"); const t = document.createElement("span"); t.textContent = label; l.append(t, el); body.appendChild(l); return el; };
  const range = (v, min, max, step) => { const i = document.createElement("input"); i.type = "range"; i.min = min; i.max = max; i.step = step; i.value = v; return i; };
  const q = document.createElement("select");
  for (const [v, t] of [["high", "High"], ["medium", "Medium"], ["low", "Low"]]) { const o = document.createElement("option"); o.value = v; o.textContent = t; if (s.quality === v) o.selected = true; q.appendChild(o); }
  row("Picture quality (restarts the view)", q);
  const master = row("Volume", range(s.master, 0, 1, 0.05));
  const music = row("Music", range(s.music, 0, 1, 0.05));
  const sfx = row("Effects", range(s.sfx, 0, 1, 0.05));
  const mouse = row("Mouse speed", range(s.mouse, 0.2, 3, 0.05));
  const inv = document.createElement("input"); inv.type = "checkbox"; inv.checked = !!s.invertY; row("Invert mouse Y", inv);
  const apply = () => { s.master = +master.value; s.music = +music.value; s.sfx = +sfx.value; s.mouse = +mouse.value; s.invertY = inv.checked; E.audio.applyVolumes(); localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); };
  for (const el of [master, music, sfx, mouse, inv]) el.addEventListener("input", apply);
  E.hud.ask("Settings", body, [{ label: "Reset progress…", value: "reset" }, { label: "Done", value: true }]).then(async (v) => {
    apply();
    if (v === "reset") return askReset(E);
    if (q.value !== s.quality) { s.quality = q.value; localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); saveNow(E); setTimeout(() => location.reload(), 300); }
  });
}

// a fresh start, asked in the game's own dialog: the pilot's save goes (the app keeps the old one as save.json.bak)
async function askReset(E) {
  const p = document.createElement("p");
  p.textContent = "This clears your pilot's progress: training, stages, unlocked frames, scrap and score. Your settings and the local records board stay. The old save is kept as save.json.bak beside the new one.";
  const ok = await E.hud.ask("Start over?", p, [{ label: "Keep my progress", value: false }, { label: "Reset progress", value: true }]);
  if (!ok) return;
  savingStopped = true;
  try { localStorage.removeItem(SAVE_KEY); } catch {}
  try { await fetch("/api/save", { method: "DELETE" }); } catch {}
  location.reload();
}
