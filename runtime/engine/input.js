// Super Robot DOOM · offline runtime: keyboard, mouse, wheel and gamepad into the world's named actions and axes
// (world.config.yaml inputs), mouse look into the view, pointer lock as the camera rig asks, sendAction from the HUD.
// Original code for this port.
const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, select: 8, back: 8, start: 9, l3: 10, r3: 11, dpadUp: 12, dpadDown: 13, dpadLeft: 14, dpadRight: 15 };
const NAMED = { space: ["Space"], shift: ["ShiftLeft", "ShiftRight"], control: ["ControlLeft", "ControlRight"], ctrl: ["ControlLeft", "ControlRight"], alt: ["AltLeft", "AltRight"], escape: ["Escape"], esc: ["Escape"], enter: ["Enter", "NumpadEnter"], backspace: ["Backspace"], tab: ["Tab"], pause: ["Pause"], left: ["ArrowLeft"], right: ["ArrowRight"], up: ["ArrowUp"], down: ["ArrowDown"], "[": ["BracketLeft"], "]": ["BracketRight"], "-": ["Minus"], "=": ["Equal"], ";": ["Semicolon"], "'": ["Quote"], ",": ["Comma"], ".": ["Period"], "/": ["Slash"], "`": ["Backquote"], "\\": ["Backslash"] };
function codesFor(k) {
  const s = String(k);
  if (/^(Key|Digit|Arrow|Control|Shift|Alt|Numpad|F\d)/.test(s) && s.length > 1) return [s];
  const l = s.toLowerCase();
  if (NAMED[l]) return NAMED[l];
  if (/^[a-z]$/.test(l)) return ["Key" + l.toUpperCase()];
  if (/^[0-9]$/.test(l)) return ["Digit" + l, "Numpad" + l];
  if (/^f\d+$/.test(l)) return [l.toUpperCase()];
  return [s];
}

export class Input {
  constructor(engine, canvas) {
    this.engine = engine; this.canvas = canvas;
    const cfg = engine.config.inputs || {};
    this.byCode = new Map(); // code -> [action]
    this.mouseBind = new Map(); // left|right|middle|wheelUp|wheelDown -> [action]
    this.padBind = new Map(); // button index -> [action]
    for (const [name, a] of Object.entries(cfg.actions || {})) {
      for (const k of a.keys || []) for (const c of codesFor(k)) push(this.byCode, c, name);
      if (a.mouse) for (const m of [].concat(a.mouse)) push(this.mouseBind, m, name);
      if (a.gamepad && PAD[a.gamepad] != null) push(this.padBind, PAD[a.gamepad], name);
    }
    this.axes = {}; // name -> [{neg:[codes], pos:[codes]}]
    for (const [name, ax] of Object.entries(cfg.axes || {})) {
      const keys = String(ax?.keys || "").split("/").filter(Boolean);
      const pairs = [];
      for (let i = 0; i + 1 < keys.length; i += 2) pairs.push({ neg: codesFor(keys[i]), pos: codesFor(keys[i + 1]) });
      this.axes[name] = pairs;
    }
    this.down = new Set();     // codes down
    this.tapped = new Set();   // codes that went down since the last tick (a tap shorter than a tick still moves the axes once)
    this.held = new Set();     // actions held
    this.pressed = new Set();  // since the last tick
    this.released = new Set();
    this.actionData = {};
    this.extraAxes = {};
    this.locked = false;
    this.wantLock = false;
    this.padPrev = [];
    this.lastMoveAt = 0;
    addEventListener("keydown", (e) => this.key(e, true), true);
    addEventListener("keyup", (e) => this.key(e, false), true);
    // the window lost focus (alt-tab, another window): let go of every key and pause, as Esc would
    addEventListener("blur", () => { for (const a of [...this.held]) this.release(a); this.down.clear(); this.pauseFromOutside(); });
    canvas.addEventListener("mousedown", (e) => this.mouse(e, true));
    addEventListener("mouseup", (e) => this.mouse(e, false));
    addEventListener("mousemove", (e) => this.move(e));
    addEventListener("wheel", (e) => this.wheel(e), { passive: false });
    addEventListener("contextmenu", (e) => { if (this.locked || e.target === canvas) e.preventDefault(); });
    document.addEventListener("pointerlockchange", () => this.lockChanged());
    window.sendAction = (name, data) => this.sendAction(name, data);
    window.sendAxis = (name, v) => { this.extraAxes[name] = +v || 0; };
  }
  press(a) { if (!this.held.has(a)) { this.held.add(a); this.pressed.add(a); } }
  release(a) { if (this.held.has(a)) { this.held.delete(a); this.released.add(a); } }
  sendAction(name, data) {
    if (!name) return;
    this.pressed.add(name);
    this.released.add(name);
    if (data !== undefined) this.actionData[name] = data;
    this.engine.hud?.poke();
  }
  key(e, isDown) {
    const t = e.target;
    const typing = t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
    if (typing) return;
    if (document.getElementById("srd-dialog")?.open) return;
    const code = e.code;
    if (isDown) { if (this.down.has(code)) { if (this.byCode.has(code)) e.preventDefault(); return; } this.down.add(code); this.tapped.add(code); }
    else this.down.delete(code);
    const acts = this.byCode.get(code);
    if (acts) {
      for (const a of acts) isDown ? this.press(a) : this.release(a);
      if (code !== "F11" && code !== "F12") e.preventDefault();
    }
    if (["Space", "ArrowUp", "ArrowDown", "Tab", "Backspace"].includes(code)) e.preventDefault();
  }
  mouse(e, isDown) {
    const btn = ["left", "middle", "right"][e.button];
    if (isDown && e.target === this.canvas && !this.locked && this.wantLock) { this.requestLock(); return; }
    if (!this.locked) { if (!isDown) for (const a of this.mouseBind.get(btn) || []) this.release(a); return; }
    for (const a of this.mouseBind.get(btn) || []) isDown ? this.press(a) : this.release(a);
    e.preventDefault();
  }
  wheel(e) {
    if (!this.locked) return;
    e.preventDefault();
    const w = e.deltaY < 0 ? "wheelUp" : "wheelDown";
    for (const a of this.mouseBind.get(w) || []) this.sendAction(a);
  }
  move(e) {
    if (!this.locked) return;
    const rig = this.engine.cameraRig, sens = (rig?.cam?.sensitivity ?? 3) * 0.0008 * (this.engine.settings?.mouse ?? 1);
    const v = this.engine.view;
    v.yaw -= e.movementX * sens;
    const lim = 1.45;
    v.pitch = Math.max(rig?.cam?.minPitch ?? -lim, Math.min(rig?.cam?.maxPitch ?? lim, v.pitch - e.movementY * sens * (this.engine.settings?.invertY ? -1 : 1)));
  }
  // pointer lock where the window allows it; where it doesn't (an embedded view), plain mouse movement steers instead
  requestLock() {
    if (this.noLock) return;
    const fail = (e) => { if (e && /WrongDocument|NotSupported|SecurityError/.test(e.name || "")) { this.noLock = true; this.lockChanged(); } };
    const plain = () => { try { const q = this.canvas.requestPointerLock(); q?.catch?.(fail); } catch (e) { fail(e); } };
    try { const p = this.canvas.requestPointerLock({ unadjustedMovement: true }); if (p?.catch) p.catch((e) => (e?.name === "NotSupportedError" ? plain() : fail(e))); } catch (e) { plain(); }
  }
  // open the game's own pause menu once, when play is interrupted from outside (focus or pointer lost together send one)
  pauseFromOutside() {
    if (!this.engine.userActivated || !this.wantLock) return;
    const now = performance.now();
    if (now - (this.lastOutsidePause ?? -1e9) < 800) return;
    this.lastOutsidePause = now;
    this.sendAction("menu");
  }
  lockChanged() {
    const was = this.locked;
    this.locked = document.pointerLockElement === this.canvas || (this.noLock && this.wantLock);
    if (!this.locked) for (const [, acts] of this.mouseBind) for (const a of acts) this.release(a);
    // Esc took the lock while the game wanted it: that is the pause key
    if (was && !this.locked && this.wantLock && !this.releasing && !this.noLock) this.pauseFromOutside();
    this.releasing = false;
    document.body.classList.toggle("srd-locked", this.locked);
  }
  // each frame: the rig's lock wish, the gamepad
  frame(dt) {
    const want = this.engine.cameraRig?.cam?.pointerLock !== false && !!this.engine.cameraRig;
    if (this.noLock) { if (want !== this.wantLock) { this.wantLock = want; this.lockChanged(); } this.pollPad(dt); return; }
    this.wantLock = want;
    if (!want && this.locked) { this.releasing = true; document.exitPointerLock?.(); }
    if (want && !this.locked && this.engine.userActivated && performance.now() - (this.lastLockTry ?? 0) > 1500 && navigator.userActivation?.isActive) { this.lastLockTry = performance.now(); this.requestLock(); }
    this.pollPad(dt);
  }
  pollPad(dt) {
    const pads = navigator.getGamepads?.() || [];
    const p = [...pads].find((x) => x && x.connected);
    if (!p) { this.pad = null; return; }
    this.pad = p;
    p.buttons.forEach((b, i) => {
      const on = b.pressed || b.value > 0.5, was = !!this.padPrev[i];
      if (on !== was) for (const a of this.padBind.get(i) || []) on ? this.press(a) : this.release(a);
      this.padPrev[i] = on;
    });
    const rx = dz(p.axes[2] ?? 0), ry = dz(p.axes[3] ?? 0);
    if (rx || ry) { const v = this.engine.view, s = 2.6 * dt * (this.engine.settings?.pad ?? 1); v.yaw -= rx * Math.abs(rx) * s; v.pitch = Math.max(-1.45, Math.min(1.45, v.pitch - ry * Math.abs(ry) * s)); }
  }
  // the InputState a tick hands to onInput
  snapshot() {
    const axes = {};
    const on = (c) => this.down.has(c) || this.tapped.has(c);
    for (const [name, pairs] of Object.entries(this.axes)) {
      let v = 0;
      for (const pr of pairs) { if (pr.pos.some(on)) v += 1; if (pr.neg.some(on)) v -= 1; }
      axes[name] = Math.max(-1, Math.min(1, v));
    }
    if (this.pad) { const lx = dz(this.pad.axes[0] ?? 0), ly = dz(this.pad.axes[1] ?? 0); if (lx) axes.moveX = Math.max(-1, Math.min(1, (axes.moveX ?? 0) + lx)); if (ly) axes.moveZ = Math.max(-1, Math.min(1, (axes.moveZ ?? 0) - ly)); }
    for (const [k, v] of Object.entries(this.extraAxes)) axes[k] = v;
    const yaw = this.engine.view.yaw;
    axes.aimYawSin = Math.sin(yaw); axes.aimYawCos = Math.cos(yaw);
    axes.aimPitch = this.engine.view.pitch;
    const s = { pressed: {}, held: {}, released: {}, axes, actionData: this.actionData };
    for (const a of this.pressed) s.pressed[a] = true;
    for (const a of this.held) s.held[a] = true;
    for (const a of this.released) s.released[a] = true;
    this.pressed = new Set(); this.released = new Set(); this.actionData = {}; this.tapped.clear();
    return s;
  }
}
function push(m, k, v) { let a = m.get(k); if (!a) m.set(k, (a = [])); if (!a.includes(v)) a.push(v); }
function dz(v) { return Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85; }
