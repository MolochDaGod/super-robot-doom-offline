// A first-person camera on the declared `look` contract (templates/camera.js#camera:
// orientation.source "look"): the engine integrates the mouse at display rate with the rig's
// sensitivity / minPitch / maxPitch and owns the presented facing: read it back as ctx.self.view.
// The rig owns the EYE: every tick the camera sits at your eyes (at the body's drawn height), on a seat
// too, and faces where the view looks, so the camera's own row stays honest for everything that
// reads it (the audio listener, god-mode entry at the play camera). Numbers live in
// lib/data/camera.yml.
// Hiding your own body is THIS rig's decision (ctx.self.hideLocalPlayer: the rig's layer, which
// dies with the rig), never a flag on the camera def. A rewrite that never names it shows the body
// again.
import CAMERA from './lib/data/camera.yml'
import FRAMES from './lib/data/frames.yml'

const RAD_TO_DEG = 180 / Math.PI
// The body the eye height is for: camera.yml's eyeHeight is the eye on a body drawn 1.8 m tall.
const BODY_HEIGHT = 1.8

export function finiteNumber(value, fallback) {
  return typeof value === 'number' && isFinite(value) ? value : fallback
}

// Seated on the ride: your body hangs under it, on the ride itself or on one of its parts.
function seatedOn(player, ride) {
  for (let p = player?.parent; p; p = p.parent) if (p.id === ride.id) return true
  return false
}

const TANK_TURN = 2.6 // rad/s at full throw, squared so a small lean is a fine aim (Savi's pick)
export function onInput(ctx, input) { const ss = ctx.self.session, a = input?.axes ?? {}; const tn = (a.turnX ?? 0) || (ctx.self.state?.padTank && !ctx.self.state?.menu ? (a.moveX ?? 0) : 0); ss.turn = Math.abs(tn) > 0.08 ? tn : 0; if (typeof a.tLookX === "number") ss.tx = a.tLookX; if (typeof a.tLookY === "number") ss.ty = a.tLookY }

export function update(ctx, dt) {
  // The eye sits inside the body, so the body is not drawn for its owner (everyone else still sees it).
  ctx.self.hideLocalPlayer = true

  // a clickable menu (the hangar: no frame picked yet) frees the cursor; back in a robot, mouse look again
  const ps = ctx.player?.state, pz = ctx.player?.place !== "practice" ? ctx.world?.places?.[ctx.player?.place]?.state?.pz : null
  const menu = !ps?.frame || !!ps?.arcFree || !!ps?.menu || !!(pz && ps?.goGen !== pz.gen) // arcade contact, the end card, the pause menu and someone else's pause prompt free the cursor (creator 2026-12-10: "when i pause can we unlock the mouse cursor?")
  // re-said once a second while a menu is up: a reloaded camera keeps its session's "menu" mark but loses the lock setting, and the hangar's buttons went dead under a locked cursor (Savi 2026-12-03, campaign run-through)
  { const t = ctx.now(), ss = ctx.self.session; if (ss.menu !== menu || (menu && t - (ss.menuAt ?? 0) > 1000)) { ss.menu = menu; ss.menuAt = t; ctx.self.pointerLock = menu ? false : undefined } }

  const target = ctx.self.target
  if (!target) return
  const req = ctx.player?.state?.lookReq
  if (req && req.at !== ctx.self.session.lookAt) { ctx.self.session.lookAt = req.at; ctx.self.state.yaw = req.yaw }
  else { // the phone pad (creator 2026-12-06): tank controls turn on the stick, and a thumb dragged off a held chip keeps aiming
    const ss = ctx.self.session, v = ctx.self.view
    if (v && ctx.player?.state?.frame) { let dy = 0, dp = 0
      if (ss.turn) dy -= ss.turn * Math.abs(ss.turn) * TANK_TURN * dt
      if (ss.tx != null) { if (ss.txSeen != null) dy -= ss.tx - ss.txSeen; ss.txSeen = ss.tx }
      if (ss.ty != null) { if (ss.tySeen != null) dp -= ss.ty - ss.tySeen; ss.tySeen = ss.ty }
      if (dy) ctx.self.state.yaw = v.yaw + Math.max(-0.5, Math.min(0.5, dy))
      if (dp) ctx.self.state.pitch = Math.max(-1.45, Math.min(1.45, v.pitch + Math.max(-0.5, Math.min(0.5, dp))))
    } else { ss.txSeen = ss.tx; ss.tySeen = ss.ty }
  }

  // While you drive, the target is the ride (a kart, a horse, a ship). Seated on it, the eye is your
  // own on the seat: the ride's feet sit under the whole ride, so an eye there is inside anything
  // taller than you.
  const seated = seatedOn(ctx.player, target) ? ctx.player : null
  // each robot's cockpit sits at its own size (frames.yml eye, metres; creator 2026-11-16), eased so a swap rises or sinks
  const st0 = ps, F0 = FRAMES[st0?.frame], want = !seated && (F0?.forms?.[st0?.form]?.eye ?? F0?.modes?.[st0?.mode ?? 1]?.eye ?? F0?.eye) /* a form may sit lower: the sun tank, knee high (creator 2026-11-28) */ // a gate mode may sit lower (gate 3, creator 2026-11-16)
  const s = ctx.self.session
  s.eye = want ? (s.eye == null ? want : s.eye + (want - s.eye) * Math.min(1, dt * 4)) : null
  { const ra = st0?.rezAt, rt = ra != null ? ctx.now() - ra : 1e9; if (want && rt >= 0 && rt < 1500) { // GATOROBO's KHELDIAN REZ (creator 2026-12-09): the suit drops to the floor still looking ahead, then rises fast while the foes drain
    const k = rt < 260 ? 1 - 0.78 * (rt / 260) ** 2 : rt < 700 ? 0.22 : 0.22 + 0.78 * (1 - (1 - Math.min(1, (rt - 700) / 600)) ** 3); s.eye = want * k; } }
  const pos = seated ? seated.worldFeetPosition : target.feetPosition
  if (s.eye) { ctx.self.feetPosition = { x: pos.x, y: pos.y + s.eye, z: pos.z }; const v = ctx.self.view, ck = ctx.player?.state?.corkscrew, roll = ck && ctx.now() < ck.until ? ((ctx.now() - ck.at) * 0.72) % 360 : 0; if (v) ctx.self.rotation = { yaw: v.yaw * RAD_TO_DEG, pitch: v.pitch * RAD_TO_DEG, roll }; return } // the DRIVER-DRILL corkscrew rolls the view (creator 2026-11-18)
  const body = seated ?? target
  // Your body's height as drawn, along its own up (its model's own size, its fit and every parent's
  // scale), so a ride that rolls does not move the eye. A playing clip never changes this height: the box
  // is the model's own, so a walk poses the model and leaves the box and the eye where they are. A thing
  // you drive and do not sit on keeps its scale.
  const height = body.id === ctx.player?.id ? 2 * body.bounds?.obb.halfExtents.y : undefined
  const eyeHeight = finiteNumber(CAMERA.eyeHeight, 1.6) * (height > 0 ? height / BODY_HEIGHT : finiteNumber(body.effectiveScale?.y, 1))
  ctx.self.feetPosition = { x: pos.x, y: pos.y + eyeHeight, z: pos.z }

  // The presented facing (radians) as the one rotation grammar (degrees): undefined before the first frame.
  { const ps = ctx.player?.state, F = FRAMES[ps?.frame], W = ps?.scope && !ps.dead ? (F?.modes?.[ps.mode ?? 1]?.arms ?? F?.arms)?.[(ps.weapon ?? 1) - 1]?.scope : null, ss = ctx.self.session // QUICKSCOPE zoom (creator 2026-12-09)
    if (W && !ss.scoped) { ss.scoped = true; ctx.self.fov = W.fov; ctx.self.sensitivity = W.sens } else if (!W && ss.scoped) { ss.scoped = false; ctx.self.fov = undefined; ctx.self.sensitivity = undefined } }
  const view = ctx.self.view
  if (view) ctx.self.rotation = { yaw: view.yaw * RAD_TO_DEG, pitch: view.pitch * RAD_TO_DEG }
}
