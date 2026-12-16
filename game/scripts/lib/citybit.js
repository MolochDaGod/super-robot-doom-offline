// CITY STRUCTURES (creator 2026-12-08: "citi structures should take damage if shot at or stepped on or landed on. if a super solid structure ... that would easily support the weight, then it disregards this entirely"
// and "you hafta pay a repair bill for them at mission end if you caused any of it yourself"). A light building is tagged citybit with state.cityHp; a bunker, pylon,
// temple or mech-scale tower carries no tag and shrugs everything off. A pilot's damage goes on their own tab, player.state.cityBill, paid at stage clear.
// Numbers my picks: bill = 1 resource per 10 damage, +150 for each building brought down.
export const BILL = { perDmg: 0.1, perDrop: 150 };
const DUST = `fx
pop dust burst=40..60 on=box(%w|8,%h|6,%w|8) life=1.2..2.4 v=up(1..3)+sdir()*(1..3) size=1..2.4 acc=buoy(.3)+drag(1.2) col=<.62,.6,.58> a=0>.5:.45>.7:.25>0 sz=$size*(.6>2) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop chunks burst=18..28 on=box(%w|8,%h|6,%w|8) life=1..1.8 v=up(4..8)+sdir()*(3..6) size=.3..0.8 spin=-6..6 acc=grav() col=<.45,.45,.48> a=1 sz=$size rot=$age*$spin floor=bounce(.3) r=sprite(chip,alpha)`;
const CHIP = `fx
pop bits burst=6..10 life=.4..0.8 v=sdir()*(2..4)+up(1..2) size=.12..0.25 acc=grav() col=<.6,.6,.62> a=1>0 sz=$size r=sprite(chip,alpha)
pop puff burst=2..3 life=.6..1 v=up(.5..1) size=.6..1 acc=drag(1) col=<.6,.58,.55> a=0>.35:.3>0 sz=$size*(.6>1.6) r=sprite(smoke-puff,alpha)`;
export function bitOf(ctx, id) {
  let t = id ? ctx.getObject(id) : null, n = 0;
  while (t && !t.tags?.includes("citybit") && t.parent?.id && n++ < 3) t = ctx.getObject(t.parent.id);
  return t?.tags?.includes("citybit") ? t : null;
}
// a blow on whatever was hit: false when it is no city piece (or a solid one)
export function strikeBit(ctx, id, dmg, at, byPlayer) {
  if (!ctx.place?.state?.arcCmd) return false; // ACTION MODE keeps every building indestructible (creator 2026-12-08); COMMAND breaks them
  const b = bitOf(ctx, id); if (!b) return false;
  const s = b.state; if (s.down || !(s.cityMax > 0) || !(dmg > 0)) return true;
  const d = Math.min(dmg, Math.max(0, s.cityHp ?? s.cityMax)); s.cityHp = (s.cityHp ?? s.cityMax) - dmg;
  if (byPlayer?.state) byPlayer.state.cityBill = (byPlayer.state.cityBill ?? 0) + d * BILL.perDmg;
  const now = ctx.now();
  if ((s.cityHp ?? 0) <= 0) {
    s.down = true; s.citySy = b.scale?.y ?? 1; if (byPlayer?.id) s.brokeBy = byPlayer.id; if (byPlayer?.state) { byPlayer.state.cityBill += BILL.perDrop; byPlayer.state.cityDrops = (byPlayer.state.cityDrops ?? 0) + 1; }
    const p = b.feetPosition, h = s.cityH ?? 8, w = s.cityW ?? 8;
    ctx.emit("fx", { position: { x: p.x, y: p.y + h * 0.3, z: p.z }, script: DUST, params: { w: w * 0.5, h: h * 0.4 } });
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-concrete-building-collapse-rumble.mp3", position: { x: p.x, y: p.y + 2, z: p.z }, volume: 1, maxDistance: 300 });
    ctx.emit("screenShake", { intensity: 0.25, duration: 0.5 }, { audience: { nearby: p, radius: 60 } });
    ctx.emit("damageNumber", { position: { x: p.x, y: p.y + h + 2, z: p.z }, text: byPlayer ? "COLLATERAL · ON YOUR TAB" : "COLLAPSED", color: "#ffb060", size: 1.1 });
    ctx.place.state.coverEpoch=now; b.physics = "none"; b.castShadow = false;
    const sx = b.scale?.x ?? 1, sz = b.scale?.z ?? 1;
    try { animate(ctx, b, { "scale.y": 0.12 }, { duration: 1.4, easing: "easeInQuad" }); } catch { b.scale = { x: sx, y: 0.12, z: sz }; } // it comes down into a heap of rubble that stays till the stage ends
    return true;
  }
  if (now >= (b.session?.chipAt ?? 0)) { if (b.session) b.session.chipAt = now + 150;
    ctx.emit("fx", { position: at ?? b.feetPosition, script: CHIP });
    ctx.emit("flash", { target: b.id, color: "#ffd0a0", duration: 0.08 });
    if (s.cityHp < s.cityMax * 0.5 && !s.cracked) { s.cracked = true; s.cityCol = b.material?.color ?? null; b.material = { ...(b.material ?? {}), color: "#5a5652" }; } } // past half: scorched and cracked
  return true;
}
// what stood under a landing or a step: weight by height of the fall and the mech's size
import { roofDamage } from './roof-load.js';
export function stompBit(ctx, pl, fallSpeed, load) {
  if (!load || !ctx.place.state.arcCmd) return;
  const p = pl.feetPosition, R = raycastDown(ctx, p, pl.id); if (!R) return;
  const dmg = roofDamage(load,fallSpeed);
  strikeBit(ctx, R, dmg, p, pl);
}
import { raycast } from "builtin/physics";
import { animate } from "builtin/tween";
function raycastDown(ctx, p, self) { const h = raycast(ctx, { x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, { distance: 2, ignoreEntities: [self], tags: ["citybit"] }) ?? raycast(ctx, { x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, { distance: 2, ignoreEntities: [self] }); return h?.id ?? null; }

// PATCH DOMES (creator 2026-12-09: breaking a habitat and fixing it are "a pair of gameplay mechanics"): the Arcadia's crew rebuilds every
// fragile building that's down or cracked on this stage, cheapest first, out of the run's pool. A patch you pay for comes off your own tab
// and cools the locals by one building. Prices my picks: a fallen building costs what bringing it down billed (150), a cracked one 40.
export const PATCH = { down: 150, cracked: 40 };
export function patchBits(ctx, pl) {
  const P = ctx.place.state.arcRes; let n = P ? P.n : Infinity, fixed = 0, spent = 0, left = 0;
  const all = ctx.query({ tags: ["citybit"] }).filter((o) => o.state?.down || o.state?.cracked).sort((a, b) => (a.state.down ? 1 : 0) - (b.state.down ? 1 : 0));
  if (!all.length) return "nothing broken out here";
  for (const row of all) {
    const b = ctx.getObject(row.id); if (!b) continue; const st = b.state, cost = st.down ? PATCH.down : PATCH.cracked;
    if (n < cost) { left++; continue; }
    n -= cost; spent += cost; fixed++;
    const wasDown = st.down;
    if (wasDown) { ctx.place.state.coverEpoch=ctx.now(); b.physics = "static"; b.castShadow = true; try { animate(ctx, b, { "scale.y": st.citySy ?? 1 }, { duration: 1.2, easing: "easeOutBack" }); } catch { b.scale = { ...(b.scale ?? { x: 1, z: 1 }), y: st.citySy ?? 1 }; } }
    if (st.cracked && st.cityCol) b.material = { ...(b.material ?? {}), color: st.cityCol };
    st.down = false; st.cracked = false; st.cityHp = st.cityMax;
    const ps = pl?.state; if (ps && wasDown) { ps.cityBill = Math.max(ps.cityBilled ?? 0, (ps.cityBill ?? 0) - BILL.perDrop); ps.cityDrops = Math.max(0, (ps.cityDrops ?? 0) - 1); }
    const p = b.feetPosition, h = st.cityH ?? 8;
    ctx.emit("fx", { position: { x: p.x, y: p.y + h * 0.5, z: p.z }, script: WELD, params: { w: (st.cityW ?? 8) * 0.5, h: h * 0.5 } });
    ctx.emit("damageNumber", { position: { x: p.x, y: p.y + h + 2, z: p.z }, text: wasDown ? "REBUILT" : "PATCHED", color: "#3cff7a", size: 1.1 });
  }
  if (P && spent) ctx.place.state.arcRes = { ...P, n: Math.max(0, P.n - spent), spent: (P.spent ?? 0) + spent };
  if (fixed) ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-repair-arm-weld-and-power-up.mp3", position: pl?.feetPosition ?? { x: 0, y: 2, z: 0 }, volume: 1, maxDistance: 400 });
  return fixed ? `crew patched ${fixed} building${fixed > 1 ? "s" : ""} (-${spent})${left ? ` · ${left} still broken (can't pay)` : ""}` : `${left} broken · can't pay the crew`;
}
const WELD = `fx
pop weld burst=50..70 on=box(%w|8,%h|6,%w|8) life=.3..0.7 v=sdir()*(2..6)+up(1..3) size=.06..0.12 acc=grav() col=hdr(5,4,1.6)>hdr(2,.8,.2) a=1>0 sz=$size r=sprite(ember,add,velocity,.02)
pop shine burst=30 on=box(%w|8,%h|6,%w|8) life=.8..1.4 v=up(1..2) size=.4..0.8 col=hdr(.6,2.4,1) a=0>.2:.8>0 sz=$size*(.5>1.4) r=sprite(soft-disc,add)`;
