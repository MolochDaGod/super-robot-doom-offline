// ROGUE GATE (creator 2026-11-30): a pirate boss roll. A scrapped Gate Robot that fights like one: every few seconds it splits
// into three jets that scatter and scream overhead, then slams back together beside you in its next gate. Rides beside scripts/enemy.js:
// enemy.js reads ENEMIES[state.kind] each tick, so swapping the kind swaps the whole fighting style. Timings are Savi's picks.
let ENEMIES = null; import("./lib/data/enemies.yml").then((m) => { ENEMIES = m.default; }).catch(() => {}); // big tables arrive just after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB)
import { clog } from "./lib/clog.js";
import { animate } from "builtin/tween";
const FORMS = ["rogue_gate1", "rogue_gate2", "rogue_gate3"];
const HOLD = { rogue_gate1: 9, rogue_gate2: 7, rogue_gate3: 10 }; // seconds in each gate
const SPLIT = 1.4; // seconds apart as jets
const JET = `fx
pop trail rate=70 life=.35..0.6 v=sdir()*.6 size=.5..0.9 sz=$size*(1>.2) col=hdr(2.2,.7,4)>hdr(.5,.1,1.2) a=.9>0 r=sprite(soft-disc,add)`;
const REFORM = `fx
pop ring burst=40 life=.5..0.8 v=sdir()*(10..16) size=.6..1.1 acc=drag(3) col=hdr(3,1,5)>hdr(.6,.2,1) a=1>0 sz=$size*(1>.3) r=sprite(soft-disc,add)
pop smoke burst=16 life=1..1.6 v=sdir()*(3..6)+up(1) size=1.5..2.5 acc=drag(1.5)+buoy(.3) col=<.3,.28,.35> a=0>.45:.3>.7:.2>0 sz=$size*(.7>2) r=sprite(smoke-puff,alpha)
pop flash burst=1 life=.15 size=14 col=hdr(4,2,6) a=1>0 r=sprite(soft-disc,add)
pop glow burst=1 life=.4 r=light(<.8,.4,1>,40,30)`;
const ROAR = "/cdn/voice-gravelly-menacing-adult-man-roaring-saying-CHANGE%20GATE!.mp3";

function art(ctx) { try { return ctx.getObject(`${ctx.self.id}/art`); } catch { return null; } }

export function update(ctx, dt) {
  if (!ENEMIES) return;
  if (ctx.place.timeScale === 0) return;
  const me = ctx.self, s = me.state, ss = me.session, now = ctx.now();
  if (s.dead || (s.hp ?? 1) <= 0) { if (ss.jets) { for (const j of ss.jets) ctx.destroy?.(j); ss.jets = null; } return ctx.sleep(1); } // Savi 2026-12-03, lightweight pass: down or lying low, it rests till something writes to it
  if (s.neutral) return ctx.sleep(1); // a crew lying low: it waits to be provoked
  ss.next ??= now + HOLD[s.kind] * 1000 * (0.6 + ctx.random() * 0.4);
  if (!ss.splitEnd && now >= ss.next) split(ctx, me, s, ss, now);
  else if (ss.splitEnd && now >= ss.splitEnd) reform(ctx, me, s, ss, now);
}

function split(ctx, me, s, ss, now) {
  const p = me.feetPosition, h = ENEMIES[s.kind]?.height ?? 9, A = art(ctx);
  if (A) A.visible = false;
  ss.jets = [];
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + ctx.random(), out = { x: p.x + Math.cos(a) * 30, y: p.y + h + 18 + i * 4, z: p.z + Math.sin(a) * 30 };
    const id = ctx.spawn({ tags: ["roguejet"], lifetime: SPLIT + 0.3, physics: "none", castShadow: false, feetPosition: { x: p.x, y: p.y + h * 0.5, z: p.z }, rotation: { lookAt: out, include: ["yaw", "pitch"] },
      primitive: { kind: "cone", radius: 0.9, height: 4 }, pivot: "center", material: { color: ["#4a4a55", "#5a3a7a", "#3a3a44"][i], metalness: 0.7, roughness: 0.4, emissive: "#a040ff", emissiveIntensity: 0.6 }, fx: { script: JET } });
    if (id) { ss.jets.push(id); const j = ctx.getObject(id); if (j) animate(ctx, j, { "feetPosition.x": out.x, "feetPosition.y": out.y, "feetPosition.z": out.z }, { duration: SPLIT * 0.55, easing: "easeOutCubic" }); } }
  ctx.emit("playSound", { clip: "/cdn/moodboard-scifi-neon/sfx-jet-flyby-scream.mp3", position: { ...p }, volume: 1, maxDistance: 220 });
  clog(ctx, "ROGUE GATE · JET SPLIT · it's coming down somewhere", "#c070ff");
  ss.splitEnd = now + SPLIT * 1000;
  // where it lands: beside the nearest pilot, a little behind their shoulder
  let best = null, bd = 1e9; for (const pl of ctx.place.players) { if (!pl.state?.frame || pl.state.dead) continue; const d = Math.hypot(pl.feetPosition.x - p.x, pl.feetPosition.z - p.z); if (d < bd) { bd = d; best = pl; } }
  const a = ctx.random() * 6.283, c = best && bd < 160 ? best.feetPosition : p;
  ss.land = { x: c.x + Math.cos(a) * 14, z: c.z + Math.sin(a) * 14, y: Math.max(p.y, c.y) + 2 };
}

function reform(ctx, me, s, ss, now) {
  const i = FORMS.indexOf(s.kind), next = FORMS[(i + 1 + Math.floor(ctx.random() * 2)) % 3], E = ENEMIES[next];
  if (ss.land) { me.feetPosition = ss.land; me.velocity = { x: 0, y: 0, z: 0 }; }
  s.kind = next;
  const A = art(ctx); if (A && E?.sprite) { A.sprite = { ...(A.sprite ?? {}), texture: E.sprite, size: [E.width, E.height] }; A.visible = true; } else if (A) A.visible = true;
  ss.jets = null; ss.splitEnd = 0; ss.next = now + (HOLD[next] ?? 8) * 1000; ss.land = null;
  const at = { ...me.feetPosition };
  ctx.emit("fx", { position: { x: at.x, y: at.y + 4, z: at.z }, script: REFORM });
  ctx.emit("shockwave", { position: at, speed: 30, thickness: 1.2, intensity: 0.8 });
  ctx.emit("screenShake", { intensity: 0.5, duration: 0.35 }, { audience: { nearby: at, radius: 60 } });
  ctx.emit("playSound", { clip: ROAR, position: at, volume: 1, maxDistance: 260 });
  ctx.emit("playSound", { clip: "/cdn/moodboard-realistic-gritty/sfx-heavy-metal-slam-impact.mp3", position: at, volume: 1, maxDistance: 200 });
  clog(ctx, `ROGUE GATE · CHANGE ${E?.name ?? "GATE"}!`, "#c070ff");
  // the slam itself hurts anyone it lands beside
  for (const pl of ctx.place.players) { if (!pl.state?.frame || pl.state.dead) continue; const d = Math.hypot(pl.feetPosition.x - at.x, pl.feetPosition.z - at.z); if (d < 8) { pl.state.hp -= 600; ctx.emit("damageNumber", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 2, z: pl.feetPosition.z }, value: 600, color: "#c070ff" }); } }
}
