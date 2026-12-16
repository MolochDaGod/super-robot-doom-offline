// Super Robot DOOM · offline runtime: the HUD. Mounts the creator's ui-door.js, calls its render(ctx, player) on a steady
// beat and morphs the returned HTML into the page so buttons, focus and animations survive; carries uiEvents to
// window.spawn.on("event") listeners; damage numbers, screen flash, and the in-page dialog (never a native one).
// Original code for this port.
import { loadModule, fault, report, makeCtx } from "./core.js";

export class Hud {
  constructor(engine) {
    this.engine = engine;
    this.root = document.getElementById("hud-root");
    this.out = document.createElement("div");
    this.out.id = "hud-render";
    this.root.appendChild(this.out);
    this.juice = document.getElementById("juice");
    this.listeners = new Set();
    this.lastHtml = "";
    this.nextAt = 0;
    this.nums = [];
    window.spawn = { on: (kind, fn) => { const rec = { kind, fn }; this.listeners.add(rec); return () => this.listeners.delete(rec); }, sendAction: (n, d) => window.sendAction?.(n, d) };
    this.dialog = document.getElementById("srd-dialog");
  }
  async mount(path) {
    try {
      this.mod = await loadModule(path);
      // the door's page globals (srdMore, cineLen, UI_SIZES …) pass straight through to the page
      for (const [k, v] of Object.entries(this.mod)) if (k !== "default" && k !== "onMount" && k !== "onDestroy") window[k] = v;
      this.mod.onMount?.(this.root);
    } catch (e) { fault("hud mount", e); }
  }
  poke() { this.nextAt = 0; }
  uiEvent(p) {
    if (!p) return;
    for (const l of this.listeners) if (l.kind === "event") { try { l.fn(p.name, p.payload); } catch (e) { fault(`ui listener ${p.name}`, e); } }
  }
  frame(nowMs) {
    const E = this.engine;
    this.drawNumbers();
    if (!this.mod?.default || nowMs < this.nextAt) return;
    this.nextAt = nowMs + 50;
    const pl = E.localPlayer;
    if (!pl || pl.destroyed) return;
    this.ctx ??= makeCtx(E, pl, { path: "ui" });
    let html = "";
    try { html = this.mod.default(this.ctx, pl.handle) ?? ""; } catch (e) { fault("hud render", e); return; }
    if (typeof html !== "string") html = String(html ?? "");
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    try { morphInto(this.out, html); } catch (e) { fault("hud morph", e); this.out.innerHTML = html; }
  }
  // ---------------------------------------------------------------- juice
  damageNumber(p) {
    if (!p?.position) return;
    const el = document.createElement("div");
    el.className = "dmg-num" + (p.crit ? " crit" : "");
    el.textContent = p.text ?? (typeof p.amount === "number" ? Math.round(p.amount) : p.amount ?? p.value ?? "");
    if (p.color) el.style.color = p.color;
    if (p.size) el.style.fontSize = `${Math.round(18 * p.size)}px`;
    this.juice.appendChild(el);
    this.nums.push({ el, pos: { ...p.position }, t0: performance.now(), dx: (Math.random() - 0.5) * 30 });
    if (this.nums.length > 40) { const o = this.nums.shift(); o.el.remove(); }
  }
  drawNumbers() {
    const now = performance.now(), R = this.engine.render;
    for (let i = this.nums.length - 1; i >= 0; i--) {
      const n = this.nums[i], k = (now - n.t0) / 900;
      if (k >= 1) { n.el.remove(); this.nums.splice(i, 1); continue; }
      const s = R.worldToScreen({ x: n.pos.x, y: n.pos.y + k * 1.2, z: n.pos.z });
      if (!s.visible) { n.el.style.display = "none"; continue; }
      n.el.style.display = "";
      n.el.style.transform = `translate(${s.x + n.dx * k}px, ${s.y - k * 30}px) translate(-50%,-50%) scale(${1 + (1 - k) * 0.3})`;
      n.el.style.opacity = String(1 - k * k);
    }
  }
  // one flash layer: a new hit sets it to the stronger of what shows and what came, then it fades
  flash(color, duration, intensity) {
    let el = this.flashEl;
    if (!el) { el = this.flashEl = document.createElement("div"); el.className = "screen-flash"; el.style.opacity = "0"; this.juice.appendChild(el); }
    const now = performance.now(), cur = this.flashUntil > now ? this.flashLevel * ((this.flashUntil - now) / this.flashDur) : 0;
    const k = Math.min(0.85, Math.max(cur, +intensity || 0));
    if (k > cur || !(this.flashUntil > now)) el.style.background = color;
    this.flashLevel = k; this.flashDur = Math.max(50, duration * 1000); this.flashUntil = now + this.flashDur;
    el.style.transition = "none"; el.style.opacity = String(k);
    void el.offsetWidth;
    el.style.transition = `opacity ${this.flashDur}ms ease-out`; el.style.opacity = "0";
  }
  // ---------------------------------------------------------------- the in-page dialog
  ask(title, body, buttons = [{ label: "OK", value: true }]) {
    const d = this.dialog;
    return new Promise((res) => {
      d.innerHTML = "";
      const h = document.createElement("h2"); h.textContent = title; d.appendChild(h);
      if (typeof body === "string") { const p = document.createElement("p"); p.textContent = body; d.appendChild(p); } else if (body) d.appendChild(body);
      const row = document.createElement("div"); row.className = "row";
      for (const b of buttons) { const btn = document.createElement("button"); btn.textContent = b.label; btn.onclick = () => { d.close(); res(b.value); }; row.appendChild(btn); }
      d.appendChild(row);
      d.onclose = () => res(null);
      if (document.pointerLockElement) document.exitPointerLock();
      d.showModal();
    });
  }
  purchaseUnavailable(itemId) {
    const b = this.engine.config.buyables?.[itemId];
    this.ask(b?.name ?? "Purchase", "Spoins purchases need the online Spawn world. This offline build carries the creator's Pilot Pass gift instead, so Story, the locked frames, the Arena, the side routes and the merc seats are already open.");
  }
  openSettings() { this.engine.openSettings?.(); }
}

// ---------------------------------------------------------------- a small DOM morph (keeps nodes that did not change)
export function morphInto(target, html) {
  const tpl = document.createElement("template");
  tpl.innerHTML = html;
  morphChildren(target, tpl.content);
}
function same(a, b) {
  if (a.nodeType !== b.nodeType) return false;
  if (a.nodeType !== 1) return true;
  if (a.tagName !== b.tagName) return false;
  const ia = a.id, ib = b.getAttribute("id") || "";
  return ia === ib;
}
function morphChildren(parent, src) {
  let a = parent.firstChild;
  let b = src.firstChild;
  while (b) {
    const nb = b.nextSibling;
    if (!a) { parent.appendChild(b); b = nb; continue; }
    if (same(a, b)) { morphNode(a, b); a = a.nextSibling; b = nb; continue; }
    // a keyed element further on moves here
    let match = null;
    if (b.nodeType === 1 && b.id) for (let c = a.nextSibling; c; c = c.nextSibling) if (c.nodeType === 1 && c.id === b.id) { match = c; break; }
    if (match) { parent.insertBefore(match, a); morphNode(match, b); b = nb; continue; }
    // the next old node matches the next new one: drop this old one
    if (a.nextSibling && same(a.nextSibling, b) && !(b.nodeType === 1 && b.id)) { const dead = a; a = a.nextSibling; parent.removeChild(dead); continue; }
    parent.insertBefore(b, a);
    b = nb;
  }
  while (a) { const n = a.nextSibling; parent.removeChild(a); a = n; }
}
function morphNode(a, b) {
  if (a.nodeType === 3 || a.nodeType === 8) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
  if (a.nodeType !== 1) return;
  // attributes
  const ba = b.attributes;
  for (let i = 0; i < ba.length; i++) { const at = ba[i]; if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value); }
  const aa = a.attributes;
  for (let i = aa.length - 1; i >= 0; i--) { const n = aa[i].name; if (!b.hasAttribute(n)) a.removeAttribute(n); }
  const tag = a.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    if (document.activeElement !== a) { if (tag === "INPUT" && (a.type === "checkbox" || a.type === "radio")) a.checked = b.hasAttribute("checked"); else if ("value" in b) { const v = b.getAttribute("value") ?? b.textContent; if (tag !== "SELECT" && a.value !== v && v != null) a.value = v; } }
    if (tag === "TEXTAREA") return;
  }
  if (tag === "STYLE" || tag === "SCRIPT") { if (a.textContent !== b.textContent) a.textContent = b.textContent; return; }
  if (a.hasAttribute("data-keep")) return;
  morphChildren(a, b);
}
