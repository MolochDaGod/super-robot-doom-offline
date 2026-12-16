// THE ARREST's boardroom (creator 2026-12-07): the eight executives as final bosses. Their hatches, their backup, their
// remotes (scripts/ceo-bits.js) and the tricks enemy.js has no move for: THE CROWN, THE TIDE, EN theft, the copied weapon.
// Numbers: lib/data/arcade.yml warrant.ceo and each ceo_* kind in lib/data/enemies.yml. Bookkeeping: run.ceo, plain JSON.
// A hatch's yaw: dirOf(yaw) = (sin yaw, cos yaw) points INTO the room (its local +Z); backup is born behind it.
import { animate } from "builtin/tween";
import { clog } from "./clog.js";
import { current } from "./frames.js";

const STEEL = { texture: "cdn/texture-metal-deck-plate-diamond.png", wrap: "repeat", repeat: [0.2, 0.2], pbr: true, color: "#6a6672", metalness: 0.7, roughness: 0.5 };
const FRAME = { color: "#2a2630", metalness: 0.8, roughness: 0.45 };
const DARK = { color: "#0a090d", roughness: 1 };
const LAMP = { red: { color: "#ff2a1a", emissive: "#ff2a1a", emissiveIntensity: 1.6 }, green: { color: "#3aff6a", emissive: "#3aff6a", emissiveIntensity: 1.6 } };
const chev = (w, h, n, label) => { // hazard chevrons top and bottom, the stencil between
  let s = `<rect x='0' y='0' width='${w}' height='${h}' fill='#3a3842'/>`;
  for (const y0 of [0, h - 22]) { s += `<rect x='0' y='${y0}' width='${w}' height='22' fill='#f2c21a'/>`; for (let i = -1; i < n; i++) { const x = (i * w) / n; s += `<path d='M${x} ${y0 + 22} L${x + w / n / 2} ${y0} L${x + w / n} ${y0} L${x + w / n / 2} ${y0 + 22} Z' fill='#15131a'/>`; } }
  s += `<rect x='${w / 2 - 1}' y='22' width='2' height='${h - 44}' fill='#15131a'/>`;
  if (label) s += `<text x='${w / 2}' y='${h / 2 + 6}' text-anchor='middle' font-family='display' font-size='15' fill='#f2c21a' stroke='#15131a' stroke-width='0.6'>${label}</text>`;
  return s;
};
const face = (w, h, wm, label) => `<svg viewBox='0 0 ${w} ${h}' width='${wm}m'>${chev(w, h, 8, label)}</svg>`;

export function hatchSpec(h) {
  const base = { ...(h.id ? { id: h.id } : {}), tags: ["ceohatch"], feetPosition: { x: h.x, y: h.y, z: h.z }, rotation: { yaw: h.yaw ?? 0 }, state: { open: false, kind: h.kind } };
  if (h.kind === "ceil") { // a 14 m trapdoor under the lid's hole: a collar, two leaves hinged on its long sides, hanging open like bomb-bay doors
    const leaf = (id, sx) => ({ id, feetPosition: { x: sx * 7, y: -0.9, z: 0 }, primitive: { kind: "box", width: 0.7, height: 0.7, depth: 14.6 }, material: FRAME,
      children: [{ id: "panel", feetPosition: { x: -sx * 3.5, y: 0.1, z: 0 }, primitive: { kind: "box", width: 7, height: 0.5, depth: 14 }, material: STEEL, castShadow: true,
        children: [{ id: "mark", feetPosition: { x: 0, y: -0.02, z: 0 }, rotation: { pitch: 90 }, vector: face(70, 140, 6.8, "") }, { id: "mark2", feetPosition: { x: 0, y: -0.02, z: 0 }, rotation: { pitch: -90 }, vector: face(70, 140, 6.8, "") }] }] });
    return { ...base, children: [
      ...[[0, -8.25, 17.5, 1.5], [0, 8.25, 17.5, 1.5], [-8.25, 0, 1.5, 15], [8.25, 0, 1.5, 15]].map(([x, z, w, d], i) => ({ id: "rim" + i, feetPosition: { x, y: -1.6, z }, primitive: { kind: "box", width: w, height: 1.6, depth: d }, material: FRAME, physics: "static" })),
      ...[[-8.25, -8.25], [8.25, -8.25], [-8.25, 8.25], [8.25, 8.25]].map(([x, z], i) => ({ id: "haz" + i, feetPosition: { x, y: -1.9, z }, primitive: { kind: "box", width: 1.7, height: 0.3, depth: 1.7 }, material: { color: "#f2c21a", emissive: "#f2c21a", emissiveIntensity: 0.6 } })),
      leaf("leafA", -1), leaf("leafB", 1),
      { id: "lamp", feetPosition: { x: 0, y: -2.5, z: 8.25 }, primitive: { kind: "sphere", radius: 0.8 }, material: LAMP.red },
      { id: "lamp2", feetPosition: { x: 0, y: -2.5, z: -8.25 }, primitive: { kind: "sphere", radius: 0.8 }, material: LAMP.red }] };
  }
  const top = h.top ?? 45; // the wall above the door: the alcove's gap runs to the lid
  return { ...base, children: [ // a 16 x 18 blast door in a steel frame; the slab rises behind the header
    { id: "jambL", feetPosition: { x: -8.75, y: 0, z: 0 }, primitive: { kind: "box", width: 1.5, height: 19.5, depth: 2.4 }, material: FRAME, physics: "static", castShadow: true },
    { id: "jambR", feetPosition: { x: 8.75, y: 0, z: 0 }, primitive: { kind: "box", width: 1.5, height: 19.5, depth: 2.4 }, material: FRAME, physics: "static", castShadow: true },
    { id: "lintel", feetPosition: { x: 0, y: 18, z: 0 }, primitive: { kind: "box", width: 19, height: 1.5, depth: 2.4 }, material: FRAME, physics: "static" },
    ...(top > 20 ? [{ id: "header", feetPosition: { x: 0, y: 19.5, z: 0.8 }, primitive: { kind: "box", width: 19, height: top - 19.5, depth: 0.8 }, material: STEEL, physics: "static" },
      { id: "sign", feetPosition: { x: 0, y: 23.5, z: 1.25 }, vector: `<svg viewBox='0 0 190 40' width='15m'><rect x='1' y='1' width='188' height='38' fill='#15131a' stroke='#f2c21a' stroke-width='2'/><text x='95' y='28' text-anchor='middle' font-family='display' font-size='22' fill='#f2c21a'>SECURITY · BAY ${h.n ?? ""}</text></svg>` }] : []),
    ...[-1, 1].map((sx) => ({ id: "strip" + sx, feetPosition: { x: sx * 8.75, y: 0.5, z: 1.25 }, primitive: { kind: "box", width: 0.5, height: 17, depth: 0.15 }, material: { color: "#f2c21a", emissive: "#f2c21a", emissiveIntensity: 0.8 } })),
    { id: "sill", feetPosition: { x: 0, y: 0, z: 0 }, primitive: { kind: "box", width: 16, height: 0.12, depth: 3 }, material: { color: "#f2c21a", emissive: "#f2c21a", emissiveIntensity: 0.35 } },
    { id: "door", feetPosition: { x: 0, y: 0, z: -0.2 }, primitive: { kind: "box", width: 16, height: 18, depth: 0.9 }, material: STEEL, physics: "kinematic", castShadow: true,
      children: [{ id: "mark", feetPosition: { x: 0, y: 9, z: 0.47 }, vector: face(160, 180, 16, "T.h.R.E.A.T.") }, { id: "mark2", feetPosition: { x: 0, y: 9, z: -0.47 }, rotation: { yaw: 180 }, vector: face(160, 180, 16, "") }] },
    { id: "lamp", feetPosition: { x: 0, y: 19.6, z: 1.3 }, primitive: { kind: "sphere", radius: 0.9 }, material: LAMP.red },
    { id: "hood", feetPosition: { x: 0, y: 21.3, z: 1.2 }, primitive: { kind: "box", width: 3, height: 0.4, depth: 2.2 }, material: DARK }] };
}

const DUST = `fx
pop dust burst=?mobile:14|28 on=sphere(5) life=.9..1.8 v=sdir()*(1..4)+up(.5..2) size=.8..1.6 acc=buoy(.2)+drag(1.5) col=<.5,.47,.42> a=0>.3:.35>.7:.15>0 sz=$size*(.6>2.2) rot=spin(.15) r=sprite(smoke-puff,alpha)
pop sparks burst=?mobile:14|30 on=sphere(4) life=.25..0.6 v=sdir()*(4..10)+up(3) size=.06..0.12 acc=grav()+drag(.4) col=hdr(5,3,1)>hdr(2,.6,.1) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)`;
const DOOR_SND = "cdn/moodboard-realistic-gritty/sfx-blast-door-slide-open-heavy.mp3", KLAXON = "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3";
const D2R = Math.PI / 180;
const inDir = (h) => ({ x: Math.sin((h.yaw ?? 0) * D2R), z: Math.cos((h.yaw ?? 0) * D2R) });

function swing(ctx, h, open, ms) { // the door's travel, the lamp, the dust
  const o = ctx.getObject(h.id); if (!o) return false;
  o.state.open = open; const t = { duration: ms / 1000, easing: "easeInOutQuad" };
  if (h.kind === "ceil") { const a = ctx.getObject(h.id + "/leafA"), b = ctx.getObject(h.id + "/leafB"); if (a) animate(ctx, a, { "rotation.roll": open ? -86 : 0 }, t); if (b) animate(ctx, b, { "rotation.roll": open ? 86 : 0 }, t); }
  else { const d = ctx.getObject(h.id + "/door"); if (d) animate(ctx, d, { "feetPosition.y": open ? 17.6 : 0 }, t); }
  for (const l of ["lamp", "lamp2"]) { const L = ctx.getObject(h.id + "/" + l); if (L) L.material = open ? LAMP.green : LAMP.red; }
  const at = { x: h.x, y: h.y + (h.kind === "ceil" ? -2 : 2), z: h.z };
  ctx.emit("fx", { position: at, script: DUST }); ctx.emit("playSound", { clip: DOOR_SND, position: at, volume: 1, maxDistance: 260, pitch: open ? 1 : 0.85 });
  return true;
}
function birthAt(h, B, eh) { // where a hatch's backup is born: in the alcove behind a wall door, over the lid's hole for a trap
  if (h.kind === "ceil") return { x: h.x, y: h.y + (B.ceilUp ?? 4), z: h.z };
  const d = inDir(h), k = B.wallBack ?? 8; return { x: h.x - d.x * k, y: h.y, z: h.z - d.z * k };
}
const d3 = (a, b) => Math.hypot(a.x - b.x, (a.y ?? 0) - (b.y ?? 0), a.z - b.z);
const short = (name) => String(name).split(" · ")[0];
const alive = (e) => !e.state.dead && (e.state.hp ?? 0) > 0;

// what one machine remembers between ticks: throttles only, never the run's truth
const L = { names: null, src: null, hp: new Map(), copyAt: new Map(), fxAt: 0, tideAt: 0 };
const TRI = { heaven: "111", lake: "110", fire: "101", thunder: "100", wind: "011", water: "010", mountain: "001", earth: "000" }; // bottom line first
const TRICOL = { heaven: "#ffd84a", lake: "#7ad8ff", fire: "#ff6a3a", thunder: "#9affea", wind: "#b8ffb0", water: "#6ab8ff", mountain: "#c8b8a0", earth: "#d8a45a" };
function tileFace(tri, col) { let s = `<rect x='2' y='2' width='96' height='96' rx='6' fill='#0c0a12' stroke='${col}' stroke-width='4'/>`; const b = TRI[tri] ?? "111";
  for (let i = 0; i < 3; i++) { const y = 68 - i * 24; s += b[i] === "1" ? `<rect x='16' y='${y}' width='68' height='12' fill='${col}'/>` : `<rect x='16' y='${y}' width='28' height='12' fill='${col}'/><rect x='56' y='${y}' width='28' height='12' fill='${col}'/>`; }
  return `<svg viewBox='0 0 100 100' width='1.9m'>${s}</svg>`; }
function bitSpec(e, E, n, i, B, at) { // an executive's remote: an office drone (lower four) or a tile of its own trigram (upper four)
  const col = TRICOL[E.trigram] ?? "#ffd84a", glow = { color: col, emissive: col, emissiveIntensity: 5 }, tile = (E.bits.shape ?? "tile") === "tile";
  return { tags: ["enemy", "ceo_bit", "ceobit", "unit", "arcfoe"], feetPosition: at, physics: { body: "kinematic", collider: "sphere" }, behavior: "scripts/ceo-bits.js", castShadow: false,
    state: { kind: "ceo_bit", hp: B.hp, maxHp: B.hp, faction: e.state.faction ?? "threat", owner: e.id, ownerName: short(e.state.boss), slot: i, n, dmg: B.dmg, fireMs: B.fireMs, shotSpeed: B.shotSpeed ?? 55, speed: B.speed ?? 34, r0: B.orbit?.[0] ?? 15, r1: B.orbit?.[1] ?? 25, h0: B.height?.[0] ?? 5, h1: B.height?.[1] ?? 11, color: col, revealMs: E.bits.revealMs ?? 0, seed: i / n },
    ...(tile ? { primitive: { kind: "box", width: 2, height: 2, depth: 0.3 }, material: { color: "#15131a", metalness: 0.8, roughness: 0.3, emissive: col, emissiveIntensity: 0.25 },
      children: [{ id: "f", feetPosition: { x: 0, y: 1, z: 0.16 }, vector: tileFace(E.trigram, col) }, { id: "b", feetPosition: { x: 0, y: 1, z: -0.16 }, rotation: { yaw: 180 }, vector: tileFace(E.trigram, col) },
        { id: "eye", feetPosition: { x: 0, y: -0.25, z: 0 }, primitive: { kind: "sphere", radius: 0.22 }, material: glow }] }
      : { primitive: { kind: "box", width: 1.5, height: 1, depth: 1.3 }, material: { color: "#c9c2ae", roughness: 0.7 }, // a beige office machine on a rotor
        children: [{ id: "tray", feetPosition: { x: 0, y: 0.25, z: 0.75 }, primitive: { kind: "box", width: 1.1, height: 0.08, depth: 0.5 }, material: { color: "#f4f1e6" } },
          { id: "glass", feetPosition: { x: 0, y: 1, z: 0 }, primitive: { kind: "box", width: 1.3, height: 0.08, depth: 1.1 }, material: { color: "#2a2630", metalness: 0.6, roughness: 0.2 } },
          { id: "mast", feetPosition: { x: 0, y: 1.05, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.07, radiusBottom: 0.07, height: 0.5 }, material: FRAME },
          { id: "rotor", feetPosition: { x: 0, y: 1.5, z: 0 }, primitive: { kind: "cylinder", radiusTop: 1.25, radiusBottom: 1.25, height: 0.05 }, material: { color: "#d8d8e0", transparent: true, opacity: 0.35 } },
          { id: "eye", feetPosition: { x: 0, y: 0.45, z: -0.68 }, primitive: { kind: "sphere", radius: 0.24 }, material: glow },
          { id: "tie", feetPosition: { x: 0, y: -0.02, z: -0.5 }, primitive: { kind: "box", width: 0.22, height: 0.5, depth: 0.05 }, pivot: "top", material: { color: "#b01818" } }] }) };
}

function call(ctx, run, Z, e, now, H, foes, C) { // "<NAME> CALLS IN BACKUP": the hatches that answer open now, each one's mech is born as its door clears
  const B = C.backup, p = e.feetPosition, who = short(e.state.boss), ms = B.doorMs ?? 1600;
  clog(ctx, `${who} CALLS IN BACKUP`, "#ff4030");
  ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 8, z: p.z }, text: "CALLS IN BACKUP", color: "#ff4030" });
  ctx.emit("playSound", { clip: KLAXON, position: { ...p }, volume: 1, maxDistance: 400 });
  const live = foes.filter((f) => f.tags?.includes("ceobackup") && alive(f)).length, jobs = Z.jobs ?? [], room = (B.maxAlive ?? 16) - live - jobs.filter((j) => !j.born).length;
  const busy = new Set(jobs.map((j) => j.h)), pilots = ctx.place.players.filter((q) => !q.state?.dead), clear = B.clear ?? 25;
  const ok = (run.hatches ?? []).filter((h) => h.id && !busy.has(h.id)).filter((h) => { const b = birthAt(h, B); return d3(b, p) >= clear && pilots.every((q) => d3(b, q.feetPosition) >= clear); });
  for (let i = ok.length - 1; i > 0; i--) { const j = Math.floor(ctx.random() * (i + 1)); [ok[i], ok[j]] = [ok[j], ok[i]]; }
  const add = [];
  for (const h of ok.slice(0, Math.max(0, Math.min(B.perCall ?? 4, room)))) {
    if (!swing(ctx, h, true, ms)) continue;
    const pool = (h.kind === "ceil" ? B.workers : B.kinds).filter((k) => H.ENEMIES[k]);
    add.push({ h: h.id, kind: pool[Math.floor(ctx.random() * pool.length)] ?? "grunt", at: Math.round(now + ms * 0.8), shut: Math.round(now + ms + (B.holdMs ?? 2600)), by: e.id, born: 0 });
  }
  if (add.length) Z.jobs = [...jobs, ...add];
  Z.calls = (Z.calls ?? 0) + 1;
}
function jobs(ctx, run, Z, now, H, C) {
  const B = C.backup; let dirty = false; const keep = [];
  for (const j of Z.jobs) { const h = (run.hatches ?? []).find((x) => x.id === j.h);
    if (!h) { dirty = true; continue; }
    if (!j.born && now >= j.at) { const E = H.ENEMIES[j.kind] ?? {}, b = birthAt(h, B), caller = ctx.getObject(j.by), clear = B.clear ?? 25;
      const near = (caller && d3(b, caller.feetPosition) < clear) || ctx.place.players.some((q) => !q.state?.dead && d3(b, q.feetPosition) < clear);
      if (!near) { const ceil = h.kind === "ceil", d = inDir(h);
        const spec = H.mech(ctx, j.kind, { x: b.x, y: b.y - (E.hover ?? 0) - 1, z: b.z }, { size: ceil ? (B.workerSize ?? 0.85) : 1, hpMul: (B.hpMul ?? 1) * (ceil ? (B.workerHp ?? 0.6) : 1), faction: "threat", color: ceil ? B.workerColor : B.color, label: ceil ? B.workerLabel : B.label });
        spec.tags = [...spec.tags, "ceobackup"]; spec.state.backup = ceil ? "worker" : "security"; spec.state.bornAt = { x: b.x, y: b.y, z: b.z }; spec.state.hatch = h.id;
        const lb = ceil ? B.workerLabel : B.label, lc = (ceil ? B.workerColor : B.color) ?? "#ffffff"; // labelled for what it is (creator 2026-12-07)
        if (lb) spec.children = [...(spec.children ?? []), { id: "ceotag", feetPosition: { x: 0, y: (E.height ?? 5) * (ceil ? (B.workerSize ?? 0.85) : 1) + 1.2, z: 0 }, vector: `<svg viewBox='0 0 200 30' width='7m' billboard='full'><rect x='1' y='1' width='198' height='28' rx='4' fill='#0c0a12' fill-opacity='0.75' stroke='${lc}' stroke-width='2'/><text x='100' y='22' text-anchor='middle' font-family='display' font-size='19' fill='${lc}'>${lb}</text></svg>` }];
        if (!ceil) spec.state.home = { x: h.x + d.x * 30, z: h.z + d.z * 30 }; // its post is out in the room, never back in the bay
        const id = H.spawn(spec); j.born = typeof id === "string" ? id : 1; Z.born = (Z.born ?? 0) + 1; dirty = true;
        ctx.emit("fx", { position: { x: h.x, y: h.y + (ceil ? -2 : 3), z: h.z }, script: DUST });
      } else if (now < j.shut) j.at = now + 400; // someone is in the doorway: hold the mech back
    }
    if (now >= j.shut) { swing(ctx, h, false, B.doorMs ?? 1600); dirty = true; continue; }
    keep.push(j);
  }
  if (dirty) Z.jobs = keep.map((j) => ({ ...j }));
}

export function ceoTick(ctx, run, now, H) {
  const W = H?.AR?.warrant, C = W?.ceo; if (!C || !run) return;
  if (L.src !== W.execs) { L.src = W.execs; L.names = new Set(W.execs.map((x) => x.name)); }
  let Z = run.ceo; if (!Z && !run.hatches?.length) return;
  const foes = ctx.query({ tags: ["arcfoe"] }), execs = foes.filter((e) => e.state.boss && L.names.has(e.state.boss) && alive(e));
  if (!Z) { if (!execs.length) return; const wh = run.hatches.filter((h) => h.kind !== "ceil"), n = wh.length || 1;
    run.ceo = { marks: {}, jobs: [], coolAt: 0, bits: {}, calls: 0, born: 0, cx: Math.round(wh.reduce((a, h) => a + h.x, 0) / n), cz: Math.round(wh.reduce((a, h) => a + h.z, 0) / n), fy: wh[0]?.y ?? execs[0].feetPosition.y }; Z = run.ceo; }
  if (Z.jobs?.length) jobs(ctx, run, Z, now, H, C);
  const pilots = ctx.place.players.filter((q) => !q.state?.dead), B = C.bits ?? {};
  let tideBy = null, crown = null;
  for (const e of execs) { const E = H.ENEMIES[e.state.kind] ?? {}, s = e.state, p = e.feetPosition;
    if (E.crown) crown = e; if (E.tide) tideBy = e;
    // BACKUP: one call per mark crossed, the room's cooldown between calls
    const mi = Z.marks[s.boss] ?? 0, marks = C.backup?.hpAt ?? [];
    if (mi < marks.length && now >= (Z.coolAt ?? 0) && s.maxHp && s.hp / s.maxHp <= marks[mi]) { Z.marks = { ...Z.marks, [s.boss]: mi + 1 }; Z.coolAt = Math.round(now + (C.backup.cooldownMs ?? 9000)); call(ctx, run, Z, e, now, H, foes, C); }
    // REMOTES: they leave the mech when a pilot first comes in reach
    if (E.bits && !Z.bits[e.id] && pilots.some((q) => d3(q.feetPosition, p) < (B.launchR ?? 170))) { const n = Math.max(2, Math.min(4, E.bits.count ?? B.count ?? 3));
      for (let i = 0; i < n; i++) H.spawn(bitSpec(e, E, n, i, B, { x: p.x + Math.cos(i * 6.283 / n) * 3, y: p.y + (E.height ?? 5) + 1, z: p.z + Math.sin(i * 6.283 / n) * 3 }));
      Z.bits = { ...Z.bits, [e.id]: n }; clog(ctx, `${short(s.boss)} launches ${n} ${(E.bits.shape ?? "tile") === "tile" ? `${String(E.trigram).toUpperCase()} TILES` : "OFFICE DRONES"}`, TRICOL[E.trigram]);
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-funnel-bits-launch-whine.mp3", position: { ...p }, volume: 0.8 }); }
    // EN THEFT and THE COPIED WEAPON (creator 2026-12-07: Kane in full, the three under him lighter)
    if (E.steal && now >= (s.stunUntil ?? 0)) { const S = E.steal;
      for (const q of pilots) { const k = e.id + "|" + q.id, was = L.hp.get(k), hp = q.state.hp ?? 0; L.hp.set(k, hp);
        if (was != null && hp < was && q.state.hitBy === e.id && (q.state.en ?? 0) > 0) { const n = Math.min(q.state.en, S.en ?? 10); q.state.en -= n;
          ctx.emit("damageNumber", { position: { x: q.feetPosition.x, y: q.feetPosition.y + 3, z: q.feetPosition.z }, text: `EN STOLEN -${Math.round(n)}`, color: "#6af0ff" }); clog(ctx, `${short(s.boss)} steals ${Math.round(n)} EN`, "#6af0ff", q.id, `ensteal:${e.id}`, Math.round(n)); } }
      if (S.copyMs) { const nx = L.copyAt.get(e.id); if (nx == null) L.copyAt.set(e.id, now + S.copyMs * (0.5 + ctx.random() * 0.5));
        else if (now >= nx) { L.copyAt.set(e.id, now + S.copyMs * (0.8 + ctx.random() * 0.4)); let q = null, bd = 110; for (const x of pilots) { const d = d3(x.feetPosition, p); if (d < bd) { bd = d; q = x; } }
          if (q) copyShot(ctx, e, E, q, S, H); } } }
  }
  // THE CROWN (Kether): while any other executive stands, nothing done to Kane counts. Held as a health reserve so no single blow can end him early.
  if (crown) { const s = crown.state, others = execs.length > 1;
    if (others) { if (Z.crownHp == null) { const base = s.hp >= 1e6 ? (s.hp % 1e6 || 1) : s.hp; /* a reset run.ceo found the reserve already on him and stacked a second (tester 2026-12-07: 2,022,400 HP) */ Z.crownHp = base; s.hp = base + 1e6; }
      else if (s.hp < Z.crownHp + 1e6) { s.hp = Z.crownHp + 1e6; if (now >= L.fxAt) { L.fxAt = now + (C.crown?.fxMs ?? 600); const p = crown.feetPosition; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 7, z: p.z }, text: "THE CROWN · NO EFFECT", color: "#ffd84a" }); ctx.emit("flash", { target: crown.id + "/art", color: "#ffd84a", duration: 0.2 }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: { ...p }, volume: 0.6, pitch: 1.5 }); } } }
    else if (Z.crownHp != null && !Z.bare) { s.hp = Math.max(1, s.hp >= 1e6 ? (s.hp % 1e6 || 1) : s.hp); Z.bare = true; clog(ctx, `THE CROWN IS BARE · ${short(s.boss)} can be hurt`, "#ffd84a"); ctx.emit("screenFlash", { color: "#ffd84a", duration: 0.5, intensity: 0.5 }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-energy-shield-shatter-break.mp3", position: { ...crown.feetPosition }, volume: 1, maxDistance: 400 }); }
  }
  // THE TIDE (Kan / Yesod): in and out on a clock while Quill stands; feet in it wade
  if (tideBy && !pilots.some((q) => Math.abs(q.feetPosition.y - Z.fy) < 40)) tideBy = null; // the tide floods the boardroom only while a pilot stands there (tester 2026-12-07: it fired on the surface)
  if (tideBy) { const T = H.ENEMIES[tideBy.state.kind].tide; if (Z.tideT0 == null) Z.tideT0 = Math.round(now + 4000);
    const ph = now - Z.tideT0, on = ph >= 0 && ph % (T.onMs + T.offMs) < T.onMs;
    if (on !== !!Z.tideOn) { Z.tideOn = on;
      if (!Z.tideId) Z.tideId = H.spawn({ tags: ["ceotide"], feetPosition: { x: Z.cx, y: Z.fy - 0.6, z: Z.cz }, primitive: { kind: "cylinder", radiusTop: T.radius, radiusBottom: T.radius, height: 0.5, radialSegments: 8 }, material: { kind: "water", color: T.color, opacity: 0.6, waveIntensity: 0.5 }, castShadow: false }) || 1;
      const w = typeof Z.tideId === "string" ? ctx.getObject(Z.tideId) : null; if (w) animate(ctx, w, { "feetPosition.y": on ? Z.fy + T.depth * 0.35 - 0.5 : Z.fy - 0.6 }, { duration: 2.5, easing: "easeInOutQuad" });
      clog(ctx, on ? `THE TIDE COMES IN · ${short(tideBy.state.boss)} floods the floor · get off the ground` : "THE TIDE GOES OUT", "#6ab8ff");
      if (on) ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-flood-water-rush-surge.mp3", position: { x: Z.cx, y: Z.fy, z: Z.cz }, volume: 1, maxDistance: 400 }); }
    if (on && now >= L.tideAt) { L.tideAt = now + 700;
      for (const q of pilots) { const f = q.feetPosition; if (f.y < Z.fy + T.depth && f.y > Z.fy - 3 && Math.hypot(f.x - Z.cx, f.z - Z.cz) < T.radius) { q.state.tangledUntil = now + 1100; q.state.tangleSlow = T.slow; q.state.tangledBy = null; } } }
  } else if (Z.tideId) { const w = typeof Z.tideId === "string" ? ctx.getObject(Z.tideId) : null; if (w) ctx.destroy(Z.tideId); Z.tideId = null; Z.tideOn = false; clog(ctx, "THE TIDE DRAINS · the floor is dry", "#6ab8ff"); }
}
function copyShot(ctx, e, E, q, S, H) { // the pilot's own last-used weapon, thrown back as one bolt (walls stop it)
  let arm = null; try { const F = current(q.state), A = F?.arms, wi = q.state.weapon ?? 1; arm = Array.isArray(A) ? A[wi - 1] : A?.[wi]; } catch (err) { arm = null; }
  if (!arm?.name) return;
  const p = e.feetPosition, o = { x: p.x, y: p.y + (E.height ?? 5) * 0.7, z: p.z }, t = q.feetPosition, dx = t.x - o.x, dy = t.y + 2 - o.y, dz = t.z - o.z, l = Math.hypot(dx, dy, dz) || 1, sp = 80;
  const dmg = Math.round(Math.max(120, Math.min(1800, (arm.damage ?? 300) * (S.copyMul ?? 0.4))));
  H.spawn({ tags: ["eshot"], lifetime: 4, physics: "none", feetPosition: o, castShadow: false, primitive: { kind: "sphere", radius: 0.6 }, material: { color: "#ffffff", emissive: "#ffe9a0", emissiveIntensity: 10 },
    behavior: "scripts/enemy-shot.js", state: { vel: { x: dx / l * sp, y: dy / l * sp, z: dz / l * sp }, dmg, ownerId: e.id, ownerH: E.height ?? 5, dtype: "bolt", color: "#ffe9a0", faction: e.state.faction ?? null, name: `COPIED ${arm.name}` } });
  clog(ctx, `${short(e.state.boss)} copies your ${arm.name}`, "#ffe9a0", q.id);
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-weapon-copy-mimic-shimmer-fire.mp3", position: o, volume: 0.8 });
}
