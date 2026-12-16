// T.h.R.E.A.T. ACES' move sets (creator 2026-11-26). Every number lives in the enemies.yml ace_/zace_ rows (moves:, saber:).
// enemy.js calls ace() each tick for a row with moves or saber: true = this tick is the ace's, "move" = it moved, let the gun fire.
import { clog } from "./clog.js";
import { canReach } from "./reach.js";
import { hurt, guarded, guardMul, parryBack } from "./combat.js";
import { POP, BOOM } from "./fxprogs.js";

const rgb = (h) => { const n = parseInt(String(h ?? "#ffffff").slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255].map((v) => (v * 3).toFixed(2)).join(","); };
const FX = {};
const glowFx = (c) => (FX["g" + c] ??= `fx
pop core burst=1 life=.35 size=1.4 col=<${rgb(c)}> a=1>0 sz=$size*(.6>1.6) r=sprite(soft-disc,add)
pop sparks burst=?mobile:10|18 life=.25..0.5 v=sdir()*(5..10) size=.06..0.12 acc=drag(2) col=<${rgb(c)}> a=1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop glow burst=1 life=.3 r=light(<${rgb(c)}>,30,10)`);
const chargeFx = (c, ms) => (FX["c" + c + ms] ??= `fx
pop in burst=?mobile:14|26 life=${(ms / 1000).toFixed(2)} on=sphere(2.2) v=attract(6) size=.08..0.16 col=<${rgb(c)}> a=0>.2:1>1 sz=$size r=sprite(ember,add,velocity,.03)
pop orb burst=1 life=${(ms / 1000).toFixed(2)} size=.5 col=<${rgb(c)}> a=.4>1 sz=$size*(.4>1.8) r=sprite(soft-disc,add)
pop glow burst=1 life=${(ms / 1000).toFixed(2)} r=light(<${rgb(c)}>,20,9)`);

const isPl = (ctx, t) => ctx.place.players.some((q) => q.id === t.id);
// who a blow of this ace may land on: pilots (not its own side), and on a war table the other sides' mechs
export function victims(ctx, src) {
  const out = [];
  for (const pl of ctx.place.players) { if (pl.state?.dead || !pl.state?.frame) continue; if (src.faction && (pl.state?.faction === src.faction || pl.state?.faction === "watch")) continue; out.push(pl); }
  if (src.faction) for (const e of ctx.query({ tags: ["unit"], center: src.pos, radius: 140 })) if (!e.state.dead && e.state.faction !== src.faction && e.id !== src.id) out.push(e);
  return out;
}
// one ace blow on one target: pilots through the shield/size/type rules, mechs through combat.hurt; number, log, punch
export function strikeOn(ctx, src, tgt, dmg, name, o = {}) {
  const tp = tgt.feetPosition, at = { x: tp.x, y: tp.y + 1.4, z: tp.z }, now = ctx.now();
  const dx = tp.x - src.pos.x, dz = tp.z - src.pos.z, l = Math.hypot(dx, dz) || 1, nx = dx / l, nz = dz / l;
  if (!canReach(ctx, src.pos, tgt, src.id, (src.h ?? 5) * 0.7)) return 0; // walls and floors stop an ace's blow (creator 2026-12-07)
  if (!isPl(ctx, tgt)) {
    hurt(ctx, src.id, tgt.id, dmg, at, true, name);
    if (o.stunMs) tgt.state.stunUntil = Math.max(tgt.state.stunUntil ?? 0, now + o.stunMs);
    return dmg;
  }
  const shield = guarded(tgt.state, tgt, src.pos), taken = Math.round(dmg * guardMul(tgt.state, tgt, src.pos, false, undefined, src.h, name));
  tgt.state.hp -= taken; if (src.body?.id) { tgt.state.hitBy = src.body.id; tgt.state.hitAt = ctx.now(); tgt.state.hitKind = name; }
  if (src.body && parryBack(ctx, tgt, src.body, dmg, name)) return 0;
  const k = o.knock ?? 0, pull = o.pull ?? 0;
  if (tgt.velocity && (k || pull)) tgt.velocity = { x: tgt.velocity.x + nx * (k - pull), y: Math.max(tgt.velocity.y, k ? 4 : 2), z: tgt.velocity.z + nz * (k - pull) };
  if (o.stunMs) { tgt.state.tangledUntil = now + o.stunMs; tgt.state.tangleSlow = o.slow ?? 0.3; } // the player's own slow rule (player.js)
  ctx.emit("damageNumber", { position: at, value: taken, text: `${name} ${taken}`, color: o.color ?? "#ff5040", crit: dmg >= 2000 });
  clog(ctx, `${src.name} hit you with ${name}${shield ? " (shield halved it)" : ""}${o.stunMs ? ` · held ${(o.stunMs / 1000).toFixed(1)}s` : ""}`, "#ff5040", tgt.id, `ace:${src.id}:${name}`, taken);
  ctx.emit("cameraPunch", { direction: { x: nx, y: 0.15, z: nz }, intensity: Math.min(1.4, 0.5 + dmg / 2000) }, { audience: { player: tgt.id } });
  ctx.emit("screenFlash", { color: o.color ?? "#ff2010", duration: 0.15, intensity: 0.35 }, { audience: { player: tgt.id } });
  return taken;
}
const srcOf = (me, E) => ({ id: me.id, name: E.name, h: E.height, pos: me.feetPosition, faction: me.state.faction ?? null, body: me });
const snd = (ctx, clip, pos, v = 0.9, pitch) => clip && ctx.emit("playSound", { clip, position: { ...pos }, volume: v, ...(pitch ? { pitch } : {}) });

// zace_axe's shield (creator 2026-11-26): a hit from its front is refunded down to frontGuard. Called before death is read.
export function shieldBlock(ctx, me, E) {
  const s = me.state, ss = me.session;
  if (ss.hp0 != null && s.hp < ss.hp0 && s.lastHitBy) {
    const a = ctx.getObject(s.lastHitBy), h = ss.h ?? 0;
    if (a) { const dx = a.feetPosition.x - me.feetPosition.x, dz = a.feetPosition.z - me.feetPosition.z, l = Math.hypot(dx, dz) || 1;
      if ((dx * Math.sin(h) + dz * Math.cos(h)) / l > 0.3) { const back = Math.floor((ss.hp0 - s.hp) * (1 - E.frontGuard)); /* floor (Savi 2026-11-28): round refunded a 1-damage chip whole, so a shielded foe on 1 HP could never die from the front */ s.hp += back;
        if (now0(ctx, ss)) { ctx.emit("damageNumber", { position: { x: me.feetPosition.x, y: me.feetPosition.y + E.height * 0.6, z: me.feetPosition.z }, text: "SHIELD BLOCK", color: "#c08aff" }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", me.feetPosition, 0.7, 1.2); } } }
  }
  ss.hp0 = s.hp;
}
function now0(ctx, ss) { const n = ctx.now(); if (n < (ss.blockFx ?? 0)) return false; ss.blockFx = n + 400; return true; }

export function ace(ctx, me, s, E, tgt, d, nx, nz, now, vy, tR) {
  const ss = me.session, p = me.feetPosition, src = srcOf(me, E);
  ss.cd ??= {}; ss.nextMove ??= now + 1500; ss.h = Math.atan2(nx, nz); // it faces its target: TEK AXE's shield reads this
  if (!ss.seen) { ss.seen = true; clog(ctx, `${s.zombie ? "ZOMBIE " : ""}ACE ${E.name} sorties`, "#ff4ad8"); }
  if (E.unseen && now >= (s.nextAtk ?? 0) && d <= (E.range ?? 30)) s.revealUntil = now + (E.unseen.revealMs ?? 1200); // MIRAGE COLLOID drops to fire
  const reveal = () => { if (E.unseen) s.revealUntil = now + (E.unseen.revealMs ?? 1200); };
  // a move already running
  const A = ss.act;
  if (A) {
    const M = E.moves?.[A.key] ?? (A.key === "saber" ? E.saber : null);
    if (!M) { ss.act = null; return false; }
    if (M.kind === "beam") {
      me.velocity = { x: 0, y: vy, z: 0 };
      if (now < A.at) return true;
      ss.act = null; beam(ctx, me, E, M, A.dir, src); return true;
    }
    if (M.kind === "lunge") {
      if (now < A.at) { me.velocity = { x: 0, y: vy, z: 0 }; return true; }
      const sp = A.sp ?? Math.min(M.dashSpeed, 18);
      me.velocity = d > M.reach * 0.6 + tR ? { x: nx * sp, y: vy, z: nz * sp } : { x: nx * 2, y: vy, z: nz * 2 };
      if (d <= M.reach + tR + 0.5 && now >= (A.next ?? 0)) {
        A.hits = (A.hits ?? 0) + 1; A.next = now + M.gapMs;
        const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.4, z: tgt.feetPosition.z };
        strikeOn(ctx, src, tgt, M.damage, M.name, { knock: A.hits >= M.hits ? M.knock : 2, color: M.color });
        ctx.emit("slash", { position: at, size: 3, shape: "crescent" }); ctx.emit("fx", { position: at, script: glowFx(M.color) });
        snd(ctx, M.sound, at, 1, 0.9 + A.hits * 0.08);
        if (M.hits > 1 || M.damage >= 2000) ctx.emit("screenShake", { intensity: M.damage >= 2000 ? 0.7 : 0.3, duration: 0.3 }, { audience: { nearby: at, radius: 30 } });
      }
      if ((A.hits ?? 0) >= M.hits || now > A.end) ss.act = null;
      return true;
    }
    if (M.kind === "dash") {
      if (now > A.end) { ss.act = null; return false; }
      me.velocity = { x: A.vx, y: vy, z: A.vz }; return "move";
    }
    if (M.kind === "salvo") {
      me.velocity = { x: 0, y: vy, z: 0 };
      if (now >= A.next) { A.left--; A.next = now + M.gapMs; shoot(ctx, me, E, M, tgt, src); }
      if (A.left <= 0) ss.act = null; return true;
    }
    if (M.kind === "whip" || M.kind === "slam") {
      me.velocity = { x: 0, y: vy, z: 0 };
      if (now < A.at) return true;
      ss.act = null;
      if (M.kind === "whip") whip(ctx, me, E, M, tgt, d, src); else slam(ctx, me, E, M, src);
      return true;
    }
    if (A.key === "saber") { // the flurry: swings after the first
      if (now >= A.next) { A.left--; A.next = now + (M.gapMs ?? 140); if (d <= M.reach + tR + 1) swing(ctx, me, E, M, tgt, src, A.left); }
      me.velocity = { x: nx * 2, y: vy, z: nz * 2 };
      if (A.left <= 0) ss.act = null; return true;
    }
    ss.act = null;
  }
  // beam saber mode (creator 2026-11-26): a pilot inside saber.range flips it in, out again past 1.5x
  const S = E.saber;
  if (S) {
    const on = d < S.range + tR || (s.saber && d < S.range * 1.5 + tR);
    if (on !== !!s.saber) { s.saber = on;
      if (on) { clog(ctx, `${E.name} draws ${S.name}`, S.color ?? "#ff6ae0"); snd(ctx, "cdn/moodboard-scifi-neon/sfx-beam-saber-ignite-hum.mp3", p, 0.8); ctx.emit("fx", { position: { x: p.x, y: p.y + E.height * 0.6, z: p.z }, script: glowFx(S.color) }); } }
    if (on) {
      me.velocity = d > S.reach * 0.7 + tR ? { x: nx * E.speed * 1.25, y: vy, z: nz * E.speed * 1.25 } : { x: 0, y: vy, z: 0 };
      if (now >= (s.nextAtk ?? 0) && d <= S.reach + tR + 0.5) { s.nextAtk = now + S.cooldownMs; reveal();
        swing(ctx, me, E, S, tgt, src, (S.swings ?? 1) - 1);
        if ((S.swings ?? 1) > 1) ss.act = { key: "saber", left: S.swings - 1, next: now + (S.gapMs ?? 140) }; }
      return true;
    }
  }
  // a signature move
  if (!E.moves || now < ss.nextMove) return false;
  const keys = Object.keys(E.moves).filter((k) => { const M = E.moves[k]; return d >= (M.min ?? 0) && d <= (M.max ?? 99) && now >= (ss.cd[k] ?? 0); });
  if (!keys.length) return false;
  const k = keys[Math.floor(ctx.random() * keys.length)], M = E.moves[k];
  ss.cd[k] = now + M.cooldownMs; ss.nextMove = now + 900 + ctx.random() * 900; reveal();
  const chest = { x: p.x + nx * E.radius, y: p.y + E.height * 0.65, z: p.z + nz * E.radius };
  if (M.kind === "beam") {
    const aim = { x: tgt.feetPosition.x - chest.x, y: tgt.feetPosition.y + 1.3 - chest.y, z: tgt.feetPosition.z - chest.z }, l = Math.hypot(aim.x, aim.y, aim.z) || 1;
    ss.act = { key: k, at: now + M.chargeMs, dir: { x: aim.x / l, y: aim.y / l, z: aim.z / l } };
    ctx.emit("fx", { position: chest, script: chargeFx(M.color, M.chargeMs) });
    ctx.emit("highlightSet", { target: me.id, color: M.color, style: "glow", duration: M.chargeMs / 1000 });
    snd(ctx, M.chargeSound, chest, 0.9);
    clog(ctx, `${E.name} charges ${M.name}!`, M.color);
  } else if (M.kind === "lunge") {
    const lsp = Math.min(M.dashSpeed ?? 18, 18), lms = (M.dashMs ?? 500) * (M.dashSpeed ?? 18) / lsp, lwind = Math.max(M.windMs ?? 0, 800); // READABLE LUNGES (creator 2026-12-07: "did the boss literally teleport onto me?"): 18 m/s at most, the same reach, and a long enough wind-up to see it coming; my picks
    ss.act = { key: k, at: now + lwind, end: now + lwind + lms + M.hits * M.gapMs, hits: 0, sp: lsp };
    ctx.emit("highlightSet", { target: me.id, color: M.color, style: "pulse", duration: (lwind + lms) / 1000 });
    ctx.emit("fx", { position: chest, script: chargeFx(M.color, M.windMs) });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3", p, 0.8, 0.7);
    clog(ctx, `${E.name} · ${M.name}!`, M.color);
  } else if (M.kind === "dash") {
    const side = ctx.random() < 0.5 ? 1 : -1, fw = d > 25 ? 0.6 : 0;
    ss.act = { key: k, end: now + M.ms, vx: (-nz * side + nx * fw) * M.speed, vz: (nx * side + nz * fw) * M.speed };
    ctx.emit("fx", { position: { ...p }, script: glowFx("#9adfff") }); snd(ctx, M.sound, p, 0.8);
  } else if (M.kind === "salvo") {
    ss.act = { key: k, left: M.count, next: now }; snd(ctx, M.sound, chest, 0.9);
  } else if (M.kind === "whip" || M.kind === "slam") {
    ss.act = { key: k, at: now + M.windMs };
    ctx.emit("highlightSet", { target: me.id, color: M.color, style: "pulse", duration: M.windMs / 1000 });
    if (M.kind === "slam") { ctx.emit("fx", { position: chest, script: chargeFx(M.color, M.windMs) }); clog(ctx, `${E.name} gathers a ${M.name}`, M.color); }
  } else if (M.kind === "fusion" || M.kind === "lance") {
    const aim = { x: tgt.feetPosition.x - chest.x, y: tgt.feetPosition.y + 1 - chest.y, z: tgt.feetPosition.z - chest.z }, l = Math.hypot(aim.x, aim.y, aim.z) || 1, sp = M.speed;
    const lance = M.kind === "lance";
    ctx.spawn({ tags: ["eshot", "aceround"], lifetime: lance ? 7 : 6, physics: "none", feetPosition: { ...chest, y: chest.y + (lance ? 0 : 1) }, castShadow: false,
      primitive: lance ? { kind: "box", width: 3.6, height: 0.25, depth: 0.4 } : { kind: "sphere", radius: M.size ?? 0.8 },
      material: { color: M.color, emissive: M.color, emissiveIntensity: 6 },
      fx: { script: `fx\npop trail rate=?mobile:30|60 life=.3..0.6 size=.25..0.5 col=<${rgb(M.color)}> a=.8>0 sz=$size*(1>.3) r=sprite(soft-disc,add)` },
      behavior: "scripts/ace-round.js",
      state: { kind: M.kind, vel: { x: aim.x / l * sp, y: aim.y / l * sp, z: aim.z / l * sp }, ownerId: me.id, ownerName: E.name, ownerH: E.height, faction: s.faction ?? null, move: M, origin: { ...chest } } });
    snd(ctx, M.sound, chest, 1);
    ctx.emit("fx", { position: chest, script: glowFx(M.color) });
    clog(ctx, `${E.name} fires ${M.name}`, M.color);
  }
  return ss.act ? true : false;
}

function swing(ctx, me, E, S, tgt, src, left) {
  const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.6, z: tgt.feetPosition.z };
  ctx.emit("slash", { position: at, size: 3.2, shape: "crescent", noise: 0.2 });
  ctx.emit("fx", { position: at, script: glowFx(S.color ?? "#ff6ae0") });
  ctx.emit("squash", { target: me.id + "/art", axis: "x", intensity: 0.2, duration: 0.18 });
  snd(ctx, S.sound, at, 1, 0.95 + (left ?? 0) * 0.06);
  strikeOn(ctx, src, tgt, S.damage, S.name, { knock: left ? 1 : 6, color: S.color });
}
function shoot(ctx, me, E, M, tgt, src) {
  const p = me.feetPosition, eye = { x: p.x, y: p.y + E.height * 0.85, z: p.z };
  const aim = { x: tgt.feetPosition.x - eye.x, y: tgt.feetPosition.y + 1.3 - eye.y, z: tgt.feetPosition.z - eye.z }, l = Math.hypot(aim.x, aim.y, aim.z) || 1, sp = M.spread ?? 0.05;
  const dir = { x: aim.x / l + (ctx.random() - 0.5) * sp * 2, y: aim.y / l + ctx.random() * sp, z: aim.z / l + (ctx.random() - 0.5) * sp * 2 };
  ctx.spawn({ tags: ["eshot"], lifetime: 5, physics: "none", feetPosition: eye, castShadow: false,
    primitive: { kind: "sphere", radius: M.size ?? 0.3 }, material: { color: M.color, emissive: M.color, emissiveIntensity: 7 },
    behavior: "scripts/enemy-shot.js", state: { vel: { x: dir.x * M.speed, y: dir.y * M.speed, z: dir.z * M.speed }, dmg: M.damage, ownerId: me.id, ownerH: E.height, dtype: M.dtype ?? "blast", color: M.color, faction: src.faction, name: M.name } });
  ctx.emit("fx", { position: eye, script: glowFx(M.color) });
}
function beam(ctx, me, E, M, dir, src) {
  const p = me.feetPosition, o = { x: p.x + dir.x * E.radius, y: p.y + E.height * 0.65, z: p.z + dir.z * E.radius }, L = M.max ?? 80, W = M.width ?? 1.6;
  const end = { x: o.x + dir.x * L, y: o.y + dir.y * L, z: o.z + dir.z * L }, mid = { x: (o.x + end.x) / 2, y: (o.y + end.y) / 2, z: (o.z + end.z) / 2 };
  ctx.spawn({ tags: ["acebeam"], lifetime: 0.45, physics: "none", castShadow: false, feetPosition: { ...mid, y: mid.y - W * 0.25 }, rotation: { lookAt: end, include: ["yaw", "pitch"] },
    primitive: { kind: "box", width: W * 0.5, height: W * 0.5, depth: L }, material: { color: M.color, emissive: M.color, emissiveIntensity: 12, transparent: true, opacity: 0.85 } });
  ctx.emit("fx", { position: o, script: glowFx(M.color) }); ctx.emit("fx", { position: end, script: BOOM });
  ctx.emit("shockwave", { position: o, speed: 20, thickness: 1, intensity: 0.5 });
  ctx.emit("screenShake", { intensity: 0.5, duration: 0.4 }, { audience: { nearby: o, radius: 60 } });
  snd(ctx, M.sound, o, 1);
  let hit = 0;
  for (const v of victims(ctx, src)) {
    const c = { x: v.feetPosition.x - o.x, y: v.feetPosition.y + 1.3 - o.y, z: v.feetPosition.z - o.z }, t = c.x * dir.x + c.y * dir.y + c.z * dir.z;
    if (t < 0 || t > L) continue;
    const off = Math.hypot(c.x - dir.x * t, c.y - dir.y * t, c.z - dir.z * t);
    if (off > W / 2 + 1.2) continue;
    strikeOn(ctx, src, v, M.damage, M.name, { knock: 6, color: M.color }); ctx.emit("fx", { position: { x: v.feetPosition.x, y: v.feetPosition.y + 1.4, z: v.feetPosition.z }, script: glowFx(M.color) }); hit++;
  }
  if (!hit) clog(ctx, `${M.name} missed`, "#aaaaaa");
}
function whip(ctx, me, E, M, tgt, d, src) {
  const p = me.feetPosition, tp = tgt.feetPosition, o = { x: p.x, y: p.y + E.height * 0.55, z: p.z }, e = { x: tp.x, y: tp.y + 1.3, z: tp.z };
  const mid = { x: (o.x + e.x) / 2, y: (o.y + e.y) / 2, z: (o.z + e.z) / 2 }, L = Math.hypot(e.x - o.x, e.y - o.y, e.z - o.z);
  ctx.spawn({ tags: ["acebeam"], lifetime: 0.35, physics: "none", castShadow: false, feetPosition: { ...mid, y: mid.y - 0.1 }, rotation: { lookAt: e, include: ["yaw", "pitch"] },
    primitive: { kind: "box", width: 0.18, height: 0.18, depth: L }, material: { color: M.color, emissive: M.color, emissiveIntensity: 10 } });
  snd(ctx, M.sound, e, 1);
  if (d > (M.max ?? 20) + 3) { clog(ctx, `${M.name} lashed the air`, "#aaaaaa"); return; }
  ctx.emit("fx", { position: e, script: glowFx(M.color) }); ctx.emit("slash", { position: e, size: 2.6, shape: "crescent" });
  strikeOn(ctx, src, tgt, M.damage, M.name, { pull: M.pull, stunMs: M.stunMs, slow: M.slow, color: M.color });
}
function slam(ctx, me, E, M, src) {
  const p = me.feetPosition;
  ctx.emit("shockwave", { position: { ...p }, speed: 28, thickness: 2.5, intensity: 0.9 });
  ctx.emit("fx", { position: { ...p }, script: glowFx(M.color) }); ctx.emit("fx", { position: { ...p }, script: POP });
  ctx.emit("screenShake", { intensity: 0.7, duration: 0.45 }, { audience: { nearby: p, radius: 50 } });
  snd(ctx, M.sound, p, 1);
  for (const v of victims(ctx, src)) { const dd = Math.hypot(v.feetPosition.x - p.x, v.feetPosition.z - p.z); if (dd <= M.radius) strikeOn(ctx, src, v, Math.round(M.damage * (1 - dd / M.radius * 0.5)), M.name, { knock: M.knock, color: M.color }); }
}
