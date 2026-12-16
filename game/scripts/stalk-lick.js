// A sludge stalk that wants you (creator 2026-12-08): the tongue writhes, turns toward the nearest pilot and lunges a lick when one is close.
import { animate } from "builtin/tween";
import { clog } from "./lib/clog.js";
const NEAR = 70, LICK = 16; // Savi's picks: it notices at 70 m, licks inside 16 m; a crater tongue carries its own reach and bite in state
export const updateSchedule = { every: { seconds: 0.4 } };
const tongue = (ctx) => ctx.getObject(ctx.self.id + "/tongue");
export function onSpawn(ctx) { const t = tongue(ctx); const mound=ctx.getObject(ctx.self.id+"/mound");
  // Room and crater stalks share the same art. The room's invisible hit capsule is untouched.
  if(mound){
    mound.primitive={kind:"scripted",script:"scripts/glob-attack.js",params:{part:"mound",r:2.4}};
    mound.material={kind:"scripted",script:"scripts/ship-ink.js",side:"double",color:"#1b6e63",emissive:"#3affd0",emissiveIntensity:.45,roughness:.2,outline:{color:"#000000",width:11}};
  }
  if(t)t.material={kind:"scripted",script:"scripts/ship-ink.js",side:"double",outline:{color:"#000000",width:11}};
  if (t) animate(ctx, t, { "rotation.roll": [-14, 14] }, { duration: 1.1 + ctx.random() * 0.6, direction: "alternate", loop: true, easing: "easeInOutSine" }); }
export function update(ctx) {
  if ((ctx.self.state?.hp ?? 1) <= 0) return ctx.sleep();
  const S = ctx.self.state ?? {}, f = ctx.self.worldFeetPosition ?? ctx.self.feetPosition; let best = null, bd = S.near ?? NEAR;
  for (const p of ctx.place.players) { const d = Math.hypot(p.feetPosition.x - f.x, p.feetPosition.z - f.z); if (d < bd) { bd = d; best = p; } }
  if (!best) return ctx.sleep(3);
  const t = tongue(ctx); if (!t) return ctx.sleep();
  const yaw = Math.atan2(-(best.feetPosition.x - f.x), -(best.feetPosition.z - f.z)) * 57.2958, ss = ctx.self.session;
  if (Math.abs(((yaw - (ss.yaw ?? 999) + 540) % 360) - 180) > 12) { ss.yaw = yaw; animate(ctx, t, { "rotation.yaw": yaw }, { duration: 0.35, easing: "easeOutQuad" }); }
  if (bd < (S.reach ?? LICK) && ctx.now() > (ss.lickAt ?? 0)) { ss.lickAt = ctx.now() + (S.lickMs ?? 1600) + ctx.random() * 900;
    if (S.bite && !best.state.dead) { best.state.hp = (best.state.hp ?? 0) - S.bite; const pf = best.feetPosition; ctx.emit("damageNumber", { position: { x: pf.x, y: pf.y + 2, z: pf.z }, value: S.bite, color: "#ff3a6a" }); ctx.emit("cameraPunch", { direction: { x: pf.x - f.x, y: 0, z: pf.z - f.z }, intensity: 0.45 }, { audience: { player: best.id } }); clog(ctx, `a TOOTH TONGUE licked ${best.displayName ?? "a pilot"} for ${S.bite}`, "#ff3a6a"); }
    animate(ctx, t, { "rotation.pitch": [0, -48, 0] }, { duration: 0.7, easing: "easeInOutQuad" });
    ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-tentacle-swipe-whoosh.mp3", position: { x: f.x, y: f.y + 3, z: f.z }, volume: 0.55, pitch: 0.8 + ctx.random() * 0.3 }); }
}
