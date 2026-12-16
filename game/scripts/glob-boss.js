// THE GLOB (creator 2026-11-26): the moon-core's floor is a giant sentient slime, B.O.B.-like, eyes set in a wobbling dome.
// Pilots stand ON it. It idles, telegraphs (eyes red, the dome ripples, a rising hum), then the GRAPPLE TENTACLE FIELD
// bursts across the whole floor: grounded pilots take a heavy hit and are held; airborne pilots, or pilots standing in an
// open crater, are untouched. Shots into it land through combat.hurt (it is an "enemy" with state.hp); each hit on it opens
// a crater near the shooter's aim; the eyes are weak points (their damage folds into the glob x eyeMul).
// Wins when hp reaches 0 OR the squad survives winMs ("enough damage or enough time"). Numbers: arcade.yml finale.glob.
import { clog } from "./lib/clog.js";
import { blackHand } from "./lib/glob-anatomy.js";
const ink={kind:'scripted',script:'scripts/ship-ink.js',side:'double',alphaTest:.48};
const attack=(part,r,h=0)=>({kind:'scripted',script:'scripts/glob-attack.js',params:{part,r,h}});
const RIP = "cdn/moodboard-gothic-horror/sfx-slime-section-tears-away.mp3", SWIPE = "cdn/moodboard-gothic-horror/sfx-tentacle-swipe-whoosh.mp3";
let GUNS = [], G = null; // big tables arrive just after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB)
Promise.all([import("./lib/data/enemies.yml"), import("./lib/data/arcade.yml")]).then(([{ default: ENEMIES }, { default: AR }]) => {
GUNS = Object.entries(ENEMIES).filter(([, E]) => E.shotSpeed && E.damage && E.shotColor).map(([k, E]) => ({ k, name: E.name ?? k, sp: E.shotSpeed, dmg: E.damage, col: E.shotColor, ty: E.shotType ?? "bolt", h: E.height ?? 6 })); // every ranged gun a mech in this game carries (creator 2026-11-27)
G = AR.finale.glob; }).catch(() => {});
const EYE_HP = 1e6;
const HUM = "cdn/moodboard-gothic-horror/sfx-rising-slime-hum.mp3";
const SPLAT = "cdn/moodboard-gothic-horror/sfx-tentacles-burst-wet-slam.mp3";
const top = (r) => (r >= G.radius ? 0 : G.rise * Math.sqrt(1 - (r / G.radius) ** 2));
const BURST = `fx
pop goo burst=40 on=disc(%r|28) life=.6..1.2 v=up(6..12)+sdir()*2 size=.4..0.9 acc=grav()*1.2 col=<.2,1.4,1.2> a=1>0 r=sprite(soft-disc,add)`;
export function update(ctx, dt) {
  if (!G) return;
  if (ctx.place.state.arc?.phase==='brief') return ctx.sleep(.25);
  const s = ctx.self.state, me = ctx.self, now = ctx.now(), c = { ...me.feetPosition, y: s.baseY ?? me.feetPosition.y }, players = ctx.place.players.filter((p) => p.state?.frame && !p.state.dead);
  if (s.beaten) return ctx.sleep(1);
  // the eyes: their wounds fold into the glob, doubled; they watch the nearest pilot
  const eyes = (s.eyes ?? []).map((id) => { try { return ctx.getObject(id); } catch { return null; } }).filter(Boolean);
  // EYE SECTIONS (creator 2026-11-27): an eye's wound counts x eyeMul; a shot into the slime wounds the nearest living eye; a dead eye tears its section away
  const live = eyes.filter((e) => !e.state.gone);
  for (const e of live) { const seen = e.state.hpSeen ?? e.state.maxHp ?? G.eyeHp, h = e.state.hp ?? seen; if (h < seen) e.state.hp = h - (seen - h) * (G.eyeMul - 1); if (e.state.hpSeen !== e.state.hp) e.state.hpSeen = e.state.hp; } // Savi 2026-12-03, lightweight pass: written only when it moved, here and on the two rows below
  if (s.hpSeen != null && s.hp < s.hpSeen) { const d = s.hpSeen - s.hp, p = ctx.place.players.find((q) => q.id === s.lastHitBy) ?? players[0];
    let best = null, bd = 1e9; for (const e of live) { const dd = p ? Math.hypot(p.feetPosition.x - e.feetPosition.x, p.feetPosition.z - e.feetPosition.z) : 0; if (dd < bd) { bd = dd; best = e; } }
    if (best) { best.state.hp -= d * G.bodyToEye; best.state.hpSeen = best.state.hp; } s.craterReq = true; }
  for (const e of live) if ((e.state.hp ?? 1) <= 0) { e.state.gone = true; e.state.dead = true; const f = e.feetPosition;
    if (e.state.section) ctx.destroy(e.state.section);
    ctx.emit("fx", { position: f, script: BURST, params: { r: G.sectionR } }); ctx.emit("shockwave", { position: f, speed: 30, thickness: 2, intensity: 0.8 });
    ctx.emit("playSound", { clip: RIP, position: f, volume: 1, refDistance: 30, maxDistance: 300 }); ctx.emit("screenShake", { intensity: 0.4, duration: 0.5 });
    { const R = G.sectionR, wy = c.y + top(Math.hypot(f.x - c.x, f.z - c.z)) + 0.06; // the torn wound's outline: a black gash rimmed in glowing slime, black hands clawing out of its edge (creator 2026-11-27)
      ctx.spawn({ tags: ["arcstage", "globwound"], feetPosition: { x: f.x, y: wy, z: f.z }, primitive: attack('wound',R), material: {...ink,emissiveIntensity:1.6}, castShadow:false,
        children: [...[0, 1, 2, 3, 4, 5, 6].map((i) => { const a = i * 0.8976 + ctx.random() * 0.4; return { id: "h" + i, ...blackHand(ctx, Math.cos(a) * R * 0.85, 0, Math.sin(a) * R * 0.85, a, 1.8 + ctx.random() * 1.2) }; })] }); }
    s.burstN = (s.burstN ?? 0) + 1; ctx.destroy(e.id); clog(ctx, `AN EYE BURSTS · a section of THE GLOB tears away · ${live.filter((q) => !q.state.gone).length} eyes left`, "#5affe0"); }
  const allBuilt = eyes.length + (s.burstN ?? 0) >= (s.eyes?.length ?? 0); // Savi 2026-12-04, creator: "the ending played before i could do anything": eyes still in the build queue read as all burst, so the glob broke on arrival
  if (!allBuilt && !s.wokeAt) return;
  if (allBuilt) { const rest = live.filter((e) => !e.state.gone); const hpNow = Math.max(0, Math.round(rest.reduce((a, e) => a + Math.max(0, e.state.hp), 0))); if (s.hp !== hpNow) s.hp = hpNow; if (s.wokeAt && !rest.length) s.hp = 0; }
  const paused = (ctx.place.timeScale ?? 1) === 0 || (ctx.place.players.length > 0 && ctx.place.players.every((p) => p.state?.menu)); // creator 2026-12-02: "taking dmg during pause": the eyes kept spitting, their attack ran above the pause hold
  if (s.wokeAt && !s.beaten && !paused) for (const e of live) if (!e.state.gone) eyeAttack(ctx, e, players, now, s);
  for (const e of live) { if (e.state.gone) continue;
    if (now >= (e.state.lookAt ?? 0)) { e.state.lookAt = now + 250; let best = null, bd = 1e9; for (const p of players) { const d = Math.hypot(p.feetPosition.x - e.feetPosition.x, p.feetPosition.z - e.feetPosition.z); if (d < bd) { bd = d; best = p; } }
      if (best) e.rotation = { lookAt: { x: best.feetPosition.x, y: best.feetPosition.y + 2, z: best.feetPosition.z }, include: ["yaw", "pitch"] }; } }
  // a hit on the glob: a crater opens by the shooter's aim (rate-limited per shooter)
  if (s.lastHitBy && s.lastHitN !== s.hitN0) { s.hitN0 = s.lastHitN; } if (s.craterReq && s.lastHitBy) { s.craterReq = false; const p = ctx.place.players.find((q) => q.id === s.lastHitBy);
    s.cratAt ??= {}; if (p && now - (s.cratAt[p.id] ?? 0) > G.crater.everyMs) { s.cratAt = { ...s.cratAt, [p.id]: now };
      const yaw = ((p.camera?.rotation?.yaw ?? 0) * Math.PI) / 180; let x = p.feetPosition.x - Math.sin(yaw) * 3 - c.x, z = p.feetPosition.z - Math.cos(yaw) * 3 - c.z; const r = Math.hypot(x, z);
      if (r > G.radius - G.crater.radius) { x *= (G.radius - G.crater.radius) / r; z *= (G.radius - G.crater.radius) / r; }
      const list = (s.craters ?? []).filter((q) => q.until > now).slice(-(G.crater.max - 1)); list.push({ x: c.x + x, z: c.z + z, until: now + G.crater.ms }); s.craters = list;
      const ry = c.y + top(Math.hypot(x, z)) + 0.05;
      ctx.spawn({ tags: ["arcstage", "globcrater"], lifetime: G.crater.ms / 1000, feetPosition: { x: c.x + x, y: ry, z: c.z + z }, primitive: attack('crater',G.crater.radius), material: {...ink,emissiveIntensity:1.8}, castShadow:false,
        children: [...[0, 1, 2, 3, 4].map((i) => { const a = i * 1.2566 + ctx.random() * 0.4; return { id: "h" + i, ...blackHand(ctx, Math.cos(a) * G.crater.radius, 0, Math.sin(a) * G.crater.radius, a, 1.4) }; }),
          (() => { s.tongueN = (s.tongueN ?? 0) + 1; const T = G.tongue ?? {}, k = Math.min(T.maxGrow ?? 2.5, 1 + s.tongueN * (T.grow ?? 0.06)); // THE TOOTH TONGUE out of every hole, bigger and meaner each time (creator 2026-12-08)
            return { id: "tbase", behavior: "scripts/stalk-lick.js", state: { bite: Math.round((T.bite ?? 250) * k), reach: (T.h ?? 6) * k * 0.9, near: 40, lickMs: T.lickMs ?? 1300 }, children: [{ id: "tongue", feetPosition: { x: 0, y: -1.5, z: 0 }, primitive: { kind: "scripted", script: "scripts/tooth-tongue.js", params: { h: (T.h ?? 6) * k } }, material: { outline: { color: "#000000", width: 11 } }, castShadow: false }] }; })()] });
      if ((s.tongueN % 10) === 0) clog(ctx, `THE GLOB's TOOTH TONGUES grow · x${(Math.min((G.tongue?.maxGrow ?? 2.5), 1 + s.tongueN * (G.tongue?.grow ?? 0.06))).toFixed(1)}`, "#ff3a6a"); } }
  if (s.hpSeen !== s.hp) s.hpSeen = s.hp;
  // every eye burst before it ever woke (shot from range): it breaks all the same (Savi 2026-11-28: the core fight softlocked at "1 hostile")
  if (!s.wokeAt && (s.eyes?.length ?? 0) > 0 && (s.burstN ?? 0) >= s.eyes.length) { s.beaten = "hp"; s.hp = 0; return; }
  // wake: a pilot near its centre starts the clock
  if (!s.wokeAt) { if (players.some((p) => Math.hypot(p.feetPosition.x - c.x, p.feetPosition.z - c.z) < G.wake)) { s.wokeAt = now; s.ph = "idle"; s.phAt = now; clog(ctx, "THE GLOB STIRS · the floor is alive · shoot DOWN into it, jump or stand in a crater when it rises", "#5affe0"); } else return; }
  { const se = ctx.self.session, last = se.lastNow ?? now; se.lastNow = now; // pause holds the clock (creator 2026-12-01: "i was paused and it just went and finished on me")
    if ((ctx.place.timeScale ?? 1) === 0 || ctx.place.players.every((p) => p.state?.menu)) { if (now > last) { s.wokeAt += now - last; if (s.phAt) s.phAt += now - last; } return; } }
  if (s.hp <= 0 || now - s.wokeAt >= G.winMs) { s.beaten = s.hp <= 0 ? "hp" : "time"; s.hp = Math.max(0, s.hp); return; }
  if (now < (s.chimeHold ?? 0)) return; // still vulnerable; a chime delays the next attack, not victory
  const age = now - s.phAt;
  if (s.ph === "idle" && age >= G.idleMs) { s.ph = "tele"; s.phAt = now;
    for (const e of eyes) e.material = { kind: "scripted", script: "scripts/glob-film.js", params: { part: "eye", alarm: true }, color: "#ffd0d0", emissive: "#ff1a1a", emissiveIntensity: 3.2 };
    const vis = ctx.getObject(s.skin ?? me.id); if (vis) vis.material = { kind: "scripted", script: "scripts/glob-film.js", params: { part: "floor", alarm: true }, color: "#3fd0e0", emissive: "#20e0c8", emissiveIntensity: 1.1, transparent: true, opacity: 0.82, roughness: 0.12 };
    ctx.emit("playSound", { clip: HUM, position: { x: c.x, y: 3, z: c.z }, volume: 1, refDistance: 40, maxDistance: 400 });
    ctx.emit("fx", { position: { x: c.x, y: c.y + G.rise, z: c.z }, script: `fx\npop ripple burst=6 life=1.4 at=point() size=8 sz=$size*(.2>${G.radius / 4}) col=<.3,1.5,1.4> a=.8>0 r=sprite(soft-disc,add,ground)` }); }
  else if (s.ph === "tele" && age >= G.teleMs) { s.ph = "burst"; s.phAt = now; field(ctx, c, players, now, s); }
  else if (s.ph === "burst" && age >= G.burstMs) { s.ph = "idle"; s.phAt = now;
    for (const e of eyes) e.material = { kind: "scripted", script: "scripts/glob-film.js", params: { part: "eye", alarm: false }, color: "#ffffff", emissive: "#d8f0ff", emissiveIntensity: 0.25 };
    const vis = ctx.getObject(s.skin ?? me.id); if (vis) vis.material = SKIN; }
}
export const SKIN = { kind: "scripted", script: "scripts/glob-film.js", params: { part: "floor", alarm: false }, color: "#2aa7c9", emissive: "#0f7f9a", emissiveIntensity: 0.45, transparent: true, opacity: 0.8, roughness: 0.15, metalness: 0.05 };
function field(ctx, c, players, now, s) {
  const open = (s.craters ?? []).filter((q) => q.until > now);
  for (let i = 0; i < G.tentacles; i++) { const a = ctx.random() * 6.283, r = Math.sqrt(ctx.random()) * (G.radius - 2), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r, h = 6 + ctx.random() * 7;
    ctx.spawn({ tags: ["arcstage"], lifetime: G.burstMs / 1000, feetPosition: { x, y: c.y + top(r) - 1, z }, rotation: { pitch: (ctx.random() - 0.5) * 30, roll: (ctx.random() - 0.5) * 30 }, primitive: attack('spike',.7,h), material: {...ink,emissiveIntensity:.6,roughness:.3,outline:{color:'#000000',width:5}},castShadow:false }); }
  ctx.emit("fx", { position: { x: c.x, y: c.y + 1, z: c.z }, script: BURST, params: { r: G.radius - 2 } });
  ctx.emit("playSound", { clip: SPLAT, position: { x: c.x, y: 3, z: c.z }, volume: 1, refDistance: 40, maxDistance: 400 });
  ctx.emit("screenShake", { intensity: 0.5, duration: 0.6 });
  for (const p of players) { const f = p.feetPosition, r = Math.hypot(f.x - c.x, f.z - c.z); if (r > G.radius + 1) continue;
    if (f.y - (c.y + top(r)) > G.airGap) { ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 2, z: f.z }, text: "AIRBORNE · DODGED", color: "#9fe3e8" }); continue; }
    if (open.some((q) => Math.hypot(f.x - q.x, f.z - q.z) < G.crater.radius)) { ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 2, z: f.z }, text: "IN THE CRATER · DODGED", color: "#9fe3e8" }); continue; }
    p.state.hp = (p.state.hp ?? 0) - G.damage; p.state.tangledUntil = now + G.slowMs; p.state.tangleSlow = G.slow;
    ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 2, z: f.z }, value: G.damage, color: "#5affe0" });
    clog(ctx, `THE GLOB's GRAPPLE TENTACLE FIELD caught ${p.displayName ?? "a pilot"} for ${G.damage} damage`, "#5affe0"); }
}

// each living eye (creator 2026-11-27): births sludges, swipes a pilot in reach with a black tentacle, and past reach fires a volley of borrowed guns from several spots
function eyeAttack(ctx, e, players, now, s) {
  const st = e.state, f = e.feetPosition;
  if (now >= (st.spawnAt ?? 0)) { st.spawnAt = now + G.spawnMs * (0.8 + ctx.random() * 0.4);
    const alive = ctx.query({ tags: ["arcfoe"] }).filter((o) => String(o.state?.kind ?? "").startsWith("sludge_") && !o.state.dead).length;
    if (alive < G.spawnCap) { const a = ctx.random() * 6.283; s.spawnQ = [...(s.spawnQ ?? []), { x: f.x + Math.cos(a) * 4, z: f.z + Math.sin(a) * 4 }];
      ctx.emit("fx", { position: f, script: BURST, params: { r: 3 } }); } }
  let near = null, nd = 1e9; for (const p of players) { const d = Math.hypot(p.feetPosition.x - f.x, p.feetPosition.z - f.z); if (d < nd) { nd = d; near = p; } }
  if (!near) return;
  if (nd < G.swipeRange) { if (now >= (st.swipeAt ?? 0)) { st.swipeAt = now + G.swipeMs; const pf = near.feetPosition, a = Math.atan2(pf.z - f.z, pf.x - f.x);
      ctx.spawn({ ...blackHand(ctx, f.x, f.y - 1, f.z, a, Math.min(nd, G.swipeRange) * 0.9), lifetime: 0.6 });
      ctx.emit("playSound", { clip: SWIPE, position: f, volume: 0.9 });
      if (!near.state.dead) { near.state.hp = (near.state.hp ?? 0) - G.swipeDmg; ctx.emit("damageNumber", { position: { x: pf.x, y: pf.y + 2, z: pf.z }, value: G.swipeDmg, color: "#c040ff" }); ctx.emit("cameraPunch", { direction: { x: Math.cos(a), y: 0, z: Math.sin(a) }, intensity: 0.5 }, { audience: { player: near.id } });
        clog(ctx, `THE GLOB's eye swiped ${near.displayName ?? "a pilot"} for ${G.swipeDmg}`, "#c040ff"); } }
    return; }
  if (nd > G.shotRange || !GUNS.length || now < (st.shotAt ?? 0)) return;
  st.shotAt = now + G.shotMs * (0.8 + ctx.random() * 0.4);
  for (let i = 0; i < G.shotSpots; i++) { const W = GUNS[Math.floor(ctx.random() * GUNS.length)], a = ctx.random() * 6.283, o = { x: f.x + Math.cos(a) * 2.5, y: f.y + 1 + ctx.random() * 2, z: f.z + Math.sin(a) * 2.5 };
    const tp = near.feetPosition, dx = tp.x - o.x, dy = tp.y + 1.5 - o.y, dz = tp.z - o.z, l = Math.hypot(dx, dy, dz) || 1, sp = Math.min(W.sp, 90);
    ctx.spawn({ tags: ["eshot"], lifetime: 5, physics: "none", feetPosition: o, castShadow: false, primitive: attack("shot",.45), material: { side:"double",alphaTest:.48,color: W.col, emissive: W.col, emissiveIntensity: 8 },
      behavior: "scripts/enemy-shot.js", state: { vel: { x: dx / l * sp, y: dy / l * sp, z: dz / l * sp }, dmg: Math.round(W.dmg * G.shotDmgMul), ownerId: e.id, ownerH: W.h, dtype: W.ty, color: W.col, name: `GLOB EYE · ${W.name}` } }); }
}
