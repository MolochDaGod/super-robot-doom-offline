// GOD SIGNATURES (creator 2026-12-08: "would anubis ONLY have a scepter? hathor with her HORNS only a mace? ... double check all of the gods vs their lore")
// each god mech's myth move on top of its weapon, data in enemies.yml `sig:` (one or a list). kinds:
//   smite  a marked spot, then a strike lands on it (sky lightning, or a ray from the head/horns); track: follows you (Gungnir never misses)
//   nova   a ring out from the god: chip, stun other sides' mechs, slow pilots, push (- pulls), heal its own side
//   charge a gore/leap/dive straight at you
//   volley a fan of shots you weave through
// numbers are Savi's picks.
import { guardMul, sapOut, parryBack, hurt } from "./combat.js";
import { clog } from "./clog.js";
import { animate } from "builtin/tween";

const SND = {
  mark: "cdn/moodboard-scifi-neon/sfx-weapon-charge-whine-rising.mp3",
  sky: "cdn/moodboard-painterly-fantasy/sfx-thunderclap-lightning-strike.mp3",
  ray: "cdn/moodboard-painterly-fantasy/sfx-holy-light-beam-strike.mp3",
  nova: "cdn/moodboard-painterly-fantasy/sfx-divine-choir-swell.mp3",
  charge: "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3",
  volley: "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3",
};
const list = (E) => (Array.isArray(E.sig) ? E.sig : [E.sig]);
const isPilot = (ctx, t) => ctx.place.players.some((q) => q.id === t.id);

function hitPilot(ctx, me, E, pl, dmg, name, dtype, col) {
  const st = pl.state, taken = Math.round(dmg * sapOut(ctx, me.state) * guardMul(st, pl, me.feetPosition, false, undefined, E.height, dtype));
  if (taken <= 0) return 0;
  st.hp -= taken; st.hitBy = me.id; st.hitAt = ctx.now(); st.hitKind = `${E.name} · ${name}`;
  parryBack(ctx, pl, me, dmg, name);
  const at = { x: pl.feetPosition.x, y: pl.feetPosition.y + 1.4, z: pl.feetPosition.z };
  ctx.emit("damageNumber", { position: at, value: taken, text: `${name} ${taken}`, color: col });
  clog(ctx, `${E.name} · ${name}`, col, pl.id, `sig:${me.id}`, taken);
  ctx.emit("screenFlash", { color: col, duration: 0.2, intensity: 0.35 }, { audience: { player: pl.id } });
  return taken;
}
function hitUnit(ctx, me, u, dmg, name) { const at = { x: u.feetPosition.x, y: u.feetPosition.y + 2, z: u.feetPosition.z }; hurt(ctx, me.id, u.id, dmg, at, true, name); return dmg; }
function rival(me, row) { const a = me.state, b = row.state ?? {}; return row.id !== me.id && !b.dead && (b.faction ?? "threat") !== (a.faction ?? "threat") || (row.id !== me.id && !b.dead && a.godId && b.godId && a.godId !== b.godId); }
function inside(ctx, me, c, r) { // pilots and other sides' mechs within r of c
  const P = ctx.place.players.filter((q) => !q.state?.dead && q.state?.frame && q.state.faction!=='watch' && !me.state.ally && !me.state.neutral && (!q.state.faction || q.state.faction!==me.state.faction) && Math.hypot(q.feetPosition.x - c.x, q.feetPosition.z - c.z) <= r && Math.abs(q.feetPosition.y - c.y) < r);
  const U = ctx.query({ tags: ["enemy"], center: c, radius: r }).filter((u) => rival(me, u));
  return { P, U };
}

// called from enemy.js every attacking tick; true = this tick is the god's
export function godSig(ctx, me, s, E, tgt, d, nx, nz, now) {
  if (!E.sig) return false;
  const ss = me.session;
  if (ss.sigP?.length) { const due = ss.sigP.filter((q) => now >= q.at); if (due.length) { ss.sigP = ss.sigP.filter((q) => now < q.at); for (const q of due) land(ctx, me, s, E, q, tgt); } }
  if (s.chg) { if (charging(ctx, me, s, E, tgt, now)) return true; }
  if (s.windAt) return false; // mid-tell on its plain attack
  s.sigAt ??= {};
  const L = list(E);
  for (let i = 0; i < L.length; i++) {
    const G = L[i]; if (!G) continue;
    s.sigAt[i] ??= now + (G.firstMs ?? 5000) + ctx.random() * 2000;
    if (now < s.sigAt[i] || d > (G.range ?? 50) || d < (G.min ?? 0)) continue;
    s.sigAt[i] = now + (G.cooldownMs ?? 11000);
    s.nextAtk = Math.max(s.nextAtk ?? 0, now + 900);
    const col = G.color ?? E.shotColor ?? "#ffe9a0";
    ctx.emit("highlightSet", { target: me.id, color: col, style: "pulse", duration: 0.6, intensity: 1.4 });
    ctx.emit("damageNumber", { position: { x: me.feetPosition.x, y: me.feetPosition.y + (E.height ?? 8) * 1.05, z: me.feetPosition.z }, text: G.name, color: col, size: 1.4 });
    if (G.kind === "smite") smite(ctx, me, E, G, tgt, now, col);
    else if (G.kind === "nova") nova(ctx, me, s, E, G, now, col);
    else if (G.kind === "charge") { s.chg = { i, until: now + (G.ms ?? 900), dx: nx, dz: nz, hit: false }; ctx.emit("playSound", { clip: SND.charge, position: { ...me.feetPosition }, volume: 1, pitch: 0.7 }); clog(ctx, `${E.name} · ${G.name}! sidestep`, col); }
    else if (G.kind === "volley") volley(ctx, me, s, E, G, tgt, col);
    return true;
  }
  return false;
}

function smite(ctx, me, E, G, tgt, now, col) {
  const at = { ...tgt.feetPosition }, r = G.radius ?? 5, delay = G.delayMs ?? 1100;
  (me.session.sigP ??= []).push({ at: now + delay, x: at.x, y: at.y, z: at.z, g: G, track: !!G.track, tid: tgt.id });
  ctx.spawn({ tags: ["godweapon"], lifetime: delay / 1000 + 0.2, physics: "none", castShadow: false, feetPosition: { x: at.x, y: at.y + 0.15, z: at.z }, rotation: { pitch: -90 },
    primitive: { kind: "ring", innerRadius: r * 0.85, outerRadius: r }, material: { color: col, emissive: col, emissiveIntensity: 6, transparent: true, opacity: 0.8, side: "double" } });
  ctx.emit("playSound", { clip: SND.mark, position: at, volume: 0.9 });
  clog(ctx, `${E.name} marks you · ${G.name} · MOVE`, col, tgt.id);
}
function land(ctx, me, s, E, q, tgt) {
  const G = q.g, col = G.color ?? E.shotColor ?? "#ffe9a0", r = G.radius ?? 5;
  let c = { x: q.x, y: q.y, z: q.z };
  if (q.track) { const t = ctx.getObject(q.tid); if (t && !t.state?.dead) c = { ...t.feetPosition }; }
  const h = E.height ?? 10, head = { x: me.feetPosition.x, y: me.feetPosition.y + h * 0.95, z: me.feetPosition.z };
  if (G.from === "head") { // a ray from the head or between the horns
    const dx = c.x - head.x, dy = c.y + 1 - head.y, dz = c.z - head.z, L = Math.hypot(dx, dy, dz) || 1;
    ctx.spawn({ tags: ["godweapon"], lifetime: 0.45, physics: "none", castShadow: false, feetPosition: { x: head.x + dx / 2, y: head.y + dy / 2, z: head.z + dz / 2 }, pivot: "center", rotation: { lookAt: { x: c.x, y: c.y + 1, z: c.z }, include: ["yaw", "pitch"] },
      primitive: { kind: "box", width: 0.9, height: 0.9, depth: L }, material: { color: col, emissive: col, emissiveIntensity: 16 }, light: { kind: "point", color: col, intensity: 6, distance: 30 } });
  } else { // from the sky
    ctx.spawn({ tags: ["godweapon"], lifetime: 0.4, physics: "none", castShadow: false, feetPosition: { x: c.x, y: c.y, z: c.z },
      primitive: { kind: "cylinder", radiusTop: r * 0.25, radiusBottom: r * 0.6, height: 90 }, material: { color: col, emissive: col, emissiveIntensity: 14, transparent: true, opacity: 0.85 }, light: { kind: "point", color: col, intensity: 8, distance: 40 } });
  }
  ctx.emit("shockwave", { position: { x: c.x, y: c.y + 0.3, z: c.z }, speed: 24, thickness: 1, intensity: 0.8 });
  ctx.emit("playSound", { clip: G.from === "head" ? SND.ray : SND.sky, position: c, volume: 1, maxDistance: 220 });
  const { P, U } = inside(ctx, me, c, r);
  let dealt = 0;
  for (const pl of P) { let dmg = G.damage ?? 900; const st = pl.state; if (G.execute && (st.hp ?? 0) / (st.maxHp ?? 6000) < G.execute.below) { dmg *= G.execute.mul; ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 4, z: pl.feetPosition.z }, text: G.execute.text ?? "JUDGED", color: col }, { audience: { player: pl.id } }); }
    dealt += hitPilot(ctx, me, E, pl, dmg, G.name, G.dtype ?? "beam", col); if (G.slowMs) { st.tangledUntil = ctx.now() + G.slowMs; st.tangleSlow = G.slow ?? 0.5; st.tangledBy = null; } }
  for (const u of U) { dealt += hitUnit(ctx, me, u, G.damage ?? 900, G.name); if (G.stunMs) u.state.stunUntil = Math.max(u.state.stunUntil ?? 0, ctx.now() + G.stunMs); }
  if (G.drain && dealt > 0) { const mx = s.maxHp ?? E.hp ?? 5000; s.hp = Math.min(mx, (s.hp ?? mx) + Math.round(dealt * G.drain)); ctx.emit("damageNumber", { position: { x: head.x, y: head.y + 2, z: head.z }, text: `+${Math.round(dealt * G.drain)}`, color: "#7dff9a" }); }
}
function nova(ctx, me, s, E, G, now, col) {
  const p = me.feetPosition, r = G.radius ?? 20, c = { x: p.x, y: p.y + 1, z: p.z };
  const ring = ctx.spawn({ tags: ["godweapon"], lifetime: 0.7, physics: "none", castShadow: false, feetPosition: { x: p.x, y: p.y + 1.5, z: p.z }, rotation: { pitch: 90 }, scale: 0.1,
    primitive: { kind: "torus", radius: r, tube: 0.5 }, material: { color: col, emissive: col, emissiveIntensity: 8, transparent: true, opacity: 0.85 }, light: { kind: "point", color: col, intensity: 5, distance: r * 1.5 } });
  if (ring) animate(ctx, ctx.getObject(ring), { scale: [0.1, 1] }, { duration: 0.5, easing: "easeOutCubic" });
  ctx.emit("shockwave", { position: c, speed: r * 1.6, thickness: 1.5, intensity: 0.9 });
  ctx.emit("playSound", { clip: G.sound ?? SND.nova, position: c, volume: 1, maxDistance: 200 });
  const { P, U } = inside(ctx, me, c, r);
  for (const pl of P) {
    if (G.damage) hitPilot(ctx, me, E, pl, G.damage, G.name, G.dtype ?? "blast", col);
    if (G.slowMs) { pl.state.tangledUntil = now + G.slowMs; pl.state.tangleSlow = G.slow ?? 0.4; pl.state.tangledBy = null; }
    if (G.push && pl.velocity) { const dx = pl.feetPosition.x - p.x, dz = pl.feetPosition.z - p.z, l = Math.hypot(dx, dz) || 1; pl.velocity = { x: pl.velocity.x + dx / l * G.push, y: Math.max(pl.velocity.y, Math.abs(G.push) * 0.3), z: pl.velocity.z + dz / l * G.push }; }
    if (G.text) ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 3.5, z: pl.feetPosition.z }, text: G.text, color: col }, { audience: { player: pl.id } });
  }
  for (const u of U) {
    if (G.damage) hitUnit(ctx, me, u, G.damage, G.name);
    if (G.stunMs) { u.state.stunUntil = Math.max(u.state.stunUntil ?? 0, now + G.stunMs); if (G.text) ctx.emit("damageNumber", { position: { x: u.feetPosition.x, y: u.feetPosition.y + 5, z: u.feetPosition.z }, text: G.text, color: col }); }
    if (G.push && u.velocity) { const dx = u.feetPosition.x - p.x, dz = u.feetPosition.z - p.z, l = Math.hypot(dx, dz) || 1; u.velocity = { x: dx / l * G.push, y: 3, z: dz / l * G.push }; }
  }
  if (G.heal) for (const a of ctx.query({ tags: ["enemy"], center: c, radius: r })) { const st = a.state ?? {}; if (st.dead || (st.faction ?? "threat") !== (s.faction ?? "threat")) continue; const mx = st.maxHp ?? 4000; st.hp = Math.min(mx, (st.hp ?? mx) + G.heal); ctx.emit("damageNumber", { position: { x: a.feetPosition.x, y: a.feetPosition.y + 4, z: a.feetPosition.z }, text: `+${G.heal}`, color: "#7dff9a" }); }
  clog(ctx, `${E.name} · ${G.name}`, col);
}
function charging(ctx, me, s, E, tgt, now) {
  const C = s.chg, G = list(E)[C.i];
  if (!G || now >= C.until || C.hit) { s.chg = null; return false; }
  const sp = G.speed ?? 40;
  me.velocity = { x: C.dx * sp, y: G.leap ? Math.max(me.velocity.y, 6) : me.velocity.y, z: C.dz * sp };
  if (now % 200 < 40) ctx.emit("fx", { position: { ...me.feetPosition }, script: "fx\npop dust burst=6 life=.4..0.7 v=up(1..2)+sdir()*2 size=.6..1.2 acc=drag(1.5) col=<.7,.62,.5> a=.5>0 sz=$size*(1>2) r=sprite(smoke-puff,alpha)" });
  const reach = (G.reach ?? 4) + (E.radius ?? 2);
  const { P, U } = inside(ctx, me, { x: me.feetPosition.x, y: me.feetPosition.y + 1, z: me.feetPosition.z }, reach);
  if (!P.length && !U.length) return true;
  const col = G.color ?? E.shotColor ?? "#ffd27a";
  for (const pl of P) { hitPilot(ctx, me, E, pl, G.damage ?? 1400, G.name, G.dtype ?? "slash", col); if (pl.velocity) pl.velocity = { x: pl.velocity.x + C.dx * (G.knock ?? 20), y: Math.max(pl.velocity.y, 8), z: pl.velocity.z + C.dz * (G.knock ?? 20) }; ctx.emit("cameraPunch", { direction: { x: C.dx, y: 0.3, z: C.dz }, intensity: 1.3 }, { audience: { player: pl.id } }); }
  for (const u of U) { hitUnit(ctx, me, u, G.damage ?? 1400, G.name); if (u.velocity) u.velocity = { x: C.dx * (G.knock ?? 20), y: 6, z: C.dz * (G.knock ?? 20) }; }
  ctx.emit("shockwave", { position: { ...me.feetPosition }, speed: 18, thickness: 1, intensity: 0.7 });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: { ...me.feetPosition }, volume: 0.8 });
  ctx.emit("squash", { target: me.id, axis: "z", intensity: 0.35, duration: 0.25 });
  C.hit = true; me.velocity = { x: 0, y: me.velocity.y, z: 0 };
  return true;
}
function volley(ctx, me, s, E, G, tgt, col) {
  const h = E.height ?? 10, p = me.feetPosition, eye = { x: p.x, y: p.y + h * 0.7, z: p.z };
  const aim = { x: tgt.feetPosition.x - eye.x, y: tgt.feetPosition.y + 1.3 - eye.y, z: tgt.feetPosition.z - eye.z }, L = Math.hypot(aim.x, aim.y, aim.z) || 1;
  const base = Math.atan2(aim.x, aim.z), dy = aim.y / L, n = G.count ?? 7, spread = (G.spread ?? 40) * Math.PI / 180, sp = G.speed ?? 70;
  for (let i = 0; i < n; i++) {
    const a = base - spread / 2 + spread * (n === 1 ? 0.5 : i / (n - 1));
    ctx.spawn({ tags: ["eshot"], lifetime: (G.range ?? 80) / sp + 0.5, physics: "none", feetPosition: eye, castShadow: false, scale: { x: 1, y: 1, z: 3 }, rotation: { yaw: a * 57.3 + 180 },
      primitive: { kind: "sphere", radius: G.size ?? 0.35 }, material: { color: col, emissive: col, emissiveIntensity: 10 },
      behavior: "scripts/enemy-shot.js", state: { vel: { x: Math.sin(a) * sp, y: dy * sp, z: Math.cos(a) * sp }, dmg: G.damage ?? 300, knock: G.knock ?? 4, name: G.name, ownerId: me.id, ownerH: h, dtype: G.dtype ?? "bolt", color: col, faction: s.faction ?? null } });
  }
  ctx.emit("playSound", { clip: SND.volley, position: eye, volume: 1, pitch: 1.3 });
  clog(ctx, `${E.name} · ${G.name}`, col, tgt.id);
}
