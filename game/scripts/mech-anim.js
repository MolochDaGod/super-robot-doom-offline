// Other pilots SEE the action (creator 2026-11-30): the robot body walks, leans into flight, kicks back on each shot and
// swings or kicks on melee. Clips ride the rig in scripts/mech-body.js. Channels are written only when the move changes,
// never per tick: "loco" (walk / fly), "act" (recoil while firing, a swing or kick once), both read by every machine.
// Folded forms (Sun Jet, Sun Tank, Gate jets) and a downed mech play none. Angles and timings are my picks.
const WALK = { duration: 0.8, tracks: { legL: { pitch: [26, -26, 26] }, legR: { pitch: [-26, 26, -26] }, armL: { pitch: [-14, 14, -14] }, armR: { pitch: [14, -14, 14] }, torso: { yaw: [5, -5, 5] } } };
const RUN = { duration: 0.55, tracks: { legL: { pitch: [38, -34, 38] }, legR: { pitch: [-34, 38, -34] }, armL: { pitch: [-22, 22, -22] }, armR: { pitch: [22, -22, 22] }, torso: { pitch: [-8, -8, -8], yaw: [7, -7, 7] } } };
const FLY = { duration: 1.6, tracks: { legL: { pitch: [-14, -22, -14] }, legR: { pitch: [-24, -16, -24] }, torso: { pitch: [-12, -10, -12] }, armL: { pitch: [-8, -14, -8], roll: [-10, -14, -10] }, armR: { pitch: [-8, -14, -8], roll: [10, 14, 10] } } };
const FALL = { duration: 0.6, tracks: { legL: { pitch: [12, 18, 12] }, legR: { pitch: [-6, 0, -6] }, armL: { roll: [-22, -28, -22] }, armR: { roll: [22, 28, 22] } } };
const RECOIL = { duration: 0.16, tracks: { armL: { pitch: [0, 9, 0] }, armR: { pitch: [0, 9, 0] }, torso: { pitch: [0, 3, 0] } } };
const SWING = { duration: 0.45, tracks: { armR: { pitch: [0, 120, -30, 0], yaw: [0, -20, 25, 0] }, armL: { pitch: [0, -20, 10, 0] }, torso: { yaw: [0, 28, -30, 0] } } };
const KICK = { duration: 0.45, tracks: { legR: { pitch: [0, -25, 85, 0] }, legL: { pitch: [0, 6, -10, 0] }, torso: { pitch: [0, 6, -10, 0] }, armL: { roll: [0, -25, -15, 0] } } };
const DOWN = { duration: 0.5, tracks: { torso: { pitch: [0, -35] }, armL: { pitch: [0, 15], roll: [0, -20] }, armR: { pitch: [0, 15], roll: [0, 20] }, legL: { pitch: [0, 20] }, legR: { pitch: [0, -10] } } };
export const CLIPS = { WALK, RUN, FLY, RECOIL, SWING, KICK }; // the armory's ANIMATE button plays these on the 3D stand (creator 2026-12-09)
import PSPR from "./lib/data/psprites.yml"; // fire / melee pose pictures per psprite key
// the painted mech's own attack pose: swap to its fire/melee row while the move plays, back to the base art after (rows: psprites.yml)
function pose(ctx, spr, kind, now, m) { const o = ctx.getObject(spr), k = o?.state?.key, art = k && PSPR[kind]?.[k]; if (!art || !o.sprite) return;
  if (o.sprite.texture !== art) o.sprite = { ...o.sprite, texture: art }; m.poseUntil = now + (PSPR.poseHold?.[kind] ?? 0.3) * 1000; m.posed = spr; }
function unpose(ctx, now, m) { if (!m.posed || now < (m.poseUntil ?? 0)) return; const o = ctx.getObject(m.posed); m.posed = null; if (o?.sprite && o.state?.base && o.sprite.texture !== o.state.base) o.sprite = { ...o.sprite, texture: o.state.base }; }
export const updateSchedule = { every: { seconds: 0.1 } };
export function update(ctx) {
  const mdl = ctx.self.model, mref = String(mdl?.id ?? mdl ?? ""); // a humanoid .glb body has no mech bones: these clips only ride the scripted mech rig
  if (/\.glb/.test(mref) || /magic\/character/.test(mref)) { if (ctx.self.anim?.loco) ctx.self.anim.loco = null; if (ctx.self.anim?.act) ctx.self.anim.act = null; return; }
  const s = ctx.self.state, m = (ctx.self.session.manim ??= { loco: "", act: "", fired: s.firedAt, swing: s.swingAt });
  const folded = !s.frame || s.jets || s.form === "jet" || s.form === "tank";
  const v = ctx.self.velocity ?? { x: 0, y: 0, z: 0 }, sp = Math.hypot(v.x ?? 0, v.z ?? 0), now = ctx.now();
  const loco = folded ? "" : s.dead ? "down" : !ctx.self.grounded ? ((v.y ?? 0) < -6 && !ctx.self.session.vernier ? "fall" : "fly") : sp > 9 ? "run" : sp > 1.2 ? "walk" : "";
  if (loco !== m.loco) { m.loco = loco; ctx.self.anim.loco = loco ? { clip: { walk: WALK, run: RUN, fly: FLY, fall: FALL, down: DOWN }[loco], loop: loco === "down" ? "once" : "loop", weight: 1 } : null; }
  if (folded || s.dead) { if (m.act) { m.act = ""; ctx.self.anim.act = null; } m.fired = s.firedAt; m.swing = s.swingAt; return; }
  const spr = ctx.self.id + "/psprite";
  unpose(ctx, now, m);
  if (s.swingAt !== m.swing && ctx.getObject(spr)) { const p = ctx.self.feetPosition, yaw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, fx = -Math.sin(yaw), fz = -Math.cos(yaw); // the painted mech swings: a lunge squash and an arc others see
    pose(ctx, spr, "melee", now, m); ctx.emit("squash", { target: spr, axis: "z", intensity: 0.4, duration: 0.3 });
    ctx.emit("slash", { position: { x: p.x + fx * 2, y: p.y + 1.6, z: p.z + fz * 2 }, size: 3, shape: "crescent" }); }
  else if (s.firedAt !== m.fired && ctx.getObject(spr)) pose(ctx, spr, "fire", now, m), ctx.emit("squash", { target: spr, axis: "x", intensity: 0.12, duration: 0.14 }); // the painted mech kicks back on a shot
  if (s.swingAt !== m.swing) { m.swing = s.swingAt; m.actUntil = now + 450; m.act = "swing" + now; ctx.self.anim.act = { clip: s.swingKick ? KICK : SWING, loop: "once", blend: "additive", weight: 1, time: 0 }; m.fired = s.firedAt; return; }
  if (m.act.startsWith("swing") && now < m.actUntil) return;
  const firing = s.firedAt !== m.fired || now - (s.firedAt ?? -1e9) < 300; m.fired = s.firedAt;
  const act = firing ? "recoil" : "";
  if (act !== m.act) { m.act = act; ctx.self.anim.act = act ? { clip: RECOIL, loop: "loop", blend: "additive", weight: 1 } : null; }
}
