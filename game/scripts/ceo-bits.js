// An executive's remote (creator 2026-12-07: "Bits/Funnels tech finally but low power"; office drones and trigram tiles).
// Leaves its mech, circles a pilot at 15-25 m, plinks through enemy-shot.js so walls stop it, can be shot down,
// flies home while its owner is staggered, falls when its owner does. Numbers ride in its state from arcade.yml warrant.ceo.bits.
const POP = `fx
pop flash burst=1 life=.12 size=1 sz=4 col=hdr(5,3.5,1.5) a=1>0 r=sprite(soft-disc,add)
pop bits burst=10..16 life=.5..1 v=sdir()*(4..9) size=.1..0.22 spin=-9..9 acc=grav()+drag(.6) col=<.25,.24,.28> a=1>.7:1>0 sz=$size rot=$age*$spin floor=bounce(.3) r=sprite(shard,alpha,velocity,.02)
pop sparks burst=14 life=.2..0.45 v=sdir()*(6..12) size=.05..0.1 acc=grav()*.5 col=hdr(5,3,1)>hdr(2,.6,.1) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop smoke burst=4 life=.8..1.4 v=sdir()*.8+up(.6) size=.6..1 acc=buoy(.4)+drag(1.4) col=<.3,.28,.27> a=0>.3:.3>.7:.15>0 sz=$size*(.6>2) r=sprite(smoke-puff,alpha)`;
function pop(ctx, p) { ctx.emit("fx", { position: { ...p }, script: POP }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-small-drone-explode-pop.mp3", position: { ...p }, volume: 0.7 }); }
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return;
  const me = ctx.self, s = me.state, ss = me.session, p = me.feetPosition, now = ctx.now();
  if (s.gone) return;
  const own = ctx.getObject(s.owner), ownDead = !own || own.state.dead || (own.state.hp ?? 0) <= 0;
  if ((s.hp ?? 0) <= 0 || ownDead) { s.gone = true; s.dead = true; // shot down, or its executive fell
    if (!ownDead && s.revealMs) own.state.revealUntil = now + s.revealMs; // RENN's colloid shorts out with each drone lost
    pop(ctx, p); ctx.destroy(me.id); return; }
  const home = now < (own.state.stunUntil ?? 0), op = own.feetPosition;
  if (now >= (ss.pickAt ?? 0)) { ss.pickAt = now + 1000; let best = 200, t = null; // the pilot nearest its executive
    for (const q of ctx.place.players) { if (q.state?.dead || q.state?.menu) continue; const d = Math.hypot(q.feetPosition.x - op.x, q.feetPosition.z - op.z); if (d < best) { best = d; t = q.id; } }
    ss.tgt = s.lockOn ?? t; } // lockOn: a target written into its state wins (a decoy, a scripted beat)
  const tg = !home && (s.lockOn ?? ss.tgt) ? ctx.getObject(s.lockOn ?? ss.tgt) : null, a = now / 1000 * 0.9 + s.seed * 6.283;
  let g, aim;
  if (tg) { const f = tg.feetPosition, r = s.r0 + (s.r1 - s.r0) * (0.5 + 0.5 * Math.sin(now / 2300 + s.slot * 1.7));
    g = { x: f.x + Math.cos(a) * r, y: f.y + s.h0 + (s.h1 - s.h0) * (0.5 + 0.5 * Math.sin(now / 1700 + s.slot * 2.1)), z: f.z + Math.sin(a) * r }; aim = { x: f.x, y: f.y + 2.5, z: f.z }; }
  else { g = { x: op.x + Math.cos(a * 2) * 3.5, y: op.y + 8 + Math.sin(a * 3) * 0.5, z: op.z + Math.sin(a * 2) * 3.5 }; aim = { x: op.x, y: op.y + 4, z: op.z }; }
  const dx = g.x - p.x, dy = g.y - p.y, dz = g.z - p.z, d = Math.hypot(dx, dy, dz), step = Math.min(d, (s.speed ?? 34) * dt * Math.min(1, d / 6 + 0.15));
  if (d > 0.02) me.feetPosition = { x: p.x + dx / d * step, y: p.y + dy / d * step, z: p.z + dz / d * step };
  me.rotation = { lookAt: aim, include: ["yaw", "pitch"] };
  if (!tg) { ss.fireAt = now + 800; return; }
  if (ss.fireAt == null) ss.fireAt = now + 600 + s.slot * (s.fireMs / s.n);
  if (now < ss.fireAt) return;
  ss.fireAt = now + s.fireMs * (0.85 + ctx.random() * 0.3);
  const ex = aim.x - p.x, ey = aim.y - (p.y + 0.8), ez = aim.z - p.z, el = Math.hypot(ex, ey, ez) || 1; if (el > 70) return;
  const sp = s.shotSpeed ?? 55, o = { x: p.x + ex / el * 1.6, y: p.y + 0.8 + ey / el * 1.6, z: p.z + ez / el * 1.6 };
  ctx.spawn({ tags: ["eshot", "arcstage"], lifetime: 3, physics: "none", feetPosition: o, castShadow: false, primitive: { kind: "sphere", radius: 0.22 }, material: { color: s.color, emissive: s.color, emissiveIntensity: 8 },
    behavior: "scripts/enemy-shot.js", state: { vel: { x: ex / el * sp, y: ey / el * sp, z: ez / el * sp }, dmg: s.dmg, ownerId: s.owner, ownerH: 5, dtype: "bolt", color: s.color, faction: s.faction ?? null, name: `${s.ownerName}'s REMOTE` } });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3", position: o, volume: 0.35, pitch: 1.6 });
}
