// FINITE RESOURCES and THE SKY DUEL for Arcade campaign runs (creator 2026-11-26).
// The pool is place.state.arcRes { runId, n, earned, spent, paid }: kills, full clears and caches fill it; the Arcadia dock,
// reboots and nothing else spend it. The duel is place.state.arcDuel { at, a, e, end }: look + HUD only, never the win/lose rules.
// Every number: arcade.yml economy: and duel:.
import AR from "./data/arcade.yml";
import { clog } from "./clog.js";
import { current } from "./frames.js";
const mags = (s, k) => { const VL = current(s)?.F?.volleys; if (VL) s.volAmmo = Object.fromEntries(Object.entries(VL).map(([n, v]) => [n, Math.max(s.volAmmo?.[n] ?? 0, Math.round(v.ammo * k))])); const A = current(s)?.arms ?? []; const r = A.find((a) => a.rounds)?.rounds, sh = A.find((a) => a.shells)?.shells, kn = A.find((a) => a.knuckles)?.knuckles; if (r) s.rounds = Math.max(s.rounds ?? 0, Math.round(r * k)); if (sh) s.shells = Math.max(s.shells ?? 0, Math.round(sh * k)); if (kn) s.knuckles = Math.max(s.knuckles ?? 0, Math.round(kn * k)); if (s.mags) { if (k >= 0.999) s.mags = null; else { const M = { ...s.mags }; for (const a of A) if (a.mag?.key && M[a.mag.key] != null) M[a.mag.key] = Math.max(M[a.mag.key], Math.round(a.mag.size * k)); s.mags = M; } } }; // gold magazines too (creator 2026-12-09 "ammo not reloading": the dock skipped s.mags) // the frame's own magazines: rounds, shells, knuckles (creator 2026-11-26: ammo wasn't reloading)
import { animate } from "builtin/tween";
const E = AR.economy ?? {}, DU = AR.duel ?? {};
const BOUNTY = new Set(Object.entries(AR.boons ?? {}).filter(([, b]) => b.kind === "bounty").map(([k]) => k));
let KN = { at: -1, n: 0 }; // hostiles seen last tick on this stage (a moved program re-reads, never pays twice)
let DK = { at: -1, max: 0, next: 0, fire: 0 };

export const econOn = (ctx) => { const r = ctx.place.state.arc; return !!r && !r.mode; };
export const startRes = (diff) => E.start?.[diff] ?? E.start?.normal ?? 2000;
export function bountyOn(run) { return (run.boonKeys ?? []).some((b) => BOUNTY.has(b.key)); }

// the sim's call, each tick of a campaign stage: kill bounty, reboot debts, the checkpoint copy
export function econTick(ctx, run, players, hostile) {
  const s = ctx.place.state; if (run.mode || s.arcRunId == null) return;
  let P = s.arcRes;
  if (!P || P.runId !== s.arcRunId) { const sv = players.map((p) => p.state.arcSave).find((v) => v && v.runId === s.arcRunId && v.res != null);
    P = { runId: s.arcRunId, n: sv ? sv.res : startRes(run.diff), earned: 0, spent: 0, paid: {} }; s.arcRes = P; }
  let add = 0, pay = 0; const paid = { ...(P.paid ?? {}) };
  const cur = hostile.length;
  if (KN.at === run.at && cur < KN.n && run.phase === "fight") { const per = ((E.perKill ?? 30) + (E.perKillPlanet ?? 0) * (run.pi ?? 0)) * (bountyOn(run) ? (E.bountyMul ?? 1.5) : 1); add += Math.round((KN.n - cur) * per); }
  KN = { at: run.at, n: cur };
  for (const p of players) { const r = p.state.rebootPaid ?? 0, was = paid[p.id] ?? r; if (r > was) pay += r - was; if (paid[p.id] !== r) paid[p.id] = r; }
  const changedPaid = Object.keys(paid).some((k) => paid[k] !== P.paid?.[k]);
  if (!add && !pay && !changedPaid) return;
  const n = Math.max(0, Math.round(P.n + add - pay));
  s.arcRes = { ...P, n, earned: P.earned + add, spent: P.spent + Math.min(pay, P.n + add), paid };
  if (n !== P.n) for (const p of players) { const v = p.state.arcSave; if (v && v.runId === s.arcRunId && v.res !== n) p.state.arcSave = { ...v, res: n }; }
}
// a lump payout (full clear, cache, a race's supply drop)
export function earn(ctx, amt) { const P = ctx.place.state.arcRes; if (!P || !amt) return 0; ctx.place.state.arcRes = { ...P, n: P.n + Math.round(amt), earned: P.earned + Math.round(amt) }; return Math.round(amt); }
// the Arcadia dock: repair, then recharge, then reload, each what the pool can pay for
export function dockBuy(ctx, s, what = "all") {
  const P = ctx.place.state.arcRes;
  if (!P) { s.hp = s.maxHp ?? s.hp; s.en = s.maxEn ?? s.en; s.c4Ammo = 3; s.coins = 160; s.arrows = 20; mags(s, 1); s.dockFix = (s.dockFix ?? 0) + 1; return "full HP, EN and ammo"; }
  let n = P.n; const out = [];
  const buy = (have, max, rate, what) => { if (!max || have >= max) return have; const pct = (1 - have / max) * 100, can = Math.min(pct, n / rate); if (can <= 0.01) { out.push(`no ${what} (can't pay)`); return have; }
    const cost = Math.ceil(can * rate); n -= cost; out.push(`${what} +${Math.round(can)}% (-${cost})`); return Math.min(max, Math.round(have + max * can / 100)); };
  if (what === "all" || what === "hp") s.hp = buy(s.hp ?? 0, s.maxHp, E.repairPerPct ?? 9, "HP");
  if (what === "all" || what === "en") s.en = buy(s.en ?? 0, s.maxEn, E.rechargePerPct ?? 3, "EN");
  const R = E.reload ?? 220, sh = what === "all" || what === "ammo" ? Math.min(1, n / R) : -1;
  if (sh > 0) { const cost = Math.ceil(sh * R); n -= cost; s.c4Ammo = Math.max(s.c4Ammo ?? 0, Math.round(3 * sh)); s.coins = Math.max(s.coins ?? 0, Math.round(160 * sh)); s.arrows = Math.max(s.arrows ?? 0, Math.round(20 * sh)); mags(s, sh);
    if (sh >= 0.5) s.dockFix = (s.dockFix ?? 0) + 1; out.push(`ammo ${sh >= 1 ? "full" : Math.round(sh * 100) + "%"} (-${cost})`); } else if (sh === 0) out.push("no reload (can't pay)");
  n = Math.max(0, n); ctx.place.state.arcRes = { ...P, n, spent: P.spent + (P.n - n) };
  return out.join(" · ") + ` · ${n} left`;
}
// the pilot's own machine at a reboot (player-gun.js): pay for the fresh mech, or limp out at the floor share
export function arcReboot(ctx, s) {
  const r = ctx.place.state.arc, P = ctx.place.state.arcRes; if (!r || r.mode || !P) return;
  const cost = E.rebootCost ?? 300, owed = (s.rebootPaid ?? 0) - (P.paid?.[ctx.self.id] ?? (s.rebootPaid ?? 0));
  if (P.n - owed >= cost) { s.rebootPaid = (s.rebootPaid ?? 0) + cost; clog(ctx, `REBOOT PAID · -${cost} resources`, "#ffd84a", ctx.self.id); return; }
  const m = E.rebootMin ?? 0.25; s.hp = Math.max(1, Math.round((s.maxHp ?? 100) * m)); s.en = Math.round((s.maxEn ?? 100) * m); s.c4Ammo = Math.min(s.c4Ammo ?? 0, 1); s.coins = Math.min(s.coins ?? 0, 40); s.arrows = Math.min(s.arrows ?? 0, 5);
  // never stranded (Savi 2026-12-03, tester stalled at the Mercury gate with the pool dry): once the exit is lit, a dry reboot is the Arcadia's free tow, dropped on the gate's doorstep instead of the far drop point
  const g = r.exitOpen && r.gate; if (g) { const R = r.rooms ?? [], room = R.reduce((b, q) => !b || Math.hypot(q.x - g.x, q.z - g.z) < Math.hypot(b.x - g.x, b.z - g.z) ? q : b, null); let ux = room ? room.x - g.x : 0, uz = room ? room.z - g.z : 1; const l = Math.hypot(ux, uz) || 1; if (l < 1) { ux = 0; uz = 1; } else { ux /= l; uz /= l; }
    clog(ctx, `RESOURCES DRY · emergency reboot at ${Math.round(m * 100)}% HP and EN · the Arcadia tows you to the open gate, free`, "#ff9a40", ctx.self.id); return { x: g.x + ux * 12, y: (g.y ?? 0) + 1, z: g.z + uz * 12 }; }
  clog(ctx, `RESOURCES DRY · emergency reboot at ${Math.round(m * 100)}% HP and EN`, "#ff9a40", ctx.self.id);
}
export const DOCK_PRICES = `REPAIR ${E.repairPerPct ?? 9}/% · EN ${E.rechargePerPct ?? 3}/% · AMMO ${E.reload ?? 220}`;

// ---- THE SKY DUEL (ACTION mode campaign stages; never COMMAND, never the Moon core) ----
const BOLT = (c) => `fx
pop bolt burst=1 life=%life|1.3 v=<%dx|0,%dy|0,%dz|0>*(.97..1.03) size=5..8 col=${c} a=1>.9:1>0 r=sprite(ember,add,velocity,.06)
pop boom burst=1 delay=%life|1.3 pos=<%tx|0,%ty|0,%tz|0> life=.7 size=%big|30 col=hdr(4,2,.6)>hdr(1.5,.3,.05) a=1>0 sz=$size*(.3>1.4) r=sprite(soft-disc,add)
pop flak burst=10 delay=%life|1.3 pos=<%tx|0,%ty|0,%tz|0> life=.5..1 v=sdir()*(30..70) size=3..6 col=hdr(3,1.6,.4) a=1>0 r=sprite(ember,add)`;
const BURN = "fx\npop fire rate=?mobile:12|24 on=sphere(30) life=.6..1.2 v=up(10..20) size=14..26 col=hdr(3.4,1.2,.2)>hdr(.8,.15,.03) a=0>.1:1>0 sz=$size*(.6>1.4) r=sprite(flame-wisp,add)\npop smoke on=@fire?.4 life=2..4 v=up(8..14) size=24..40 acc=drag(.4) col=<.12,.1,.1> a=0>.2:.5>0 sz=$size*(.7>2) r=sprite(smoke-puff,alpha)";
export function duelOn(ctx, run) { return !!run && !run.mode && !run.cmd && !ctx.place.state.arcCmd && !run.core && run.type !== "moon-core"; }
export function duelTick(ctx, run, players, hostile, now) {
  const s = ctx.place.state;
  if (!duelOn(ctx, run)) { if (s.arcDuel) s.arcDuel = null; return; }
  if (DK.at !== run.at) { DK = { at: run.at, max: 0, next: 0, fire: 0 }; }
  const A = DU.arcadia ?? { x: -260, y: 340, z: -760, scale: 46 }, X = DU.enemy ?? { x: 300, y: 380, z: -820, scale: 52 };
  let d = s.arcDuel;
  if (!d || d.at !== run.at) { // the two ships take their stations far past the field
    for (const r of ctx.query({ tags: ["arcduel"], select: "ids" })) ctx.destroy(r.id ?? r);
    const ship = (AR.difficulty ?? []).find((x) => x.id === run.diff)?.ship ?? "islandship";
    const ia = ctx.spawn({ tags: ["arcstage", "arcduel"], feetPosition: { x: A.x, y: A.y, z: A.z }, rotation: { lookAt: { x: X.x, y: A.y, z: X.z } }, scale: A.scale, castShadow: false, material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/arcadia-ship.js", params: { ship } } });
    const ie = ctx.spawn({ tags: ["arcstage", "arcduel"], feetPosition: { x: X.x, y: X.y, z: X.z }, rotation: { lookAt: { x: A.x, y: X.y, z: A.z } }, scale: X.scale, castShadow: false, material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/threat-warship.js" } });
    d = { at: run.at, a: 100, e: 100, ia, ie, end: null, wipes: 0 }; s.arcDuel = d;
  }
  if (now < DK.next) return; DK.next = now + (DU.every ?? 500);
  DK.max = Math.max(DK.max, hostile.length);
  const framed = players.filter((p) => p.state.frame);
  const hpShare = framed.length ? framed.reduce((t, p) => t + (p.state.dead ? 0 : Math.max(0, (p.state.hp ?? 0) / (p.state.maxHp || 1))), 0) / framed.length : 1;
  const wipes = run.downs ?? 0, allDown = framed.length > 0 && framed.every((p) => p.state.dead);
  let a = Math.round(Math.max(allDown ? 0 : DU.floor ?? 12, Math.min(100, hpShare * 100 - wipes * (DU.downHit ?? 15))));
  const clear = run.phase === "clear" || hostile.length === 0 && DK.max > 0;
  let e = clear ? 0 : Math.round(100 * hostile.length / Math.max(1, DK.max));
  // fire between them: the winning side shoots more and louder
  const edge = (a - e) / 100, pa = { x: A.x, y: A.y + A.scale * 1.2, z: A.z }, pe = { x: X.x, y: X.y + X.scale * 1.2, z: X.z };
  const shot = (from, to, col, big) => { const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, L = Math.hypot(dx, dy, dz), v = DU.boltSpeed ?? 420, life = L / v;
    ctx.emit("fx", { position: from, script: BOLT(col), params: { dx: dx / L * v, dy: dy / L * v, dz: dz / L * v, life, tx: dx, ty: dy, tz: dz, big } }); };
  if (!d.end) {
    if (ctx.random() < 0.55 + Math.max(0, edge) * 0.45) shot(pa, pe, "hdr(.6,2.4,4)", 26 + Math.max(0, edge) * 30); // Arcadia's beams, blue
    if (ctx.random() < 0.55 + Math.max(0, -edge) * 0.45) shot(pe, pa, "hdr(4,.5,.4)", 26 + Math.max(0, -edge) * 30); // the warship's, red
    if (Math.abs(edge) > 0.3 && ctx.random() < 0.25) { const hit = edge > 0 ? pe : pa; ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-distant-capital-ship-explosion.mp3", position: players[0]?.feetPosition ?? hit, volume: Math.min(0.9, 0.25 + Math.abs(edge) * 0.6), refDistance: 50, maxDistance: 2000 }); }
  }
  let end = d.end;
  if (clear && !end) { end = "won"; const o = ctx.getObject(d.ie); if (o) { o.fx = { script: BURN }; animate(ctx, o, { "feetPosition.y": `-=${X.scale * 4}`, "feetPosition.x": `+=${X.scale * 5}`, "rotation.roll": "+=25" }, { duration: 30, easing: "easeInQuad" }); }
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-distant-capital-ship-explosion.mp3", position: players[0]?.feetPosition ?? pe, volume: 1, maxDistance: 2000 });
    clog(ctx, "SKY DUEL · the T.h.R.E.A.T. warship is burning · it drifts out of the fight", "#3cff7a"); }
  if (allDown && wipes >= d.wipes && !d.down) { shot(pe, pa, "hdr(5,.4,.3)", 80); ctx.emit("screenShake", { intensity: 0.4, duration: 0.6 }); clog(ctx, "SKY DUEL · with the squad down the warship lands a heavy hit on the SKS ARCADIA", "#ff5040"); }
  if (a !== d.a || e !== d.e || end !== d.end || allDown !== !!d.down) s.arcDuel = { ...d, a, e, end, down: allDown, wipes };
}
