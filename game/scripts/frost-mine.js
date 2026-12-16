// SOLARA's FROST NOVA leaves ice behind (creator 2026-12-03): crystals that stand in the way and burst when a foe comes close.
// They never hurt her or her allies: they only read foes. Numbers ride state from frames.yml (Savi's picks).
import { hurt } from "./lib/combat.js";
const BURST = `fx
pop shard burst=40 life=.5..1 v=sdir()*(6..14)+up(2..5) size=.12..0.3 spin=-8..8 acc=grav()*.8+drag(1) col=<.75,.92,1> a=1>.7:1>0 sz=$size rot=$age*$spin floor=bounce(.3) r=sprite(stalk,alpha,velocity,.03)
pop mist burst=14 life=.8..1.4 v=sdir()*(2..4)+up(.5..1.5) size=1..2 acc=drag(1.4)+buoy(.2) col=<.8,.93,1> a=0>.1:.5>0 sz=$size*(.6>2.2) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop glow burst=1 life=.4 g=1>0 r=light(<.6,.85,1>,$g*60,14)`;
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return;
  const s = ctx.self.state, me = ctx.self.session, now = ctx.now();
  if (now < (me.next ?? 0)) return ctx.sleep(Math.max(0.03, (me.next - now) / 1000)); me.next = now + 150; // Savi 2026-12-03, lightweight pass: it rests between its looks
  const near = ctx.query({ tags: ["enemy"], radius: s.trip ?? 3 }).some((e) => !e.state.dead && now >= (e.state.allyUntil ?? 0));
  if (!near && now < s.until) return;
  const p = ctx.self.feetPosition, at = { x: p.x, y: p.y + 1, z: p.z };
  for (const e of ctx.query({ tags: ["enemy"], radius: s.radius ?? 5 })) {
    if (e.state.dead || now < (e.state.allyUntil ?? 0)) continue;
    hurt(ctx, s.ownerId, e.id, s.damage ?? 1800, { x: e.feetPosition.x, y: e.feetPosition.y + 1, z: e.feetPosition.z }, undefined, "FROST NOVA[ice burst]");
    const t = ctx.getObject(e.id); if (t && !t.state.dead) { t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + (s.freezeMs ?? 1200)); t.state.frozenUntil = t.state.stunUntil; }
  }
  ctx.emit("fx", { position: at, script: BURST });
  ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-ice-crystal-shards-chime-burst.mp3", position: at, volume: 0.9, pitch: 0.8 });
  ctx.emit("shockwave", { position: at, speed: 18, thickness: 1.2, intensity: 0.4 });
  ctx.destroy(ctx.self.id);
}
