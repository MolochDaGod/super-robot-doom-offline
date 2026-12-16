import { impact as burstArt } from "./lib/impact-budget.js";
import {sea} from "./lib/painted-stage.js";
import { rollSeat, seatStats, readSeat } from "./lib/god-seats.js";
import { borrowed, starlingTick } from './lib/borrowed-fire.js';
import { victimFace, faceSprite } from './lib/face-shell.js';
// One mech of the horde: walks at the nearest live pilot, scythes up close or fires bolts from range,
// with line of sight. Numbers in lib/data/enemies.yml. Dies in a fireball and sometimes drops a pickup.
import { raycast } from "builtin/physics";
import { canReach } from "./lib/reach.js";
import { findPath } from "builtin/nav";
import { clog } from "./lib/clog.js";
import { hurt, creditKill, meleeOnly, guarded, guardMul, parryBack, sapOut, typeMul, enemyBlend, drawMul } from "./lib/combat.js";
let ENEMIES = {}, AR = {}, READY = false; // big tables arrive just after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB)
const TABLES = Promise.all([import("./lib/data/enemies.yml").then((m) => { ENEMIES = m.default; }), import("./lib/data/arcade.yml").then((m) => { AR = m.default; })]).then(() => { READY = true; }).catch(() => {});
import RULES from "./lib/data/rules.yml";
import WARD from "./lib/data/wardens.yml"; // each planet's defence-force warden trick (creator 2026-12-08)
import WIND from "./lib/data/windup.yml"; // enemy wind-ups (creator 2026-12-03)
import DMG_ from "./lib/data/damage.yml"; // meleeOnly tuning (creator 2026-12-03)
import { sized, aced } from "./lib/sized.js";
const fin = (v) => (Number.isFinite(v) ? v : 0); // a NaN/Infinity hit lands as 0, never poisons hp (Savi 2026-12-09)
import { current } from "./lib/frames.js";
import PLAYER from "./lib/data/player.yml";
import { animate } from "builtin/tween";
export const ears = { // a squad wipe heard where the foe runs, never a remote write onto a body another machine owns (Savi 2026-11-29: the Mars rex went tagless and unkillable after one)
  takeHost(ctx, {face, name}) {
    const me=ctx.self,s=me.state;
    if (!READY || s.kind!=='facewearer' || s.dead || s.hp<=0 || !face) return;
    const mask=ctx.getObject(me.id+'/mask'); if (!mask) return;
    s.face=face;
    mask.sprite=faceSprite(face,ENEMIES,ENEMIES.facewearer);
    mask.visible=!s.unmasked;
    resetFace(ctx,me,s);
    clog(ctx, `SIGNAL LOST · ${name} · crew consumed. Its weapons are still online.`, '#ff82c5');
  },
  wipeHome: (ctx, w) => { const s = ctx.self.state; if (w.heal && s.maxHp && !s.boss) s.hp = s.maxHp; s.homeUntil = w.until; },
};
import { BOOM, BIGBOOM, POP, BURN } from "./lib/fxprogs.js";
import { ace, shieldBlock } from "./lib/ace.js"; // T.h.R.E.A.T. ACES' move sets (creator 2026-11-26)
import { rotate } from "builtin/vec3";
import { godSig } from "./lib/godsig.js"; // each god's myth move (creator 2026-12-08)
// steel shot: a smoke line behind a shell, a flash and a gout of cordite at the muzzle
const SHELL_TRAIL = `fx
pop smoke rate=?mobile:20|40 life=.4..0.8 v=sdir()*.4 size=.2..0.35 acc=buoy(.2)+drag(2) col=<.45,.42,.4> a=0>.3:.35>.6:.15>0 sz=$size*%r|0.4*3*(.6>1.8) r=sprite(smoke-puff,alpha)`;
const SHOT_SHAPES = {edge:[3,.21,1], arrow:[.42,.42,5],beam:[.7,.7,2.5],comet:[1.5,1.5,2],ring:[1,1,1]};
const STARFLASH = `fx
pop twinkle burst=1 life=.09 sz=.8>.1 col=hdr(1.2,4,5) a=1>0 r=sprite(soft-disc,add)`;
const MUZZLE = `fx
pop flash burst=1 life=.08 size=1 sz=%r|0.4*6 col=hdr(5,3,1.2) a=1>0 r=sprite(soft-disc,add)
pop smoke burst=8..12 life=.6..1.1 v=sdir()*(1..2.5) size=.3..0.5 acc=buoy(.4)+drag(2.4) col=<.4,.38,.35> a=0>.4:.35>.7:.15>0 sz=$size*%r|0.4*4*(.6>2) r=sprite(smoke-puff,alpha)`;

const PEEL = `fx
pop scraps burst=18 life=.8..1.4 v=sdir()*(4..8)+up(2) size=.25..0.5 acc=grav()*.8+drag(1) col=<.92,.92,.95> a=1>.7:1>0 sz=$size rot=$age*6 floor=stick r=sprite(soft-disc,alpha)
pop gore burst=22 life=.5..1 v=sdir()*(3..6) size=.15..0.3 acc=grav()+drag(1.2) col=<.45,.18,.3> a=1>0 sz=$size floor=stick r=sprite(soft-disc,alpha)`;

const JETPUFF = `fx
pop flame burst=10 on=disc(.5) life=.25..0.4 v=<0,-1,0>*(4..7)+sdir()*1 size=.4..0.7 sz=$size*(1>.2) col=hdr(1.5,2.6,5)>hdr(.4,.8,2) a=1>0 r=sprite(soft-disc,add)
pop dust burst=14 on=disc(.8) life=.6..1.1 v=sdir()*(2..4)+up(.5) size=.5..0.9 acc=drag(2)+buoy(.2) col=<.55,.5,.42> a=0>.35:.3>.7:.15>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,alpha)`;

// story mode's voyage boost (creator 2026-11-27): damage on every attack, and the foe's own style (speed, rate of fire, blast)
const BCACHE = new Map();
// melee-only foes come in hungrier: a touch faster, swings a touch sooner, same tactics (creator 2026-12-03)
const MCACHE = new Map();
function mBeef(E) { if (!meleeOnly(E)) return E; let M = MCACHE.get(E); if (M) return M; const B = DMG_.meleeOnly ?? {};
  M = { ...E, speed: (E.speed ?? 0) * (B.speed ?? 1.1), cooldownMs: Math.round((E.cooldownMs ?? 2000) / (B.rate ?? 1.15)) }; if (MCACHE.size > 400) MCACHE.clear(); MCACHE.set(E, M); return M; }
function boosted(E, B) { if (!B || !E) return E; const key = E.name + E.height + JSON.stringify(B); let S = BCACHE.get(key); if (S) return S;
  const m = B.dmg ?? 1, sc = (a) => (a && a.damage ? { ...a, damage: Math.round(a.damage * m) } : a);
  S = { ...E, damage: Math.round((E.damage ?? 0) * m), blast: Math.round((E.blast ?? 0) * m), close: sc(E.close), pounce: sc(E.pounce), spit: sc(E.spit), tangle: sc(E.tangle),
    speed: (E.speed ?? 0) * (B.spd ?? 1), cooldownMs: Math.round((E.cooldownMs ?? 2000) / (B.rof ?? 1)), blastRadius: (E.blastRadius ?? 0) * (B.blast ?? 1), name: B.tag ? `${B.tag} ${E.name}` : E.name };
  if (BCACHE.size > 400) BCACHE.clear(); BCACHE.set(key, S); return S; }
// pirate junkers (creator 2026-11-30): any faction's mech at its core numbers, no special moves or transformations, scrap-welded
const JUNK_KEEP = ["name", "lore", "hp", "speed", "height", "width", "radius", "hover", "attack", "weapon", "damage", "range", "keep", "cooldownMs", "shotSpeed", "shotSize", "shotColor", "reach", "score", "blast", "blastRadius", "sprite", "views", "aceColor"];
const JCACHE = new Map();
function junked(E) { if (!E) return E; let J = JCACHE.get(E); if (J) return J; J = {}; for (const k of JUNK_KEEP) if (E[k] !== undefined) J[k] = E[k]; J.name = `JUNK ${E.name ?? "MECH"}`; J.attack = J.attack === "ranged" || J.attack === "melee" ? J.attack : (J.range ? "ranged" : "melee"); if (J.attack === "melee") J.reach ??= Math.max(4, (E.radius ?? 1) * 3); J.damage ??= 500; if (JCACHE.size > 300) JCACHE.clear(); JCACHE.set(E, J); return J; }
// Savi 2026-12-03, lightweight pass: a mech's resolved numbers (size, ace, junk, weak, boost, melee beef) are worked out once per combination, not every tick
const RCACHE = new Map();
function statsOf(s) { const rank=s.godSeat?.active ? s.godSeat.rank : 0, B = s.boost, k = `${rank}|${s.kind}|${s.size ?? ""}|${s.ace ?? ""}|${s.junk ? 1 : 0}|${s.weak ?? ""}|${B ? JSON.stringify(B) : ""}|${s.wm ?? ""}`; let E = RCACHE.get(k); if (E) return E;
  const E0 = (s.junk ? junked : (x) => x)(aced(sized(ENEMIES[s.kind], s.size), s.ace)); E = mBeef(boosted(s.weak ? { ...E0, damage: Math.round((E0.damage ?? 0) * s.weak), blast: Math.round((E0.blast ?? 0) * s.weak) } : E0, s.boost)); // a weaker capital ship's crew hits softer (creator 2026-11-27: Mars and Uranus)
  if (rank) E=seatStats(E,s.kind,rank);
  if (E && s.wm) E = wardenMul(E, s.wm);
  if (E) { if (RCACHE.size > 600) RCACHE.clear(); RCACHE.set(k, E); } return E; }
// Savi 2026-12-03, lightweight pass: a mech standing its ground with nothing to decide rests between looks; a hit, a provoke or any write from outside wakes it at once
// GOD FLIGHT (creator 2026-12-11: "God Mechs should be able to fly too and not just fall off the stage"): a god reads the floor under it, rises to a pilot above it,
// and off any edge holds its height and flies back over the last ground it stood on. Numbers my picks: GODFLY in lib/data/rules.yml if set.
const GF = { lift: 1.2, climb: 4, maxUp: 16, maxDown: 10, scanMs: 250, edgePull: 1.1 };
function isGod(s) { return /^god_/.test(s.kind ?? ""); }
function godVy(ctx, me, s, E, now, tgt, dt) { const ss = me.session, p = me.feetPosition;
  // Check a sudden displacement immediately. Recheck before descending at a new X/Z.
  const moved = !ss.gOff && ss.gLast ? Math.hypot(p.x - ss.gLast.x, p.z - ss.gLast.z) : 0;
  if (now >= (ss.gScan ?? 0) || moved > 3 || (moved > 0 && p.y > ss.gFloor + GF.lift && !(tgt?.feetPosition?.y >= p.y))) {
    ss.gScan = now + GF.scanMs;
    const h = raycast(ctx, { x: p.x, y: p.y + Math.min(6, (E.height ?? 8) * 0.3), z: p.z }, { x: 0, y: -1, z: 0 }, { distance: Math.max(80, p.y - (ss.gLast?.y ?? 0) + 10), ignoreEntities: [me.id], physicsOnly: true, bodies: "static" });
    if (h) { ss.gFloor = h.position.y; ss.gOff = false; ss.gLast = { x: p.x, y: h.position.y, z: p.z }; } else { ss.gOff = true; ss.gFloor = ss.gLast?.y ?? ss.gFloor ?? p.y; } }
  let want = (ss.gFloor ?? p.y) + (ss.gOff ? GF.climb : GF.lift);
  if (tgt?.feetPosition && tgt.feetPosition.y > want + 3) want = tgt.feetPosition.y + 1; // a pilot in the air: the god flies up to meet them
  const air = want - (ss.gFloor ?? p.y) > 3 || ss.gOff;
  if (air && now >= (ss.gPuff ?? 0)) { ss.gPuff = now + 600; ctx.emit("fx", { position: { ...p }, script: JETPUFF }); }
  const vy = Math.max(-GF.maxDown, Math.min(GF.maxUp, (want - p.y) * 2.2));
  if (!ss.gOff || s.surrendered) return vy;
  // Recovery owns the whole movement tick, ahead of idle, shove, wind-up and charge.
  // Home survives a session handoff. Brake near the mark; never descend over empty space.
  const L = ss.gLast ?? s.home ?? p, dx = L.x - p.x, dz = L.z - p.z;
  const scale = Math.min(1 / Math.max(dt, 0.001), E.speed * GF.edgePull / (Math.hypot(dx, dz) || 1));
  me.velocity = { x: dx * scale, y: Math.max(0, vy), z: dz * scale };
  return null;
}
function standAside(ctx, me, s, E, now, dt) {
  const vy = isGod(s) ? godVy(ctx, me, s, E, now, null, dt) : E.hover ? 0 : me.velocity.y + ctx.place.gravity.y * dt;
  if (vy === null) return;
  me.velocity = { x: 0, y: vy, z: 0 };
  rest(ctx, me, s, E, now, 1, true);
}
function rest(ctx, me, s, E, now, sec, hoverOk) { if ((isGod(s) && Math.abs(me.velocity.y) > 0.01) || sec < 0.1 || s.acid || E.frontGuard || (E.astralGhost && s.anchor) || (E.unseen && now < (s.revealUntil ?? 0))) return; if (E.hover ? !hoverOk : me.grounded !== true) return; ctx.sleep(sec); }
// One boundary, measured to the current target, independent of HP. The flash has a
// refractory period so orbiting right on the seam doesn't shake everyone every tick.
function switchFace(ctx,me,s,E,tgt,p,now,dx,dz,nx,nz,vy,slow) {
  const ss=me.session, q=E.disguise, L=q.leap;
  const d=Math.hypot(dx,dz,tgt.feetPosition.y-p.y);
  if (d > q.range) {
    if (s.unmasked) {
      s.unmasked=false; resetFace(ctx,me,s);
      const mask=ctx.getObject(me.id+'/mask'), body=ctx.getObject(me.id+'/art');
      if (mask) { mask.visible=true; if(body)body.visible=false; }
      if (now >= (ss.sealFX??0)) {
        ss.sealFX=now+900;
        ctx.emit('squash',{target:me.id,axis:'y',intensity:.2,duration:.22});
        ctx.emit('playSound',{clip:'cdn/moodboard-scifi-neon/sfx-armor-shell-lock-chunk.mp3',position:{...p},volume:.55});
      }
    }
    if (!ss.borrow || ss.borrowKey !== s.face) { ss.borrowKey=s.face; ss.borrow=borrowed(E,s.face??'bluejay',ENEMIES); }
    const angle=Math.atan2(nx,nz);
    if(ss.maskH==null || Math.abs(ss.maskH-angle)>.35) {
      const params=ctx.getObject(me.id+'/mask')?.sprite?.material?.params;
      if (params) params.heading=angle;
      ss.maskH=angle;
    }
    return ss.borrow;
  }
  if (!s.unmasked) shedMask(ctx,me,s,E,p);
  if (d > E.reach && !s.windAt && now >= (ss.leapAgain??0) && canReach(ctx,p,tgt,me.id,E.height*.6)) {
    ss.leapAgain=now+L.restMs; ss.leapUntil=now+L.ms;
    ss.liftAt=now;
    ctx.emit('squash',{target:me.id,axis:'z',intensity:.35,duration:.23});
  }
  if (now < (ss.leapUntil??0) && d > E.reach) {
    const speed=L.speed*slow;
    me.velocity={x:nx*speed,z:nz*speed,y:ss.liftAt===now?L.lift:vy};
    return null;
  }
  ss.leapUntil=0;
  return E;
}
function resetFace(ctx,me,s) {
  const ss=me.session;
  if (s.windAt) { s.windAt=0;s.windK=null;ctx.emit('highlightClear',{target:me.id}); }
  ss.tapLeft=0;ss.releaseAt=0;ss.leapUntil=0;ss.maskH=null;
  // A retreat doesn't skip the last bite's recovery or interrupt chime hold.
}
function shedMask(ctx, me, s, E, p) {
      resetFace(ctx,me,s);
      s.unmasked = true; const M = ctx.getObject(me.id + "/mask"), A = ctx.getObject(me.id + "/art"); if (M) M.visible = false; if (A) A.visible = true;
      if(ctx.now() < (me.session.tearFX??0)) return;
      me.session.tearFX=ctx.now()+900;
      ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-flesh-tear-shriek.mp3", position: { ...p }, volume: 0.9 });
      ctx.emit("fx", { position: { x: p.x, y: p.y + E.height * 0.6, z: p.z }, script: PEEL });
      ctx.emit("screenShake", { intensity: 0.25, duration: 0.25 }, { audience: { nearby: p, radius: 30 } });
}
export function update(ctx, dt) {
  // No AI or movement during a full pause. A finishing hit still gets its death tick;
  // shared rooms that voted to continue are not stopped. Damage writes wake us.
  const stopped=ctx.place.timeScale===0;
  if(stopped && !(ctx.self.state.hp<=0 && !ctx.self.state.dead) && ctx.place.state.arc?.phase!=='credits') return ctx.sleep(.1);
  if (ctx.self.place === 'arcade' && ctx.place.state.arc?.phase === 'brief' && !(ctx.place.state.arc.wave>1)) return ctx.sleep(.25);
  if (!READY) return;
  if (ctx.place.state?.arc?.phase === 'credits' && !(ctx.self.state.hp <= 0 && !ctx.self.state.dead)) {
    ctx.self.velocity={x:0,y:0,z:0}; return ctx.sleep(1);
  }
  const me = ctx.self, s = me.state;
  // Stationary sentries keep collision and can be hit. Direct writes wake the
  // behavior even between census ticks. No pathing, sight or targeting in standby.
  if (s.watchPost > 0) {
    if (s.hp < s.maxHp || s.hp <= 0 || s.dead || s.lastHitBy || s.aggroOn || s.impaled || s.thrown || s.acid || s.shoveUntil || s.allyUntil || s.chimeHold || s.stunUntil || s.runTo || s.homeUntil || s.surrendered) {
      s.watchPost = -s.watchPost;
    } else {
      const v = me.velocity;
      if (!ENEMIES[s.kind]?.hover && !me.grounded) {
        me.velocity = {x:0, y:v.y + ctx.place.gravity.y * dt, z:0}; return;
      }
      if (v.x || v.y || v.z) me.velocity = {x:0,y:0,z:0};
      return ctx.sleep(1);
    }
  }
  if (isGod(s) && !s.godSeat && !s.junk && !s.undead && !s.zombie && !s.dead) s.godSeat=rollSeat(ctx,s.kind,AR.contact?.races);
  let E = statsOf(s);
  if (!E) return;
  if (E.unseen) { const lit = ctx.now() < (s.revealUntil ?? 0) || s.dead || s.hp <= 0, v = lit ? 1 : E.unseen.veil; if (me.session.veil !== v) { me.session.veil = v; const P = art(ctx); if (P) P.veil = v; } }
  if (E.astralGhost && s.anchor) { const an = ctx.getObject(s.anchor); if (!an || an.state?.dead) { s.anchor = null; const P = art(ctx); if (P) P.veil = 1; clog(ctx, "the wreck broke · ASTRAL PILOT is solid", "#9fe8ff"); } } // its tether gone, it can be hit
  if (s.dead) return burn(ctx, E);
  if (s.surrendered && s.hp > 0) { me.velocity = { x: 0, y: 0, z: 0 }; return ctx.sleep(1); } // the march-in tween alone carries a surrendered unit, never its old grudge
  if (E.frontGuard && !s.dead) shieldBlock(ctx, me, E); // TEK AXE's shield: front hits land at frontGuard (creator 2026-11-26)
  if (s.hp <= 0 && !s.risen && isWarden(s) && WARD[E.pantheon]?.kind === "abyss") return abyssRise(ctx, ctx.self, s, E, WARD[E.pantheon]); // PLUTO's ABYSS WARDEN gets back up once
  if (s.hp <= 0) {
    if (E.disguise && !s.unmasked) shedMask(ctx,me,s,E,me.feetPosition);
    return die(ctx, E);
  }
  // Released by time, not by another status overwriting stunUntil. Death still resolves above.
  if (ctx.now() < (s.chimeHold ?? 0)) {
    if (E.disguise && !s.unmasked) shedMask(ctx, me, s, E, me.feetPosition);
    me.velocity = { x:0, y:0, z:0 };
    if (!s.acid) ctx.sleep(Math.min(.25,(s.chimeHold-ctx.now())/1000));
    else acid(ctx, s, ctx.now());
    return;
  }
  if (s.impaled) return skewered(ctx, E);
  if (s.thrown) return fly(ctx, E, dt);
  const now = ctx.now(), p = me.feetPosition, g = ctx.place.gravity.y;
  { const SD = !isGod(s) && ctx.place.state.arc?.sunDeck; // the Sun: nobody stands on the sun's surface; a unit knocked down there jumps back onto the platform (creator 2026-12-04)
    if (SD && p.y < SD.y + 0.9 && !s.thrown && now > (me.session.sunHop ?? 0)) { me.session.sunHop = now + 900; const dx = SD.x - p.x, dz = SD.z - p.z, L = Math.hypot(dx, dz) || 1; me.velocity = { x: dx / L * 14, y: 13, z: dz / L * 14 }; return; }
    if (SD && p.y < SD.y + 0.9 && now < (me.session.sunHop ?? 0)) { const v = me.velocity; me.velocity = { x: v.x, y: v.y + g * dt, z: v.z }; return; } }
  if (now < (s.unshakenUntil ?? 0) && now < (s.stunUntil ?? 0)) s.stunUntil = 0;
  const slow = acid(ctx, s, now) * (now < (s.slowUntil ?? 0) ? (s.slowMul ?? 0.5) : 1); // kinami's or the wing song's slow
  if (now < (s.allyUntil ?? 0)) return turncoat(ctx, me, s, E, now, dt, slow);
  if (s.allyUntil) { s.allyUntil = null; ctx.emit("highlightClear", { target: me.id }); }
  if (s.neutral) { // a planet god's force standing aside (creator 2026-11-26): guards its room till a pilot hurts it, then it and its knot turn
    if ((s.hp ?? 0) < (s.maxHp ?? 1) && ctx.place.players.some((q) => q.id === s.lastHitBy)) {
      for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state?.godId === s.godId && o.state.neutral) { o.state.neutral = false; o.state.provoked = true; }
      s.neutral = false; s.provoked = true;
      if (s.town) { clog(ctx, s.town === "labor" ? `you hit the ${String(s.townOf).toUpperCase()} workers · their sector is coming for you` : `you struck a devotee of ${s.townOf} · the faithful are coming for you`, "#ff6a2a"); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: p, volume: 0.6 }); }
      if (ENEMIES[s.kind]?.sentinel) clog(ctx, `${String(E.name ?? "a god").split(" · ").pop()} was struck · its force turns on you`, "#ff6a2a");
    } else if (!s.ally && s.lastHitBy && s.lastHitBy !== s.grudgeOn && (s.lastHurtAt ?? -1e9) > now - 1500 && !ctx.place.players.some((q) => q.id === s.lastHitBy) && ctx.getObject(s.lastHitBy)?.tags?.includes("enemy")) { // GRUDGE (creator 2026-12-08: "when an enemy shoots a neutral unit, it should take damage and aggro"): a stray bolt or blow from another mech turns it and its knot on that mech alone; still neutral to pilots
      const by = s.lastHitBy, until = now + 20000;
      if (s.godId) for (const o of ctx.query({ tags: ["arcfoe"] })) if (o.state?.godId === s.godId && o.state.neutral) { o.state.grudgeOn = by; o.state.aggroOn = by; o.state.aggroUntil = until; }
      s.grudgeOn = by; s.aggroOn = by; s.aggroUntil = until;
      ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 6, z: p.z }, text: "PROVOKED!", color: "#ffb02a" });
    }
    if (!s.ally && !s.surrendered && !(s.grudgeOn && now < (s.aggroUntil ?? 0)) && now >= (me.session.guardScan ?? 0)) { me.session.guardScan = now + 1000; // GUARD (creator 2026-12-08: "enemies should be able to shoot each other"): a hostile mech of another side walking into its ground draws it and its knot
      const GR = AR?.gods?.guardRadius ?? 35;
      for (const o of ctx.query({ tags: ["enemy"], radius: GR, center: p })) { const os = o.state ?? {}; if (o.id === me.id || os.dead || (os.hp ?? 1) <= 0 || os.neutral || os.ally || os.edf || os.faction === "sks" || os.faction === "watch" || os.surrendered || (s.godId && os.godId === s.godId)) continue;
        const until = now + 20000; if (s.godId) for (const k of ctx.query({ tags: ["arcfoe"] })) if (k.state?.godId === s.godId && k.state.neutral) { k.state.grudgeOn = o.id; k.state.aggroOn = o.id; k.state.aggroUntil = until; }
        s.grudgeOn = o.id; s.aggroOn = o.id; s.aggroUntil = until; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 6, z: p.z }, text: "INTRUDER!", color: "#ffb02a" }); break; } }
    const gr = s.grudgeOn && now < (s.aggroUntil ?? 0) ? ctx.getObject(s.grudgeOn) : null;
    if (s.neutral && !(gr && !gr.state?.dead && (gr.state?.hp ?? 0) > 0)) { s.grudgeOn = null; if (s.aggroOn && !ctx.place.players.some((q) => q.id === s.lastHitBy)) s.aggroOn = null; return standAside(ctx, me, s, E, now, dt); }
  }
  if (!s.neutral && s.lastHitBy && s.lastHitBy !== s.aggroOn && (s.lastHurtAt ?? -1e9) > now - 1500 && !ctx.place.players.some((q) => q.id === s.lastHitBy)) { const sh = ctx.getObject(s.lastHitBy), hs = sh?.state; // INFIGHTING (creator 2026-12-08: "enemies should be able to shoot each other and then aggro at each other like DOOM"): a mech another side's mech hits turns on it for a while
    if (sh?.tags?.includes("enemy") && hs && !hs.dead && (hs.faction !== s.faction || (hs.godId ?? null) !== (s.godId ?? null))) { s.aggroOn = sh.id; s.aggroUntil = now + 10000; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 6, z: p.z }, text: "INFIGHT!", color: "#ff6a2a" }); } }
  // A live grudge already owns the target. Don't search for another just to discard it.
  const forced = s.aggroOn && now < (s.aggroUntil ?? 0) ? ctx.getObject(s.aggroOn) : null;
  let tgt = null, best = 1e9, unitTgt = false;
  if (forced && (forced.state?.hp ?? 0)>0) {
    tgt=forced; unitTgt=!!forced.state.kind;
    const fp=forced.feetPosition; best=Math.hypot(fp.x-p.x,fp.z-p.z);
  } else {
  if(s.aggroOn && now < (s.aggroUntil ?? 0)) s.aggroOn=null;
  const roster=ctx.place.players;
  if (s.faction) ({ tgt, best } = foe(ctx, me, s, now, roster)); // THE PIT's war table: a side's mech hunts anything not on its side
  else for (const pl of roster) { if (pl.state?.dead || !pl.state?.frame || HELD(ctx, pl)) continue; const d0 = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z), d = d0 * drawMul(pl.state); if (d < best) { best = d; tgt = pl; } } // low EVADE draws fire
  if (tgt && !s.faction) best = Math.hypot(tgt.feetPosition.x - p.x, tgt.feetPosition.z - p.z);
  unitTgt = !!(tgt && s.faction && !roster.some((q) => q.id === tgt.id));
  }
  let tR = unitTgt ? (sized(ENEMIES[tgt.state.kind], tgt.state.size)?.radius ?? 1) : 0;
  if (s.neutral && s.grudgeOn && tgt?.id !== s.grudgeOn) { return standAside(ctx, me, s, E, now, dt); } // a grudge hunts its shooter alone // mimi's mini mech pulled its aggro (creator 2026-11-17)
  { const vs = me.session; vs.vFar = false; // FLOORS (Savi 2026-12-07, creator hit by an unseen ace on Pluto): reach was measured flat, so a punisher on floor 4 punched a pilot 180 m below. More than 25 m up or down: it only targets you with a clear line, and never in melee
    if (tgt) { const dyT = Math.abs(tgt.feetPosition.y - p.y); if (dyT > 25) { vs.vFar = true;
      if (vs.vChkT !== tgt.id || now >= (vs.vChkAt ?? 0)) { vs.vChkT = tgt.id; vs.vChkAt = now + 600; const eye = { x: p.x, y: p.y + (E.height ?? 4) * 0.8, z: p.z }, q = { x: tgt.feetPosition.x - eye.x, y: tgt.feetPosition.y + 1.5 - eye.y, z: tgt.feetPosition.z - eye.z }, L = Math.hypot(q.x, q.y, q.z) || 1, h = raycast(ctx, eye, { x: q.x / L, y: q.y / L, z: q.z / L }, { distance: L + 1, ignoreEntities: [me.id], physicsOnly: true }); vs.vSee = !!h && h.id === tgt.id; }
      if (!vs.vSee) { tgt = null; best = 1e9; } } } }
  const vy = isGod(s) ? godVy(ctx, me, s, E, now, tgt, dt) : E.hover ? (E.hover + Math.sin(now / 600 + (s.seed ?? 0)) * 0.4 - p.y) * 2 : me.velocity.y + g * dt;
  if (vy === null) return;
  if (now < (s.shoveUntil ?? 0)) { const sv = me.velocity ?? { x: 0, z: 0 }; me.velocity = { x: sv.x * 0.96, y: vy, z: sv.z * 0.96 }; return; } // coin-pushed: it slides along the shot (creator 2026-11-21)
  if (s.evade && now < s.evade.until) { const ax = p.x - s.evade.x, az = p.z - s.evade.z, ad = Math.hypot(ax, az) || 1, ox = ax / ad, oz = az / ad; // hit by the Arcadia: break its line, sideways and away (creator 2026-11-27)
    let ux = ox * 0.6 - oz * s.evade.side, uz = oz * 0.6 + ox * s.evade.side; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul; ({ nx: ux, nz: uz } = detour(ctx, me, p, { feetPosition: { x: p.x + ux * 10, y: p.y, z: p.z + uz * 10 } }, ux, uz, now));
    me.velocity = { x: ux * E.speed * 1.2, y: vy, z: uz * E.speed * 1.2 }; return; }
  if (s.runTo) { // MARS BREAKOUT (creator #253363): a runner makes for the gate to Earth; hurt it and it turns to fight
    if ((s.hp ?? 1) < (s.maxHp ?? 0) || s.aggroOn || now < (s.stunUntil ?? 0)) s.runTo = null;
    else { const rx = s.runTo.x - p.x, rz = s.runTo.z - p.z, rd = Math.hypot(rx, rz);
      if (rd < (s.runReach ?? 9)) { s.runTo = null; s.escaped = true; ctx.place.state.marsRun = (ctx.place.state.marsRun ?? 0) + 1; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 7, z: p.z }, text: "SLIPPED THROUGH · EARTHBOUND", color: "#ff5a3a" }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-missile-launch-whoosh-short.mp3", position: p, volume: 0.9, maxDistance: 300 }); ctx.emit("fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: "fx\npop flash burst=1 life=.35 col=hdr(4,2,.8) a=1>0 sz=6>14 r=sprite(soft-disc,add)\npop trail burst=24 life=.6..1 v=up(18..30)+sdir()*2 size=.3..0.6 acc=drag(1) col=hdr(3,1.2,.3)>hdr(.8,.3,.1) a=1>0 sz=$size r=sprite(ember,add,velocity,.05)" }); vanish(ctx); return; }
      let ux = rx / rd, uz = rz / rd; ({ nx: ux, nz: uz } = detour(ctx, me, p, { feetPosition: { x: s.runTo.x, y: p.y, z: s.runTo.z } }, ux, uz, now)); look(ctx, Math.atan2(ux, uz));
      me.velocity = { x: ux * E.speed * 1.25, y: vy, z: uz * E.speed * 1.25 }; return; } }
  if (s.home && now < (s.homeUntil ?? 0)) { // after a squad wipe: back to its post, round the walls (creator 2026-11-26)
    const hx = s.home.x - p.x, hz = s.home.z - p.z, hd = Math.hypot(hx, hz);
    if (hd < 3) { s.homeUntil = 0; me.velocity = { x: 0, y: vy, z: 0 }; return; }
    let ux = hx / hd, uz = hz / hd; ({ nx: ux, nz: uz } = detour(ctx, me, p, { feetPosition: { x: s.home.x, y: p.y, z: s.home.z } }, ux, uz, now)); look(ctx, Math.atan2(ux, uz));
    me.velocity = { x: ux * E.speed, y: vy, z: uz * E.speed }; return; }
  // Wingmates steer to the moving hull rather than chasing their mark off the route.
  // They can fire normally while flying. Once the ship docks they rejoin the pilots.
  const escort = s.escortShip && now >= (s.stunUntil??0) ? ctx.getObject(s.escortShip) : null;
  let wingV=null;
  if (escort && escort.state.hp>0) {
    const q=escort.feetPosition, F=AR.command.formation, K=ctx.place.state.arc?.cmd;
    const next=K?.route!=null?K.routes[K.route].rooms[K.seg+1]:null;
    const b=next!=null?ctx.place.state.arc.rooms[next]:null;
    const dx=b?b.x-q.x:0,dz=b?b.z-q.z:-1,L=Math.hypot(dx,dz)||1;
    const side=s.flank*F.flank, x=q.x-dz/L*side-p.x,z=q.z+dx/L*side-p.z;
    const k=Math.min(F.gain,F.catchup/(Math.hypot(x,z)||1))*slow;
    const climb=Math.hypot(x,z)>F.flank*1.4 ? F.flank : F.altitude;
    wingV={x:x*k,y:(q.y+climb+Math.sin(now/600+s.seed)-p.y)*2,z:z*k};
    if (!tgt) { look(ctx,Math.atan2(dx,dz)); me.velocity=wingV; return; }
  }
  if (!tgt && s.ally && s.faction === "sks" && now >= (s.stunUntil ?? 0)) { // nothing in reach: an ally keeps up with its squad, never left behind on a cleared field (Savi 2026-11-29, tester: allies stood 360 m back)
    let lp = null, ld = 1e9; for (const pl of ctx.place.players) { if (pl.state?.dead || !pl.state?.frame || HELD(ctx, pl)) continue; const d0 = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z); if (d0 < ld) { ld = d0; lp = pl; } }
    if (lp && ld > 16) { let ux = (lp.feetPosition.x - p.x) / ld, uz = (lp.feetPosition.z - p.z) / ld; ({ nx: ux, nz: uz } = detour(ctx, me, p, lp, ux, uz, now)); look(ctx, Math.atan2(ux, uz)); const sp = E.speed * (ld > 60 ? 1.6 : 1); me.velocity = { x: ux * sp, y: vy, z: uz * sp }; return; } }
  if (!tgt || now < (s.stunUntil ?? 0)) { me.velocity = { x: 0, y: vy, z: 0 }; if (!tgt && now >= (s.stunUntil ?? 0)) rest(ctx, me, s, E, now, 0.25); return; } // staggered by a tower shield: frozen
  const dx = tgt.feetPosition.x - p.x, dz = tgt.feetPosition.z - p.z, d = best || 1;
  let nx = dx / d, nz = dz / d;
  look(ctx, Math.atan2(nx, nz));
  const hold = s.edf || (s.ally && E.attack !== "melee"); // EDF and gun-built allies keep their range (creator 2026-11-26: no rushing unless a melee build)
  const edfFin = hold && unitTgt && (tgt.state?.hp ?? 1) / (tgt.state?.maxHp ?? 1) < 0.2; // EDF (creator 2026-11-26): only a wreck about to fall is worth closing on
  estep(ctx, me, s, E, now);
  if (!hold || edfFin) ejoust(ctx, me, E, now);
  if (E.disguise) {
    E=switchFace(ctx,me,s,E,tgt,p,now,dx,dz,nx,nz,vy,slow);
    if (!E) return;
  }
  // Ashim have no native guard. In the Pit, wake on damage or proximity like the other escorts.
  if (!s.provoked && !E.guard && isWarden(s)) {
    const wake=WARD[E.pantheon]?.wake;
    if (wake && (d<wake || s.hp<s.maxHp)) s.provoked=true; // retain normal pursuit before the hearth wakes
  }
  if (E.guard && !s.provoked) { // a moon digger (Savi 2026-11-21): keeps to its work till you come close or hurt it
    if (d < E.guard || (s.hp ?? 0) < (s.maxHp ?? 1)) { s.provoked = true;
      if (E.sentinel) { if (E.pantheon) for (const o of ctx.query({ tags: ["enemy"], radius: 45 })) if (ENEMIES[o.state.kind]?.pantheon === E.pantheon && !o.state.provoked) o.state.provoked = true; // one wakes, its whole pantheon wakes
        clog(ctx, `${E.name} is roused`, "#ffd04a"); ctx.emit("screenShake", { intensity: 0.35, duration: 0.4 }, { audience: { nearby: p, radius: 60 } }); ctx.emit("shockwave", { position: { ...p }, speed: 30, thickness: 2, intensity: 0.6 }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { ...p }, volume: 0.5 }); }
      else ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-creature-low-growl.mp3", position: { ...p }, volume: 0.8 }); }
    else { me.velocity = { x: 0, y: vy, z: 0 }; return rest(ctx, me, s, E, now, Math.min(1, (d - E.guard) / 120)); } // the nearer its mark, the shorter the nap
  }
  if (s.godSeat?.active && !s.godSeat.secret && !s.seatRead && !unitTgt && d<=(E.range??E.reach??0)+E.radius) {
    s.seatRead=true;
    clog(ctx, `${E.name.split(' · ').pop()} · ${readSeat(s.kind,s.godSeat)}`, '#ffd84a');
  }
  if (E.flood && s.provoked && !s.shadow && !s.ally && now >= (me.session.floodAt ?? 0)) { me.session.floodAt = now + 1000; tideFlood(ctx, me, E, now); } // TIDE WARDEN angered: the field floods (creator 2026-12-08)
  if (s.provoked && !s.shadow && !s.ally && isWarden(s) && WARD[E.pantheon] && warden(ctx, me, s, E, WARD[E.pantheon], tgt, unitTgt, d, nx, nz, now, vy)) return; // each planet's warden trick (creator 2026-12-08)
  if (E.orbit) { // a tear-drop scout (Savi 2026-11-21): circles the fight watching, never shoots, slips away if left alone
    const O = E.orbit; s.bornAt ??= now;
    if (now - s.bornAt > O.leaveMs && now - (s.lastHurtAt ?? 0) > O.leaveMs * 0.5) { s.leaving = true; }
    if (s.leaving) { me.velocity = { x: 0, y: O.climb, z: 0 }; if (p.y > O.gone) vanish(ctx); return; }
    const ang = Math.atan2(p.x - tgt.feetPosition.x, p.z - tgt.feetPosition.z) + O.spin * dt, rr = O.radius;
    const gx = tgt.feetPosition.x + Math.sin(ang) * rr, gz = tgt.feetPosition.z + Math.cos(ang) * rr;
    me.velocity = { x: (gx - p.x) * 2, y: vy, z: (gz - p.z) * 2 }; return;
  }
  if (E.dive && dive(ctx, me, s, E, tgt, d, now)) return;
  if (E.pounce && reaper(ctx, me, s, E, tgt, d, nx, nz, now, vy)) return; // the reaper's move set: pounce, tangle, spit
  const aceR = (E.moves || E.saber) && !s.impaled && !me.session.vFar ? ace(ctx, me, s, E, tgt, d, nx, nz, now, vy, tR) : false; // an ace's signature move or saber mode owns this tick; a dash ("move") still lets its gun fire
  if (aceR === true) return;
  const KEEP = E.snipe && s.provoked ? E.snipe.keep : E.keep; // an angered tide warden backs off to sniping range
  let fwd = E.attack === "melee" ? (d > E.reach * 0.7 ? 1 : 0) : (d > KEEP ? 1 : d < KEEP * 0.6 ? -0.6 : 0);
  if (s.edf && !edfFin) fwd = d < 18 ? -1.3 : d < 24 ? -0.6 : d > 34 ? 1 : 0;
  else if (hold && !edfFin) { const hi = Math.min(34, (E.range ?? 40) * 0.8), lo = Math.min(24, hi * 0.7); fwd = d < lo * 0.75 ? -1.3 : d < lo ? -0.6 : d > hi ? 1 : 0; } // a gun ally: inside its band backs off, outside closes // EDF keep their distance (creator 2026-11-26): hang 24-34 m off, back up hard inside 18 m
  let strafe = E.attack === "ranged" ? Math.sin(now / 1400 + (s.seed ?? 0) * 3) * 0.7 : 0;
  if (s.shadow) { const K = s.shadow; // the creator's shadow wingmate: their range, their strafe, their dodges (creator 2026-12-04)
    fwd = d > K.keep * 1.25 ? 1 : d < K.keep * 0.75 ? -0.8 : 0;
    strafe = Math.sin(now / 1100 + (s.seed ?? 0) * 3) * (0.3 + K.strafe);
    if (now > (me.session.shDodge ?? 0)) { me.session.shDodge = now + K.dodgeEvery * 1000 * (0.6 + ctx.random() * 0.8); me.session.shBurst = now + 350; me.session.shSide = ctx.random() < 0.5 ? -1 : 1; }
    if (now < (me.session.shBurst ?? 0)) strafe = me.session.shSide * 2.6; }
  if (E.borrowed) { fwd=.83; strafe=0; } // a stolen shell advances until it can leap
  let vy2 = s.edf && !edfFin ? ((E.hover ?? 0) + 7 + Math.sin(now / 900 + (s.seed ?? 0)) * 1.2 - p.y) * 2 : vy; // EDF fly: up on their jets, 7 m over the fight
  if (E.walker) { // a walker (creator 2026-11-21: like zakus): on its feet, a jet hop only when it must, stuck on a wall or a pilot well above
    const ss = me.session, W = E.walker, moving = Math.abs(fwd) + Math.abs(strafe) > 0.2, sp = Math.hypot(me.velocity?.x ?? 0, me.velocity?.z ?? 0);
    if (moving && me.grounded && sp < E.speed * 0.25) ss.stuckAt ??= now; else if (sp > E.speed * 0.5 || !moving) ss.stuckAt = null;
    const high = (tgt.feetPosition.y - p.y) > W.climb && d < E.range;
    if (me.grounded && now > (ss.jetUntil ?? 0) + W.restMs && ((ss.stuckAt && now - ss.stuckAt > W.stuckMs) || high)) {
      ss.jetUntil = now + W.jetMs; ss.stuckAt = null;
      ctx.emit("fx", { position: { ...p }, script: JETPUFF });
      ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3", position: { ...p }, volume: 0.6, pitch: 0.8 });
    }
    if (now < (ss.jetUntil ?? 0)) { vy2 = W.lift; fwd = Math.max(fwd, 0.8); }
  }
  if (!wingV && fwd > 0 && d > Math.min(12, (E.reach ?? 4) + 3)) ({ nx, nz } = detour(ctx, me, p, tgt, nx, nz, now)); // walled off from its target: walk the way round, not into the wall (Savi 2026-11-23)
  if (aceR !== "move") me.velocity = wingV ?? { x: (nx * fwd - nz * strafe) * E.speed * slow, y: vy2, z: (nz * fwd + nx * strafe) * E.speed * slow };
  if (E.sig && !me.session.vFar && godSig(ctx, me, s, E, tgt, d, nx, nz, now)) return; // GOD SIGNATURES: smite, nova, charge, volley (lib/godsig.js)
  if (E.tesla && now < (s.arcUntil ?? 0)) { if (d <= E.tesla.range + tR && now >= (s.arcTick ?? 0)) { s.arcTick = now + E.tesla.tickMs; teslaArc(ctx, me, E, tgt, unitTgt, d, nx, nz); } if (now >= s.arcUntil) s.nextAtk = now + E.cooldownMs; return; } // STORM WARDEN's tesla channel runs on its own clock once wound up (creator 2026-12-08)
  const WU = !s.ally && !s.edf && !(E.snipe && s.provoked) ? windOf(E) : 0; // an angered tide warden's tell is its own lock line (below), and the 50 m wind-up gate would never let a 190 m snipe start // hostile foes wind up before every plain attack (creator 2026-12-03)
  if (E.starling && (now+.01 < (me.session.pulseAt??0) || (d>E.starling.near && now<(me.session.releaseAt??0)))) return;
  if (!s.windAt && now < (s.nextAtk ?? 0) - WU * (WIND.early ?? 0.6)) return;
  if (WU) {
    const closeR = !!E.close && d <= E.close.reach + E.radius + tR, mel = E.attack === "melee";
    if (!s.windAt) {
      if (mel ? d > E.reach + tR + 2.5 : !(closeR || d <= E.range)) return;
      if (!myTurn(ctx, tgt, now)) return; // another foe is mid-swing on this pilot
      s.windAt = now + WU; s.windK = mel || closeR ? "melee" : "ranged";
      windTell(ctx, me, E, WU, s.windK); return;
    }
    if (now < s.windAt) { if (s.windK === "melee") { const c = WIND.creep ?? 0.35; me.velocity = { x: me.velocity.x * c, y: me.velocity.y, z: me.velocity.z * c }; } else me.velocity = { x: 0, y: me.velocity.y, z: 0 }; return; }
    const k = s.windK; s.windAt = 0; s.windK = null;
    windRelease(ctx, me, E, k, nx, nz);
    if (mel && d > E.reach + tR) { s.nextAtk = now + E.cooldownMs * 0.5; ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-blade-whoosh-miss.mp3", position: { ...p }, volume: 0.7 }); return; } // stepped out of reach during the tell: a whiff
  }
  if (E.attack === "melee") {
    if (d > E.reach + tR || me.session.vFar || !canReach(ctx, me.feetPosition, tgt, me.id, (E.height ?? 4) * 0.7)) return;
    s.nextAtk = now + E.cooldownMs;
    if (unitTgt) return mechHit(ctx, me, tgt, E.damage, E.weapon ?? E.name, nx, nz, 0);
    tgt.state.hp -= fin(Math.round(E.damage * sapOut(ctx, me.state) * guardMul(tgt.state, tgt, me.feetPosition, false, undefined, E.height, "melee"))); tgt.state.hitBy = me.id; tgt.state.hitAt = ctx.now(); tgt.state.hitKind = E.name ?? me.state.kind; // every hit names its striker (Savi 2026-12-07) // tower shield (slot 4) halves it
    parryBack(ctx, tgt, me, E.damage, "slash");
    if (guarded(tgt.state, tgt, me.feetPosition)) stagger(ctx, me, tgt.feetPosition, tgt.id);
    godWeapon(ctx, me, E, tgt.feetPosition, false);
    const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.4, z: tgt.feetPosition.z };
    ctx.emit("slash", { position: at, size: 2.4, shape: "crescent" });
    const taken = Math.round(E.damage * sapOut(ctx, me.state) * guardMul(tgt.state, tgt, me.feetPosition, false, undefined, E.height, "melee"));
    ctx.emit("damageNumber", { position: at, value: taken, color: "#ff5040" });
    clog(ctx, `${E.name} slashed you${taken < E.damage ? " (shield halved it)" : ""}`, "#ff5040", tgt.id, `slash:${me.id}`, taken);
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: at });
    ctx.emit("cameraPunch", { direction: { x: -nx, y: 0, z: -nz }, intensity: 0.8 }, { audience: { player: tgt.id } });
    ctx.emit("screenFlash", { color: "#ff2010", duration: 0.15, intensity: 0.35 }, { audience: { player: tgt.id } });
    return;
  }
  if (unitTgt && E.close && d <= E.close.reach + E.radius + tR) { s.nextAtk = now + E.close.cooldownMs; return mechHit(ctx, me, tgt, E.close.damage, E.close.name, nx, nz, E.close.knock, E.close.sound); }
  if (E.close && d <= E.close.reach + E.radius) return closeHit(ctx, me, s, E, tgt, nx, nz, now); // a ranged mech caught up close kicks or punches
  const SN = E.snipe && s.provoked ? E.snipe : null; // TIDE WARDEN angered: a sniper at the radar's edge (creator 2026-12-08)
  if (d > (SN?.range ?? E.range)) return;
  if (E.tesla) { if (d > E.tesla.range + tR) return; s.arcUntil = now + E.tesla.channelMs; s.arcTick = now; s.nextAtk = s.arcUntil; ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-tesla-coil-charge-crackle.mp3", position: { ...p }, volume: 1 }); return; }
  const eye = { x: p.x + nx * (E.radius + 0.6), y: p.y + E.height * 0.7, z: p.z + nz * (E.radius + 0.6) };
  const aim = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + (unitTgt ? (sized(ENEMIES[tgt.state.kind], tgt.state.size)?.height ?? 3) * 0.5 : 1.3), z: tgt.feetPosition.z };
  const v = { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z }, l = Math.hypot(v.x, v.y, v.z);
  const dir = { x: v.x / l, y: v.y / l, z: v.z / l };
  const los = raycast(ctx, eye, dir, { distance: l + 1, ignoreEntities: [me.id], physicsOnly: true });
  if (E.starling) starlingTick(ctx,me,E,d,now,tgt.id,los?.id===tgt.id);
  else s.nextAtk = now + (los && los.id === tgt.id ? (SN?.cooldownMs ?? E.cooldownMs) : 500);
  if (!los || los.id !== tgt.id) { if (SN) me.session.snipeAt = 0; return; }
  if (SN && SN.telegraphMs) { // the sniper's tell (creator #229799: "forcing you to fly dodge the shot constantly"): a thin lock line and a glint, then the round
    const t0 = me.session.snipeAt ?? 0;
    if (!(t0 && now >= t0 && now - t0 < 1500)) {
      me.session.snipeAt = now + SN.telegraphMs; s.nextAtk = me.session.snipeAt;
      me.session.snipeAim = { ...aim }; // the round flies down the line the pilot was warned of (creator #229799: fly-dodge the shot)
      const mid = { x: (eye.x + aim.x) / 2, y: (eye.y + aim.y) / 2, z: (eye.z + aim.z) / 2 };
      ctx.spawn({ tags: ["snipeline"], lifetime: SN.telegraphMs / 1000, physics: "none", castShadow: false, feetPosition: mid, pivot: "center", rotation: { lookAt: aim, include: ["yaw", "pitch"] }, scale: { x: 1, y: 1, z: l },
        primitive: { kind: "box", width: 0.07, height: 0.07, depth: 1 }, material: { color: SN.color, emissive: SN.color, emissiveIntensity: 9, transparent: true, opacity: 0.7 } });
      ctx.emit("fx", { position: eye, script: SNIPE_GLINT, params: { s: SN.telegraphMs / 1000 } });
      if (!unitTgt) { ctx.emit("damageNumber", { position: { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 4, z: tgt.feetPosition.z }, text: "LOCKED · MOVE", color: SN.color, size: 1.1 }, { audience: { player: tgt.id } });
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-sniper-lock-on-beep.mp3", position: { ...tgt.feetPosition }, volume: 0.6 }, { audience: { player: tgt.id } }); }
      return;
    }
    me.session.snipeAt = 0;
    const la = me.session.snipeAim; if (la) { const lv = { x: la.x - eye.x, y: la.y - eye.y, z: la.z - eye.z }, ll = Math.hypot(lv.x, lv.y, lv.z) || 1; dir.x = lv.x / ll; dir.y = lv.y / ll; dir.z = lv.z / ll; aim.x = la.x; aim.y = la.y; aim.z = la.z; me.session.snipeAim = null; }
  }
  if (E.starling) ctx.emit('fx',{position:eye,script:STARFLASH});
  if (E.echo) ctx.emit('slash',{position:eye,size:1.8,shape:'crescent'});
  godWeapon(ctx, me, E, tgt.feetPosition, true);
  if (E.starSpray && ((s.sprayN = (s.sprayN ?? 0) + 1) % (E.starSpray.every ?? 3) === 0)) return starSpray(ctx, me, s, E, eye, dir);
  const r = E.shotSize ?? 0.4, metal = ctx.random() < (E.slug ?? 0), shell = metal && E.height > 6; // steel: a grunt's slug or a beast's cannon shell, a coin can push on it (creator 2026-11-21)
  if (metal) {
    const sr = shell ? r * 1.6 : r * 0.7;
    ctx.spawn({ tags: ["eshot", "slug"], lifetime: 5, physics: "none", feetPosition: eye, castShadow: false, scale: { x: 1, y: 1, z: shell ? 2.4 : 2.8 },
      rotation: { lookAt: aim, include: ["yaw", "pitch"] }, primitive: { kind: "sphere", radius: sr },
      material: shell ? { color: "#8a6a3a", metalness: 0.9, roughness: 0.35 } : { color: "#9aa0a8", metalness: 0.95, roughness: 0.25 },
      fx: { script: SHELL_TRAIL, params: { r: sr } },
      behavior: "scripts/enemy-shot.js", state: { vel: { x: dir.x * E.shotSpeed, y: dir.y * E.shotSpeed, z: dir.z * E.shotSpeed }, dmg: E.damage, ownerId: me.id, ownerH: E.height, dtype: "slug", color: "#ffb060", faction: s.faction ?? null, slug: shell ? "shell" : "slug", w: shell ? 15 : 2 } });
    ctx.emit("playSound", { clip: shell ? "cdn/moodboard-realistic-gritty/sfx-tank-cannon-shot-boom.mp3" : "cdn/moodboard-realistic-gritty/sfx-heavy-autocannon-slug-shot.mp3", position: eye, volume: shell ? 1 : 0.8 });
    ctx.emit("fx", { position: eye, script: MUZZLE, params: { r: sr } });
    return;
  }
  if (SN) { // the sniper's round: long, bright, fast; a moving flier slips it
    ctx.spawn({ tags: ["eshot", "snipe"], lifetime: 3, physics: "none", feetPosition: eye, castShadow: false, rotation: { lookAt: aim, include: ["yaw", "pitch"] }, scale: { x: 1, y: 1, z: 6 },
      primitive: { kind: "sphere", radius: SN.shotSize }, material: { color: SN.color, emissive: SN.color, emissiveIntensity: 14 },
      behavior: "scripts/enemy-shot.js", state: { vel: { x: dir.x * SN.shotSpeed, y: dir.y * SN.shotSpeed, z: dir.z * SN.shotSpeed }, dmg: SN.damage, ownerId: me.id, ownerH: E.height, dtype: "slug", color: SN.color, faction: s.faction ?? null, name: "TIDE SNIPE" } });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-autocannon-slug-shot.mp3", position: eye, volume: 1, pitch: 0.7, maxDistance: 260 });
    ctx.emit("fx", { position: eye, script: MUZZLE, params: { r: 1 } });
    return;
  }
  const style = E.pulseShape || (E.starling ? 'beam' : '');
  const color = E.spectrum ? ['#ff5656','#ffab26','#fff170','#77ee94','#66c7ff','#de86ff'][Math.floor(ctx.random()*6)] : E.shotColor;
  const stretch = SHOT_SHAPES[style];
  ctx.spawn({ tags: ["eshot"], lifetime: 5, physics: "none", castShadow: false, feetPosition: eye,
    ...(stretch ? {rotation:{lookAt:aim,include:['yaw','pitch']},scale:{x:stretch[0],y:stretch[1],z:stretch[2]}} : {}),
    primitive: style==='ring' ? {kind:'torus',radius:r*2,tube:r*.35} : { kind: "sphere", radius: r }, material: { color, emissive: color, emissiveIntensity: 8 },
    behavior: "scripts/enemy-shot.js", state: { vel: { x: dir.x * E.shotSpeed, y: dir.y * E.shotSpeed, z: dir.z * E.shotSpeed }, dmg: E.damage, ownerId: me.id, ownerH: E.height, dtype: E.shotType ?? "bolt", color, faction: s.faction ?? null,
      ...((E.borrowed || E.starling) ? {name:E.weapon, rescue:s.kind==='bluejay' && !!s.ally} : {}) } });
  ctx.emit("playSound", { clip: E.shotSound ?? "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3", position: eye, volume: E.starling ? .29 : .7 }); // sludge spits wet (creator 2026-11-23)
}
// OURANOS's STARFIELD SCEPTER (creator 2026-12-03): a bullet-hell fan of slow stars in staggered rings the pilot weaves through; each star that lands shoves them back
function starSpray(ctx, me, s, E, eye, dir) {
  const S = E.starSpray, base = Math.atan2(dir.x, dir.z), rings = S.rings ?? 3, n = S.count ?? 13, spread = (S.spread ?? 100) * Math.PI / 180, cols = S.colors ?? ["#fff4c0", "#9ad8ff"];
  for (let k = 0; k < rings; k++) {
    const sp = (S.speed ?? 22) * (1 + k * 0.28), off = (k % 2) * spread / (n - 1) / 2, col = cols[k % cols.length];
    for (let i = 0; i < n; i++) {
      const a = base - spread / 2 + off + spread * i / (n - 1), dy = dir.y + Math.sin(i * 1.7 + k) * 0.04;
      ctx.spawn({ tags: ["eshot", "star"], lifetime: 4, physics: "none", feetPosition: eye, castShadow: false,
        primitive: { kind: "sphere", radius: S.size ?? 0.35 }, material: { color: col, emissive: col, emissiveIntensity: 10 },
        behavior: "scripts/enemy-shot.js", state: { vel: { x: Math.sin(a) * sp, y: dy * sp, z: Math.cos(a) * sp }, dmg: S.damage ?? 90, knock: S.knock ?? 6, name: S.name ?? "starfield spray", ownerId: me.id, ownerH: E.height, dtype: "bolt", color: col, faction: s.faction ?? null } });
    }
  }
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3", position: eye, volume: 1, pitch: 1.5 });
  ctx.emit("shockwave", { position: eye, speed: 30, thickness: 1.5, intensity: 0.6 });
}
// the ranged mechs' regular melee: a kick for the fast, a punch for the top-heavy (enemies.yml close)
function closeHit(ctx, me, s, E, tgt, nx, nz, now) {
  if (!canReach(ctx, me.feetPosition, tgt, me.id, (E.height ?? 4) * 0.7)) { s.nextAtk = now + 500; return; } // no blow through a wall or floor
  const C = E.close, shield = guarded(tgt.state, tgt, me.feetPosition), taken = Math.round(C.damage * sapOut(ctx, me.state) * guardMul(tgt.state, tgt, me.feetPosition, false, undefined, E.height, "close"));
  s.nextAtk = now + C.cooldownMs;
  tgt.state.hp -= fin(taken); parryBack(ctx, tgt, me, C.damage, C.name);
  tgt.state.hitBy = me.id; tgt.state.hitAt = ctx.now();
  if (!shield && (E.zombie || /^sludge|slime|zombie/i.test(s.kind ?? ""))) { const G = ENEMIES.reaper?.tangle ?? {}; tgt.state.tangledUntil = now + (G.slowMs ?? 1500); tgt.state.tangleSlow = G.slow ?? 0.4; tgt.state.tangledBy = me.id; } // sludge, slime and zombie grabs hold you too (creator 2026-11-28): hurt the grabber to break its grip
  if (shield) stagger(ctx, me, tgt.feetPosition, tgt.id);
  else if (tgt.velocity) tgt.velocity = { x: tgt.velocity.x + nx * C.knock, y: Math.max(tgt.velocity.y, 4), z: tgt.velocity.z + nz * C.knock };
  const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.2, z: tgt.feetPosition.z };
  ctx.emit("squash", { target: me.id, axis: "z", intensity: 0.25, duration: 0.2 });
  ctx.emit("shockwave", { position: at, speed: 14, thickness: 0.6, intensity: 0.5 });
  ctx.emit("damageNumber", { position: at, value: taken, text: `${C.name} ${taken}`, color: "#ff5040" });
  clog(ctx, `${E.name} ${C.verb} you${shield ? " (shield halved it)" : ""}`, "#ff5040", tgt.id, `close:${me.id}`, taken);
  ctx.emit("playSound", { clip: C.sound, position: at });
  ctx.emit("cameraPunch", { direction: { x: nx, y: 0.2, z: nz }, intensity: 1 }, { audience: { player: tgt.id } });
  ctx.emit("screenFlash", { color: "#ff2010", duration: 0.15, intensity: 0.3 }, { audience: { player: tgt.id } });
}
// the art's view picker (scripts/mat-mech-views.js): heading when it turns past ~20°, death frame as the wreck goes
function art(ctx) { return ctx.getObject(ctx.self.id + "/art")?.sprite?.material?.params ?? null; }
function top(ctx) { return ctx.getObject(ctx.self.id + "/top")?.sprite?.material?.params ?? null; } // the flat top-down card
function look(ctx, h) { const s = ctx.self.session; if (s.h != null && Math.abs(((h - s.h + 9.42) % 6.283) - 3.14) < 0.35) return; s.h = h; const P = art(ctx); if (P) P.heading = h; const T = top(ctx); if (T) T.heading = h; }
function frame(ctx, f) { const s = ctx.self.session; if (s.f === f) return; s.f = f; const P = art(ctx); if (P) P.stage = f; const T = top(ctx); if (T) T.stage = f; }
function die(ctx, E) {
  const me = ctx.self, p = me.feetPosition, now = ctx.now();
  me.state.dead = true;
  const fallen=me.state;
  if (ctx.place.state.arcStory && !fallen.undead && !fallen.zombie && fallen.lastHitBy) {
    const hunter=ctx.getObject(fallen.lastHitBy);
    if (hunter?.state.kind==='facewearer' && !hunter.state.dead) {
      const face=victimFace(fallen,ENEMIES);
      if(face) {
        ctx.emit('takeHost',{face,name:fallen.hostFrame ?? fallen.merc ?? E.name},{to:hunter.id});
        fallen.quickBlow=true;
        ctx.emit('fx',{position:{...p,y:p.y+2},script:PEEL});
      }
    }
  }
  if (!me.state.killCredited && me.state.lastHitBy && ctx.getObject(me.state.lastHitBy)) creditKill(ctx, me.state.lastHitBy, me, E, "THE ENVIRONMENT"); /* no blow finished it (a fall, a crush, a flood, a wreck blast): the last one to hurt it gets the kill (creator 2026-12-09) */
  if (E.sludge) me.state.quickBlow = true; // sludge bursts, no wreck to burn
  if (me.state.zombie) { // the shell blows; the Andromedan sludge wearing it crawls out for one more death (creator 2026-11-23); the referee spawns it
    (ctx.place.state.sludge ??= {})[me.id] = { kind: me.state.kind, size: me.state.size ?? 1, x: p.x, z: p.z, boss: me.state.boss ?? null, faction: me.state.faction ?? "threat" };
    clog(ctx, `the ${E.name} shell splits · something is still inside`, "#7dff5a");
  }
  me.state.burnUntil = me.state.quickBlow ? now + 250 : now + (RULES.burn[0] + ctx.random() * (RULES.burn[1] - RULES.burn[0])) * 1000; // 3-5 s, rolled per wreck
  me.state.nextPop = now;
  frame(ctx, 0);
  // heading freezes here (look() stops): the death sheet shown is the side the viewer stands on
  me.velocity = { x: 0, y: 0, z: 0 };
  const c = { x: p.x, y: p.y + E.height * 0.45, z: p.z };
  burstArt(ctx, { position: c, script: BOOM }, true);
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: c, volume: 0.7 });
  ctx.emit("damageNumber", { position: { x: c.x, y: c.y + E.height * 0.5, z: c.z }, text: "CRITICAL", color: "#ff9a30" });
  clog(ctx, `${E.name} wreck going critical — get clear`, "#ff9a30");
  me.fx = { script: BURN };
  if (E.astral && (ctx.place.state.wave ?? 0) >= E.astral.fromWave && ctx.random() < E.astral.chance) { // its pilot's astral double walks out (the referee spawns it, so it outlives the wreck)
    (ctx.place.state.ghosts ??= {})[me.id] = { x: p.x, z: p.z };
    clog(ctx, `something stands up out of the ${E.name} wreck`, "#9fe8ff");
  }
  if (ctx.random() < (E.dropChance ?? RULES.dropChance)) {
    const r = ctx.random(), kind = r < 0.45 ? "repair" : r < 0.75 ? "epack" : "ammo";
    const a = ctx.random() * 6.28; // the referee spawns it (lib/drops.js), so it outlives the wreck
    (ctx.place.state.drops ??= {})[me.id] = { kind, x: p.x + Math.cos(a) * (E.blastRadius + 1), z: p.z + Math.sin(a) * (E.blastRadius + 1) };
  }
}
// the wreck shudders and pops while it burns, then goes up: pilots inside blastRadius take falloff damage
function burn(ctx, E) {
  const me = ctx.self, s = me.state, now = ctx.now(), p = me.feetPosition;
  me.velocity = { x: 0, y: E.hover ? -3 : me.velocity.y + ctx.place.gravity.y * 0.033, z: 0 };
  if (s.blown) return ctx.sleep(1); // Savi 2026-12-03, lightweight pass: blown, its vanish timer is all that is left
  if (now >= s.nextPop && now < s.burnUntil) {
    s.nextPop = now + 450 + ctx.random() * 400;
    const c = { x: p.x + (ctx.random() - 0.5) * E.width * 0.6, y: p.y + ctx.random() * E.height * 0.8, z: p.z + (ctx.random() - 0.5) * E.width * 0.6 };
    ctx.emit("fx", { position: c, script: POP });
    ctx.emit("shake", { target: me.id, intensity: 0.15, duration: 0.3 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-small-explosion-pop-crackle.mp3", position: c, volume: 0.5, pitch: 0.85 + ctx.random() * 0.3 });
    return;
  }
  if (now < s.burnUntil) { const t0 = s.burnUntil - 2700, k = (now - t0) / 2700; frame(ctx, k > 0.55 ? 2 : k > 0.15 ? 1 : 0);
    if (!E.hover && me.grounded === true) { const nxt = Math.min(s.nextPop ?? 1e18, s.burnUntil, k <= 0.15 ? t0 + 405 : 1e18, k <= 0.55 ? t0 + 1485 : 1e18); if (nxt - now > 50) ctx.sleep((nxt - now) / 1000); } // Savi 2026-12-03, lightweight pass: a wreck at rest wakes for its next pop, sheet or blast
    return; }
  s.blown = true; frame(ctx, 3);
  const c = { x: p.x, y: p.y + E.height * 0.4, z: p.z };
  ctx.emit("fx", { position: c, script: BIGBOOM });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", position: c, volume: 1, pitch: 0.8 });
  ctx.emit("shockwave", { position: c, speed: 30, thickness: 2, intensity: E.hp > 5000 ? 1 : 0.5 });
  if (E.hp > 5000) ctx.emit("slowMo", { scale: 0.35, duration: 0.6 });
  const diff = ctx.place.state.difficulty ?? RULES.difficulty;
  for (const pl of ctx.place.players) {
    const d = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z);
    if (d < E.blastRadius * 2.2) ctx.emit("screenShake", { intensity: Math.max(0.2, 1 - d / (E.blastRadius * 2.2)), duration: 0.5 }, { audience: { player: pl.id } });
    if (diff === "easy" || pl.state?.dead || d > E.blastRadius || !canReach(ctx, me.feetPosition, pl, me.id)) continue;
    const dmg = Math.round(E.blast * (1 - (d / E.blastRadius) * 0.6) * guardMul(pl.state, pl, me.feetPosition, false, undefined, E.height, "blast"));
    pl.state.hp -= fin(dmg); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); pl.state.hitKind = `${E.name ?? me.state.kind} blast`;
    ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 1.6, z: pl.feetPosition.z }, value: dmg, color: "#ff5040" });
    clog(ctx, `caught in ${E.name} wreck blast${guarded(pl.state, pl, me.feetPosition) ? " (shield halved it)" : ""}`, "#ff5040", pl.id, `blast:${ctx.self.id}`, dmg);
    ctx.emit("screenFlash", { color: "#ff8020", duration: 0.25, intensity: 0.5 }, { audience: { player: pl.id } });
  }
  // the blast takes neighbouring mechs with it: a lucky throw starts a chain
  for (const e of ctx.query({ tags: ["enemy"], radius: E.blastRadius * 1.4 })) {
    if (e.state.dead) continue;
    const d = Math.hypot(e.feetPosition.x - p.x, e.feetPosition.z - p.z);
    hurt(ctx, s.lastHitBy, e.id, Math.round(E.blast * 1.6 * (1 - (d / (E.blastRadius * 1.4)) * 0.5)), undefined, undefined, `${E.name} WRECK BLAST`);
  }
  me.fx = null;
  ctx.after(0.15, "vanish");
}
// stuck on Beetlebirdman's plasma horn: it rides the horn tip, helpless, till the pilot flicks it (creator 2026-11-18)
function skewered(ctx, E) {
  const me = ctx.self, s = me.state, h = ctx.getObject(s.impaled.by);
  if (!h || h.state?.dead || h.state?.frame !== (s.impaled.frame ?? "beetle")) { s.impaled = null; return; } // the pilot fell or swapped: it slides off
  const f = rotate(h.rotation ?? { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: 0, z: -1 }), n = Math.hypot(f.x, f.z) || 1;
  const out = (s.impaled.out ?? 2.5) + (E.radius ?? E.width ?? 1.5), hp = h.feetPosition, p = me.feetPosition;
  const cy = h.camera?.rotation?.yaw, cp = (h.camera?.rotation?.pitch ?? 0) * Math.PI / 180; // the horn tip sits at screen centre: its body is centred on the pilot's look, so the H is buried inside it (creator 2026-11-19)
  const yr = cy != null ? cy * Math.PI / 180 : null, dx = yr != null ? -Math.sin(yr) : f.x / n, dz = yr != null ? -Math.cos(yr) : f.z / n;
  const cyH = hp.y + 1.6 + Math.sin(cp) * out, hc = Math.cos(cp) * out;
  const goal = { x: hp.x + dx * hc, y: Math.max(hp.y, cyH - (E.height ?? 3) * 0.5), z: hp.z + dz * hc };
  me.velocity = { x: (goal.x - p.x) * 12, y: (goal.y - p.y) * 12, z: (goal.z - p.z) * 12 };
}
// Gate 3 threw this mech: it tumbles through the air, slams every mech it meets, and goes up on landing
function fly(ctx, E, dt) {
  const me = ctx.self, s = me.state, T = s.thrown, now = ctx.now(), p = me.feetPosition, ss = me.session;
  ss.tvy = (ss.tvy ?? T.vy) + ctx.place.gravity.y * dt;
  me.velocity = { x: T.vx, y: ss.tvy, z: T.vz };
  ss.hit ??= [];
  for (const e of ctx.query({ tags: ["enemy"], radius: (E.width ?? 3) + 1.5 })) {
    if (e.state.dead || ss.hit.includes(e.id)) continue;
    ss.hit.push(e.id);
    hurt(ctx, T.by, e.id, T.dmg, { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z }, undefined, `THROWN ${E.name}`);
    ctx.emit("fx", { position: { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z }, script: POP });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: e.feetPosition, volume: 0.9 });
    if (T.dmg > 0) { hurt(ctx, T.by, me.id, Math.round(T.dmg * (RULES.flung?.selfShare ?? 0.5)), { x: p.x, y: p.y + 2, z: p.z }, undefined, `CRASH ${E.name}`); ctx.emit("fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: POP }); } // the projectile breaks on what it hits too (creator 2026-11-26: they explode into each other)
  }
  if ((now - T.at > 350 && me.grounded) || now - T.at > (T.sky ? 5000 : 2500) || (now - T.at > 350 && p.y < 0.3)) {
    s.thrown = null; ss.tvy = undefined; ss.hit = undefined;
    if (T.knock) return; // knocked, not tossed: it lands and fights on (creator 2026-11-26)
    if (T.sky) { hurt(ctx, T.by, me.id, T.dmg, { ...p }, undefined, "SKY THROW LANDING"); ctx.emit("fx", { position: { ...p }, script: POP }); ctx.emit("screenShake", { intensity: 0.5, duration: 0.3 }, { audience: { nearby: p, radius: 40 } }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: p, volume: 1, pitch: 0.7 }); return; } // the sky throw: the ground bites it
    s.quickBlow = true;
    hurt(ctx, T.by, me.id, Math.max(1, s.hp) + T.dmg, undefined, undefined, "THROW SLAM");
  }
}
// acid hurricane: eats the hull a bite every half second and drags the legs
function acid(ctx, s, now) {
  const A = s.acid; if (!A) return 1;
  if (now > A.until) { s.acid = null; return 1; }
  const ss = ctx.self.session;
  if (now >= (ss.acidTick ?? 0)) { ss.acidTick = now + 500; hurt(ctx, A.by, ctx.self.id, Math.round(A.dps / 2), undefined, undefined, "ACID HURRICANE"); }
  return A.slow;
}
// turned by Kinami's bell: it hunts its own kind until the song wears off, and its kills are the pilot's
function turncoat(ctx, me, s, E, now, dt, slow) {
  const p = me.feetPosition, g = ctx.place.gravity.y;
  let tgt = null, best = 1e9;
  for (const e of ctx.query({ tags: ["enemy"], radius: 90 })) { if (e.state.dead || now < (e.state.allyUntil ?? 0)) continue; const d = Math.hypot(e.feetPosition.x - p.x, e.feetPosition.z - p.z); if (d < best) { best = d; tgt = e; } }
  const vy = isGod(s) ? godVy(ctx, me, s, E, now, tgt, dt) : E.hover ? (E.hover + Math.sin(now / 600 + (s.seed ?? 0)) * 0.4 - p.y) * 2 : me.velocity.y + g * dt;
  if (vy === null) return;
  if (now < (s.shoveUntil ?? 0)) { const sv = me.velocity ?? { x: 0, z: 0 }; me.velocity = { x: sv.x * 0.96, y: vy, z: sv.z * 0.96 }; return; } // coin-pushed: it slides along the shot (creator 2026-11-21)
  if (s.runTo) { // MARS BREAKOUT (creator #253363): a runner makes for the gate to Earth; hurt it and it turns to fight
    if ((s.hp ?? 1) < (s.maxHp ?? 0) || s.aggroOn || now < (s.stunUntil ?? 0)) s.runTo = null;
    else { const rx = s.runTo.x - p.x, rz = s.runTo.z - p.z, rd = Math.hypot(rx, rz);
      if (rd < (s.runReach ?? 9)) { s.runTo = null; s.escaped = true; ctx.place.state.marsRun = (ctx.place.state.marsRun ?? 0) + 1; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 7, z: p.z }, text: "SLIPPED THROUGH · EARTHBOUND", color: "#ff5a3a" }); ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-missile-launch-whoosh-short.mp3", position: p, volume: 0.9, maxDistance: 300 }); ctx.emit("fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: "fx\npop flash burst=1 life=.35 col=hdr(4,2,.8) a=1>0 sz=6>14 r=sprite(soft-disc,add)\npop trail burst=24 life=.6..1 v=up(18..30)+sdir()*2 size=.3..0.6 acc=drag(1) col=hdr(3,1.2,.3)>hdr(.8,.3,.1) a=1>0 sz=$size r=sprite(ember,add,velocity,.05)" }); vanish(ctx); return; }
      let ux = rx / rd, uz = rz / rd; ({ nx: ux, nz: uz } = detour(ctx, me, p, { feetPosition: { x: s.runTo.x, y: p.y, z: s.runTo.z } }, ux, uz, now)); look(ctx, Math.atan2(ux, uz));
      me.velocity = { x: ux * E.speed * 1.25, y: vy, z: uz * E.speed * 1.25 }; return; } }
  if (s.home && now < (s.homeUntil ?? 0)) { // after a squad wipe: back to its post, round the walls (creator 2026-11-26)
    const hx = s.home.x - p.x, hz = s.home.z - p.z, hd = Math.hypot(hx, hz);
    if (hd < 3) { s.homeUntil = 0; me.velocity = { x: 0, y: vy, z: 0 }; return; }
    let ux = hx / hd, uz = hz / hd; ({ nx: ux, nz: uz } = detour(ctx, me, p, { feetPosition: { x: s.home.x, y: p.y, z: s.home.z } }, ux, uz, now)); look(ctx, Math.atan2(ux, uz));
    me.velocity = { x: ux * E.speed, y: vy, z: uz * E.speed }; return; }
  if (!tgt || now < (s.stunUntil ?? 0)) { me.velocity = { x: 0, y: vy, z: 0 }; return; }
  const nx = (tgt.feetPosition.x - p.x) / (best || 1), nz = (tgt.feetPosition.z - p.z) / (best || 1);
  look(ctx, Math.atan2(nx, nz));
  const reach = (E.reach ?? 4) + (E.radius ?? 1) + 2, fwd = best > reach * 0.8 ? 1 : 0;
  me.velocity = { x: nx * fwd * E.speed * slow, y: vy, z: nz * fwd * E.speed * slow };
  if (best > reach || now < (s.nextAtk ?? 0)) return;
  s.nextAtk = now + (E.cooldownMs ?? 1200);
  const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.4, z: tgt.feetPosition.z };
  ctx.emit("slash", { position: at, size: 2.4, shape: "crescent", color: "#7dff9a" });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: at });
  hurt(ctx, s.allyBy ?? me.id, tgt.id, Math.round((E.damage ?? 400) * 1.5), at, undefined, `${E.name}[turncoat]`);
}
export function vanish(ctx) { ctx.destroy(ctx.self.id); }

// tower shield: any hit on a raised shield knocks the attacker back and freezes it 1.2 s (creator: no timing, the shield state alone)
export function stagger(ctx, e, from, by) {
  const p = e.feetPosition, dx = p.x - from.x, dz = p.z - from.z, l = Math.hypot(dx, dz) || 1;
  e.state.stunUntil = ctx.now() + 1200;
  e.velocity = { x: dx / l * 9, y: 3, z: dz / l * 9 };
  const at = { x: p.x, y: p.y + 2, z: p.z };
  ctx.emit("damageNumber", { position: at, text: "STAGGER", color: "#9ad8ff" });
  clog(ctx, `shield staggered ${ENEMIES[e.state.kind]?.name ?? "mech"} (1.2s)`, "#9ad8ff", by);
  ctx.emit("flash", { target: e.id, color: "#9ad8ff", duration: 0.2 });
  ctx.emit("shake", { target: e.id, intensity: 0.4, duration: 0.4 });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: at, pitch: 0.7 });
}

// ---- the reaper (creator 2026-11-16): stops, rears up, crouches, leaps at the pilot; tentacles up close; venom spit at range
const DUST = `fx
pop dust burst=26..34 on=disc(%r|3) life=.7..1.2 v=up(1..2.5)+sdir()*(2..4) size=.5..1 acc=buoy(.3)+drag(2) col=<.55,.6,.75> a=0>.4:.4>.7:.2>0 sz=$size*(.6>2) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop chips burst=14 on=disc(%r|3) life=.6..1 v=up(4..7)+sdir()*3 size=.08..0.18 acc=grav() col=<.7,.85,1> a=1 floor=bounce(.3) r=sprite(soft-disc,alpha)`;
const TENDRILS = `fx
pop tendril burst=22 on=disc(1.6) life=.9..1.4 v=up(1.5..3)+sdir()*.5 acc=vortex(7)+attract(5)+drag(1) size=.14..0.24 col=<1,.55,.6> a=1>.7:1>0 sz=$size r=sprite(soft-disc,alpha,velocity,.06)
pop slime burst=10 on=disc(.8) life=.5..0.9 v=up(.5..1.5)+sdir()*1 acc=grav()*.5 size=.2..0.35 col=<1,.68,.6> a=.9>0 sz=$size r=sprite(soft-disc,alpha)`;
const DRIP = `fx
pop drip rate=40 life=.3..0.6 v=sdir()*.3 acc=grav()*.6 size=.12..0.22 col=<1,.67,.58> a=.85>0 sz=$size r=sprite(soft-disc,alpha)`;
// foes take turns on one pilot (creator 2026-12-04: "stagger out ... so the player can notice it while keeping that speed of death attack for extreme"): a gap between attack starts on the same pilot, by difficulty, none on extreme
const TURN = new Map();
function myTurn(ctx, tgt, now) {
  if (!tgt || !String(tgt.id ?? "").startsWith("player/")) return true;
  const diff = String(ctx.place.state?.arc?.diff ?? "normal"), G = AR?.attackGap ?? {};
  const gap = diff.startsWith("xt-") || diff.includes("extreme") ? 0 : G[diff] ?? G[diff.replace(/^ace-/, "")] ?? 600;
  if (!gap) return true;
  const next = TURN.get(tgt.id) ?? 0;
  if (now < next) return false;
  TURN.set(tgt.id, now + gap); return true;
}
function pose(ctx, me, y, x, ms) { const a = ctx.getObject(me.id + "/art"); if (a) animate(ctx, a, { scale: { x, y, z: 1 } }, { duration: ms / 1000, easing: "easeOutQuad" }); }
function reaper(ctx, me, s, E, tgt, d, nx, nz, now, vy) {
  const ss = me.session, P = E.pounce, L = ss.leap, wind = P.rearMs + P.crouchMs;
  if (L) {
    const t = now - L.at;
    if (t < P.rearMs) { me.velocity = { x: 0, y: vy, z: 0 }; return true; }
    if (t < wind) { if (!L.crouch) { L.crouch = true; pose(ctx, me, 0.68, 1.18, P.crouchMs * 0.8); } me.velocity = { x: 0, y: vy, z: 0 }; return true; }
    if (!L.air) {
      L.air = true;
      const T = P.leapMs / 1000, g = ctx.place.gravity.y, p = me.feetPosition;
      let lx = tgt.feetPosition.x - p.x, lz = tgt.feetPosition.z - p.z; const ll = Math.hypot(lx, lz) || 1, go = Math.min(ll, P.range * 1.2);
      lx = lx / ll * go; lz = lz / ll * go;
      L.vx = lx / T; L.vz = lz / T;
      me.velocity = { x: L.vx, y: -g * T / 2, z: L.vz };
      pose(ctx, me, 1.18, 0.88, 160);
      ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3", position: { ...p }, pitch: 0.7, volume: 0.8 });
      return true;
    }
    me.velocity = { x: L.vx, y: vy, z: L.vz };
    if ((t > wind + 250 && me.grounded) || t > wind + P.leapMs + 600) land(ctx, me, s, E, now);
    return true;
  }
  if (now < (s.nextAtk ?? 0)) return false;
  if (!myTurn(ctx, tgt, now)) return false; // wait its turn on this pilot
  const roll = ctx.random();
  if (d <= E.reach) {
    if (roll < E.odds.pounce) return leap(ctx, me, E, now);
    if (roll < E.odds.pounce + E.odds.tangle) { tangle(ctx, me, s, E, tgt, nx, nz, now); return true; }
    return false; // the regular slash
  }
  if (d >= P.minRange && d <= P.range && roll < E.odds.farPounce) return leap(ctx, me, E, now);
  if (d <= E.spit.range && d > E.reach * 1.5) { spit(ctx, me, s, E, tgt, nx, nz, now); return false; }
  return false;
}
function leap(ctx, me, E, now) {
  const p = me.feetPosition;
  me.session.leap = { at: now }; me.state.leapAt = now; // read by the player's combat recorder
  pose(ctx, me, 1.28, 0.9, E.pounce.rearMs * 0.8); // rears up
  ctx.emit("damageNumber", { position: { x: p.x, y: p.y + E.height * 1.05, z: p.z }, text: "POUNCE!", color: "#ff9ab0" });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: { ...p }, pitch: 0.55, volume: 0.6 });
  return true;
}
function land(ctx, me, s, E, now) {
  const P = E.pounce, p = me.feetPosition;
  me.session.leap = null; s.nextAtk = now + P.cooldownMs;
  pose(ctx, me, 1, 1, 220);
  me.velocity = { x: 0, y: me.velocity.y, z: 0 };
  const at = { x: p.x, y: p.y + 0.3, z: p.z };
  ctx.emit("fx", { position: at, script: DUST, params: { r: P.radius * 0.6 } });
  ctx.emit("shockwave", { position: at, speed: 22, thickness: 1.2, intensity: 0.6 });
  ctx.emit("squash", { target: me.id + "/art", axis: "y", intensity: 0.3, duration: 0.25 });
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: at, pitch: 0.8 });
  if (s.faction) for (const e of ctx.query({ tags: ["unit"], radius: P.radius + 1 })) if (!e.state.dead && e.state.faction !== s.faction) hurt(ctx, me.id, e.id, P.damage, { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z }, true, P.name);
  for (const pl of ctx.place.players) {
    if (s.faction && (pl.state?.faction === s.faction || pl.state?.faction === "watch")) continue;
    if (pl.state?.dead || !pl.state?.frame || HELD(ctx, pl)) continue;
    const dx = pl.feetPosition.x - p.x, dz = pl.feetPosition.z - p.z, dd = Math.hypot(dx, dz);
    if (dd < P.radius * 2.5) ctx.emit("screenShake", { intensity: 0.5, duration: 0.35 }, { audience: { player: pl.id } });
    if (dd > P.radius || !canReach(ctx, me.feetPosition, pl, me.id)) continue;
    const shield = guarded(pl.state, pl, me.feetPosition), taken = Math.round(Math.min(P.damage, pl.grounded === false ? (pl.state.maxHp ?? 5000) * (PLAYER.stomp.airCap ?? 0.12) : 1e9) * guardMul(pl.state, pl, me.feetPosition, false, undefined, E.height, "pounce")); // midair: capped (creator 2026-11-19)
    pl.state.hp -= fin(taken); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); parryBack(ctx, pl, me, P.damage, "pounce");
    if (shield) stagger(ctx, me, pl.feetPosition, pl.id);
    else if (pl.velocity) { const l = dd || 1; pl.velocity = { x: pl.velocity.x + dx / l * P.knock, y: Math.max(pl.velocity.y, 5), z: pl.velocity.z + dz / l * P.knock }; }
    const hp = { x: pl.feetPosition.x, y: pl.feetPosition.y + 1.4, z: pl.feetPosition.z };
    ctx.emit("damageNumber", { position: hp, value: taken, color: "#ff5040" });
    pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); clog(ctx, `${E.name} pounced on you${shield ? " (shield halved it)" : ""}`, "#ff5040", pl.id, `pounce:${me.id}`, taken);
    ctx.emit("cameraPunch", { direction: { x: 0, y: -1, z: 0 }, intensity: 1.1 }, { audience: { player: pl.id } });
    ctx.emit("screenFlash", { color: "#ff2010", duration: 0.18, intensity: 0.4 }, { audience: { player: pl.id } });
  }
}
function tangle(ctx, me, s, E, tgt, nx, nz, now) {
  if (!canReach(ctx, me.feetPosition, tgt, me.id, (E.height ?? 4) * 0.7)) { s.nextAtk = now + 500; return; }
  if (s.faction && !ctx.place.players.some((q) => q.id === tgt.id)) { s.nextAtk = now + E.tangle.cooldownMs; tgt.state.slowUntil = now + E.tangle.slowMs; tgt.state.slowMul = E.tangle.slow; return mechHit(ctx, me, tgt, E.tangle.damage, E.tangle.name, nx, nz, 0); }
  const T = E.tangle, shield = guarded(tgt.state, tgt, me.feetPosition), taken = Math.round(T.damage * sapOut(ctx, me.state) * guardMul(tgt.state, tgt, me.feetPosition, false, undefined, E.height, "tangle"));
  s.nextAtk = now + T.cooldownMs;
  tgt.state.hp -= fin(taken); tgt.state.hitBy = me.id; tgt.state.hitAt = ctx.now(); if (parryBack(ctx, tgt, me, T.damage, "tentacles")) return;
  tgt.state.tangledUntil = now + T.slowMs; // reset, never stacked (creator 2026-11-16)
  tgt.state.tangleSlow = T.slow;
  tgt.state.tangledBy = me.id; tgt.state.hitBy = me.id; tgt.state.hitAt = ctx.now(); // a living grapple: hurting it lets go
  const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 0.4, z: tgt.feetPosition.z };
  ctx.emit("fx", { position: at, script: TENDRILS });
  ctx.emit("squash", { target: me.id + "/art", axis: "z", intensity: 0.25, duration: 0.25 });
  ctx.emit("damageNumber", { position: { x: at.x, y: at.y + 1.2, z: at.z }, value: taken, text: `TANGLED ${taken}`, color: "#ff9ab0" });
  clog(ctx, `${E.name} ${T.name.toLowerCase()} · slowed ${(T.slowMs / 1000).toFixed(1)}s`, "#ff9ab0", tgt.id, `tangle:${me.id}`, taken);
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: at, pitch: 0.45, volume: 0.7 });
  ctx.emit("cameraPunch", { direction: { x: -nx, y: 0, z: -nz }, intensity: 0.5 }, { audience: { player: tgt.id } });
}
function spit(ctx, me, s, E, tgt, nx, nz, now) {
  const S = E.spit, p = me.feetPosition;
  s.nextAtk = now + S.cooldownMs;
  const eye = { x: p.x + nx * (E.radius + 0.6), y: p.y + E.height * 0.6, z: p.z + nz * (E.radius + 0.6) };
  const aim = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 1.3, z: tgt.feetPosition.z };
  const v = { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z }, l = Math.hypot(v.x, v.y, v.z) || 1;
  ctx.spawn({ tags: ["eshot"], lifetime: 4, physics: "none", feetPosition: eye, castShadow: false, fx: { script: DRIP },
    primitive: { kind: "sphere", radius: S.size }, material: { color: S.color, emissive: S.color, emissiveIntensity: 3, roughness: 0.2 },
    behavior: "scripts/enemy-shot.js", state: { vel: { x: v.x / l * S.speed, y: v.y / l * S.speed, z: v.z / l * S.speed }, dmg: S.damage, ownerId: me.id, ownerH: E.height, dtype: "spit", color: S.color, name: "venom spit", faction: s.faction ?? null } });
  ctx.emit("squash", { target: me.id + "/art", axis: "y", intensity: 0.2, duration: 0.2 });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3", position: eye, volume: 0.6, pitch: 0.6 });
}

// the enemy stomp (creator 2026-11-16: every mech, enemies too): a walking mech thuds once a stride, and each thud
// may land on a smaller robot or a smaller enemy underfoot; chance = their height / its height, 25%..90% (player.yml stomp)
// the strix dive-bomb: climb over the pilot, then plunge onto its head
function dive(ctx, me, s, E, tgt, d, now) {
  const D = E.dive, ss = me.session, p = me.feetPosition;
  if (!ss.dive) {
    ss.diveAt ??= now + ctx.random() * D.everyMs;
    if (now < ss.diveAt || d > D.range) return false;
    ss.dive = { at: now };
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3", position: { ...p }, pitch: 0.7, volume: 0.8 });
  }
  const t = now - ss.dive.at, c = current(tgt.state), head = tgt.feetPosition.y + (c?.F?.eye ?? 3) * 1.15;
  const dx = tgt.feetPosition.x - p.x, dz = tgt.feetPosition.z - p.z, l = Math.hypot(dx, dz) || 1;
  if (t < D.climbMs) { const k = Math.min(1, l / 3); me.velocity = { x: dx / l * D.speed * 0.6 * k, y: (head + D.climb - p.y) * 3, z: dz / l * D.speed * 0.6 * k }; return true; }
  if (t < D.climbMs + 1800 && !(t > D.climbMs + 200 && p.y < 0.6) && !ss.dive.hit) { const k = Math.min(1, l / 2); me.velocity = { x: dx / l * D.speed * 0.4 * k, y: -D.speed, z: dz / l * D.speed * 0.4 * k }; return true; }
  ss.dive = null; ss.diveAt = now + D.everyMs * (0.7 + ctx.random() * 0.6);
  return false;
}
// the joust (creator 2026-11-16): any mech coming down onto a pilot's head stomps it, size no matter
function ejoust(ctx, me, E, now) {
  const v = me.velocity, ss = me.session, p = me.feetPosition; if (!v || v.y > -3 || me.grounded) return;
  const S = PLAYER.stomp;
  for (const pl of ctx.place.players) {
    const c = pl.state?.frame && !pl.state.dead ? current(pl.state) : null; if (!c?.F?.eye) continue;
    if (now < (pl.state.splitUntil ?? 0) || now < (ss.jsafe?.[pl.id] ?? 0)) continue;
    const h = c.F.eye * 1.15, head = pl.feetPosition.y + h, dd = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z);
    if (dd > E.radius + Math.max(1.2, h * 0.2) || p.y < head - 1.5 || p.y > head + 1.2) continue;
    (ss.jsafe ??= {})[pl.id] = now + S.cooldownMs;
    if (ss.dive) ss.dive.hit = true;
    if (shieldStomp(ctx, me, pl, c, E)) { me.velocity = { x: v.x, y: 10, z: v.z }; return; } // a raised shield turns the stomp (creator 2026-11-19)
    if (pl.grounded === false) { airSlam(ctx, me, pl, c, E, v, (E.close?.damage ?? E.damage) * S.enemyCrit); me.velocity = { x: v.x, y: 10, z: v.z }; return; } // midair nothing crushes you: a hit and a shove (creator 2026-11-19)
    const weight = Math.round(S.weightPerM3 * S.enemyWeight * (E.height / 1.15) ** 3), base = (E.close?.damage ?? E.damage) * S.enemyCrit + weight;
    const mul = guardMul(pl.state, pl, { x: p.x, z: p.z }), taken = Math.round(Math.min(base, (pl.state.maxHp ?? 5000) * S.enemyCap) * mul);
    pl.state.hp -= fin(taken); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); pl.state.hitKind = `${E.name ?? me.state.kind} stomp`; parryBack(ctx, pl, me, base, "stomp");
    me.velocity = { x: v.x, y: 10, z: v.z };
    const at = { x: pl.feetPosition.x, y: head, z: pl.feetPosition.z };
    ctx.emit("damageNumber", { position: at, value: taken, text: `STOMPED! ${taken}`, color: "#ff5040", crit: true, size: 1.5 });
    clog(ctx, `${E.name} stepped on ${pl.displayName ?? "a pilot"}'s ${c.F?.name ?? "robot"} for ${taken} damage${mul < 1 ? " (armor took some)" : ""}`, "#ff5040", undefined, `ejoust:${me.id}:${pl.id}`);
    ctx.emit("fx", { position: at, script: POP });
    ctx.emit("squash", { target: me.id + "/art", axis: "y", intensity: 0.4, duration: 0.25 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: at, pitch: 0.75, volume: 1 });
    ctx.emit("cameraPunch", { direction: { x: 0, y: -1, z: 0 }, intensity: 1.3 }, { audience: { player: pl.id } });
    ctx.emit("screenShake", { intensity: 0.6, duration: 0.3 }, { audience: { player: pl.id } });
    ctx.emit("screenFlash", { color: "#ff2010", duration: 0.2, intensity: 0.45 }, { audience: { player: pl.id } });
    return;
  }
}
// creator 2026-11-19: "if aestivalis were this dainty and bullyable, with the shield on, nobody would use them":
// a raised shield (halo guard, tower shield, aura shield, the katana block) turns any stomp aside and staggers the stomper
function shieldStomp(ctx, me, pl, c, E) {
  if (!guarded(pl.state, pl, me.feetPosition)) return false;
  const at = { x: pl.feetPosition.x, y: pl.feetPosition.y + (c.F?.eye ?? 2) * 1.2, z: pl.feetPosition.z };
  ctx.emit("damageNumber", { position: at, text: "BLOCKED", color: "#ffe28a" });
  clog(ctx, `${pl.displayName ?? "a pilot"}'s shield turned ${E.name}'s stomp`, "#ffe28a", undefined, `sblock:${me.id}:${pl.id}`);
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: at, pitch: 0.8, volume: 0.9 });
  ctx.emit("shockwave", { position: at, speed: 14, thickness: 0.5, intensity: 0.4 });
  stagger(ctx, me, pl.feetPosition, pl.id);
  return true;
}
// midair: a body hit from above is knocked along the blow, never crushed (airCap of max HP, my pick)
function airSlam(ctx, me, pl, c, E, v, base) {
  const S = PLAYER.stomp, taken = Math.round(Math.min(base, (pl.state.maxHp ?? 5000) * (S.airCap ?? 0.12)) * guardMul(pl.state, pl, me.feetPosition, false, undefined, undefined, "stomp"));
  pl.state.hp -= fin(taken); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); pl.state.hitKind = `${me.state?.kind ?? 'unit'} stomp`;
  const hl = Math.hypot(v.x, v.z) || 1, push = S.airPush ?? 14;
  if (pl.velocity) pl.velocity = { x: pl.velocity.x + v.x / hl * push, y: Math.min(pl.velocity.y, -4), z: pl.velocity.z + v.z / hl * push };
  const at = { x: pl.feetPosition.x, y: pl.feetPosition.y + (c.F?.eye ?? 2) * 1.2, z: pl.feetPosition.z };
  ctx.emit("damageNumber", { position: at, value: taken, color: "#ff8a5a" });
  clog(ctx, `${E.name} slammed ${pl.displayName ?? "a pilot"}'s ${c.F?.name ?? "robot"} midair for ${taken}`, "#ff8a5a", undefined, `aslam:${me.id}:${pl.id}`);
  ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: at, pitch: 1, volume: 0.7 });
  ctx.emit("cameraPunch", { direction: { x: v.x / hl, y: -0.4, z: v.z / hl }, intensity: 0.7 }, { audience: { player: pl.id } });
}
function estep(ctx, me, s, E, now) {
  const S = PLAYER.stomp, v = me.velocity, ss = me.session; if (!v || E.hover) return;
  if (me.grounded === false || now < (ss.jetUntil ?? 0) || s.form === "jet" || s.jets || s.flying) { ss.stepAt = null; return; } // a jetting or flying mech makes no footstep (creator 2026-11-30: jets must not sound like walking)
  const sp = Math.hypot(v.x, v.z);
  if (sp < 1.2) { ss.stepAt = null; return; }
  const every = Math.max(S.minStepMs, Math.min(S.maxStepMs, (E.height / 1.15) * S.stepPerEye / sp * 1000));
  if (ss.stepAt == null) { ss.stepAt = now; return; }
  if (now - ss.stepAt < every) return;
  ss.stepAt = now;
  const p = me.feetPosition, big = Math.min(1, E.height / 7.2), foot = Math.max(S.footMin, E.height * S.footFrac);
  if (E.height >= 6) ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-giant-mech-footstep-heavy-thud.mp3", position: p, volume: 0.2 + big * 0.3, pitch: 1.2 - big * 0.4 + ctx.random() * 0.08, maxDistance: 60 });
  const weight = Math.round(S.weightPerM3 * S.enemyWeight * (E.height / 1.15) ** 3), base = (E.close?.damage ?? E.damage) * S.enemyCrit + weight;
  const roll = (h, at, odds) => { const d = Math.hypot(at.x - p.x, at.z - p.z); if (h >= E.height || d > foot + 1 || at.y > p.y + h * 0.6 + 1) return false; return ctx.random() < (odds ?? Math.max(S.minChance, Math.min(S.maxChance, h / E.height))); };
  for (const pl of ctx.place.players) {
    const c = pl.state?.frame && !pl.state.dead ? current(pl.state) : null; if (!c?.F?.eye) continue;
    if (now < (pl.state.splitUntil ?? 0) || now < (ss.safe?.[pl.id] ?? 0)) continue; // the jet split slips out from under it
    (ss.safe ??= {})[pl.id] = now + S.cooldownMs;
    if (pl.grounded === false) continue; // a foot can't step on a mech in the air (creator 2026-11-19)
    if (!roll((c.M?.eye ?? c.F.eye) * 1.15, pl.feetPosition, c.F.stompedChance && c.F.stompedChance * Math.min(1, (c.F.stompedFrom ?? 3.8) / E.height))) continue; // junkdog: odds shrink as the stomper grows
    if (shieldStomp(ctx, me, pl, c, E)) return;
    const taken = Math.round(Math.min(base, (pl.state.maxHp ?? 5000) * S.enemyCap) * typeMul(enemyBlend("stomp"), pl.state.frame)); // size is already in the weight; the type is impact
    pl.state.hp -= fin(taken); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); pl.state.hitKind = `${me.state?.kind ?? 'unit'} stomp`;
    const at = { x: pl.feetPosition.x, y: pl.feetPosition.y + 1.2, z: pl.feetPosition.z };
    ctx.emit("damageNumber", { position: at, value: taken, text: `STOMPED! ${taken}`, color: "#ff5040", crit: true, size: 1.5 });
    clog(ctx, `${E.name} stepped on ${pl.displayName ?? "a pilot"}'s ${c.F?.name ?? "robot"} for ${taken} damage`, "#ff5040", undefined, `estomp:${me.id}:${pl.id}`);
    ctx.emit("shockwave", { position: pl.feetPosition, speed: 18, thickness: 1, intensity: 0.7 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: at, pitch: 0.6, volume: 1 });
    ctx.emit("cameraPunch", { direction: { x: 0, y: -1, z: 0 }, intensity: 1.3 }, { audience: { player: pl.id } });
    ctx.emit("screenShake", { intensity: 0.7, duration: 0.35 }, { audience: { player: pl.id } });
    ctx.emit("screenFlash", { color: "#ff2010", duration: 0.2, intensity: 0.45 }, { audience: { player: pl.id } });
    return;
  }
  for (const e of ctx.query({ tags: ["enemy"], radius: foot + 4 })) {
    if (e.state.dead || now < (e.state.stompSafe ?? 0)) continue;
    const O = sized(ENEMIES[e.state.kind], e.state.size); if (!O) continue;
    const o = ctx.getObject(e.id); if (!o) continue;
    o.state.stompSafe = now + S.cooldownMs;
    if (!roll(O.height, e.feetPosition)) continue;
    const dmg = Math.round(base * 0.5 * typeMul(enemyBlend("stomp"), e.state.kind)); o.state.hp -= fin(dmg);
    ctx.emit("damageNumber", { position: { ...e.feetPosition, y: e.feetPosition.y + O.height }, value: dmg, text: `CRUSHED ${dmg}`, color: "#ffb04a" });
    clog(ctx, `${E.name} stepped on ${O.name} for ${dmg} damage`, "#ffb04a", undefined, `ecrush:${me.id}:${e.id}`);
    ctx.emit("squash", { target: e.id + "/art", axis: "y", intensity: 0.6, duration: 0.3 });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: e.feetPosition, pitch: 0.7, volume: 0.8 });
    return;
  }
}


// ---- THE PIT's war table (creator 2026-11-18: up to four factions on one field, you among them or watching)
// a side's mech hunts the nearest pilot or mech not on its side; a pilot with no side (plain VS) is fair game, a watcher never.
// the pick is re-made every 0.5 s; between picks it keeps its mark. During the 3-2-1 count it holds still.
// SHIP FIRST (creator 2026-12-01): with the SKS Arcadia on the field, most foes go for the ship until a pilot draws their aggro (hits them) or comes close;
// the share rolled per foe by difficulty (fewer on easy). Bosses and aces switch at random between the ship and each pilot. Numbers in arcade.yml shipAggro.
// Give each mech a fixed scan slot without spending a campaign random roll.
// First pick still happens immediately; stagger just the first refresh.
function nextScan(me,now,previous) {
  if (previous!=null) return now+500;
  let slot=0;
  for(const ch of me.id) slot=(slot*31+ch.charCodeAt(0))%15;
  return now+(slot+1)*500/15;
}
function shipFirst(ctx, me, s, now, ok, roster) {
  if (s.shipFirst===false && !s.boss && !s.ace) return null;
  const SA = AR.shipAggro; if (!SA || !s.faction || s.faction === "sks" || s.ally || s.neutral || s.edf) return null;
  const sc = me.session; let ship = null; // Savi 2026-12-03, lightweight pass: the scan for the Arcadia runs twice a second, the ship's row is read by id between
  if (sc.shipAt != null && now < sc.shipAt) ship = sc.shipId ? ctx.getObject(sc.shipId) : null; else {
    // Command and the core already know their one escort. Preserve the 3D scan radius.
    const run=ctx.place.state.arc, id=run?.cmd?.ship || run?.core?.ship, range=SA.scan??500;
    const escort=id && ctx.getObject(id);
    if(escort?.tags?.includes('arcship') && escort.place===me.place){
      const a=escort.feetPosition,b=me.feetPosition;
      if((a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2<=range*range) ship=escort;
    } else ship=ctx.query({tags:['arcship'],radius:range})[0]??null;
    sc.shipId = ship?.id ?? null; sc.shipAt = nextScan(me,now,sc.shipAt);
  }
  if (!ship || !ok(ship)) return null;
  const p = me.feetPosition, dist = (t) => Math.hypot(t.feetPosition.x - p.x, t.feetPosition.z - p.z);
  const pilots = roster.filter((q) => ok(q) && q.state?.frame && !HELD(ctx, q) && now >= (q.state.landUntil ?? 0));
  if (s.boss || s.ace) { // the smart ones: a fresh mark every few seconds, ship or pilot at random
    const ss = me.session;
    if (!ss.markAt || now >= ss.markAt) { const pool = [ship, ...pilots]; ss.mark = pool[Math.floor(ctx.random() * pool.length)]?.id; ss.markAt = now + (SA.switchMs?.[0] ?? 4000) + ctx.random() * ((SA.switchMs?.[1] ?? 9000) - (SA.switchMs?.[0] ?? 4000)); }
    const t = ss.mark === ship.id ? ship : pilots.find((q) => q.id === ss.mark);
    return t ? { tgt: t, best: dist(t) } : null;
  }
  if (s.shipFirst == null) { const D = (AR.difficulty ?? []).find((x) => x.id === (ctx.place.state.arc?.diff ?? "normal")) ?? {}, base = D.base ?? D.id ?? "normal";
    s.shipFirst = ctx.random() < Math.min(1, (SA.chance?.[base] ?? 0.6) + (SA.perTier ?? 0) * (D.tier ?? 0)); }
  if (!s.shipFirst) return null;
  if (s.lastHitBy && pilots.some((q) => q.id === s.lastHitBy)) { s.shipFirst = false; return null; } // a pilot hit it: aggro drawn, for good
  let near = null, nd = SA.near ?? 22; for (const q of pilots) { const d = dist(q); if (d < nd) { nd = d; near = q; } }
  if (near) return { tgt: near, best: nd }; // a pilot right on top of it pulls it anyway; back off and it returns to the ship
  return { tgt: ship, best: dist(ship) };
}
export function foe(ctx, me, s, now, pilots=ctx.place.players) {
  const B = ctx.place.state?.battle, p = me.feetPosition, ss = me.session;
  if (B && B.phase === "count" && s.faction !== "spar") return { tgt: null, best: 1e9 };
  const rescue = (s.kind==='bluejay' || !!s.escortShip) && s.ally;
  const ok = (t) => {
    if (!t) return false;
    const u=t.state;
    return !(rescue && (u?.frame || u?.ally || u?.edf || u?.surrendered)) && !u?.dead && (u?.hp ?? 1)>0 && u?.faction!==s.faction && u?.faction!=="watch" && !u?.neutral;
  }; // a god standing aside is no one's mark (creator 2026-11-26)
  { const sh = shipFirst(ctx, me, s, now, ok, pilots); if (sh) return sh; } // creator 2026-12-01: most foes go for the Arcadia first; bosses switch marks
  if (!ss.foeId && now < (ss.foeAt ?? 0) && !s.aggroOn) return {tgt:null,best:1e9};
  if (ss.foeId && now < (ss.foeAt ?? 0)) { const pl = pilots.find((q) => q.id === ss.foeId), t = pl ?? ctx.getObject(ss.foeId); if (ok(t) && (!pl || t.state?.frame)) return { tgt: t, best: Math.hypot(t.feetPosition.x - p.x, t.feetPosition.z - p.z) }; }
  let tgt = null, best = 1e9;
  for (const pl of pilots) { if (!ok(pl) || !pl.state?.frame || now < (pl.state.landUntil ?? 0)) continue; const d = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z); if (d < best) { best = d; tgt = pl; } }
  let min2=best*best;
  for (const e of ctx.query({ tags: [rescue ? "enemy" : "unit"], radius: 220 })) {
    const q=e.feetPosition, d2=(q.x-p.x)**2+(q.z-p.z)**2;
    if(d2<min2 && ok(e)){ min2=d2; tgt=e; }
  }
  best=Math.sqrt(min2);
  ss.foeId = tgt?.id ?? null; ss.foeAt = nextScan(me,now,ss.foeAt);
  return { tgt, best };
}
// one mech's blow on another: through combat.hurt (numbers, flash, kill credit), with the slash, the shove and the sound
// god mechs show the weapon they strike with (creator 2026-11-28: "actually show what they are doing"): a spear thrusts to you, a blade sweeps, a mace drops, a bow or disc looses; shape by the weapon's name, sizes my picks
function godWeapon(ctx, me, E, tp, ranged) {
  if (!E?.pantheon) return;
  const p = me.feetPosition, w = (E.weapon ?? E.name ?? "").toLowerCase(), col = E.shotColor ?? "#ffd27a", h = E.height ?? 8;
  const hand = { x: p.x, y: p.y + h * 0.6, z: p.z }, aim = { x: tp.x, y: tp.y + 1.3, z: tp.z };
  const dx = aim.x - hand.x, dy = aim.y - hand.y, dz = aim.z - hand.z, d = Math.hypot(dx, dy, dz) || 1;
  const kind = /mace|gada|hammer|mjolnir|sceptre|sistrum|builder/.test(w) && !ranged ? "smash" : /sword|blade|khopesh|feather|saw|broadsword/.test(w) ? "slash" : /bow|recurve/.test(w) ? "bow" : /disc|chakram|discus|wheel/.test(w) ? "disc" : "thrust";
  const len = ranged ? Math.min(d, h * 1.1) : d, u = { x: dx / d, y: dy / d, z: dz / d };
  const mid = { x: hand.x + u.x * len / 2, y: hand.y + u.y * len / 2 - 0.15, z: hand.z + u.z * len / 2 };
  const glow = { color: col, emissive: col, emissiveIntensity: 5, metalness: 0.6, roughness: 0.3 };
  const gold = { color: "#d8a83a", metalness: 0.9, roughness: 0.3 };
  ctx.emit("squash", { target: me.id, axis: "z", intensity: 0.3, duration: 0.25 });
  { const PC = { moon: "#bcd8ff", mercury: "#ffb36a", venus: "#5ee08a", sun: "#ffb22e", mars: "#ff4a2a", jupiter: "#d9ccff", saturn: "#e8c87a", uranus: "#bff6ff", neptune: "#3a7bff" }, mc = PC[E.pantheon] ?? col, hl = Math.hypot(dx, dz) || 1; // the mouth opens on its planet's energy (creator 2026-11-28)
    const mouth = ctx.spawn({ tags: ["godweapon"], lifetime: 0.55, physics: "none", castShadow: false, feetPosition: { x: p.x + dx / hl * (E.radius ?? 1.6) * 0.9, y: p.y + h * 0.82, z: p.z + dz / hl * (E.radius ?? 1.6) * 0.9 }, pivot: "center", scale: 0.2,
      primitive: { kind: "sphere", radius: 0.35 + h * 0.035 }, material: { color: mc, emissive: mc, emissiveIntensity: 9 }, light: { kind: "point", color: mc, intensity: 3, distance: 10 + h } });
    if (mouth) animate(ctx, ctx.getObject(mouth), { scale: [0.2, 1.3, 1, 0.1] }, { duration: 0.55, easing: "easeOutQuad" }); }
  if (kind === "thrust" || kind === "bow") { // the shaft runs hand to tip, a bright head at the end
    const id = ctx.spawn({ tags: ["godweapon"], lifetime: 0.4, physics: "none", castShadow: false, feetPosition: mid, rotation: { lookAt: aim, include: ["yaw", "pitch"] }, pivot: "center",
      primitive: { kind: "box", width: 0.25 + h * 0.015, height: 0.25 + h * 0.015, depth: kind === "bow" ? Math.min(len, 4) : len }, material: kind === "bow" ? glow : gold,
      children: [{ feetPosition: { x: 0, y: -0.3, z: -(kind === "bow" ? Math.min(len, 4) : len) / 2 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.35 + h * 0.03, height: 1.2 + h * 0.08 }, material: glow }] });
    if (kind === "bow" && id) animate(ctx, ctx.getObject(id), { "feetPosition.x": aim.x, "feetPosition.y": aim.y, "feetPosition.z": aim.z }, { duration: 0.3, easing: "linear" });
  } else if (kind === "slash") { // a long blade sweeps across you
    const yaw = Math.atan2(-dx, -dz) * 57.3, id = ctx.spawn({ tags: ["godweapon"], lifetime: 0.35, physics: "none", castShadow: false, feetPosition: hand, rotation: { yaw: yaw + 55, pitch: -10 },
      children: [{ feetPosition: { x: 0, y: -0.2, z: -len / 2 }, primitive: { kind: "box", width: 0.15, height: 0.7 + h * 0.05, depth: len }, material: glow }] });
    if (id) animate(ctx, ctx.getObject(id), { "rotation.yaw": yaw - 55 }, { duration: 0.22, easing: "easeOutCubic" });
    ctx.emit("slash", { position: aim, size: 3 + h * 0.15, shape: "crescent" });
  } else if (kind === "smash") { // the mace head comes down on you from above
    const r = 0.8 + h * 0.08, id = ctx.spawn({ tags: ["godweapon"], lifetime: 0.45, physics: "none", castShadow: false, feetPosition: { x: tp.x, y: tp.y + h * 1.4, z: tp.z }, primitive: { kind: "sphere", radius: r }, material: gold,
      children: [{ feetPosition: { x: 0, y: r, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.2, radiusBottom: 0.2, height: h * 0.8 }, material: gold }] });
    if (id) animate(ctx, ctx.getObject(id), { "feetPosition.y": tp.y + 0.2 }, { duration: 0.18, easing: "easeInQuad" });
    ctx.emit("shockwave", { position: { x: tp.x, y: tp.y + 0.2, z: tp.z }, speed: 18, thickness: 0.8, intensity: 0.6 });
  } else { // a spinning disc flies out to you
    const id = ctx.spawn({ tags: ["godweapon"], lifetime: 0.4, physics: "none", castShadow: false, feetPosition: hand, primitive: { kind: "torus", radius: 0.6 + h * 0.06, tube: 0.18 }, rotation: { pitch: 90 }, material: glow });
    if (id) animate(ctx, ctx.getObject(id), { "feetPosition.x": aim.x, "feetPosition.y": aim.y, "feetPosition.z": aim.z, "rotation.roll": 720 }, { duration: 0.32, easing: "linear" });
  }
}
function mechHit(ctx, me, tgt, dmg, name, nx, nz, knock, sound) {
  godWeapon(ctx, me, ENEMIES[me.state.kind], tgt.feetPosition, false);
  const T = sized(ENEMIES[tgt.state.kind], tgt.state.size) ?? {}, at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + (T.height ?? 3) * 0.55, z: tgt.feetPosition.z };
  hurt(ctx, me.id, tgt.id, dmg, at, true, name);
  ctx.emit("slash", { position: at, size: 2.4, shape: "crescent" });
  ctx.emit("squash", { target: me.id, axis: "z", intensity: 0.2, duration: 0.2 });
  if (knock && tgt.velocity) tgt.velocity = { x: tgt.velocity.x + nx * knock * 0.6, y: Math.max(tgt.velocity.y, 3), z: tgt.velocity.z + nz * knock * 0.6 };
  ctx.emit("playSound", { clip: sound ?? "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", position: at, volume: 0.8 });
}

// a hunter that has not got 2 m closer in 2.5 s while walking at its target is walled off: it asks for a path and follows its waypoints
const PATHQ = { at: -1 }; // one path search a tick across every walled-off hunter: they took turns before 74 ms frames (Savi 12-04, perf read)
// A route hint never carries a handle or another unit's waypoint cursor.
const trails=[];
function squadPath(ctx,me,p,tgt,now){
  const goal=tgt.feetPosition, id=tgt.id, st=me.state;
  const seek=id && !st.boss && !me.session.borrowedRoute;
  const epoch=ctx.place.state.coverEpoch, stage=ctx.place.state.arc?.launchKey;
  if(seek) for(let i=trails.length-1;i>=0;i--){
    const r=trails[i];
    if(now<r.at || now-r.at>1600){trails.splice(i,1);continue;}
    if(r.owner===me.id || r.id!==id || r.place!==me.place || r.stage!==stage || epoch!==r.epoch || r.side!==st.faction || r.kind!==st.kind || r.size!==st.size)continue;
    if(Math.abs(p.y-r.y)>1 || (p.x-r.x)**2+(p.z-r.z)**2>36 || (goal.x-r.gx)**2+(goal.z-r.gz)**2>49 || Math.abs(goal.y-r.gy)>2)continue;
    const dx=r.x-p.x,dz=r.z-p.z,d=Math.hypot(dx,dz);
    if(d>.25 && raycast(ctx,{x:p.x,y:p.y+1,z:p.z},{x:dx/d,y:0,z:dz/d},{distance:d,bodies:'static',physicsOnly:true,radius:.45}))continue;
    me.session.borrowedRoute=true;
    return {points:[{x:r.x,y:r.y,z:r.z},...r.points],ok:true,borrowed:true};
  }
  me.session.borrowedRoute=false;
  const result=findPath(ctx,{...p},{...goal},{budget:1200});
  if(id && !st.boss && result?.ok && !result.partial && result.points?.length){
    if(trails.length>=24)trails.shift();
    trails.push({owner:me.id,id,place:me.place,stage,epoch,side:st.faction,kind:st.kind,size:st.size,at:now,x:p.x,y:p.y,z:p.z,gx:goal.x,gy:goal.y,gz:goal.z,points:result.points});
  }
  return result;
}
function detour(ctx, me, p, tgt, nx, nz, now) {
  const ss = me.session; ss.lastP ??= { x: p.x, z: p.z, d: 1e9, at: now };
  const dT = Math.hypot(tgt.feetPosition.x - p.x, tgt.feetPosition.z - p.z);
  if (now - ss.lastP.at > 2500) {
    // A retreating pilot can keep the range constant in open space. If the hunter
    // actually advanced along its pursuit vector it doesn't need a route search.
    const advanced = (p.x - ss.lastP.x) * nx + (p.z - ss.lastP.z) * nz;
    if ((ss.lastP.d ?? 1e9) - dT < 2 && (ss.path || advanced < 2)) {
      ss.wedgedAt ??= now; ss.detour = true;
    } else { ss.wedgedAt = null; if (!ss.path) ss.detour = false; }
    ss.lastP = { x: p.x, z: p.z, d: dT, at: now };
  }
  if (!ss.detour) return { nx, nz };
  // Bound a single blocked search too. Previously an empty result ignored its own
  // cooldown and the first blocked hunter could take every search slot.
  if (now >= (ss.planAfter ?? 0) && (!ss.path || now >= (ss.pathAt ?? 0)) && PATHQ.at !== now) {
    PATHQ.at = now;
    const r = squadPath(ctx,me,p,tgt,now);
    if (r?.partial) {
      // Keep following the last path while the floor is being read. Give peers a turn.
      ss.planAfter = now + 100;
    } else {
      ss.path = r?.points?.length ? r.points : null;
      ss.pi = 0; // first walkable point, not necessarily the start; proximity below skips it if reached
      ss.planAfter = now + (ss.path ? 180 : 850);
      ss.pathAt = now + (r?.borrowed ? 1200 : r?.ok ? 4000 : 850);
    }
  }
  const P = ss.path;
  if (!P) { // no path found at all (a big body in a tight corner): after 10 s pinned it jets in 18 m from its target, on open floor
    if (ss.wedgedAt && now - ss.wedgedAt > 10000 && !me.state?.boss && !ENEMIES[me.state?.kind]?.acePilot) { ss.wedgedAt = null; /* bosses never jet-in beside you (creator 2026-12-07: "stop allowing the teleporting bosses unless it is an attack") */
      for (let i = 0; i < 8; i++) { const a = ctx.random() * 6.283, q = { x: tgt.feetPosition.x + Math.sin(a) * 18, y: tgt.feetPosition.y + 1, z: tgt.feetPosition.z + Math.cos(a) * 18 };
        const floor = raycast(ctx, q, { x: 0, y: -1, z: 0 }, { distance: 4, physicsOnly: true }); if (!floor) continue;
        ctx.emit("fx", { position: { ...p }, script: JETPUFF }); me.feetPosition = { x: q.x, y: floor.position.y + 0.3, z: q.z }; ss.lastP = { x: q.x, z: q.z, at: now }; ss.detour = false;
        ctx.emit("fx", { position: { ...me.feetPosition }, script: JETPUFF }); clog(ctx, `${ENEMIES[me.state.kind]?.name ?? "a mech"} jets in`, "#ff9a4a"); break; } }
    return { nx, nz };
  }
  const at = (q) => Array.isArray(q) ? { x: q[0], z: q[2] } : q;
  while (ss.pi < P.length && Math.hypot(at(P[ss.pi]).x - p.x, at(P[ss.pi]).z - p.z) < 2.5) ss.pi++;
  const w = P[ss.pi] && at(P[ss.pi]); if (!w) { ss.path = null; ss.detour = false; return { nx, nz }; }
  if (ss.wedgedAt && now - ss.wedgedAt > 8000 && !me.state?.boss && !ENEMIES[me.state?.kind]?.acePilot) { // pinned in a corner or a pile-up with no way to walk: it jet-hops a few waypoints along its path
    const j = at(P[Math.min(P.length - 1, ss.pi + 4)]); ss.wedgedAt = null; ss.lastP = { x: j.x, z: j.z, at: now };
    ctx.emit("fx", { position: { ...p }, script: JETPUFF }); me.feetPosition = { x: j.x, y: p.y + 0.5, z: j.z }; ss.pi = Math.min(P.length - 1, ss.pi + 4); return { nx, nz };
  }
  const wx = w.x - p.x, wz = w.z - p.z, wl = Math.hypot(wx, wz) || 1;
  return { nx: wx / wl, nz: wz / wl };
}

// WIND-UPS (creator 2026-12-03): a second or two of tell, then the attack moves. Numbers in scripts/lib/data/windup.yml
export function windOf(E) { return E.windMs ?? ((E.height ?? 0) >= 9 ? WIND.heavy : E.attack === "melee" ? WIND.melee : WIND.ranged) ?? 1000; }
const CHARGE = `fx
pop spark burst=34 on=sphere(%r|1.5) life=%t|1 v=sdir()*.3 acc=attract(%pull|6)+drag(1.5) size=.06..0.14 col=<%cr|2,%cg|.6,%cb|.2> a=0>.25:1>.9:1>0 sz=$size r=sprite(ember,add)
pop core burst=1 life=%t|1 size=%r|1.5 sz=$size*(.15>.9) col=<%cr|2,%cg|.6,%cb|.2> a=.1>.85 r=sprite(soft-disc,add)
pop glow burst=1 life=%t|1 gl=.1>1 r=light(<%cr|2,%cg|.6,%cb|.2>,$gl*14,%lr|8)`;
function rgb(h) { const n = parseInt(String(h).slice(1), 16); return [((n >> 16) & 255) / 110, ((n >> 8) & 255) / 110, (n & 255) / 110]; }
function windTell(ctx, me, E, ms, kind) {
  const p = me.feetPosition, t = ms / 1000, col = WIND.colors?.[kind] ?? "#ff3a2a", [cr, cg, cb] = rgb(col), r = Math.max(0.8, (E.radius ?? 1) * 0.9);
  const at = { x: p.x, y: p.y + (E.height ?? 4) * (kind === "melee" ? 0.55 : 0.7), z: p.z };
  ctx.emit("fx", { position: at, script: CHARGE, params: { t, r, pull: 4 + r * 3, cr, cg, cb, lr: 6 + r * 3 } });
  ctx.emit("highlightSet", { target: me.id, color: col, style: "pulse", duration: t, intensity: 1.2 });
  ctx.emit("shake", { target: me.id, intensity: kind === "melee" ? 0.12 : 0.06, duration: t });
  ctx.emit("squash", { target: me.id, axis: "x", intensity: 0.12, duration: t });
  ctx.emit("playSound", { clip: kind === "melee" ? "cdn/moodboard-realistic-gritty/sfx-mech-servo-windup-growl.mp3" : "cdn/moodboard-scifi-neon/sfx-weapon-charge-whine-rising.mp3", position: at, volume: 0.75, pitch: (E.height ?? 4) >= 9 ? 0.7 : 1 });
}
function windRelease(ctx, me, E, kind, nx, nz) {
  ctx.emit("highlightClear", { target: me.id });
  ctx.emit("squash", { target: me.id, axis: "z", intensity: kind === "melee" ? 0.35 : 0.2, duration: 0.25 });
  if (kind === "melee") { const p = me.feetPosition, h = E.height ?? 4; // the swing: a lunge and an arc in front of it
    ctx.emit("impulse", { target: me.id, impulse: { x: nx * 40 * (E.radius ?? 1), y: 0, z: nz * 40 * (E.radius ?? 1) } });
    ctx.emit("slash", { position: { x: p.x + nx * (E.radius ?? 1) * 1.5, y: p.y + h * 0.55, z: p.z + nz * (E.radius ?? 1) * 1.5 }, size: Math.max(2, h * 0.5), shape: "crescent" });
  } else ctx.emit("cameraPunch", { direction: { x: -nx, y: 0, z: -nz }, intensity: 0.15 }, { audience: { nearby: me.feetPosition, radius: 25 } });
}
function HELD(ctx, q) { const pz = ctx.place.state?.pz; return !!q.state?.menu || (!!pz && q.state?.goGen !== pz.gen); } // co-op pause: frozen pilots aren't targets (creator 2026-12-04)

// STORM WARDEN's TESLA ROD (creator 2026-12-08): a slow, steady arc that cooks at mid range and kills up close; walls and shields still count
function teslaArc(ctx, me, E, tgt, unitTgt, d, nx, nz) {
  const T = E.tesla, p = me.feetPosition;
  const eye = { x: p.x + nx * (E.radius + 0.4), y: p.y + E.height * 0.92, z: p.z + nz * (E.radius + 0.4) };
  const th = unitTgt ? (sized(ENEMIES[tgt.state.kind], tgt.state.size)?.height ?? 3) * 0.5 : 1.3;
  const aim = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + th, z: tgt.feetPosition.z };
  const v = { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z }, l = Math.hypot(v.x, v.y, v.z) || 1;
  const los = raycast(ctx, eye, { x: v.x / l, y: v.y / l, z: v.z / l }, { distance: l + 1, ignoreEntities: [me.id], physicsOnly: true });
  if (!los || los.id !== tgt.id) return; // a wall breaks the arc
  const band = d <= T.close ? "close" : d <= T.mid ? "mid" : "far", base = T[band + "Dmg"];
  const mid = { x: (eye.x + aim.x) / 2, y: (eye.y + aim.y) / 2 + 0.6, z: (eye.z + aim.z) / 2 };
  ctx.spawn({ tags: ["eshot", "tesla"], lifetime: 0.14, physics: "none", castShadow: false, feetPosition: mid, pivot: "center",
    rotation: { lookAt: aim, include: ["yaw", "pitch"] }, scale: { x: 1, y: 1, z: l },
    primitive: { kind: "box", width: band === "close" ? 0.5 : 0.25, height: band === "close" ? 0.5 : 0.25, depth: 1 }, material: { color: T.color, emissive: T.color, emissiveIntensity: band === "close" ? 18 : 10 } });
  ctx.emit("fx", { position: aim, script: TESLA_SPARK, params: { k: band === "close" ? 2 : band === "mid" ? 1.2 : 0.6 } });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-electric-arc-zap-short.mp3", position: aim, volume: band === "close" ? 1 : 0.7, pitch: band === "close" ? 0.8 : 1 });
  if (unitTgt) return hurt(ctx, me.id, tgt.id, base, aim, true, T.name);
  const taken = Math.round(base * sapOut(ctx, me.state) * guardMul(tgt.state, tgt, me.feetPosition, true, undefined, E.height, "ranged"));
  tgt.state.hp -= fin(taken); tgt.state.hitBy = me.id; tgt.state.hitAt = ctx.now(); tgt.state.hitKind = E.name ?? me.state.kind;
  ctx.emit("damageNumber", { position: aim, value: taken, color: "#bff6ff", size: band === "close" ? 1.4 : 1 });
  clog(ctx, `${E.name} is arcing you · ${band === "close" ? "GET OUT OF ITS REACH" : band === "mid" ? "break line of sight" : "it can't hold you this far"}`, "#bff6ff", tgt.id, `tesla:${me.id}`, taken);
  ctx.emit("screenFlash", { color: "#9fe8ff", duration: 0.12, intensity: band === "close" ? 0.4 : 0.15 }, { audience: { player: tgt.id } });
  if (band === "close") ctx.emit("screenShake", { intensity: 0.35, duration: 0.2 }, { audience: { player: tgt.id } });
}
const SNIPE_GLINT = `fx
pop glint burst=1 life=%s|0.8 size=1 sz=(.6>2.6:.9>.4)*$size col=hdr(6,7,7) a=0>.4:1>.9:1>0 r=sprite(soft-disc,add)
pop star burst=1 life=%s|0.8 size=3.5 sz=(.2>.85:1>1:.3)*$size col=hdr(4,6,6) a=0>.5:1>0 rot=$age*2 r=sprite(shard,add)`;
const TESLA_SPARK = `fx
pop spark burst=10..16 life=.15..0.35 v=sdir()*(4..9)*%k|1 size=.03..0.06 acc=grav()*.4+drag(2) col=hdr(3,5,6)>hdr(1,2,3) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop glow burst=1 life=.2 r=light(<.6,.9,1>,20*%k|1,6)`;

// TIDE WARDEN's flood (creator 2026-12-08: "flooding the whole battlefield, forcing you to fly ... little to no damage"): one sheet of sea over the field while any warden is angry; a grounded mech in it takes a trickle
function tideFlood(ctx, me, E, now) {
  const F = E.flood, ps = ctx.place.state, p = me.feetPosition;
  if (!(ps.tideFloodUntil > now) || !ctx.getObject(ps.tideFloodId ?? "")) {
    const y = p.y + F.depth;
    ps.tideFloodId = ctx.spawn({ tags: ["tideflood"], lifetime: F.seconds, physics: "none", castShadow: false, receiveShadow: true, feetPosition: { x: p.x, y: y - F.depth - 0.2, z: p.z },
      primitive: { kind: "box", width: 900, height: 0.2, depth: 900 }, material: sea(F.color,.75), state: { y } });
    const w = ctx.getObject(ps.tideFloodId); if (w) animate(ctx, w, { "feetPosition.y": y - 0.1 }, { duration: 4, easing: "easeOutCubic" });
    ps.tideFloodY = y; ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-ocean-wave-crash-roar.mp3", position: { ...p }, volume: 1, maxDistance: 400 });
    for (const pl of ctx.place.players) ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 5, z: pl.feetPosition.z }, text: "THE FIELD FLOODS · FLY", color: "#7fe8d0", size: 1.4 }, { audience: { player: pl.id } });
  }
  const R = ctx.place.state.arc, city = ctx.place.id === "main" || ctx.place.name === "main" || (R && R.planet === "neptune" && R.kind === "planet"); // Neptune's science-base city was built for the tide (creator 2026-12-08: "the city would just be prepared and know somebody messed up and maybe start laughing")
  if (city && now >= (ps.tideLaughAt ?? 0)) { ps.tideLaughAt = now + 12000;
    for (const pl of ctx.place.players) { ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-big-crowd-of-people-laughing-hard-belly-laughs.mp3", position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 20, z: pl.feetPosition.z }, volume: 0.55, refDistance: 40, maxDistance: 300 }, { audience: { player: pl.id } });
      ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 7, z: pl.feetPosition.z }, text: "the base is laughing at you", color: "#c8fff4", size: 0.8 }, { audience: { player: pl.id } }); } }
  ps.tideFloodUntil = now + F.seconds * 1000 - 2000;
  if (me.session.floodLead !== now && ps.tideFloodBy && ps.tideFloodBy !== me.id && ctx.getObject(ps.tideFloodBy)) return; // one warden deals the trickle
  ps.tideFloodBy = me.id;
  const fy = ps.tideFloodY ?? (p.y + F.depth);
  if ((F.chip || F.staggerMs) && now >= (me.session.floodChipAt ?? 0)) { me.session.floodChipAt = now + (F.chipEveryMs ?? 3000); // the sea hits every grounded mech on the field, not just pilots (creator 2026-12-08: "damage slightly and stagger. maybe not instantly destroy"): a chip that never kills, a short stagger; the warden's own pantheon swims in it
    for (const o of ctx.query({ tags: ["enemy"], radius: 450, center: p })) { const os = o.state ?? {};
      if (o.id === me.id || os.dead || (os.hp ?? 0) <= 1 || ENEMIES[os.kind]?.pantheon === E.pantheon || o.feetPosition.y > fy - 0.3) continue;
      if (F.chip) os.hp = Math.max(1, os.hp - F.chip); os.stunUntil = Math.max(os.stunUntil ?? 0, now + (F.staggerMs ?? 900));
      const at = { x: o.feetPosition.x, y: o.feetPosition.y + 3, z: o.feetPosition.z };
      ctx.emit("damageNumber", { position: at, text: F.chip ? `SWAMPED ${F.chip}` : "SWAMPED", color: "#7fe8d0", size: 0.8 });
      ctx.emit("shake", { target: o.id, intensity: 0.3, duration: 0.5 }); } }
  for (const pl of ctx.place.players) { if (pl.state?.dead || !pl.state?.frame || HELD(ctx, pl) || pl.feetPosition.y > fy - 0.3) continue;
    if (F.dps) { pl.state.hp -= fin(F.dps); pl.state.hitBy = me.id; pl.state.hitAt = ctx.now(); pl.state.hitKind = "TIDE FLOOD"; } // creator ruling: floods stagger only, dps 0 in data
    if (F.stagger) pl.state.stgAdd = (pl.state.stgAdd ?? 0) + F.stagger; // the wave fills the stagger meter with no HP lost (player.js drains stgAdd)
    ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 2, z: pl.feetPosition.z }, ...(F.dps ? { value: F.dps } : { text: "SWAMPED · FLY" }), color: "#7fe8d0", size: 0.7 }, { audience: { player: pl.id } }); }
}


// ---- PLANET WARDENS (creator 2026-12-08: "Each planet should have a warden from their defence forces"). Numbers in lib/data/wardens.yml, all Savi's picks.
function isWarden(s) { return /^(army|minion)_/.test(s.kind ?? ""); }
function wardenMul(E, wm) {
  const W = WARD[E.pantheon]; if (!W) return E;
  if (wm[0] === "g") { const g = +wm.slice(1) || 1, sp = 1 + (g - 1) * W.speedPer, dm = 1 + (g - 1) * W.dmgPer; // JUPITER: bigger is faster and heavier
    return { ...E, speed: E.speed * sp, damage: Math.round((E.damage ?? 0) * dm), height: E.height * g, width: E.width * g, radius: E.radius * g, range: (E.range ?? 0) * Math.sqrt(g), reach: E.reach ? E.reach * g : E.reach }; }
  if (wm === "b") return { ...E, speed: E.speed * W.speed, damage: Math.round((E.damage ?? 0) * W.dmg), cooldownMs: Math.round((E.cooldownMs ?? 1500) / W.rate) }; // MARS berserk
  return E;
}
function wPilots(ctx, at, r) { return ctx.place.players.filter((q) => !q.state?.dead && q.state?.frame && !HELD(ctx, q) && Math.hypot(q.feetPosition.x - at.x, q.feetPosition.z - at.z) < r && Math.abs(q.feetPosition.y - at.y) < r); }
function wHurt(ctx, me, E, q, dmg, label, color) {
  const taken = Math.round(dmg * sapOut(ctx, me.state) * guardMul(q.state, q, me.feetPosition, true, undefined, E.height, "ranged"));
  q.state.hp -= fin(taken); q.state.hitBy = me.id; q.state.hitAt = ctx.now(); q.state.hitKind = label;
  ctx.emit("damageNumber", { position: { x: q.feetPosition.x, y: q.feetPosition.y + 2, z: q.feetPosition.z }, value: taken, color });
}
function wSlow(q, now, ms, mul) { q.state.tangledUntil = Math.max(q.state.tangledUntil ?? 0, now + ms); q.state.tangleSlow = mul; q.state.tangledBy = null; }
const WELL_FX = `fx
pop dust rate=?mobile:20|40 on=disc(%r|10) life=.6..1.2 v=<0,-1,0>*(2..4) size=.15..0.35 acc=drag(1) col=<.6,.45,1> a=0>.6:.4>0 sz=$size r=sprite(soft-disc,add)
pop glow n=1 r=light(<.55,.4,1>,6,%r|10)`;
const IGNITE_FX = `fx
pop flash burst=1 life=.35 size=1 sz=18*(1>2.4) col=hdr(6,4.5,3) a=1>0 r=sprite(soft-disc,add)
pop plasma burst=60..80 life=.5..1.1 v=sdir()*(14..30) size=.3..0.7 acc=drag(1.6) col=hdr(4,2.6,6)>hdr(1.4,.6,2) a=1>0 sz=$size r=sprite(ember,add,velocity,.05)
pop glow burst=1 life=.6 r=light(<1,.8,1>,80,40)`;
const ROSE_FX = `fx
pop petals burst=50..70 on=disc(2) life=1..1.8 v=radial(8..16)+up(1..3) size=.15..0.3 spin=-6..6 acc=drag(1.4)+grav()*.2 col=<1,.45,.7>><.8,.2,.45> a=1>.7:1>0 sz=$size rot=$age*$spin r=sprite(soft-disc,alpha)
pop glow burst=1 life=.5 r=light(<1,.5,.75>,25,35)`;
const STEAM_FX = `fx
pop steam burst=24 on=disc(1.5) life=1.2..2 v=up(5..9)+sdir()*1.5 size=1..2 acc=buoy(.6)+drag(1.2) col=<.85,.82,.8> a=0>.45:.3>0 sz=$size*(.6>2.4) r=sprite(smoke-puff,alpha)
pop sparks burst=20 life=.4..0.8 v=sdir()*(4..8)+up(3) size=.04..0.08 acc=grav()+drag(.8) col=hdr(5,2,.4) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)`;
const BLINK_FX = `fx
pop drops burst=30..40 on=sphere(1.5) life=.4..0.8 v=sdir()*(3..7) size=.12..0.28 acc=grav()*.6+drag(1.5) col=hdr(2.4,2.5,2.7)><.6,.62,.68> a=1>0 sz=$size floor=stick r=sprite(soft-disc,alpha)
pop flash burst=1 life=.15 size=1 sz=4 col=hdr(3,3.2,3.6) a=1>0 r=sprite(soft-disc,add)`;
const RISE_FX = `fx
pop smoke burst=30 on=disc(3) life=1.4..2.4 v=up(3..6)+sdir()*1 size=1..2.2 acc=buoy(.5)+drag(1) col=<.12,.08,.2> a=0>.7:.4>0 sz=$size*(.6>2) r=sprite(smoke-puff,alpha)
pop souls burst=14 on=disc(2) life=1..1.6 v=up(6..10)+sdir()*1 size=.2..0.4 acc=drag(.8) col=hdr(1.5,3.5,4) a=1>0 sz=$size r=sprite(ember,add,velocity,.04)
pop glow burst=1 life=1 r=light(<.5,1,1>,30,20)`;
// A single cast per patch of ground. The short-lived tell holds the zone's cooldown
// even if the caster dies; only the living, active caster can resolve its own mark.
const CIRCLE = {
  crescent: `fx
pop rim burst=80 on=arc(%r|7) life=%t|1.2 size=.3..0.7 sz=$size*(.5>1>1.4) a=.7>1 col=hdr(.35,1.6,3) r=sprite(soft-disc,add)
pop crescent burst=56 on=arc(%r|7,2.5,.25) life=%t|1.2 acc=vortex(21)+attract(12) v=up(.6..1.8) size=.25..0.65 sz=$size a=1>.9:.9>0 col=hdr(.65,2.1,4) r=sprite(ember,add,velocity,.035)`,
  hearth: `fx
pop hearth burst=80 on=arc(%r|17) life=%t|2 size=.45..1 sz=$size a=.55>.85>0 col=hdr(.4,2.6,1.2) r=sprite(soft-disc,add)
pop cinders burst=45 on=disc(3) life=%t|2 v=up(1..3) acc=vortex(4) size=.16..0.4 sz=$size a=1>.8>0 col=hdr(3,1.4,.35)>hdr(.4,3,1) r=sprite(ember,add,velocity,.025)`,
  corona: `fx
pop rim burst=150 on=arc(%r|19) life=%t|1.6 size=.5..1 sz=$size*(.8>1.5) a=.7>1 col=hdr(3,.45,.05)>hdr(5,2,.2) r=sprite(soft-disc,add)
pop crown burst=64 on=arc(3) life=%t|1.6 v=up(.7..2) size=.35..0.8 sz=$size*(.6>1.4) a=.7>1 col=hdr(3,.5,.1)>hdr(6,3,.7) r=sprite(flame-wisp,add)
pop core burst=1 life=%t|1.6 v=up(2) sz=1>4>7 a=.3>.95 col=hdr(4,.7,.15)>hdr(5,3,.6) r=sprite(soft-disc,add)`
};
const MOON_SNAP = `fx
pop sweep burst=52 on=arc(%r|7) life=.35 v=radial(-18)+up(3) size=.3..0.6 sz=$size a=1>0 col=hdr(.65,2,4) r=sprite(ember,add,velocity,.03)`;
const REPAIR = `fx
pop sparks burst=12 on=disc(1.5) life=.45..0.7 v=up(2..6) size=.15..0.38 sz=$size a=1>0 col=hdr(.4,3,1.1) r=sprite(ember,add,velocity,.025)`;
function circleTarget(ctx,s,q,pilot,heal,now) {
  const t=q.state;
  if (!t || t.dead || !(t.hp>0) || t.neutral || t.surrendered || t.shadow || t.faction==='watch' || now<(t.allyUntil??0)) return false;
  if (pilot && (!t.frame || HELD(ctx,q) || now<(t.landUntil??0) || now<(t.safeUntil??0) || now<(t.splitUntil??0))) return false;
  if (heal) return (s.faction || t===s) && t.faction===s.faction && !t.undead && !t.zombie && !t.junk && t.hp<t.maxHp &&
    (!s.godId || !t.godId || s.godId===t.godId);
  return (pilot || !!t.faction) && (!s.faction || s.faction!==t.faction) && !(s.godId && s.godId===t.godId) && !(s.faction==='sks' && (t.ally || t.edf || (pilot&&!t.faction)));
}
function circleIn(at,q,r) {
  const p=q.feetPosition; return Math.hypot(p.x-at.x,p.y-at.y,p.z-at.z)<=r;
}
function circlePower(ctx,me,s,E,W,tgt,unitTgt,now,vy) {
  const moon=W.kind==='crescent', heal=W.kind==='hearth', ss=me.session, p=me.feetPosition;
  if (s.neutral || s.junk || s.undead || s.zombie || s.faction==='watch') { ss.wardCast=null; return false; }
  let c=ss.wardCast;
  if (!c) {
    if (now<(s.wNext??0) || now<(ss.wardScan??0)) return false;
    ss.wardScan=now+W.scanMs;
    if (!circleTarget(ctx,s,tgt,!unitTgt,false,now) || !circleIn(p,tgt,W.range)) return false;
    const at={...(moon?tgt.feetPosition:p)}, tag='ward-'+W.kind;
    if (ctx.query({tags:[tag],center:at,radius:W.radius*2}).length) return false;
    if (heal) {
      if (![me,...ctx.query({tags:['enemy'],center:p,radius:W.radius})].some(o=>circleTarget(ctx,s,o,false,true,now)&&canReach(ctx,p,o,me.id))) return false;
    } else if (!canReach(ctx,p,tgt,me.id)) return false;
    s.wNext=now+W.everyMs;
    c=ss.wardCast={at,due:now+W.tellMs,left:W.beats??1,side:s.faction};
    const t=(W.tellMs+(c.left-1)*(W.stepMs??0))/1000, position={...at,y:at.y+.45};
    ctx.spawn({tags:[tag],feetPosition:position,lifetime:W.lockMs/1000,fx:{script:CIRCLE[W.kind],params:{r:W.radius,t}}});
    ctx.emit('damageNumber',{position:{...at,y:at.y+(moon?3:E.height+1)},text:W.call,color:W.color,lifetime:t});
    ctx.emit('playSound',{position,clip:W.sound,volume:.8,maxDistance:85});
    ctx.emit('highlightSet',{target:me.id,color:W.color,style:'pulse',duration:t});
  }
  // No delayed surprise after a hold, retreat, conversion or a lost target.
  const at=c.at;
  if (c.side!==s.faction || now>c.due+W.graceMs || (!moon && !circleIn(at,me,3))) { ss.wardCast=null; return false; }
  me.velocity={x:0,y:vy,z:0};
  if (now<c.due) return true;
  if (--c.left>0) c.due=now+W.stepMs; else ss.wardCast=null;
  const position={...at,y:at.y+1.5};
  if (!heal) {
    ctx.emit('fx',{position,script:moon?MOON_SNAP:IGNITE_FX,params:{r:W.radius}});
    if (moon) ctx.emit('slash',{position,shape:'crescent',size:W.radius});
    else ctx.emit('shockwave',{position,speed:40,thickness:2,intensity:.55});
    ctx.emit('playSound',{position,clip:W.release,volume:.8,maxDistance:95});
  }
  const apply=(q,pilot)=>{
    if (!circleIn(at,q,W.radius) || !circleTarget(ctx,s,q,pilot,heal,now) || !canReach(ctx,p,q,me.id)) return;
    const u=q.state, pos={...q.feetPosition,y:q.feetPosition.y+2};
    if (heal) {
      const gain=Math.min(u.maxHp-u.hp,W.cap,Math.ceil(u.maxHp*W.repair));
      u.hp+=gain;
      ctx.emit('fx',{position:pos,script:REPAIR});
      ctx.emit('damageNumber',{position:pos,text:`+${gain} HP`,color:W.color}); return;
    }
    const dmg=W.damage*sapOut(ctx,s);
    if (pilot) {
      if (u.parry) return;
      const taken=fin(Math.round(dmg*guardMul(u,q,p,false,pos,E.height,'ranged')));
      if (taken<=0) return;
      u.hp-=taken; u.hitBy=me.id; u.hitAt=now; u.hitKind=W.name;
      ctx.emit('damageNumber',{position:pos,value:taken,color:W.color});
      if (moon && now>=(u.tangledUntil??0) && !guarded(u,q,p)) wSlow(q,now,W.slowMs,W.slow);
    } else if (hurt(ctx,me.id,q.id,Math.round(dmg),pos,false,W.name) && moon && now>=(u.slowUntil??0)) {
      u.slowUntil=now+W.slowMs; u.slowMul=W.slow;
    }
  };
  if (heal) apply(me,false);
  for (const q of ctx.place.players) apply(q,true);
  for (const o of ctx.query({tags:['enemy'],center:at,radius:W.radius})) if (o.id!==me.id && !o.state.frame && !o.tags.includes('vs')) apply(o,false);
  return true;
}
function warden(ctx, me, s, E, W, tgt, unitTgt, d, nx, nz, now, vy) {
  if (CIRCLE[W.kind]) return circlePower(ctx,me,s,E,W,tgt,unitTgt,now,vy);
  const p = me.feetPosition, ss = me.session;
  if (W.kind === "time") { // SATURN: time pools into gravity wells; everything inside crawls
    if (now >= (s.wNext ?? 0) && d < W.range) { s.wNext = now + W.everyMs; const at = { x: tgt.feetPosition.x, y: tgt.feetPosition.y, z: tgt.feetPosition.z };
      ctx.spawn({ tags: ["gravwell"], lifetime: W.ms / 1000, physics: "none", castShadow: false, feetPosition: { x: at.x, y: at.y - W.radius * 0.35, z: at.z }, primitive: { kind: "sphere", radius: W.radius }, material: { color: W.color, emissive: W.color, emissiveIntensity: 1.2, transparent: true, opacity: 0.22, side: "double" }, fx: { script: WELL_FX, params: { r: W.radius } } });
      (ss.wells ??= []).push({ ...at, until: now + W.ms });
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-gravity-well-deep-hum-warp.mp3", position: at, volume: 0.9 });
      clog(ctx, `${E.name} drops a GRAVITY WELL · get out of the purple`, W.color); }
    if (ss.wells?.length && now >= (ss.wellTick ?? 0)) { ss.wellTick = now + 400; ss.wells = ss.wells.filter((w) => w.until > now);
      for (const w of ss.wells) { for (const q of wPilots(ctx, w, W.radius)) wSlow(q, now, 600, W.slow);
        for (const o of ctx.query({ tags: ["enemy"], radius: W.radius, center: w })) { const os = o.state ?? {}; if (o.id === me.id || ENEMIES[os.kind]?.pantheon === E.pantheon || os.dead) continue; os.slowUntil = now + 600; os.slowMul = W.unitSlow; } } }
    return false;
  }
  if (W.kind === "growth") { // JUPITER: swells as it fights, faster and heavier; at the cap the failed star ignites
    s.grow ??= 1;
    if (now >= (s.wNext ?? 0)) { s.wNext = now + W.stepMs;
      if (s.grow >= W.max) { // IGNITION (creator asked for a cap): a blast, then it shrinks back and stands stunned
        const I = W.ignite, R = I.radius, at = { x: p.x, y: p.y + E.height * 0.5, z: p.z };
        ctx.emit("fx", { position: at, script: IGNITE_FX }); ctx.emit("shockwave", { position: at, speed: 45, thickness: 4, intensity: 1 });
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-plasma-star-ignition-explosion.mp3", position: at, volume: 1, maxDistance: 400 });
        ctx.emit("screenShake", { intensity: 0.6, duration: 0.6 }, { audience: { nearby: p, radius: R * 3 } });
        for (const q of wPilots(ctx, p, R)) wHurt(ctx, me, E, q, I.damage, "GROWTH WARDEN IGNITION", "#ffe08a");
        for (const o of ctx.query({ tags: ["enemy"], radius: R, center: p })) if (o.id !== me.id && ENEMIES[o.state?.kind]?.pantheon !== E.pantheon && !o.state?.dead) hurt(ctx, me.id, o.id, I.damage, o.feetPosition, true, "IGNITION");
        s.grow = 1; delete s.wm; me.scale = 1; s.stunUntil = now + I.stunMs; s.wNext = now + I.stunMs + W.stepMs;
        clog(ctx, `${E.name} IGNITES · it's burnt out for ${I.stunMs / 1000}s, HIT IT`, "#ffe08a");
        ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 8, z: p.z }, text: "BURNT OUT!", color: "#ffe08a", size: 1.4 });
        return true; }
      s.grow = Math.min(W.max, +(s.grow + W.step).toFixed(2)); s.wm = "g" + s.grow; me.scale = s.grow;
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-mech-power-surge-swell.mp3", position: { ...p }, volume: 0.6, pitch: 1.3 - s.grow * 0.15 });
      if (s.grow >= W.max) { clog(ctx, `${E.name} is going CRITICAL · get clear`, "#ffb02a"); ctx.emit("highlightSet", { target: me.id, color: "#ffe08a", style: "pulse", duration: W.stepMs / 1000 }); } }
    const A = W.arc; // the static off the swelling: a short plasma arc at mid range
    if (A && d >= A.min && d <= A.max * Math.sqrt(s.grow) && now >= (s.arcAt ?? 0)) { s.arcAt = now + A.everyMs; plasmaArc(ctx, me, E, tgt, unitTgt, Math.round(A.damage * s.grow), A.color); }
    return false;
  }
  if (W.kind === "forge") { // MARS: heat builds, berserk, then it vents and stands open
    if (s.wm === "b") { if (now >= (s.berserkUntil ?? 0)) { delete s.wm; s.heat = 0; s.stunUntil = now + W.ventMs;
        ctx.emit("fx", { position: { x: p.x, y: p.y + E.height * 0.7, z: p.z }, script: STEAM_FX }); ctx.emit("highlightClear", { target: me.id });
        ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-steam-vent-hiss-blast.mp3", position: { ...p }, volume: 1 });
        clog(ctx, `${E.name} is VENTING · it's open, hit it`, "#ffd0a0"); return true; } return false; }
    if (now >= (ss.heatAt ?? 0)) { ss.heatAt = now + 1000; s.heat = (s.heat ?? 0) + W.heatPerSec + ((s.lastHurtAt ?? -1e9) > now - 1000 ? W.heatPerHit : 0);
      if (s.heat >= W.max) { s.wm = "b"; s.berserkUntil = now + W.berserkMs; ctx.emit("highlightSet", { target: me.id, color: "#ff4a1a", style: "glow", duration: W.berserkMs / 1000 });
        ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-forge-furnace-roar-ignite.mp3", position: { ...p }, volume: 1 });
        ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 7, z: p.z }, text: "BERSERK!", color: "#ff4a1a", size: 1.3 }); clog(ctx, `${E.name} goes BERSERK · back off for ${W.berserkMs / 1000}s`, "#ff4a1a"); } }
    return false;
  }
  if (W.kind === "rose") { // VENUS: a charm bloom holds everyone near, thorns prick, it drinks the admiration
    if (now >= (s.wNext ?? 0) && d < W.radius) { s.wNext = now + W.everyMs; const at = { x: p.x, y: p.y + 2, z: p.z };
      ctx.emit("fx", { position: at, script: ROSE_FX }); ctx.emit("shockwave", { position: at, speed: 25, thickness: 2, intensity: 0.4 });
      ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-magic-charm-chime-bloom.mp3", position: at, volume: 1 });
      const hit = wPilots(ctx, p, W.radius); for (const q of hit) { wSlow(q, now, W.slowMs, W.slow); wHurt(ctx, me, E, q, W.thorn, "ROSE WARDEN THORNS", W.color);
        ctx.emit("screenFlash", { color: W.color, duration: 0.3, intensity: 0.25 }, { audience: { player: q.id } }); }
      if (hit.length) { s.hp = Math.min(s.maxHp ?? s.hp, s.hp + Math.round((s.maxHp ?? 0) * W.heal)); clog(ctx, `${E.name}'s CHARM holds you · fight it from range`, W.color); } }
    return false;
  }
  if (W.kind === "quicksilver") { // MERCURY: blinks past you, splits at half
    if (!s.split && !s.splitDone && (s.hp ?? 0) < (s.maxHp ?? 1) * W.splitAt && (s.hp ?? 0) > 0) { s.splitDone = true; const half = Math.max(1, Math.round(s.hp / 2)); s.hp = half;
      (ctx.place.state.qsplit ??= {})[me.id] = { kind: s.kind, size: s.size ?? 1, x: p.x + nz * 4, z: p.z - nx * 4, y: p.y, hp: half, faction: s.faction ?? "defence", godId: s.godId ?? null };
      ctx.emit("fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: BLINK_FX }); clog(ctx, `${E.name} SPLITS in two`, "#dfe6f0"); }
    if (now >= (s.wNext ?? 0) && d > W.min) { s.wNext = now + W.everyMs;
      const to = { x: tgt.feetPosition.x + nx * W.behind, y: tgt.feetPosition.y + 0.5, z: tgt.feetPosition.z + nz * W.behind };
      ctx.emit("fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: BLINK_FX }); me.feetPosition = to; me.velocity = { x: 0, y: 0, z: 0 };
      ctx.emit("fx", { position: { x: to.x, y: to.y + 2, z: to.z }, script: BLINK_FX });
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-liquid-metal-blink-splash.mp3", position: to, volume: 0.9 });
      s.nextAtk = Math.min(s.nextAtk ?? now, now + 300); return true; }
    return false;
  }
  return false;
}
function plasmaArc(ctx, me, E, tgt, unitTgt, dmg, color) {
  const p = me.feetPosition, eye = { x: p.x, y: p.y + E.height * 0.85, z: p.z };
  const th = unitTgt ? (sized(ENEMIES[tgt.state.kind], tgt.state.size)?.height ?? 3) * 0.5 : 1.3, aim = { x: tgt.feetPosition.x, y: tgt.feetPosition.y + th, z: tgt.feetPosition.z };
  const v = { x: aim.x - eye.x, y: aim.y - eye.y, z: aim.z - eye.z }, l = Math.hypot(v.x, v.y, v.z) || 1;
  const los = raycast(ctx, eye, { x: v.x / l, y: v.y / l, z: v.z / l }, { distance: l + 1, ignoreEntities: [me.id], physicsOnly: true });
  if (!los || los.id !== tgt.id) return; // walls cut it
  const mid = { x: (eye.x + aim.x) / 2, y: (eye.y + aim.y) / 2 + 0.8, z: (eye.z + aim.z) / 2 };
  ctx.spawn({ tags: ["eshot"], lifetime: 0.18, physics: "none", castShadow: false, feetPosition: mid, pivot: "center", rotation: { lookAt: aim, include: ["yaw", "pitch"] }, scale: { x: 1, y: 1, z: l },
    primitive: { kind: "box", width: 0.35, height: 0.35, depth: 1 }, material: { color, emissive: color, emissiveIntensity: 14 } });
  ctx.emit("fx", { position: aim, script: TESLA_SPARK, params: { k: 1.2 } });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-electric-arc-zap-short.mp3", position: aim, volume: 0.8, pitch: 0.7 });
  if (unitTgt) return hurt(ctx, me.id, tgt.id, dmg, aim, true, "PLASMA ARC");
  wHurt(ctx, me, E, tgt, dmg, "GROWTH WARDEN PLASMA ARC", color);
}
function abyssRise(ctx, me, s, E, W) { // PLUTO: drop it once and it gets back up
  const now = ctx.now(), p = me.feetPosition; s.risen = true; s.killCredited = false; s.hp = Math.round((s.maxHp ?? 4000) * W.riseHp); s.stunUntil = now + W.riseMs;
  me.velocity = { x: 0, y: 0, z: 0 };
  ctx.emit("fx", { position: { x: p.x, y: p.y + 1, z: p.z }, script: RISE_FX });
  ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-undead-rise-low-choir-groan.mp3", position: { ...p }, volume: 1 });
  ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 7, z: p.z }, text: "IT RISES AGAIN", color: "#9ff6ff", size: 1.4 });
  clog(ctx, `${E.name} gets back up · keep firing while it rises`, "#9ff6ff");
}
