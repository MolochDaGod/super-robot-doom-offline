import { pilotPad } from "./lib/pilot-pad.js";
// The player's own movement: WASD relative to the camera's aim, jump, gravity: on the
// character controller. A body is three writes: feetPosition puts it there, velocity asks the
// controller to take it there (held until the next write: it slides, steps and grounds), forces
// push until null. Numbers live in lib/data/player.yml; gravity is the PLACE's
// (places/<p>/config.yaml gravity:), so a district that declares its own pulls on you the
// moment you step in. The body arrives dressed by the join: the template's model, else the card's
// avatar, and its own file carries Idle, Walk, Run, Sprint, Jump; any other clip is an address on a
// mixer channel (anim.sit = "cdn/clip-sit-loop.glb": →animations).
import PLAYER from './lib/data/player.yml'
const quietEmit = (ctx, name, ...a) => { const st = ctx.self?.state; if (st?.menu || (ctx.self?.place === "arcade" && ctx.place?.state?.arc?.phase === "hangar" && (st?.storyTrain || st?.hgLaunch))) return null; return ctx.emit(name, ...a); }; // paused or in the hangar menu: the mech is silent (creator 2026-11-29: "or making any noise at all while paused")
const ICE = PLAYER.ice ?? { slow: 0.6, slowMs: 2000, freezeChance: 0.25, maxMs: 4000, need: 6, movePts: 1, meleePts: 3 } // ice/daze struggle-out (creator 2026-11-28)
import { raycast } from 'builtin/physics'
import { current, FRAMES } from './lib/frames.js'
import { hurt } from './lib/combat.js'
import { clog } from './lib/clog.js'
import { roofLoad } from './lib/roof-load.js'
import { stompBit } from './lib/citybit.js'
const boost0 = (m) => PLAYER.vision.speed + PLAYER.mach.perMach * Math.max(0, m - 1)
// After Image's ghosts: tall red ghosts of the mech left standing where it just was, fading as it runs on
const GHOSTS = `fx
pop ghost rate=?mobile:14|26 on=disc(.5) life=.35..0.55 v=up(3.5..5) size=2.6..3.4 col=hdr(2.6,.35,.3) a=.42>0 sz=$size asp=.4 r=sprite(soft-disc,add)
pop streak rate=?mobile:10|18 on=disc(.9) life=.2..0.35 v=up(1..3) size=.8..1.4 col=hdr(3,1.4,1.2) a=.6>0 sz=$size*(1>.3) r=sprite(ember,add)`

// GATOROBO LION's run (creator 2026-12-09): each Mach adds gold trails; at Mach 5 she is a ball of gold, its head round, its body stretched down and back
const lionFx = (m) => { m = Math.max(1, Math.min(5, m | 0)); const r = (n) => `?mobile:${Math.round(n * m * 0.5)}|${n * m}`
  return `fx
pop ghost rate=${r(8)} on=disc(.35).c(1.2) life=.35..0.6 v=up(.4..1) size=1.8..2.4 col=hdr(3,2.2,.5) a=${(0.18 + 0.06 * m).toFixed(2)}>0 sz=$size asp=.45 r=sprite(soft-disc,add)
pop trail rate=${r(14)} on=disc(${(0.3 + 0.12 * m).toFixed(2)}).c(${(0.4 + 0.3 * m).toFixed(2)}) life=${(0.25 + 0.1 * m).toFixed(2)}..${(0.4 + 0.14 * m).toFixed(2)} v=sdir()*.4 size=.12..0.24 col=hdr(4,2.8,.6)>hdr(2.4,1.2,.15) a=.85>0 sz=$size*(1>.3) r=sprite(ember,add)
pop spark rate=${r(6)} on=disc(.6).c(1.4) life=.3..0.6 v=sdir()*(1..2.5)+up(1) size=.04..0.09 acc=drag(1.5) col=hdr(5,3.6,1) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)` + (m >= 5 ? `
pop orb n=?mobile:30|60 on=sphere(1.25).c(2.0) life=.18..0.3 v=sdir()*.3 size=.9..1.4 col=hdr(3.4,2.5,.6) a=.35>0 sz=$size r=sprite(soft-disc,add)
pop tail n=?mobile:24|48 on=disc(.55).c(.9) life=.15..0.3 v=up(-.6) size=1..1.6 col=hdr(2.8,1.9,.4) a=.28>0 sz=$size asp=.35 r=sprite(soft-disc,add)
pop glow n=1 at=sphere(.1).c(1.8) life=.25 r=light(<1,.78,.3>,40,10)` : (m >= 3 ? `
pop halo n=?mobile:8|16 on=sphere(${(0.5 + 0.15 * m).toFixed(2)}).c(2.0) life=.2..0.3 v=sdir()*.2 size=.6..1 col=hdr(3,2.2,.5) a=${(0.08 * m).toFixed(2)}>0 sz=$size r=sprite(soft-disc,add)` : ''))
}
const lionRun = (st) => st.frame === 'gato' && st.mode === 1

// SOLARA NUIT is a MagiMech (creator 2026-12-04): her held dash sheds moon sparkles, never thruster flame
const MAGI = `fx
pop sparkle rate=?mobile:28|56 on=disc(1.8) life=.5..1.1 v=up(1..5)+sdir()*.9 size=.08..0.18 acc=drag(1.2) col=hdr(2.2,2.4,3.6)>hdr(2.8,1.8,3.4) a=0>.15:1>.6:.8>0 sz=$size*flick(9,.5) r=sprite(ember,add)
pop glint rate=?mobile:6|12 on=disc(1.4) life=.3..0.6 v=up(2..6) size=.3..0.5 col=hdr(3,3,4) a=1>0 sz=$size*(1>.2) r=sprite(soft-disc,add)`
const MAGI_GHOST = MAGI + `
pop ghost rate=?mobile:14|26 on=disc(.5) life=.35..0.55 v=up(3.5..5) size=2.6..3.4 col=hdr(2.6,.35,.3) a=.42>0 sz=$size asp=.4 r=sprite(soft-disc,add)`
const MAGI_PUFF = `fx
pop sparkle burst=8..12 life=.4..0.8 v=up(.5..2)+sdir()*1.4 size=.08..0.16 acc=drag(1.4) col=hdr(2.4,2.4,3.8) a=1>0 sz=$size*flick(9,.5) r=sprite(ember,add)`

// stagger: the vernier puff while thrust burns the meter down, and the off-balance sparks over the head
const VERNIER = `fx
pop jet burst=6..9 life=.25..0.45 v=up(-3..-1.5)+sdir()*1.5 size=.25..0.45 col=hdr(2.4,1.6,1) a=.8>0 sz=$size*(1>.3) r=sprite(soft-disc,add)
pop smoke burst=2..3 life=.6..1 v=up(.3..0.8)+sdir()*.8 size=.4..0.7 acc=drag(1.5) col=<.55,.55,.6> a=0>.3:.35>.7:.15>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,alpha)`
const DAZE = `fx
pop spark burst=5..8 life=.3..0.5 v=sdir()*(2..4) size=.05..0.09 acc=grav()*.4 col=hdr(4,2.2,.6) a=1>0 r=sprite(ember,add,velocity,.02)
pop ring burst=1 life=.35 size=1.6 col=hdr(2.6,1.3,.3) a=.6>0 sz=$size*(.5>1.3) r=sprite(soft-disc,add)`

// The keys' intent is this machine's alone: onInput writes it, update() reads it, nobody else does:
// and a value written to state rides the wire and the save on every tick it changes (the intent turns
// with the camera, so a running player would send a row a tick). ctx.self.session is this body's own
// scratch on this machine, never on the wire, gone with the body. Every script the body wears shares
// that one object, so this script keeps its intent under its own file name, where no other script's
// key lands.
function walkOf(ctx) {
  return (ctx.self.session['player.js'] ??= {})
}

const HGLOCK = (ctx) => { const st = ctx.self.state; if (ctx.self.place === 'arcade') { const a=ctx.place.state.arc; if(a?.phase==='brief' && !(a.wave>1)) return true; } return ctx.self.place === "arcade" && ctx.place?.state?.arc?.phase === "hangar" && !!(st?.storyTrain || st?.hgLaunch); }; // the Arcadia hangar menu holds the mech like a pause (creator 2026-11-30)
// STRIDE BY SIZE (creator 2026-12-08: "can the bigger guys step slightly farther than the others too? by size ratio?"):
// a frame taller than the reference eye walks (eye / ref)^pow faster, never slower, capped. numbers in player.yml stride, my picks
// THE THIRD WISH (creator 2026-12-08): dark = frozen, overdrive = faster pace and a longer stride; frames.yml djinn wishRave
export function raveOf(st, t) { const R = st?.wishRave; if (!R || st.frame !== 'djinn' || t >= R.until) return null; const W = FRAMES.djinn?.wishRave ?? {}; return t < R.from ? { dark: true, mul: 0 } : { dark: false, mul: (W.speed ?? 1) * (W.stride ?? 1) } }
export function strideOf(c) {
  const S = PLAYER.stride; if (!S || !c) return 1
  const eye = c.M?.eye ?? c.F?.eye ?? S.refEye
  const boost = Math.min(S.max, Math.max(1, Math.pow(eye / S.refEye, S.pow)))
  const base = c.speed ?? 1 // the boost never lifts a frame past the ceiling the speedsters run above (creator 2026-12-08: "you're not just flying forward faster than the speed-y guys")
  return Math.min(boost, Math.max(1, (S.ceiling ?? 9) / base))
}

export function onInput(ctx, input) {
  if (!ctx.self.state.frame || ctx.self.state.screen) return; // menu navigation belongs only to the panel
  input = pilotPad(ctx, input, "movement");
  if (ctx.self.state.warOpen || ctx.self.state.menu || HGLOCK(ctx) || raveOf(ctx.self.state, ctx.now())?.dark) input = { ...input, axes: { ...input.axes, moveX: 0, moveZ: 0 }, pressed: {}, held: {} } // the war table has the pad
  const facingSin = input.axes.aimYawSin ?? 0
  const facingCos = input.axes.aimYawCos ?? 1

  const moveX = Math.max(-1, Math.min(1, (ctx.self.state.padTank ? 0 : (input.axes.moveX ?? 0)) + // tank: left/right turns the mech (camera.js)
     (input.axes.tMoveX ?? 0) + (input.held?.strafeR ? 1 : 0) - (input.held?.strafeL ? 1 : 0))) // tank controls strafe on two shoulder chips (creator 2026-12-06)
  const moveZ = Math.max(-1, Math.min(1, (input.axes.moveZ ?? 0) + (input.axes.tMoveZ ?? 0))) // + the ONE HAND stick (ui-touch.js)
  const mag = Math.hypot(moveX, moveZ)
  const nx = mag > 1 ? moveX / mag : moveX
  const nz = mag > 1 ? moveZ / mag : moveZ

  // Where the keys point, at walking speed: the INTENT update() eases the body toward every tick.
  // Written as intent, never straight into velocity: a key is a level (full or nothing) and a body
  // that jumps to 6 m/s the tick a key lands overshoots every tap; the ease makes a tap a nudge.
  const c = current(ctx.self.state)
  const sp = PLAYER.walkSpeed * (c?.speed ?? 1) * (ctx.self.state.storyMul?.mob ?? 1) * strideOf(c) * (raveOf(ctx.self.state, ctx.now())?.mul ?? 1) // story MOBILITY; bigger frames stride farther
  const walk = walkOf(ctx)
  walk.moveIntent = {
    x: (facingCos * nx - facingSin * nz) * sp,
    z: -(facingSin * nx + facingCos * nz) * sp,
  }
  walk.space = ctx.self.state.frame === "junk" && !!ctx.self.state.spaceMode // SPACE MODE (creator 2026-11-28): JunkDog's D4 ball thrusters alone, flipped on G / B; every other frame walks and jumps as ever
  walk.fly = !!((c?.fly || walk.space) && input.held.jump && (ctx.self.state.en ?? 1) > 0) // verniers need EN: dry, the mech falls (creator 2026-11-29)
  { const vf = walk.fly && !ctx.self.grounded; if (!!ctx.self.session.vernier !== vf) ctx.self.session.vernier = vf; if (!!ctx.self.state.flying !== vf) ctx.self.state.flying = vf } // state.flying: the HUD's flying face (creator 2026-11-30) // player-gun.js burns EN while it holds
  walk.fwd = nz; walk.up = !!input.held.jump; walk.desc = !!input.held.descend; walk.down = !!((c?.fly || walk.space) && input.held.descend && !input.held.jump)
  { const thr = (walk.space || (c?.F?.thrusters && !ctx.self.grounded)) && (walk.fly || walk.down); if (thr !== !!walk.thrOn) { walk.thrOn = thr; for (const q of ctx.query({ tags: ["d4pod"] })) if (q.state?.owner === ctx.self.id) { const o = ctx.getObject(q.id); if (o) o.fx = { script: thr ? D4_BURN : D4_IDLE }; } } }
  { const lock = walk.freeze ?? walk.daze // ICE / DAZE (creator 2026-11-28): struggle out
    if (lock) { const d = (moveX > 0.5 ? 1 : moveX < -0.5 ? -1 : 0) * 3 + (moveZ > 0.5 ? 1 : moveZ < -0.5 ? -1 : 0)
      let pts = 0; if (d && d !== lock.dir) pts += ICE.movePts; lock.dir = d
      if (input.pressed.jump || input.pressed.dodge) pts += ICE.movePts
      if (input.pressed.melee) pts += ICE.meleePts
      if (pts) { lock.left -= pts; ctx.emit('shake', { target: ctx.self.id, intensity: 0.15, duration: 0.12 }); if (lock.left <= 0) walk.breakOut = true } } }
  walk.thrust = !!(input.held.jump || input.held.dodge) // vernier: held thrust burns stagger off (creator 2026-11-19)
  // dodge (shift / LT) is a burst of speed; Gate Robot's jet split rides the old change-gate button, R / LB (creator 2026-11-16)
  const now = ctx.now()
  { const st0 = ctx.self.state, SC = c?.M?.self // samurai's tap: a sweeping lunge along the look (creator 2026-11-25)
    if (input.pressed.fire && SC?.kind === 'samuraiCut' && SC.lunge && st0.ownSel && !st0.dead && !st0.armGate && now >= (st0.nextStrikeAt ?? 0) && (st0.en ?? 0) >= SC.en)
      walk.dash = { until: now + 220, x: -facingSin * SC.lunge, z: -facingCos * SC.lunge } }
  if (ctx.self.state.jetArmor && now > (ctx.self.state.jetArmorUntil ?? 0)) ctx.self.state.jetArmor = false
  for (const [act, D] of [['dodge', c?.dodge], ['transform', c?.split]]) {
    if (input.pressed[act] && D?.invulnMs && !ctx.self.state.dead && now < (walk.next?.[act] ?? 0)) { const s0 = ctx.self.state; s0.splitUntil = Math.max(s0.splitUntil ?? 0, now + D.invulnMs); continue } // samurai step mashed inside its cooldown still keeps you untouchable, so a fast thumb never opens a gap (creator #85546: dodge everything forever)
    if (!input.pressed[act] || !D || ctx.self.state.dead || now < (walk.next?.[act] ?? 0)) continue
    { const DE = PLAYER.dashEn ?? { base: 5, perSize: 1, classes: [2, 5, 7] }, eye = c?.M?.eye ?? c?.F?.eye ?? 6, cost = DE.base + DE.perSize * DE.classes.filter((h) => eye >= h).length, s1 = ctx.self.state // dash EN by size class (creator 2026-12-01)
      if (typeof s1.en === 'number') { if (s1.en < cost) { if (now > (walk.dryAt ?? 0)) { walk.dryAt = now + 800; ctx.emit('damageNumber', { position: { x: ctx.self.feetPosition.x, y: ctx.self.feetPosition.y + 3, z: ctx.self.feetPosition.z }, text: `NO EN · DASH ${cost}`, color: '#7fd0ff' }, { audience: { player: ctx.self.id } }) } continue } s1.en -= cost } }
    let dx = facingCos * nx - facingSin * nz, dz = -(facingSin * nx + facingCos * nz)
    if (!mag) { dx = -facingSin; dz = -facingCos }
    const l = Math.hypot(dx, dz) || 1
    walk.dash = { until: now + D.ms, x: dx / l * D.speed, z: dz / l * D.speed }
    if (D.blink) { // a teleport: gone here, there in the same beat, never through the arena's wall
      const p = ctx.self.feetPosition, hit = raycast(ctx, { x: p.x, y: p.y + 1, z: p.z }, { x: dx / l, y: 0, z: dz / l }, { distance: D.blink, physicsOnly: true, bodies: 'static' })
      const go = hit ? Math.max(0, hit.distance - 1.5) : D.blink
      ctx.emit('shockwave', { position: { x: p.x, y: p.y + 1, z: p.z }, speed: 18, thickness: 0.6, intensity: 0.4 })
      ctx.self.feetPosition = { x: p.x + dx / l * go, y: p.y + 0.2, z: p.z + dz / l * go }
      walk.dash = { until: now + 60, x: 0, z: 0 }
    }
    ;(walk.next ??= {})[act] = now + D.cooldownMs
    const s = ctx.self.state
    s.dodgeAt = now
    if (D.armorMs) { s.jetArmor = true; s.jetArmorUntil = now + D.armorMs; ctx.emit('damageNumber', { position: { x: ctx.self.feetPosition.x, y: ctx.self.feetPosition.y + 4, z: ctx.self.feetPosition.z }, text: D.name, color: '#ffd84a' }, { audience: { player: ctx.self.id } }) } // sun titan's jet: a quarter of every hit lands through the burst, super robot plating (creator 2026-11-25 #86935)
    if (D.invulnMs) { s.guardHp = now < (s.splitUntil ?? 0) && typeof s.guardHp === 'number' ? Math.max(s.guardHp, s.hp) : s.hp; s.splitUntil = now + D.invulnMs; /* a chained step keeps the chain's first health: hits that landed a moment ago still roll back (Savi 2026-11-30) */ s.splitAt = now; if (D.name !== 'SAMURAI STEP') s.xform = { from: s.mode, to: s.mode, at: now } } // the jets fly apart and reform in the same order (creator 2026-11-16)
    quietEmit(ctx, 'playSound', { clip: D.invulnMs ? 'cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3' : 'cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3', position: ctx.self.feetPosition, volume: 0.7 })
  }


  // combat recorder (creator 2026-11-22: "pull my combat data and tell it mimic this"): one log row per combat press, with the nearest foe and its pounce clock
  { const acts = ['fire', 'melee', 'dodge', 'transform', 'special', 'nextWeapon', 'prevWeapon', 'jump'].filter((a) => input.pressed[a])
    if (acts.length && !ctx.self.state.dead && ctx.self.state.frame) {
      const f = ctx.query({ tags: ['enemy'], radius: 120 })[0], p = ctx.self.feetPosition
      const foe = f ? `${f.tags.find((t) => t !== 'enemy') ?? '?'} d=${Math.hypot(f.feetPosition.x - p.x, f.feetPosition.z - p.z).toFixed(1)} hp=${Math.round(f.state?.hp ?? 0)}${f.state?.leapAt ? ` leap+${now - f.state.leapAt}ms` : ''}` : 'none'
      ctx.log(`[combat-rec] t=${now} frame=${ctx.self.state.frame}/${ctx.self.state.mode ?? ''} w=${ctx.self.state.weapon ?? ''} ${acts.join('+')} move=${nx.toFixed(2)},${nz.toFixed(2)} hp=${Math.round(ctx.self.state.hp ?? 0)} air=${!ctx.self.grounded} foe=${foe}`)
    } }

  // The jump is your y; x and z stay what the body did last tick (y reads 0 on the ground).
  // A seated body does not jump: the seat carries it, and a held y would lift it off the seat.
  if (input.pressed.jump && ctx.self.grounded && !ctx.self.parent) {
    const v = ctx.self.velocity
    ctx.self.velocity = { x: v.x, y: PLAYER.jumpSpeed * (c?.jump ?? 1), z: v.z }
  }
}

export function update(ctx, dt) {
  if (ctx.self.state.frame && ctx.self.state.menu && ctx.place.timeScale===0) {
    const v=ctx.self.velocity
    if(v && (v.x || v.y || v.z)) ctx.self.velocity={x:0,y:0,z:0}
    return
  }
  // Seated (attached to a hull, a mount): the seat carries the body: the legs rest.
  if (ctx.self.parent) return
  if (!ctx.self.state.frame || ctx.self.state.screen) {
    const w = walkOf(ctx), v = ctx.self.velocity
    if (!w.parked) {
      w.parked = true; w.moveIntent = null; w.dash = null; w.runFrom = null; w.pin = null
      w.fwd = 0; w.up = w.down = w.desc = w.thrust = w.fly = w.space = false
      ctx.self.session.vernier = ctx.self.session.runHeld = false
      if (ctx.self.state.flying) ctx.self.state.flying = false
    }
    if (v && (v.x || v.y || v.z)) ctx.self.velocity = { x: 0, y: 0, z: 0 }
    return
  }
  const chassis = current(ctx.self.state)
  if (walkOf(ctx).parked) walkOf(ctx).parked = false
  if (ctx.now() < (ctx.self.state.chimeHold ?? 0) && !ctx.self.state.dead) { ctx.self.velocity = { x:0, y:0, z:0 }; return }
  // A safe class never casts a roof ray. Measure the final descent, not the
  // fastest part of a dive that already ended in a powered landing.
  const load = ctx.self.place==='arcade' && ctx.place.state.arcCmd && !ctx.self.state.dead && !ctx.self.state.arcFree ? roofLoad(ctx.self.state) : 0
  const roofState=ctx.self.session
  if (!load) { if(roofState.fallV) roofState.fallV=0 }
  else if (!ctx.self.grounded) roofState.fallV=Math.min(0,ctx.self.velocity?.y??0)
  else {
    const now=ctx.now(), fv=-(roofState.fallV??0)
    roofState.fallV=0
    if(fv>6 || now >= (roofState.stepAt??0)) {
      roofState.stepAt=now+1000
      stompBit(ctx,ctx.self,fv>6?fv:0,load)
    }
  }
  { const hb = ctx.self.state.hitBy, ss = ctx.self.session // WHO HIT ME (Savi 2026-12-07, creator: hit hard by something unseen): the attacker glows red through walls 3 s and the log names it and its range
    if (ss.lastHitBy === undefined) ss.lastHitBy = hb ?? null // a fresh page: an old hit stays quiet
    else if (hb && hb !== ss.lastHitBy) { ss.lastHitBy = hb; const a = ctx.getObject(hb), me = ctx.self.feetPosition
      if (a && a.feetPosition) { const d = Math.round(Math.hypot(a.feetPosition.x - me.x, a.feetPosition.z - me.z)), nm = a.state?.kind ?? (a.tags ?? [])[1] ?? 'unknown'
        ctx.emit('highlightSet', { target: hb, color: '#ff2a20', style: 'xray', duration: 3, width: 3 }, { audience: { player: ctx.self.id } })
        clog(ctx, `HIT BY ${String(nm).replace(/_/g, ' ').toUpperCase()} · ${d} m ${a.visible === false ? '· HIDDEN' : ''}`, '#ff5040', ctx.self.id, 'whohit') }
      else clog(ctx, `HIT BY ${String(ctx.self.state.hitKind ?? 'a shot').replace(/_/g, ' ').toUpperCase()} · its shooter already gone (blew up or left)`, '#ff5040', ctx.self.id, 'whohit') } }
  if (ctx.self.state.menu || (ctx.place.state?.pz && ctx.self.state.frame && ctx.self.state.goGen !== ctx.place.state.pz.gen && ctx.self.place !== "practice") || HGLOCK(ctx)) { const v0 = ctx.self.velocity; if (v0 && (v0.x || v0.y || v0.z)) ctx.self.velocity = { x: 0, y: 0, z: 0 }; return } // PAUSED (creator 2026-11-29): the mech holds dead still, no drift, no fall, no thrust
  // What the body did last tick; y reads 0 on the ground.
  const v = ctx.self.velocity
  // The stride: ease the ground velocity toward the keys' intent: acceleration while the keys point
  // the way the body already moves, deceleration back to rest when none is down or the keys reverse
  // (both m/s², lib/data/player.yml). One capped step per tick, so a held key reaches walkSpeed in
  // walkSpeed / acceleration seconds and a release stops in walkSpeed / deceleration; a body stopped
  // by a wall reads 0 and pushes again from there.
  const tg = ctx.now() < (ctx.self.state.tangledUntil ?? 0) ? (ctx.self.state.tangleSlow ?? 0.4) : 1 // reaper tentacles: slowed, reset not stacked
  const raw0 = walkOf(ctx).moveIntent ?? { x: 0, z: 0 }
  // Gate 2's After Image: two seconds of running and the afterimages kick in (creator 2026-11-16)
  const st = ctx.self.state, V = PLAYER.vision, gw = walkOf(ctx)
  { const sig = `${st.frame}:${st.mode}:${st.form ?? ''}:${st.jets ? 1 : 0}`; if (gw.runSig !== sig) { const had = gw.runSig != null; gw.runSig = sig; if (had) { gw.runFrom = null; if (st.mach) st.mach = 0; if (st.vision) { st.vision = false; ctx.self.fx = null } if (ctx.self.session.runHeld) ctx.self.session.runHeld = false; gw.fly = false; if (ctx.self.session.vernier) ctx.self.session.vernier = false; if (st.flying) st.flying = false } } } // a mode swap, frame swap or jet split wipes the run clean (creator 2026-12-06)
  // the held boost run (creator 2026-12-03): Gate 2 always; other frames by frames.yml run: { maxMach, vernier }; vernier: true = shift/jump held is the key
  const RUN = st.frame === 'gate' ? (st.mode === 2 ? { maxMach: PLAYER.mach.maxMach } : { maxMach: 2, vernier: st.mode === 1 }) /* Gate 1 and 3: the Mach 2 floor (creator 2026-12-08) */ : (chassis?.M?.run ?? chassis?.F?.run)
  const RUNX = (() => { const rv = raveOf(st, ctx.now()), wm = FRAMES.djinn?.wishRave?.maxMach; return rv && !rv.dark && RUN && wm ? { ...RUN, maxMach: Math.max(RUN.maxMach ?? 0, wm) } : RUN })() // THE THIRD WISH opens Mach 3 while the overdrive lasts (creator 2026-12-08)
  const airKeep = !!(RUN?.vernier && st.vision && !ctx.self.grounded) // vernier runners hold their mach through the air (creator 2026-12-03)
  const g2 = !!RUN && !st.dead && (!RUN.vernier || !!gw.thrust || airKeep)
  const full = PLAYER.walkSpeed * (chassis?.speed ?? 1) * (st.storyMul?.mob ?? 1) * strideOf(chassis) * Math.max(0.01, raveOf(st, ctx.now())?.mul ?? 1)
  const M = PLAYER.mach, held = Math.hypot(raw0.x, raw0.z) > 0.1, spd = Math.hypot(v.x, v.z)
  // a crash: at speed with the keys still down, the body suddenly stops: something solid was in the way
  const il = Math.hypot(raw0.x, raw0.z) || 1, ahead = gw.lastDir ? (raw0.x * gw.lastDir.x + raw0.z * gw.lastDir.z) / il : 0 // still pushing the way it was going: a turn is no crash
  if (spd > 1) gw.lastDir = { x: v.x / spd, z: v.z / spd }
  if (ctx.self.place === 'arcade' && !st.dead) { // pinned: keys held 2 s and the body never moved 0.4 m (Savi 2026-11-25, player test: gate 2 pinned in the notch of two crossed cover boxes at jupiter)
    const fp = ctx.self.feetPosition, nowP = ctx.now()
    if (!held || !gw.pin || Math.hypot(fp.x - gw.pin.x, fp.z - gw.pin.z) > 0.4) gw.pin = held ? { x: fp.x, z: fp.z, at: nowP } : null
    else if (nowP - gw.pin.at > 2000) {
      let best = null; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, d = { x: Math.cos(a), y: 0, z: Math.sin(a) }, h = raycast(ctx, { x: fp.x, y: fp.y + 1, z: fp.z }, d, { distance: 6, ignoreEntities: [ctx.self.id] }), free = h ? h.distance : 6; if (!best || free > best.free) best = { d, free } }
      const stp = Math.min(2.5, Math.max(0.8, best.free - 0.8)); ctx.self.feetPosition = { x: fp.x + best.d.x * stp, y: fp.y + 0.3, z: fp.z + best.d.z * stp }; gw.pin = null
    }
  }
  if (st.vision && !airKeep && held && ahead > 0.8 && spd < full * M.crashFrac && !(gw.dash && ctx.now() < gw.dash.until)) {
    const mach = st.mach ?? 1, p = ctx.self.feetPosition
    gw.runFrom = null; gw.staggerUntil = ctx.now() + M.staggerMs
    const self = Math.round((st.maxHp ?? 6000) * M.crashHp * mach); st.hp = Math.max(1, (st.hp ?? 0) - self)
    let rammed = 0
    for (const e of ctx.query({ tags: ['enemy'], center: p, radius: M.ramReach })) { if (hurt(ctx, ctx.self.id, e.id, M.ramDamage * mach, undefined, undefined, `MACH ${mach} RAM`)) rammed++ }
    clog(ctx, rammed ? `MACH ${mach} RAM · hit ${rammed} mech${rammed > 1 ? 's' : ''} · you took ${self}` : `CRASH at mach ${mach} · -${self} HP · staggered ${(M.staggerMs / 1000).toFixed(2)}s`, '#ffb030', ctx.self.id)
    ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: rammed ? `MACH ${mach} RAM!` : `CRASH -${self}`, color: rammed ? '#ffb030' : '#ff8a5a' })
    ctx.emit('screenShake', { intensity: 0.25 + 0.08 * mach, duration: 0.25 }, { audience: { player: ctx.self.id } })
    ctx.emit('cameraPunch', { direction: { x: 0, y: 0, z: 1 }, intensity: 0.5 }, { audience: { player: ctx.self.id } })
    quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3', position: p, volume: 0.7, pitch: 1.2 })
  }
  // STAGGER (creator 2026-11-19: a visual cue, and thrusters "press down slowly on the staggered percent", the mecha-ukemi):
  // every hit you take fills the meter by its share of your max HP; it slows you as it fills, a full meter knocks you
  // off balance, and it drains on its own, much faster while thrust is held. Numbers in player.yml stagger (my picks).
  const SG = PLAYER.stagger, tn = ctx.now(), hpNow = st.hp ?? 0
  if (tn < (st.unshakenUntil ?? 0)) {
    gw.stg = 0; gw.broken = false; gw.lastHp = hpNow; gw.staggerUntil = 0; gw.daze = null; gw.freeze = null; gw.breakOut = false
    if (st.stgAdd) st.stgAdd = 0
    if (st.dazeIn) st.dazeIn = 0
    if (st.chillIn) st.chillIn = 0
  }
  if (st.stgAdd > 0) { const add = st.stgAdd; st.stgAdd = 0; if (!st.dead) { gw.stg = Math.min(100, (gw.stg ?? 0) + add); if (gw.stg >= 100 && !gw.broken) { gw.broken = true; const p = ctx.self.feetPosition; ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'STAGGERED', color: '#ff9a30', size: 1.3 }); clog(ctx, 'STAGGERED · hold thrust to recover', '#ff9a30', ctx.self.id, 'stg') } } } // a no-damage stagger (the TIDE flood) lands straight on the meter
  if (gw.lastHp === undefined || st.dead || hpNow > gw.lastHp) { gw.lastHp = hpNow; if (st.dead) { gw.stg = 0; gw.broken = false } }
  else if (hpNow < gw.lastHp) {
    gw.stg = Math.min(100, (gw.stg ?? 0) + (gw.lastHp - hpNow) / (st.maxHp ?? 6000) * SG.perHp); gw.lastHp = hpNow
    if (gw.stg >= 100 && !gw.broken) {
      gw.broken = true; const p = ctx.self.feetPosition
      ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'STAGGERED', color: '#ff9a30', size: 1.3 })
      quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3', position: p, volume: 0.6, pitch: 0.7 })
      ctx.emit('screenShake', { intensity: 0.35, duration: 0.3 }, { audience: { player: ctx.self.id } })
      clog(ctx, 'STAGGERED · hold thrust to recover', '#ff9a30', ctx.self.id, 'stg')
    }
  }
  if ((gw.stg ?? 0) > 0) {
    const thr = !!gw.thrust
    gw.stg = Math.max(0, gw.stg - (thr ? SG.thrustDrain : SG.drain) * dt)
    if (gw.broken && gw.stg <= SG.recoverAt) { gw.broken = false; gw.stg = Math.min(gw.stg, SG.recoverAt) }
    if (thr && tn - (gw.puffAt ?? 0) > 140) { gw.puffAt = tn; const p = ctx.self.feetPosition; ctx.emit('fx', { position: { x: p.x, y: p.y + 0.6, z: p.z }, script: ctx.self.state.frame === 'solara' ? MAGI_PUFF : VERNIER }) }
    if (gw.broken && tn - (gw.sparkAt ?? 0) > 260) { gw.sparkAt = tn; const p = ctx.self.feetPosition; ctx.emit('fx', { position: { x: p.x, y: p.y + 2.2, z: p.z }, script: DAZE }) }
  }
  const sv = Math.ceil((gw.stg ?? 0) / 5) * 5
  if (sv !== (st.stg ?? 0) || !!gw.broken !== !!st.stgBreak) { st.stg = sv; st.stgBreak = !!gw.broken }
  { const IC = ICE, nowI = ctx.now(), p = ctx.self.feetPosition
    if (st.chillIn) { const n = st.chillIn; st.chillIn = 0; 
      if (!st.dead) { st.tangledUntil = Math.max(st.tangledUntil ?? 0, nowI + IC.slowMs); st.tangledBy = null; st.tangleSlow = Math.min(st.tangleSlow ?? 1, IC.slow)
        if (!gw.freeze && (n >= 99 || ctx.random() < 1 - Math.pow(1 - IC.freezeChance, n))) { gw.freeze = { left: IC.need, until: nowI + IC.maxMs }
          ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'FROZEN SOLID', color: '#9adfff', size: 1.3 })
          quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-painterly-fantasy/sfx-ice-crack-freeze-shatter.mp3', position: p, volume: 0.8, pitch: 0.8 })
          ctx.emit('flash', { target: ctx.self.id, color: '#9adfff', duration: 0.4 }) } } }
    { const lk0 = gw.freeze ?? gw.daze // holding L strains the mech free, thrusters or not (creator 2026-11-28): 1 point every holdMs
      if (lk0 && gw.thrust) { lk0.hold = (lk0.hold ?? 0) + dt * 1000; if (lk0.hold >= (IC.holdMs ?? 700)) { lk0.hold = 0; lk0.left -= 1; if (lk0.left <= 0) gw.breakOut = true } } }
    if (gw.freeze && (st.dead || gw.breakOut || nowI > gw.freeze.until)) { const broke = !!gw.breakOut; gw.freeze = null; gw.breakOut = false
      if (broke) { ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'BROKE FREE', color: '#bfefff', size: 1.1 }); quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-painterly-fantasy/sfx-ice-crack-freeze-shatter.mp3', position: p, volume: 0.7, pitch: 1.3 }) } }
    else if (gw.daze && (st.dead || gw.breakOut || nowI > gw.daze.until)) { const broke = !!gw.breakOut; gw.daze = null; gw.breakOut = false; if (broke) ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'SHOOK IT OFF', color: '#ffd08a', size: 1.1 }) }
    if (st.dazeIn) { st.dazeIn = 0; if (!st.dead && !gw.freeze && !gw.daze && ctx.random() < (IC.dazeChance ?? 0.2)) { gw.daze = { left: IC.need, until: nowI + (IC.dazeMs ?? 2500) } // DAZE: a blast or sound rings the cockpit (creator 2026-11-28: separate from ice and stagger)
      ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'DAZED', color: '#ffd08a', size: 1.2 }); ctx.emit('screenShake', { intensity: 0.3, duration: 0.4 }, { audience: { player: ctx.self.id } }) } }
    if (st.stgCut) { const c = st.stgCut; st.stgCut = 0; if ((gw.stg ?? 0) > 0) { gw.stg = Math.max(0, gw.stg - c * (IC.stgCut ?? 35)); if (gw.broken && gw.stg <= SG.recoverAt) { gw.broken = false; ctx.emit('damageNumber', { position: { x: p.x, y: p.y + 3, z: p.z }, text: 'BACK ON YOUR FEET', color: '#ffd08a', size: 1.1 }) } } } // FULL STAGGER (creator 2026-11-28): knocked down or grabbed; hitting what did it pries you loose
    const lockL = gw.freeze ? gw.freeze.left : gw.daze ? gw.daze.left : 0, lk = gw.freeze ? 'ice' : gw.daze ? 'daze' : null
    if (lk !== (st.lockKind ?? null) || lockL !== (st.lockLeft ?? 0)) { st.lockKind = lk; st.lockLeft = lockL } }
  const stgMul = gw.broken || gw.freeze ? 0 : gw.daze ? 0.35 : 1 - SG.slowAtFull * (gw.stg ?? 0) / 100
  const staggered = ctx.now() < (gw.staggerUntil ?? 0) || !!gw.broken || !!gw.freeze
  const running = g2 && !staggered && held && (spd > full * V.runFrac || airKeep) && !(typeof st.en === 'number' && st.en <= 0) // an empty EN tank drops the held run (creator 2026-12-03)
  if (!!ctx.self.session.runHeld !== running) ctx.self.session.runHeld = running // the core burns runEn while it is held
  // MOMENTUM (creator 2026-12-08: "can we have the Mach read off of momentum and the momentum carry for all mechs"): the Mach you hold is read off your real ground speed, not a timer; pick the run back up while still fast and it resumes from the Mach you're carrying
  const capM = ctx.self.place === 'practice' && st.frame === 'gate' ? (M.practiceMax ?? 15) : (RUNX?.maxMach ?? M.maxMach), MO = PLAYER.momentum ?? {}
  const sMach = !RUN || ctx.self.place === 'practice' ? 0 : (() => { const K = MO.machAt ?? 0.92; if (spd < full * boost0(1) * K) return 0; let n = 1; while (n < capM && spd >= full * boost0(n + 1) * K) n++; return n })()
  if (!running) gw.runFrom = null; else gw.runFrom ??= sMach >= 1 ? ctx.now() - V.afterMs - (sMach - 1) * (M.stepMs ?? 2000) : ctx.now()
  // a drill rev throws the run up a gear: straight into mach 2, or one mach higher if already past it (creator 2026-11-19)
  if (running && st.revving && !gw.revKick) {
    gw.revKick = true; const stepMs = M.stepMs ?? 2000, at = ctx.now() - gw.runFrom - V.afterMs
    gw.runFrom = at < stepMs ? ctx.now() - V.afterMs - stepMs : gw.runFrom - stepMs
    quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-realistic-gritty/sfx-drill-burrow-into-rock-grind.mp3', position: ctx.self.feetPosition, volume: 0.6, pitch: 1.6 })
    ctx.emit('cameraPunch', { direction: { x: 0, y: 0, z: -1 }, intensity: 0.5 }, { audience: { player: ctx.self.id } })
  }
  if (!st.revving) gw.revKick = false
  // the TORNADO DRILL melee throws the run up one mach (creator 2026-11-24): into mach 1 if not there yet, else one higher
  if (st.machKick && st.machKick !== gw.machKick) { gw.machKick = st.machKick
    if (running && gw.runFrom != null) { const stepMs = M.stepMs ?? 2000, at = ctx.now() - gw.runFrom - V.afterMs
      gw.runFrom = at < 0 ? ctx.now() - V.afterMs : gw.runFrom - stepMs
      ctx.emit('cameraPunch', { direction: { x: 0, y: 0, z: -1 }, intensity: 0.4 }, { audience: { player: ctx.self.id } }) } }
  const vision = !!(running && ctx.now() - gw.runFrom >= V.afterMs)
  { const mg = st.frame === 'solara' && !!running && !st.dead; if (mg !== !!st.magi) { st.magi = mg; if (!vision) ctx.self.fx = mg ? { script: MAGI } : null } } // the MagiMech's held dash: sparkles on her body, and st.magi lights the sparkle frame on her screen (creator 2026-12-04)
  const jetOn = !!(st.jets && chassis?.F?.jetBurst) // the jets keep their own mach below: the ground run must not fight it (creator 2026-11-30)
  const visOn = vision || sMach >= 1 // the afterimage rides the momentum, not just the held keys
  if (!jetOn && visOn !== !!st.vision) {
    st.vision = visOn
    ctx.self.fx = visOn ? { script: st.frame === 'solara' ? MAGI_GHOST : lionRun(st) ? lionFx(Math.max(1, sMach)) : GHOSTS } : null
    if (visOn && vision) {
      quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3', position: ctx.self.feetPosition, volume: 0.6, pitch: 1.4 })
      ctx.emit('damageNumber', { position: { x: ctx.self.feetPosition.x, y: ctx.self.feetPosition.y + 3, z: ctx.self.feetPosition.z }, text: 'AFTER IMAGE', color: '#ff4040' }, { audience: { player: ctx.self.id } })
    }
  }
  const tMach = vision ? Math.min(ctx.self.place === 'practice' && st.frame === 'gate' ? (M.practiceMax ?? 15) : (RUNX?.maxMach ?? M.maxMach), 1 + Math.floor((ctx.now() - gw.runFrom - V.afterMs) / (M.stepMs ?? 2000))) : 0
  const mach = ctx.self.place === 'practice' || !RUN ? tMach : vision ? Math.max(1, sMach) : sMach // the readout and the dodge: what your speed really is
  if (!jetOn && mach !== (st.mach ?? 0)) { if (mach) clog(ctx, mach === 1 ? `AFTER IMAGE · MACH 1 · ${Math.round((PLAYER.vision?.dodge ?? 0.3) * 100)}% of hits strike a ghost` : `MACH ${mach} · speed x${boost0(mach).toFixed(2)} · dodge ${Math.round(Math.min(PLAYER.vision?.maxDodge ?? 0.6, (PLAYER.vision?.dodge ?? 0.3) + (PLAYER.vision?.perMachDodge ?? 0.05) * (mach - 1)) * 100)}%`, '#ff6060', ctx.self.id); else if (st.mach) clog(ctx, `AFTER IMAGE off at mach ${st.mach}`, '#c08080', ctx.self.id); st.mach = mach; if (mach && st.vision && lionRun(st)) ctx.self.fx = { script: lionFx(mach) }; if (mach > 1) quietEmit(ctx, 'playSound', { clip: 'cdn/moodboard-realistic-gritty/sfx-sonic-boom-crack.mp3', position: ctx.self.feetPosition, volume: 0.35 + 0.1 * mach }) }
  const boost = V.speed + M.perMach * Math.max(0, tMach - 1) // the thrust still climbs a Mach every step while held
  const pTrack = ctx.self.place === 'practice', rl = Math.hypot(raw0.x, raw0.z) || 1, MACH = 343 // the IRL speed test track runs true mach: 343 m/s a step (creator 2026-11-19)
  const raw = staggered ? { x: 0, z: 0 } : vision && pTrack ? { x: raw0.x / rl * MACH * tMach, z: raw0.z / rl * MACH * tMach } : vision ? { x: raw0.x * boost, z: raw0.z * boost } : raw0
  const tgs = tg * stgMul * (ctx.now() < (ctx.self.state.heavyUntil ?? 0) ? (PLAYER.coinWeight?.heavySpeed ?? 0.55) : 1) // heavy walks slow
  const intent = tgs < 1 ? { x: raw.x * tgs, z: raw.z * tgs } : raw
  const along = intent.x * v.x + intent.z * v.z > 0 || (v.x === 0 && v.z === 0 && (intent.x !== 0 || intent.z !== 0))
  const step = Math.max((along ? PLAYER.acceleration : PLAYER.deceleration) * dt * (chassis?.agility ?? 1), pTrack && (vision || spd > 60) ? 600 * dt : 0) // true mach: 600 m/s² of thrust
  const dx = intent.x - v.x
  const dz = intent.z - v.z
  const gap = Math.hypot(dx, dz)
  const k = gap > step ? step / gap : 1
  const carry = !ctx.self.grounded && ctx.now() - (ctx.self.state.coinLaunchAt ?? -1e9) < (PLAYER.coinWeight?.carryMs ?? 2000) ? 0.12 : 1 // a coin push keeps its throw through the air: the stick only steers it
  let vx = v.x + dx * k * carry
  let vz = v.z + dz * k * carry
  { // MOMENTUM CARRY: speed earned on a run bleeds off slowly when you let go or ease off, steering stays yours; pushing back against it still brakes hard
    if (held || spd===0 || !RUN || pTrack || staggered) gw.easingRun=false;
    if (vision) gw.carry = true; if (spd <= full * 1.05 || !RUN || pTrack) gw.carry = false
    const dashing = !!(gw.dash && ctx.now() < gw.dash.until), im = Math.hypot(intent.x, intent.z)
    // Neutral takes effect on the first released tick. Blend out of Mach instead
    // of cutting from a long constant-speed slide to full reverse braking.
    if (!held && !pTrack && !dashing && !staggered && !st.dead && carry===1 && spd>0 && (gw.carry || spd <= full*1.05 || gw.easingRun)) {
      const curve=PLAYER.release;
      gw.easingRun=!!(gw.carry || (gw.easingRun && spd>full*curve.blendFrom));
      const f=gw.easingRun ? Math.min(1,Math.max(0,(spd/Math.max(.1,full)-curve.blendFrom)/(curve.blendTo-curve.blendFrom))) : 0;
      const tau=curve.walk + ((ctx.self.grounded?curve.ground:curve.air)-curve.walk)*f*f*(3-2*f);
      const remain=Math.exp(-dt/tau), ratio=spd*remain<curve.stop?0:remain;
      vx=v.x*ratio; vz=v.z*ratio;
    } else if (gw.carry && !dashing && im < spd - 0.5 && intent.x * v.x + intent.z * v.z >= 0) {
      const ns = Math.max(im, spd - (ctx.self.grounded ? (MO.coast ?? 10) : (MO.airCoast ?? 5)) * dt), d = im > 0.1 ? { x: intent.x / im, z: intent.z / im } : { x: v.x / spd, z: v.z / spd }
      vx = d.x * ns; vz = d.z * ns
    }
  }
  // Gravity is yours: the held velocity walks the body; bend its y every tick.
  const walk = walkOf(ctx), now = ctx.now()
  if (pTrack) { // the endless road: past 1.5 km either way it loops 3 km back (the landmarks repeat every 3 km, so nothing jumps); the readout climbs
    const p = ctx.self.feetPosition; let nz = p.z, nx = p.x
    if (nz < -1500) nz += 3000; else if (nz > 1500) nz -= 3000
    if (Math.abs(nx) > 240) nx = Math.sign(nx) * 240
    if (nz !== p.z || nx !== p.x) ctx.self.feetPosition = { x: nx, y: p.y, z: nz }
    walk.pDist = (walk.pDist ?? 0) + spd * dt; walk.pTop = Math.max(walk.pTop ?? 0, spd)
    if (now - (walk.pAt ?? 0) > 250) { walk.pAt = now; st.practice = { mps: Math.round(spd), dist: Math.round(walk.pDist), top: Math.round(walk.pTop) } }
  } else if (st.practice) { st.practice = null; walk.pDist = 0; walk.pTop = 0; gw.runFrom = null; ctx.self.velocity = { x: 0, y: 0, z: 0 }; return } // off the track: true mach stays on the track, you arrive standing
  let gy = ctx.place.gravity.y, vy = v.y
  // Gate 1 flies: held jump climbs, let go and it glides
  if (chassis?.fly && !ctx.self.grounded) gy *= walk.fly ? -0.7 : (chassis?.F?.flyFall ?? 0.3) // HIKER ATLANTA falls harder off his verniers (creator 2026-11-26)
  if (now < (ctx.self.state.heavyUntil ?? 0) && !ctx.self.grounded) gy = ctx.place.gravity.y * (PLAYER.coinWeight?.heavyGrav ?? 3) // heavy from the coin kick: it drops like a stone (creator 2026-11-21)
  vy = Math.max(-30, Math.min(walk.fly ? 9 : 99, vy + gy * dt))
  // mimi's spread wings catch the air: any fall, a jump's, a shove's or off a ledge, settles to a slow drift (creator 2026-11-19; 6 m/s, my pick)
  if (now < (ctx.self.state.launchHover ?? 0) && !ctx.self.grounded && !walk.down) vy = Math.max(0, vy) // relaunched off the SKS Arcadia: the mech hangs in the air over her 4 s, you steer down when ready (creator 2026-12-04: "me being in mid air")
  { const mf = chassis?.F?.magFloat; if (mf && !ctx.self.grounded && !walk.down) vy = Math.max(-mf, vy); } // EMP V magnetism antigravity: a slow drift, never a plunge (creator 2026-11-26)
  if (ctx.self.state.frame === "mimi" && !ctx.self.grounded && !walk.fly && !walk.down && !((walk.fwd ?? 0) > 0.2 && (ctx.self.camera?.rotation?.pitch ?? 0) < -8)) vy = Math.max(-6, vy)
  { const F0 = chassis?.F; if (F0?.thrusters && !walk.space && !ctx.self.grounded && !(walk.fwd > 0.2 && (ctx.self.camera?.rotation?.pitch ?? 0) < -8)) vy = walk.fly ? Math.min(9, v.y + 16 * dt) : walk.down ? -14 : v.y * Math.max(0, 1 - 3 * dt) } // MIMI's wing-fan THRUSTERS (creator 2026-11-30): thruster flight off the ground: hold jump climbs, let go and she hangs where she is, X dives, forward + look down still swoops
  if (walk.space && !ctx.self.grounded) vy = walk.fly ? Math.min(9, v.y + 16 * dt) : walk.down ? -10 : v.y * Math.max(0, 1 - 3 * dt) // zero-g: thrust up, thrust down, or hang where you are
  if (walk.down && !ctx.self.grounded && !walk.space) vy = -14 // ctrl / x / L3: a flyer dives (creator 2026-11-20; 14 m/s, my pick)
  if (ctx.self.grounded) walk.gy = ctx.self.feetPosition.y // the floor last stood on: Pluto's ark stands 560 m up
  if (walk.fly && ctx.self.feetPosition.y > (walk.gy ?? 0) + (walk.space ? (PLAYER.flight?.spaceCeiling ?? 90) : (PLAYER.flight?.ceiling ?? 28))) vy = Math.min(vy, 0) // the flight ceiling is 28 m over YOUR ground, not over sea level (creator 2026-12-07: "am i not allowed to jump and fly at all?" on the ark at 560 m)
  if (ctx.self.state.form === "jet") { // SUN JET hovers: no gravity, holds its height; jump climbs, descend dives, and off the deck it lifts to hover height (creator 2026-11-28; 4 m and the speeds my pick)
    const gh = ctx.place.terrain?.heightAt?.(ctx.self.feetPosition.x, ctx.self.feetPosition.z) ?? 0, alt = ctx.self.feetPosition.y - (Number.isFinite(gh) ? gh : 0)
    vy = walk.up ? 9 : (walk.desc || walk.down) ? -12 : (ctx.self.grounded || alt < 4) ? 5 : 0
  }
  // Reciprocal stick dive, after hover/zero-g damping. Climb and the direct dive still take precedence.
  if (!ctx.self.grounded && !walk.up && !walk.down && !walk.desc && Math.abs(walk.fwd ?? 0) > .2 && (walk.space || chassis?.fly || ctx.self.state.form === "jet")) {
    const pitch = ctx.self.camera?.rotation?.pitch ?? 0;
    if (pitch * Math.sign(walk.fwd) < -8) {
      const mi = walk.moveIntent ?? {x:0,z:0};
      vy = Math.min(vy, Math.sin(pitch * Math.PI / 180) * Math.max(6, Math.hypot(mi.x,mi.z)) * 1.5 * walk.fwd);
    }
  }
  // a gate change: the three jets split and fly a longer dash than a jet split before they reform (creator 2026-11-16; 1.5x the split, my pick)
  const mAt = ctx.self.state.modeAt
  if (mAt !== walk.lastModeAt) {
    if (walk.lastModeAt !== undefined && mAt && now - mAt < 400) {
      const yaw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, D = chassis?.split ?? chassis?.dodge ?? { speed: 30, ms: 300 }
      walk.dash = { until: now + D.ms * 1.5, x: -Math.sin(yaw) * D.speed, z: -Math.cos(yaw) * D.speed }
    }
    walk.lastModeAt = mAt
  }
  // JET BURST: the three jets fly free, no gravity: they climb or dive where you look, jump lifts them (creator 2026-11-16)
  const jb0 = ctx.self.state.jets && chassis?.F?.jetBurst, jb = jb0 && { ...jb0, ...(jb0.forms?.[st.jetForm ?? st.mode] ?? {}) } // JETS formation tunes the flight (creator 2026-12-06)
  if (!jb && gw.jetFrom != null) { gw.jetFrom = null; if (st.mach && st.frame === 'gate' && st.mode !== 2) { st.mach = 0; st.vision = false; ctx.self.fx = null } }
  if (jb && !(walk.dash && now < walk.dash.until)) {
    const pr = (ctx.self.camera?.rotation?.pitch ?? 0) * Math.PI / 180, hs = Math.hypot(raw0.x, raw0.z) * jb.speed
    let ty = (walk.fwd ?? 0) * Math.sin(pr) * hs * 1.4 + (walk.up ? jb.climb : 0)
    if (ctx.self.feetPosition.y > jb.ceiling) ty = Math.min(ty, 0)
    // JET MACH (creator 2026-11-30: "the jets should be able to do the mach 5 stuff in the air"): hold a heading and the jets climb mach 1..5 like Gate 2's run, sonic boom each step
    const jm = PLAYER.mach, jheld = Math.hypot(raw0.x, raw0.z) > 0.1
    if (!jheld) gw.jetFrom = null; else gw.jetFrom ??= now
    const jmach = gw.jetFrom != null && now - gw.jetFrom >= V.afterMs ? Math.min(jb.maxMach ?? 5, 1 + Math.floor((now - gw.jetFrom - V.afterMs) / (jb.stepMs ?? jm.stepMs ?? 2000))) : 0
    if (jmach !== (st.mach ?? 0)) {
      if (jmach) { clog(ctx, `JET MACH ${jmach} · speed x${boost0(jmach).toFixed(2)}`, '#ff6060', ctx.self.id); quietEmit(ctx, 'playSound', { clip: jmach === 1 ? 'cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3' : 'cdn/moodboard-realistic-gritty/sfx-sonic-boom-crack.mp3', position: ctx.self.feetPosition, volume: 0.6, pitch: 1.2 }); ctx.emit('cameraPunch', { direction: { x: 0, y: 0, z: -1 }, intensity: 0.35 }, { audience: { player: ctx.self.id } }) }
      st.mach = jmach
    }
    if (!!jmach !== !!st.vision) { st.vision = !!jmach; ctx.self.fx = jmach ? { script: GHOSTS } : null }
    const js = jb.speed * (jmach ? boost0(jmach) : 1)
    const e = Math.min(1, (jb.ease ?? 5) * dt)
    ctx.self.velocity = { x: v.x + (raw0.x * js - v.x) * e, y: v.y + (ty * (jmach ? boost0(jmach) : 1) - v.y) * e, z: v.z + (raw0.z * js - v.z) * e }
    return
  }
  // Gate 2's back drill: the launch carries the body on its diagonal until the feet touch down or a mech stops it (creator 2026-11-16)
  const ck = ctx.self.state.corkscrew // EMP V's DRIVER-DRILL: the whole machine corkscrews straight through (creator 2026-11-18)
  if (ck && now < ck.until) { ctx.self.velocity = { x: ck.vx, y: ck.vy, z: ck.vz }; return }
  const lg = ctx.self.state.lungeDash // samurai's tap: a sweeping lunge (creator 2026-11-25)
  if (lg && now < lg.until) { ctx.self.velocity = { x: lg.vx, y: vy, z: lg.vz }; return }
  const dr = ctx.self.state.drillRise
  if (dr && now < dr.until) { ctx.self.velocity = { x: dr.vx, y: vy, z: dr.vz }; return }
  if (walk.dash && now < walk.dash.until) { ctx.self.velocity = { x: walk.dash.x, y: Math.max(vy, 0), z: walk.dash.z }; return }
  if (walk.down && (walk.fwd ?? 0) > 0.2 && !ctx.self.grounded) { // forward + X / L3: a power dive along the crosshair, the ground included (creator 2026-11-20; 38 m/s, my pick)
    const r = ctx.self.camera?.rotation, yw = (r?.yaw ?? 0) * Math.PI / 180, pt = (r?.pitch ?? 0) * Math.PI / 180, S = 38 * walk.fwd
    ctx.self.velocity = { x: -Math.sin(yw) * Math.cos(pt) * S, y: Math.sin(pt) * S, z: -Math.cos(yw) * Math.cos(pt) * S }; return
  }
  ctx.self.velocity = { x: vx, y: vy, z: vz }
  // Standing on the ground with no word to walk: nothing changes until something moves the body or a key
  // is pressed: both wake this update (a row of the body written, or onInput running).
  if (!walk.fly && !(gw.stg > 0) && !ctx.self.session.riding && ctx.self.grounded && vx === 0 && vz === 0 && intent.x === 0 && intent.z === 0) ctx.sleep()
}

// the D4 thruster pods' flames (creator 2026-11-27, VOTOMS ball thrusters as d4 dice)
export const D4_IDLE = `fx
pop glow n=1 at=point() size=.5 col=<.3,.8,1.6> a=.6 sz=$size*flick(3,.2) r=sprite(soft-disc,add)`;
export const D4_BURN = `fx
pop jet rate=?mobile:30|60 on=point() life=.18..0.3 v=sdir()*1.5+<0,-1,0>*(8..12) size=.35..0.6 sz=$size*(1>.2) col=hdr(1.2,2.6,4)>hdr(.4,.8,2) a=1>0 r=sprite(soft-disc,add,velocity,.05)
pop glow n=1 at=point() size=1.1 col=<.5,1.2,2.4> a=.9 sz=$size*flick(9,.25) r=sprite(soft-disc,add)`;
