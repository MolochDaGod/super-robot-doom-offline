import { tuneAttack, tuneGuard } from "./custom-bonus.js";
import { animate } from "builtin/tween";
import UNL from "./data/unlocks.yml";
import { sized } from "./sized.js";
// One damage path for every weapon: SRW-style numbers fly, the struck mech flashes, a kill scores.
let ENEMIES = {}, ARCY = {}; // big tables arrive just after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB); every read below falls back until they land
export const combatReady = Promise.all([import("./data/enemies.yml").then((m) => { ENEMIES = m.default; }), import("./data/arcade.yml").then((m) => { ARCY = m.default; })]).catch(() => {});
import FRAMES from "./data/frames.yml";
import { clog } from "./clog.js";
import { current, guardOf } from "./frames.js";
import VS from "./data/vs.yml";
import PLAYER from "./data/player.yml";
import DMG from "./data/damage.yml";
// ARCY: story pilots and skills (creator 2026-11-28), loaded above
import ACE from "./data/weapons.yml"; // the SKS Ace arsenal: a row with guard carries the tower shield (creator 2026-11-26)
export const HEAT = { crit: 1.5, seconds: 5 }; // my pick: a fire hit leaves the target 1.5x as likely to crit for 5 s (creator 2026-11-28 "heat should make the enemy more susceptible to crit")
export const CORRODE = { perStack: 0.15, max: 3, seconds: 10 }; // my pick: +15% per stack, 3 stacks (+45%), 10 s from the last acid hit
// acid eats the armour: add a stack (add 0 just refreshes the clock)
export function corrode(ctx, targetId, add = 1) {
  const t = ctx.getObject(targetId); if (!t || t.state.dead) return;
  const now = ctx.now(), C = t.state.corrode, live = C && now < C.until ? C.stacks : 0;
  const stacks = Math.min(CORRODE.max, live + add);
  if (!stacks) return;
  t.state.corrode = { stacks, until: now + CORRODE.seconds * 1000 };
  if (add && stacks > live) ctx.emit("damageNumber", { position: { x: t.feetPosition.x, y: t.feetPosition.y + 5, z: t.feetPosition.z }, text: `ARMOR -${Math.round(CORRODE.perStack * stacks * 100)}%`, color: "#7dff3a", size: 0.9 });
  if (add && stacks > live) clog(ctx, `${ENEMIES[t.state.kind]?.name ?? "mech"} armor corroded: -${Math.round(CORRODE.perStack * stacks * 100)}% (${stacks}/${CORRODE.max})`, "#7dff3a", t.state.lastHitBy);
}

// STORY PILOTS (creator 2026-11-28: "pilots then need their own stats too"): the pilot's own base times what PP trained; mech parts ride storyMul alone
export function pilotStats(st) { const M = st?.storyMul; if (!M || !st.storyRun) return null; /* pilot stats live in STORY alone: arcade and the modes fly stock, no stat dodges or shaky aim (creator 2026-12-06) */ const PB = ARCY.story?.pilots ?? {}, B = PB[`${st.frame}:${st.mode ?? 1}`] ?? PB[st.frame] ?? {};
  const o = {}; for (const k of ["mel", "rng", "skl", "def"]) o[k] = (B[k] ?? 1) * (M[k] ?? 1);
  { const EV = ARCY.story?.evade ?? {}; o.evaN = Math.max(0, Math.min(200, (B.evade ?? 100) + ((M.eva ?? 1) - 1))); o.evaEvery = o.evaN >= 100 ? (EV.every100 ?? 12) * Math.pow(2, -(o.evaN - 100) / 50) : 0; o.draw = o.evaN <= (EV.drawAt ?? 97) ? Math.max(1 - (EV.drawMax ?? 0.5), 1 - ((EV.drawAt ?? 97) + 1 - o.evaN) * (EV.drawPer ?? 0.02)) : 1; } const hpF = (st.hp ?? 1) / Math.max(1, st.maxHp ?? 1);
  o.out = ((M.guts ?? 1) > 1 && hpF < 0.3 ? 1.2 : 1) * ((M.attk ?? 1) > 1 && hpF > 0.8 ? 1.1 : 1); o.inn = (M.guts ?? 1) > 1 && hpF < 0.3 ? 1 / 0.85 : 1; o.block = (M.block ?? 1) > 1;
  o.hitN = Math.max(0, Math.min(200, (B.hit ?? 100) + ((M.hit ?? 1) - 1))); const HC = ARCY.story?.hitCap ?? 5;
  o.hit = Math.max(0, (o.hitN - 100) / 100 * HC); o.shake = Math.max(0, (100 - o.hitN) / 50 * (ARCY.story?.shakeAt50 ?? 2)); return o; } // HIT 50 shaky, 100 steady, 200 = 5° assist
// HIT (creator 2026-11-28): the gun tells combat how true the last shot was; a clean shot (≤1°) or a close one (≤ half the cone) lifts crit odds, an assisted one doesn't
let AIM = { at: 0, deg: 99 }; export function setAim(deg, at) { AIM = { at, deg }; }
function aimCrit(ctx, P) { if (!P || ctx.now() - AIM.at > 400) return 1; const sc = Math.max(0, Math.min(1, (P.hitN - 50) / 150)); return AIM.deg <= 1 ? 1 + 0.3 * sc : AIM.deg <= Math.max(2, P.hit / 2) ? 1 + 0.15 * sc : 1; }
export const MELEE_RE = /PUNCH|KICK|STOMP|SLASH|SWORD|SABER|KATANA|HALBERD|MACE|HAMMER|AXE|DRILL|GRAPPLE|CUT|MELEE|POUNCE|PARRY|TENSEIGA|IMPALE|SWING|FLURRY|KNUCKLE|BLADE|TOSS|THROW\b/i; // a blow, not a shot, for the AAR
// STYLE (creator 2026-11-28): MELEE trains blows, SHOOTING trains shots: each point over 1.0 lifts and widens the damage roll and the crit odds; a both-at-once attack (thrown, launched off a melee weapon, aura energy) takes half of each, plus a slight crit
export const HYBRID_RE = /AURA SLASH|CRESCENT|TOMAHAWK THROW|^TOMAHAWK$|ROCKET FIST|ROCKET HAMMER|YOYO|SUN WHIP|WIRE CLAW|THROWN |THROW SLAM|GRAB & THROW|SKY THROW|WAR FAN GALE|^HALBERD$|SUN JAVELIN|BOOMERANG/i;
// how much nearer a low-EVADE pilot looks to a foe picking its target (creator 2026-11-28: "97 or less you start to draw shots towards you")
export function drawMul(st) { if (!st?.storyMul || !st.storyRun) return 1; return pilotStats(st)?.draw ?? 1; }
export function styleOf(lb) { return HYBRID_RE.test(lb) ? "both" : MELEE_RE.test(lb) ? "mel" : "rng"; }
export function styleRoll(ctx, P, lb) { if (!P) return { mul: 1, crit: 1 }; const S = ARCY.story?.style ?? {}, k = styleOf(lb);
  const s = k === "both" ? ((P.mel ?? 1) + (P.rng ?? 1)) / 2 : (P[k] ?? 1), x = s - 1;
  if (x <= 0) return { mul: s, crit: Math.max(0.5, s) * (k === "both" ? S.hybridCrit ?? 1.05 : 1) };
  const lo = 1 + x * (S.lo ?? 0.5), hi = 1 + x * (S.hi ?? 1.8);
  return { mul: lo + ctx.random() * (hi - lo), crit: (1 + x * (S.crit ?? 1.5)) * (k === "both" ? S.hybridCrit ?? 1.05 : 1) }; }
// a foe with nothing to shoot: melee attack, no spit, no ranged close-in weapon (creator 2026-12-03)
export const meleeOnly = (E) => !!E && E.attack === "melee" && !E.spit && !E.shotSpeed;
// a god's knot standing aside wears the same "defence" colours as a hostile god's: another knot's stray bolt or blow still lands on it (creator 2026-12-08: "they shot that god mech and it didn't hit")
export function otherKnot(a, b) { return !!(a && b && !a.ally && !b.ally && ((a.neutral || b.neutral) ? !(a.godId && a.godId === b.godId) : !!(a.godId && b.godId && a.godId !== b.godId))); } // rival gods' knots wear one "defence" tag: their fire still lands on each other, doom style // every neutral mech, any faction tag (creator 2026-12-08: "apply this to all neutral mechs as opposed to side chosen mechs")
function raveDmg(ctx, id) { const st = ctx.getObject(id)?.state, R = st?.wishRave, t = ctx.now(); return R && st.frame === "djinn" && t >= R.from && t < R.until ? (FRAMES.djinn?.wishRave?.dmg ?? 1) : 1; }
export function hurt(ctx, shooterId, targetId, dmg, at, raw, src) {
  const t = ctx.getObject(targetId);
  if (t && t.tags?.includes("arcship") && !t.tags.includes("enemy")) return hurtShip(ctx, shooterId, t, dmg, at); // the SKS Arcadia: foes' blows and bolts land on its hull (creator 2026-12-04: "it is NOT taking hardly any damage")
  if (!t || !t.tags?.includes("enemy") || t.state.dead || targetId === shooterId) return false;
  if (t.state.ally && t.state.faction==='sks' && ctx.getObject(shooterId)?.state?.frame && !ctx.getObject(shooterId)?.state?.faction) return false;
  { const shF = ctx.getObject(shooterId)?.state?.faction, tF = t.state?.faction; if (shF === "watch" || tF === "watch" || (shF && tF && shF === tF && !otherKnot(ctx.getObject(shooterId)?.state, t.state))) return false; } // THE PIT's war table: one side never hurts its own; a watcher is out of it both ways
  if (t.state.pilotKill && !String(shooterId ?? "").startsWith("player/")) return false; // the Corrupted SunStar Squad falls to pilots alone (tester 2026-12-01: the god mechs finished the finale before the pilot reached it)
  const driver = ctx.place?.state?.arcStory ? ctx.getObject(shooterId)?.state : null, SMS = driver?.storyMul; // story mode SRW upgrades (creator 2026-11-27): WEAPONS, then MELEE or SHOOTING by the blow's label; SKILL raises crit odds below
  const PSx = SMS ? pilotStats(driver) : null;
  const HOT = t?.state?.heat && ctx.now() < t.state.heat.until ? (HEAT.crit ?? 1.5) : 1; // heat (creator 2026-11-28): a scorched foe crits easier
  let STY = HOT, SMUL = 1; if (SMS) { const lb = String(src ?? current(ctx.getObject(shooterId)?.state ?? {})?.arms?.[((ctx.getObject(shooterId)?.state?.weapon ?? 1) - 1)]?.name ?? ""), sr = styleRoll(ctx, PSx, lb); STY = sr.crit; const m = (SMS.atk ?? 1) * sr.mul * (PSx?.out ?? 1) * tuneAttack(driver,t.state,styleOf(lb),ctx.now()); SMUL = Math.max(1, m); if (m !== 1) dmg = Math.round(dmg * m); }
  if (t.tags.includes("vs")) return hurtPilot(ctx, shooterId, t, dmg, at, raw, src); // THE PIT: another pilot's mech
  const before = t.state.hp ?? 0;
  if (!raw && meleeOnly(ENEMIES[t.state.kind])) dmg = Math.round(dmg * (DMG.meleeOnly?.armor ?? 0.85)); // melee-only foes wear thicker plate (creator 2026-12-03)
  const F = FRAMES[ctx.getObject(shooterId)?.state?.frame]; // the damage ladder: junkdog < ace < gate < djinn, none past the djinn's top hit (creator 2026-11-16)
  if (F && !raw) dmg = Math.round(Math.min(dmg * (F.power ?? 1), (F.cap ?? 1e9) * SMUL * raveDmg(ctx, shooterId)));
  { const rm = raveDmg(ctx, shooterId); if (rm !== 1) dmg = Math.round(dmg * rm); } // THE THIRD WISH overdrive: hits like a class bigger (creator 2026-12-08)
  { const GS = ctx.getObject(shooterId)?.state; if (GS?.frame === "gato" && !raw) { const GM = current(GS)?.M; dmg = Math.round(dmg * (GM?.power ?? F?.power ?? 1) / (F?.power ?? 1) * (1 + (GS.absorbBuff ?? 0) + (GS.rezBuff ?? 0)) * (ctx.now() < (GS.odUntil ?? 0) ? (GS.odMul ?? 1) : 1)); } } // GATOROBO: each mode's own power, then what she has absorbed (creator 2026-12-04)
  if (t.state.sap && ctx.now() < (t.state.sap.until ?? 0)) dmg = Math.round(dmg * (1 + (t.state.sap.m ?? 0))); // a drained foe's defense is down (GOLDEN ABSORB / DRAIN ROAR) // story upgrades lift the cap with the hit, so a trained pilot's top blow still grows (Savi 11-29, todo: upgrades must actually matter)
  let CR = null, CHN = 0; if (F && !raw) { const gl = String(src ?? current(ctx.getObject(shooterId)?.state ?? {})?.arms?.[((ctx.getObject(shooterId)?.state?.weapon ?? 1) - 1)]?.name ?? "");
    const CQ = /\[q\d\]/.test(gl) ? Math.max(1, Number((/\[q(\d)\]/.exec(gl) ?? [])[1] ?? 1)) : 0;
    if (CQ) { CHN = rollChain(ctx, F); CHN = Math.min(CHN, CHAIN.max); if (CHN) { const tot = Math.min(8, CQ + CHN); CR = { name: CHAIN_NAMES[CHN], mul: +(tot / CQ).toFixed(2), color: CHAIN_COLORS[CHN], show: tot }; dmg = Math.round(dmg * tot / CQ); } }
    else if (MG_RE.test(gl)) { CHN = rollChain(ctx, F, (PSx?.skl ?? 1) * STY * aimCrit(ctx, PSx)); if (CHN) { CR = chainTier(CHN, F); dmg = Math.round(dmg * CR.mul); } } else { CR = rollCrit(ctx, F, (PSx?.skl ?? 1) * STY * aimCrit(ctx, PSx)); if (CR) dmg = Math.round(dmg * CR.mul); } } // past the cap: a crit is the one way over it
  { const AS = ctx.place?.state, AE = ENEMIES[t.state.kind]; if (AS?.arcStory && AS.arc && !AS.arc.mode && !raw && (t.state.ace || AE?.acePilot) && String(shooterId ?? "").startsWith("player/")) { // ACE NEAR-MISS (creator 2026-12-06: "not on less than Ace, but Ace should at least have the miss chance in story"; easy a soft half of yours, equal on the ace tiers)
    const EV = ARCY.story?.evade ?? {}, AD = EV.aceDodge ?? {}, D = (ARCY.difficulty ?? []).find((x) => x.id === AS.arc.diff) ?? {}, share = D.tier ? (AD.tier ?? 1) : (AD[D.base ?? D.id ?? "normal"] ?? 0.75), every = (PSx?.evaEvery || EV.every100 || 12) / Math.max(0.05, share);
    if (share > 0 && ctx.now() - (t.state.aceDodgeAt ?? -1e9) >= every * 1000) { t.state.aceDodgeAt = ctx.now(); dmg = Math.max(1, Math.round(dmg * (EV.scratch ?? 0.15))); CR = null; ctx.emit("damageNumber", { position: { ...t.feetPosition, y: t.feetPosition.y + (AE?.height ?? 4) + 0.6 }, text: "NEAR MISS", color: "#9ad7ff", size: 0.9 }, { audience: { player: shooterId } }); } } }
  const SH = ctx.getObject(shooterId)?.state, KF = F?.crystal, fire = !!(KF && !raw && SH?.amped); // mimi's charged crystal: the second pilot's fire magic lights the shots (creator 2026-11-17)
  if (fire) { dmg = Math.round(dmg * KF.fireMul); src = (src ?? (current(SH)?.arms?.[(SH.weapon ?? 1) - 1]?.name ?? "hit")) + "[fire]"; }
  { const UE = ENEMIES[t.state.kind]?.unseen; if (UE) { // the unseen: a melee blow or a coin finds it; anything else mostly glances through
    const lbl0 = String(src ?? current(SH ?? {})?.arms?.[(SH?.weapon ?? 1) - 1]?.name ?? "");
    if (/PUNCH|KICK|COIN|STOMP|TENSEIGA|HAMMER|TOMAHAWK/i.test(lbl0)) { t.state.revealUntil = ctx.now() + UE.revealMs; const AP = ctx.getObject(targetId + "/art")?.sprite?.material?.params; if (AP) AP.veil = 1; } // the hit itself lights it, no wait on its own update
    else if (ctx.now() > (t.state.revealUntil ?? 0)) dmg = Math.round(dmg * UE.hiddenMul);
  } }
  { const AG = ENEMIES[t.state.kind]?.astralGhost; if (AG && t.state.anchor) { // the astral pilot: tethered to its wreck, untouchable till the wreck breaks
    const an = ctx.getObject(t.state.anchor);
    if (an && !an.state?.dead) { ctx.emit("damageNumber", { position: at ?? { x: t.feetPosition.x, y: t.feetPosition.y + 2.5, z: t.feetPosition.z }, text: "PHASED · BREAK THE WRECK", color: "#9fe8ff" }); return false; }
    t.state.anchor = null; const AP = ctx.getObject(targetId + "/art")?.sprite?.material?.params; if (AP) AP.veil = 1;
  } }
  if (t.state.frozenUntil && ctx.now() < t.state.frozenUntil && MELEE_RE.test(String(src ?? current(SH ?? {})?.arms?.[(SH?.weapon ?? 1) - 1]?.name ?? ""))) { // a melee blow cracks a frozen foe out, hard (Savi's pick: x1.5)
    t.state.frozenUntil = 0; t.state.stunUntil = ctx.now(); dmg = Math.round(dmg * 1.5);
    ctx.emit("damageNumber", { position: { x: t.feetPosition.x, y: t.feetPosition.y + 4.5, z: t.feetPosition.z }, text: "SHATTER x1.5", color: "#bfefff", size: 1.1 });
    ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-ice-crack-freeze-shatter.mp3", position: t.feetPosition, volume: 0.8, pitch: 1.2 }); }
  const C = t.state.corrode, eaten = C && ctx.now() < C.until ? C.stacks : 0;
  if (eaten) dmg = Math.round(dmg * (1 + CORRODE.perStack * eaten)); // acid-eaten armour: every source hits harder
  let TM = 1; { const lbl = src ?? current(SH ?? {})?.arms?.[(SH?.weapon ?? 1) - 1]?.name; if (lbl && lbl !== "ZAP" && !/^HALO PARRY/.test(lbl)) { TM = typeMul(blendOf(lbl), t.state.kind); if (/MAGNETO/.test(lbl)) { TM = Math.max(1, TM); dmg = Math.round(dmg * 1.25); ctx.emit("damageNumber", { position: at ?? { x: t.feetPosition.x, y: t.feetPosition.y + 3, z: t.feetPosition.z }, text: "PIERCE!", color: "#9fe8ff", size: 0.8 }); } if (TM !== 1) dmg = Math.round(dmg * TM); } } // its weakness or resistance to this hit's types
  { const lbH = src ?? current(SH ?? {})?.arms?.[(SH?.weapon ?? 1) - 1]?.name; if (lbH && (blendOf(lbH).fire ?? 0) > 0) { const was = t.state.heat && ctx.now() < t.state.heat.until; t.state.heat = { until: ctx.now() + (HEAT.seconds ?? 5) * 1000 }; if (!was) ctx.emit("damageNumber", { position: { x: t.feetPosition.x, y: t.feetPosition.y + 5.5, z: t.feetPosition.z }, text: "HEATED · CRIT UP", color: "#ff7a3a", size: 0.9 }); } }
  t.state.hp -= (t.state.holdsOn || /\[spare\]/.test(String(src ?? ""))) ? Math.min(dmg, Math.max(0, (t.state.hp ?? 0) - 1)) : dmg; // the sun's god mechs are battered, never felled (Savi's pick 2026-12-01: all six still died at 5x HP)
  { const A = SH?.aar; if (A) { const lb = String(src ?? current(SH)?.arms?.[(SH.weapon ?? 1) - 1]?.name ?? ""); if (MELEE_RE.test(lb)) A.hitsM = (A.hitsM ?? 0) + 1; else A.hitsR = (A.hitsR ?? 0) + 1; A.dmg = (A.dmg ?? 0) + Math.max(0, dmg); } } // the After Action Report's hits (creator 2026-11-25)
  t.state.lastHitBy = shooterId; t.state.lastHurtAt = ctx.now();
  if (SH && SH.frame) { const nowG = ctx.now(), killing = t.state.hp <= 0; // GRAPPLES (creator 2026-11-28): "Anything that is living grapple is removed. Anything that is a substance or the player is tangled up is not removed but lessened slightly."
    if (SH.tangledBy === targetId && nowG < (SH.tangledUntil ?? 0)) { SH.tangledUntil = nowG + (SH.tangledUntil - nowG) * 0.5; SH.tangledBy = null; /* tentacles are both (creator 2026-11-28): the grip breaks, the wrap left behind is goo that each later hit loosens */ ctx.emit("damageNumber", { position: { x: t.feetPosition.x, y: t.feetPosition.y + 5, z: t.feetPosition.z }, text: "GRIP BROKEN · WRAP LOOSENED", color: "#ffd08a", size: 1 }); }
    else if (!SH.tangledBy && nowG < (SH.tangledUntil ?? 0)) SH.tangledUntil = nowG + (SH.tangledUntil - nowG) * 0.85; // glue, goo, frost: fighting loosens it a little
    if (SH.hitBy === targetId) SH.stgCut = (SH.stgCut ?? 0) + (killing ? 3 : 1); }
  const E = sized(ENEMIES[t.state.kind], t.state.size) ?? {};
  const pos = at ?? { x: t.feetPosition.x, y: t.feetPosition.y + (E.height ?? 4) * 0.6, z: t.feetPosition.z };
  ctx.emit("damageNumber", { position: pos, value: dmg, color: dmg >= 2000 ? "#ffd04a" : eaten ? "#7dff3a" : "#ffffff", crit: dmg >= 2000, size: dmg >= 2000 ? 1.4 : 1 });
  if (TM >= 1.15 || TM <= 0.85) ctx.emit("damageNumber", { position: { ...pos, y: pos.y - 0.8 }, text: TM > 1 ? "WEAK!" : "RESIST", color: TM > 1 ? "#ff6a3a" : "#8a9ab0", size: 0.8 });
  if (CR) { ctx.emit("damageNumber", { position: { ...pos, y: pos.y + 1.2 }, text: `${CR.name}! x${CR.show ?? CR.mul}`, color: CR.color ?? "#ffd04a", crit: true, size: 1 + Math.min(1, CR.mul / 10) }); clog(ctx, `${CR.name} x${CR.mul}`, CR.color ?? "#ffd04a", shooterId); if (CR.mul >= 4) ctx.emit("hitstop", { duration: 0.06 }, { audience: { player: shooterId } }); }
  ctx.emit("flash", { target: targetId, color: "#ffffff", duration: 0.08 });
  flinch(ctx, shooterId, t, pos);
  if (CHN >= 2) chainStagger(ctx, shooterId, t, CHN, F);
  // every hit logs: what did it, to whom, how much, HP left (creator 2026-11-16: log every damage contact). A source with no name is the shooter's armed weapon
  const sh = ctx.getObject(shooterId), cur = sh?.state?.frame ? current(sh.state) : null;
  const label = src ?? cur?.arms?.[(sh.state.weapon ?? 1) - 1]?.name ?? "hit";
  clog(ctx, `${label} → ${E.name ?? "mech"}${eaten ? " (acid-eaten)" : ""} · ${Math.max(0, Math.round(t.state.hp)).toLocaleString()} HP left`, dmg >= 2000 ? "#ffd04a" : eaten ? "#7dff3a" : "#ffffff", shooterId, `hit:${targetId}:${label}`, dmg);
  element(ctx, shooterId, t, dmg, pos, label, E.radius ?? 1.5, false);
  if (before > 0 && t.state.hp <= 0) creditKill(ctx, shooterId, t, E, label);
  return true;
}
// THE KILL'S OWNER (creator 2026-12-09: "if someone dies in an environment, give the kill to the most recent player or unit ... to deal damage to it, including pp", like SPT Layzner): a shot-down and a death by fall, crush or blast both land here, once per unit
export function creditKill(ctx, shooterId, t, E, label) {
  if (t.state.killCredited) return; t.state.killCredited = true;
    const me = ctx.getObject(shooterId);
    if (me?.state?.aar) { const K = me.state.aar.kills ?? {}, nm = E.name ?? t.state.kind ?? "unit"; me.state.aar.kills = { ...K, [nm]: (K[nm] ?? 0) + 1 }; } // AAR: every unit shot down, by name
    if (me) { me.state.kills = (me.state.kills ?? 0) + 1; me.state.score = (me.state.score ?? 0) + (E.score ?? 100); if (me.tags?.includes("player") || me.state.frame) me.state.scrap = (me.state.scrap ?? 0) + Math.round((E.score ?? 100) * (UNL.scrapPerScore ?? 1)); }
    if (me?.state?.frame && ctx.place.state?.arcStory) { const PK = ARCY.story?.pp ?? {}, ace = !!(t.state.ace || E.acePilot); let n = PK.perKill ?? 1; // PILOT POINTS (creator 2026-11-28: "one per enemy, unless an ace, then 3-6 depending on how much stronger or weaker the ace was than the player")
      if (ace) { const r = (t.state.maxHp ?? E.hp ?? 1) / Math.max(1, me.state.maxHp ?? 1), A = PK.ace ?? [3, 6]; n = Math.round(Math.max(A[0], Math.min(A[1], A[0] + (A[1] - A[0]) * (r - 0.5) / 2.5))); } // half your HP or less = 3, three times yours or more = 6
      me.state.storyPP = (me.state.storyPP ?? 0) + n; me.state.ppKill = (me.state.ppKill ?? 0) + n; ctx.emit("damageNumber", { position: { ...t.feetPosition, y: t.feetPosition.y + (E.height ?? 4) }, text: `+${n} PP`, color: ace ? "#ffd84a" : "#5ae0ff", size: ace ? 1.4 : 0.9 }, { audience: { player: me.id } }); }
    clog(ctx, `${me?.displayName ?? (me?.state?.faction ? `${String(me.state.faction).toUpperCase()} ${ENEMIES[me.state.kind]?.name ?? "mech"}` : "a pilot")} destroyed ${E.name ?? "a mech"} with ${label} (+${E.score ?? 100})`, "#ffd04a");
  }
// THE PIT (creator 2026-11-18: vs battling): a pilot's mech takes VS.damageMul of the blow, through its own guard and armour; a shoot-down scores
function hurtPilot(ctx, shooterId, t, dmg, at, raw, src) {
  const st = t.state; if (!st.frame || st.hp <= 0) return false;
  const sh = ctx.getObject(shooterId), F = FRAMES[sh?.state?.frame];
  if (F && !raw) dmg = Math.min(dmg * (F.power ?? 1), F.cap ?? 1e9);
  const pos = at ?? { x: t.feetPosition.x, y: t.feetPosition.y + 1.5, z: t.feetPosition.z };
  const g = guardMul(st, t, sh?.feetPosition, false, pos, F?.eye, src ?? (sh?.state?.frame ? current(sh.state)?.arms?.[(sh.state.weapon ?? 1) - 1]?.name : null));
  dmg = Math.round(dmg * (VS.damageMul ?? 0.3) * g); if (dmg <= 0) { ctx.emit("damageNumber", { position: pos, text: "GUARDED", color: "#ffe28a" }); return true; }
  const before = st.hp; st.hp -= dmg; st.vsLastHitBy = shooterId;
  ctx.emit("damageNumber", { position: pos, value: dmg, color: "#ff8a5a", size: 1.1 });
  ctx.emit("flash", { target: t.id, color: "#ff6040", duration: 0.08 });
  const label = src ?? (sh?.state?.frame ? current(sh.state)?.arms?.[(sh.state.weapon ?? 1) - 1]?.name : null) ?? "hit";
  clog(ctx, `${label} → ${t.displayName ?? "pilot"} · ${Math.max(0, Math.round(st.hp)).toLocaleString()} HP left`, "#ff8a5a", shooterId, `vs:${t.id}:${label}`, dmg);
  element(ctx, shooterId, t, dmg, pos, label, 1.5, true);
  if (before > 0 && st.hp <= 0) {
    st.vsDeaths = (st.vsDeaths ?? 0) + 1;
    if (sh?.state) sh.state.vsKills = (sh.state.vsKills ?? 0) + 1;
    clog(ctx, `${sh?.displayName ?? "a pilot"} shot down ${t.displayName ?? "a pilot"}'s ${FRAMES[st.frame]?.name ?? "mech"} with ${label}`, "#ffd04a");
    ctx.emit("screenShake", { intensity: 0.4, duration: 0.3 }, { audience: { player: shooterId } });
  }
  return true;
}
// the art rocks away from where the hit landed, as the shooter sees it, then settles (scripts/mat-mech-views.js reads flinch)
function flinch(ctx, shooterId, t, at) {
  const art = ctx.getObject(t.id + "/art"), P = art?.sprite?.material?.params; if (!P) return;
  const s = ctx.getObject(shooterId)?.feetPosition ?? at, fx = t.feetPosition.x - s.x, fz = t.feetPosition.z - s.z;
  const side = (at.x - t.feetPosition.x) * -fz + (at.z - t.feetPosition.z) * fx; // hit point left/right of centre, from the shooter
  const k = side > 0.15 ? -1 : side < -0.15 ? 1 : (ctx.random() < 0.5 ? -1 : 1);
  animate(ctx, art, { "sprite.material.params.flinch": [k, 0] }, { duration: 0.28, easing: "easeOutQuad" });
}
export function splash(ctx, shooterId, center, radius, dmg, skip = [], src = "SPLASH") {
  for (const e of ctx.query({ tags: ["enemy"], center, radius })) if (!skip.includes(e.id)) hurt(ctx, shooterId, e.id, Math.round(dmg * 0.6), undefined, undefined, src);
}

// a raised guard halves a hit and staggers the striker: the Real Robot's tower shield (slot 4), and
// Gate 2's samurai flurry, the blade spun fast enough to wall off blows (creator 2026-11-16: same bonus as the shield)
// what share of a blow lands: 0.5 under a raised guard (tower shield, Gate 2 flurry, Gate 3 armor is its own refund in player-gun.js)
// Gate 1 (creator 2026-11-16): ground front 1, ground side 1/2, ground behind 1/4; air front 1/2, air side 1/4, air behind 1/8
// side = 60°-120° off its look, behind = past 120° (my pick)
export const UNDER = { mul: 0.5, below: 1 }; // Gate 2's red plate skirt: hits from more than 1 m under its feet take half (creator 2026-11-16: half; the 1 m my pick)
// EMP V (creator 2026-11-18): front 3/4, side 1/2, behind 1/4; a shot that lands on the head takes it full. head = top 18% of the body (my pick)
export const EMP_ARMOR = { front: 0.75, side: 0.5, behind: 0.25, head: 1, headFrac: 0.18 };
function facing(body, from) { // 1 front, 2 side (60°-120° off its look), 3 behind
  if (!from || !body?.feetPosition) return 1;
  const y = (body.camera?.rotation?.yaw ?? 0) * Math.PI / 180, dx = from.x - body.feetPosition.x, dz = from.z - body.feetPosition.z, l = Math.hypot(dx, dz);
  if (l < 0.01) return 1;
  const dot = (-Math.sin(y) * dx - Math.cos(y) * dz) / l; return dot < -0.5 ? 3 : dot < 0.5 ? 2 : 1;
}
export function isHeadshot(body, at) { const b = body?.bounds; return !!(b && at && typeof at.y === "number" && at.y > b.max.y - b.size.y * EMP_ARMOR.headFrac); }
// DAMAGE TYPES (creator 2026-11-22): a hit's blend of types from its weapon name, then the target's resist table (damage.yml)
const PATS = (DMG.patterns ?? []).map(([t, re]) => [t, new RegExp(re, "i")]), blendCache = new Map();
export function blendOf(label, kind) {
  const L = String(label ?? "").replace(/\[.*?\]/g, "").trim(), key = L + "|" + (kind ?? ""); let b = blendCache.get(key);
  if (!b) { b = DMG.splits?.[L] ?? DMG.splits?.[L.toUpperCase()]; if (!b) { const hit = PATS.find(([, re]) => re.test(L)); b = { [hit?.[0] ?? DMG.kinds?.[kind] ?? "kinetic"]: 1 }; } blendCache.set(key, b); }
  return b;
}
export function typeMul(blend, resistKey) { const R = DMG.resist?.[resistKey]; if (!R) return 1; let m = 0, w = 0; for (const [t, share] of Object.entries(blend)) { m += share * (R[t] ?? 1); w += share; } return w ? m / w : 1; }
export function enemyBlend(what) { const t = DMG.enemyAttacks?.[what]; return t ? { [t]: 1 } : blendOf(what); }
// size against size (creator 2026-11-22: damage between size categories): a hit lands x (attacker height / target eye)^pow, clamped. my picks in player.yml sizeRatio
export function sizeMul(st, aH) { const R = PLAYER.sizeRatio, eye = FRAMES[st?.frame]?.modes?.[st?.mode]?.eye ?? FRAMES[st?.frame]?.eye; if (!R || !eye || !aH) return 1; return Math.min(R.noPenalty?.includes(st.frame) ? 1 : R.max, Math.max(R.min, Math.pow(aH / eye, R.pow))); }
// acid on a pilot's mech (creator 2026-11-28: "acid attacks specifically ... their own effects on armor"): each acid hit adds a CORRODE stack on the mech, every later hit lands harder till it wears off
function acidEats(st, dtype) { if (!st || !dtype) return 1; const now = Date.now(), C = st.corrode, live = C && now < C.until ? C.stacks : 0;
  let n = live; if ((enemyBlend(dtype).acid ?? 0) > 0) { n = Math.min(CORRODE.max, live + 1); st.corrode = { stacks: n, until: now + CORRODE.seconds * 1000 }; }
  return 1 + CORRODE.perStack * live; }
const PIERCE_RE = new RegExp(DMG.armorPierce ?? "drill|rail|lance|pierc|slug", "i");
export const pierces = (dtype) => !!dtype && typeof dtype === "string" && PIERCE_RE.test(dtype);
export function guardMul(st, body, from, shieldOnly, at, aH, dtype) { const g = guardMulCore(st, body, from, shieldOnly, at, aH, dtype); return !shieldOnly && st?.frame === "gato" && ((st.absorbBuff ?? 0) > 0 || (st.rezBuff ?? 0) > 0) ? g / (1 + (st.absorbBuff ?? 0) * (FRAMES.gato?.absorb?.def ?? 0.5) + (st.rezBuff ?? 0)) : g; } // GATOROBO: stolen DEFENSE, every mode (creator 2026-12-09)
function guardMulCore(st, body, from, shieldOnly, at, aH, dtype) { let g = guardMul0(st, body, from, shieldOnly, at); if (shieldOnly) return g; if (g > 0 && pierces(dtype) && !(st.frame === "real" && ACE[st.weapon]?.guard)) g = 1; /* the Ace's tower shield is a shield, not plating: it still halves slugs (Savi 2026-11-30, tester: slug rifles went straight through it) */ /* armor piercing: plating means nothing, the pilot's DEFENSE still does */ if (st && dtype && FROSTY.test(dtype)) st.chillIn = (st.chillIn ?? 0) + 1; if (st && dtype && /blast|sonic|sound|shriek|roar|song|boom|shock ?wave|force/i.test(dtype)) st.dazeIn = (st.dazeIn ?? 0) + 1; /* daze: player.js rolls it */ /* ice: player.js rolls the freeze */ return (st?.frame === "gato" && st.absorbBuff ? 1 / (1 + st.absorbBuff) : 1) * g * acidEats(st, dtype) * (aH ? sizeMul(st, aH) : 1) * (dtype ? typeMul(enemyBlend(dtype), st?.frame) : 1) * tuneGuard(st) / storyGuard(st); }
function storyGuard(st) { const M = st?.storyMul; if (!M || !st.storyRun) return 1; const P = pilotStats(st); if (!P) return 1;
  if (P.evaEvery > 0) { const t = Date.now(); if (t - (st.freeDodgeAt ?? 0) >= P.evaEvery * 1000 / Math.max(1, st.shipField ?? 1)) { st.freeDodgeAt = t; st.evadeAt = t; return 1 / Math.max(0.05, ARCY.story?.evade?.scratch ?? 0.15); } } /* a near miss, not a clean miss: the dodge leaves a scratch (creator 2026-12-06: "tighter near-misses with scratch damage") */ // EVADE: a free dodge on its timer, SRW Flash (creator 2026-11-28)
  return (M.arm ?? 1) * P.def * P.inn * (P.block && Math.random() < 0.125 ? 2 : 1); } // story ARMOR and DEFENSE: each step divides what lands (creator 2026-11-27) // dtype: the enemy attack (damage.yml enemyAttacks) or a weapon name
// crits (creator 2026-11-22): every frame rolls PLAYER.crit; a frame with its own crits table (junkdog) rolls that ladder instead, rarest tier first
export function rollCrit(ctx, F, sk = 1) { const T = F?.crits ?? PLAYER.crit?.tiers ?? []; let r = ctx.random(); for (const c of T) { if ((r -= c.chance * sk) < 0) return c; } return null; } // sk: story SKILL
function guardMul0(st, body, from, shieldOnly, at) {
  if (!st) return 1;
  if (!shieldOnly && st.jetArmor) return 0.25; // sun titan's jet burst: a quarter, because super robot (creator 2026-11-25 #86935)
  if (!shieldOnly && st.mode && typeof FRAMES[st.frame]?.modes?.[st.mode]?.armorAbsorbing === "number" && (st.absorbs?.length > 0)) return FRAMES[st.frame].modes[st.mode].armorAbsorbing; // GatoRobo Lion: plated while holding stolen buffs (creator 2026-12-09)
  if (!shieldOnly && st.mode && typeof FRAMES[st.frame]?.modes?.[st.mode]?.armor === "number") return FRAMES[st.frame].modes[st.mode].armor; // a mode's own plating: GatoRobo sabertooth, medium-robot armor (creator 2026-12-08)
  if (!shieldOnly && st.form && FRAMES[st.frame]?.forms?.[st.form]?.armor) return FRAMES[st.frame].forms[st.form].armor;
  if (!shieldOnly && FRAMES[st.frame]?.forms && FRAMES[st.frame].armor) return FRAMES[st.frame].armor; // sun titan's robot-form plating // Sun Titan's tank shrugs, the jet is thin (creator 2026-11-25)
  { const G = guardOf(st); if (G) { if (st.parry) return 0; if (st.shielding) return G.mul; } } // HALO GUARD (creator 2026-11-18): a tap is a flash of full shield, held it's a dome that takes a share
  if (!shieldOnly && st.frame === "emp" && body) { if (isHeadshot(body, at)) return EMP_ARMOR.head; return [EMP_ARMOR.front, EMP_ARMOR.side, EMP_ARMOR.behind][facing(body, from) - 1]; }
  if (!shieldOnly && st.frame === "gate" && st.mode === 2 && !st.cutting && body?.feetPosition && from && typeof from.y === "number" && from.y < body.feetPosition.y - UNDER.below) return UNDER.mul;
  if (!shieldOnly && st.frame === "gate" && st.mode === 2 && st.blade && body?.feetPosition && from) { // the katana's out: the drill folds back on the left arm as a shield, 1/4 damage from the front and the drill side (creator 2026-11-25)
    const y = (body.camera?.rotation?.yaw ?? 0) * Math.PI / 180, dx = from.x - body.feetPosition.x, dz = from.z - body.feetPosition.z, l = Math.hypot(dx, dz);
    if (l > 0.01) { const fw = (-Math.sin(y) * dx - Math.cos(y) * dz) / l, rt = (Math.cos(y) * dx - Math.sin(y) * dz) / l; if (fw > 0.5 || rt < -0.5) return 0.25; }
  }
  if (st.frame === "real" && ACE[st.weapon]?.guard) return ACE[st.weapon].guard; // shield on vulcan, carbine, bazooka, saber (creator 2026-11-26)
  if ( (st.frame === "aura" && st.weapon === 1) || (st.frame === "gate" && st.mode === 2 && st.cutting)) return 0.5;
  if ((st.frame === "gate" && st.mode === 1 || st.frame === "beetle" || (st.frame === "gato" && st.mode === 3)) && body) { // GATOROBO's tiger wears Gate 1's facing armour (creator 2026-12-04) // beetlebird: a tiny gate 1 (creator 2026-11-19), the shell turns what hits the flanks and back
    const air = body.grounded === false;
    let face = 1; // 1 front, 2 side, 3 behind
    if (from && body.feetPosition) {
      const y = (body.camera?.rotation?.yaw ?? 0) * Math.PI / 180, dx = from.x - body.feetPosition.x, dz = from.z - body.feetPosition.z, l = Math.hypot(dx, dz);
      if (l > 0.01) { const dot = (-Math.sin(y) * dx - Math.cos(y) * dz) / l; face = dot < -0.5 ? 3 : dot < 0.5 ? 2 : 1; }
    }
    return [1, 0.5, 0.25, 0.125][face - 1 + (air ? 1 : 0)];
  }
  return 1;
}
export function sapOut(ctx, st) { const S = st?.sap; return S && ctx.now() < (S.until ?? 0) ? 1 - (S.m ?? 0) : 1; } // a drained foe hits softer (GATOROBO, creator 2026-12-04)
export function guarded(st, body, from) { return guardMul(st, body, from, true) < 1; } // shields stagger; gate 2's skirt doesn't

// HALO GUARD's parry (creator 2026-11-18): a blow landing in the flash goes back into the part that threw it, harder
export function parryBack(ctx, pl, attacker, raw, what) {
  if (!pl?.state || !guardOf(pl.state) || !pl.state.parry || !attacker || attacker.state?.dead) return false;
  const G = guardOf(pl.state), at = { x: attacker.feetPosition.x, y: attacker.feetPosition.y + 2, z: attacker.feetPosition.z };
  hurt(ctx, pl.id, attacker.id, Math.round(raw * G.reflectMul), at, true, `HALO PARRY[${what ?? "reflect"}]`);
  ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: "PARRIED!", color: "#ffe28a", crit: true, size: 1.4 });
  ctx.emit("shockwave", { position: { x: pl.feetPosition.x, y: pl.feetPosition.y + 1.2, z: pl.feetPosition.z }, speed: 18, thickness: 0.8, intensity: 0.5 });
  ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-divine-shield-parry-bright-bell-ping.mp3", position: pl.feetPosition, volume: 1 });
  ctx.emit("hitstop", { duration: 0.08 }, { audience: { player: pl.id } });
  pl.state.parried = (pl.state.parried ?? 0) + 1;
  return true;
}

// FROST and ELECTRIC (creator 2026-11-18: any attack with frost, on any mech or enemy, slows a little; a crit stuns and slows harder.
// electricity slows the same and zaps whoever is in contact with the target). Read off the attack's name. Numbers: my picks.
export const ELEMENTS = { freezeChance: 0.25, slow: 0.75, slowMs: 1500, critSlow: 0.5, critSlowMs: 2500, stunMs: 800, crit: 2000, zapReach: 2.5, zapMul: 0.3, zapMax: 3 };
const FROSTY = /frost|ice|cryo|freez|blizzard|snow/i, SHOCKY = /spark|electr|lightning|thunder|zap|\bEMP?\b|EM (yoyo|giga|tornado|torus|gear|beam)|tornado|torus|hurricane|volt|arc/i;
function element(ctx, shooterId, t, dmg, pos, label, radius, pilot) {
  const L = String(label ?? ""), frost = FROSTY.test(L), shock = !frost && SHOCKY.test(L);
  if (!frost && !shock) return;
  const X = ELEMENTS, now = ctx.now(), crit = dmg >= X.crit, st = t.state;
  const frozeNow = frost && !pilot && now < (st.frozenUntil ?? 0) - 1; const ms = crit && frost ? X.critSlowMs : X.slowMs, mul = crit && frost ? X.critSlow : X.slow;
  if (pilot) { st.tangledUntil = Math.max(st.tangledUntil ?? 0, now + ms); st.tangleSlow = mul; st.tangledBy = null; if (frost) st.chillIn = (st.chillIn ?? 0) + (crit ? 99 : 1); }
  else { const live = now < (st.slowUntil ?? 0) ? (st.slowMul ?? 1) : 1; st.slowMul = Math.min(mul, live); st.slowUntil = Math.max(st.slowUntil ?? 0, now + ms); if (frost && (crit || ctx.random() < (X.freezeChance ?? 0.25))) { st.stunUntil = Math.max(st.stunUntil ?? 0, now + X.stunMs * (crit ? 1.5 : 1)); st.frozenUntil = st.stunUntil; } }
  const at = { x: pos.x, y: pos.y + 0.8, z: pos.z };
  if (frost) {
    ctx.emit("damageNumber", { position: at, text: crit || (!pilot && now < (st.frozenUntil ?? 0)) ? "FROZEN!" : "CHILLED", color: "#9adfff", size: crit ? 1.2 : 0.8 });
    ctx.emit("flash", { target: t.id, color: "#9adfff", duration: crit ? 0.4 : 0.15 });
    if (crit) ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-ice-crack-freeze-shatter.mp3", position: pos, volume: 0.7 });
    return;
  }
  ctx.emit("damageNumber", { position: at, text: "ZAP", color: "#fff27a", size: 0.8 });
  ctx.emit("flash", { target: t.id, color: "#fff27a", duration: 0.12 });
  if (/ZAP/.test(L)) return; // an arc doesn't arc again
  let n = 0;
  for (const e of ctx.query({ tags: ["enemy"], center: t.feetPosition, radius: radius + X.zapReach + 2 })) {
    if (e.id === t.id || e.id === shooterId || e.state?.dead || n >= X.zapMax) continue;
    n++; hurt(ctx, shooterId, e.id, Math.round(dmg * X.zapMul), undefined, true, "ZAP");
  }
  if (n) ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-electric-arc-zap-crackle.mp3", position: pos, volume: 0.6 });
}

// MACHINE GUN CRIT CHAINS (creator 2026-11-27): a crit, then a chance at double, triple, quadruple; JunkDog's chain climbs to 8x.
// a double or better staggers the struck mech 1/3, 2/3 or a full meter; JunkDog's chains also shove it back, to make up the size gap. chances my picks
export const MG_RE = /\bMG\b|MACHINE ?GUN|VULCAN|GATLING|SMG|UZI|CHAIN ?GUN|MINI ?GUN|GAU|RIFLE|CARBINE|PISTOL|HANDCANNON|REVOLVER|SHOTGUN|SNIPE|AUTOCANNON|BLASTER|GIANT BOW|CROSSBOW/i; // small arms and snipers chain too (creator 2026-11-27)
export const COIN_RE = /^COIN SHOT/i; // every charge weapon tags [qN] (coin, bows, photon ray, mimic grenade): a crit chain to 4x, PLUS 1x per quarter of the charge meter, so 8x tops (creator 2026-11-27)
export const CHAIN = { first: 0.08, next: 0.35, max: 4, junkMax: 8, junkFirst: 0.12, junkNext: 0.45, stunMs: 1200, knock: 4 };
const CHAIN_NAMES = ["", "CRIT", "DOUBLE CRIT", "TRIPLE CRIT", "QUAD CRIT", "PENTA CRIT", "HEXA CRIT", "SEPTA CRIT", "OCTO CRIT"];
const CHAIN_COLORS = ["", "#ffd04a", "#ffb03a", "#ff7a3a", "#ff4040", "#ff40a0", "#d040ff", "#7a5aff", "#40e0ff"];
function rollChain(ctx, F, sk = 1) { const J = F?.name === "JUNKDOG" || F === FRAMES.junk, max = J ? CHAIN.junkMax : CHAIN.max;
  if (ctx.random() >= (J ? CHAIN.junkFirst : CHAIN.first) * sk) return 0; let n = 1; while (n < max && ctx.random() < (J ? CHAIN.junkNext : CHAIN.next)) n++; return n; }
function chainTier(n, F) { return { name: CHAIN_NAMES[n], mul: n === 1 ? 1.5 : n, color: CHAIN_COLORS[n] }; }
function chainStagger(ctx, shooterId, t, n, F) {
  const J = F === FRAMES.junk, frac = Math.min(1, (n - 1) / 3), now = ctx.now(); // double 1/3, triple 2/3, quad and up a full meter
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + CHAIN.stunMs * frac);
  const s = ctx.getObject(shooterId)?.feetPosition ?? t.feetPosition, dx = t.feetPosition.x - s.x, dz = t.feetPosition.z - s.z, l = Math.hypot(dx, dz) || 1;
  const push = CHAIN.knock * frac * (J ? 1 + (n - 1) * 0.5 : 1); // JunkDog's long chains throw harder
  t.velocity = { x: dx / l * push, y: (t.velocity?.y ?? 0) + (J && n >= 4 ? 2 + n * 0.4 : 1), z: dz / l * push };
  const at = { x: t.feetPosition.x, y: t.feetPosition.y + 2.5, z: t.feetPosition.z };
  ctx.emit("damageNumber", { position: at, text: `STAGGER ${"▮".repeat(Math.round(frac * 3))}${"▯".repeat(3 - Math.round(frac * 3))}`, color: "#9ad8ff", size: 0.9 });
  ctx.emit("shake", { target: t.id, intensity: 0.2 + frac * 0.4, duration: 0.3 + frac * 0.3 });
  if (n >= 4) ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: at, pitch: 0.6 + n * 0.05, volume: 0.8 });
  clog(ctx, `${CHAIN_NAMES[n]} staggered ${ENEMIES[t.state.kind]?.name ?? "mech"} (${Math.round(frac * 3)}/3)${J ? " · knocked back" : ""}`, CHAIN_COLORS[n], shooterId);
}

// the SKS Arcadia's hull: a foe's hit, scaled by the ship form you fly (arcade.yml command.hullTake) and the run's dmgIn; no friendly fire
function hurtShip(ctx, shooterId, t, dmg, at) {
  if (t.state.dead || (t.state.hp ?? 0) <= 0) return false;
  const sh = ctx.getObject(shooterId), sf = sh?.state?.faction;
  if (!sh || sh.tags?.includes("player") || String(shooterId ?? "").startsWith("player/") || sf === "sks" || sh.state?.ally || sh.state?.edf || sh.state?.neutral) return false;
  const run = ctx.place?.state?.arc?.run ?? ctx.place?.state?.arc, diff = run?.diff ?? ctx.place?.state?.arc?.diff ?? "normal";
  const D = (ARCY?.difficulty ?? []).find((x) => x.id === diff) ?? {}, sk = D.ship ?? "islandship", C = ARCY?.command ?? {};
  const d = Math.max(1, Math.round(dmg * (C.hullTake?.[sk] ?? 1) * (D.dmgIn ?? 1) * (C.shipHitMul ?? 1) * ((t.state.fieldDown ?? 0) > ctx.now() ? (C.map?.forms?.[sk]?.fieldOffMul ?? 1) : 1))); // the field is down after her MAP blast
  t.state.hp = Math.max(0, (t.state.hp ?? 0) - d);
  const pos = at ?? { x: t.feetPosition.x, y: t.feetPosition.y + 3, z: t.feetPosition.z };
  ctx.emit("damageNumber", { position: pos, value: d, color: "#7fc8ff" });
  ctx.emit("fx", { position: pos, script: "fx\npop sp burst=10 life=.3..0.6 v=sdir()*(4..9) size=.1..0.2 acc=grav()+drag(1.5) col=<3,2.2,1> a=1>0 sz=$size r=sprite(ember,add,velocity,.02)" });
  return true;
}
