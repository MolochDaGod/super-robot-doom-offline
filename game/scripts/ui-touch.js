// THE PHONE PAD's chips (creator 2026-12-06): every action a thumb needs as a see-through button of the game's own, so a pilot can drag
// each one anywhere, resize it and reshape it (the engine's stick and drag-look stay the engine's: world.config.yaml inputs.touch).
// A thumb held on any chip and dragged keeps aiming (Mech Arena style). The MORE tray carries the rest: pause, orders, war table,
// drone cam, radio, TANK CONTROLS and EDIT LAYOUT. Built once in onMount; the render only tells it what the pilot's state is.
// Numbers: sizes and offsets below are Savi's picks for a 756x265 landscape phone and a 390x664 upright one.
const K_LOOK = 0.011; // radians a dragged pixel turns the view
const RAIL = 56; // Spawn's rail on the right edge, plus a hair
// id, action, label, size px, landscape [edge, x, edge, y], portrait [...]; edge r/l and b/t = which screen edge the centre is measured from
const CHIPS = [
  { id: "fire", a: "fire", t: "FIRE", s: 76, L: ["r", 46, "b", 50], P: ["r", 50, "b", 50] },
  { id: "melee", a: "melee", t: "MELEE", s: 56, L: ["r", 124, "b", 40], P: ["r", 132, "b", 44] },
  { id: "jump", a: "jump", t: "JUMP", s: 56, L: ["r", 40, "b", 128], P: ["r", 46, "b", 124] },
  { id: "dodge", a: "dodge", t: "DODGE", s: 52, L: ["r", 110, "b", 106], P: ["r", 122, "b", 110] },
  { id: "dive", a: "descend", t: "DIVE", s: 44, L: ["r", 40, "b", 192], P: ["r", 112, "b", 176] },
  { id: "special", a: "special", t: "SPCL", s: 46, L: ["r", 186, "b", 36], P: ["r", 206, "b", 40] },
  { id: "mode", a: "transform", t: "MODE", s: 46, L: ["r", 172, "b", 94], P: ["r", 196, "b", 100] },
  { id: "next", a: "nextWeapon", t: "WPN ▶", s: 42, L: ["r", 162, "b", 152], P: ["r", 182, "b", 162] },
  { id: "prev", a: "prevWeapon", t: "◀ WPN", s: 42, L: ["r", 212, "b", 152], P: ["r", 236, "b", 162] },
  { id: "pause", a: "menu", t: "❚❚", s: 40, L: ["l", 28, "t", 78], P: ["l", 28, "t", 96] },
  { id: "more", a: null, t: "⋯", s: 40, L: ["l", 28, "t", 124], P: ["l", 28, "t", 142] },
  { id: "stick", a: null, t: "MOVE", s: 104, one: true, L: ["c", 0, "b", 66], P: ["c", 0, "b", 300] }, // ONE HAND (creator 2026-12-08): a move stick of the game's own, middle by default, dragged anywhere
  { id: "strafeL", a: "strafeL", t: "◀ STRAFE", s: 46, w: 92, tank: true, L: ["l", 52, "t", 28], P: ["l", 52, "t", 250] },
  { id: "strafeR", a: "strafeR", t: "STRAFE ▶", s: 46, w: 92, tank: true, L: ["r", 52, "t", 28], P: ["r", 52, "t", 250] },
];
const TRAY = [["menu", "PAUSE MENU"], ["hangar", "CHANGE MECH"], ["orders", "SHIP ORDERS"], ["warTable", "WAR TABLE"], ["droneCam", "DRONE CAM"], ["musicPrev", "♪ BACK"], ["musicToggle", "♪ PLAY · STOP"], ["musicNext", "♪ SKIP"]];
const CSS = `
#srd-pad{position:fixed;inset:0;pointer-events:none;z-index:60;font-family:monospace;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#srd-pad .c{position:absolute;display:flex;align-items:center;justify-content:center;box-sizing:border-box;pointer-events:auto;touch-action:none;background:rgba(18,14,22,.16);border:2px solid rgba(255,210,90,.5);color:rgba(255,255,255,.86);font-weight:700;letter-spacing:.04em;text-shadow:0 1px 2px #000;transform:translate(-50%,-50%);white-space:nowrap}
#srd-pad .c[data-on]{background:rgba(255,210,90,.42);border-color:#ffe2a8}
#srd-pad .c[data-id=fire]{border-color:rgba(255,120,90,.7);color:#ffd9c8}
#srd-pad.edit .c{border-style:dashed;background:rgba(40,90,160,.28)}
#srd-pad.edit .c[data-sel]{border-color:#6cf;box-shadow:0 0 0 3px rgba(102,204,255,.45)}
#srd-pad .panel{position:absolute;left:50%;top:6px;transform:translateX(-50%);max-width:min(430px,calc(100vw - 130px));display:flex;flex-wrap:wrap;gap:6px;justify-content:center;padding:8px;background:rgba(10,8,16,.5);border:1px solid rgba(255,210,90,.45);pointer-events:auto;z-index:2;max-height:calc(100dvh - 14px);overflow-y:auto}
#srd-pad .panel button{min-height:40px;padding:6px 10px;background:rgba(18,14,22,.45);border:1px solid rgba(255,210,90,.55);color:#fff;font:700 12px monospace;letter-spacing:.05em;touch-action:manipulation}
#srd-pad .panel button[data-hot]{background:rgba(255,210,90,.35);color:#ffe2a8}
#srd-pad .panel .hint{flex-basis:100%;text-align:center;color:#dff6ff;font-size:11px;text-shadow:0 1px 2px #000}
#srd-turn{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9000;width:min(300px,calc(100vw - 112px));box-sizing:border-box;padding:16px 14px;text-align:center;background:rgba(10,8,16,.82);border:2px solid #f6c177;box-shadow:5px 5px 0 #000;color:#fff;font-family:monospace;pointer-events:auto}
#srd-turn .ph{display:inline-block;width:34px;height:58px;border:3px solid #f6c177;border-radius:7px;animation:srdTurn 2.2s ease-in-out infinite}
@keyframes srdTurn{0%,25%{transform:rotate(0)}60%,100%{transform:rotate(-90deg)}}
#srd-turn button{margin-top:12px;min-height:42px;padding:8px 14px;background:rgba(18,14,22,.6);border:1px solid rgba(255,210,90,.6);color:#ffe2a8;font:700 12px monospace}
`;
let root = null, els = {}, tray = null, bar = null, turn = null, send = null, axis = null;
let open = false, edit = false, sel = null, tank = false, show = false, custom = {}, customKey = "", turnOk = false;
let one = false, knob = null;
let tx = 0, ty = 0, vw = 0, vh = 0, touchSeen = false, laid = "";
const SA = (n, p, o) => { try { (send ?? globalThis.sendAction)?.(n, p, o); } catch {} };
const AX = (n, v) => { try { (axis ?? globalThis.sendAxis)?.(n, v); } catch {} };
const ori = () => (innerHeight > innerWidth ? "P" : "L");
function spot(c, o) { // a chip's centre and size on this screen: the pilot's own drag if they made one, else the default, stepped clear of the rail
  const u = custom?.[o]?.[c.id], s = Math.max(30, Math.min(140, u?.s ?? c.s)), sh = u?.sh ?? (c.w ? 2 : 0), w = sh === 2 ? Math.round(s * (c.w ? c.w / c.s : 1.6)) : s;
  if (u && typeof u.fx === "number") return { x: u.fx * vw, y: u.fy * vh, s, w, sh };
  const d = c[o]; let y = d[2] === "b" ? vh - d[3] : d[3], x = d[0] === "r" ? vw - d[1] - 8 : d[0] === "c" ? vw / 2 + d[1] : d[1];
  if (d[0] === "r") { const railTop = vh / 2 - 182, railBot = vh / 2 + 180; if (y + s / 2 > railTop && y - s / 2 < railBot) x = vw - d[1] - RAIL; }
  return { x, y, s, w, sh };
}
function lay(force) {
  if (!root) return; const o = ori(), key = `${innerWidth}x${innerHeight}|${customKey}|${tank}|${edit}`; if (!force && key === laid) return; laid = key; vw = innerWidth; vh = innerHeight;
  for (const c of CHIPS) { const e = els[c.id], p = spot(c, o); e.style.left = Math.round(Math.max(p.w / 2, Math.min(vw - p.w / 2, p.x))) + "px"; e.style.top = Math.round(Math.max(p.s / 2, Math.min(vh - p.s / 2, p.y))) + "px"; e.style.width = p.w + "px"; e.style.height = p.s + "px"; e.style.borderRadius = p.sh === 1 ? "10px" : "999px"; e.style.fontSize = Math.max(9, Math.round(p.s * (c.t.length > 5 ? 0.2 : c.t.length > 2 ? 0.24 : 0.42))) + "px"; e.style.display = (c.tank && !tank && !edit) || (c.one && !one) ? "none" : ""; }
}
function drawTray() {
  if (!tray) return; tray.style.display = open && !edit ? "" : "none"; if (!open || edit) return;
  tray.innerHTML = TRAY.map(([a, t]) => `<button data-a="${a}">${t}</button>`).join("") + `<button data-k="tank"${tank ? " data-hot" : ""}>TANK CONTROLS · ${tank ? "ON" : "OFF"}</button><button data-k="one"${one ? " data-hot" : ""}>ONE HAND STICK · ${one ? "ON" : "OFF"}</button><button data-k="edit">MOVE · RESIZE BUTTONS</button><button data-k="close">✕ CLOSE</button><div class="hint">${tank ? "tank: the stick turns and drives, STRAFE sits on the top corners, drag the glass to look up and down" : "stick walks · drag the right side to look · hold any button and drag to keep aiming"}</div>`;
}
function drawBar() {
  if (!bar) return; bar.style.display = edit ? "" : "none"; if (!edit) return; const c = CHIPS.find((q) => q.id === sel);
  bar.innerHTML = `<div class="hint">${c ? "moving " + c.t : "drag any button where your thumb wants it"}</div>` + (c ? `<button data-k="small">− SMALLER</button><button data-k="big">+ BIGGER</button><button data-k="shape">SHAPE</button>` : "") + `<button data-k="reset">RESET ALL</button><button data-k="done" data-hot>✓ DONE</button>`;
}
function setU(id, patch) { const o = ori(); custom = { ...custom, [o]: { ...(custom[o] ?? {}), [id]: { ...(custom[o]?.[id] ?? {}), ...patch } } }; customKey = JSON.stringify(custom); lay(); }
function chipDown(c, e, ev) {
  ev.preventDefault(); try { e.setPointerCapture(ev.pointerId); } catch {}
  const st = { id: ev.pointerId, x: ev.clientX, y: ev.clientY, moved: false }; e._st = st;
  if (edit) { sel = c.id; for (const k in els) els[k].toggleAttribute("data-sel", k === sel); drawBar(); return; }
  e.setAttribute("data-on", "");
  if (c.id === "stick") { const r = e.getBoundingClientRect(); st.cx = r.left + r.width / 2; st.cy = r.top + r.height / 2; st.r = r.width / 2; stickTo(st, ev); return; }
  if (c.id === "more") { open = !open; drawTray(); return; }
  SA(c.a, undefined, { down: true });
}
function chipMove(c, e, ev) {
  const st = e._st; if (!st || st.id !== ev.pointerId) return; const dx = ev.clientX - st.x, dy = ev.clientY - st.y;
  if (edit) { if (!st.moved && Math.hypot(dx, dy) < 4) return; st.moved = true; setU(c.id, { fx: Math.max(0.03, Math.min(0.97, ev.clientX / innerWidth)), fy: Math.max(0.05, Math.min(0.95, ev.clientY / innerHeight)) }); return; }
  if (c.id === "stick") { stickTo(st, ev); return; }
  if (!st.moved && Math.hypot(dx, dy) < 8) return; st.moved = true; st.x = ev.clientX; st.y = ev.clientY;
  tx += dx * K_LOOK; ty += dy * K_LOOK; AX("tLookX", tx); AX("tLookY", ty);
}
function stickTo(st, ev) { // the knob follows the thumb inside the ring; its lean is the walk (tank: x turns)
  let x = (ev.clientX - st.cx) / st.r, y = (ev.clientY - st.cy) / st.r; const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  if (Math.hypot(x, y) < 0.12) { x = 0; y = 0; } stickOut(x, y);
  if (knob) knob.style.transform = `translate(${Math.round(x * st.r * 0.6)}px,${Math.round(y * st.r * 0.6)}px)`;
}
function stickOut(x, y) { AX(tank ? "turnX" : "tMoveX", x); if (tank) AX("tMoveX", 0); AX("tMoveZ", -y); if (!x && !y && knob) knob.style.transform = ""; }
function chipUp(c, e, ev) { const st = e._st; if (!st || st.id !== ev.pointerId) return; e._st = null; e.removeAttribute("data-on"); if (c.id === "stick" && !edit) { stickOut(0, 0); return; } if (edit || c.id === "more") return; SA(c.a, undefined, { down: false }); }
function panelTap(ev) {
  const b = ev.target.closest?.("button"); if (!b) return; ev.preventDefault(); const a = b.dataset.a, k = b.dataset.k;
  if (a) { SA(a, undefined, { down: true }); setTimeout(() => SA(a, undefined, { down: false }), 60); open = false; drawTray(); return; }
  if (k === "close") open = false;
  else if (k === "one") { one = !one; stickOut(0, 0); SA("pad", { one }); lay(true); }
  else if (k === "tank") { tank = !tank; SA("pad", { tank }); lay(true); }
  else if (k === "edit") { edit = true; open = false; sel = null; root.classList.add("edit"); SA("pad", { edit: true }); lay(true); }
  else if (k === "done") { edit = false; sel = null; root.classList.remove("edit"); for (const q in els) els[q].removeAttribute("data-sel"); SA("pad", { edit: false, layout: custom }); lay(true); }
  else if (k === "reset") { custom = {}; customKey = "{}"; sel = null; lay(true); }
  else if (sel && (k === "small" || k === "big")) { const c = CHIPS.find((q) => q.id === sel), cur = custom[ori()]?.[sel]?.s ?? c.s; setU(sel, { s: Math.max(30, Math.min(140, cur + (k === "big" ? 8 : -8))) }); }
  else if (sel && k === "shape") { const c = CHIPS.find((q) => q.id === sel), cur = custom[ori()]?.[sel]?.sh ?? (c.w ? 2 : 0); setU(sel, { sh: (cur + 1) % 3 }); }
  drawTray(); drawBar();
}
export function mount(container, api = {}) {
  if (root) unmount(); appliedTouch = null; layoutSource = undefined; for (const q of document.querySelectorAll("#srd-pad,#srd-turn")) q.remove(); show = false; open = false; edit = false; sel = null; laid = ""; send = api.sendAction ?? null; axis = api.sendAxis ?? null;
  root = document.createElement("div"); root.id = "srd-pad"; root.style.display = "none"; root.innerHTML = `<style>${CSS}</style>`;
  for (const c of CHIPS) { const e = document.createElement("div"); e.className = "c"; e.dataset.id = c.id; e.setAttribute("data-interactive", ""); e.textContent = c.t;
    e.addEventListener("pointerdown", (ev) => chipDown(c, e, ev)); e.addEventListener("pointermove", (ev) => chipMove(c, e, ev)); e.addEventListener("pointerup", (ev) => chipUp(c, e, ev)); e.addEventListener("pointercancel", (ev) => chipUp(c, e, ev)); e.addEventListener("contextmenu", (ev) => ev.preventDefault());
    if (c.id === "stick") { e.textContent = ""; e.style.background = "rgba(18,14,22,.14)"; knob = document.createElement("div"); knob.style.cssText = "width:42%;height:42%;border-radius:50%;background:rgba(255,210,90,.5);pointer-events:none;font-size:10px;display:flex;align-items:center;justify-content:center;color:#fff"; knob.textContent = "MOVE"; e.appendChild(knob); }
    els[c.id] = e; root.appendChild(e); }
  tray = document.createElement("div"); tray.className = "panel"; tray.style.display = "none"; tray.addEventListener("click", panelTap); root.appendChild(tray);
  bar = document.createElement("div"); bar.className = "panel"; bar.style.display = "none"; bar.addEventListener("click", panelTap); root.appendChild(bar);
  turn = document.createElement("div"); turn.id = "srd-turn"; turn.style.display = "none";
  turn.innerHTML = `<div class="ph"></div><div style="margin-top:10px;font-size:17px;color:#ffd84a;letter-spacing:.08em">TURN YOUR PHONE SIDEWAYS</div><div style="margin-top:6px;font-size:12px;color:#dff6ff">the hangar and cockpit are built wide: more room for your thumbs</div><button>PLAY UPRIGHT ANYWAY</button>`;
  turn.querySelector("button").addEventListener("click", () => { turnOk = true; turn.style.display = "none"; });
  (container ?? document.body).appendChild(root); (container ?? document.body).appendChild(turn);
  addEventListener("touchstart", seen, { passive: true }); addEventListener("resize", onSize);
}
const seen = () => { touchSeen = true; };
const onSize = () => lay(true);
export function unmount() { removeEventListener("touchstart", seen); removeEventListener("resize", onSize); root?.remove(); turn?.remove(); root = null; turn = null; tray = null; bar = null; els = {}; laid = ""; }
let appliedTouch = null, layoutSource, modalOn = false, modalAt = 0;
function modalUp() { const t = performance.now(); if (t - modalAt < 300) return modalOn; modalAt = t; modalOn = false; for (const m of document.querySelectorAll("[data-modal],.srd-ppc")) { if (m.offsetParent !== null || m.getClientRects().length) { const c = getComputedStyle(m); if (c.visibility !== "hidden" && c.display !== "none") { modalOn = true; break; } } } return modalOn; } // any card that owns the screen: the chips step aside
let nextCheck=0, autoMobile=false, nextSync=0;
function isTouch(s) {
  if(s.padMode==='pc'||s.padMode==='mobile') return s.padMode==='mobile';
  const now=performance.now();
  if(now>=nextCheck){
    nextCheck=now+700;
    const fine=matchMedia('(pointer:fine)').matches;
    autoMobile=!fine && (matchMedia('(pointer:coarse)').matches || touchSeen || !!document.querySelector('[data-part="touch"]'));
  }
  if(s.padAutoMobile!==autoMobile && now>=nextSync){nextSync=now+1500;SA('pad',{autoMobile});}
  return autoMobile;
}
// each render: is this pilot in the cockpit on a touch screen, and what did they save
export function sync(ctx, player) {
  if (!root || !root.isConnected) { const box = document.getElementById("tome-game-mount"); if (!box) return; mount(box); } // a reloaded HUD file starts with no chips of its own: stand them again
  const s = player?.state ?? {}, touch = isTouch(s);
  if (appliedTouch !== touch) { document.documentElement.classList.toggle("srd-touch", touch); appliedTouch = touch; }
  const fight = !!s.frame && !s.screen && !s.menu && !s.warOpen && !s.askHangar && !(s.arcFree && player?.place === "arcade") && !s.sheet && !s.irlIntro && !s.dead && !modalUp(); // down: the repair bay card owns the glass
  if (!edit) {
    // Saved layouts are replaced as a unit by touch-pad; do not serialize the
    // same controls for every movement, radar update and ammo change.
    const saved = s.padLayout ?? null;
    if (saved !== layoutSource) {
      layoutSource = saved;
      const k = saved ? JSON.stringify(saved) : "{}";
      if (k !== customKey) { customKey = k; custom = saved ?? {}; laid = ""; }
    } if (!!s.padTank !== tank) { tank = !!s.padTank; laid = ""; drawTray(); } if (!!s.padOne !== one) { one = !!s.padOne; laid = ""; drawTray(); } }
  if (edit && !fight) { layoutSource = undefined; edit = false; root.classList.remove("edit"); SA("pad", { edit: false }); drawBar(); }
  const want = touch && fight; if (want !== show) { show = want; root.style.display = want ? "" : "none"; if (!want) { open = false; stickOut(0, 0); drawTray(); for (const c of CHIPS) { const e = els[c.id]; if (e._st && c.a) SA(c.a, undefined, { down: false }); e._st = null; e.removeAttribute("data-on"); } } }
  if (want && !laid) lay();
  const up = touch && !s.menu && !s.askHangar && !s.askQuit && !turnOk && innerHeight > innerWidth * 1.15 && !modalUp(); /* a card that owns the screen (war table, dock, hangar…) is never covered by the sideways ask */ if (turn && (turn.style.display !== "none") !== up) turn.style.display = up ? "" : "none";
}
