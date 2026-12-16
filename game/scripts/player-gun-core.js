import {warm,toggleWarm} from './lib/flight-cache.js';
import {dressDrops} from './lib/pickup-style.js';
import { impact as burstArt } from "./lib/impact-budget.js";
import { cycleGlyphs } from "./lib/pad-glyphs.js";
import { pilotPad } from "./lib/pilot-pad.js";
import FRONT from "./lib/data/front.yml";
import { unpause, held as heldP } from "./lib/pause.js";
import { xAtTable } from "./war-input.js";
// Super Robot DOOM: the pilot's robot. Picks a frame on arrival (Real / Gate / Djinn), then fires its arms,
import UNL from "./lib/data/unlocks.yml";
// swings its melee, uses its special, and (Gate Robot) transforms. HP/EN live on player.state.
import { getInputRay as inputRay } from "builtin/physics";
import { raycast } from "./lib/ray-root.js";
const quietEmit = (ctx, name, ...a) => { const st = ctx.self?.state; if (st?.menu || (ctx.self?.place === "arcade" && ctx.place?.state?.arc?.phase === "hangar" && (st?.storyTrain || st?.hgLaunch))) return null; return ctx.emit(name, ...a); }; // paused or in the hangar menu: the mech is silent (creator 2026-11-29: "or making any noise at all while paused")
function camFwd(ctx) { const q = ctx.self.camera?.rotation; if (!q || q.w == null) return null; const x = q.x, y = q.y, z = q.z, w = q.w, d = { x: -2 * (x * z + w * y), y: -2 * (y * z - w * x), z: -(1 - 2 * (x * x + y * y)) }, l = Math.hypot(d.x, d.y, d.z); return l > 0.5 ? { x: d.x / l, y: d.y / l, z: d.z / l } : null; }
// the crosshair is the screen's centre: aim down the camera, never the freed mouse pointer (creator 2026-12-06: "pointing NOWHERE NEAR the crosshairs" after the pause menu freed the cursor)
function getInputRay(ctx, input) { const r = inputRay(ctx, input), d = ctx.self.session?.apDir ?? camFwd(ctx); if (r && ctx.self.session?.apDir && input?.pressed?.fire) ctx.log(`[SAVI-AIM] raw=${r.direction.x.toFixed(2)},${r.direction.y.toFixed(2)},${r.direction.z.toFixed(2)} cam=${d ? d.x.toFixed(2)+','+d.y.toFixed(2)+','+d.z.toFixed(2) : 'none'} o=${r.origin.y.toFixed(1)}`); return r && d ? { ...r, direction: d } : r; } // apDir is written only by Savi's dev autopilot on her tester bodies; a player never has it
import { rotationFromDirection } from "builtin/vec3";
import RULES from "./lib/data/rules.yml";
import VS from "./lib/data/vs.yml";
import { hurt, splash, corrode, pilotStats, setAim } from "./lib/combat.js";
import { current, FRAMES, guardOf } from "./lib/frames.js";
import PSPR from "./lib/data/psprites.yml"; // the mech other pilots see (creator 2026-12-03)
import { SPARKS, BOOM, BIGBOOM } from "./lib/fxprogs.js";
const P = RULES.player;
const ORDER = [1, 10, 2, 12, 14, 3, 4, 5, 8, 11, 13, 6, 7, 9]; // the hangar cursor walks the cards as they sit on screen (creator 2026-11-17)
import ARC_YML from "./lib/data/arcade.yml";
const ARC_DOCK = ARC_YML.dock ?? { radius: 26 };
const DOCK_LINES = ["all", "hp", "en", "ammo", "domes"];
const PICKS = { 1: "junk", 2: "real", 3: "gate:1", 4: "gate:2", 5: "gate:3", 6: "djinn", 7: "emp", 8: "aura", 9: "sun", 10: "beetle", 11: "mimi", 12: "hiker", 13: "solara", 14: "gato" }; // the hangar: real robots, medium (each gate its own launch), super
const NOVA = `fx
pop arc burst=60 on=disc(%r|8) life=.4..0.8 v=up(4..9)+sdir()*2 size=.1..0.25 acc=curl(2)*3+drag(1) col=hdr(1.5,4,4.5)>hdr(.3,1.2,1.6) a=1>0 sz=$size r=sprite(ember,add,velocity,.05)
pop swirl burst=40 on=disc(%r|8) life=.6..1.1 v=up(3..6) size=.8..1.6 acc=vortex(9)+buoy(1)+drag(1) col=hdr(.8,2.2,2.6) a=0>.5:.6>0 sz=$size*(.6>1.4) rot=spin(1) r=sprite(smoke-puff,add)
pop glow burst=1 life=.5 g=1>0 r=light(<.4,.9,1>,$g*80,%r|8*2)`;
const EYEBEAM = `fx
// the eye beams: each a sine wave up and down, the two beams mirror opposites (%sd ±1), a caduceus pair (creator 2026-11-16)
pop core burst=%n|120 life=.1..0.13 u=0..1 pos=<%dx|0,%dy|0,%dz|-1>*$u*%len|20+<0,1,0>*%sd|1*%amp|.05*($u*%len|20/6)~*($u*%len|20*.55+%ph|0).sin size=%w|.18 col=hdr(4,3.6,1.7) a=1>.6:.9>0 sz=$size*(.25+.75*($u*%len|20/8)~) r=sprite(soft-disc,add)
pop halo burst=%h|40 life=.1..0.14 u=.15..1 pos=<%dx|0,%dy|0,%dz|-1>*$u*%len|20+<0,1,0>*%sd|1*%amp|.05*($u*%len|20/6)~*($u*%len|20*.55+%ph|0).sin size=%w|.18*2.4 col=hdr(1.2,.85,.2) a=(.35>0)*($u*%len|20/10)~ sz=$size*($u*%len|20/10)~ r=sprite(soft-disc,add)`;
const RESIDUE = `fx
pop swirl rate=?low:30|60 win=0;4.4 life=1.2..1.8 ph=0..6.283 pos=orbit(.6+$age*1.4,.8,$ph,<0,.1,0>+<0,1,0>*$age*1.2,<0,1,0>) size=.12..0.24 col=<.4,1.2,.15>><.2,.6,.06> a=0>.15:.8>.7:.5>0 sz=$size*(1>1.8) r=sprite(droplet,alpha)
pop mist rate=?low:6|12 win=0;4.4 on=disc(2.4) life=1.4..2.2 v=up(.3..0.7) size=.6..1.1 acc=buoy(.3)+curl(.4)+drag(.8) col=<.35,.8,.2> a=0>.2:.25>.7:.15>0 sz=$size*(.7>1.8) rot=spin(.4) r=sprite(smoke-puff,alpha)
pop bubble rate=?low:10|20 win=0;4.4 on=disc(2.2) life=.4..0.8 v=up(.4..0.9) size=.08..0.16 col=<.5,1.3,.2> a=.9>0 sz=$size*(1>1.6) r=sprite(soft-disc,alpha)
pop slick n=1 win=0;4.6 size=5.5 col=<.18,.6,.06> a=0>.08:.6>.85:.6>0 sz=$size r=sprite(soft-disc,alpha,ground)`;
const ACID = `fx
pop gush burst=90 life=.7..1.3 v=<%dx|0,%dy|0,%dz|-1>*(16..26)+sdir()*(1.2..2.6) size=.12..0.26 acc=grav()*.9+drag(.4) col=<.35,1.1,.12>><.2,.7,.06> a=.9>.8:.85>0 sz=$size*(1>1.4) floor=die r=sprite(soft-disc,alpha,velocity,.06)
pop core burst=40 life=.35..0.6 v=<%dx|0,%dy|0,%dz|-1>*(20..30)+sdir()*.5 size=.25..0.4 acc=grav()*.5 col=hdr(.9,2.6,.4) a=.7>0 sz=$size*(1>2) r=sprite(soft-disc,add,velocity,.05)
pop splash on=@gush life=.4..0.8 burst=4 v=up(1.5..3)+sdir()*(1..2) size=.06..0.12 acc=grav() col=<.4,1.2,.15> a=.9>0 floor=die r=sprite(soft-disc,alpha)
pop puddle on=@gush?.5 life=3..5 v=<0,0,0> size=.5..0.9 col=<.25,.85,.08> a=.75>.8:.6>0 sz=$size*(.4>1:1>1) r=sprite(soft-disc,alpha,ground)
pop swirl rate=?low:220|480 win=0;.55 life=.9..1.3 ph=0..6.283 pos=orbit(.3+$age*2.2,2.6,$ph,<%dx|0,%dy|0,%dz|-1>*$age*17,<%dx|0,%dy|0,%dz|-1>) size=.1..0.22 col=<.45,1.3,.15>><.15,.6,.05> a=0>.1:.85>.7:.6>0 sz=$size*(1>2.2) r=sprite(droplet,alpha,velocity,.08)
pop mist rate=?low:50|110 win=0;.55 life=1..1.5 ph=0..6.283 pos=orbit(.5+$age*2.6,2.2,$ph,<%dx|0,%dy|0,%dz|-1>*$age*15,<%dx|0,%dy|0,%dz|-1>) size=.4..0.7 col=<.4,.9,.25> a=0>.2:.3>.7:.2>0 sz=$size*(.6>2.4) rot=spin(.6) r=sprite(smoke-puff,alpha)
pop fume on=@gush?.3 life=1.2..2 v=up(.6..1.2) size=.3..0.5 acc=buoy(.4)+drag(.8) col=<.5,.9,.3> a=0>.3:.3>0 sz=$size*(.6>2) r=sprite(smoke-puff,alpha)`;
const STORM = `fx
pop bolt burst=60 life=.3..0.6 v=<%dx|0,%dy|0,%dz|-1>*(18..30)+sdir()*(1.5..3) size=.08..0.16 acc=drag(.6) col=hdr(.6,1.8,4.5)>hdr(.3,.9,3) a=(1>.8:.9>0)*flick(14,.5) sz=$size r=sprite(ember,add,velocity,.12)
pop core burst=40 life=.35..0.6 v=<%dx|0,%dy|0,%dz|-1>*(20..30)+sdir()*.5 size=.25..0.4 col=hdr(.5,1.6,4) a=.7>0 sz=$size*(1>2) r=sprite(soft-disc,add,velocity,.05)
pop swirl rate=?low:220|480 win=0;.55 life=.9..1.3 ph=0..6.283 pos=orbit(.3+$age*2.2,2.8,$ph,<%dx|0,%dy|0,%dz|-1>*$age*17,<%dx|0,%dy|0,%dz|-1>) size=.1..0.22 col=hdr(.5,1.5,3.8)>hdr(.2,.6,2) a=(0>.1:.9>.7:.6>0)*flick(9,.4) sz=$size*(1>2) r=sprite(ember,add,velocity,.1)
pop mist rate=?low:50|110 win=0;.55 life=1..1.5 ph=0..6.283 pos=orbit(.5+$age*2.6,2.4,$ph,<%dx|0,%dy|0,%dz|-1>*$age*15,<%dx|0,%dy|0,%dz|-1>) size=.4..0.7 col=<.25,.55,1> a=0>.2:.3>.7:.2>0 sz=$size*(.6>2.4) rot=spin(.6) r=sprite(smoke-puff,alpha)
pop glow burst=1 life=.5 g=1>0 r=light(<.4,.7,1>,$g*60,22)`;
const CONE = `fx
pop gust burst=70 life=.35..0.7 v=<%dx|0,0,%dz|-1>*(14..28)+sdir()*3 size=.6..1.4 acc=drag(1.5) col=<%r|4,%g|1.5,%b|.4> a=1>.6:.8>0 sz=$size*(.5>2) rot=spin(.6) r=sprite(flame-wisp,add)
pop glow burst=1 life=.4 g=1>0 r=light(<1,.6,.3>,$g*50,20)`;
const RAINBOW_HIT = `fx
pop flick burst=?mobile:14|28 on=sphere(1.2) life=.08..0.2 v=sdir()*(6..14) size=.08..0.16 col=hdr(5,4,2)>hdr(3,.8,2.4)>hdr(.6,2.6,4) a=1>0 sz=$size r=sprite(ember,add,velocity,.02)
pop pock burst=?mobile:6|12 on=sphere(1.4) life=.06..0.16 size=.5..0.9 col=hdr(5,4.4,2.6) a=1>0 sz=$size*(1>.3) r=sprite(soft-disc,add)
pop glow burst=1 life=.15 g=1>0 r=light(<1,.8,.5>,$g*40,10)`; // each spray that lands: a stutter of bullet flashes and ricochets on the armor (creator 2026-12-09: shots hitting, not vapor)
// LION's twin pistols (creator 2026-12-09): every element sprays out of each muzzle in a rainbow, every shot; each round flies forward then bursts like a string of Chinese firecrackers
const RAINBOW = `fx
pop fire burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(5,1.2,.3) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop firepop on=@fire burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(5,1.2,.3)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop ember burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(5,2.6,.4) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop emberpop on=@ember burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(5,2.6,.4)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop spark burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(5,4.6,.8) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop sparkpop on=@spark burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(5,4.6,.8)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop leaf burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(1.2,4.6,1) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop leafpop on=@leaf burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(1.2,4.6,1)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop frost burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(1.2,3,5) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop frostpop on=@frost burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(1.2,3,5)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop force burst=?mobile:2|4 life=.3..0.5 v=<%dx|0,%dy|0,%dz|-1>*(50..70)+sdir()*(2..5) size=.08..0.14 col=hdr(3.2,1.4,5) a=1 sz=$size r=sprite(ember,add,velocity,.015)
pop forcepop on=@force burst=?mobile:4|8 life=.25..0.6 v=sdir()*(2..6) acc=drag(6) size=.25..0.5 col=hdr(3.2,1.4,5)*1.4 a=flick(18,.9) sz=$size*(1.3>.2) r=sprite(soft-disc,add)
pop paper on=@fire burst=?mobile:4|8 life=.6..1.1 v=sdir()*(3..7)+up(1..3) size=.06..0.12 spin=-12..12 acc=grav()*.5+drag(2) col=<.85,.08,.06> a=1>.7:1>0 sz=$size rot=$age*$spin r=sprite(soft-disc,alpha)
pop smoke on=@ember burst=?mobile:1|2 life=.6..1 v=up(.5..1) size=.5..0.9 acc=buoy(.4)+drag(1.2) col=<.55,.52,.5> a=0>.15:.35>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,alpha)
pop flash burst=1 life=.06 g=1>0 r=light(<1,.85,.6>,$g*30,8)`;
// the chest's shotgun: a fan of fire pellets thrown wide, short-lived so it reads as close range
const SCATTER = `fx
pop pellets burst=90 life=.25..0.55 v=<%dx|0,0,%dz|-1>*(30..55)+<-%dz|1,0,%dx|0>*(-34..34)+<0,1,0>*(-6..8) size=.25..0.6 acc=drag(2.2) col=hdr(5,2,.5)>hdr(2.4,.6,.1) a=1>.7:.9>0 sz=$size r=sprite(ember,add,velocity,.05)
pop gust burst=40 life=.2..0.4 v=<%dx|0,0,%dz|-1>*(10..20)+<-%dz|1,0,%dx|0>*(-14..14)+sdir()*2 size=.8..1.6 acc=drag(3) col=<4,1.5,.4> a=1>0 sz=$size*(.6>2) rot=spin(.6) r=sprite(flame-wisp,add)
pop glow burst=1 life=.3 g=1>0 r=light(<1,.6,.3>,$g*70,22)`;
const DUST = `fx
pop dirt burst=40 on=disc(1.2) life=.6..1.2 v=up(4..9)+sdir()*3 size=.15..0.35 acc=grav()*1.2 col=<.35,.3,.4> a=1>0 sz=$size floor=bounce(.2) r=sprite(soft-disc,alpha)
pop cloud burst=14 on=disc(1.5) life=1..1.8 v=up(1..2)+sdir() size=1.2..2 acc=buoy(.3)+drag(1.2) col=<.4,.38,.45> a=0>.5:.2>0 sz=$size*(.7>2) r=sprite(smoke-puff,alpha)`;
import { clog } from "./lib/clog.js";
import { body as miniBody } from "./mini-mech.js";
import PLAYER from "./lib/data/player.yml";
import ENEMIES from "./lib/data/enemies.yml";
import { sized } from "./lib/sized.js";
import { arcReboot } from "./lib/arcade-econ.js";
const KICKBURST = `fx
pop sparks burst=26..36 life=.3..0.6 v=sdir()*(8..16)+up(3..6) size=.08..0.16 acc=grav()*.6+drag(2) col=hdr(4,2.8,.8)>hdr(1.6,.7,.1) a=1>.6:1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop dust burst=8..12 life=.6..1 v=sdir()*(2..4)+up(.5..1.5) size=.8..1.4 acc=buoy(.3)+drag(1.5) col=<.7,.6,.4> a=0>.15:.45>.7:.2>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,alpha)
pop flash burst=1 life=.12 r=light(<1,.8,.3>,30,10)`; // GATOROBO kick impact
import { strikeBit, stompBit } from "./lib/citybit.js"; // city structures break under fire (creator 2026-12-08) // Arcade reboots cost resources (creator 2026-11-26)
function init(s) {
  const c = current(s), F = c?.F;
  const SMx = s.storyMul, hpCap = Math.round((F?.hp ?? P.hp) * (SMx?.hp ?? 1) * (s.frame === "gato" ? 1 + (s.rezBuff ?? 0) : 1)); /* GATOROBO rez stacks raise HP max (creator 2026-12-09) */ const enCap = Math.round((F?.en ?? P.en) * (SMx?.en ?? 1)); // story mode training (creator 2026-11-27)
  if(s.maxHp!==hpCap) s.maxHp=hpCap;
  if(s.maxEn!==enCap) s.maxEn=enCap;
  if (typeof s.hp !== "number" || s.hp > s.maxHp) s.hp = s.maxHp;
  if (typeof s.en !== "number" || s.en > s.maxEn) s.en = s.maxEn;
  s.weapon ??= 1; s.kills ??= 0; s.score ??= 0; s.c4Ammo ??= 3; s.rounds ??= 300; s.shells ??= 40; s.coins ??= 160; s.arrows ??= 20;
  if (c && s.weapon > c.arms.length) s.weapon = 1;
  return c;
}
// the pickup marker: a pillar of orange light straight up from the stuck drill, and a DRILL tag riding its top (creator 2026-11-16)
const BEACON = `fx
pop beam n=1 at=point() size=1 col=hdr(4,1.6,.4) a=.55*flick(2,.15) r=mesh(cylinder,.35,60,.35)
pop core n=1 at=point() size=1 col=hdr(8,5,2) a=.8 r=mesh(cylinder,.1,60,.1)
pop motes rate=?low:10|24 on=disc(.6) life=1.5..2.5 v=up(10..16) size=.12..0.22 col=hdr(5,2.2,.5) a=1>.7:.8>0 r=sprite(ember,add)
pop glow n=1 at=point().c(1) r=light(<1,.5,.2>,40,14)`;
const TAG = "<svg viewBox='0 0 120 44' width='5m' billboard='full'><rect x='2' y='2' width='116' height='40' rx='6' fill='#1a0d08' stroke='#ff7a3a' stroke-width='4'/><text x='60' y='31' text-anchor='middle' font-family='display' font-size='26' fill='#ffb36a' filter='drop-shadow(0 0 3px #ff5a1a)'>▼ DRILL</text></svg>";
export const ears = {
  grappleHit(ctx, { target, at }) { // WIRE CLAW bit a mech: weigh the two, the heavier reels the lighter in (creator 2026-11-26: coin shot's check, backwards)
    const s = ctx.self.state, W = current(s)?.arms?.find((a) => a.kind === "grappleHook"); s.hookOut = null; if (!W) return;
    const t = ctx.getObject(target), E = t && sized(ENEMIES[t.state.kind], t.state.size); if (!t || !E) return;
    const eyeH = current(s)?.F?.eye ?? 4, heavyOn = s.frame === "gate" && ctx.now() < (s.heavyUntil ?? 0);
    const myW = PLAYER.stomp.weightPerM3 * eyeH ** 3 * (heavyOn ? PLAYER.coinWeight.heavyMul : 1), foeW = PLAYER.stomp.weightPerM3 * E.height ** 3;
    const m = me(ctx), dx = at.x - m.x, dz = at.z - m.z, l = Math.hypot(dx, dz) || 1, now = ctx.now();
    beam(ctx, m, at, { color: "#9affc0", width: 0.08, life: 0.35 });
    hurt(ctx, ctx.self.id, t.id, W.damage, at, undefined, `${W.name}[hooked]`);
    t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + (W.stun ?? 800));
    ctx.emit("flash", { target: t.id, color: "#9affc0", duration: 0.2 });
    burstArt(ctx, { position: at, script: SPARKS, params: hex("#9affc0") });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", at, 0.8, 0.7);
    if (foeW > myW) { // it outweighs us: the cable drags the pilot to it
      const v = ctx.self.velocity ?? { x: 0, y: 0, z: 0 }; ctx.self.velocity = { x: dx / l * W.pull, y: Math.max(v.y, 5), z: dz / l * W.pull };
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "REELED IN", color: "#9affc0" });
    } else { // we outweigh it: it comes flying to us
      t.state.shoveUntil = now + 900; t.velocity = { x: -dx / l * W.pull, y: 5, z: -dz / l * W.pull };
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "HOOKED!", color: "#ffd84a" });
    }
  },
  grappleMiss(ctx, { at }) { const s = ctx.self.state; s.hookOut = null; beam(ctx, me(ctx), at, { color: "#5a7a66", width: 0.05, life: 0.2 }); snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", me(ctx), 0.4, 1.4); },
  drillLanded(ctx, { at }) { // the fired drill digs in where it landed; the pilot walks into it to pull it back (creator 2026-11-16)
    const s = ctx.self.state, gy = ctx.place.terrain?.heightAt?.(at.x, at.z) ?? at.y, y = Math.max(gy, Math.min(at.y, gy + 6));
    const id = ctx.spawn({ tags: ["drill-drop"], lifetime: 120, feetPosition: { x: at.x, y: y - 0.3, z: at.z }, rotation: { pitch: 160, yaw: ctx.random() * 360, roll: 12 },
      physics: { body: "kinematic", collider: "cylinder", trigger: true },
      primitive: { kind: "cone", radius: 0.7, height: 2.6, radialSegments: 12 }, material: { color: "#c9ccd6", metalness: 0.9, roughness: 0.25 },
      children: [{ feetPosition: { x: 0, y: -0.4, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.8, radiusBottom: 0.85, height: 0.6 }, material: { color: "#b3121c", metalness: 0.6, roughness: 0.4 } },
        { feetPosition: { x: 0, y: 0.8, z: 0 }, light: { kind: "point", color: "#ff5030", intensity: 2.5, distance: 7 } }],
      fx: { script: BEACON },
      behavior: "scripts/drill-drop.js", state: { ownerId: ctx.self.id } });
    ctx.spawn({ parent: id, feetPosition: { x: 0, y: 0, z: 0 }, rotation: { pitch: -160, roll: -12 }, children: [{ feetPosition: { x: 0, y: 9, z: 0 }, vector: TAG }] }); // tag stays upright above the tipped drill
    s.drillOut = { id, at: ctx.now() };
  },
};
// KNOCKED = THROWN (creator 2026-11-26: "any attacks that throw enemies at all turn them into projectiles"): a mech knocked hard
// enough flies as a shot through enemy.js fly(): it slams every mech it meets and both take the crash; it lands and fights on
function fling(ctx, t, vx, vy, vz, knock) {
  const F = RULES.flung; if (!F || !t?.state?.kind || t.state.thrown || t.state.dead || (knock ?? 0) < F.minKnock) return;
  if (ctx.place.players.some((q) => q.id === t.id)) return;
  t.state.thrown = { knock: true, vx: vx * F.carry, vy, vz: vz * F.carry, by: ctx.self.id, dmg: Math.round(knock * F.dmgPerKnock), at: ctx.now(), hit: [] };
}

export function onSpawn(ctx) { if (ctx.session?.pgBooted && ctx.self.state.frame) { init(ctx.self.state); return; } { const a = ctx.self.place === "arcade" ? ctx.place.state?.arc : null; if (a && a.phase && a.phase !== "credits" && ctx.self.state.frame) { if (ctx.session) ctx.session.pgBooted = true; init(ctx.self.state); return; } } /* a reload or reconnect mid-voyage keeps the pilot in the mech: it was dropping Story runs to the title ("the ship returns to menu", creator #110266) */ if (ctx.session) ctx.session.pgBooted = true; const s = ctx.self.state; s.frame = null; s.mode = 1; s.dead = false; init(s); } // a fresh visit starts unframed; a script save mid-run keeps the pilot in their mech (creator 2026-11-26: "i am here? why?")
const hex = (h) => { const n = parseInt(h.slice(1), 16); return { r: ((n >> 16) & 255) / 64, g: ((n >> 8) & 255) / 64, b: (n & 255) / 64 }; };
// Gate 2's slip ghost: one tall red card where the hit missed, a faint second offset behind, both gone in half a second
const SLIP_GHOST = `fx
pop ghost burst=1 life=.45 size=3.6 col=hdr(2.6,.12,.1) a=.5>0 sz=$size asp=.32 r=sprite(soft-disc,add)
pop echo burst=1 life=.35 pos=<0,0,.6> size=3.2 col=hdr(1.4,.08,.06) a=.28>0 sz=$size asp=.32 r=sprite(soft-disc,add)
pop streak burst=6 life=.25..0.35 on=box(.2,1.4,.2) v=sdir()*(6..9) size=.06 col=hdr(3,.3,.2) a=.8>0 sz=$size r=sprite(soft-disc,add,velocity,.06)`;
const snd = (ctx, clip, position, volume = 0.8, pitch = 1) => quietEmit(ctx, "playSound", { clip, position, volume, pitch });
const me = (ctx) => ({ ...ctx.self.feetPosition, y: ctx.self.feetPosition.y + 1.6 });
function beam(ctx, from, to, b) {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z }, len = Math.hypot(d.x, d.y, d.z);
  if (len < 0.5) return;
  if (b.bolts) { boltBundle(ctx, from, to, d, len, b); return; }
  ctx.spawn({ lifetime: b.life, physics: "none", pivot: "center", castShadow: false,
    feetPosition: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 - b.width / 2, z: (from.z + to.z) / 2 },
    rotation: rotationFromDirection(d),
    primitive: { kind: "box", width: b.width, height: b.width, depth: len },
    material: { color: b.color, emissive: b.color, emissiveIntensity: 6, transparent: true, opacity: 0.85 } });
}

function boltBundle(ctx, from, to, d, len, b) { // EMP V's beam: a bundle of jagged lightning bolts, glued into one rope (creator 2026-11-18)
  const u = { x: d.x / len, y: d.y / len, z: d.z / len };
  let a = { x: -u.z, y: 0, z: u.x }; const al = Math.hypot(a.x, a.z) || 1; a = { x: a.x / al, y: 0, z: a.z / al };
  const c = { x: u.y * a.z - u.z * a.y, y: u.z * a.x - u.x * a.z, z: u.x * a.y - u.y * a.x };
  const segs = Math.max(4, Math.min(b.segs ?? 12, Math.round(len / 3))), kids = [];
  const at = (t, r1, r2) => ({ x: d.x * t + a.x * r1 + c.x * r2, y: d.y * t + a.y * r1 + c.y * r2, z: d.z * t + a.z * r1 + c.z * r2 });
  const bar = (p, q, w, col, glow) => { const v = { x: q.x - p.x, y: q.y - p.y, z: q.z - p.z }, l = Math.hypot(v.x, v.y, v.z); if (l < 0.01) return;
    kids.push({ feetPosition: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 }, pivot: "center", rotation: rotationFromDirection(v), castShadow: false,
      primitive: { kind: "box", width: w, height: w, depth: l + w }, material: { color: col, emissive: col, emissiveIntensity: glow, transparent: true, opacity: 0.9 } }); };
  for (let k = 0; k < (b.bolts ?? 5); k++) { // each bolt zig-zags inside the bundle's radius
    const ph = (k / b.bolts) * 6.283; let prev = at(0, Math.cos(ph) * b.radius * 0.3, Math.sin(ph) * b.radius * 0.3);
    for (let i = 1; i <= segs; i++) {
      const t = i / segs, j = i === segs ? 0.3 : 1, r = b.radius * (0.4 + ctx.random() * 0.6) * j, q = ph + (ctx.random() - 0.5) * 2.4;
      const p = at(t, Math.cos(q) * r, Math.sin(q) * r); bar(prev, p, b.boltWidth ?? 0.07, k % 2 ? "#bff6ff" : b.color, 7); prev = p;
    }
  }
  bar(at(0, 0, 0), at(1, 0, 0), b.radius * 0.35, "#ffffff", 4); // the white-hot core the bolts are stuck to
  for (const t of [0.18, 0.42, 0.66, 0.88]) if (t * len > 2) kids.push({ feetPosition: at(t, 0, 0), pivot: "center", rotation: rotationFromDirection(d), castShadow: false, // the glue: bright bands binding the bundle
    primitive: { kind: "torus", radius: b.radius * 0.9, tube: b.radius * 0.18 }, material: { color: "#fff6a0", emissive: "#fff6a0", emissiveIntensity: 5, transparent: true, opacity: 0.85 } });
  ctx.spawn({ lifetime: b.life, physics: "none", castShadow: false, feetPosition: { ...from }, children: kids });
}
function pick(ctx, s, key) {
  const [fk, mk] = String(key).split(":"); key = fk;
  if (!FRAMES[key]) return;
  // Mimi restored for everyone (creator 2026-12-05: "restore mimi mech to where they were, in the hangar")
  const L = UNL.locked?.[key];
  if (L && !s.pilotGift && !s.unlocked?.[key] && !s.purchases?.[L.buy]) { clog(ctx, L.secret ? `??? is LOCKED · ${L.hint} · beat ${L.clearName} or spend ${L.scrap} scrap` : `${FRAMES[key].name} is LOCKED · clear the campaign as ${L.clearName} or spend ${L.scrap} scrap`, "#ff9a30", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.6); return; }
  const wasFrac = s.frame ? Math.max(0.05, s.hp / s.maxHp) : 1;
  s.sheet = null; s.frame = key; s.form = null; s.formPrev = null; s.mode = FRAMES[key].modes?.[mk] ? Number(mk) : 1; s.weapon = 1; s.armGate = null; s.ownSel = false;
  const c = init(s);
  s.hp = Math.round(c.F.hp * wasFrac); s.en = c.F.en; s.pickedAt = ctx.now();
  s.mags = null; for (const a of c.arms) { if (a.rounds) s.rounds = a.rounds; if (a.shells) s.shells = a.shells; if (a.knuckles) s.knuckles = a.knuckles; } s.volAmmo = Object.fromEntries(Object.entries(c.F.volleys ?? {}).map(([k, v]) => [k, v.ammo])); // each robot launches with its own magazines
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-mech-boot-up-power-on.mp3", me(ctx), 0.9);
  if (c.F.forms) clog(ctx, `${c.F.name} · R / LB: ${Object.values(c.F.forms).filter((f) => !f.hold).map((f) => f.name).join(" / ")} (or 6) · hold DASH: ${Object.values(c.F.forms).filter((f) => f.hold).map((f) => f.name).join(" / ")}`, "#ffd84a", ctx.self.id, "formhint"); // the forms say where they live (creator 2026-11-26: "it didn't have a Jet nor a Tank mode")
  ctx.emit("screenFlash", { color: "#ffffff", duration: 0.2, intensity: 0.3 }, { audience: { player: ctx.self.id } });
}
// Gate Robot splits into three jets for a breath and recombines in the next mode; Real Robot braces its giant cannon
function jetsOn(ctx, s, now) {
  s.jets = true; s.jetsAt = now; s.armGate = null; s.ownSel = false; s.jetShot = 0;
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", me(ctx), 0.8, 0.8);
  ctx.emit("damageNumber", { position: { ...me(ctx), y: me(ctx).y + 2.5 }, text: "JET BURST!", color: "#6ad8ff" });
  clog(ctx, "JET BURST · three jets, every gun live · let go to recombine", "#6ad8ff", ctx.self.id);
}
function jetsOff(ctx, s, now, F, g) {
  if (!s.jets) return; s.jets = false; s.jetForm = null;
  if (g && g !== s.mode) { transform(ctx, s, now, F, g); return; } // let go of a gate key: they lock up as that gate
  s.xform = { from: s.mode, to: s.mode, at: now }; s.splitUntil = now + 600; s.guardHp = s.hp;
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.8);
  clog(ctx, `JETS RECOMBINE · GATE ${s.mode}`, "#6ad8ff", ctx.self.id);
}
function jetVolley(ctx, s, J, input, now) { // black: a pink gem bolt; red: a mini drill missile every other volley; blue: twin wing vulcans
  const ray = getInputRay(ctx, input); if (!ray) return;
  s.nextShotAt = now + J.rateMs; s.firedAt = now; s.jetShot = (s.jetShot ?? 0) + 1;
  const o = ray.origin, d = ray.direction, hl = Math.hypot(d.x, d.z) || 1, R = { x: -d.z / hl, z: d.x / hl };
  const muz = (k) => ({ x: o.x + R.x * k * 3 + d.x * 3, y: o.y - 1.4, z: o.z + R.z * k * 3 + d.z * 3 });
  const FM = J.forms?.[s.jetForm] ?? {}, RING = ["blue", "red", "black"], hi = Math.max(0, RING.indexOf(FM.head ?? "red")), SLOT = { [RING[hi]]: 0, [RING[(hi + 1) % 3]]: -1, [RING[(hi + 2) % 3]]: 1 }; // head jet center, middle left, legs right
  const BK = { ...J.black, damage: J.black.damage * (FM.blackMul ?? 1) }, BL = { ...J.blue, damage: J.blue.damage * (FM.blueMul ?? 1), spread: FM.blueSpread ?? J.blue.spread }, every = FM.redEvery ?? J.red.every ?? 2;
  const scan = (from, dir, W, src) => {
    const hit = raycast(ctx, o, dir, { distance: W.range, ignoreEntities: [ctx.self.id] });
    const end = hit ? hit.position : { x: o.x + dir.x * W.range, y: o.y + dir.y * W.range, z: o.z + dir.z * W.range };
    const t = hit?.id ? ctx.getObject(hit.id) : null;
    if (t && t.tags?.includes("enemy") && !t.state.dead) hurt(ctx, ctx.self.id, t.id, W.damage, hit.position, undefined, src); else if (hit?.id) strikeBit(ctx, hit.id, W.damage, hit.position, ctx.self);
    if (hit) burstArt(ctx, { position: hit.position, script: SPARKS, params: hex(W.color) });
    beam(ctx, from, end, { color: W.color, width: W.name === J.black.name ? 0.22 : 0.05, life: W.name === J.black.name ? 0.12 : 0.05 });
  };
  scan(muz(SLOT.black), d, BK, `${J.black.name}[jet]`);
  for (const k of [-0.25, 0.25]) { const sp = BL.spread, dd = { x: d.x + (ctx.random() - 0.5) * sp, y: d.y + (ctx.random() - 0.5) * sp, z: d.z + (ctx.random() - 0.5) * sp }; scan(muz(SLOT.blue + k), dd, BL, `${J.blue.name}[jet]`); }
  if ((s.jetShot - 1) % every === 0) {
    const M = J.red;
    ctx.spawn({ tags: ["projectile"], lifetime: 3, physics: "none", feetPosition: muz(SLOT.red), rotation: rotationFromDirection(d),
      children: [ // a little red drill: a grey cone tip on a red casing
        { feetPosition: { x: 0, y: 0, z: -0.5 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.2, height: 0.6, radialSegments: 10 }, material: { color: "#c9ccd4", metalness: 0.9, roughness: 0.25 } },
        { feetPosition: { x: 0, y: 0, z: 0.05 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.2, radiusBottom: 0.2, height: 0.55, radialSegments: 10 }, material: { color: "#c8282a", metalness: 0.5 } }],
      behavior: "scripts/rocket-punch.js", state: { name: M.name, vel: { x: d.x * M.speed, y: d.y * M.speed, z: d.z * M.speed }, ownerId: ctx.self.id, damage: M.damage, splash: M.splash } });
  }
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-gatling-vulcan-burst-short.mp3", me(ctx), 0.45, 1.25);
  if (s.jetShot % 2 === 1) snd(ctx, "cdn/moodboard-scifi-neon/sfx-getter-beam-roaring-blast.mp3", me(ctx), 0.25, 1.8);
}
function readyGate(ctx, s, F, g) { // picking a gate box sits it ready; the next fire press makes the change
  if (s.armGate === g) return;
  s.armGate = g; s.ownSel = false; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.5, 0.8);
  clog(ctx, `${F.modes[g].name.toUpperCase()} READY · fire to change`, "#9fe8ff", ctx.self.id);
}
function transform(ctx, s, now, F, to) {
  const was = s.mode ?? 1;
  s.mode = to ?? (s.mode % Object.keys(F.modes).length) + 1; s.weapon = 1; s.modeAt = now; s.armGate = null; s.ownSel = false;
  const M = F.modes[s.mode];
  if (M.self?.kind === "samuraiCut") { s.ownSel = true; clog(ctx, "KATANA DRAWN · drill folds to a shield: 1/4 damage front and left", "#9fe8ff", ctx.self.id); } // samurai mode: the sword comes off the hip at once, the drill folds back as a shield (creator 2026-11-25)
  if (F.split?.invulnMs) { s.splitUntil = now + 1100; s.guardHp = s.hp; s.splitAt = now; s.xform = { from: was, to: s.mode, at: now }; } // the jets fly apart and reform in the new order: ui.js draws it
  if (M.shout) snd(ctx, M.shout, me(ctx), 1);
  snd(ctx, M.sound ?? "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.8);
  ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2 } });
}
// KINAMI: Tenseiga's bell tolls through every mech near the cut; each rolls one of four, the ones touching the blade +5 (creator 2026-11-17)
// TENSEIGA's toll: golden sound rings swelling off the struck bronze, a shimmer that hangs like a held note
const BELLRING = `fx
pop motes burst=24 life=.8..1.6 v=sdir()*(2..5) size=.05..0.1 acc=drag(1.8)+buoy(.4) col=hdr(3.5,2.6,1) a=(1>0)*flick(9,.4) sz=$size r=sprite(mote,add)
pop glow burst=1 life=.8 r=light(<1,.8,.4>,(1>0)*25,10)`;
// The pilot rings the pair with the same hand motion as Halo Guard. An already cracked shield doesn't disable them.
function ringTingsha(ctx, s, C, now) {
  if (s.faction === 'watch' || (s.chimeAt != null && now >= s.chimeAt && now - s.chimeAt < C.cooldownMs)) return;
  s.chimeAt = now;
  const center = ctx.self.feetPosition, side = s.faction || 'sks', at = { ...center, y: center.y+.65 };
  let steady = 0, shaken = 0, stopped = 0, selfHeal = 0, seconds = 0;
  for (let i=0; i<C.holdDice; ++i) seconds += 1+Math.floor(ctx.random()*C.holdSides);
  const pulse = (t, pilot) => {
    const q = t.state;
    if (q.dead || !(q.hp > 0) || q.surrendered || q.faction === 'watch') return;
    const pos = t.feetPosition, label = { ...pos, y:pos.y+2.4 }, E = ENEMIES[q.kind];
    const friendly = pilot ? (q.faction || 'sks') === side : q.faction === side || (side === 'sks' && (q.ally || q.faction === 'ally' || now < (q.allyUntil ?? 0)));
    const undead = q.zombie || q.undead || E?.sludge || E?.knight || E?.undead || E?.astralGhost || q.risen;
    if (!friendly) {
      if (q.neutral && !q.provoked && !undead) return;
      q.chimeHold = Math.max(q.chimeHold ?? 0,now+seconds*1000);
      if (q.runTo) q.runTo = null;
      stopped++;
      if (undead) {
        q.stunUntil = Math.max(q.stunUntil ?? 0,q.chimeHold,now+C.stunMs);
        q.slowMul = Math.min(C.slow,now < (q.slowUntil ?? 0) ? q.slowMul ?? 1 : 1);
        q.slowUntil = Math.max(q.slowUntil ?? 0,q.chimeHold+C.durationMs);
        hurt(ctx,ctx.self.id,t.id,C.damage,{...label,y:label.y-1},false,'TINGSHA');
        shaken++;
      }
      ctx.emit('damageNumber',{position:label,text:`${undead?'SHAKEN':'HELD'} · ${seconds}s`,color:undead?'#eb93ff':'#ffda87'});
      return;
    }
    if (undead && t.id !== ctx.self.id) return;
    const cap = q.maxHp ?? E?.hp ?? FRAMES[q.frame]?.hp ?? q.hp;
    const healed = Math.max(0, Math.min(cap-q.hp,Math.round(cap*C.heal)));
    if (healed) q.hp += healed;
    if (t.id === ctx.self.id) selfHeal = healed;
    q.unshakenUntil = Math.max(q.unshakenUntil ?? 0,now+C.durationMs);
    for (const key of ['acid','corrode','tangledBy']) if (q[key]) q[key] = null;
    for (const key of ['stunUntil','frozenUntil','slowUntil','tangledUntil']) if (q[key]) q[key] = 0;
    if (q.maxEn > 0 && typeof q.en === 'number' && q.en < q.maxEn) q.en = Math.min(q.maxEn,q.en+Math.round(q.maxEn*C.energy));
    if (t.id !== ctx.self.id) ctx.emit('damageNumber',{position:label,text:healed ? `+${healed} HP · UNSHAKEN` : 'UNSHAKEN',color:'#84ffdc'});
    steady++;
  };
  pulse(ctx.self,true);
  for (const p of ctx.place.players) {
    if (p.id === ctx.self.id || !p.state.frame) continue;
    const v = p.feetPosition;
    if (Math.hypot(v.x-center.x,v.y-center.y,v.z-center.z)<=C.radius) pulse(p,true);
  }
  for (const e of ctx.query({tags:['enemy'],center,radius:C.radius})) if (!e.state.frame && e.id !== ctx.self.id) pulse(e,false);
  ctx.emit('shockwave',{position:at,speed:18,thickness:.55,intensity:.33});
  ctx.emit('fx',{position:at,script:BELLRING});
  ctx.emit('playSound',{position:at,clip:C.sound,volume:.52,refDistance:6,maxDistance:36});
  clog(ctx,`TINGSHA${selfHeal?` +${selfHeal} HP`:""} · ${steady} UNSHAKEN${stopped?` · ${stopped} HELD ${seconds}s`:""}${shaken?` · ${shaken} UNDEAD HIT`:""}`, '#86ffdb',ctx.self.id);
}
function kinami(ctx, W, at, contact, f) {
  const K = W.kinami, now = ctx.now();
  ctx.emit("shockwave", { position: at, speed: 22, thickness: 1.5, intensity: 0.5 });
  burstArt(ctx, { position: at, script: SPARKS, params: hex("#ffd27a") });
  for (const e of ctx.query({ tags: ["enemy"], center: at, radius: K.radius })) {
    if (e.state.dead || now < (e.state.allyUntil ?? 0)) continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    const b = contact.includes(e.id) ? K.boost : 0, r = Math.floor(ctx.random() * 4), tp = t.feetPosition, lbl = { x: tp.x, y: tp.y + 3, z: tp.z };
    if (r === 0) {
      t.state.allyUntil = now + (K.allySeconds + b) * 1000; t.state.allyBy = ctx.self.id;
      ctx.emit("highlightSet", { target: t.id, color: "#7dff9a", style: "glow", duration: K.allySeconds + b });
      ctx.emit("damageNumber", { position: lbl, text: "KINAMI · TURNCOAT", color: "#7dff9a" });
      clog(ctx, `KINAMI · a mech turned coat for ${K.allySeconds + b}s`, "#7dff9a", ctx.self.id);
    } else if (r === 1) {
      const sec = 5 + ctx.random() * 5 + b;
      t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + sec * 1000);
      ctx.emit("damageNumber", { position: lbl, text: `KINAMI · SOOTHED ${sec.toFixed(1)}s`, color: "#9ad8ff" });
      clog(ctx, `KINAMI · STUN · ${sec.toFixed(1)}s`, "#9ad8ff", ctx.self.id);
    } else if (r === 2) {
      t.state.slowUntil = now + (K.slowSeconds + b) * 1000; t.state.slowMul = K.slowMul;
      ctx.emit("damageNumber", { position: lbl, text: "KINAMI · SLOWED", color: "#c9a0ff" });
      clog(ctx, `KINAMI · SLOW · ${K.slowSeconds + b}s`, "#c9a0ff", ctx.self.id);
    } else { // damage and knockback alone, no +5 here (creator)
      hurt(ctx, ctx.self.id, t.id, K.damage, lbl, undefined, "TENSEIGA[kinami]");
      if (t.velocity) { const dx = tp.x - at.x, dz = tp.z - at.z, l = Math.hypot(dx, dz) || 1; t.velocity = { x: dx / l * K.knock, y: 4, z: dz / l * K.knock }; fling(ctx, t, dx / l * K.knock, 4, dz / l * K.knock, K.knock); }
    }
  }
}
function element(ctx, t, at, el, f, now) { // one beat of the wing song on one mech
  if (el.burn) t.state.acid = { until: now + el.burn.seconds * 1000, dps: el.burn.dps, slow: 1, by: ctx.self.id };
  if (el.stun) t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + el.stun);
  if (el.slow) { t.state.slowUntil = now + el.slow.ms; t.state.slowMul = el.slow.mul; }
  if (el.knock && t.velocity) { t.velocity = { x: t.velocity.x + f.x * el.knock, y: 5, z: t.velocity.z + f.z * el.knock }; fling(ctx, t, f.x * el.knock, 5, f.z * el.knock, el.knock); }
  ctx.emit("flash", { target: t.id, color: el.color, duration: 0.25 });
}
function hitArc(ctx, s, H, f, eye, onHit) {
  let struck = 0;
  for (const e of ctx.query({ tags: ["enemy"], radius: H.reach + 4 })) {
    if (e.state.dead || ctx.now() < (e.state.allyUntil ?? 0)) continue; // a turncoat fights for you: your swings pass it by
    const t = ctx.getObject(e.id); if (!t) continue;
    const c = t.bounds?.center ?? e.feetPosition;
    const dx = c.x - eye.x, dz = c.z - eye.z, d = Math.hypot(dx, dz);
    const r = t.bounds ? Math.max(t.bounds.size.x, t.bounds.size.z) / 2 : 1;
    if (d - r > H.reach || (d > 0.5 && (dx * f.x + dz * f.z) / d < H.arc)) continue;
    const ka = H.shock && ctx.self.session.kickAt?.id === e.id ? ctx.self.session.kickAt.at : null; // a kick lands where the crosshair met it
    const at = ka ?? { x: c.x - (dx / (d || 1)) * r * 0.6, y: c.y, z: c.z - (dz / (d || 1)) * r * 0.6 };
    onHit(t, at); struck++;
  }
  return struck;
}
function drillGone(ctx, s) { // fired and not pulled back yet; a drill nobody can reach any more (its 45 s ran out, a reset) counts as home
  const d = s.drillOut; if (!d) return false;
  if (d.id ? !ctx.getObject(d.id) : ctx.now() - d.at > 6000) { s.drillOut = null; return false; }
  return true;
}
function nova(ctx, N) { // a burst round the body: everything near is hit and lifted
  const at = ctx.self.feetPosition;
  ctx.emit("fx", { position: at, script: NOVA, params: { r: N.radius } });
  ctx.emit("shockwave", { position: at, speed: 25, thickness: 2, intensity: 0.7 });
  ctx.emit("screenShake", { intensity: 0.5, duration: 0.4 }, { audience: { player: ctx.self.id } });
  for (const e of ctx.query({ tags: ["enemy"], radius: N.radius + 2 })) {
    if (e.state.dead) continue;
    hurt(ctx, ctx.self.id, e.id, N.damage);
    const t = ctx.getObject(e.id); if (t?.velocity) t.velocity = { x: t.velocity.x, y: 9, z: t.velocity.z };
  }
}
function swing(ctx, s, c, f, eye, now) {
  const A = c.arms[s.weapon - 1];
  if (A?.spin && !s.ownSel && !s.armGate && drillGone(ctx, s)) { clog(ctx, "no drill to spin · go pull it out of the ice", "#ff8a5a", ctx.self.id); s.nextSwingAt = now + 500; return; }
  if (A?.spin && !s.ownSel && !s.armGate) { // the drill is out: melee spins it (creator 2026-11-16)
    if (s.en < A.spin.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); return; }
    s.en -= A.spin.en; s.nextSwingAt = now + A.spin.cooldownMs; s.shot = (s.shot ?? 0) + 1; s.spinAt = now; (ctx.self.session.gun ??= { t: 0 }).revFrom = now; // the arm revs: bare drill straightens and spins with lightning (creator 2026-11-16)
    nova(ctx, A.spin); snd(ctx, "cdn/moodboard-scifi-neon/sfx-plasma-tornado-whirl-crackle.mp3", eye, 0.9);
    clog(ctx, A.spin.name, "#ff7a3a", ctx.self.id);
    return;
  }
  if (s.form === "jet") { jetGrab(ctx, s, now); return; } // the jet has no legs to kick with: melee grabs and carries (creator 2026-11-28)
  let H = c.melee;
  s.swingKick = false; s.swingArt = null;
  const AX = c.M?.axeSwing; // Gate 1: the tomahawk is in hand with the ray or the axe slot up, so F chops with it, unless it's flying
  if (AX && ((!s.ownSel && A?.axeMelee) || (s.ownSel && c.M.self?.kind === "magnetAxe")) && !mine(ctx, "maxe")) { H = { ...H, ...AX }; s.swingArt = AX.art; }
  if (H.fistsOut && ctx.query({ tags: ["fist"], radius: 400 }).some((q) => q.state.ownerId === ctx.self.id)) { H = { ...H, ...H.fistsOut }; s.swingKick = true; } // fists flying: no hands to punch with, so it kicks
  else if (H.twoHand && (c.arms[s.weapon - 1]?.dock || c.arms[s.weapon - 1]?.twoHand)) { H = { ...H, ...H.twoHand }; s.swingKick = true; } // both hands on the giant cannon: it kicks
  if (halbInHand(ctx, s, c)) { H = { ...H, ...c.M.halberdSwing, grip: false }; s.swingArt = c.M.halberdSwing.art; } // Gate 3: halberd in hand, melee swings it (creator 2026-11-23)
  const AM = c.arms[s.weapon - 1]?.melee; if (AM && !s.ownSel) { H = { ...H, ...AM }; s.swingKick = AM.blow === "kick"; s.swingArt = AM.art ?? null; if (AM.blow === "drill") s.machKick = now; } // the arm in hand names its own blow: junkdog's pods leave the fists free to punch
  if (H.art === "none" || H.blow === "ram") { s.swingKick = false; s.swingArt = "none"; } // a tank has no legs: the ram is the hull lunging, no limb on screen (creator 2026-11-28)
  if (s.frame === "hiker" && A?.akimbo && !A.oneHand && !s.ownSel) { H = { ...H, name: "SHERIFF KICK", en: 0, damage: 1800, reach: 6, arc: 0.5, cooldownMs: 600, lunge: 12, knock: 12, windupMs: 0, art: null }; s.swingKick = true; s.swingArt = "/cdn/value.d1bad39c783d063a28d5dd7855293d81d4695bb0009c8af75254017f5cf6ca4d.png"; } // both hands full of handcannons: he kicks (creator 2026-11-26) // the roundhouse: the shin sweeps across, sides alternate each kick (creator #200452)
  if (H.en && !s.ownSel) { if ((s.en ?? 0) < H.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); clog(ctx, `${H.name} needs ${H.en} EN`, "#ff9a30", ctx.self.id, "axeEn"); s.nextSwingAt = now + 300; return; } s.en -= H.en; } // HIKER's heat axe burns EN, hits double (creator 2026-11-29)
  s.nextSwingAt = now + H.cooldownMs; s.swing = (s.swing ?? 0) + 1; s.swingAt = now;
  if (H.shock && !s.ownSel) { const r = H.reach ?? 6, a3 = ctx.self.session.aim3 ?? { x: f.x, y: 0, z: f.z }, kh = raycast(ctx, eye, a3, { distance: r + 3, ignoreEntities: [ctx.self.id], excludeTags: ["axe", "fist", "projectile"] }), at = kh ? kh.position : { x: eye.x + a3.x * r, y: eye.y + a3.y * r, z: eye.z + a3.z * r }; ctx.self.session.kickAt = kh?.id ? { id: kh.id, at: kh.position } : null; ctx.emit("shockwave", { position: at, speed: 40, thickness: 1.2, intensity: H.shock }); ctx.emit("screenShake", { intensity: 0.25 * H.shock, duration: 0.18 }, { audience: { player: ctx.self.id } }); ctx.emit("fx", { position: at, script: KICKBURST }); snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3", at, 0.8); } // GATOROBO's special kicks (creator 2026-12-11: "special kick for melee"): a gold shock ring off the foot
  if (H.blow === "nova") { frostNova(ctx, s, H, f, eye, now); return; } // SOLARA's phalanx: crouch, freeze all round, leave bursting ice (creator 2026-12-03)
  if (H.blow === "dragon") { iceWyrm(ctx, s, H, f, eye, now); return; } // SOLARA's dragon: an ice wyrm flies out and back (creator 2026-12-03)
  if (H.cone) { const n = strike(ctx, s, H, f, eye, now, H.lunge); if (n) coneOfCold(ctx, s, H.cone, f, eye, now); return; } // SOLARA's elven blade: a hit opens a cone of cold (creator 2026-12-03)
  if (H.grenade) { launcherGrenade(ctx, s, H, f, eye, now); return; } // junkdog's MG: F lobs the underbarrel round instead of a kick (creator 2026-11-18)
  const v = ctx.self.velocity;
  if (H.windupMs) { // ball and chain: out a little, stop, then it rockets (creator 2026-11-16)
    ctx.self.velocity = { x: v.x + f.x * 3, y: v.y, z: v.z + f.z * 3 };
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.5, 0.8);
    ctx.after(H.windupMs / 1000, "hammerRocket", { f });
    return;
  }
  if (s.frame === "gate" && c.arms[s.weapon - 1]?.kind === "coin") { // COIN KICK: the magnetism pulls Gate 1 down into itself, incredibly heavy for a few seconds (creator 2026-11-21)
    const CW = PLAYER.coinWeight; s.heavyUntil = now + CW.heavyMs;
    ctx.emit("damageNumber", { position: { x: eye.x, y: eye.y + 1.5, z: eye.z }, text: "HEAVY!", color: "#c8a2ff" }, { audience: { player: ctx.self.id } });
    clog(ctx, `HAWK IS HEAVY · x${CW.heavyMul} weight for ${CW.heavyMs / 1000}s · coin shots hit x${CW.dmgMul}`, "#c8a2ff", ctx.self.id);
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-clamp-lock-clunk.mp3", eye, 0.9, 0.6);
    ctx.emit("screenShake", { intensity: 0.35, duration: 0.25 }, { audience: { player: ctx.self.id } });
  }
  if (s.frame === "gate" && now < (s.heavyUntil ?? 0)) H = { ...H, damage: Math.round(H.damage * (PLAYER.coinWeight.meleeMul ?? 1.3)) }; // the weight is already on when the blow connects: heavy melee x1.3 (creator 2026-11-21)
  strike(ctx, s, H, f, eye, now, H.lunge);
}

// SOLARA NUIT's ice melees (creator 2026-12-03). Every number rides frames.yml; all Savi's picks.
const FROSTFX = `fx
pop shard burst=%n|60 life=.4..0.9 v=<%dx|0,0,%dz|0>*(%push|0)+sdir()*(%sp|8)+up(1..3) size=.1..0.3 spin=-8..8 acc=grav()*.5+drag(1.2) col=<.78,.94,1> a=1>.7:1>0 sz=$size rot=$age*$spin r=sprite(stalk,alpha,velocity,.03)
pop mist burst=%m|18 life=.8..1.5 v=<%dx|0,0,%dz|0>*(%push|0)*.5+sdir()*(%sp|8)*.4+up(.3..1) size=1.2..2.4 acc=drag(1.5)+buoy(.15) col=<.82,.94,1> a=0>.1:.55>0 sz=$size*(.6>2.4) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop glow burst=1 life=.5 g=1>0 r=light(<.55,.85,1>,$g*80,%r|14)`;
function freeze(ctx, t, ms, now) { if (!t || t.state.dead) return; t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + ms); t.state.frozenUntil = t.state.stunUntil; }
function frostNova(ctx, s, H, f, eye, now) {
  const v = ctx.self.velocity, p = ctx.self.feetPosition; s.swingArt = "none"; s.crouchAt = now;
  ctx.self.velocity = { x: v.x * 0.2, y: Math.min(v.y, ctx.self.grounded ? 0 : -14), z: v.z * 0.2 }; // she drops into a crouch, the cold pours out of her
  ctx.emit("cameraPunch", { direction: { x: 0, y: -1, z: 0 }, intensity: 0.9 }, { audience: { player: ctx.self.id } });
  ctx.emit("fx", { position: { x: p.x, y: p.y + 0.6, z: p.z }, script: FROSTFX, params: { n: 140, m: 30, sp: H.radius * 1.6, r: H.radius * 2.5 } });
  ctx.emit("shockwave", { position: { x: p.x, y: p.y + 0.3, z: p.z }, speed: 30, thickness: 2, intensity: 0.8 });
  ctx.emit("screenShake", { intensity: 0.5, duration: 0.35 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-ice-crystal-shards-chime-burst.mp3", eye, 1, 0.7);
  let n = 0;
  for (const e of ctx.query({ tags: ["enemy"], radius: H.radius + 2 })) {
    if (e.state.dead || now < (e.state.allyUntil ?? 0)) continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    hurt(ctx, ctx.self.id, e.id, H.damage, { x: e.feetPosition.x, y: e.feetPosition.y + 1, z: e.feetPosition.z }, undefined, "FROST NOVA");
    freeze(ctx, t, H.freezeMs, now); n++;
  }
  const k = H.shards ?? 5, a0 = Math.atan2(f.z, f.x);
  for (let i = 0; i < k; i++) { const a = a0 + (i / k) * Math.PI * 2, d = H.shardAt ?? 6, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, gy = ctx.place.terrain?.heightAt?.(x, z) ?? p.y;
    ctx.spawn({ tags: ["frost-mine"], lifetime: (H.shardSeconds ?? 12) + 1, physics: "none", feetPosition: { x, y: Math.max(gy ?? p.y, p.y - 3), z }, scale: 0.45, rotation: ctx.random() * 360,
      primitive: { kind: "scripted", script: "scripts/ice-spires.js" }, behavior: "scripts/frost-mine.js",
      state: { ownerId: ctx.self.id, damage: H.shardDamage, radius: H.shardRadius, trip: H.shardTrip ?? 3, freezeMs: H.freezeMs, until: now + (H.shardSeconds ?? 12) * 1000 } }); }
  clog(ctx, `${H.name}${n ? ` · ${n} frozen` : ""} · ${k} ice crystals stand guard`, "#9adfff", ctx.self.id);
}
function iceWyrm(ctx, s, H, f, eye, now) {
  if (ctx.query({ tags: ["wyrm"], radius: 400 }).some((q) => q.state.ownerId === ctx.self.id)) { s.nextSwingAt = now + 150; return; } // one dragon at a time
  s.swingArt = "none";
  const dir = { x: f.x, y: 0, z: f.z }, at = { x: eye.x + f.x * 2, y: eye.y - 0.6, z: eye.z + f.z * 2 };
  ctx.spawn({ tags: ["wyrm", "fist"], lifetime: 6, physics: "none", feetPosition: at, rotation: rotationFromDirection(dir),
    scale: 0.4, primitive: { kind: "scripted", script: "scripts/ice-dragon-geo.js" }, fx: { script: FROSTTRAIL },
    behavior: "scripts/rocket-fist.js", state: { name: "ICE DRAGON", dir, ownerId: ctx.self.id, hand: 1, damage: H.damage, range: H.range, speed: H.speed, born: now } });
  ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.1, z: f.z }, intensity: 0.5 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-ice-dragon-roar-frost-breath.mp3", eye, 1, 1.1);
  clog(ctx, `${H.name} · out and back`, "#9adfff", ctx.self.id);
}
const FROSTTRAIL = `fx
pop frost rate=?mobile:30|60 on=sphere(.8) life=.5..1 v=sdir()*.6 size=.3..0.7 acc=drag(1.5) col=<.7,.9,1> a=0>.1:.6>0 sz=$size*(1>.3) r=sprite(soft-disc,add)
pop glow n=1 r=light(<.5,.85,1>,20,10)`;
function coneOfCold(ctx, s, C, f, eye, now) {
  ctx.emit("fx", { position: { x: eye.x + f.x * 2, y: eye.y - 0.3, z: eye.z + f.z * 2 }, script: FROSTFX, params: { n: 90, m: 24, dx: f.x, dz: f.z, push: C.reach * 1.4, sp: 3, r: 12 } });
  snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-ice-crystal-shards-chime-burst.mp3", eye, 0.9, 1.2);
  let n = 0;
  hitArc(ctx, s, { reach: C.reach, arc: C.arc }, f, eye, (t, at) => { hurt(ctx, ctx.self.id, t.id, C.damage, at, undefined, C.name ?? "CONE OF COLD"); freeze(ctx, t, C.freezeMs, now); n++; });
  clog(ctx, `${C.name ?? "CONE OF COLD"}${n ? ` · ${n} frozen` : ""}`, "#9adfff", ctx.self.id);
}
const GRENADE = `fx
pop fire burst=90 life=.4..0.9 v=<%dx|0,0,%dz|-1>*(10..24)+sdir()*4+up(1..3) size=.7..1.6 acc=buoy(1.2)+drag(1.6) col=hdr(5,2.4,.6)>.5:hdr(2.6,.8,.15)>hdr(.8,.18,.04) a=1>.6:.85>0 sz=$size*(.5>2.2) rot=spin(.6) r=sprite(flame-wisp,add)
pop embers burst=40 life=.6..1.3 v=<%dx|0,0,%dz|-1>*(8..18)+sdir()*5+up(2..5) size=.04..0.09 acc=grav()*.5+drag(.6) col=hdr(5,2.6,.7)>hdr(1.6,.4,.08) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)
pop smoke burst=16 life=1.4..2.4 v=<%dx|0,0,%dz|-1>*(3..8)+up(1.5..3) size=1.2..2 acc=buoy(.6)+drag(1) col=<.18,.15,.14> a=0>.15:.45>0 sz=$size*(.7>2.6) rot=spin(.2) r=sprite(smoke-puff,alpha)
pop glow burst=1 life=.5 g=1>0 r=light(<1,.55,.2>,$g*90,26)`;
const BURN = `fx
pop flame rate=?mobile:14|26 on=disc(%r|3) life=.4..0.8 v=up(1.5..3) size=.4..0.9 acc=curl(.5)+buoy(1.5)+drag(1.4) col=hdr(4,1.9,.5)>hdr(1.6,.4,.08) a=0>.15:1>.7:.8>0 sz=$size*(.6>1.4:.4) rot=spin(.3) r=sprite(flame-wisp,add)
pop smoke rate=4 on=disc(%r|3) life=1.5..2.5 v=up(1..2) size=1..1.6 acc=buoy(.5)+drag(1) col=<.16,.14,.13> a=0>.3:.35>0 sz=$size*(.8>2.2) r=sprite(smoke-puff,alpha)
pop glow n=1 at=disc(.1).c(.6) g=flick(6,.3) r=light(<1,.5,.2>,$g*14,9)`;
function launcherGrenade(ctx, s, H, f, eye, now) { // the underbarrel round bursts a few metres out and leaves the ground in front burning
  ctx.emit("fx", { position: { x: eye.x + f.x * 1.2, y: eye.y - 0.5, z: eye.z + f.z * 1.2 }, script: GRENADE, params: { dx: f.x, dz: f.z } });
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-grenade-launcher-thump.mp3", eye, 0.8);
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-flamethrower-heat-blast-roar.mp3", eye, 0.7, 1.2);
  ctx.emit("cameraPunch", { direction: { x: -f.x, y: 0.2, z: -f.z }, intensity: 0.35 }, { audience: { player: ctx.self.id } });
  hitArc(ctx, s, { reach: H.reach, arc: H.arc }, f, eye, (t, at) => {
    hurt(ctx, ctx.self.id, t.id, H.damage, at, undefined, H.name);
    ctx.emit("flash", { target: t.id, color: "#ff8a30", duration: 0.3 });
  });
  const B = H.burn ?? {};
  for (const d of B.at ?? [5, 9, 13]) { const px = eye.x + f.x * d, pz = eye.z + f.z * d, gy = ctx.place.terrain?.heightAt?.(px, pz) ?? 0;
    ctx.spawn({ tags: ["acid-pool", "fx"], lifetime: B.seconds ?? 4, physics: "none", feetPosition: { x: px, y: gy + 0.05, z: pz }, fx: { script: BURN, params: { r: B.radius ?? 3 } }, behavior: "scripts/acid-pool.js",
      state: { ownerId: ctx.self.id, damage: B.damage ?? 260, radius: B.radius ?? 3, everyMs: B.everyMs ?? 400, burn: true, label: "LAUNCHER GRENADE[burn]" } }); }
  clog(ctx, H.name, "#ff8a30", ctx.self.id);
}
export function hammerRocket(ctx, { f }) {
  const s = ctx.self.state; if (s.dead || !s.frame) return;
  const H = current(s).melee; if (!H) return;
  const p = ctx.self.feetPosition, eye = { x: p.x, y: p.y + 1.6, z: p.z };
  ctx.emit("cameraPunch", { direction: { x: f.x, y: 0, z: f.z }, intensity: 0.5 }, { audience: { player: ctx.self.id } });
  strike(ctx, s, H, f, eye, ctx.now(), H.lunge);
}
function flickSkewer(ctx, s, H, f, eye, now) { // the head snaps up and flings the stuck mech forward, into its friends
  const t = ctx.getObject(s.skewer); s.skewer = null;
  if (!t || t.state?.dead || t.state?.impaled?.by !== ctx.self.id) return;
  t.state.impaled = null;
  t.state.thrown = { sky: true, vx: f.x * H.horn.flick * 2.5, vy: H.horn.lift, vz: f.z * H.horn.flick * 2.5, by: ctx.self.id, dmg: H.horn.flickDamage, at: now, hit: [] };
  const at = { x: t.feetPosition.x, y: t.feetPosition.y + 2, z: t.feetPosition.z };
  ctx.emit("damageNumber", { position: at, text: "FLICK!", color: "#ff5ad8" });
  burstArt(ctx, { position: at, script: BOOM }, true);
  ctx.emit("cameraPunch", { direction: { x: 0, y: 1, z: 0 }, intensity: 0.8 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", eye, 1, 0.8);
  clog(ctx, "PLASMA HORN flicked its catch", "#ff5ad8", ctx.self.id);
}
function strike(ctx, s, H, f, eye, now, lunge) {
  if (!Number.isFinite(lunge)) lunge = 0; if (!Number.isFinite(f?.x) || !Number.isFinite(f?.z)) f = { x: 0, y: 0, z: 0 }; // a missing lunge number never NaNs the body
  const v = ctx.self.velocity, dive = H.horn && !ctx.self.grounded; // the plasma horn dropped from the air bites harder and impales (creator 2026-11-17)
  let impaled = false;
  ctx.self.velocity = dive ? { x: v.x + f.x * lunge, y: Math.min(v.y, -18), z: v.z + f.z * lunge } : { x: v.x + f.x * lunge, y: Math.max(v.y, 2), z: v.z + f.z * lunge };
  if (H.horn) ctx.emit("slash", { position: { x: eye.x + f.x * 2, y: eye.y - 0.2, z: eye.z + f.z * 2 }, size: H.reach, shape: "circle", color: "#ff5ad8" });
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", eye, 0.8);
  const echoes = [];
  const struck = hitArc(ctx, s, H, f, eye, (t, at) => {
    if (H.echo) echoes.push({ id: t.id, at });
    hurt(ctx, ctx.self.id, t.id, Math.round(H.damage * (dive ? H.horn.diveMul : 1)), at, undefined, (H.name ?? (H.blow === "kick" ? "KICK" : "PUNCH")).toUpperCase() + (dive ? "[dive]" : ""));
    if (dive && !impaled && !t.state.dead) { // impaled on the horn: the head lifts and flicks it into the air, onto its friends
      impaled = true;
      if (ctx.place.players.some((q) => q.id === t.id)) t.state.thrown = { sky: true, vx: f.x * H.horn.flick, vy: H.horn.lift, vz: f.z * H.horn.flick, by: ctx.self.id, dmg: H.horn.flickDamage, at: now, hit: [] }; // a pilot is flicked at once
      else { t.state.impaled = { by: ctx.self.id, at: now }; s.skewer = t.id; } // a mech stays stuck on the horn till the pilot flicks it (creator 2026-11-18)
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "IMPALED · FIRE TO FLICK", color: "#ff5ad8" });
      clog(ctx, `PLASMA HORN impaled a mech · fire again to flick it`, "#ff5ad8", ctx.self.id);
    }
    else if (!dive && H.horn && !t.state.dead && !t.state.impaled) { // a ground horn hit launches it anyway, at 3/4 the dive's flick (creator 2026-11-19)
      const g = H.horn.groundLaunch ?? 0.75, k = ctx.place.players.some((q) => q.id === t.id) ? 1 : 2.5;
      t.state.thrown = { sky: true, vx: f.x * H.horn.flick * k * g, vy: H.horn.lift * g, vz: f.z * H.horn.flick * k * g, by: ctx.self.id, dmg: Math.round(H.horn.flickDamage * (H.horn.groundCrash ?? 0.5)), at: now, hit: [] };
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "LAUNCH!", color: "#ff5ad8" });
    }
    if (H.stun) { t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + H.stun); clog(ctx, `${H.blow === "kick" ? "KICK STUN" : "STUN"} · ${(H.stun / 1000).toFixed(1)}s`, "#9ad8ff", ctx.self.id); ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: H.blow === "kick" ? "KICK STUN" : "STUN", color: "#9ad8ff" }); } // punches hit harder, kicks stun longer (creator 2026-11-16)
    burstArt(ctx, { position: at, script: BOOM }, true);
    ctx.emit("squash", { target: t.id, axis: "y", intensity: 0.35, duration: 0.25 });
    if (t.velocity) { t.velocity = { x: t.velocity.x + f.x * H.knock, y: 3, z: t.velocity.z + f.z * H.knock }; fling(ctx, t, f.x * H.knock, 3, f.z * H.knock, H.knock); }
  });
  if (struck) {
    ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } });
    ctx.emit("cameraPunch", { direction: { x: f.x, y: -0.2, z: f.z }, intensity: 1 }, { audience: { player: ctx.self.id } });
    ctx.emit("screenShake", { intensity: 0.6, duration: 0.3 }, { audience: { player: ctx.self.id } });
    snd(ctx, H.blow === "kick" ? "cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3" : H.blow === "punch" ? "cdn/moodboard-realistic-gritty/sfx-mech-heavy-punch-metal-thud.mp3" : "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", eye, 1);
  } else snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.6);
  if (!H.bumble) ctx.self.session.bumble = { H, n: s.swing, at: now }; // the blow a dash can carry on into a BUMBLE (creator 2026-11-23)
  if (H.echo) ctx.emit("fx", { position: { x: eye.x + f.x * 1.4, y: eye.y - 0.3, z: eye.z + f.z * 1.4 }, script: LION_FLURRY, params: { dx: f.x, dz: f.z } }); // GATOROBO LION (creator 2026-12-09): a flurry of golden afterimage fists around every jab, hit or whiff
  if (H.echo && echoes.length) ctx.after((H.echo.everyMs ?? 45) / 1000, "lionEcho", { hits: echoes.slice(0, 6), n: H.echo.hits ?? 5, dmg: H.echo.damage ?? 60, every: H.echo.everyMs ?? 45, name: H.name }); // GATOROBO LION (creator 2026-12-09): each golden afterimage fist lands its own little hit
  return struck;
}
// BUMBLE (creator 2026-11-23): dash out of a swing and the mech's weight carries the arm round again. A real second blow of the
// same melee in the same art: lighter, no lunge (the dash is the lunge), no horn impale. Once per swing.
const BUMBLE = { windowMs: 700, dmg: 0.6, reach: 1 }; // her picks
function bumble(ctx, s, now) {
  const B = ctx.self.session.bumble;
  if (!B || B.n !== s.swing || s.dead || !s.frame || (s.dodgeAt ?? -1e9) <= B.at || s.dodgeAt - B.at > BUMBLE.windowMs) return;
  ctx.self.session.bumble = null;
  const yaw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, f = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const H = { ...B.H, bumble: true, horn: undefined, damage: Math.round(B.H.damage * BUMBLE.dmg), stun: B.H.stun ? Math.round(B.H.stun / 2) : 0, reach: B.H.reach + BUMBLE.reach, name: `BUMBLE ${B.H.name ?? (B.H.blow === "kick" ? "KICK" : "PUNCH")}` };
  s.swing = (s.swing ?? 0) + 1; s.swingAt = now; // swingArt and swingKick stay: the same arm, the same blow, drawn again
  const eye = me(ctx);
  ctx.emit("damageNumber", { position: { x: eye.x + f.x * 2, y: eye.y + 1, z: eye.z + f.z * 2 }, text: "BUMBLE!", color: "#ffb040" }, { audience: { player: ctx.self.id } });
  strike(ctx, s, H, f, eye, now, 0);
}
function aimedEnemy(ctx, dir, eye, range, cone) { // the mech closest to the crosshair line, inside a narrow cone
  let best = null, bd = cone;
  for (const e of ctx.query({ tags: ["enemy"], radius: range, center: eye })) {
    if (e.state.dead) continue;
    const dx = e.feetPosition.x - eye.x, dy = e.feetPosition.y + 2 - eye.y, dz = e.feetPosition.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
    const c = (dx * dir.x + dy * dir.y + dz * dir.z) / d; if (c > bd) { bd = c; best = e; }
  }
  return best;
}
function nearestEnemy(ctx, range, f, eye, frontOnly) {
  let best = null, bd = 1e9;
  for (const e of ctx.query({ tags: ["enemy"], radius: range })) {
    if (e.state.dead || e.state.thrown) continue;
    const dx = e.feetPosition.x - eye.x, dz = e.feetPosition.z - eye.z, d = Math.hypot(dx, dz);
    if (frontOnly && d > 1 && (dx * f.x + dz * f.z) / d < 0.3) continue;
    const score = d * (frontOnly ? 1 : 1.5 - (d > 0.1 ? (dx * f.x + dz * f.z) / d : 0) * 0.5);
    if (score < bd) { bd = score; best = e; }
  }
  return best;
}
function special(ctx, s, c, f, eye, now) {
  const SP = c.special; if (!SP) return;
  if (c.arms?.[(s.weapon ?? 1) - 1]?.scope) return; // with the .50 out, special is the scope (held, in onInput), not the cannon (creator 2026-12-09)
  if (s.en < SP.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); return; }
  if (SP.kind === "absorb" || SP.kind === "tigerCannon" || SP.kind === "goldenRush") { if (gatoArt(ctx, s, c, SP, f, eye, now)) s.nextSpecialAt = now + (SP.cooldownMs ?? 1000); return; } // GATOROBO's G (creator 2026-12-04)
  if (SP.kind === "burrow") { s.drillAt = now + 1500;
    const e = nearestEnemy(ctx, SP.range, f, eye, false);
    if (!e) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); return; }
    s.en -= SP.en; s.nextSpecialAt = now + SP.cooldownMs; s.burrowAt = now;
    const ep = e.feetPosition, dx = ep.x - eye.x, dz = ep.z - eye.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d;
    ctx.emit("fx", { position: ctx.self.feetPosition, script: DUST });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-drill-burrow-into-rock-grind.mp3", eye, 0.9);
    const dest = { x: ep.x + nx * 3.2, y: ep.y + 0.3, z: ep.z + nz * 3.2 };
    ctx.self.feetPosition = dest; ctx.self.velocity = { x: 0, y: 6, z: 0 };
    s.lookReq = { yaw: Math.atan2(nx, nz), at: now }; // turn round to face the mech's back
    ctx.emit("fx", { position: dest, script: DUST });
    const E = ctx.getObject(e.id);
    const head = { x: ep.x, y: ep.y + (E?.bounds?.size.y ?? 4) * 0.85, z: ep.z };
    hurt(ctx, ctx.self.id, e.id, SP.damage, head, undefined, "BACKSTAB");
    ctx.emit("damageNumber", { position: { ...head, y: head.y + 1 }, text: "BACKSTAB!", color: "#6affe0" }); clog(ctx, "BACKSTAB!", "#6affe0", ctx.self.id);
    ctx.emit("fx", { position: head, script: SPARKS, params: { r: 1.2, g: 4, b: 3.6 } });
    ctx.emit("hitstop", { duration: 0.06 }, { audience: { player: ctx.self.id } });
    ctx.emit("screenShake", { intensity: 0.5, duration: 0.3 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", head, 1, 1.2);
    return;
  }
  if (SP.kind === "throw") { // gate 1 hurls a tomahawk: out through every mech, spins round and home through them again
    if (ctx.query({ tags: ["axe"], radius: 400 }).some((a) => a.state.ownerId === ctx.self.id)) { s.nextSpecialAt = now + 120; return; }
    s.en -= SP.en; s.nextSpecialAt = now + SP.cooldownMs; s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.swingKick = false; s.swingArt = c.M?.axeSwing?.art ?? null; // the black gate 1 arm hurls it, never a stale swing from another gate
    const dir = aimed(ctx, f, eye), at = { x: eye.x + dir.x * 2, y: eye.y + dir.y * 2 - 0.3, z: eye.z + dir.z * 2 };
    ctx.spawn({ tags: ["axe"], lifetime: 9, physics: "none", feetPosition: at, rotation: rotationFromDirection(dir),
      children: AXE,
      behavior: "scripts/rocket-fist.js", state: { name: "TOMAHAWK", dir, ownerId: ctx.self.id, hand: 0, damage: SP.damage, range: SP.range, speed: SP.speed, born: now, spin: 1080 } });
    ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.2, z: f.z }, intensity: 0.6 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.9, 1.2);
    clog(ctx, "TOMAHAWK THROW!", "#ff6a6a", ctx.self.id);
    return;
  }
  if (SP.kind === "plantCrystal") { // mimi sets her own crystal down, or calls it home (creator 2026-11-17)
    s.nextSpecialAt = now + SP.cooldownMs;
    if (s.crystalAt) { unplant(ctx, s); clog(ctx, "CRYSTAL called home", "#ff8ad8", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-crystal-shatter-energy-burst.mp3", eye, 0.35, 1.6); return; }
    const p = ctx.self.feetPosition, x = p.x + f.x * SP.ahead, z = p.z + f.z * SP.ahead;
    let gy = p.y; try { gy = ctx.place.terrain?.heightAt?.(x, z) ?? p.y; } catch (e) {}
    const R = (c.F?.crystal ?? FRAMES.mimi.crystal).field.radius;
    s.crystalAt = { x: Math.round(x * 10) / 10, y: Math.round(gy * 10) / 10, z: Math.round(z * 10) / 10 };
    s.crystalId = ctx.spawn({ tags: ["mimicrystal"], scope: "session", physics: "none", feetPosition: s.crystalAt, children: [
      { id: "gem", primitive: { kind: "octahedron", radius: 1.1 }, feetPosition: { x: 0, y: 1.6, z: 0 }, scale: { x: 0.8, y: 1.5, z: 0.8 }, material: { color: "#ff8ad8", emissive: "#ff4fb4", emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 }, light: { kind: "point", color: "#ff7ad0", intensity: 3, distance: 16 } },
      { id: "ring", primitive: { kind: "ring", innerRadius: R - 0.25, outerRadius: R }, rotation: { pitch: -90 }, feetPosition: { x: 0, y: 0.08, z: 0 }, material: { color: "#ff8ad8", emissive: "#ff4fb4", emissiveIntensity: 1.5, transparent: true, opacity: 0.55, side: "double" } } ],
      fx: { script: CRYSTAL_HUM } });
    ctx.emit("fx", { position: { x: s.crystalAt.x, y: s.crystalAt.y + 1.6, z: s.crystalAt.z }, script: CRYSTAL_FX });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-crystal-shatter-energy-burst.mp3", s.crystalAt, 0.6, 0.8);
    clog(ctx, `CRYSTAL planted · ${R} m ring`, "#ff8ad8", ctx.self.id);
    return;
  }
  if (SP.kind === "crystal") { // mimi blows the crystal: the stored charge bursts out as one blast, bigger the fuller it was
    const K = c.F?.crystal ?? FRAMES.mimi.crystal, ch = s.crystal ?? 0;
    if (ch < SP.min) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); ctx.emit("damageNumber", { position: { x: eye.x + f.x * 3, y: eye.y, z: eye.z + f.z * 3 }, text: `CRYSTAL ${Math.round(ch)}/${SP.min}`, color: "#ff8ad8" }, { audience: { player: ctx.self.id } }); return; }
    s.crystal = 0; s.nextSpecialAt = now + SP.cooldownMs;
    const p = ctx.self.feetPosition, at = { x: p.x, y: p.y + 3, z: p.z }, dmg = Math.round(SP.damage * ch / K.max);
    for (const e of ctx.query({ tags: ["enemy"], center: p, radius: SP.radius })) hurt(ctx, ctx.self.id, e.id, dmg, undefined, true, "CRYSTAL BURST");
    ctx.emit("fx", { position: at, script: BIGBOOM }); ctx.emit("fx", { position: at, script: CRYSTAL_FX });
    ctx.emit("shockwave", { position: at, speed: 30, thickness: 2, intensity: 1 });
    ctx.emit("screenShake", { intensity: 0.7, duration: 0.4 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-crystal-shatter-energy-burst.mp3", at, 1);
    clog(ctx, `CRYSTAL BURST! · ${Math.round(ch)} charge · ${dmg.toLocaleString()} each`, "#ff8ad8", ctx.self.id);
    return;
  }
  if (SP.kind === "grab") {
    const e = nearestEnemy(ctx, SP.range + 3, f, eye, true);
    if (!e) { snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.5, 0.7); return; }
    s.en -= SP.en; s.nextSpecialAt = now + SP.cooldownMs; s.grabAt = now;
    const t = ctx.getObject(e.id); if (!t) return;
    t.state.thrown = { vx: f.x * SP.throw, vy: 7, vz: f.z * SP.throw, by: ctx.self.id, dmg: SP.damage, at: now, hit: [] };
    t.state.lastHitBy = ctx.self.id;
    t.feetPosition = { x: eye.x + f.x * 3, y: eye.y + 1, z: eye.z + f.z * 3 };
    ctx.emit("damageNumber", { position: { x: eye.x + f.x * 3, y: eye.y + 3, z: eye.z + f.z * 3 }, text: "GRAB & THROW!", color: "#ffd84a" }); clog(ctx, "GRAB & THROW!", "#ffd84a", ctx.self.id);
    ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.3, z: f.z }, intensity: 1 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-mech-grab-and-hurl-grunt-whoosh.mp3", eye, 1);
  }
}
const AXE = [ // gate 1's tomahawk: a football-shaped rock on the haft, nubs knobbing its back, a battle-axe blade out its front (creator 2026-11-16)
  { feetPosition: { x: 0, y: -0.9, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.09, radiusBottom: 0.09, height: 2.2 }, material: { color: "#1a1a22", metalness: 0.8, roughness: 0.4 } },
  { feetPosition: { x: 0, y: 0.6, z: 0 }, primitive: { kind: "sphere", radius: 0.42 }, scale: { x: 1.5, y: 0.85, z: 0.85 }, material: { color: "#2b2824", roughness: 0.95, metalness: 0.1 } },
  { feetPosition: { x: 0, y: 0.93, z: 0 }, primitive: { kind: "torus", radius: 0.37, tube: 0.05 }, rotation: { yaw: 90 }, material: { color: "#d8a838", metalness: 0.9, roughness: 0.3 } },
  { feetPosition: { x: -0.52, y: 1.17, z: 0.00 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.51, y: 1.01, z: 0.24 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.51, y: 0.73, z: 0.24 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.51, y: 0.61, z: 0.00 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.51, y: 0.73, z: -0.24 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.52, y: 1.01, z: -0.25 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.48, y: 1.04, z: 0.10 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.48, y: 0.70, z: 0.10 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: -0.48, y: 0.87, z: -0.17 }, primitive: { kind: "sphere", radius: 0.09 }, material: { color: "#2a2620", roughness: 0.9 } },
  { feetPosition: { x: 0.45, y: 0.92, z: 0 }, pivot: "center", primitive: { kind: "cylinder", radiusTop: 0.72, radiusBottom: 0.72, height: 0.06, radialSegments: 24, thetaStart: 0, thetaLength: 3.1416 }, rotation: { pitch: 90 }, material: { color: "#c9ced8", metalness: 0.9, roughness: 0.25 } }];
const HALBERD = [ // a long khaki-wrapped pole, a crescent axe blade, a spear tip, a tassel at the collar
  { feetPosition: { x: 0, y: -2.2, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.11, radiusBottom: 0.11, height: 4.6 }, material: { color: "#6b6045", roughness: 0.8 } },
  { feetPosition: { x: 0, y: 2.4, z: 0 }, primitive: { kind: "cone", radius: 0.22, height: 1.1, radialSegments: 4 }, material: { color: "#dfe3ea", metalness: 1, roughness: 0.2 } },
  { feetPosition: { x: 0.55, y: 1.5, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.85, radiusBottom: 0.85, height: 0.1, radialSegments: 3 }, rotation: { roll: 90 }, material: { color: "#dfe3ea", metalness: 1, roughness: 0.2, emissive: "#ffd84a", emissiveIntensity: 0.3 } },
  { feetPosition: { x: 0, y: 1.2, z: 0 }, primitive: { kind: "box", width: 0.35, height: 0.3, depth: 0.35 }, material: { color: "#c8282a", metalness: 0.5 } },
  { feetPosition: { x: 0, y: 0.5, z: 0 }, primitive: { kind: "box", width: 0.14, height: 0.8, depth: 0.05 }, material: { color: "#9a9a96", roughness: 1 } }];
const mine = (ctx, tag) => ctx.query({ tags: [tag], radius: 600 }).find((a) => a.state.ownerId === ctx.self.id);
const halberdOut = (ctx) => !!mine(ctx, "halberd");
const halbInHand = (ctx, s, c) => !!(c.M?.halberdSwing && !s.ownSel && !s.armGate && (c.arms[(s.weapon ?? 1) - 1]?.halberd || c.arms[(s.weapon ?? 1) - 1]?.holdsHalberd) && !halberdOut(ctx)); // Gate 3: the halberd is in the hand (creator 2026-11-23)
// Gate 3 with the halberd flying: the hand is empty, so F grapples (creator 2026-11-16)
function emptyGrab(ctx, s, c, f, eye, now) {
  if (!s.halbOut) return false;
  const W = c.arms[s.weapon - 1]; if (!(s.ownSel || W?.halberd)) return false;
  const G = c.arms.find((a) => a.kind === "grapple"); if (!G) return false;
  s.nextSwingAt = now + G.rateMs;
  if (s.en < G.en) { clog(ctx, `GRAPPLE needs ${G.en} EN`, "#ff9a30", ctx.self.id); return true; }
  s.en -= G.en; s.firedAt = now; grapple(ctx, s, { ...G, name: "GRAPPLE[empty hand]" }, f, eye, now); return true;
}
// the mode's own number key (4 in Gate 1, 6 in Gate 3) is an attack, not a transform
// where the crosshair points: the look ray to whatever it meets (or 60 m out), aimed from the hand a little under the eye
function aimed(ctx, f, eye) {
  const a = ctx.self.session.aim3; if (!a) return { x: f.x, y: 0, z: f.z };
  const l = Math.hypot(a.x, a.y, a.z) || 1, d = { x: a.x / l, y: a.y / l, z: a.z / l };
  const hit = raycast(ctx, eye, d, { distance: 120, ignoreEntities: [ctx.self.id], excludeTags: ["axe", "fist", "projectile"] });
  const r = hit ? Math.max(4, hit.distance) : 60, mark = { x: eye.x + d.x * r, y: eye.y + d.y * r, z: eye.z + d.z * r };
  const from = { x: eye.x + d.x * 2, y: eye.y + d.y * 2 - 0.3, z: eye.z + d.z * 2 }, v = { x: mark.x - from.x, y: mark.y - from.y, z: mark.z - from.z }, vl = Math.hypot(v.x, v.y, v.z) || 1;
  return { x: v.x / vl, y: v.y / vl, z: v.z / vl };
}
function selfAttack(ctx, s, c, f, eye, now, S0) {
  const S = S0 ?? c.M?.self; if (!S || now < (s.nextSelfAt ?? 0)) return;
  s.nextSelfAt = now + 350;
  if (S.kind === "quake") { // GATOROBO SABERTOOTH's 6 (creator 2026-12-09): a roar that hits everything round her, plain damage, no stealing
    if (now < (s.nextQuakeAt ?? 0)) return;
    if ((s.en ?? 0) < S.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); clog(ctx, `${S.name} needs ${S.en} EN`, "#ff9a30", ctx.self.id, "qken"); return; }
    s.en -= S.en; s.nextQuakeAt = Math.round(now + S.cooldownMs);
    const p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 1.5, z: p.z }; let n = 0;
    for (const e of ctx.query({ tags: ["enemy"], center: c0, radius: S.radius + 4 })) {
      if (e.id === ctx.self.id || e.state.dead) continue;
      const E = ctx.getObject(e.id); if (!E) continue;
      const at = E.bounds?.center ?? e.feetPosition, dx = at.x - c0.x, dz = at.z - c0.z, l = Math.hypot(dx, dz) || 1;
      if (l > S.radius + (E.bounds ? Math.max(E.bounds.size.x, E.bounds.size.z) / 2 : 0)) continue;
      if (hurt(ctx, ctx.self.id, e.id, S.damage, at, undefined, S.name) === false) continue;
      if (E.velocity) E.velocity = { x: E.velocity.x + dx / l * S.push, y: S.lift, z: E.velocity.z + dz / l * S.push };
      ctx.emit("squash", { target: e.id, axis: "y", intensity: 0.4, duration: 0.3 }); n++;
    }
    ctx.emit("fx", { position: c0, script: GOLD_FX, params: { spd: S.radius * 1.6, rad: S.radius, r: 0.95, g: 0.55, b: 0.2 } });
    ctx.emit("shockwave", { position: c0, speed: S.radius * 2.5, thickness: 2.5, intensity: 0.9 });
    ctx.emit("screenShake", { intensity: 0.8, duration: 0.45 }, { audience: { player: ctx.self.id } });
    if (n) ctx.emit("hitstop", { duration: 0.06 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-mech-grab-and-hurl-grunt-whoosh.mp3", c0, 1, 0.55);
    clog(ctx, `${S.name} · ${n} hit`, "#ff9a30", ctx.self.id, "quake");
    return;
  }
  if (S.kind === "overdrive") { // GATOROBO TIGER's 6 (creator 2026-12-09): she freaks out, heat pours off her, every attack hits harder
    if (now < (s.odUntil ?? 0)) return;
    if (now < (s.nextOdAt ?? 0)) { clog(ctx, `OVERDRIVE recharging · ${Math.ceil((s.nextOdAt - now) / 1000)}s`, "#ff9a30", ctx.self.id, "odcd"); return; }
    if ((s.en ?? 0) < S.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); clog(ctx, `OVERDRIVE needs ${S.en} EN`, "#ff9a30", ctx.self.id, "oden"); return; }
    s.en -= S.en; s.odUntil = Math.round(now + S.seconds * 1000); s.odMul = S.mul; s.nextOdAt = Math.round(now + S.cooldownMs); ctx.self.session.odTick = now;
    const p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 1.2, z: p.z };
    ctx.emit("fx", { position: c0, script: GOLD_FX, params: { spd: S.radius * 1.5, rad: S.radius, r: 1, g: 0.4, b: 0.1 } });
    ctx.emit("shockwave", { position: c0, speed: 30, thickness: 2, intensity: 0.7 });
    ctx.emit("screenFlash", { color: "#ff6a1a", duration: 0.3, intensity: 0.5 }, { audience: { player: ctx.self.id } });
    ctx.emit("screenShake", { intensity: 0.6, duration: 0.5 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-getter-beam-roaring-blast.mp3", c0, 1, 0.6);
    ctx.emit("damageNumber", { position: { ...c0, y: c0.y + 3 }, text: "OVERDRIVE!", color: "#ff6a1a" });
    clog(ctx, `TIGER OVERDRIVE · ${S.seconds}s · attacks +${Math.round((S.mul - 1) * 100)}% · heat aura ${S.radius} m`, "#ff6a1a", ctx.self.id);
    return;
  }
  if (S.kind === "elementBeam") { if (gatoArt(ctx, s, c, S, f, eye, now)) s.nextSelfAt = now + (S.rateMs ?? 500); return; } // GATOROBO LION's 4: the hand beam (creator 2026-12-09)
  if (S.kind === "magnetAxe") {
    const out = mine(ctx, "maxe");
    if (out) { const a = ctx.getObject(out.id); if (a) a.state.recall = true; clog(ctx, "MAGNETISM · TOMAHAWK RECALL", "#c9b8ff", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", eye, 0.9); return; }
    const dir = aimed(ctx, f, eye), at = { x: eye.x + dir.x * 2, y: eye.y + dir.y * 2 - 0.3, z: eye.z + dir.z * 2 };
    ctx.spawn({ tags: ["axe", "maxe"], lifetime: 40, physics: "none", feetPosition: at, rotation: rotationFromDirection(dir), children: AXE,
      behavior: "scripts/rocket-fist.js", state: { dir, ownerId: ctx.self.id, hand: 0, damage: S.damage, range: S.range, speed: S.speed, born: now, spin: 1080, hold: true, column: true, name: "TOMAHAWK" } });
    s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.swingKick = false; s.swingArt = c.M?.axeSwing?.art ?? null;
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.9, 1.1);
    clog(ctx, "TOMAHAWK OUT · fire again to pull it back", "#ff6a6a", ctx.self.id);
    return;
  }
  if (S.kind === "halberdThrow") {
    const r = { x: -f.z, z: f.x };
    if (halberdOut(ctx)) { // no halberd in hand: a pair of shoulder missiles
      const M = S.missiles, tgt = nearestEnemy(ctx, 80, f, eye, true);
      for (const sd of [1, -1]) {
        const from = { x: eye.x + r.x * 1.1 * sd, y: eye.y + 0.6, z: eye.z + r.z * 1.1 * sd };
        let d = tgt ? { x: tgt.feetPosition.x - from.x, y: tgt.feetPosition.y + 2 - from.y, z: tgt.feetPosition.z - from.z } : { x: f.x, y: 0.05, z: f.z };
        const l = Math.hypot(d.x, d.y, d.z) || 1; d = { x: d.x / l, y: d.y / l, z: d.z / l };
        ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: from, rotation: rotationFromDirection(d), primitive: { kind: "box", width: 0.4, height: 0.4, depth: 1.4 }, material: { color: "#c8282a", metalness: 0.6 },
          behavior: "scripts/rocket-punch.js", state: { name: "SHOULDER MISSILES", vel: { x: d.x * M.speed, y: d.y * M.speed, z: d.z * M.speed }, ownerId: ctx.self.id, damage: M.damage, splash: M.splash } });
      }
      s.nextSelfAt = now + 700;
      snd(ctx, "cdn/moodboard-realistic-gritty/sfx-missile-launch-whoosh-short.mp3", eye, 0.9);
      return;
    }
    const dir = { x: f.x, y: 0, z: f.z }, at = { x: eye.x + f.x * 2.5, y: eye.y - 0.2, z: eye.z + f.z * 2.5 };
    ctx.spawn({ tags: ["halberd"], lifetime: 12, physics: "none", feetPosition: at, rotation: rotationFromDirection(dir), children: HALBERD,
      behavior: "scripts/rocket-fist.js", state: { dir, ownerId: ctx.self.id, hand: 0, damage: S.damage, range: S.range, speed: S.speed, born: now, spin: 720, name: "HALBERD" } });
    s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.nextSelfAt = now + 600;
    ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.2, z: f.z }, intensity: 0.8 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 1, 0.8);
    clog(ctx, "HALBERD THROW! · fire again while it flies: shoulder missiles", "#ffd84a", ctx.self.id);
  }
}
// Gate 2's samurai blade, one-handed in the right hand (creator 2026-11-16)
// a tap is one full strike, forehand then backhand; s.cut counts strikes, the HUD swings the katana on it
function samuraiStrike(ctx, s, now) {
  const c = current(s), S = c.M?.self; if (!S || S.kind !== "samuraiCut" || now < (s.nextStrikeAt ?? 0)) return;
  if (s.en < S.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.5); return; }
  s.nextStrikeAt = now + S.everyMs; s.en -= S.en; s.cut = (s.cut ?? 0) + 1;
  if (S.lunge) { const yw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, v = ctx.self.velocity ?? { x: 0, y: 0, z: 0 }; ctx.self.velocity = { x: v.x - Math.sin(yw) * S.lunge, y: Math.max(v.y, 2), z: v.z - Math.cos(yw) * S.lunge }; snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", me(ctx), 0.5, 1.2); } // a tap is a sweeping lunge (creator 2026-11-25)
  bladeHit(ctx, s, S, s.cut % 2 ? 1 : -1, 4.5, true);
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-beam-saber-swing-hum-slash.mp3", me(ctx), 0.6, 0.9 + (s.cut % 2) * 0.1);
}
// held: the flurry, tiny flicks at random angles as fast as the arm goes; s.cutting walls off bolts (enemy-shot.js) and halves blows (combat.js guarded)
function samuraiCut(ctx, s, now, m) {
  const F = current(s).M.self.flurry;
  if (now < (m.nextFlickAt ?? 0)) return;
  m.nextFlickAt = now + F.everyMs; m.flick = (m.flick ?? 0) + 1;
  s.en = Math.max(0, Math.round((s.en - F.en) * 10) / 10);
  bladeHit(ctx, s, F, ctx.random() < 0.5 ? 1 : -1, m.flick % 2 ? 3 : 0, false);
  if (m.flick % 3 === 0) snd(ctx, "cdn/moodboard-scifi-neon/sfx-beam-saber-swing-hum-slash.mp3", me(ctx), 0.35, 1.25 + ctx.random() * 0.3);
}
function bladeHit(ctx, s, H, k, slash, big) {
  const yaw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, f = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const p = ctx.self.feetPosition, eye = { x: p.x, y: p.y + 1.6, z: p.z };
  if (slash) ctx.emit("slash", { position: { x: eye.x + f.x * 2.5, y: eye.y - 0.2, z: eye.z + f.z * 2.5 }, size: slash, shape: "crescent", noise: 0.3 });
  const struck = hitArc(ctx, s, H, f, eye, (t, at) => {
    hurt(ctx, ctx.self.id, t.id, H.damage, at, undefined, current(s).M?.self?.name ?? "MAGNETO-SAMURAI SWORD");
    burstArt(ctx, { position: at, script: SPARKS, params: { r: 4, g: 1.2, b: 0.5 } });
  });
  if (struck && big) { ctx.emit("cameraPunch", { direction: { x: -f.z * k, y: 0, z: f.x * k }, intensity: 0.25 }, { audience: { player: ctx.self.id } }); ctx.emit("hitstop", { duration: 0.04 }, { audience: { player: ctx.self.id } }); snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", eye, 0.45, 1.5); }
}
// Gate 2's DRILL TUNNEL: fire locks a mech, fire again dives and comes up through its head at mach W.mach (343 m/s each)
function tunnel(ctx, s, W, f, eye, now) {
  s.drillAt = now + 1500;
  const lock = s.lock && now < s.lock.until ? ctx.getObject(s.lock.id) : null;
  if (!lock || lock.state.dead) {
    s.lock = null;
    const e = nearestEnemy(ctx, W.range, f, eye, true);
    if (!e) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); return; }
    s.lock = { id: e.id, until: now + W.lockMs }; s.nextShotAt = now + 250;
    ctx.emit("highlightSet", { target: e.id, color: "#ff3030", style: "outline", duration: W.lockMs / 1000, width: 3 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-target-lock-on-beep.mp3", eye, 0.7);
    clog(ctx, `LOCKED · fire again: tunnel strike (${W.en} EN)`, "#ff5050", ctx.self.id);
    return;
  }
  if (s.en < W.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); clog(ctx, `TUNNEL needs ${W.en} EN`, "#ff8a5a", ctx.self.id); return; }
  s.en -= W.en; s.nextShotAt = now + W.rateMs; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  const p = ctx.self.feetPosition, tp = lock.feetPosition, d = Math.hypot(tp.x - p.x, tp.z - p.z);
  const travel = d / (343 * W.mach); // the real clock: mach 5 crosses 60 m in 35 ms
  ctx.emit("fx", { position: p, script: DUST }); snd(ctx, W.sound, eye, 1);
  for (let i = 1; i <= 4; i++) { const k = i / 5; ctx.emit("fx", { position: { x: p.x + (tp.x - p.x) * k, y: p.y, z: p.z + (tp.z - p.z) * k }, script: DUST }); } // the ground heaves along the tunnel line
  ctx.self.velocity = { x: 0, y: -2, z: 0 };
  ctx.after(W.diveMs / 1000 + travel, "tunnelHit", { id: lock.id, travel, from: { x: p.x, y: p.y, z: p.z } });
  clog(ctx, `TUNNEL · ${Math.round(d)} m at mach ${W.mach} · ${(travel * 1000).toFixed(0)} ms`, "#6affe0", ctx.self.id);
  s.lock = null; ctx.emit("highlightClear", { target: lock.id }, { audience: { player: ctx.self.id } });
}
// Gate 2 surfaces BEHIND the mech, turns round and drills up through its back on a diagonal (creator 2026-11-16)
export function tunnelHit(ctx, { id, travel, from }) {
  const s = ctx.self.state; if (s.dead || !s.frame) return;
  const W = current(s).arms.find((a) => a.kind === "tunnel"), t = ctx.getObject(id); if (!W || !t || t.state.dead) return;
  const R = W.rise, now = ctx.now(), m = (ctx.self.session.gun ??= { t: 0 });
  const tp = t.feetPosition, h = t.bounds?.size.y ?? 4, st = from ?? ctx.self.feetPosition;
  let nx = tp.x - st.x, nz = tp.z - st.z; const nd = Math.hypot(nx, nz) || 1; nx /= nd; nz /= nd;
  const exit = { x: tp.x + nx * R.behind, z: tp.z + nz * R.behind };
  exit.y = (ctx.place.terrain?.heightAt?.(exit.x, exit.z) ?? tp.y) + 0.3;
  // the tunnel's scar: rocks burst out of the ground from where it dove in to where it pops out, and they sting what stands on the line
  const len = Math.hypot(exit.x - st.x, exit.z - st.z), n = Math.max(2, Math.min(12, Math.ceil(len / 5)));
  for (let k = 0; k <= n; k++) { const q = k / n, x = st.x + (exit.x - st.x) * q, z = st.z + (exit.z - st.z) * q; ctx.emit("fx", { position: { x, y: (ctx.place.terrain?.heightAt?.(x, z) ?? exit.y), z }, script: ROCKS, params: { dx: nx, dz: nz } }); }
  for (const e of ctx.query({ tags: ["enemy"], center: { x: (st.x + exit.x) / 2, y: exit.y, z: (st.z + exit.z) / 2 }, radius: len / 2 + R.rockReach + 6 })) {
    const E = ctx.getObject(e.id); if (!E || E.state.dead) continue;
    const ex = e.feetPosition.x - st.x, ez = e.feetPosition.z - st.z, along = Math.max(0, Math.min(len, ex * nx + ez * nz));
    const off = Math.hypot(ex - nx * along, ez - nz * along), r = (E.bounds?.size.x ?? 2) / 2 + R.rockReach;
    if (off < r && e.id !== id) { const at = { x: e.feetPosition.x, y: e.feetPosition.y + 1, z: e.feetPosition.z }; hurt(ctx, ctx.self.id, e.id, R.rockDamage, at, undefined, "ROCK SPRAY"); ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: "ROCKS", color: "#c8a070" }); }
  }
  // out of the ground behind it, turned round to face its back, and up through it on the diagonal
  ctx.self.feetPosition = exit;
  s.lookReq = { yaw: Math.atan2(nx, nz), at: now };
  const vx = -nx * R.speed, vz = -nz * R.speed;
  ctx.self.velocity = { x: vx, y: R.lift, z: vz };
  s.drillRise = { at: now, until: now + R.maxMs, vx, vz }; s.spinAt = now;
  m.riseHit = [id]; m.riseTick = now; m.riseAura = now;
  const back = { x: tp.x, y: tp.y + h * 0.5, z: tp.z };
  hurt(ctx, ctx.self.id, id, W.damage, back, undefined, "TUNNEL STRIKE");
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + W.stun); clog(ctx, `TUNNEL STUN · ${(W.stun / 1000).toFixed(1)}s`, "#9ad8ff", ctx.self.id);
  const pierced = ctx.random() < R.pierce;
  if (!pierced) s.drillRise = { ...s.drillRise, vx: 0, vz: 0, stuck: true };
  const txt = pierced ? `MACH ${W.mach} BACK DRILL · PIERCED!` : `MACH ${W.mach} BACK DRILL!`;
  ctx.emit("damageNumber", { position: { ...back, y: back.y + h * 0.6 }, text: txt, color: "#6affe0", size: 1.3 }); clog(ctx, txt, "#6affe0", ctx.self.id);
  ctx.emit("fx", { position: exit, script: DUST });
  ctx.emit("fx", { position: back, script: SPARKS, params: { r: 1.2, g: 4, b: 3.6 } });
  ctx.emit("shockwave", { position: back, speed: 40, thickness: 2, intensity: 0.9 });
  ctx.emit("hitstop", { duration: 0.06 }, { audience: { player: ctx.self.id } });
  ctx.emit("screenShake", { intensity: 0.7, duration: 0.35 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-sonic-boom-crack.mp3", back, 1);
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", back, 0.9, 0.8);
}
// the rise after a back drill: each mech it drives into is struck and rolls to be pierced; a failed roll stops the climb dead;
// the drill keeps spinning with energy and chews anything near until the feet touch down (creator 2026-11-16)
function drillRise(ctx, s, now, m) {
  const dr = s.drillRise; if (!dr) return;
  const W = current(s)?.arms?.find((a) => a.kind === "tunnel"), R = W?.rise;
  if (!R || s.dead || now > dr.until || (ctx.self.grounded && now - dr.at > 350)) { s.drillRise = null; return; }
  if (now - (m.riseTick ?? 0) < 100) return; m.riseTick = now;
  if (now - (s.spinAt ?? 0) > 800) s.spinAt = now; // the arm keeps whirling on screen
  const me = ctx.self.feetPosition, mid = { x: me.x, y: me.y + 2, z: me.z };
  const aura = now - (m.riseAura ?? 0) >= R.auraTickMs; if (aura) m.riseAura = now;
  for (const e of ctx.query({ tags: ["enemy"], center: mid, radius: R.aura + 4 })) {
    const E = ctx.getObject(e.id); if (!E || E.state.dead) continue;
    const c = E.bounds?.center ?? e.feetPosition, d = Math.hypot(c.x - mid.x, c.y - mid.y, c.z - mid.z), r = (E.bounds?.size.x ?? 2) / 2;
    if (!dr.stuck && d < r + R.contact && !(m.riseHit ?? []).includes(e.id)) { // drove into the next one
      (m.riseHit ??= []).push(e.id);
      hurt(ctx, ctx.self.id, e.id, R.chainDamage, c, undefined, "DRILL PIERCE");
      E.state.stunUntil = Math.max(E.state.stunUntil ?? 0, now + W.stun);
      const ok = ctx.random() < R.pierce;
      if (!ok) { s.drillRise = { ...dr, vx: 0, vz: 0, stuck: true }; const v = ctx.self.velocity; ctx.self.velocity = { x: 0, y: Math.min(v.y, 2), z: 0 }; }
      ctx.emit("damageNumber", { position: { ...c, y: c.y + 2 }, text: ok ? "PIERCED!" : "DRILLED", color: ok ? "#6affe0" : "#ffb030" }); clog(ctx, ok ? "DRILL PIERCED THROUGH!" : "DRILL STOPPED IN IT", ok ? "#6affe0" : "#ffb030", ctx.self.id);
      burstArt(ctx, { position: c, script: SPARKS, params: { r: 1.2, g: 4, b: 3.6 } });
      ctx.emit("hitstop", { duration: 0.04 }, { audience: { player: ctx.self.id } });
      snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", c, 0.8, 1.1);
      if (!ok) return;
    } else if (aura && d < r + R.aura) { // the spinning drill grinds whatever is close
      const dmg = Math.round(R.auraDps * R.auraTickMs / 1000); hurt(ctx, ctx.self.id, e.id, dmg, c, undefined, "DRILL SPIN (air)");
      burstArt(ctx, { position: c, script: SPARKS, params: { r: 1.2, g: 4, b: 3.6 } });
    }
  }
}
const ROCKS = `fx
pop rocks burst=10..16 on=disc(1.3) life=1..1.8 v=up(7..14)+<%dx|0,0,%dz|1>*(-2..2)+sdir()*3 size=.25..0.7 spin=-8..8 acc=grav()*1.3 col=<.42,.4,.5>..<.25,.24,.3> a=1>.85:1>0 sz=$size rot=$age*$spin floor=bounce(.25) r=sprite(soft-disc,alpha)
pop chips burst=14 on=disc(1) life=.5..1 v=up(9..16)+sdir()*4 size=.08..0.16 acc=grav()*1.4 col=<.55,.52,.62> a=1>0 sz=$size r=sprite(soft-disc,alpha)
pop cloud burst=6 on=disc(1.5) life=1.2..2 v=up(1..2.5)+sdir() size=1.4..2.4 acc=buoy(.3)+drag(1.2) col=<.4,.38,.45> a=0>.5:.2>0 sz=$size*(.7>2) r=sprite(smoke-puff,alpha)`;
function grapple(ctx, s, W, f, eye, now) { // grab 1 hurts; grab 2 inside the window hurts and repeats the last bite; grab 3 hurls it skyward
  const e = nearestEnemy(ctx, W.range + 3, f, eye, true);
  if (!e) { snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.5, 0.7); return; }
  const t = ctx.getObject(e.id); if (!t) return;
  const g = t.state.grip && t.state.grip.by === ctx.self.id && now - t.state.grip.at < W.windowMs ? t.state.grip : { by: ctx.self.id, stage: 0, last: 0 };
  const stage = g.stage + 1, at = t.bounds?.center ?? e.feetPosition;
  ctx.emit("squash", { target: t.id, axis: "y", intensity: 0.4, duration: 0.25 });
  ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } });
  if (stage === 1) { hurt(ctx, ctx.self.id, t.id, W.damage, at, undefined, "GRAPPLE 1"); t.state.grip = { by: ctx.self.id, stage: 1, at: now, last: W.damage }; ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "GRAPPLE 1", color: "#ffd84a" }); }
  else if (stage === 2) { const dmg = W.damage + g.last; hurt(ctx, ctx.self.id, t.id, dmg, at, undefined, "GRAPPLE 2"); t.state.grip = { by: ctx.self.id, stage: 2, at: now, last: dmg }; ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "GRAPPLE 2 · CRUSH", color: "#ffb030" }); }
  else {
    t.state.grip = null; t.state.lastHitBy = ctx.self.id;
    s.shredAt = now; // the shredders show only on this confirming third hit
    t.state.thrown = { sky: true, vx: f.x * 6, vy: W.launch, vz: f.z * 6, by: ctx.self.id, dmg: W.damage + g.last, at: now, hit: [] };
    ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "GRAPPLE 3 · SKY THROW!", color: "#ff5040" }); clog(ctx, "SKY THROW! · it hurts what it lands on, and itself", "#ff5040", ctx.self.id);
    ctx.emit("screenShake", { intensity: 0.6, duration: 0.35 }, { audience: { player: ctx.self.id } });
  }
  ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.3, z: f.z }, intensity: 0.9 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", at, 0.9, 0.85 + stage * 0.1);
}
// GATE 3 HALBERD GRAPPLE (creator 2026-11-23): one hit hooks the mech into the arms; hold melee and every stageMs it takes the next bite
// (grab, crush = damage + the last bite, shred = again); let go and it's tossed, farther and harder the longer it was held
function gripTick(ctx, s, G, input, f, eye, now) {
  const ses = ctx.self.session, g = ses.grip;
  if (!g) {
    if (!input.pressed.melee || now < (s.nextSwingAt ?? 0)) return;
    s.nextSwingAt = now + Math.round(450 * (G.stageMs ?? 800) / 800); s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.swingArt = null; s.swingKick = false; // the grab is the open arms, never the last halberd swing
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", eye, 0.8, 0.8);
    const e = nearestEnemy(ctx, G.reach + 3, f, eye, true), t = e && ctx.getObject(e.id);
    if (!t) return;
    const at = t.bounds?.center ?? e.feetPosition, pilot = ctx.place.players.some((q) => q.id === t.id);
    hurt(ctx, ctx.self.id, t.id, G.damage, at, undefined, G.name ?? "HALBERD GRAPPLE");
    ctx.emit("squash", { target: t.id, axis: "y", intensity: 0.4, duration: 0.25 });
    ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } });
    ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.2, z: f.z }, intensity: 0.8 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", at, 0.9, 0.95);
    ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "GRAB · HOLD", color: "#ffd84a" });
    if (pilot || !input.held.melee) { gripToss(ctx, s, G, t, f, 0, G.damage, now); return; } // a tap (or a pilot) is hooked and flung at once
    t.state.impaled = { by: ctx.self.id, at: now, frame: s.frame, out: 3.5 };
    ses.grip = { id: t.id, from: now, stage: 1, last: G.damage }; s.gripAt = Math.round(now);
    clog(ctx, (G.name ?? "HALBERD GRAPPLE") + " · hold melee to crush · let go to toss", "#ffd84a", ctx.self.id, "grip");
    return;
  }
  const t = ctx.getObject(g.id), el = now - g.from;
  if (!t || t.state?.dead) { ses.grip = null; s.nextSwingAt = now + 300; return; }
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + 400);
  const stage = Math.min(3, 1 + Math.floor(el / G.stageMs));
  if (stage > g.stage) { // the next bite, the same rules as the old second and third grab
    const dmg = G.damage + g.last, at = t.bounds?.center ?? t.feetPosition;
    hurt(ctx, ctx.self.id, t.id, dmg, at, undefined, `${G.name ?? "HALBERD GRAPPLE"} ${stage}`);
    g.stage = stage; g.last = dmg; if (stage === 3) s.shredAt = now;
    ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: stage === 2 ? "CRUSH" : "SHRED", color: stage === 2 ? "#ffb030" : "#ff5040" });
    ctx.emit("squash", { target: t.id, axis: "x", intensity: 0.35, duration: 0.2 });
    ctx.emit("screenShake", { intensity: 0.25, duration: 0.2 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", at, 0.8, 0.85 + stage * 0.1);
  }
  if (!input.held.melee || el >= G.maxHoldMs) { t.state.impaled = null; ses.grip = null; gripToss(ctx, s, G, t, f, Math.min(1, el / (G.stageMs * 3)), g.last, now); }
}
function gripToss(ctx, s, G, t, f, k, last, now) {
  t.state.lastHitBy = ctx.self.id; s.nextSwingAt = now + G.cooldownMs; s.tossAt = Math.round(now);
  const fly = 6 + G.toss * k, at = t.bounds?.center ?? t.feetPosition;
  t.state.thrown = { sky: true, vx: f.x * fly, vy: G.launch * (0.35 + 0.65 * k), vz: f.z * fly, by: ctx.self.id, dmg: Math.round(last * (0.4 + 0.8 * k)), at: now, hit: [] };
  ctx.emit("damageNumber", { position: { ...at, y: at.y + 2.5 }, text: k >= 1 ? "FULL TOSS!" : `TOSS ${Math.round(k * 100)}%`, color: "#ff5040" });
  ctx.emit("cameraPunch", { direction: { x: f.x, y: 0.4, z: f.z }, intensity: 0.6 + k * 0.6 }, { audience: { player: ctx.self.id } });
  if (k >= 1) ctx.emit("screenShake", { intensity: 0.6, duration: 0.35 }, { audience: { player: ctx.self.id } });
  snd(ctx, G.sound, at, 0.9, 1.1 - k * 0.3);
  clog(ctx, k >= 1 ? "FULL TOSS! · it hurts what it lands on" : "TOSSED", "#ff5040", ctx.self.id, "grip");
}
// GATE 3 THUNDERWAVE (creator 2026-11-23): weapon 6, the spell as first printed, made mech-sized. Tap fire = 1st level; hold = a slot higher every levelMs
const THUNDER = `fx
pop wall burst=90 on=sphere(1.5) life=.35..0.6 v=sdir()*(%r|12)*(2.6..3.6) size=1.2..2.6 acc=drag(3) col=<.75,.85,1>><.4,.5,.9> a=0>.1:.55>0 sz=$size*(.6>1.8) r=sprite(smoke-puff,add)
pop dust burst=50 on=disc(2) life=.8..1.4 v=radial(14..24)+up(1..4) size=1..2.2 acc=drag(1.6)+buoy(.2) col=<.55,.5,.48> a=0>.1:.4>0 sz=$size*(.7>2.2) r=sprite(smoke-puff,alpha)
pop flash burst=1 life=.25 a=1>0 r=light(<.7,.8,1>,90*(1>0),30)`;
function thunderTick(ctx, s, T, input, f, now) {
  const ses = ctx.self.session, lvlOf = (ms) => Math.min(T.maxLevel, 1 + Math.floor(ms / T.levelMs));
  if (input.pressed.fire && ses.twFrom == null && now >= (s.nextThunderAt ?? 0)) { ses.twFrom = now; ses.twLvl = 1; snd(ctx, "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", me(ctx), 0.5, 0.6); }
  if (ses.twFrom == null) return;
  const afford = Math.max(0, Math.floor((s.en - T.en) / T.enPerLevel) + 1), lvl = Math.min(lvlOf(now - ses.twFrom), Math.max(1, afford));
  if (input.held.fire) {
    if (lvl > ses.twLvl) { ses.twLvl = lvl; const e = me(ctx); ctx.emit("damageNumber", { position: { x: e.x + f.x * 3, y: e.y + 0.6, z: e.z + f.z * 3 }, text: `THUNDERWAVE · ${["1st","2nd","3rd"][lvl - 1] ?? lvl + "th"} LEVEL`, color: "#a8c8ff" }, { audience: { player: ctx.self.id } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", e, 0.3, 0.8 + lvl * 0.08); }
    return;
  }
  ses.twFrom = null;
  if (s.en < T.en) { clog(ctx, `THUNDERWAVE needs ${T.en} EN`, "#ff9a30", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.5); return; }
  s.en -= T.en + T.enPerLevel * (lvl - 1); s.nextThunderAt = now + T.cooldownMs; s.thunderAt = Math.round(now);
  const R = T.radius, p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 2, z: p.z }, dmg = T.damage + T.perLevel * (lvl - 1); // a full sphere around the mech (creator 2026-11-23), no saves: dodge out or eat it
  let hit = 0;
  for (const e of ctx.query({ tags: ["enemy"], center: c0, radius: R + 4 })) {
    if (e.id === ctx.self.id || e.state.dead) continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    const at = t.bounds?.center ?? e.feetPosition, dx = at.x - c0.x, dy = at.y - c0.y, dz = at.z - c0.z, d = Math.hypot(dx, dy, dz);
    if (d > R + (t.bounds ? Math.max(t.bounds.size.x, t.bounds.size.z) / 2 : 0)) continue; // the sphere, measured to its body's edge
    hurt(ctx, ctx.self.id, t.id, dmg, at, undefined, "THUNDERWAVE");
    hit++;
    const hl = Math.hypot(dx, dz) || 1, ux = dx / hl, uz = dz / hl;
    if (t.state.impaled) t.state.impaled = null;
    if (!ctx.place.players.some((q) => q.id === t.id)) t.state.thrown = { vx: ux * T.push, vy: 5 + Math.max(0, dy / (d || 1)) * T.push * 0.5, vz: uz * T.push, by: ctx.self.id, dmg: 0, at: now, hit: [] };
    t.state.lastHitBy = ctx.self.id;
  }
  for (const q of ctx.query({ tags: ["eshot"], center: c0, radius: R })) ctx.destroy(q.id); // loose shots in the sphere are blown away
  ctx.emit("fx", { position: c0, script: THUNDER, params: { r: R } });
  ctx.emit("shockwave", { position: c0, speed: 40, thickness: 2.5, intensity: 0.6 + lvl * 0.05 });
  ctx.emit("screenShake", { intensity: 0.5 + lvl * 0.04, duration: 0.4 }, { audience: { player: ctx.self.id } });
  ctx.emit("cameraPunch", { direction: { x: 0, y: -1, z: 0 }, intensity: 0.7 }, { audience: { player: ctx.self.id } });
  ctx.emit("noise", { position: c0, radius: T.hear, kind: "thunder" }, { audience: { nearby: c0, radius: T.hear } }); // the boom carries
  snd(ctx, "/cdn/moodboard-scifi-neon/sfx-thunderwave-sonic-boom-thunderclap.mp3", c0, 1, 1.05 - lvl * 0.03);
  clog(ctx, `THUNDERWAVE · ${["1st","2nd","3rd"][lvl - 1] ?? lvl + "th"} level · ${dmg.toLocaleString()} · ${hit} caught`, "#a8c8ff", ctx.self.id);
}
function drillPull(ctx, s, now) { // Azua's magnet reels a lost drill home (creator 2026-11-25): on jump, jet split, the LT dash, either transform button, or any moment the legs are off the ground
    const d = ctx.getObject(s.drillOut.id), me = ctx.self.feetPosition;
  if (d && Math.hypot(d.feetPosition.x - me.x, d.feetPosition.z - me.z) >= 3.2) {
    const from = { x: d.feetPosition.x, y: d.feetPosition.y + 1, z: d.feetPosition.z }, to = { x: me.x, y: me.y + 2, z: me.z };
    ctx.emit("fx", { position: from, script: `fx\npop pull burst=40 life=.35 on=line(<0,0,0>,<${(to.x - from.x).toFixed(2)},${(to.y - from.y).toFixed(2)},${(to.z - from.z).toFixed(2)}>) size=.12..0.25 col=<.6,1.6,2.4> a=1>0 r=sprite(soft-disc,add)` });
    quietEmit(ctx, "playSound", { clip: "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", position: to, volume: 0.8 });
    ctx.emit("damageNumber", { position: { ...to, y: to.y + 1.5 }, text: "AZUA · MAGNET PULL", color: "#5ae0ff" });
    clog(ctx, "AZUA'S MAGNET PULLS THE DRILL HOME", "#5ae0ff", ctx.self.id);
    ctx.destroy(d.id); s.drillOut = null; s.drillBackAt = now;
  }
}
const HGLOCK = (ctx) => { const st = ctx.self.state; return ctx.self.place === "arcade" && ctx.place?.state?.arc?.phase === "hangar" && !!(st?.storyTrain || st?.hgLaunch); }; // hangar menu = held still and silent (creator 2026-11-30)
export function onInput(ctx, input) {
  if (ctx.self.state.screen && !ctx.self.state.frame) return; // the deck owns these presses
  input = pilotPad(ctx, input, "practice");
  const s = ctx.self.state, now = ctx.now();
  const winAt = ctx.self.place === "arcade" && ctx.place.state.arc?.surrender;
  if (winAt && now - winAt > 9000 && s.winWatch !== winAt && !s.menu) return;
  const br = ctx.self.place === 'arcade' && ctx.place.state.arc;
  if (br?.phase === 'brief' && !(br.wave>1) && !s.menu && !s.storyTrain && !s.screen && !input.pressed?.menu) {
    if (br.launchKey && !ctx.place.state.arcQ) {
      const packet=input.actionData?.deployAck;
      if(input.pressed?.nextWeapon || (packet?.key===br.launchKey && packet.warm))toggleWarm(ctx,br,ENEMIES);
      if (packet?.key===br.launchKey && packet.drawn) s.drawKey=br.launchKey;
      if (s.drawKey===br.launchKey && (input.pressed?.jump || (packet?.key===br.launchKey && packet.ready))) s.deployKey=br.launchKey;
    }
    return;
  }
  if (HGLOCK(ctx)) return; // the hangar menu owns the pad: no shots, swaps or melee
  if (s.wishRave && now < s.wishRave.from && s.frame === "djinn") return; // the djinn has gone dark after the third wish: nothing answers
  if (s.pickedAt && s.frame && now - s.pickedAt > 600 && now - s.pickedAt < 8000) { const P = input.pressed ?? {}, A = input.axes ?? {}; if (P.fire || P.jump || P.melee || P.dodge || Math.abs(A.moveX ?? 0) > 0.5 || Math.abs(A.moveZ ?? 0) > 0.5) s.pickedAt = 0; } // the first act closes the controls card (creator 2026-11-29)
  if (s.dockOpen) { // the Arcadia dock menu: Q/E or X/Y pick a line, G or B buys it, or click a line (creator 2026-11-26)
    const pick = input.pressed?.dock ? input.actionData?.dock?.what : null;
    const dn = input.pressed?.w3, up = input.pressed?.w1; // d-pad up/down (1/3 keys) or Q/E: sticks stay free (creator 2026-11-26)
    if (dn || up) { s.dockSel = ((s.dockSel ?? 0) + (dn ? 1 : DOCK_LINES.length - 1)) % DOCK_LINES.length; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4, 1.2); return; }
    const what = pick ?? (input.pressed?.w2 || input.pressed?.jump ? DOCK_LINES[s.dockSel ?? 0] : null);
    if (what) { s.dockReq = { what, at: Math.round(now) }; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.6, 0.8); return; }
  }
  if (s.drillOut?.id && s.frame === "gate" && !s.dead && (input.pressed?.jump || input.pressed?.dodge || input.pressed?.transform || input.pressed?.nextWeapon || input.pressed?.prevWeapon || input.pressed?.w4 || input.pressed?.w5 || input.pressed?.w6)) drillPull(ctx, s, now);
  const gm = (ctx.self.session.gun ??= { t: 0 }); gm.revHeld = !!input.held?.melee; if (!gm.revHeld) gm.revFrom = null; // held F keeps a spun drill revving
  gm.fireHeld = !!input.held?.fire; if (gm.fireHeld && s.frame === "gate" && s.mode === 2) { const r = getInputRay(ctx, input); if (r) { const l = Math.hypot(r.direction.x, r.direction.z) || 1; gm.aim = { x: r.direction.x / l, z: r.direction.z / l }; } } // Gate 2 tornado walks along the look
  if (s.frame && !s.menu && !s.warOpen && !s.arcFree && !s.screen && !s.dead && now - (gm.rngAt ?? 0) > 250) { gm.rngAt = now; const r = getInputRay(ctx, input); const h = r ? raycast(ctx, r.origin, r.direction, { distance: 400, ignoreEntities: [ctx.self.id] }) : null; const v = h ? Math.round(h.distance) : -1; if (s.rng !== v) s.rng = v; const e = !!(h?.id && ctx.getObject(h.id)?.tags?.includes("enemy")); if (!!s.rngE !== e) s.rngE = e; } // range finder, 4 Hz, written only when it changes
  // the hangar card: 1 2 3 or a click picks the robot
  if (s.warOpen && s.frame) return; // the war table has the pad (scripts/war-input.js)
  if (xAtTable(ctx, input)) return; // X at the war table opens it (scripts/war-input.js), no weapon swap
  if (!s.frame && s.screen) return; // the start screen, menu or arena desk has the controls (scripts/front-menu.js)
  if (!s.frame) {
    const pf = input.pressed.pickFrame ? input.actionData?.pickFrame ?? {} : null; // a click opens the mech's schematic sheet; LAUNCH on it (or A again) sends it out (creator 2026-11-18)
    if (pf?.back) { s.sheet = null; return; }
    if (pf?.frame) { if (pf.go || s.sheet === pf.frame) { s.hangarPick = null; s.sheet = null; pick(ctx, s, pf.frame); } else { s.sheet = pf.frame; const n = Object.keys(PICKS).find((i) => PICKS[i] === pf.frame); if (n) s.hangarPick = Number(n); snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.5, 0.8); } return; }
    if (s.sheet && input.pressed.hangar) { s.sheet = null; return; }
    if (input.pressed.unlockScrap) { const k = input.actionData?.unlockScrap?.frame, L = UNL.locked?.[k];
      if (L && !s.pilotGift && !s.unlocked?.[k] && (s.scrap ?? 0) >= L.scrap) { s.scrap -= L.scrap; s.unlocked = { ...(s.unlocked ?? {}), [k]: true }; clog(ctx, `${FRAMES[k].name} UNLOCKED · -${L.scrap} scrap`, "#ffd84a", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-mech-boot-up-power-on.mp3", me(ctx), 0.9); }
      return; }
    if (input.pressed.shop) { const id = input.actionData?.shop?.id; if (id && (!s.pilotGift || id === "commander-tip-jar")) ctx.proposePurchase(ctx.self, id); return; }
    if (false && input.pressed.setPaint) { const d = input.actionData?.setPaint ?? {}, G = UNL.garage; if (!s.purchases?.[G.buy]) return;
      if (d.mode != null) { s.paintMode = !!d.mode; if (s.paintMode) s.paintKey ??= PICKS[s.hangarPick ?? 3]; return; }
      if (d.slot != null) s.paintSlot = Number(d.slot);
      if (d.reset && G.slots[d.frame]) { const all = { ...(s.paints ?? {}) }; delete all[d.frame]; s.paints = all; }
      if (d.color && G.slots[d.frame] && G.swatches.includes(d.color)) { const orig = G.slots[d.frame][s.paintSlot ?? 0]; if (orig) s.paints = { ...(s.paints ?? {}), [d.frame]: { ...(s.paints?.[d.frame] ?? {}), [orig]: d.color } }; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4, 1.3); }
      return; }
    // the hangar is a grid (creator 11-20): stick, WASD and the d-pad walk it like a grid, left/right inside a size row, up/down to the row above or below, same column
    const ROWS = [[1, 10, 2, 12, 14], [3, 4, 5, 8, 11, 13], [6, 7, 9]]; // Hiker stands beside the SKS Ace, its support unit (creator 2026-11-26)
    const jump = [5, 6, 7, 8, 9, 10].find((i) => input.pressed["w" + i]); // 5–0 still jump straight to a card; 1–4 share the d-pad, so they move
    if (jump && jump !== s.hangarPick) { s.hangarPick = jump; s.sheet = null; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); }
    const m = ctx.self.session.hangar ??= {};
    const mx = input.axes?.moveX ?? 0, mz = input.axes?.moveZ ?? 0, big = Math.max(Math.abs(mx), Math.abs(mz));
    let dir = null; // one direction a press: the stronger axis wins, so a slightly diagonal stick never hops two ways
    if (big > 0.55) dir = Math.abs(mx) >= Math.abs(mz) ? (mx > 0 ? "R" : "L") : (mz > 0 ? "U" : "D");
    let go = null;
    if (dir && dir !== m.dir) { go = dir; m.at = now + 380; } else if (dir && !s.sheet && now >= (m.at ?? 0)) { go = dir; m.at = now + 160; } // held: repeats after a beat; an open sheet holds still till a fresh push (creator 2026-11-26: picked Hiker, got Gate 3)
    if (big < 0.35) dir = null; m.dir = dir ?? (big >= 0.35 ? m.dir : null);
    if (input.pressed.w1) go = "U"; else if (input.pressed.w3) go = "D"; else if (input.pressed.w2) go = "R"; else if (input.pressed.w4) go = "L";
    if (input.pressed.nextWeapon || input.pressed.prevWeapon) { const OR = ORDER, at = OR.indexOf(s.hangarPick ?? 3); s.hangarPick = OR[((at < 0 ? 0 : at) + (input.pressed.nextWeapon ? 1 : -1) + OR.length) % OR.length]; s.sheet = null; m.col = null; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); }
    if (go) {
      const cur = s.hangarPick ?? 3, r = Math.max(0, ROWS.findIndex((row) => row.includes(cur))), c = Math.max(0, ROWS[r].indexOf(cur));
      let nr = r, nc = c;
      if (go === "L" || go === "R") { nc = (c + (go === "R" ? 1 : -1) + ROWS[r].length) % ROWS[r].length; m.col = nc; }
      else { const keep = m.col != null && ROWS[r][Math.min(m.col, ROWS[r].length - 1)] === cur ? m.col : c; nr = (r + (go === "U" ? -1 : 1) + ROWS.length) % ROWS.length; nc = Math.min(keep, ROWS[nr].length - 1); m.col = keep; } // the column you came from is kept, so up then down lands back where you were
      const next = ROWS[nr][nc];
      if (next !== cur || !s.hangarPick) { s.hangarPick = next; s.sheet = null; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); }
    }
    if (input.pressed.jump && !s.screen) { s.hangarPick ??= 3; const k = PICKS[s.hangarPick]; // A works on arrival: the card the hangar shows lit (Gate Hawk) is the pick (playtest 2026-11-27: A did nothing until the stick moved)
      if (s.sheet === k) { s.hangarPick = null; s.sheet = null; pick(ctx, s, k); } // A on the open sheet launches
      else { s.sheet = k; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.5, 0.8); } } // first A opens the schematic
    return;
  }
  // the pause menu is a highlight list (creator 11-19): stick / W-S / d-pad up-down move, A, space or click picks, B resumes
  if (s.menu && s.askQuit) return; // the leave-the-run question owns the pad (front-menu.js)
  if (s.menu && !s.askHangar) {
    if (s.screen === "manual" || ctx.now() - (s.manClosedAt ?? 0) < 800) return; // the field manual open over the pause, or the B that just closed it (creator #227480: exit only the way you came): its own pad (front-menu.js); B closes it back to this list
    const irl = ctx.self.place === "practice", IDS = irl ? [0, 5, 2, 3, 4, 11, 12, 10, 9, 8, 7, 6] : [0, 1, 2, 3, 4, 11, 12, 10, 9, 8, 7, 6]; // the IRL track's pause: resume, main menu, radio, options; no hangar (creator 2026-11-21)
    if (s.pauseIrl !== irl) s.pauseIrl = irl;
    if (!IDS.includes(s.pauseSel ?? 0)) s.pauseSel = 0;
    const ss = ctx.self.session, z = input.axes?.moveZ ?? 0, edge = z > 0.5 ? -1 : z < -0.5 ? 1 : 0;
    let mv = 0; if (edge && edge !== ss.pzEdge) mv = edge; ss.pzEdge = edge;
    if (input.pressed.w1) mv = -1; if (input.pressed.w3) mv = 1;
    const ad = input.actionData?.pauseGo;
    if (mv) { s.pauseSel = IDS[(IDS.indexOf(s.pauseSel ?? 0) + mv + IDS.length) % IDS.length]; snd(ctx, "cdn/moodboard-gothic-horror/sfx-menu-cursor-tick-typewriter.mp3", ctx.self.feetPosition, 0.5); }
    if (input.pressed.pauseGo && ad?.hover != null) { s.pauseSel = ad.hover; return; }
    const go = input.pressed.pauseGo && ad?.i != null ? ad.i : (input.pressed.jump || input.pressed.fire) ? (ctx.place.state?.arc?.phase === "contact" ? 0 : (s.pauseSel ?? 0)) : input.pressed.special ? 0 : null; // mid alien talk a pad press only resumes: it never picks the row the cursor sat on (creator 2026-12-09: "it opened me to field manual... I didn't even mean to")
    if (go == null) return;
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.5, 0.8);
    if (go === 11) { toggleWarm(ctx,br,ENEMIES); return; }
    if (go === 12) {
      s.pickupCases=!s.pickupCases;
      if(ctx.self.isLocal)dressDrops(ctx,s.pickupCases?ctx.query({tags:['pickup']}):[]);
      ctx.emit('playSound',{clip:'cdn/moodboard-gothic-horror/sfx-menu-cursor-tick-typewriter.mp3',volume:.38,pitch:s.pickupCases?1.2:.85},{audience:{player:ctx.self.id}});
      return;
    }
    if (go === 6) { const L = [0.8, 0.9, 1, 1.15, 1.3, 1.5], i = L.indexOf(s.uiSize ?? 1); s.uiSize = L[(i + 1) % L.length]; return; } // MENU & TEXT SIZE cycles (creator 2026-11-30)
    if (go === 8) { s.padTank = !s.padTank; return; } // TANK CONTROLS on every screen (creator 2026-12-08): left/right turns, keys, pad and phone alike
    if (go === 3) { s.musicCmd = ctx.now(); return; } // the radio row: theme-music.js reads it
    if (go === 10) { s.padMode=s.padMode==="pc"?"mobile":s.padMode==="mobile"?"auto":"pc"; s.padEdit=false; return; }
    if (go === 9) { cycleGlyphs(s); return; }
    if (go === 4) { ctx.emit("openSettings", { page: "keys" }); return; }
    if (go === 7) { s.manFrom = null; s.screen = "manual"; s.manSel = s.manSel ?? 0; s.manPage = 0; return; } // FIELD MANUAL · BESTIARY from any pause (creator #227470): the fight stays frozen behind it
    if (go === 5 && irl) { s.menu = false; ctx.place.timeScale = 1; s.pauseSel = 0; trackStart(ctx, s, now); return; } // RESET POSITION (creator 2026-11-21) // remap keys and pad in Spawn's own settings (creator 11-19)
    if (go === 1 && !irl) { s.askHangar = true; s.pauseSel = 0; return; }
    if (go === 2 && !irl) { s.askQuit = { at: now, sel: 0 }; return; } // TITLE SCREEN mid-run asks YES / NO first, NO lit (creator 2026-12-09: typed "how " and lost the run); front-menu.js answers it
    s.menu = false; if (irl) ctx.place.timeScale = 1; else unpause(ctx); s.pauseSel = 0;

    if (go === 2 && irl) { unplant(ctx, s); s.frame = null; s.arenaPlan = null; s.irlIntro = false; s.screen = "menu"; s.frontSel = FRONT.menu.findIndex((m) => m.id === "irl"); s.menuFrom = Math.round(now); } // straight to the main menu, IRL TEST TRACK highlighted
    else if (go === 2) { unplant(ctx, s); s.frame = null; s.arenaPlan = null; s.screen = "title"; s.frontSel = 0; s.menuFrom = Math.round(now); }
    return;
  }
  { const pz = ctx.self.place !== "practice" && !s.menu ? ctx.place.state?.pz : null; // someone else paused: CONTINUE FIGHTING? A / fire = yes, H / B = pause too (creator 2026-12-04)
    if (pz && s.frame && !s.dead && s.goGen !== pz.gen) {
      const ad = input.pressed.pauseGo ? input.actionData?.pauseGo : null;
      if ((ad && ad.cont) || input.pressed.jump || input.pressed.fire) { s.goGen = pz.gen; ctx.place.timeScale = 1; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.5, 1.1); return; }
      if ((ad && ad.pause) || input.pressed.hangar || input.pressed.special) { s.menu = true; s.pauseSel = 0; ctx.place.timeScale = 0; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4, 0.8); return; }
      return;
    } }
  // back mid-fight pauses and asks first (creator 11-19): A = yes; H / select again, B or the no button = back to the fight (creator 2026-11-26)
  if (input.pressed.special && !input.pressed.hangar && !s.menu && ctx.place.state?.arc?.phase === "contact") return; // B while an alien is talking is part of the talk, not a pause (creator 2026-12-09)
  if ((input.pressed.hangar || input.pressed.special) && (s.screen === "manual" || ctx.now() - (s.manClosedAt ?? -1e9) < 800)) return; // the H / B that closes the field manual only closes it: never the hangar prompt behind it (creator 2026-12-08: "exit back the way you came")
  if (s.askHangar && !s.menu) s.askHangar = false;
  if (s.askHangar) {
    const ad = input.pressed.hangar ? input.actionData?.hangar ?? {} : null;
    if (ad?.yes || input.pressed.jump) {
      s.askHangar = false; s.menu = false; unpause(ctx); unplant(ctx, s);
      if (ctx.self.place === "arcade") { s.downBay = null; s.dead = false; s.hangarFrom = s.frame; s.arcadePlan = true; }
      s.frame = null; return;
    }
    // select again, B or the NO button: back to the fight (creator 2026-11-26: a second select undoes it)
    if ((ad && !ad.yes) || input.pressed.special) { s.askHangar = false; s.menu = false; unpause(ctx); return; }
    return;
  }
  if (input.pressed.warTable && !s.dead && s.frame && ctx.self.place === "practice") { trackStart(ctx, s, now); return; } // T / R3: back to the start line (creator 2026-11-21)
  if ((input.pressed.hangar || input.pressed.special) && ctx.self.place === "arcade" && ctx.place.state?.arc?.phase === "credits") return; // the ending card owns H and B: they step back out of the manual or report, never open the hangar prompt under it (creator 2026-12-03: "the ship returns to menu", "no double buttons")
  if (input.pressed.hangar && !s.dead && ctx.self.place === "practice") { s.menu = true; s.pauseIrl = true; s.pauseSel = 0; ctx.place.timeScale = 0; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4, 0.8); return; } // on the IRL track H / select opens the pause list: no hangar there (creator 2026-11-21)
  const repairing = ctx.self.place === "arcade" && (now < (ctx.place.state.arc?.repair?.until ?? 0) || now < (s.downBay?.until ?? 0));
  if (input.pressed.hangar && (!s.dead || repairing)) {
    s.askHangar = true; s.askAt = now; s.menu = true; ctx.place.timeScale = 0; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4, 0.8); return;
  }
  if (now < (s.chimeHold ?? 0)) return;
  const c = init(s), was = s.weapon;
  if (!c) return; // no known frame this tick (a pilot mid-swap or leaving): nothing to fire
  const n = c.arms.length;
  if (s.weapon > n) s.weapon = n;
  for (let i = 1; i <= 6; i++) if (input.pressed["w" + i] && i <= n && (s.weapon !== i || s.armGate || s.ownSel)) { s.weapon = i; s.armGate = null; s.ownSel = false; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); }
  if (input.pressed.nextWeapon || input.pressed.prevWeapon) { // the wheel walks every box on the strip: Gate Robot's other modes ride it as 4 5 6
    const ring = [...c.arms.map((_, j) => j + 1), ...(c.F.modes && !s.dead ? [4, 5, 6].map((k) => c.F.slotOf?.[k] ?? k - 3).filter((g) => c.F.modes[g] && (g !== s.mode || c.M?.self)).map((g) => (g === s.mode ? "own" : "gate" + g)) : [])]; // a gate box is "gateN"; the mode's own box (its throw/cut) is "own"
    const at = ring.indexOf(s.armGate ? "gate" + s.armGate : s.ownSel ? "own" : s.weapon), next = ring[(at + (input.pressed.nextWeapon ? 1 : ring.length - 1)) % ring.length];
    if (next === "own") { s.ownSel = true; s.armGate = null; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); return; }
    if (typeof next === "string") { readyGate(ctx, s, c.F, +next.slice(4)); return; } // a gate box only readies; fire transforms (creator 2026-11-16)
    s.weapon = next; s.armGate = null; s.ownSel = false;
  }
  if (s.weapon !== was && (c.arms[was - 1]?.dock || c.arms[s.weapon - 1]?.dock)) { // the giant cannon docks on, or comes off
    const on = !!c.arms[s.weapon - 1]?.dock, D = c.arms[on ? s.weapon - 1 : was - 1];
    snd(ctx, D.dockSound ?? D.sound, me(ctx), 0.9, on ? 1 : 1.3);
    ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2 } });
    ctx.emit("damageNumber", { position: { ...me(ctx), y: me(ctx).y + 2.5 }, text: on ? "GIANT CANNON DOCKED" : "UNDOCKED", color: "#9fe8ff" }); clog(ctx, on ? "GIANT CANNON DOCKED" : "UNDOCKED", "#9fe8ff", ctx.self.id);
    if (on) ctx.emit("screenShake", { intensity: 0.4, duration: 0.3 }, { audience: { player: ctx.self.id } });
  }
  if (s.dead) return;
  { const J = c.F.jetBurst; // secret JET BURST: hold R / LB, or a gate key, and the three jets fly apart as a wing, all guns live; let go and they lock back (creator 2026-11-16)
    if (J && c.F.modes) {
      const gk = [4, 5, 6].find((i) => input.held["w" + i] && c.F.modes[i - 3]), hold = !!input.held.transform || !!gk;
      if (hold) gm.jetHold ??= now; else gm.jetHold = null;
      if (gk) gm.jetGate = gk - 3; else if (input.held.transform) gm.jetGate = null;
      if (!s.jets && hold && now - gm.jetHold >= J.holdMs) { if (s.en >= J.minEn) jetsOn(ctx, s, now); else if (now - (gm.jetDry ?? 0) > 2000) { gm.jetDry = now; clog(ctx, `JET BURST needs ${J.minEn} EN`, "#ff9a30", ctx.self.id); } }
      if (s.jets && !hold) { jetsOff(ctx, s, now, c.F, gm.jetGate); gm.jetGate = null; }
      if (s.jets) { const pk = [4, 5, 6].find((i) => input.pressed?.["w" + i] && c.F.modes[i - 3]), fk = (pk ? pk - 3 : null) ?? s.jetForm ?? gm.jetGate ?? s.mode; if (pk) gm.jetGate = pk - 3; if (fk !== s.jetForm && J.forms?.[fk]) { const first = s.jetForm == null; s.jetForm = fk; const FM = J.forms[fk]; clog(ctx, `JETS · ${FM.name} FORMATION · ${FM.head} jet leads${first ? "" : ""}`, "#6ad8ff", ctx.self.id); if (!first) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.5, 1.3); ctx.emit("damageNumber", { position: { ...me(ctx), y: me(ctx).y + 2.5 }, text: `${FM.name} FORMATION`, color: "#6ad8ff" }); } } } // JETS formations (creator 2026-12-06): 4 5 6 pick the lead jet while split
      if (!hold && !s.jets) gm.jetGate = null;
      if (s.jets) { if (input.held.fire && now >= (s.nextShotAt ?? 0)) jetVolley(ctx, s, J, input, now); return; }
    }
  }
  { const bl = !!(c.M?.self?.kind === "samuraiCut" && s.ownSel); if (!!s.blade !== bl) { s.blade = bl; s.bladeAt = Math.round(now); snd(ctx, bl ? "cdn/moodboard-realistic-gritty/sfx-katana-unsheathe-ring.mp3" : "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", me(ctx), 0.7); } } // the drill folds into the katana, and back
  if (c.M?.self?.kind === "samuraiCut") { // tap fire: one right-hand strike, swinging back and forth; held: the flurry (creator 2026-11-16)
    const gs = (ctx.self.session.gun ??= { t: 0 }), hf = !!(s.ownSel && input.held.fire), h = hf || !!(s.ownSel && input.held.melee);
    if (s.ownSel && input.pressed.fire) { gs.cutFrom = now; samuraiStrike(ctx, s, now); }
    if (s.ownSel && input.pressed.melee && !input.held.fire) gs.cutFrom = now; // melee tap is the kick (below); held, it turns into the multicut too (creator 2026-11-25)
    gs.cutHeld = h; if (!h) gs.cutFrom = null;
    if (hf || (s.ownSel && input.pressed.fire)) return;
  } else if (s.cutting) s.cutting = false;
  { const WG = c.arms?.[(s.weapon ?? 1) - 1]; // EMP V's hidden super: EM TORNADO out, a mech locked, dodge then melee inside the window (creator 2026-11-25: no new button)
    if (WG?.grand && input.pressed.melee && !s.dead && now - (s.dodgeAt ?? -1e9) < WG.grand.windowMs && s.torusLock && now < s.torusLock.until && s.en >= WG.grand.en) { grandDash(ctx, s, WG, now); return; } }
  if (c.F.modes && input.pressed["w" + (c.F.keyOf?.[s.mode] ?? s.mode + 3)] && c.M?.self && !s.ownSel) { s.ownSel = true; s.armGate = null; snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.4); return; } // the mode's own box is picked like any arm; fire uses it (creator 2026-11-16)
  if (c.M?.thunder && (s.ownSel || ctx.self.session.twFrom != null)) { const ry = getInputRay(ctx, input), dd = ry ? ry.direction : { x: 0, z: -1 }, ll = Math.hypot(dd.x, dd.z) || 1; thunderTick(ctx, s, c.M.thunder, input, { x: dd.x / ll, z: dd.z / ll }, now); if (input.held.fire || input.pressed.fire) return; } // Gate 3's 6: THUNDERWAVE, tap fire to cast, hold to upcast (creator 2026-11-23)
  if (s.ownSel && c.M?.self && input.pressed.fire) { const ry = getInputRay(ctx, input), ey = ry ? ry.origin : me(ctx), dd = ry ? ry.direction : { x: 0, z: -1 }, ll = Math.hypot(dd.x, dd.z) || 1; ctx.self.session.aim3 = { x: dd.x, y: dd.y ?? 0, z: dd.z }; selfAttack(ctx, s, c, { x: dd.x / ll, z: dd.z / ll }, ey, now); return; }
  if (c.F.modes) for (const i of [4, 5, 6]) { const g = c.F.slotOf?.[i] ?? i - 3; if (input.pressed["w" + i] && c.F.modes[g] && s.mode !== g) { readyGate(ctx, s, c.F, g); return; } } // GATOROBO: 5 tiger, 6 sabertooth (creator 2026-12-09), frames.yml slotOf // 4 5 6 = gate 1 2 3: readied, fire transforms
  if (c.F.mimic) { // MIMI: hold R / LB and the mimic winds up a grenade like the coin shot; let go and it throws (creator 2026-11-17)
    if (input.held.transform && s.mimicFrom == null && now >= (s.nextMimicAt ?? 0)) { s.mimicFrom = Math.round(now); snd(ctx, "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", me(ctx), 0.4, 1.6); }
    if (!input.held.transform && s.mimicFrom != null) mimicThrow(ctx, s, c.F.mimic, input, now);
  }
  // HIKER's one-hand mode is its own slot now, ONE HANDCANNON on 5 (creator 2026-11-26: "ONE HAND as a SEPARATE WEAPON SLOT")
  if (c.F.forms?.jet && !s.dead) { // SUN TITAN: hold DASH and it folds into the SUN JET (climb on jump, dive on descend); let go and it lands back in the form it left (creator 2026-11-26)
    const J = c.F.forms.jet, ss = ctx.self.session;
    if (input.held.dodge) {
      ss.dashHeld ??= now;
      if (s.form !== "jet" && now - ss.dashHeld >= (J.holdMs ?? 350)) { s.formPrev = s.form ?? null; s.weaponPrev = s.weapon; s.form = "jet"; s.weapon = 1; s.formAt = Math.round(now);
        ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2 } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.8);
        clog(ctx, "SUN JET · jump climbs, descend dives · let go of DASH to land", "#ffd84a", ctx.self.id, "sunjet"); }
    } else if ((ss.dashHeld != null || s.form === "jet") && !s.jetLatch) { // a jet picked on G / B stays a jet till G / B again
      ss.dashHeld = null;
      if (s.form === "jet") { s.form = s.formPrev ?? null; s.formPrev = null; s.weapon = s.weaponPrev ?? 1; s.formAt = Math.round(now); snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.6); clog(ctx, s.form ? `${c.F.forms[s.form].name} · landed` : "SUN TITAN · landed", "#ffd84a", ctx.self.id, "sunjet"); }
    }
  }
  if (ctx.self.session.swapHold) { if (input.held.fire || input.pressed.fire) return; ctx.self.session.swapHold = false; } // a mode change fires nothing until the trigger is let go (creator 2026-11-28)
  { const W = c.arms[(s.weapon ?? 1) - 1]; // SUN TITAN, getter style: slot 6 SUN JET CHANGE folds it into the jet; in the jet the hands' slot is ROBOT CHANGE (creator 2026-11-26)
    if (W?.kind === "formSwap" && c.F.forms && !s.dead) {
      if (input.pressed.fire && now >= (s.nextTransformAt ?? 0)) {
        const to = W.to ?? null; s.formPrev = s.form; s.form = to; s.jetLatch = false; s.formAt = Math.round(now); s.nextTransformAt = now + 700;
        s.weapon = 1; // javelin up either way
        ctx.self.session.swapHold = true; // the change press fires nothing: the new slot waits for the trigger to come up (creator 2026-11-28)
        ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2.5 } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.85);
        ctx.emit("screenShake", { intensity: 0.25, duration: 0.25 }, { audience: { player: ctx.self.id } });
        clog(ctx, to ? `${c.F.forms[to].name} · ${W.back ?? "ROBOT CHANGE"} on 3 to stand back up` : `${c.F.name} · robot form`, "#ffd84a", ctx.self.id, "sunjet");
      }
      if (input.pressed.fire || input.held.fire) return; // the change button fires nothing else
    } }
  if (input.pressed.special && !c.special && !s.dead && (s.frame === "junk" || c.F.forms) && now >= (s.nextTransformAt ?? 0)) { // the spare face button, G / B (creator 2026-11-28): JunkDog flips SPACE MODE, Sun Titan cycles robot → tank → jet
    s.nextTransformAt = now + 600; ctx.self.session.swapHold = true;
    if (s.frame === "junk") { s.spaceMode = !s.spaceMode; junkPods(ctx, s.spaceMode);
      snd(ctx, s.spaceMode ? "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3" : "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.7);
      clog(ctx, s.spaceMode ? "JUNKDOG · SPACE MODE · D4 thrusters out · jump climbs, descend dives · G / B to fold" : "JUNKDOG · ground mode · heel rollers", "#7fd0ff", ctx.self.id, "junkspace");
    } else { const order = [null, ...Object.keys(c.F.forms)], nx = order[(order.indexOf(s.form ?? null) + 1) % order.length];
      s.formPrev = null; s.form = nx; s.jetLatch = nx === "jet"; s.weapon = 1; s.formAt = Math.round(now); ctx.self.session.dashHeld = null;
      ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2 } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.8);
      clog(ctx, nx ? `${c.F.forms[nx].name} · G / B to change again` : "SUN TITAN · robot form", "#ffd84a", ctx.self.id, "sunjet"); }
    return; }
  { const air = s.frame === "mimi" && !ctx.self.grounded && !s.dead; if (air !== !!ctx.self.session.mimiPods) { ctx.self.session.mimiPods = air; junkPods(ctx, air); } } // MIMI (creator 2026-11-30): JunkDog's D4 ball thrusters out whenever she leaves the ground, folded on landing
  if (s.frame !== "junk" && s.spaceMode) { s.spaceMode = false; junkPods(ctx, false); } // a hangar swap leaves the pods behind
  if (input.pressed.transform && c.F.forms && !s.dead && now >= (s.nextTransformAt ?? 0)) { // SUN TITAN: R / LB robot ↔ tank; the jet is held DASH (creator 2026-11-26)
    const order = [null, ...Object.keys(c.F.forms).filter((k) => !c.F.forms[k].hold)], nx = order[(order.indexOf(s.form ?? null) + 1) % order.length];
    s.form = nx; s.jetLatch = false; s.formAt = Math.round(now); s.nextTransformAt = now + 700;
    ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 2 } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.8);
    clog(ctx, nx ? `${c.F.forms[nx].name} · R / LB to change again` : "SUN TITAN · robot form", "#ffd84a", ctx.self.id);
    return; }
  if (input.pressed.transform && c.F.modes && !c.F.split && c.M?.guard?.button !== "transform" && (s.ownSel || c.arms[s.weapon - 1]?.guard?.button !== "transform") && now >= (s.nextTransformAt ?? 0)) // Gate Robot's R / LB is its jet split now (creator 2026-11-16)
    { s.nextTransformAt = now + 900; transform(ctx, s, now, c.F); return; }
  let ray = getInputRay(ctx, input);
  const eye = ray ? ray.origin : me(ctx);
  const yaw = ctx.self.camera?.rotation?.yaw ?? 0;
  let dir0 = ray ? ray.direction : { x: -Math.sin(yaw * Math.PI / 180), y: 0, z: -Math.cos(yaw * Math.PI / 180) };
  if ((input.pressed.fire || input.held.fire) && s.storyMul && ctx.place.state?.arcStory) dir0 = hitAssist(ctx, s, eye, dir0, now); // story HIT (creator 2026-11-28)
  if (ray && dir0 !== ray.direction) ray = { ...ray, direction: dir0 }; // the bent shot is the one every cast below fires
  const fl = Math.hypot(dir0.x, dir0.z) || 1, f = { x: dir0.x / fl, z: dir0.z / fl };
  ctx.self.session.aim3 = { x: dir0.x, y: dir0.y ?? 0, z: dir0.z };
  const armM = !s.ownSel ? c.arms[s.weapon - 1]?.melee : null; const gripM = !!c.melee?.grip && !(armM && armM.grip === false) && !s.armGate && (!halbInHand(ctx, s, c) || !!ctx.self.session.grip); if (gripM) gripTick(ctx, s, c.melee, input, f, eye, now); // Gate 3's melee is the held halberd grapple (creator 2026-11-23)
  const mp = !gripM && (input.pressed.melee || (s.frame === "hiker" && (input.pressed.special || input.pressed.transform))); // HIKER: B and LB swing the heat axe too (creator 2026-11-29)
  if (s.frame === "gate" && s.mode === 2 && (input.held.fire || input.held.melee) && /DRILL/.test(current(s)?.arms?.[(s.weapon ?? 1) - 1]?.name ?? "") && now - (s.drillAt ?? 0) > 400) s.drillAt = now; // drilling: the spinning drill turns shots aside like the beetle's shell (creator 2026-11-19) // the look ray, pitch included: thrown things fly along the crosshair (creator 2026-11-19)
  if (s.ownSel) { if (mp && now >= (s.nextSwingAt ?? 0) && !emptyGrab(ctx, s, c, f, eye, now)) swing(ctx, s, c, f, eye, now); if (input.pressed.special && now >= (s.nextSpecialAt ?? 0)) special(ctx, s, c, f, eye, now); return; } // own box held: fire is its throw/cut, guns stay quiet
  if (s.armGate) { if (input.pressed.fire && now >= (s.nextTransformAt ?? 0)) { s.nextTransformAt = now + 600; transform(ctx, s, now, c.F, s.armGate); ctx.self.session.fireHeldFromGate = true; } else { if (input.pressed.melee && now >= (s.nextSwingAt ?? 0)) swing(ctx, s, c, f, eye, now); } return; } // a readied gate holds the guns: fire is the change
  const GD = (!s.ownSel ? c.arms[s.weapon - 1]?.guard : null) ?? c.M?.guard ?? c.F.guard, GB = GD?.button ?? "melee"; if (GD) guardInput(ctx, s, GD, input, now, eye, GB); // BEETLEBIRDMAN: RB is HALO GUARD, never a swing (creator 2026-11-18); GATOROBO's tiger raises it on R / LB and keeps her claws (creator 2026-12-04)
  if (GD && GB === "melee") {}
  else if (mp && now >= (s.nextSwingAt ?? 0) && emptyGrab(ctx, s, c, f, eye, now)) return;
  else if (mp && now >= (s.nextSwingAt ?? 0)) swing(ctx, s, c, f, eye, now);
  if (input.pressed.special && now >= (s.nextSpecialAt ?? 0)) special(ctx, s, c, f, eye, now);
  const hs = ctx.self.session;
  if (hs.fireHeldFromGate) { if (input.held.fire) return; hs.fireHeldFromGate = false; } // the press that changed gate isn't also a shot: let go first
  const W = c.arms[s.weapon - 1];
  { const on = !!(W?.scope && !s.dead && !s.menu && (input.held?.special || input.held?.dodge)); if (on !== !!s.scope) { s.scope = on; if (on) snd(ctx, "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", ctx.self.feetPosition, 0.45, 1.4); } } // QUICKSCOPE held on special or dash, gone on release (creator 2026-12-09)
  if (W?.kind === "crystal") { if (input.pressed.fire && now >= (s.nextSpecialAt ?? 0)) special(ctx, s, c, f, eye, now); return; } // mimi plants or calls home her crystal
  if (!input.held.fire || !W?.eyes) hs.rayFrom = null; else hs.rayFrom ??= now;
  if (W?.kind === "coin" || W?.draw) { // the GIANT BOW draws like the coin shot: hold to pull, let go to loose, full draw pierces four (creator 2026-11-19)
    const AK = W.draw ? "arrows" : "coins", isBow = !!W.draw;
    if (input.held.fire && (s[AK] ?? 0) > 0 && now >= (s.nextShotAt ?? 0)) { if (s.coinFrom == null) { s.coinFrom = now; snd(ctx, isBow ? "cdn/moodboard-realistic-gritty/sfx-giant-bow-creaking-draw.mp3" : "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", me(ctx), 0.4, isBow ? 1 : 1.4); } }
    else if (input.held.fire && (s[AK] ?? 0) <= 0 && input.pressed.fire) { clog(ctx, isBow ? "QUIVER EMPTY · find an ammo crate" : "COIN BELT EMPTY · find an ammo crate", "#ff9a30", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.5); }
    if (!input.held.fire && s.coinFrom != null) {
      const k = Math.min(1, (now - s.coinFrom) / W.chargeMs); s.coinFrom = null;
      let ray = getInputRay(ctx, input); if (!ray) return; if (s.storyMul && ctx.place.state?.arcStory) ray = { ...ray, direction: hitAssist(ctx, s, ray.origin, ray.direction, now) }; // story HIT on the release
      s[AK] -= 1; s.firedAt = now; s.shot = (s.shot ?? 0) + 1; s.nextShotAt = now + W.rateMs;
      const heavy = !isBow && s.frame === "gate" && now < (s.heavyUntil ?? 0), cq = Math.max(1, Math.floor(k * 4 + 1e-6)), dmg = Math.round(W.damage * cq * (heavy ? PLAYER.coinWeight.dmgMul : 1)), o = ray.origin, dir = ray.direction, ign = [ctx.self.id], struck = [];
      let end = null;
      for (let i = 0; i < (k >= 1 ? 4 : 1); i++) {
        const hit = raycast(ctx, o, dir, { distance: W.range, ignoreEntities: ign }); if (!hit) break;
        const t = hit.id ? ctx.getObject(hit.id) : null;
        ctx.emit("fx", { position: hit.position, script: SPARKS, params: isBow ? { r: 2.4, g: 2.4, b: 2.6 } : { r: 4, g: 3.4, b: .8 } });
        if (t && t.tags?.includes("enemy") && !t.state.dead) { hurt(ctx, ctx.self.id, t.id, dmg, hit.position, false, `${isBow ? W.name : "COIN SHOT"}[q${cq}]`); struck.push(t.id); ign.push(t.id); end = hit.position; } else { if (hit.id) strikeBit(ctx, hit.id, dmg, hit.position, ctx.self); end = hit.position; break; }
      }
      end ??= { x: o.x + dir.x * W.range, y: o.y + dir.y * W.range, z: o.z + dir.z * W.range };
      if (!isBow && s.frame === "gate") coinRecoil(ctx, s, k, dir, struck, heavy, now);
      const from = { x: o.x + dir.x * 1.2, y: o.y - 0.4, z: o.z + dir.z * 1.2 };
      beam(ctx, from, end, { color: isBow ? (W.color ?? "#e8f0ff") : "#ffd84a", width: (isBow ? 0.12 : 0.05) + k * 0.3, life: 0.08 + k * 0.15 });
      snd(ctx, W.sound, o, 0.7 + k * 0.3, 1.3 - k * 0.5);
      ctx.emit("cameraPunch", { direction: { x: 0, y: 0.3, z: -1 }, intensity: 0.2 + k * 1.2 }, { audience: { player: ctx.self.id } });
      if (k >= 1) { ctx.emit("shockwave", { position: end, speed: 25, thickness: 1.5, intensity: 0.5 }); ctx.emit("damageNumber", { position: { ...end, y: end.y + 2 }, text: isBow ? "FULL DRAW!" : "MAX COIN SHOT!", color: isBow ? "#e8f0ff" : "#ffd84a" }); }
      if (struck.length) ctx.emit("hitstop", { duration: 0.02 + k * 0.05 }, { audience: { player: ctx.self.id } });
    }
    return;
  }
  if (false) {
    if (input.held.fire && (s.coins ?? 0) > 0 && now >= (s.nextShotAt ?? 0)) { if (s.coinFrom == null) { s.coinFrom = now; snd(ctx, "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", me(ctx), 0.4, 1.4); } }
    else if (input.held.fire && (s.coins ?? 0) <= 0 && input.pressed.fire) { clog(ctx, "COIN BELT EMPTY · find an ammo crate", "#ff9a30", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.5); }
    if (!input.held.fire && s.coinFrom != null) {
      const k = Math.min(1, (now - s.coinFrom) / W.chargeMs); s.coinFrom = null;
      let ray = getInputRay(ctx, input); if (!ray) return; if (s.storyMul && ctx.place.state?.arcStory) ray = { ...ray, direction: hitAssist(ctx, s, ray.origin, ray.direction, now) }; // story HIT on the release
      s.coins -= 1; s.firedAt = now; s.shot = (s.shot ?? 0) + 1; s.nextShotAt = now + W.rateMs;
      const dmg = Math.round(W.damage * (1 + k * (W.chargeMult - 1))), o = ray.origin, dir = ray.direction, ign = [ctx.self.id], struck = [];
      let end = null;
      for (let i = 0; i < (k >= 1 ? 4 : 1); i++) { // a full charge punches through up to four
        const hit = raycast(ctx, o, dir, { distance: W.range, ignoreEntities: ign }); if (!hit) break;
        const t = hit.id ? ctx.getObject(hit.id) : null;
        burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 4, g: 3.4, b: .8 } });
        if (t && t.tags?.includes("enemy") && !t.state.dead) { hurt(ctx, ctx.self.id, t.id, dmg, hit.position); struck.push(t.id); ign.push(t.id); end = hit.position; } else { if (hit.id) strikeBit(ctx, hit.id, dmg, hit.position, ctx.self); end = hit.position; break; }
      }
      end ??= { x: o.x + dir.x * W.range, y: o.y + dir.y * W.range, z: o.z + dir.z * W.range };
      const from = { x: o.x + dir.x * 1.2, y: o.y - 0.4, z: o.z + dir.z * 1.2 };
      beam(ctx, from, end, { color: "#ffd84a", width: 0.05 + k * 0.3, life: 0.08 + k * 0.15 });
      snd(ctx, W.sound, o, 0.7 + k * 0.3, 1.3 - k * 0.5);
      ctx.emit("cameraPunch", { direction: { x: 0, y: 0.3, z: -1 }, intensity: 0.2 + k * 1.2 }, { audience: { player: ctx.self.id } });
      if (k >= 1) { ctx.emit("shockwave", { position: end, speed: 25, thickness: 1.5, intensity: 0.5 }); ctx.emit("damageNumber", { position: { ...end, y: end.y + 2 }, text: "MAX COIN SHOT!", color: "#ffd84a" }); }
      if (struck.length) ctx.emit("hitstop", { duration: 0.02 + k * 0.05 }, { audience: { player: ctx.self.id } });
    }
    return;
  }
  if (ctx.self.session.gun?.galeId && W?.storm && W?.hold) return; // the held tornado is the attack now: no more cones under it (creator 2026-11-23)
  if (s.frame === "hiker" && W?.kind === "cone" && c.melee?.shotDelayMs && now < (s.swingAt ?? -1e9) + c.melee.shotDelayMs) return; // the heat axe is out: shotgun and launcher wait a beat after a swing (creator 2026-11-26)
  if (W?.kind === "loot") { if (input.held.fire && now >= (s.nextShotAt ?? 0) && ray) lootFire(ctx, s, W, ray, f, input.pressed.fire, now); return; } // the mimic's stolen weapon (creator 2026-11-17)
  if (W?.kind === "drones") { if (input.pressed.fire) launchMinis(ctx, s, W, now); return; } // three mini mechs fly out (creator 2026-11-17)
  if (W?.kind === "absorb" || W?.kind === "tigerCannon" || W?.kind === "elementBeam" || W?.kind === "goldenRush") { if (input.pressed.fire && now >= (s.nextShotAt ?? 0) && gatoArt(ctx, s, c, W, f, eye, now)) { s.nextShotAt = now + (W.rateMs ?? 1000); s.firedAt = now; } return; } // GATOROBO's arts on the strip (creator 2026-12-04)
  if (W?.kind === "tunnel") { if (input.pressed.fire && now >= (s.nextShotAt ?? 0)) tunnel(ctx, s, W, f, eye, now); return; }
  if (W?.kind === "halberdThrow") { if (input.pressed.fire) { s.firedAt = now; selfAttack(ctx, s, c, f, eye, now, W); } return; } // Gate 3: fire throws the halberd (creator 2026-11-23)
  if (W?.kind === "grapple") { if (input.pressed.fire && now >= (s.nextShotAt ?? 0) && s.en >= W.en) { s.nextShotAt = now + W.rateMs; s.en -= W.en; s.firedAt = now; grapple(ctx, s, W, f, eye, now); } return; }
  if (s.yoyoOrbit && !W?.yoyo) s.yoyoOrbit = false; // swapped off the yoyos: the orbit reels in
  let thrownPair;
  if (W?.yoyo) { // EMP V: tap = left, right, giga; hold = both yoyos orbit the mech at random (creator 2026-11-18)

    if (input.pressed.fire) hs.yoyoPress = now;
    const holding = !!(input.held.fire && hs.yoyoPress != null && now - hs.yoyoPress > (W.holdMs ?? 380) && !s.dead);
    if(input.pressed.fire || (holding && !s.yoyoOrbit)) thrownPair=ctx.query({tags:["fist"],radius:400}).filter(x=>x.state.ownerId===ctx.self.id);
    if (holding !== !!s.yoyoOrbit) {
      s.yoyoOrbit = holding;
      if (holding) {
        for (const x of thrownPair) if (x.state.hand !== 2) ctx.destroy(x.id); // the thrown pair snaps home and goes into orbit
        for (const h of [-1, 1]) yoyoOrbit(ctx, s, W, h, now);
        snd(ctx, "cdn/moodboard-scifi-neon/sfx-electric-yoyo-spin-whir.mp3", me(ctx), 0.8, 0.8);
        clog(ctx, "EM YOYO ORBIT · let go to reel them in", "#5fe8ff", ctx.self.id, "yorb");
      }
    }
    if (!input.held.fire) hs.yoyoPress = null;
    if (!input.pressed.fire) return; // a held press is the orbit, never a stream of throws
    if (thrownPair.some((x) => x.state.hand === 2)) { if (now - (s.dryLogAt ?? 0) > 1500) { s.dryLogAt = now; clog(ctx, "GIGA YOYO IS OUT · wait for it to come home", "#5fe8ff", ctx.self.id); } return; } // both hands are in the giga: nothing to throw till it's back (creator 2026-11-18)
  }
  if (W?.kind === "torusDrill") { if (input.pressed.fire && now >= (s.nextShotAt ?? 0)) torusDrill(ctx, s, W, f, eye, now); return; } // EM TORUS first, DRIVER-DRILL only on a locked mech (creator 2026-11-18)
  const charge = W?.eyes && hs.rayFrom != null ? Math.min(1, (now - hs.rayFrom) / (W.chargeMs ?? 2500)) : 0;
  if (!W || !input.held.fire || now < (s.nextShotAt ?? 0)) return;
  s.nextShotAt = now + W.rateMs; // ONE HANDCANNON's half rate lives in its own row (creator 2026-11-26)
  if (W.en > 0 && s.en < W.en) { if (W.dry && dryVolley(ctx, s, W, ray, now)) return; snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 400; return; }
  if (W.rounds && (s.rounds ?? 0) <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, `${W.name} DRY · find an ammo crate`, "#ff9a30", ctx.self.id); } snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 500; return; }
  if (W.halberd && halberdOut(ctx)) { if (now - (s.dryLogAt ?? 0) > 2000) { s.dryLogAt = now; clog(ctx, "HALBERD IS FLYING · wait for it, or 6 for missiles", "#ffd84a", ctx.self.id); } s.nextShotAt = now + 300; return; }
  if (W.arrows && (s.arrows ?? 0) <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, "QUIVER EMPTY · find an ammo crate", "#ff9a30", ctx.self.id); } snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 500; return; }
  if (W.mag && (s.mags?.[W.mag.key] ?? W.mag.size) <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, `${W.name} DRY · find an ammo crate`, "#ff9a30", ctx.self.id); } snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 400; return; } // GATOROBO: each mode's gold gun keeps its own magazine (creator 2026-12-09)
  if (W.shells && (s.shells ?? 0) <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, `${W.name} EMPTY · find an ammo crate`, "#ff9a30", ctx.self.id); } snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 500; return; }
  if (W.kind === "horn" && s.skewer) { s.firedAt = now; flickSkewer(ctx, s, W, f, eye, now); return; } // something's on the horn: this press flicks it off
  if (W.kind === "horn") { s.firedAt = now; s.shot = (s.shot ?? 0) + 1; strike(ctx, s, W, f, eye, now, W.lunge); return; } // PLASMA HORN on its own slot: the H at the crosshair leads the lunge (creator 2026-11-18)
  if (W.kind === "punch") { // SCRAP KNUCKLE: a fired piston jab, its own charges (creator 2026-11-18)
    if ((s.knuckles ?? 0) <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, `${W.name} SPENT · find an ammo crate`, "#ff9a30", ctx.self.id); } snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", ctx.self.feetPosition, 0.5); s.nextShotAt = now + 500; return; }
    s.knuckles -= 1; s.punchAt = now;
    snd(ctx, W.sound, eye, 0.9, 1.15);
    strike(ctx, s, W, f, eye, now, W.lunge);
    return;
  }
  if (!ray) return;
  if (W.rounds) s.rounds = Math.max(0, s.rounds - (W.perShot ?? 1)); // perShot: rounds one pull spends (Lion's twin uzis: 5 a gun)
  if (W.mag) s.mags = { ...(s.mags ?? {}), [W.mag.key]: Math.max(0, (s.mags?.[W.mag.key] ?? W.mag.size) - (W.perShot ?? 1)) };
  if (W.shells) s.shells -= 1;
  if (W.wish && (s.shells ?? 0) <= 0 && c.F.wishRave) { const R = c.F.wishRave; s.wishRave = { from: now + R.darkMs, until: now + R.darkMs + R.ms }; clog(ctx, "THE THIRD WISH IS SPENT · the djinn goes dark…", "#c79bff", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-power-down-whine.mp3", ctx.self.feetPosition, 0.9); } // THE THIRD WISH (creator 2026-12-08)
  if (W.arrows) s.arrows -= 1;
  let hand = 0;
  if (W.kind === "fist") { // one fist per hand: fire the free one, none free = wait for one home
    const out = (thrownPair ?? ctx.query({ tags: ["fist"], radius: 400 }).filter((f) => f.state.ownerId === ctx.self.id)).map((f) => f.state.hand);
    if (W.yoyo) { // left, right, then the two join into one big piercing yoyo (creator 2026-11-18)
      if (now - (hs.yoyoAt ?? 0) > 3000) hs.yoyoStep = 0;
      if ((hs.yoyoStep ?? 0) === 2) { for (const f of thrownPair) { ctx.emit("fx", { position: f.feetPosition, script: SPARKS, params: { r: 1, g: 3.5, b: 5 } }); ctx.destroy(f.id); } hand = 2; } // the two snap back and join at once, no wait (creator 2026-11-18)
      else { hand = hs.yoyoStep === 1 ? 1 : -1; if (out.includes(hand)) { s.nextShotAt = now + 80; return; } }
      hs.yoyoStep = ((hs.yoyoStep ?? 0) + 1) % 3; hs.yoyoAt = now;
    } else {
    hand = [1, -1].find((h) => !out.includes(h));
    if (!hand) { if (W.dry && dryVolley(ctx, s, W, ray, now)) return; s.nextShotAt = now + 80; return; }
    }
  }
  if (W.akimbo) hand = W.oneHand ? 1 : (s.shot ?? 0) % 2 ? -1 : 1; // HIKER ATLANTA's handcannons: right, left, right; one-hand mode, the right alone (creator 2026-11-26: "right shot left shot")
  s.en -= W.en; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  let dir = ray.direction;
  if (W.spread) { dir = { x: dir.x + (ctx.random() - 0.5) * W.spread, y: dir.y + (ctx.random() - 0.5) * W.spread, z: dir.z + (ctx.random() - 0.5) * W.spread }; const l = Math.hypot(dir.x, dir.y, dir.z); dir = { x: dir.x / l, y: dir.y / l, z: dir.z / l }; }
  const o = ray.origin;
  const right = { x: -dir.z, z: dir.x }, rl = Math.hypot(right.x, right.z) || 1;
  const side = hand || 1;
  const muzzle = { x: o.x + dir.x * 1.2 + (right.x / rl) * 0.35 * side, y: o.y + dir.y * 1.2 - 0.35, z: o.z + dir.z * 1.2 + (right.z / rl) * 0.35 * side };
  if (W.akimbo) { const sx = 0.18 * side; Object.assign(muzzle, { x: o.x + dir.x * 1.2 + (right.x / rl) * sx, y: o.y + dir.y * 1.2 - 0.17, z: o.z + dir.z * 1.2 + (right.z / rl) * sx }); } // the handcannons' drawn muzzles (creator 2026-11-26)
  if (W.muzzle) { const mx = W.muzzle.x ?? 0, my = W.muzzle.y ?? -0.35; Object.assign(muzzle, { x: o.x + dir.x * 1.2 + (right.x / rl) * mx, y: o.y + dir.y * 1.2 + my, z: o.z + dir.z * 1.2 + (right.z / rl) * mx }); } // a gun drawn dead centre: its rounds leave the drawn barrel (creator 11-29: junkdog's MG)
  if (W.head) { const alt = s.shot % 2 ? 1 : -1; Object.assign(muzzle, { x: o.x + dir.x * 1.0 + (right.x / rl) * 0.28 * alt, y: o.y + dir.y * 1.0 + 0.55, z: o.z + dir.z * 1.0 + (right.z / rl) * 0.28 * alt }); } // tiny twin vulcans on top of the head
  // converge (creator 2026-12-06: "my shots are going down and to the right"): a flying round leaves the barrel low and right, so it aims from there at what the crosshair is on, not parallel to the look
  const aimHit = (W.kind === "arrow" || W.kind === "projectile") ? raycast(ctx, o, dir, { distance: W.range ?? 160, ignoreEntities: [ctx.self.id] }) : null;
  const aimPt = aimHit ? aimHit.position : { x: o.x + dir.x * (W.range ?? 160), y: o.y + dir.y * (W.range ?? 160), z: o.z + dir.z * (W.range ?? 160) };
  const shotDir = (from) => { const vx = aimPt.x - from.x, vy = aimPt.y - from.y, vz = aimPt.z - from.z, l = Math.hypot(vx, vy, vz); return l > 2 ? { x: vx / l, y: vy / l, z: vz / l } : dir; };
  if (!W.eyes) snd(ctx, W.sound, o, 0.8, 0.95 + ctx.random() * 0.1);
  else if (now >= (hs.rayHumAt ?? 0)) { hs.rayHumAt = now + 230; snd(ctx, W.sound, o, 0.55 + charge * 0.35, 0.85 + charge * 0.45); } // a steady hum, rising as it builds
  ctx.emit("cameraPunch", { direction: { x: 0, y: 0.3, z: -1 }, intensity: W.kick }, { audience: { player: ctx.self.id } });
  if (W.kind === "fist" && W.yoyo && hand === 2) { // the joined yoyo: straight out, through everything, back home
    const disc = (y, col) => ({ feetPosition: { x: 0, y, z: 0 }, primitive: { kind: "cylinder", radiusTop: 1.1, radiusBottom: 1.1, height: 0.35 }, material: { color: col, metalness: 0.8, roughness: 0.3 } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-clamp-lock-clunk.mp3", o, 0.8, 0.8);
    ctx.emit("cameraPunch", { direction: { x: 0, y: 0.2, z: -1 }, intensity: 1.2 }, { audience: { player: ctx.self.id } });
    ctx.spawn({ tags: ["fist"], lifetime: 9, physics: "none", feetPosition: { x: o.x + dir.x * 2, y: o.y + dir.y * 2 - 0.5, z: o.z + dir.z * 2 }, rotation: rotationFromDirection(dir), scale: 1.6,
      children: [{ rotation: { roll: 90 }, children: [disc(-0.35, "#e8ecf4"), disc(0.05, "#1c2a6a"),
        { feetPosition: { x: 0, y: 0.4, z: 0 }, primitive: { kind: "torus", radius: 1, tube: 0.1 }, rotation: { pitch: 90 }, material: { color: "#5fe8ff", emissive: "#5fe8ff", emissiveIntensity: 5 } },
        { feetPosition: { x: 0, y: -0.35, z: 0 }, primitive: { kind: "torus", radius: 1, tube: 0.1 }, rotation: { pitch: 90 }, material: { color: "#5fe8ff", emissive: "#5fe8ff", emissiveIntensity: 5 } }] }],
      light: { kind: "point", color: "#5fe8ff", intensity: 3, distance: 12 },
      behavior: "scripts/rocket-fist.js", state: { name: "EM GIGA YOYO", dir, ownerId: ctx.self.id, hand: 2, damage: Math.round(W.damage * 2.5), range: W.range * 1.4, speed: W.speed * 1.1, born: now, spin: 1440 } });
    return;
  }
  if (W.kind === "fist" && W.yoyo) { // EMP V: loop round the hand, sweep low, uppercut into the enemy (creator 2026-11-18)
    const fl = Math.hypot(dir.x, dir.z) || 1, fwd = { x: dir.x / fl, z: dir.z / fl };
    let target = null, best = W.range;
    for (const e of ctx.query({ tags: ["enemy"], radius: W.range, center: o })) {
      if (e.state.dead) continue;
      const dx = e.feetPosition.x - o.x, dz = e.feetPosition.z - o.z, dd = Math.hypot(dx, dz) || 1;
      if ((dx * fwd.x + dz * fwd.z) / dd > 0.82 && dd < best) { best = dd; target = e.id; }
    }
    const aimEnd = { x: o.x + dir.x * W.range * 0.7, y: o.y + dir.y * W.range * 0.7, z: o.z + dir.z * W.range * 0.7 };
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-electric-yoyo-spin-whir.mp3", o, 0.7, 1);
    ctx.spawn({ tags: ["fist"], lifetime: 7, physics: "none", feetPosition: muzzle, scale: 1.4,
      primitive: { kind: "cylinder", radiusTop: 0.55, radiusBottom: 0.55, height: 0.22 }, rotation: { pitch: 90 }, material: { color: "#e8ecf4", metalness: 0.8, roughness: 0.3 },
      children: [{ feetPosition: { x: 0, y: -0.2, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.6, radiusBottom: 0.6, height: 0.18 }, material: { color: "#1c2a6a", metalness: 0.7, roughness: 0.35 } },
        { feetPosition: { x: 0, y: 0.1, z: 0 }, primitive: { kind: "torus", radius: 0.5, tube: 0.06 }, rotation: { pitch: 90 }, material: { color: "#5fe8ff", emissive: "#5fe8ff", emissiveIntensity: 4 } },
        { feetPosition: { x: 0, y: -0.25, z: 0 }, primitive: { kind: "torus", radius: 0.5, tube: 0.06 }, rotation: { pitch: 90 }, material: { color: "#5fe8ff", emissive: "#5fe8ff", emissiveIntensity: 4 } }],
      behavior: "scripts/em-yoyo.js", state: { name: W.name, fwd, ownerId: ctx.self.id, hand, damage: W.damage, range: W.range, speed: W.speed, born: now, targetId: target, aimEnd } });
    return;
  }
  if (W.kind === "fist") {
    ctx.spawn({ tags: ["fist"], lifetime: 9, physics: "none", feetPosition: muzzle, rotation: rotationFromDirection(dir),
      primitive: { kind: "box", width: 0.8, height: 0.8, depth: 1.1 }, material: { color: "#14141c", metalness: 0.9, roughness: 0.3 },
      children: [{ feetPosition: { x: 0, y: 0.15, z: -0.45 }, primitive: { kind: "box", width: 0.86, height: 0.3, depth: 0.3 }, material: { color: "#d8a83a", metalness: 1, roughness: 0.25 } },
        { feetPosition: { x: 0, y: 0, z: 0.55 }, primitive: { kind: "cylinder", radiusTop: 0.3, radiusBottom: 0.3, height: 0.2 }, rotation: { pitch: 90 }, material: { color: "#ffb040", emissive: "#ff8a20", emissiveIntensity: 4 } }],
      behavior: "scripts/rocket-fist.js", state: { name: W.name, dir, ownerId: ctx.self.id, hand, damage: W.damage, range: W.range, speed: W.speed, born: now } });
    return;
  }
  if (W.kind === "projectile") {
    if (W.recover && ctx.self.place === "practice") { s.en += W.en ?? 0; clog(ctx, "DRILL ARM LOCKED DURING TEST RUN", "#ff8a5a", ctx.self.id, "drlock"); quietEmit(ctx, "playSound", { clip: "cdn/moodboard-scifi-neon/sfx-error-buzz-denied.mp3", position: ctx.self.feetPosition, volume: 0.5 }, { audience: { player: ctx.self.id } }); return; } // the test run keeps the drill on the arm: melee still revs it (creator 2026-11-21)
    if (W.recover && drillGone(ctx, s)) { s.en += W.en ?? 0; clog(ctx, "DRILL'S OUT · walk over and pull it out", "#ff8a5a", ctx.self.id); return; }
    if (W.recover) s.drillOut = { at: now }; // rocket-punch.js names the stuck drill when it lands
    dir = shotDir(muzzle);
    ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: muzzle, rotation: rotationFromDirection(dir),
      ...(W.crescent ? { children: [ // AURA SLASH: a flat crescent of aura, wind and lightning, its bow leading (creator 2026-11-26)
        { rotation: { pitch: -90, yaw: 180, roll: 0 }, scale: { x: 1, y: 1, z: 1.4 }, primitive: { kind: "torus", radius: 3.2, tube: 0.45, radialSegments: 8, tubularSegments: 28, arc: Math.PI }, material: { color: "#3cff8a", emissive: "#3cff8a", emissiveIntensity: 3, transparent: true, opacity: 0.75 } },
        { rotation: { pitch: -90, yaw: 180, roll: 0 }, scale: { x: 1, y: 1, z: 1.2 }, primitive: { kind: "torus", radius: 3.2, tube: 0.16, radialSegments: 6, tubularSegments: 28, arc: Math.PI }, material: { color: "#eafff4", emissive: "#ffffff", emissiveIntensity: 4 } }] } : W.round ? { children: [ // a round rocket shell out of a round tube: olive body, red nose, dark fins (creator 2026-11-16)
        { feetPosition: { x: 0, y: -0.22, z: -0.55 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.22, radiusBottom: 0.22, height: 1.1, radialSegments: 14 }, material: { color: "#5d6b3a", metalness: 0.5, roughness: 0.5 } },
        { feetPosition: { x: 0, y: -0.22, z: -0.55 }, primitive: { kind: "sphere", radius: 0.22, widthSegments: 14, heightSegments: 8 }, material: { color: "#c8282a", metalness: 0.3 } },
        { feetPosition: { x: 0, y: -0.3, z: 0.42 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.3, radiusBottom: 0.3, height: 0.12, radialSegments: 4 }, material: { color: "#2a2a2e" } }] }
        : W.shell ? { children: [ // SUN TANK: a big ol' round, a fat brass-cased slug glowing hot at the tail (creator 2026-11-26)
        { rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.55, radiusBottom: 0.55, height: 1.6, radialSegments: 16 }, material: { color: "#b8862a", metalness: 0.8, roughness: 0.3 } },
        { feetPosition: { x: 0, y: -0.55, z: -0.8 }, primitive: { kind: "sphere", radius: 0.55, widthSegments: 16, heightSegments: 10 }, material: { color: "#3a3a40", metalness: 0.8, roughness: 0.35 } },
        { feetPosition: { x: 0, y: -0.5, z: 0.85 }, primitive: { kind: "sphere", radius: 0.5, widthSegments: 10, heightSegments: 8 }, material: { color: "#ffb040", emissive: "#ff7a10", emissiveIntensity: 4, transparent: true, opacity: 0.8 } }] }
        : { primitive: { kind: "box", width: 0.7, height: 0.7, depth: 1.3 }, material: { color: "#1a1a22", metalness: 0.9, roughness: 0.3 } }),
      behavior: "scripts/rocket-punch.js", state: { name: W.name, vel: { x: dir.x * W.speed, y: dir.y * W.speed, z: dir.z * W.speed }, ownerId: ctx.self.id, damage: W.damage, splash: W.splash, recover: !!W.recover, elements: W.elements ?? null, allEl: !!W.allEl, crescent: !!W.crescent } });
    return;
  }
  if (W.kind === "missile") { // JUNKDOG shoulder missiles: a mech near the crosshair locks and they curve onto it; none = free fire straight (creator 2026-11-16)
    const tgt = aimedEnemy(ctx, dir, o, W.range, W.lockCone ?? 0.95);
    if (tgt) { ctx.emit("highlightSet", { target: tgt.id, color: "#ff3030", style: "outline", duration: 1.2, width: 3 }, { audience: { player: ctx.self.id } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-target-lock-on-beep.mp3", o, 0.6); }
    clog(ctx, W.shard ? (tgt ? "PHALANX · LOCKED" : "PHALANX · LOOSED") : tgt ? "MISSILES · LOCKED" : "MISSILES · FREE FIRE", W.shard ? "#9adfff" : tgt ? "#ff5040" : "#ffd27a", ctx.self.id);
    for (let i = 0; i < (W.salvo ?? 2); i++) {
      const sd = i % 2 ? -1 : 1, up = W.shard ? { x: dir.x + (right.x / rl) * (i - (W.salvo - 1) / 2) * 0.12, y: dir.y + 0.18, z: dir.z + (right.z / rl) * (i - (W.salvo - 1) / 2) * 0.12 } : { x: dir.x, y: dir.y + 0.22, z: dir.z }, l = Math.hypot(up.x, up.y, up.z), d0 = (tgt || W.shard) && !W.belly ? { x: up.x / l, y: up.y / l, z: up.z / l } : dir;
      const fp = ctx.self.feetPosition, from = W.belly ? { x: fp.x + dir.x * 2.2, y: o.y - (o.y - fp.y) * (1 - W.belly), z: fp.z + dir.z * 2.2 } : { x: o.x + (right.x / rl) * 0.6 * sd, y: o.y + 0.4, z: o.z + (right.z / rl) * 0.6 * sd }; // EMP V: out of the belly hatch
      ctx.spawn({ tags: ["projectile"], lifetime: 5, physics: "none", feetPosition: from, rotation: rotationFromDirection(d0), scale: W.wish ? 2.6 : 1, children: W.wish ? WISH_BODY : W.shard ? [ // SOLARA's phalanx: a long ice crystal, glowing (creator 2026-12-03)
          { feetPosition: { x: 0, y: -0.5, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.22, height: 1.0, radialSegments: 5 }, material: { color: "#bfefff", emissive: "#5fc8ff", emissiveIntensity: 2.5, transparent: true, opacity: 0.85 } },
          { feetPosition: { x: 0, y: 0.5, z: 0 }, rotation: { pitch: 90 }, primitive: { kind: "cone", radius: 0.22, height: 0.5, radialSegments: 5 }, material: { color: "#e8f8ff", emissive: "#5fc8ff", emissiveIntensity: 2, transparent: true, opacity: 0.8 } }] : [ // round missile: a tube-fit body, a red rounded nose (creator 2026-11-16)
          { feetPosition: { x: 0, y: -0.13, z: -0.45 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.13, radiusBottom: 0.13, height: 0.9, radialSegments: 12 }, material: { color: "#e8e2d0", metalness: 0.5 } },
          { feetPosition: { x: 0, y: -0.13, z: -0.45 }, primitive: { kind: "sphere", radius: 0.13, widthSegments: 12, heightSegments: 8 }, material: { color: "#c8282a" } }],
        behavior: "scripts/rocket-punch.js", state: { name: W.name, vel: { x: d0.x * W.speed, y: d0.y * W.speed, z: d0.z * W.speed }, ownerId: ctx.self.id, damage: W.damage, splash: W.splash, homing: tgt?.id ?? null, turn: W.turn ?? 4, seek: W.seek ?? null, raw: !!W.raw, elements: W.elements ?? null } });
    }
    return;
  }
  if (W.kind === "arrow") { // a giant arrow: a long shaft, a steel head, grey fletching
    dir = shotDir(muzzle);
    ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: muzzle, rotation: rotationFromDirection(dir),
      primitive: { kind: "box", width: 0.14, height: 0.14, depth: 3.6 }, material: { color: "#6b6045", roughness: 0.8 },
      children: [{ feetPosition: { x: 0, y: -0.25, z: -1.9 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.25, height: 0.6, radialSegments: 4 }, material: { color: "#dfe3ea", metalness: 1, roughness: 0.2 } },
        { feetPosition: { x: 0, y: -0.2, z: 1.5 }, primitive: { kind: "box", width: 0.5, height: 0.4, depth: 0.6 }, material: { color: "#9a9a96", roughness: 1 } }],
      behavior: "scripts/rocket-punch.js", state: { name: W.name, vel: { x: dir.x * W.speed, y: dir.y * W.speed, z: dir.z * W.speed }, ownerId: ctx.self.id, damage: W.damage, splash: W.splash } });
    return;
  }
  if (W.kind === "saber") { // BEAM SABER: each pull is a swing through the arc in front
    const yaw0 = Math.atan2(-dir.x, -dir.z) * 180 / Math.PI, side2 = s.shot % 2 ? 1 : -1;
    if (!W.blunt) ctx.emit("slash", { position: { x: o.x + dir.x * 3, y: o.y - 0.2, z: o.z + dir.z * 3 }, size: W.reach, shape: "crescent", color: W.color, rotation: { yaw: yaw0, roll: 35 * side2 } });
    // a blunt bell (creator 2026-11-18): no cutting crescent; the bronze face clubs, the struck mech is rung like a bell
    const kc = []; let ka = null;
    const hits = hitArc(ctx, s, W, f, o, (t, at) => {
      kc.push(t.id); ka ??= at;
      if (W.wrap && !ctx.self.session.gun?.wrap) { const g = (ctx.self.session.gun ??= { t: 0 }); g.wrap = { id: t.id, at: ctx.now(), w: s.weapon, next: ctx.now() + 250 }; clog(ctx, `${W.name} · wrapped · hold to burn`, "#ffb040", ctx.self.id, "whipwrap"); } // creator 2026-11-28: hold the whip on a hit to grapple and burn
      hurt(ctx, ctx.self.id, t.id, W.damage, at, W.name === "SABER + SHIELD"); // the ace's beam saber keeps its full bite (creator 2026-11-16)
      burstArt(ctx, { position: at, script: SPARKS, params: hex(W.color) });
      ctx.emit("squash", { target: t.id, axis: W.blunt ? "x" : "y", intensity: W.blunt ? 0.4 : 0.25, duration: W.blunt ? 0.35 : 0.2 });
      if (W.blunt) { ctx.emit("shake", { target: t.id, intensity: 0.35, duration: 0.6 }); ctx.emit("shockwave", { position: at, speed: 14, thickness: 0.6, intensity: 0.35 }); ctx.emit("shockwave", { position: at, speed: 8, thickness: 0.4, intensity: 0.25 }); ctx.emit("fx", { position: at, script: BELLRING, params: hex(W.color) }); }
    });
    if (hits && W.blunt) { ctx.emit("cameraPunch", { direction: { x: 0, y: 0, z: -1 }, intensity: 0.5 }, { audience: { player: ctx.self.id } }); snd(ctx, "/cdn/value.0c68e62824d2ce2732a9226affa7cfe1894998f4dbe7cacd2dcbbd670b37f214.mp3", o, 1, 0.98 + ctx.random() * 0.04); } // the tartarian bell, physically modelled: 2.4 m cast bronze (78 Cu/22 Sn), 19 cm wall, hum 56 Hz, strike 114 Hz, split doublets (creator 2026-11-19)
    if (hits) { ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } }); if (!W.blunt) snd(ctx, W.kinami ? "cdn/moodboard-realistic-gritty/sfx-huge-cast-bronze-temple-bell-struck-by-wooden-log-single-dong-ringing-hum.mp3" : "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", o, W.kinami ? 1 : 0.7, W.kinami ? 1 : 1.2); }
    if (hits && W.kinami) kinami(ctx, W, ka, kc, f);
    return;
  }
  if (W.kind === "charge") { // GIANT C4: the first pull sticks it, the next blows it
    const C = s.c4 ? ctx.getObject(s.c4) : null;
    if (C) {
      const at = C.bounds?.center ?? C.worldFeetPosition ?? C.feetPosition;
      ctx.destroy(C.id); s.c4 = null;
      for (const e of ctx.query({ tags: ["enemy"], center: at, radius: W.radius + 3 })) {
        if (e.state.dead) continue;
        const d = Math.hypot(e.feetPosition.x - at.x, e.feetPosition.z - at.z);
        if (d > W.radius + 3) continue;
        hurt(ctx, ctx.self.id, e.id, Math.round(W.damage * (1 - 0.5 * Math.min(1, d / W.radius))));
        const t = ctx.getObject(e.id); if (t?.velocity) t.velocity = { x: t.velocity.x, y: 10, z: t.velocity.z };
      }
      ctx.emit("fx", { position: at, script: BIGBOOM });
      ctx.emit("shockwave", { position: at, speed: 40, thickness: 3, intensity: 1 });
      ctx.emit("screenShake", { intensity: 0.9, duration: 0.6 }, { audience: { nearby: at, radius: 60 } });
      snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", at, 1, 0.8);
      return;
    }
    if ((s.c4Ammo ?? 0) <= 0) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", o, 0.5); ctx.emit("damageNumber", { position: { x: o.x + dir.x * 4, y: o.y + 0.5, z: o.z + dir.z * 4 }, text: "NO C4 · FIND AMMO", color: "#ff9a30" }); clog(ctx, "NO C4 · FIND AMMO", "#ff9a30", ctx.self.id); s.nextShotAt = now + 600; return; }
    const hit = raycast(ctx, o, dir, { distance: W.range, ignoreEntities: [ctx.self.id] });
    if (!hit) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", o, 0.5); return; }
    s.c4Ammo -= 1;
    const t = hit.id ? ctx.getObject(hit.id) : null, onMech = t && t.tags?.includes("enemy") && !t.state.dead;
    const charge = { tags: ["c4"], lifetime: 90, physics: "none", castShadow: true,
      primitive: { kind: "box", width: 1.6, height: 1.0, depth: 1.1 }, material: { color: "#b9a77c", roughness: 0.8 },
      children: [{ feetPosition: { x: 0, y: 1.0, z: 0 }, primitive: { kind: "box", width: 0.9, height: 0.25, depth: 0.6 }, material: { color: "#2a2a30", metalness: 0.6 } },
        { feetPosition: { x: 0.3, y: 1.25, z: 0 }, primitive: { kind: "sphere", radius: 0.14 }, material: { color: "#ff2020", emissive: "#ff2020", emissiveIntensity: 8 }, light: { kind: "point", color: "#ff3020", intensity: 3, distance: 8 } }] };
    s.c4 = onMech ? ctx.spawn({ ...charge, parent: t.id, feetPosition: { x: 0, y: (t.bounds?.size.y ?? 4) * 0.5, z: 0 }, scale: 1.3 })
                  : ctx.spawn({ ...charge, feetPosition: hit.position });
    ctx.emit("damageNumber", { position: { ...hit.position, y: hit.position.y + 2 }, text: "C4 SET · FIRE TO BLOW", color: "#ff5040", size: 0.9 }); clog(ctx, "C4 SET · FIRE TO BLOW", "#ff5040", ctx.self.id);
    return;
  }
  if (W.kind === "nova") { nova(ctx, W); return; }
  if (W.kind === "grappleHook") { // WIRE CLAW: the head leaves the arm as a real claw and flies down the aim (creator 2026-11-26)
    if (s.hookOut && now - s.hookOut < 1500) return; s.hookOut = now; s.hookAt = now;
    const sp = W.speed ?? 70, from = { x: o.x + dir.x * 2, y: o.y - 0.6, z: o.z + dir.z * 2 };
    const tgt = aimedEnemy(ctx, dir, o, W.reach, W.lockCone ?? 0.94); // the claw bites the mech under the crosshair, not the floor in front of it (Savi 2026-11-26, tester: it kept striking the ground)
    if (tgt) { const c = tgt.bounds?.center ?? { x: tgt.feetPosition.x, y: tgt.feetPosition.y + 2, z: tgt.feetPosition.z }, dx = c.x - from.x, dy = c.y - from.y, dz = c.z - from.z, l = Math.hypot(dx, dy, dz) || 1; dir = { x: dx / l, y: dy / l, z: dz / l }; }
    ctx.spawn({ tags: ["projectile"], lifetime: 3, physics: "none", feetPosition: from, rotation: rotationFromDirection(dir), behavior: "scripts/grapple-hook.js",
      state: { ownerId: ctx.self.id, vel: { x: dir.x * sp, y: dir.y * sp, z: dir.z * sp }, reach: W.reach },
      children: [
        { pivot: "center", primitive: { kind: "sphere", radius: 0.35, widthSegments: 12, heightSegments: 8 }, material: { color: "#6f8f4a", metalness: 0.6, roughness: 0.4 } },
        ...[0, 120, 240].map((r) => ({ rotation: { roll: r }, children: [{ feetPosition: { x: 0, y: 0.3, z: -0.35 }, rotation: { pitch: -60 }, primitive: { kind: "cone", radius: 0.12, height: 0.8, radialSegments: 8 }, material: { color: "#c8d0b0", metalness: 0.8, roughness: 0.25 } }] })),
        { pivot: "center", feetPosition: { x: 0, y: 0, z: 0.45 }, primitive: { kind: "sphere", radius: 0.14 }, material: { color: "#e06a2a", emissive: "#e06a2a", emissiveIntensity: 2 } }] });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", o, 0.6, 1.1);
    return;
  }
  if (W.kind === "chainGear") { // EMP V: one gear on a chain; it either hooks and drags the mech in, or smashes, stuns and knocks it back (creator 2026-11-16)
    let done = false;
    s.gearOut = ctx.random() < (W.grabChance ?? 0.5) ? "tongs" : "cudgel"; s.gearAt = now; // what zips out of the chest this shot: the hud draws it (creator 2026-11-18)
    hitArc(ctx, s, { reach: W.reach, arc: W.arc }, f, o, (t, at) => {
      if (done) return; done = true;
      const grab = s.gearOut === "tongs";
      if (grab) {
        t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + W.grabMs);
        if (t.velocity) t.velocity = { x: -f.x * W.pull, y: 4, z: -f.z * W.pull };
        hurt(ctx, ctx.self.id, t.id, Math.round(W.damage * 0.4), at, undefined, `${W.name}[hooked]`);
        ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: "SHACKLED!", color: "#ffd84a" });
      } else {
        t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + W.stun);
        if (t.velocity) { t.velocity = { x: t.velocity.x + f.x * W.knock, y: 5, z: t.velocity.z + f.z * W.knock }; fling(ctx, t, f.x * W.knock, 5, f.z * W.knock, W.knock); }
        hurt(ctx, ctx.self.id, t.id, W.damage, at, undefined, `${W.name}[smash]`);
        ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: "SMASH STUN", color: "#ff9a30" });
        ctx.emit("shockwave", { position: at, speed: 18, thickness: 1.2, intensity: 0.6 });
      }
      ctx.emit("flash", { target: t.id, color: "#ffd84a", duration: 0.2 });
      burstArt(ctx, { position: at, script: SPARKS, params: hex("#ffd84a") });
    });
    if (!done) snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", o, 0.5, 1.3);
    return;
  }
  if (W.kind === "cone") {
    const el = W.elements ? W.elements[Math.floor(ctx.random() * W.elements.length)] : null; // the wings' song picks its element each beat
    const col = hex(el?.color ?? W.color);
    if (el) ctx.emit("damageNumber", { position: { x: o.x + f.x * 4, y: o.y + 0.6, z: o.z + f.z * 4 }, text: el.name, color: el.color });
    if (W.acid) { // from the face: the mouth grille, just below the eyes
      ctx.emit("fx", { position: { x: o.x + dir.x * 0.9, y: o.y - 1.15, z: o.z + dir.z * 0.9 }, script: ACID, params: { dx: dir.x, dy: dir.y + 0.12, dz: dir.z } });
      const R = W.residue ?? {};
      for (const dist of R.at ?? [7, 13, 19]) { // the pools it leaves: a lingering swirl that keeps eating
        const px = o.x + f.x * dist, pz = o.z + f.z * dist, gy = ctx.place.terrain?.heightAt?.(px, pz) ?? 0;
        ctx.spawn({ tags: ["acid-pool"], lifetime: R.seconds ?? 5, physics: "none", feetPosition: { x: px, y: gy + 0.05, z: pz },
          fx: { script: RESIDUE }, behavior: "scripts/acid-pool.js",
          state: { ownerId: ctx.self.id, damage: R.damage ?? 120, radius: R.radius ?? 3, everyMs: R.everyMs ?? 500 } });
      }
    } else if (W.storm) { if (W.hold) { const g = (ctx.self.session.gun ??= { t: 0 }); if (!g.galeId) { g.galeFrom = now; g.galeW = s.weapon; } } ctx.emit("fx", { position: { x: o.x + dir.x * 1.2, y: o.y - 0.7, z: o.z + dir.z * 1.2 }, script: STORM, params: { dx: dir.x, dy: dir.y + 0.08, dz: dir.z } }); } // Gate 2's electric hurricane; held, it becomes the walking tornado (gale): the acid storm's shape in lightning blue
    else if (W.scatter) ctx.emit("fx", { position: { x: o.x + f.x * 1.5, y: o.y - 0.6, z: o.z + f.z * 1.5 }, script: SCATTER, params: { dx: f.x, dz: f.z } });
    else if (W.rainbow) for (const side of [-1, 1]) ctx.emit("fx", { position: { x: o.x + f.x * 1.2 - f.z * side * 0.45, y: o.y - 0.35, z: o.z + f.z * 1.2 + f.x * side * 0.45 }, script: RAINBOW, params: { dx: f.x, dy: dir.y, dz: f.z } }); // one rainbow per gun
    else for (let i = 0; i < 3; i++) ctx.emit("fx", { position: { x: o.x + f.x * (2 + i * 5), y: o.y - 0.4, z: o.z + f.z * (2 + i * 5) }, script: CONE, params: { dx: f.x, dz: f.z, ...col } });
    const zap = (t, at, ms) => {
      const P = W.storm?.paralyze, para = P && ctx.random() < P.chance; // the lightning can lock a mech's joints solid
      t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + (para ? P.ms : ms));
      if (!para) clog(ctx, `TORNADO STUN · ${(ms / 1000).toFixed(1)}s`, "#9ad8ff", ctx.self.id, "tstun");
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: para ? "PARALYZED!" : "SHOCK STUN", color: para ? "#fff36a" : "#7fd0ff" });
      if (para) { ctx.emit("flash", { target: t.id, color: "#fff36a", duration: 0.5 }); ctx.emit("shake", { target: t.id, intensity: 0.25, duration: P.ms / 1000 }); burstArt(ctx, { position: at, script: SPARKS, params: hex("#9fe8ff") }); clog(ctx, "PARALYZED · " + (P.ms / 1000) + "s", "#fff36a", ctx.self.id); }
    }; // stuns instead of eating armor (creator 2026-11-16)
    const H = { reach: W.range, arc: W.arc };
    const coreHit = new Set();
    hitArc(ctx, s, H, f, o, (t, at) => {
      coreHit.add(t.id);
      if (W.acid) corrode(ctx, t.id, 1);
      const dmg = W.falloff ? Math.round(W.damage * (1 - W.falloff * Math.min(1, Math.hypot(at.x - o.x, at.z - o.z) / W.range))) : W.damage; // a shotgun bites hardest point-blank
      if (W.stunMs) { t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + W.stunMs); ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.5 }, text: "TOLLED", color: W.color ?? "#ffe680" }); } if (W.rainbow) ctx.emit("fx", { position: { ...at, y: at.y + 1.4 }, script: RAINBOW_HIT }); // RADIO SPRAY: rings them still a moment (creator 2026-12-04)
      hurt(ctx, ctx.self.id, t.id, dmg, at, undefined, W.spare ? `${W.name}[spare]` : el ? `${W.name}[${el.name.toLowerCase()}]` : W.storm ? `${W.name}[core]` : W.acid ? `${W.name}[spray]` : W.falloff ? `${W.name}[blast]` : W.name);
      if (W.storm) zap(t, at, W.storm.stun);
      if (W.acid) { t.state.acid = { until: now + W.acid.seconds * 1000, dps: W.acid.dps, slow: W.acid.slow, by: ctx.self.id }; ctx.emit("flash", { target: t.id, color: W.color, duration: 0.3 }); }
      if (el) element(ctx, t, at, el, f, now);
    });
    if (W.swirl) { // the spinning outer ring: a wider buckshot spread, weaker, fading with distance
      hitArc(ctx, s, { reach: W.swirl.reach ?? W.range, arc: W.swirl.arc }, f, o, (t, at) => {
        if (coreHit.has(t.id)) return;
        const d = Math.hypot(at.x - o.x, at.z - o.z), fall = 1 - (W.swirl.falloff ?? 0.6) * Math.min(1, d / (W.swirl.reach ?? W.range));
        if (W.storm) zap(t, at, W.swirl.stun ?? W.storm.stun / 2); else corrode(ctx, t.id, 1);
        hurt(ctx, ctx.self.id, t.id, Math.round(W.swirl.damage * fall), at, undefined, "TORNADO SWIRL");
        ctx.emit("flash", { target: t.id, color: W.color, duration: 0.15 });
      });
    }
    return;
  }
  const muzzle0 = muzzle;
  const barrels = [0]; // one barrel a pull: the handcannons alternate (creator 2026-11-26)
  if (barrels.length > 1 && W.rounds && s.rounds > 0) s.rounds -= 1; // the second barrel spends its own round
  for (const bh of barrels) {
  let muzzle = muzzle0;
  if (bh === 1) { // the right-hand barrel: its own spread, its own muzzle
    dir = ray.direction; if (W.spread) { dir = { x: dir.x + (ctx.random() - 0.5) * W.spread, y: dir.y + (ctx.random() - 0.5) * W.spread, z: dir.z + (ctx.random() - 0.5) * W.spread }; const l = Math.hypot(dir.x, dir.y, dir.z); dir = { x: dir.x / l, y: dir.y / l, z: dir.z / l }; }
    muzzle = { x: o.x + dir.x * 1.2 + (right.x / rl) * 0.35, y: o.y + dir.y * 1.2 - 0.35, z: o.z + dir.z * 1.2 + (right.z / rl) * 0.35 };
  }
  const ignore = [ctx.self.id], struck = [];
  let end = null;
  for (let i = 0; i < (W.kind === "pierce" ? 8 : 1); i++) {
    const hit = raycast(ctx, o, dir, { distance: W.range, ignoreEntities: ignore });
    if (!hit) break;
    const t = hit.id ? ctx.getObject(hit.id) : null;
    if (t && t.tags?.includes("enemy") && !t.state.dead) {
      hurt(ctx, ctx.self.id, t.id, Math.round(W.damage * (W.chargeMs ? Math.max(1, Math.floor(charge * 4 + 1e-6)) : 1 + charge * (W.chargeMult ?? 1.5))), hit.position, undefined, `${W.chargeMs ? `[q${Math.max(1, Math.floor(charge * 4 + 1e-6))}]` : ""}${W.name}[${charge >= 0.99 ? "max charge" : Math.round(charge * 100) + "% charge"}${struck.length ? " · pierce " + (struck.length + 1) : ""}]`); struck.push(t.id); ignore.push(t.id);
      burstArt(ctx, { position: hit.position, script: SPARKS, params: hex(W.beam.color) });
      if (W.kind !== "pierce") { end = hit.position; break; }
    } else { if (hit.id) strikeBit(ctx, hit.id, Math.round(W.damage * (1 + charge)), hit.position, ctx.self); end = hit.position; burstArt(ctx, { position: hit.position, script: SPARKS, params: hex(W.beam.color) }); break; }
  }
  if (struck.length) { ctx.emit("hitstop", { duration: 0.03 }, { audience: { player: ctx.self.id } }); snd(ctx, "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", o, 0.45); }
  end ??= { x: o.x + dir.x * W.range, y: o.y + dir.y * W.range, z: o.z + dir.z * W.range };
  if (W.eyes) { // Photon Ray: twin beams from the eyes, just above and either side of the view
    const r = { x: right.x / rl, z: right.z / rl };
    for (const sd of [1, -1]) {
      const from = { x: o.x + dir.x * 0.9 + r.x * 0.3 * sd, y: o.y - 0.95, z: o.z + dir.z * 0.9 + r.z * 0.3 * sd };
      const d = { x: end.x - from.x, y: end.y - from.y, z: end.z - from.z }, len = Math.hypot(d.x, d.y, d.z) || 1;
      ctx.emit("fx", { position: from, script: EYEBEAM, params: { dx: d.x / len, dy: d.y / len, dz: d.z / len, len, n: Math.min(700, Math.round(len * 11)), h: Math.min(160, Math.round(len * 2.5)), amp: 0.12 + charge * 0.6, sd, ph: (now / 1000 * 9) % 6.2832, w: 0.22 + charge * 0.26 } });
    }
    if (charge > 0.5) ctx.emit("screenShake", { intensity: 0.08 * charge, duration: 0.1 }, { audience: { player: ctx.self.id } });
  } else beam(ctx, muzzle, end, W.beam);
  if (W.splash) { splash(ctx, ctx.self.id, end, W.splash, W.damage, struck, `${W.name}[splash]`); burstArt(ctx, { position: end, script: BOOM }, true); ctx.emit("shockwave", { position: end, speed: 30, thickness: 2, intensity: 0.6 }); ctx.emit("screenShake", { intensity: 0.5, duration: 0.35 }, { audience: { player: ctx.self.id } }); }
  }
}

const YO_RING = (y, r, t) => ({ feetPosition: { x: 0, y, z: 0 }, primitive: { kind: "torus", radius: r, tube: t }, rotation: { pitch: 90 }, material: { color: "#5fe8ff", emissive: "#5fe8ff", emissiveIntensity: 4 } });
function yoyoOrbit(ctx, s, W, hand, now) { // one of the pair, circling the mech while fire is held
  ctx.spawn({ tags: ["yoyo-orbit"], lifetime: 60, physics: "none", feetPosition: me(ctx), scale: 1.4,
    primitive: { kind: "cylinder", radiusTop: 0.55, radiusBottom: 0.55, height: 0.22 }, material: { color: "#e8ecf4", metalness: 0.8, roughness: 0.3 },
    children: [{ feetPosition: { x: 0, y: -0.2, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.6, radiusBottom: 0.6, height: 0.18 }, material: { color: "#1c2a6a", metalness: 0.7, roughness: 0.35 } }, YO_RING(0.1, 0.5, 0.06), YO_RING(-0.25, 0.5, 0.06)],
    behavior: "scripts/em-yoyo.js", state: { orbit: true, name: W.name + " ORBIT", ownerId: ctx.self.id, hand, damage: Math.round(W.damage * (W.orbitMul ?? 0.35)), speed: W.speed, born: now, fwd: { x: 0, z: -1 } } });
}
const TORUS_FX = `fx
pop ring burst=60 on=arc(%r|3) life=.25..0.45 v=up(.5..2)+sdir()*.4 size=.3..0.55 acc=drag(2) col=hdr(.6,3.4,4.8)>hdr(.1,.6,1.6) a=1>0 sz=$size*(1>.3) r=sprite(soft-disc,add)
pop bolt burst=12 on=sphere(%r|3) life=.08..0.16 size=.05..0.1 col=hdr(3,5,6) a=1>0 sz=$size r=sprite(soft-disc,add)`;
const CORK_FX = `fx follow=player
pop spiral rate=220 on=arc(3.2) life=.2..0.35 v=sdir()*2 size=.35..0.6 acc=vortex(14)+drag(2) col=hdr(.8,3.6,5)>hdr(.2,.6,1.8) a=1>0 sz=$size*(1>.2) r=sprite(soft-disc,add)`;
function torusDrill(ctx, s, W, f, eye, now) {
  const L = s.torusLock, t = L && now < L.until ? ctx.getObject(L.id) : null;
  const dry = (need) => { if (s.en >= need) return false; snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); s.nextShotAt = now + 400; return true; };
  if (t && !t.state.dead) { // DRIVER-DRILL: the hands fuse into one drill and the whole machine corkscrews through the locked mech
    if (dry(W.en)) return;
    s.en -= W.en; s.nextShotAt = now + W.rateMs; s.torusLock = null; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
    const p = ctx.self.feetPosition, eh = current(s)?.F?.eye ?? 6, c = t.bounds?.center ?? t.feetPosition;
    const d = { x: c.x - p.x, y: c.y - (p.y + eh * 0.5), z: c.z - p.z }, len = Math.hypot(d.x, d.y, d.z) || 1, u = { x: d.x / len, y: d.y / len, z: d.z / len };
    const ms = Math.min(W.dashMaxMs ?? 1600, ((len + W.through) / W.dash) * 1000);
    s.corkscrew = { at: Math.round(now), until: Math.round(now + ms), vx: u.x * W.dash, vy: u.y * W.dash, vz: u.z * W.dash, id: t.id, ux: u.x, uy: u.y, uz: u.z };
    s.spinAt = now;
    ctx.spawn({ lifetime: ms / 1000 + 0.2, physics: "none", parent: ctx.self.id, feetPosition: { x: 0, y: eh * 0.5, z: 0 }, fx: { script: CORK_FX } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", eye, 1, 0.8); snd(ctx, W.sound, eye, 0.8, 0.7);
    ctx.emit("screenShake", { intensity: 0.5, duration: ms / 1000 }, { audience: { player: ctx.self.id } });
    ctx.emit("damageNumber", { position: { ...c, y: c.y + 3 }, text: "DRIVER-DRILL!", color: "#7fdcff", size: 1.3 }); clog(ctx, "EM TORNADO DRIVER-DRILL!", "#7fdcff", ctx.self.id);
    return;
  }
  // EM TORUS: a whirling ring of current; a mech it catches is locked in it, ready for the drill
  if (dry(W.torusEn)) return;
  s.en -= W.torusEn; s.nextShotAt = now + (W.torusRateMs ?? 600); s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  const e = nearestEnemy(ctx, W.range, f, eye, true), T = e && ctx.getObject(e.id);
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-plasma-tornado-whirl-crackle.mp3", eye, 0.8, 1.2);
  if (!T) { const end = { x: eye.x + f.x * 30, y: eye.y - 1, z: eye.z + f.z * 30 }; beam(ctx, { x: eye.x + f.x * 2, y: eye.y - 1.5, z: eye.z + f.z * 2 }, end, { color: "#7fdcff", width: 1.2, life: 0.3 }); ctx.emit("fx", { position: end, script: TORUS_FX, params: { r: 2 } }); clog(ctx, "EM TORUS missed · nothing locked, no drill", "#7fdcff", ctx.self.id, "tmiss"); return; }
  const c = T.bounds?.center ?? T.feetPosition, r = Math.max(2, (T.bounds?.size.x ?? 3) * 0.7);
  beam(ctx, { x: eye.x + f.x * 2, y: eye.y - 1.5, z: eye.z + f.z * 2 }, c, { color: "#7fdcff", width: 1.2, life: 0.3 });
  T.state.stunUntil = Math.max(T.state.stunUntil ?? 0, now + W.lockMs);
  hurt(ctx, ctx.self.id, T.id, W.torusDamage, c, undefined, "EM TORNADO[lock]");
  s.torusLock = { id: T.id, until: Math.round(now + W.lockMs) };
  const ring = (y) => ({ feetPosition: { x: 0, y, z: 0 }, primitive: { kind: "torus", radius: r, tube: 0.15 }, rotation: { pitch: 90 }, material: { color: "#7fdcff", emissive: "#7fdcff", emissiveIntensity: 5, transparent: true, opacity: 0.85 } });
  const lift = c.y - T.feetPosition.y;
  ctx.spawn({ lifetime: W.lockMs / 1000, physics: "none", parent: T.id, feetPosition: { x: 0, y: lift, z: 0 }, children: [ring(-0.6), ring(0), ring(0.6)], fx: { script: TORUS_FX, params: { r } }, light: { kind: "point", color: "#7fdcff", intensity: 3, distance: 14 } });
  ctx.emit("flash", { target: T.id, color: "#7fdcff", duration: 0.3 });
  ctx.emit("damageNumber", { position: { ...c, y: c.y + 2.5 }, text: "TORNADO LOCK · FIRE TO DRILL", color: "#7fdcff" }); clog(ctx, "EM TORNADO LOCKED · fire again: DRIVER-DRILL", "#7fdcff", ctx.self.id);
}
function grandDash(ctx, s, W, now) { // the driver-drill's big brother: lightning wraps the machine and it rams through everything on the line
  const G = W.grand, L = s.torusLock, t = ctx.getObject(L.id); if (!t || t.state.dead) return;
  s.en -= G.en; s.torusLock = null; s.nextShotAt = now + W.rateMs; s.nextSwingAt = now + 900; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  const p = ctx.self.feetPosition, eh = current(s)?.F?.eye ?? 6, c = t.bounds?.center ?? t.feetPosition, sp = W.dash * G.speed;
  const d = { x: c.x - p.x, y: c.y - (p.y + eh * 0.5), z: c.z - p.z }, len = Math.hypot(d.x, d.y, d.z) || 1, u = { x: d.x / len, y: d.y / len, z: d.z / len };
  const ms = Math.min((W.dashMaxMs ?? 1600) * 1.3, ((len + W.through * 2) / sp) * 1000);
  s.corkscrew = { at: Math.round(now), until: Math.round(now + ms), vx: u.x * sp, vy: u.y * sp, vz: u.z * sp, id: t.id, ux: u.x, uy: u.y, uz: u.z, grand: G.mul };
  s.spinAt = now;
  ctx.spawn({ lifetime: ms / 1000 + 0.2, physics: "none", parent: ctx.self.id, feetPosition: { x: 0, y: eh * 0.5, z: 0 }, fx: { script: CORK_FX } });
  ctx.emit("fx", { position: me(ctx), script: NOVA, params: { r: 3 } });
  ctx.emit("screenFlash", { color: "#7fdcff", duration: 0.25, intensity: 0.6 }, { audience: { player: ctx.self.id } });
  ctx.emit("screenShake", { intensity: 0.8, duration: ms / 1000 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", me(ctx), 1, 0.6); snd(ctx, W.sound, me(ctx), 1, 0.55);
  ctx.emit("damageNumber", { position: { ...c, y: c.y + 4 }, text: G.name + "!", color: "#ffe14a", size: 1.6 }); clog(ctx, G.name + "!", "#ffe14a", ctx.self.id);
}
function corkscrew(ctx, s, now, m) { // the drill run: everything it passes through is pierced, the locked mech hardest
  const k = s.corkscrew; if (!k) return;
  if (now > k.until || s.dead) { s.corkscrew = null; m.ckHit = null; return; }
  if (now - (m.ckTick ?? 0) < 60) return; m.ckTick = now;
  if (m.ckAt !== k.at) { m.ckAt = k.at; m.ckHit = []; }
  const W = current(s)?.arms?.find((a) => a.kind === "torusDrill"); if (!W) return;
  const p = ctx.self.feetPosition, eh = current(s)?.F?.eye ?? 6, mid = { x: p.x, y: p.y + eh * 0.5, z: p.z };
  for (const e of ctx.query({ tags: ["enemy"], center: mid, radius: 14 })) {
    if (m.ckHit.includes(e.id)) continue;
    const E = ctx.getObject(e.id); if (!E || E.state.dead) continue;
    const c = E.bounds?.center ?? e.feetPosition, rr = (E.bounds?.size.x ?? 3) / 2 + W.contact;
    if (Math.hypot(c.x - mid.x, c.y - mid.y, c.z - mid.z) > rr) continue;
    m.ckHit.push(e.id);
    const main = e.id === k.id;
    hurt(ctx, ctx.self.id, e.id, Math.round((main ? W.damage : W.damage * W.chainMul) * (k.grand ?? 1)), c, undefined, `${k.grand ? W.grand.name : W.name}[${main ? "corkscrew" : "pierce"}]`);
    E.state.stunUntil = Math.max(E.state.stunUntil ?? 0, now + W.stun);
    burstArt(ctx, { position: c, script: SPARKS, params: { r: 1.2, g: 4, b: 5 } }); burstArt(ctx, { position: c, script: BOOM }, true);
    ctx.emit("squash", { target: e.id, axis: "y", intensity: 0.5, duration: 0.3 });
    ctx.emit("hitstop", { duration: main ? 0.07 : 0.03 }, { audience: { player: ctx.self.id } });
    ctx.emit("damageNumber", { position: { ...c, y: c.y + 2 }, text: main ? "DRILLED THROUGH!" : "PIERCED!", color: "#7fdcff" });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", c, 0.9, 0.9);
    if (main) { // out the far side: the body comes through the mech instead of stopping on it
      const out = (E.bounds?.size.x ?? 3) / 2 + W.contact + 1;
      ctx.self.feetPosition = { x: c.x + k.ux * out, y: Math.max(p.y, c.y + k.uy * out - eh * 0.5), z: c.z + k.uz * out };
      ctx.emit("shockwave", { position: c, speed: 30, thickness: 2, intensity: 0.7 });
    }
  }
}
// Remember only a reason NOT to checkpoint. Confirm it live, then do the full
// search if that mech left. An empty neighbourhood is never assumed safe twice.
function unsafeDrop(ctx,m,fp){
  const hostile=e=>e && !e.state.dead && !e.state.neutral && e.state.faction!=='sks';
  const last=m.blocker && ctx.getObject(m.blocker);
  if(last && last.place===ctx.self.place && last.tags.includes('arcfoe') && hostile(last)){
    const p=last.feetPosition;
    if((p.x-fp.x)**2+(p.y-fp.y)**2+(p.z-fp.z)**2<=45*45)return true;
  }
  m.blocker=ctx.query({tags:['arcfoe'],center:fp,radius:45,select:'ids'}).find(id=>hostile(ctx.getObject(id)))??null;
  return !!m.blocker;
}
export function update(ctx, dt) {
  // Run the full transition once (body, shield and held actions), then leave
  // the empty cockpit alone. Never park an active frame or a timed recovery.
  const pilot = ctx.self.state;
  if(pilot.warmCache && pilot.frame && !pilot.screen && !pilot.menu){
    const a=ctx.self.place==='arcade'?ctx.place.state.arc:null;
    if(a ? a.phase==='brief' && a.launchKey && !ctx.place.state.arcQ : ctx.self.session.cacheFrame!==pilot.frame || ctx.self.session.cacheDeck!==ctx.self.place)warm(ctx,a,ENEMIES);
  }
  // Frozen time only, not a local menu over a running multiplayer battle.
  // Input and timer handlers remain active. Never advance a step or search
  // for a landing target underneath a parked pilot.
  if(pilot.menu && pilot.frame && ctx.place.timeScale===0 && !pilot.dead && ctx.self.session.gun?.body && !pilot.chimeHand) {
    ctx.self.session.gun.stepAt=null;
    return;
  }
  // Held on a finished map: input stays live, but an idle cockpit only
  // needs maintenance at 5 Hz. Carry elapsed time into the next step.
  const seBrief=ctx.self.session;
  const key=pilot.arcFree && pilot.frame && !pilot.dead && !pilot.menu && !pilot.screen && ctx.self.place==='arcade' && ctx.place.state.arc?.phase==='brief' && ctx.place.state.arc.launchKey;
  if (key && key===seBrief.cockpitBrief && !seBrief.riding && !pilot.jets && !pilot.form && !pilot.revving && !pilot.galing && !pilot.chimeHold && !pilot.drillOut && !pilot.wishRave && !pilot.absorbs && pilot.hp>0 && (seBrief.briefDt??0)+dt<.199) {
    seBrief.briefDt=(seBrief.briefDt??0)+dt; return;
  }
  if (key || seBrief.cockpitBrief) {
    if (key && key===seBrief.cockpitBrief) dt+=seBrief.briefDt??0;
    seBrief.cockpitBrief=key || null; seBrief.briefDt=0;
  }
  if (pilot.screen && !pilot.frame && ctx.self.place === 'main') {
    const cache = ctx.self.session.gun;
    if (cache?.body === '' && !ctx.self.session.wasFramed && !pilot.dead && !pilot.irlGo && !pilot.irlIntro &&
        !pilot.wishRave && !pilot.absorbs && !pilot.drillOut && !pilot.halbOut && !pilot.form && !pilot.chimeHold &&
        !cache.wrap && !cache.carry && !ctx.self.session.bumble && pilot.en >= pilot.maxEn && pilot.hp > 0) return;
  }
  { const s0 = ctx.self.state, se = ctx.self.session, R = s0.wishRave, t = ctx.now(); // THE THIRD WISH: the burst out of the dark, once, and the fade back
    if (R && t >= R.from && se.raveSeen !== R.from) { se.raveSeen = R.from; const f = ctx.self.feetPosition, p = { x: f.x, y: f.y + 6, z: f.z };
      clog(ctx, "WISH GRANTED · EXOTIC OVERDRIVE 90s", "#ff7af5", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-power-up-surge-burst.mp3", f, 1);
      ctx.emit("shockwave", { position: p, speed: 40, thickness: 3, intensity: 1.2 }); ctx.emit("screenShake", { intensity: 0.5, duration: 0.4 }, { audience: { player: ctx.self.id } }); }
    if (R && t >= R.until) { s0.wishRave = null; clog(ctx, "OVERDRIVE FADES", "#c79bff", ctx.self.id); } }
  { const s0 = ctx.self.state; if (s0.frame && heldP(ctx, s0) && (ctx.place.timeScale ?? 1) !== 0) { if (s0.hpLock == null) s0.hpLock = s0.hp; else if (s0.hp < s0.hpLock) s0.hp = s0.hpLock; } else if (s0.hpLock != null) s0.hpLock = null; } // paused or unanswered while friends fight on: nothing touches them (creator 2026-12-04)
  { const s0 = ctx.self.state, se = ctx.self.session; if (s0.evadeAt && s0.evadeAt !== se.evSeen) { const first = se.evSeen == null; se.evSeen = s0.evadeAt; if (!first) { const f = ctx.self.feetPosition, yw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, eh = current(s0)?.F?.eye ?? 4; ctx.emit("damageNumber", { position: { x: f.x - Math.sin(yw) * (eh + 4), y: f.y + eh * 0.9, z: f.z - Math.cos(yw) * (eh + 4) }, text: "NEAR MISS", color: "#7dfcff", size: 1.2 }, { audience: { player: ctx.self.id } }); clog(ctx, "NEAR MISS · dodged to a scratch", "#7dfcff", ctx.self.id, "nearmiss"); /* in front of the eye and in the hit feed: at the feet it drew inside your own mech (Savi 2026-12-09, tester) */ quietEmit(ctx, "playSound", { clip: "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", position: f, volume: 0.5, pitch: 1.4 }); } } } // EVADE's free dodge (creator 2026-11-28)
  if (ctx.self.place === "arcade" || ctx.self.session.riding) { // riding the SKS Arcadia: standing on its deck, the ship's step is the pilot's step
    const se = ctx.self.session, A = ctx.self.place === "arcade" ? ctx.place.state?.arc : null, f = ctx.self.feetPosition, s0 = ctx.self.state;
    const primary=A?.cmd?.ship, dockId=A?.dock?.id;
    let o = null, b = null; for (const sh of primary===dockId ? [primary] : [primary,dockId]) { if(!sh) continue; const c = ctx.getObject(sh), cb = c?.bounds; if (cb && f.x > cb.min.x - 1.5 && f.x < cb.max.x + 1.5 && f.z > cb.min.z - 1.5 && f.z < cb.max.z + 1.5 && f.y > cb.min.y - 3 && f.y < cb.max.y + 1.2) { o = c; b = cb; break; } }
    // touch the hull anywhere, belly or side, and the Arcadia lifts you onto its deck (creator 2026-11-26: "have ites physics shove me upwards")
    if (b && f.y < b.max.y - 0.05) { ctx.self.feetPosition = { x: f.x, y: b.max.y, z: f.z }; const v = ctx.self.velocity; if (v.y < 0) ctx.self.velocity = { x: v.x, y: 0, z: v.z }; } // fell into the hull: the deck shoves you up on top (creator 2026-11-26)
    const on = !!b;
    const dk = A?.dock, inRing = !!(dk && s0.frame && !s0.dead && (A.phase === "clear" || A.exitOpen) && Math.hypot(f.x - dk.x, f.z - dk.z) < (ARC_DOCK.radius ?? 26) * 0.55 + 1); // the dock menu: up while you stand in the green ring
    if (inRing !== !!s0.dockOpen) { s0.dockOpen = inRing; if (inRing) s0.dockSel = 0; }
    if (on && se.rideFrom) { // the ship's step is the pilot's step; held inside the deck's box as it turns, feet on the deck
      const p = o.feetPosition, dx = p.x - se.rideFrom.x, dz = p.z - se.rideFrom.z, jump = Math.abs(dx) + Math.abs(dz);
      let nx = f.x + (jump < 25 ? dx : 0), nz = f.z + (jump < 25 ? dz : 0);
      // no clamp to the deck's box: walking off the edge is yours (creator 2026-11-26: "it won't let me off of the island")
      const ny = f.y < b.max.y + 0.3 && ctx.self.velocity.y <= 0 ? b.max.y : f.y;
      if (Math.abs(nx - f.x) + Math.abs(nz - f.z) + Math.abs(ny - f.y) > 0.001) { ctx.self.feetPosition = { x: nx, y: ny, z: nz }; const v = ctx.self.velocity; if (v.y < 0 && ny === b.max.y) ctx.self.velocity = { x: v.x, y: 0, z: v.z }; }
    }
    if (on) { const pos=o.feetPosition; se.rideFrom={x:pos.x,z:pos.z}; } else if(se.rideFrom) se.rideFrom=null;
    se.riding = on; // player.js stays awake while you ride
  }
  const s = ctx.self.state; init(s);
  const now = ctx.now(), m = (ctx.self.session.gun ??= { t: 0 });
  if (s.irlGo && ctx.self.place === "practice") { s.irlGo = false; pick(ctx, s, "gate:2"); s.irlIntro = true; s.irlAt = now; trackStart(ctx, s, now, true); } // IRL TEST TRACK: Gate 2 straight away, the briefing up (creator 2026-11-21)
  if (s.irlIntro && ctx.self.place !== "practice" && now - (s.irlAt ?? 0) > 6000) s.irlIntro = false;
  { const pit = ctx.self.place === "arena", tg = ctx.self.tags ?? []; if (pit !== tg.includes("vs")) { const rest = tg.filter((t) => t !== "enemy" && t !== "vs"); ctx.self.tags = pit ? [...rest, "enemy", "vs"] : rest; } } // THE PIT: other pilots' weapons find you as a target
  if (s.frame === "beetle" || s.frame === "gato") guardTick(ctx, s, now, m);
  if (s.frame === "gato" && !s.dead) lionBurstTick(ctx, s, now);
  if (s.frame === "gato" && s.rezWait && now >= (s.nextRezAt ?? 0)) { s.rezWait = false; clog(ctx, "KHELDIAN REZ READY", "#ffd84a", ctx.self.id); }
  if (s.frame === "gato" && !s.dead && now < (s.odUntil ?? 0)) tigerHeatTick(ctx, s, now);
  if (s.absorbs) absorbTick(s, now);
  if (s.frame === "gato" && !s.dead && s.hp > 0) { const R = FRAMES.gato?.modes?.[s.mode]?.regen; // LION's shield-style recharge (creator 2026-12-09)
    if (R && s.hp < s.maxHp && now - (s.hitAt ?? -1e9) > R.delayMs && now - (m.gRegen ?? 0) > 250) { m.gRegen = now; s.hp = Math.min(s.maxHp, s.hp + Math.max(1, Math.round(s.maxHp * R.perSec / 4))); if (!m.gRegenOn) { m.gRegenOn = true; snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-shield-recharge-hum.mp3", ctx.self.feetPosition, 0.6); } }
    else if (now - (s.hitAt ?? -1e9) <= (R?.delayMs ?? 0)) m.gRegenOn = false; }
  if (s.frame === "hiker") { const bn = ctx.place.players.some((p) => p.id !== ctx.self.id && p.state?.frame === "beetle"); if (!!s.beetleNear !== bn) { s.beetleNear = bn; clog(ctx, bn ? "BEETLEBIRDMAN ON THE FIELD · SLOT 3: GRENADE LAUNCHER" : "BEETLEBIRDMAN ON THE SHOULDER · SLOT 3: BEETLE BAZOOKA", "#ffd27a", ctx.self.id); } } // slot 3 swaps live (creator 2026-11-26)
  if (s.frame && !s.dead && now >= (s.chimeHold ?? 0)) { step(ctx, s, now, m); if(!s.menu) joust(ctx, s, now); drillRise(ctx, s, now, m); corkscrew(ctx, s, now, m); }
  if (m.revFrom != null || s.revving) rev(ctx, s, now, m, dt);
  if (m.galeFrom != null || m.galeId || s.galing) gale(ctx, s, now, m, dt);
  whipWrap(ctx, s, now, m);
  jetCarry(ctx, s, now);
  if (ctx.self.session.bumble) bumble(ctx, s, now);
  const ps = ctx.place.state; // round 8 cleared: the win line holds 6 s, then every pilot is back in the hangar (creator 2026-11-16)
  if (ps.phase === "won" && s.frame && now - ps.phaseAt > 6000 && s.wonAt !== ps.phaseAt) { s.wonAt = ps.phaseAt; s.frame = null; s.dead = false; }
  if (s.drillOut?.id && now - (m.drillChk ?? 0) > 200) { // the stuck drill: within reach, it comes back onto the arm
    m.drillChk = now; if (s.frame === "gate" && !s.dead && !ctx.self.grounded) { drillPull(ctx, s, now); if (!s.drillOut) return; } 
    const d = ctx.getObject(s.drillOut.id), me = ctx.self.feetPosition; // airborne: no weight on the legs, Azua pulls (creator 2026-11-25)
    if (!d) s.drillOut = null;
    else if (Math.hypot(d.feetPosition.x - me.x, d.feetPosition.z - me.z) < 3.2 && Math.abs(d.feetPosition.y - me.y) < 4) {
      s.drillOut = null; s.drillBackAt = now;
      quietEmit(ctx, "playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", position: d.feetPosition, volume: 0.8 });
      ctx.emit("damageNumber", { position: { ...d.feetPosition, y: d.feetPosition.y + 2 }, text: "DRILL RECOVERED", color: "#ff7a3a" });
      clog(ctx, "DRILL RECOVERED", "#ff7a3a", ctx.self.id);
      ctx.destroy(d.id);
    }
  }
  // Gate Robot's jet split: nothing lands while the three jets are apart
  // Gate 3's crazy heavy armor: every hit, from any source, lands at half (creator 2026-11-16: "like it always has a SKS Ace shield deployed")
  if (s.frame === "gate" && s.mode === 3 && !s.dead && typeof m.hpWas === "number" && s.hp < m.hpWas) {
    const back = Math.floor((m.hpWas - s.hp) / 2); s.hp += back;
    if (back > 0 && now - (m.armorAt ?? 0) > 400) { m.armorAt = now; const p = ctx.self.feetPosition; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 2.6, z: p.z }, text: `ARMOR -${back}`, color: "#9ad8ff" }, { audience: { player: ctx.self.id } }); }
    if (back > 0) clog(ctx, `KNIGHT ARMOR soaked half · ${(m.hpWas - s.hp).toLocaleString()} taken · ${Math.max(0, Math.round(s.hp)).toLocaleString()} HP`, "#9ad8ff", ctx.self.id, "g3armor", back);
  }
  if (s.frame === "mimi" && !s.dead) mimiCrystal(ctx, s, now, m);
  if (s.frame === "mimi" && !s.dead) mimiWings(ctx, s, now, m);
  // After Image: a hit has a chance to tear through an afterimage instead of the mech (creator 2026-11-16; 30% my pick)
  if (s.vision && !s.dead && typeof m.hpWas === "number" && s.hp < m.hpWas && ctx.random() < Math.min(PLAYER.vision?.maxDodge ?? 0.6, (PLAYER.vision?.dodge ?? 0.3) + (PLAYER.vision?.perMachDodge ?? 0.05) * Math.max(0, (s.mach ?? 1) - 1))) { // every mech now, climbing per mach step (creator 2026-12-08)
    const hpNow = s.hp; s.hp = m.hpWas; const p = ctx.self.feetPosition;
    ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 2.6, z: p.z }, text: "AFTERIMAGE!", color: "#ff6060" });
    clog(ctx, `AFTERIMAGE! · dodged ${(m.hpWas - hpNow).toLocaleString()} damage`, "#ff6060", ctx.self.id);
  }
  if (now < (s.splitUntil ?? 0) && typeof s.guardHp === "number" && s.hp < s.guardHp) {
    if (s.frame === "gate" && s.mode === 2 && !s.dead && s.hp < (m.hpWas ?? s.guardHp) && now - (m.slipAt ?? 0) > 180) { // samurai step slipped a hit: a red ghost stands where the blow landed and fades (creator 2026-11-30 yes; throttle my pick)
      m.slipAt = now; const p = ctx.self.feetPosition;
      quietEmit(ctx, "fx", { position: { x: p.x, y: p.y + 2, z: p.z }, script: SLIP_GHOST });
      quietEmit(ctx, "damageNumber", { position: { x: p.x, y: p.y + 3.4, z: p.z }, text: "SLIPPED", color: "#ff5050" });
    }
    s.hp = s.guardHp;
  }
  { const se = ctx.self.session; if (s.frame && !se.wasFramed && ctx.self.place !== "practice") { s.safeUntil = now + 3000; delete s.safeHp; } se.wasFramed = !!s.frame; } // launch shield: a fresh launch drops into a live wave, so 3 s untouchable (Savi 2026-11-22: test runs were dying on the drop)
  { const rid = ctx.place.state?.arcRunId, se = ctx.self.session; if (ctx.self.place === "arcade" && rid && s.frame) { // the After Action Report's tallies for this campaign run (creator 2026-11-25)
    if (s.aar?.run !== rid) { s.aar = { run: rid, frame: s.frame, mode: s.mode ?? 1, shotsR: 0, hitsR: 0, shotsM: 0, hitsM: 0, dmg: 0, taken: 0, deaths: 0, retreats: 0, repairs: 0, caches: 0, contacts: 0, kills: {}, ...(s.aarSeed ?? {}), run: rid, seeded: !!s.aarSeed, from: ctx.place.state?.arc?.idx ?? 0 }; delete s.aar._at; s.aarStages = s.aar.stages ?? []; delete s.aar.stages; s.aarSeed = null; se.aarIncSeen = { ...(s.aarInc ?? {}) }; se.aarF = s.firedAt; se.aarS = s.swingAt; se.aarHp = s.hp; se.aarD = s.deaths ?? 0; }
    else if (s.aarSeed && !s.screen && !s.arcadePlan && ctx.now() - (s.aarSeed._at ?? 0) > 20000) s.aarSeed = null; /* kept while a typed code waits in the menu for CONTINUE (Savi 2026-11-30, tester: the seed was dropped at the password box) */ // same run already counting: a code's report never leaks into a later fresh run
    const A = s.aar; if (A.stages) { s.aarStages = A.stages; delete A.stages; } // old saves: the list moves to its own key once
    { const I = s.aarInc ?? {}, L = se.aarIncSeen ?? (se.aarIncSeen = { ...I }); for (const k of Object.keys(I)) if (I[k] > (L[k] ?? 0)) { A[k] = (A[k] ?? 0) + I[k] - (L[k] ?? 0); L[k] = I[k]; } } // the sim's counts (contacts, retreats, caches, repairs) folded in here, where the report is written
    if (s.firedAt !== se.aarF) { se.aarF = s.firedAt; A.shotsR = (A.shotsR ?? 0) + 1; }
    if (s.swingAt !== se.aarS) { se.aarS = s.swingAt; A.shotsM = (A.shotsM ?? 0) + 1; }
    if (!s.dead && se.aarHp != null && s.hp < se.aarHp && now >= (s.safeUntil ?? 0)) A.taken = (A.taken ?? 0) + Math.round(se.aarHp - s.hp); se.aarHp = s.hp;
    if ((s.deaths ?? 0) !== se.aarD) { if ((s.deaths ?? 0) > se.aarD) A.deaths = (A.deaths ?? 0) + (s.deaths - se.aarD); se.aarD = s.deaths ?? 0; } } }
  if (ctx.self.place === "arcade" && typeof m.hpWas === "number" && s.hp < m.hpWas && !s.dead && now >= (s.safeUntil ?? 0)) { const DI = (ARC_YML.difficulty ?? []).find((d) => d.id === (ctx.place.state?.arc?.diff ?? ctx.place.state?.arcDiff))?.dmgIn ?? 1; if (DI !== 1) s.hp -= Math.round((m.hpWas - s.hp) * (DI - 1)); } // difficulty's damage taken, every hit's source at once (creator 2026-11-30)
  if (now < (s.safeUntil ?? 0) && !s.dead && s.hp < (s.safeHp ?? s.maxHp)) s.hp = s.safeHp ?? s.maxHp; // the shield holds the hp it rebooted with: a dry reboot stays at 25% (Savi 2026-11-26, player test: dry reboot showed full 6000)
  if (typeof m.hpWas === "number" && s.hp < m.hpWas && !s.dead) clog(ctx, `HP -${Math.round(m.hpWas - s.hp).toLocaleString()} · ${Math.max(0, Math.round(s.hp)).toLocaleString()} / ${(s.maxHp ?? 0).toLocaleString()} left`, "#ff8a8a", ctx.self.id, "hpnet", Math.round(m.hpWas - s.hp));
  m.hpWas = s.hp;
  // the last safe spot this stage (Savi 2026-11-26, tester: three legates on the drop point killed a rebooting pilot for 40 min): full-ish hp, unhurt 5 s, no hostile within 45 m, checked every 2 s
  if (ctx.self.place === "arcade" && !s.dead) { if (s.hp < (m.safeHp ?? 0)) m.safeHurt = now; m.safeHp = s.hp;
    if (now >= (m.safeCk ?? 0)) { m.safeCk = now + 2000; const arc = ctx.place.state.arc, key = arc ? `${ctx.place.state.arcRunId ?? ""}:${arc.idx}:${arc.mode ?? ""}` : null, fp = ctx.self.feetPosition;
      if (key !== m.safeKey) { m.safeKey = key; m.safe = null; }
      if (s.hp >= s.maxHp * 0.6 && now - (m.safeHurt ?? 0) > 5000 && ctx.self.grounded !== false && fp.y > -1 && !unsafeDrop(ctx,m,fp)) m.safe = { x: fp.x, y: fp.y + 1, z: fp.z }; } }
  const byFoe = s.hp<=0 && !s.dead && !!s.hitBy && s.hitBy !== ctx.self.id && now - (s.hitAt ?? -1e9) < 4000 && !ctx.place.players.some((q) => q.id === s.hitBy); // downed by an opponent: a fresh enemy blow, not a fall, hazard or a teammate (creator 2026-12-09)
  if (s.hp <= 0 && !s.dead && s.frame === "gato") { const ok = byFoe && gatoRez(ctx, s, now); ctx.log("gato down", { mode: s.mode, byFoe, hitBy: s.hitBy, age: now - (s.hitAt ?? -1e9), kind: s.hitKind, ready: now >= (s.nextRezAt ?? 0), rez: !!ok }); } // KHELDIAN REZ: drains the foes around her back to life, every 5 min (creator 2026-12-09)
  // A Story shoot-down copies only the visible shell. Reboot and unlocks remain the pilot’s.
  if (s.hp <= 0 && !s.dead && byFoe && ctx.place.state.arcStory) {
    const thief = ctx.getObject(s.hitBy);
    if (thief?.state.kind === 'facewearer' && !thief.state.dead) {
      const face = pspriteKey(s) ?? pspriteKey({...s,jets:false});
      if (face) ctx.emit('takeHost',{face,name:current(s)?.M?.name ?? current(s)?.F?.name ?? face},{to:thief.id});
    }
  }
  if (s.hp <= 0 && !s.dead) { if (s.frame === "gato") { s.rezBuff = 0; if (byFoe) { s.nextRezAt = 0; s.rezWait = false; } } /* only a shoot-down by foes readies the rez again (creator 2026-12-09) */ unplant(ctx, s); s.dead = true; s.deadAt = now; s.deaths = (s.deaths ?? 0) + 1; clog(ctx, `YOUR MECH IS DOWN · rebooting in ${Math.round(P.respawnMs / 1000)}s`, "#ff3030", ctx.self.id); clog(ctx, `${ctx.self.displayName ?? "a pilot"}'s ${current(s)?.F?.name ?? "robot"} went down`, "#ff6060"); ctx.emit("fx", { position: ctx.self.feetPosition, script: BOOM }); snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", ctx.self.feetPosition, 1); }
  if (s.dead && now - s.deadAt > (ctx.self.place === "arcade" ? Math.max(P.respawnMs, (s.downBay && s.bayDeadAt === s.deadAt ? s.downBay.until - s.deadAt : 6000)) : P.respawnMs)) { /* Arcade: the mech stays down, untouchable, until the repair bay screen lets go, then relaunches over the Arcadia (creator 2026-12-04: "indestructible until the control is given back") */ s.dead = false; clog(ctx, "REBOOTED · full HP, EN and ammo · 3s shield", "#3cff7a", ctx.self.id); s.hp = s.maxHp; s.safeUntil = now + 3000; s.en = s.maxEn; { const A = current(s)?.arms ?? []; s.rounds = A.find((a) => a.rounds)?.rounds ?? s.rounds; s.volAmmo = Object.fromEntries(Object.entries(current(s)?.F?.volleys ?? {}).map(([k, v]) => [k, v.ammo])); s.shells = A.find((a) => a.shells)?.shells ?? s.shells; s.knuckles = A.find((a) => a.knuckles)?.knuckles ?? s.knuckles; s.c4Ammo = 3; s.coins = 160; s.arrows = 20; } /* shot down = a fresh mech off the line, mags full (creator 2026-11-18) */ if (ctx.self.place === "arcade") arcReboot(ctx, s); s.safeHp = s.hp; ctx.self.feetPosition = ctx.self.place === "arena" ? (() => { const q = VS.spawns[Math.floor(ctx.random() * VS.spawns.length)]; return { x: q.x, y: 4, z: q.z }; })() : { x: 0, y: 1, z: 6 }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; if (ctx.self.place === "arcade") { let o = m.safe ?? { x: 0, y: 1, z: 6 };
      { const run=ctx.place.state.arc, sid=run?.core?.ship || run?.cmd?.ship; const sh = ctx.place.state.arcCrash && !ctx.place.state.arcCrash.done ? null : (sid && ctx.getObject(sid)) || ctx.query({ tags: ["arcship"] })[0]; // the SKS Arcadia relaunches its downed pilots off its flank (creator 2026-12-04: "when a mech gets shot down can the arcadia respawn it")
        if (sh && !sh.state?.dead) { const B = ctx.getObject(sh.id)?.bounds, c = B ? B.center : sh.feetPosition, top = B ? B.max.y : (sh.feetPosition.y ?? 0) + 8; // ON her roof, centre top, the moment control comes back (creator 2026-12-04: "launch ON the top of the ship")
          if (top > -20) { o = { x: c.x, y: top + 1.5, z: c.z }; s.launchHover = now + 4000; s.safeUntil = now + 4000; clog(ctx, "SKS ARCADIA · fresh mech launched off the flight deck", "#9fe3e8", ctx.self.id); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", position: o, volume: 0.8 }); } } } ctx.self.feetPosition = o; for (const f of ctx.query({ tags: ["arcfoe"], center: o, radius: 22 })) { if (f.state.dead || f.state.faction === "sks") continue; const dx = f.feetPosition.x - o.x, dz = f.feetPosition.z - o.z, d = Math.hypot(dx, dz) || 1; f.feetPosition = { x: o.x + (dx / d) * 28, y: f.feetPosition.y, z: o.z + (dz / d) * 28 }; } ctx.emit("shockwave", { position: o, speed: 30, thickness: 3, intensity: 0.8 }); } } // the reboot's shockwave throws anything camping the drop point 28 m back (Savi 2026-11-25, player test: an ace reaper sat on the respawn and killed a pilot every 3 s)
  const stamp = ctx.place.state.refill ?? 0;
  if (s.refilled !== stamp) { s.refilled = stamp; if (stamp) { s.en = s.maxEn; s.hp = Math.min(s.maxHp, s.hp + P.waveHeal); } }
  // the robot body other pilots see: follows the frame and Gate Robot's mode
  // mimi's wings (creator 2026-11-19): folded on the ground, tween open off it (a jump, a shove into the sky, a drop), fold back on landing.
  // the tween steps in quarters so the body rebuilds 4 times per swing, not every frame; 0.35 s a swing, my pick
  if (s.frame === "mimi") { m.airT = ctx.self.grounded ? 0 : (m.airT ?? 0) + dt; const goal = (m.airT ?? 0) > 0.12 ? 1 : 0; m.wing = (m.wing ?? 0) + Math.sign(goal - (m.wing ?? 0)) * Math.min(Math.abs(goal - (m.wing ?? 0)), dt / 0.35); }
  const wOpen = s.frame === "mimi" ? Math.round((m.wing ?? 0) * 4) / 4 : 0;
  if (s.chimeHand && (s.frame !== "beetle" || s.dead || s.menu || now < (s.chimeHold ?? 0))) s.chimeHand = false;
  if (s.chimeHold && (s.dead || !s.frame || now >= s.chimeHold || s.chimeHold - now > 24000)) s.chimeHold = 0;
  const bodyKey = s.frame ? `${ctx.self.place === "mirror" ? "M:" : ""}${s.frame}:${FRAMES[s.frame]?.modes ? s.mode ?? 1 : 1}:${s.jets ? 1 : 0}:${wOpen}:${s.form ?? ""}:${s.spaceMode ? 1 : 0}:${s.chimeHand && ctx.self.place === "mirror" ? 1 : 0}` : ""; // every moded frame (GatoRobo too) and JunkDog space mode repaint what others see
  if (m.body !== bodyKey + "") { m.body = bodyKey + ""; const art = s.frame && ctx.self.place !== "mirror" ? pspriteOf(s) : null; // the mirror hall shows the full 3D body so each mirror sees a real side // other pilots see the painted mech, weapons in hand (creator 2026-12-03); a frame with no paint keeps the block body
    ctx.self.primitive = s.frame && !art ? { kind: "scripted", script: "scripts/mech-body.js", params: { frame: s.frame, mode: s.frame === "gate" || s.frame === "gato" ? s.mode ?? 1 : 1, jets: !!s.jets, open: wOpen, chimes: !!s.chimeHand, form: s.form ?? null, remap: null } } : null;
    pspriteSet(ctx, s, art); }
  m.t += dt;
  if (s.jets && (s.dead || s.frame !== "gate")) s.jets = false;
  if (now - (m.halbChk ?? 0) > 200) { m.halbChk = now; const ho = s.frame === "gate" && s.mode === 3 && halberdOut(ctx); if (!!s.halbOut !== ho) s.halbOut = ho; } // the HUD's empty hand
  if (s.jets && m.t > 0.25) { const J = FRAMES.gate.jetBurst; s.en = Math.max(0, Math.round((s.en - (J.forms?.[s.jetForm]?.enPerSec ?? J.enPerSec) * m.t) * 10) / 10); m.t = 0; if (s.en <= 0) { clog(ctx, "JET BURST · EN out", "#ff9a30", ctx.self.id); jetsOff(ctx, s, now, FRAMES.gate); } }
  if (s.form === "jet" && m.t > 0.25) { const jd = FRAMES.sun?.forms?.jet?.enPerSec ?? 1.5; s.en = Math.max(0, Math.round((s.en - jd * m.t) * 10) / 10); m.t = 0; // SUN JET burns EN slowly, no regen in the air (creator 2026-11-28: "1 and a half EN per sec")
    if (s.en <= 0 && !s.dead) { s.form = s.formPrev ?? null; s.formPrev = null; s.weapon = s.weaponPrev ?? 1; s.formAt = Math.round(now); snd(ctx, "cdn/moodboard-scifi-neon/sfx-jet-split-combine-whoosh-clank.mp3", me(ctx), 0.6); clog(ctx, "SUN JET · EN out · landed", "#ff9a30", ctx.self.id, "sunjet"); } }
  if (m.t > 0.25 && ctx.self.session.runHeld && !(s.frame === "gate" && s.mode === 2 && !s.jets) /* samurai runs free (creator 2026-12-06) */ && !ctx.self.session.vernier && !s.dead && s.form !== "jet" && !s.jets) { s.en = Math.max(0, Math.round((s.en - (P.runEn ?? 5) * m.t) * 10) / 10); } // regen still runs below (creator 2026-12-06: samurai drained to empty) // HELD BOOST RUN (creator 2026-12-03: "when dashing the use of EN should exceed the regen by a slight amount ... specifically while holding it"): no regen while held, runEn 5/s vs enRegen 4/s
  if (m.t > 0.25 && ctx.self.session.vernier && !s.dead && s.form !== "jet" && !s.jets) { s.en = Math.max(0, Math.round((s.en - (P.vernierEn ?? 1.5) * m.t) * 10) / 10); m.t = 0; } // VERNIERS (creator 2026-11-29): flying eats EN a little faster than it recharges: no regen, 1.5 EN/s net (Savi's pick, rules.yml vernierEn)
  if (m.t > 0.25) { if (!s.dead && s.en < s.maxEn) s.en = Math.min(s.maxEn, Math.round((s.en + P.enRegen * m.t * (s.frame === "djinn" && s.wishRave && now >= s.wishRave.from && now < s.wishRave.until ? (current(s)?.F?.wishRave?.enRegen ?? 1) : 1)) * 10) / 10); m.t = 0; } // the djinn's overdrive recharges EN double (creator 2026-12-08)
  { const S = s.frame === "gate" && s.mode === 2 && s.ownSel ? current(s)?.M?.self : null, fl = !!(S?.flurry && !s.dead && m.cutHeld && m.cutFrom != null && now - m.cutFrom >= S.flurry.afterMs && s.en >= S.flurry.en);
    if (!!s.cutting !== fl) s.cutting = fl;
    if (fl) samuraiCut(ctx, s, now, m); }
  const frac = s.hp / s.maxHp;
  const vignette=s.dead ? 0.6 : frac < 0.3 ? 0.3 : 0;
  if (ctx.self.vignette !== vignette) ctx.self.vignette=vignette;
}

// THE MECH OTHERS SEE (creator 2026-12-03): one sprite child per pilot, art from scripts/lib/data/psprites.yml, hidden in your own first person
function pspriteKey(s) { const A = PSPR.art ?? {}, f = s.frame;
  if (s.jets) return A[`${f}:jets`] ? `${f}:jets` : null; // Gate JETS: no paint yet → the 3D body folds into the three jets, never a standing robot in the sky
  for (const k of [s.form && `${f}:${s.form}`, s.spaceMode && `${f}:space`, `${f}:${FRAMES[f]?.modes ? s.mode ?? 1 : 1}`, f]) if (k && A[k]) return k;
  return null; }
function pspriteOf(s) { const k = pspriteKey(s); return k ? { art: PSPR.art[k], key: k } : null; }
function pspriteSet(ctx, s, art) {
  const id = ctx.self.id + "/psprite", cur = ctx.getObject(id);
  if (!art) { if (cur) ctx.destroy(id); return; }
  const h = (FRAMES[s.frame]?.modes?.[s.mode ?? 1]?.eye ?? FRAMES[s.frame]?.eye ?? 4) * (PSPR.tall ?? 1.25), w = s.form === "tank" ? h * 1.4 : h;
  const spr = { texture: art.art, size: [w, h], billboard: "yaw", cutout: true, lit: false }; // state.key: mech-anim swaps in that key's fire/melee pose rows
  if (cur) { cur.sprite = spr; cur.state = { key: art.key, base: art.art }; cur.feetPosition = { x: 0, y: 0, z: 0 }; return; }
  ctx.spawn({ id: "psprite", parent: ctx.self.id, scope: "session", physics: "none", castShadow: false, visibleInFirstPerson: false, feetPosition: { x: 0, y: 0, z: 0 }, sprite: spr, state: { key: art.key, base: art.art } });
}
const CRYSTAL_FX = `fx
pop shard burst=28 on=sphere(1.5) life=.5..1 v=sdir()*(6..12)+up(2) size=.15..0.35 acc=grav()*.6+drag(1.2) col=hdr(2.4,.7,2.8)>hdr(.9,.3,1.4) a=1>.6:1>0 sz=$size rot=spin(4) r=sprite(soft-disc,add)
pop glow burst=1 life=.35 size=1 r=light(<1,.4,.9>,40*(1>0),18)`;
const FIELD_FX = `fx
pop spark burst=18 on=disc(7) life=.4..0.8 v=up(2..5) size=.1..0.22 acc=drag(1.5) col=hdr(2.6,.9,2)>hdr(1.4,.3,.2) a=1>0 sz=$size r=sprite(ember,add,velocity,.03)`;
// Mimi's crystal (creator 2026-11-17): a share of every hit soaks into it as charge; each second the charge heals the mech
// and, standing on the ground, burns every mech within the field; G blows it (special kind crystal). numbers in frames.yml, my picks
function mimiCrystal(ctx, s, now, m) {
  const K = current(s)?.F?.crystal ?? FRAMES.mimi?.crystal; if (!K) return;
  if (typeof s.crystal !== "number") s.crystal = 0;
  if (typeof m.hpWas === "number" && s.hp < m.hpWas) {
    const soak = Math.floor((m.hpWas - s.hp) * K.soak);
    if (soak > 0) { s.hp += soak; s.crystal = Math.min(K.max, Math.round(s.crystal + soak / K.perCharge));
      if (now - (m.cryAt ?? 0) > 400) { m.cryAt = now; const p = ctx.self.feetPosition; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 3, z: p.z }, text: `CRYSTAL SOAK ${soak}`, color: "#ff8ad8" }, { audience: { player: ctx.self.id } }); }
      clog(ctx, `CRYSTAL soaked ${soak.toLocaleString()} · charge ${s.crystal}`, "#ff8ad8", ctx.self.id, "mimicry", soak); }
  }
  if (now - (m.cryTick ?? 0) < K.everyMs) return; m.cryTick = now;
  const C = s.crystalAt, me = ctx.self.feetPosition, inRing = !!C && Math.hypot(me.x - C.x, me.z - C.z) <= K.field.radius;
  const amp = inRing && s.crystal >= K.fireAt; if (!!s.amped !== amp) s.amped = amp; // fire magic only standing in her own ring
  if (!C || s.crystal <= 0) return;
  if (inRing && s.hp < s.maxHp) { s.hp = Math.min(s.maxHp, s.hp + K.heal); s.crystal = Math.max(0, s.crystal - K.healCost); }
  for (const pl of ctx.place.players) { // allies in the ring heal too
    if (pl.id === ctx.self.id || !pl.state?.frame || pl.state.dead || Math.hypot(pl.feetPosition.x - C.x, pl.feetPosition.z - C.z) > K.field.radius) continue;
    if ((pl.state.hp ?? 0) < (pl.state.maxHp ?? 0)) pl.state.hp += Math.min(K.heal, pl.state.maxHp - pl.state.hp);
  }
  const SP = current(s)?.special, es = ctx.query({ tags: ["enemy"], center: C, radius: K.field.radius }).filter((e) => !e.state?.dead);
  if (es.length) {
    for (const e of es) { hurt(ctx, ctx.self.id, e.id, K.field.damage, undefined, true, "CRYSTAL FIELD"); e.state.slowUntil = now + K.everyMs + 300; e.state.slowMul = SP?.slow ?? 0.55; }
    s.crystal = Math.max(0, s.crystal - K.field.cost); ctx.emit("fx", { position: { x: C.x, y: C.y + 0.2, z: C.z }, script: FIELD_FX });
  }
}
function unplant(ctx, s) { if (s.crystalId) ctx.destroy(s.crystalId); s.crystalId = null; s.crystalAt = null; s.amped = false; }
const CRYSTAL_HUM = `fx
pop mote rate=?mobile:6|12 on=disc(7) life=1.2..2 v=up(.6..1.4) size=.06..0.12 acc=curl(.4) col=hdr(2.4,.8,2.2) a=0>.2:1>.7:.8>0 sz=$size r=sprite(soft-disc,add)
pop shine rate=4 on=sphere(.6).c(1.6) life=.6..1 v=up(.4) size=.18..0.3 col=hdr(3,1.2,2.6) a=0>.3:.9>0 sz=$size*(1>.4) r=sprite(soft-disc,add)`;

// Gate 2's drill held revving: F held after a DRILL SPIN keeps it screaming, grinding every mech in reach
// and burning EN each second (creator 2026-11-16: 5 EN/s; dps 1600 and 9 m reach are my pick)
function rev(ctx, s, now, m, dt) {
  const A = s.frame && !s.dead ? current(s)?.arms?.[s.weapon - 1] : null, R = A?.spin?.hold;
  const on = !!(R && m.revFrom != null && m.revHeld && !s.ownSel && !s.armGate && s.en >= R.enPerSec * R.tickMs / 1000 && !drillGone(ctx, s));
  if (on !== !!s.revving) { s.revving = on; m.revT = 0; if (!on) m.revFrom = null; }
  if (!on) return;
  m.revT = (m.revT ?? 0) + dt; if (m.revT * 1000 < R.tickMs) return;
  const k = m.revT; m.revT = 0;
  s.en = Math.max(0, Math.round((s.en - R.enPerSec * k) * 10) / 10);
  const me = ctx.self.feetPosition;
  for (const e of ctx.query({ tags: ["enemy"], radius: R.reach + 3 })) {
    if (e.state.dead) continue;
    hurt(ctx, ctx.self.id, e.id, Math.round(R.dps * k), { x: e.feetPosition.x, y: e.feetPosition.y + 1.5, z: e.feetPosition.z }, undefined, "DRILL ARM[spinning]");
    ctx.emit("fx", { position: { x: e.feetPosition.x, y: e.feetPosition.y + 1.5, z: e.feetPosition.z }, script: SPARKS, params: { r: 1.2, g: 3, b: 4 } });
  }
  if (now - (m.revSnd ?? 0) > 900) { m.revSnd = now; snd(ctx, "cdn/moodboard-realistic-gritty/sfx-drill-burrow-into-rock-grind.mp3", { x: me.x, y: me.y + 5, z: me.z }, 0.6, 1.3); }
}

// Gate 2's storm held (creator 2026-11-23, reshaped 2026-11-24): keep fire down after a GATE TORNADO and the storm stops
// spraying and becomes one HORIZONTAL tornado spun out of the drill head, still joined to it, its far end reaching
// forward at the tornado's travel speed (hold.speed) to hold.range. Everything along it grinds and shocks; EN burns each
// second like the drill. Let go, swap or run dry and it breaks apart.
const GALE = `fx
local
pop funnel rate=?low:180|380 life=.45..0.8 ph=0..6.283 u=0..1 pos=orbit(.35+$u*3.2,10-$u*3,$ph,<0,0,-1>*$u*%len|8,<0,0,1>) size=.7..1.5 col=<.7,.85,1>><.35,.5,.9> a=0>.15:.75>.7:.5>0 sz=$size*(.6>1.4)*(.5+$u) rot=spin(1.2) r=sprite(smoke-puff,alpha)
pop arcs rate=?low:60|140 life=.2..0.4 ph=0..6.283 u=0..1 pos=orbit(.3+$u*3,14,$ph,<0,0,-1>*$u*%len|8,<0,0,1>) size=.1..0.2 col=hdr(.6,1.8,4.5) a=(1>.8:.9>0)*flick(14,.5) sz=$size r=sprite(ember,add,velocity,.12)
pop core rate=?low:40|90 life=.3..0.5 u=0..1 pos=<0,0,-1>*$u*%len|8 size=.4..0.8 col=hdr(.8,1.6,3) a=.5>0 sz=$size*(.6+$u) r=sprite(soft-disc,add)
pop glow n=1 pos=<0,0,-1>*%len|8*.5 r=light(<.4,.7,1>,40,26)`;
function galeTip(ctx, s, aim) {
  const me = ctx.self.feetPosition, eye = current(s)?.F?.eye ?? 6, k = eye / 6.4;
  return { x: me.x + aim.x * 1.8 * k - aim.z * 0.9 * k, y: me.y + eye * 0.72, z: me.z + aim.z * 1.8 * k + aim.x * 0.9 * k }; // the drill arm's head, right side
}
function gale(ctx, s, now, m, dt) {
  const W = s.frame && !s.dead ? current(s)?.arms?.[s.weapon - 1] : null, H = W?.hold && W?.storm ? W.hold : null;
  const on = !!(H && m.galeFrom != null && m.fireHeld && m.galeW === s.weapon && !s.ownSel && s.en >= H.enPerSec * H.tickMs / 1000 && now - m.galeFrom >= H.delayMs);
  const me = ctx.self.feetPosition;
  if (!on) {
    if (m.galeId) { const g = ctx.getObject(m.galeId); if (g && m.galeEnd) ctx.emit("fx", { position: m.galeEnd, script: BOOM }); if (g) ctx.destroy(m.galeId); m.galeId = null; s.galing = false; }
    if (s.galing) s.galing = false;
    if (!m.fireHeld) m.galeFrom = null;
    return;
  }
  const aim = m.aim ?? { x: 0, z: -1 }, tip = galeTip(ctx, s, aim), yaw = Math.atan2(-aim.x, -aim.z) * 180 / Math.PI;
  if (!m.galeId) { m.galeD = 3; m.galeLen = 3; m.galeT = 0; s.galing = true;
    m.galeId = ctx.spawn({ tags: ["gale"], physics: "none", scope: "session", lifetime: 60, interpolation: null, feetPosition: tip, rotation: yaw, fx: { script: GALE, params: { len: 3 } } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-plasma-tornado-whirl-crackle.mp3", me, 0.8, 0.8); clog(ctx, "GATE TORNADO · it holds its shape", "#7fd0ff", ctx.self.id); }
  m.galeD = Math.min(H.range, (m.galeD ?? 3) + H.speed * dt); // the far end runs out at the tornado's own speed, the near end never leaves the drill
  const L = m.galeD, end = { x: tip.x + aim.x * L, y: tip.y, z: tip.z + aim.z * L }; m.galeEnd = end;
  if (now - (m.galeMv ?? 0) > 60) { m.galeMv = now; const g = ctx.getObject(m.galeId);
    if (g) { g.feetPosition = tip; g.rotation = yaw; if (L - (m.galeLen ?? 0) >= 2 || (L >= H.range && m.galeLen < H.range)) { m.galeLen = L; g.fx = { script: GALE, params: { len: Math.round(L * 10) / 10 } }; } } }
  m.galeT = (m.galeT ?? 0) + dt; if (m.galeT * 1000 < H.tickMs) return;
  const k = m.galeT; m.galeT = 0;
  s.en = Math.max(0, Math.round((s.en - H.enPerSec * k) * 10) / 10);
  const mid = { x: (tip.x + end.x) / 2, y: me.y, z: (tip.z + end.z) / 2 };
  for (const e of ctx.query({ tags: ["enemy"], center: mid, radius: L / 2 + H.radius + 3 })) {
    if (e.state.dead || e.id === ctx.self.id) continue;
    const px = e.feetPosition.x - tip.x, pz = e.feetPosition.z - tip.z, along = px * aim.x + pz * aim.z;
    if (along < -1 || along > L + 1) continue;
    const r = Math.abs(px * aim.z - pz * aim.x), rad = 0.4 + (H.radius - 0.4) * Math.min(1, Math.max(0, along / Math.max(L, 1))) + 1.5; // the funnel widens toward its far end
    if (r > rad) continue;
    const at = { x: e.feetPosition.x, y: e.feetPosition.y + 1.5, z: e.feetPosition.z };
    hurt(ctx, ctx.self.id, e.id, Math.round(H.dps * k), at, undefined, `${W.name}[vortex]`);
    e.state.stunUntil = Math.max(e.state.stunUntil ?? 0, now + H.stun);
    burstArt(ctx, { position: at, script: SPARKS, params: { r: 1.2, g: 3, b: 4 } });
  }
  if (now - (m.galeSnd ?? 0) > 1100) { m.galeSnd = now; snd(ctx, "cdn/moodboard-scifi-neon/sfx-plasma-tornado-whirl-crackle.mp3", end, 0.6, 0.85); }
}

// footsteps: a walking robot thuds once a stride, and every thud may land on a smaller mech underfoot (creator 2026-11-16)
function step(ctx, s, now, m) {
  const S = PLAYER.stomp, c = current(s), v = ctx.self.velocity; if (!c?.F?.eye || !v) return;
  if (s.menu || HGLOCK(ctx)) { m.stepAt = null; return; } // paused: not one footstep (creator 2026-11-29)
  const sp = Math.hypot(v.x, v.z);
  if (sp < 1.5 || !ctx.self.grounded) { m.stepAt = null; return; }
  { const JF = c.F.forms?.[s.form]; if (s.form === "jet" || JF?.fly || s.jets || now < (s.splitUntil ?? 0) || now < (s.dodgeUntil ?? 0) && c.F.dodge?.name === "SUN JET") { m.stepAt = null; return; } } // a jet rolls on air, not feet: no footstep thud or stomp (creator 2026-11-30)
  const every = Math.max(S.minStepMs, Math.min(S.maxStepMs, c.F.eye * S.stepPerEye / sp * 1000));
  if (m.stepAt == null) { m.stepAt = now; return; }
  if (now - m.stepAt < every) return;
  m.stepAt = now;
  const TF = c.F.forms?.[s.form];
  if (TF?.treads) { m.stepAt = now - every + 520; quietEmit(ctx, "playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-tank-engine-deep-diesel-rumble-with-treads.mp3", position: ctx.self.feetPosition, volume: 0.6, pitch: 0.75 + Math.min(0.15, sp / 120), follow: true }); stomp(ctx, s, now, c); return; } // treads, not feet (creator 2026-11-28)
  const big = Math.min(1, c.F.eye / 6.4);
  quietEmit(ctx, "playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-giant-mech-footstep-heavy-thud.mp3", position: ctx.self.feetPosition, volume: 0.25 + big * 0.35, pitch: 1.25 - big * 0.4 + ctx.random() * 0.08 });
  if (c.F.eye >= 5) ctx.emit("screenShake", { intensity: 0.05 * big, duration: 0.12 }, { audience: { player: ctx.self.id } });
  stomp(ctx, s, now, c);
}
// the joust (creator 2026-11-16, Joust-style): coming down onto any mech from above always stomps it, any size, and bounces you off
function joust(ctx, s, now) {
  const v = ctx.self.velocity; if (!v || ctx.self.grounded || v.y > -3) return;
  const c = current(s); if (!c?.F?.eye) return;
  const me = ctx.self.feetPosition;
  for (const id of ctx.query({ tags: ["enemy"], radius: 14, select:"ids" })) {
    const e=ctx.getObject(id); if(!e) continue;
    if (e.state.dead || now < (e.state.stompSafe ?? 0)) continue;
    const E = sized(ENEMIES[e.state.kind], e.state.size); if (!E) continue;
    const pos=e.feetPosition, top = pos.y + E.height, d = Math.hypot(pos.x - me.x, pos.z - me.z);
    if (d > E.radius + 1.5 || me.y < top - 1.5 || me.y > top + 1) continue;
    e.state.stompSafe = now + PLAYER.stomp.cooldownMs;
    stompHit(ctx, s, c, e, E, "stepped on");
    if (e.state.kind === "trooper") quietEmit(ctx, "playSound", { clip: "/cdn/value.3e4afcf048664499ad14a604e8a7506fd4d0bd4b04ce9a4288865fc9fc4a2a13.mp3", position: e.feetPosition, volume: 1.2, maxDistance: 120 }); // the strix pilot's outrage (creator 2026-11-16)
    ctx.self.velocity = { x: v.x, y: 12, z: v.z };
    return;
  }
}
// the stomp: a mech smaller than this robot under its feet; the closer to your size, the likelier the step lands
function stomp(ctx, s, now, c) {
  const S = PLAYER.stomp;
  const me = ctx.self.feetPosition, myH = c.F.eye * 1.15, foot = Math.max(S.footMin, myH * S.footFrac);
  for (const e of ctx.query({ tags: ["enemy"], radius: foot + 6 })) {
    if (e.state.dead || now < (e.state.stompSafe ?? 0)) continue;
    const E = sized(ENEMIES[e.state.kind], e.state.size); if (!E) continue; // every mech can be stepped on, a bigger one too (creator 2026-11-18)
    const d = Math.hypot(e.feetPosition.x - me.x, e.feetPosition.z - me.z);
    if (d > foot + E.radius || e.feetPosition.y > me.y + Math.min(E.height, myH) * 0.6 + 1) continue;
    const chance = E.height >= myH ? S.minChance : Math.max(S.minChance, Math.min(S.maxChance, E.height / myH)); // a bigger mech: the lowest odds (my pick)
    if (ctx.random() >= chance) continue; // a missed step costs nothing: the next stride rolls again
    const o = ctx.getObject(e.id); if (o) o.state.stompSafe = now + S.cooldownMs;
    stompHit(ctx, s, c, e, E, "stepped on");
    return;
  }
}
function stompHit(ctx, s, c, e, E, verb) {
  const S = PLAYER.stomp;
  {
    const weight = Math.round(S.weightPerM3 * c.F.eye ** 3), dmg = Math.round((c.melee?.damage ?? 1000) * S.crit + weight);
    const at = { x: e.feetPosition.x, y: e.feetPosition.y + 0.4, z: e.feetPosition.z };
    hurt(ctx, ctx.self.id, e.id, dmg, at, true, "STOMP");
    ctx.emit("damageNumber", { position: { ...at, y: at.y + E.height }, value: dmg, text: `STOMP! ${dmg}`, color: "#ffd84a", crit: true, size: 1.6 });
    clog(ctx, `${ctx.self.displayName ?? "a pilot"}'s ${c.F?.name ?? "robot"} ${verb} ${E.name} for ${dmg} damage`, "#ffd84a", undefined, `stomp:${e.id}`); // the whole arena reads it (creator 2026-11-16)
    ctx.emit("squash", { target: e.id + "/art", axis: "y", intensity: 0.6, duration: 0.3 });
    ctx.emit("shockwave", { position: at, speed: 18, thickness: 1, intensity: 0.7 });
    burstArt(ctx, { position: at, script: BOOM }, true);
    quietEmit(ctx, "playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", position: at, pitch: 0.6, volume: 1 });
    ctx.emit("screenShake", { intensity: 0.6, duration: 0.3 }, { audience: { player: ctx.self.id } });
    ctx.emit("hitstop", { duration: 0.06 }, { audience: { player: ctx.self.id } });
  }
}

// MIMIC GRENADE: charging adds a little damage, a full charge doubles it (creator 2026-11-17); the mimic turns to face the mech and throws
function mimicThrow(ctx, s, MG, input, now) {
  const k = Math.min(1, (now - s.mimicFrom) / MG.chargeMs), max = k >= 1; s.mimicFrom = null; s.nextMimicAt = now + MG.rateMs; s.mimicAt = Math.round(now);
  const mq = Math.max(1, Math.floor(k * 4 + 1e-6)), dmg = Math.round(MG.damage * mq); // quarters of charge = 1x each, crit chain on top (creator 2026-11-27)
  const ray = getInputRay(ctx, input), o = ray ? ray.origin : me(ctx), d = ray ? ray.direction : { x: 0, y: 0, z: -1 };
  const from = { x: o.x + d.x * 2.5, y: o.y + d.y * 2.5 - 0.6, z: o.z + d.z * 2.5 };
  ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: from, rotation: rotationFromDirection(d), scale: max ? 1.35 : 1,
    children: [
      { feetPosition: { x: 0, y: -0.45, z: 0 }, primitive: { kind: "sphere", radius: 0.45, widthSegments: 14, heightSegments: 10 }, material: { color: "#1c1c22", metalness: 0.6, roughness: 0.35 } },
      { feetPosition: { x: 0, y: 0, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.06, radiusBottom: 0.06, height: 0.25 }, material: { color: "#8a6a3a" } },
      { feetPosition: { x: 0, y: 0.25, z: 0 }, primitive: { kind: "sphere", radius: 0.12 }, material: { color: "#ffb040", emissive: max ? "#ff4fb4" : "#ff8a20", emissiveIntensity: 6 } }],
    behavior: "scripts/rocket-punch.js", state: { name: `${max ? "MIMIC GRENADE MAX" : "MIMIC GRENADE"}[q${mq}]`, vel: { x: d.x * MG.speed, y: d.y * MG.speed, z: d.z * MG.speed }, ownerId: ctx.self.id, damage: dmg, splash: max ? MG.splash * 1.4 : MG.splash, pierce: MG.pierce ? { chance: max ? MG.pierce.maxChance : MG.pierce.chance, mul: MG.pierce.mul, glance: MG.pierce.glance } : null } });
  snd(ctx, "cdn/moodboard-toon-vibrant/sfx-rocket-punch-launch-whoosh.mp3", me(ctx), 0.7, max ? 0.85 : 1.15);
  ctx.emit("damageNumber", { position: { x: from.x + d.x * 2, y: from.y + 0.6, z: from.z + d.z * 2 }, text: `x${mq}${max ? " MAX!" : ""}`, color: max ? "#ff4fb4" : "#ffd27a" }, { audience: { player: ctx.self.id } });
  clog(ctx, `MIMIC GRENADE · ${max ? "MAX" : Math.round(k * 100) + "% charge"} x${mq} · ${dmg.toLocaleString()}`, "#ff8ad8", ctx.self.id);
}
// MINI MECHS: three fly out of Mimi's pack, a machine gun, a baby laser and a little missile launcher (creator 2026-11-17)
function launchMinis(ctx, s, W, now) {
  if (now < (s.nextMiniAt ?? 0)) { if (now - (s.dryLogAt ?? 0) > 1500) { s.dryLogAt = now; clog(ctx, `MINI MECHS RETURNING · ${Math.ceil((s.nextMiniAt - now) / 1000)}s`, "#ff8ad8", ctx.self.id); } return; }
  if (s.en < W.en) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me(ctx), 0.5); return; }
  s.en -= W.en; s.nextMiniAt = now + W.rateMs; s.minisAt = Math.round(now); s.firedAt = now;
  const p = ctx.self.feetPosition, K = FRAMES.mimi.drones;
  ["gun", "laser", "missile"].forEach((kind, i) => ctx.spawn({ tags: ["minimech"], lifetime: K.lifeMs / 1000 + 1, scope: "session", castShadow: true,
    feetPosition: { x: p.x, y: p.y + 4, z: p.z }, physics: { body: "kinematic", collider: "sphere" }, children: miniBody(i, kind),
    behavior: "scripts/mini-mech.js", state: { ownerId: ctx.self.id, slot: i, kind, hp: K.hp, born: Math.round(now) } }));
  snd(ctx, W.sound, me(ctx), 0.6, 1.5);
  ctx.emit("damageNumber", { position: { ...me(ctx), y: me(ctx).y + 2.5 }, text: "MINI MECHS, GO!", color: "#ff8ad8" });
  clog(ctx, "MINI MECHS LAUNCHED · gun, laser, missile · 20s", "#ff8ad8", ctx.self.id);
}

// MIMIC'S LOOT: with empty hands, fire sends the mimic to rip the weapon off the nearest fresh wreck; then fire uses it till it breaks
function lootFire(ctx, s, W, ray, f, pressed, now) {
  const o = ray.origin, d = ray.direction;
  if (!s.loot) {
    if (!pressed) return;
    s.nextShotAt = now + 500;
    let best = null, bs = -1e9;
    for (const e of ctx.query({ tags: ["enemy"], center: ctx.self.feetPosition, radius: W.grab })) {
      if (!e.state?.dead || !W.loot[e.state.kind] || e.state.looted) continue;
      const v = { x: e.feetPosition.x - o.x, z: e.feetPosition.z - o.z }, l = Math.hypot(v.x, v.z) || 1, sc = (v.x * f.x + v.z * f.z) / l * 30 - l; // in front and close wins
      if (sc > bs) { bs = sc; best = e; }
    }
    if (!best) { clog(ctx, "MIMIC: nothing to steal · kill a mech and grab from its wreck", "#ff8ad8", ctx.self.id); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", o, 0.5); return; }
    const L = W.loot[best.state.kind]; best.state.looted = true;
    s.loot = { kind: best.state.kind, uses: L.uses, at: Math.round(now) };
    const at = { x: best.feetPosition.x, y: best.feetPosition.y + 2, z: best.feetPosition.z };
    beam(ctx, { x: o.x, y: o.y - 0.8, z: o.z }, at, { color: "#ff8ad8", width: 0.12, life: 0.3 });
    burstArt(ctx, { position: at, script: SPARKS, params: hex(L.color) });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", at, 0.8, 1.3);
    ctx.emit("damageNumber", { position: at, text: `STOLE ${L.name}!`, color: "#ff8ad8" }, { audience: { player: ctx.self.id } });
    clog(ctx, `MIMIC stole a ${L.name} · ${L.uses} uses`, "#ff8ad8", ctx.self.id);
    return;
  }
  const L = W.loot[s.loot.kind]; if (!L) { s.loot = null; return; }
  if (L.use !== "shoot" && !pressed) return; // swings and shells are one per press
  s.nextShotAt = now + L.rateMs; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  if (L.use === "swing") {
    const yaw0 = Math.atan2(-d.x, -d.z) * 180 / Math.PI;
    ctx.emit("slash", { position: { x: o.x + d.x * 3, y: o.y - 0.3, z: o.z + d.z * 3 }, size: L.reach, shape: "crescent", color: L.color, rotation: { yaw: yaw0, roll: s.shot % 2 ? 35 : -35 } });
    const hits = hitArc(ctx, s, L, f, o, (t, at) => {
      hurt(ctx, ctx.self.id, t.id, L.damage, at, undefined, `${L.name}[mimic]`);
      if (L.stun) t.state.stunUntil = ctx.now() + L.stun;
      if (L.knock && t.velocity) { t.velocity = { x: t.velocity.x + f.x * L.knock, y: Math.max(t.velocity.y, 4), z: t.velocity.z + f.z * L.knock }; fling(ctx, t, f.x * L.knock, 4, f.z * L.knock, L.knock); }
      burstArt(ctx, { position: at, script: SPARKS, params: hex(L.color) });
    });
    snd(ctx, hits ? "cdn/moodboard-realistic-gritty/sfx-mech-heavy-punch-metal-thud.mp3" : "cdn/moodboard-realistic-gritty/sfx-heavy-chain-swing-whoosh.mp3", o, 0.8);
    if (hits) ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } });
  } else if (L.use === "shoot") {
    const from = { x: o.x + d.x * 1.5, y: o.y - 0.5, z: o.z + d.z * 1.5 };
    const hit = raycast(ctx, o, d, { distance: L.range, ignoreEntities: [ctx.self.id], excludeTags: ["minimech", "projectile"] });
    const end = hit ? hit.position : { x: o.x + d.x * L.range, y: o.y + d.y * L.range, z: o.z + d.z * L.range };
    const t = hit?.id ? ctx.getObject(hit.id) : null;
    if (t?.tags?.includes("enemy") && !t.state.dead) hurt(ctx, ctx.self.id, t.id, L.damage, hit.position, undefined, `${L.name}[mimic]`); else if (hit?.id) strikeBit(ctx, hit.id, L.damage, hit.position, ctx.self);
    if (hit) burstArt(ctx, { position: hit.position, script: SPARKS, params: hex(L.color) });
    beam(ctx, from, end, { color: L.color, width: 0.14, life: 0.08 });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3", o, 0.6, 1.3);
  } else {
    const from = { x: o.x + d.x * 2.5, y: o.y - 0.5, z: o.z + d.z * 2.5 };
    ctx.spawn({ tags: ["projectile"], lifetime: 4, physics: "none", feetPosition: from, primitive: { kind: "sphere", radius: 0.5 }, material: { color: L.color, emissive: L.color, emissiveIntensity: 5 },
      behavior: "scripts/rocket-punch.js", state: { name: `${L.name}[mimic]`, vel: { x: d.x * L.speed, y: d.y * L.speed, z: d.z * L.speed }, ownerId: ctx.self.id, damage: L.damage, splash: L.splash } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3", o, 0.5, 1.6);
    ctx.emit("screenShake", { intensity: 0.2, duration: 0.15 }, { audience: { player: ctx.self.id } });
  }
  s.loot = { ...s.loot, uses: s.loot.uses - 1 };
  s.lootLast = s.loot.kind;
  if (s.loot.uses <= 0) { clog(ctx, `${L.name} BROKE · the mimic tosses it`, "#ff8ad8", ctx.self.id); s.loot = null; }
}

// MIMI's two shoulder wing fans (creator 2026-11-17): a mech pressed against her back is cut by the crystal blades. numbers in frames.yml, my picks
function mimiWings(ctx, s, now, m) {
  const K = FRAMES.mimi.wings; if (!K || now < (m.wingAt ?? 0)) return;
  m.wingAt = now + K.everyMs;
  const p = ctx.self.feetPosition, y = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180, fx = -Math.sin(y), fz = -Math.cos(y);
  for (const e of ctx.query({ tags: ["enemy"], center: p, radius: K.reach + 3 })) {
    if (e.state?.dead) continue;
    const dx = e.feetPosition.x - p.x, dz = e.feetPosition.z - p.z, l = Math.hypot(dx, dz) || 1;
    if ((dx * fx + dz * fz) / l > -0.35) continue; // only behind her
    const at = { x: p.x - fx * 1.5, y: p.y + 4, z: p.z - fz * 1.5 };
    hurt(ctx, ctx.self.id, e.id, K.damage, at, true, "MINI WINGS[back contact]");
    burstArt(ctx, { position: at, script: SPARKS, params: { r: 1.6, g: 2.6, b: 4 } });
    snd(ctx, "cdn/moodboard-realistic-gritty/sfx-blade-slash-metal-heavy.mp3", at, 0.5, 1.4);
  }
}

// GATOROBO (creator 2026-12-04): Kajune Mizuki's Kheldian power suit. GOLDEN ABSORB (lion) and DRAIN ROAR (sabertooth) take attack and
// defense from every foe in reach (foe.state.sap) and hand them to her, one stack per foe, each fading after absorb.seconds;
// TIGER CANNON spends nothing of them but hits by how many she holds right now: real robot, medium, super robot tiers. Numbers frames.yml gato
const GOLD_FX = `fx
pop ring burst=?mobile:50|110 life=.45..0.7 at=disc(.3).c(1) v=sdir()*(%spd|18) size=.18..0.34 col=<%r|1,%g|.82,%b|.25>*4 a=1>0 sz=$size r=sprite(ember,add,velocity,.06)
pop glow burst=1 life=.5 g=1>0 at=disc(.01).c(1) r=light(<1,.8,.3>,$g*70,%rad|14)`;
// a drain feeds her (creator 2026-12-09): each foe drained in Lion or Sabertooth heals and refills EN
function gatoDrain(ctx, s, n, A) {
  if (!(A.drainModes ?? []).includes(s.mode)) return;
  const hp = Math.round((s.maxHp ?? 0) * (A.drainHp ?? 0) * n), en = (A.drainEn ?? 0) * n, maxEn = s.maxEn ?? FRAMES.gato?.en ?? 999;
  if (hp) s.hp = Math.min(s.maxHp, s.hp + hp); if (en) s.en = Math.min(maxEn, (s.en ?? 0) + en);
  const p = ctx.self.feetPosition; ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 3, z: p.z }, text: `+${hp} HP · +${en} EN`, color: "#7dff9a" }, { audience: { player: ctx.self.id } });
}
function absorbTick(s, now) {
  const L = s.absorbs; if (!L.length || L[0] > now) return;
  const keep = L.filter((t) => t > now), A = FRAMES.gato?.absorb ?? {};
  s.absorbs = keep.length ? keep : null; s.absorbBuff = keep.length ? Math.min(A.cap ?? 0.6, +(keep.length * (A.perFoe ?? 0.1)).toFixed(2)) : 0;
}
function gatoArt(ctx, s, c, W, f, eye, now) {
  if ((s.en ?? 0) < (W.en ?? 0)) { snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); return false; }
  const A = FRAMES.gato?.absorb ?? {}, p = ctx.self.feetPosition, mid = { x: p.x, y: p.y + (c.M?.eye ?? 1.5) * 0.6, z: p.z };
  s.en -= W.en ?? 0;
  if (W.kind === "elementBeam") { // LION's hand beam (creator 2026-12-09): a snipe from the fist, a new element every shot
    const el = W.elements[Math.floor(ctx.random() * W.elements.length)], a3 = ctx.self.session.aim3 ?? { x: f.x, y: 0, z: f.z }, dl = Math.hypot(a3.x, a3.y, a3.z) || 1, d = { x: a3.x / dl, y: a3.y / dl, z: a3.z / dl };
    const from = { x: eye.x + d.x * 1.2 - f.z * 0.4, y: eye.y - 0.35, z: eye.z + d.z * 1.2 + f.x * 0.4 }, e = aimedEnemy(ctx, d, eye, W.range, 0.985);
    let to = { x: eye.x + d.x * W.range, y: eye.y + d.y * W.range, z: eye.z + d.z * W.range };
    if (e) { const E = ctx.getObject(e.id), at = E?.bounds?.center ?? { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z }; to = at;
      if (E && hurt(ctx, ctx.self.id, e.id, W.damage, at, undefined, `${W.name}[${el.name.toLowerCase()}]`) !== false) { element(ctx, E, at, el, f, now); burstArt(ctx, { position: at, script: SPARKS, params: hex(el.color) }); ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.8 }, text: el.name, color: el.color }); } }
    beam(ctx, from, to, { color: el.color, width: W.width ?? 0.22, life: 0.14 });
    s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.swingKick = false; s.swingArt = null;
    ctx.emit("cameraPunch", { direction: { x: -d.x, y: 0, z: -d.z }, intensity: 0.3 }, { audience: { player: ctx.self.id } });
    snd(ctx, W.sound ?? "cdn/moodboard-scifi-neon/sfx-getter-beam-roaring-blast.mp3", eye, 0.7, 1.4);
    clog(ctx, `${W.name} · ${el.name}`, el.color, ctx.self.id, "lbeam");
    return true;
  }
  if (W.kind === "goldenRush") { // LION's G (creator 2026-12-09 yes): a mach dash through a line of foes, sipping attack and defense from each
    const L = W.length ?? 26, st = { ...p }, end = { x: p.x + f.x * L, y: p.y, z: p.z + f.z * L };
    let n = 0;
    for (const e of ctx.query({ tags: ["enemy"], radius: L + 4, center: p })) {
      if (e.state?.dead || e.id === ctx.self.id) continue;
      const q = e.feetPosition, k = Math.max(0, Math.min(1, ((q.x - st.x) * f.x + (q.z - st.z) * f.z) / L)), cx = st.x + f.x * L * k, cz = st.z + f.z * L * k;
      const E = ctx.getObject(e.id), r = E?.bounds ? Math.max(E.bounds.size.x, E.bounds.size.z) / 2 : 1;
      if (Math.hypot(q.x - cx, q.z - cz) - r > (W.width ?? 3)) continue;
      const at = E?.bounds?.center ?? { x: q.x, y: q.y + 2, z: q.z };
      if (hurt(ctx, ctx.self.id, e.id, W.damage, at, undefined, W.name) === false) continue;
      e.state.sap = { m: A.sap ?? 0.15, until: now + (A.seconds ?? 10) * 1000 };
      if (E?.velocity) { E.velocity = { x: E.velocity.x - f.z * 6, y: 6, z: E.velocity.z + f.x * 6 }; }
      burstArt(ctx, { position: at, script: BOOM }, true); ctx.emit("squash", { target: e.id, axis: "y", intensity: 0.35, duration: 0.25 });
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.6 }, text: "SIPPED", color: "#ffd84a" });
      n++;
    }
    if (n) gatoDrain(ctx, s, n, A);
    if (n) { const keep = (s.absorbs ?? []).filter((x) => x > now); for (let i = 0; i < n; i++) keep.push(now + (A.seconds ?? 10) * 1000); keep.sort((a, b) => a - b); while (keep.length > 12) keep.shift(); s.absorbs = keep; s.absorbBuff = Math.min(A.cap ?? 0.6, +(keep.length * (A.perFoe ?? 0.1)).toFixed(2)); }
    const v = ctx.self.velocity; ctx.self.velocity = { x: f.x * (W.speed ?? 70), y: Math.max(v.y, 1), z: f.z * (W.speed ?? 70) };
    for (let i = 0; i <= 5; i++) { const k = i / 5; ctx.emit("fx", { position: { x: st.x + f.x * L * k, y: mid.y, z: st.z + f.z * L * k }, script: GOLD_FX, params: { spd: 4, rad: 6, r: 1, g: 0.82, b: 0.25 } }); }
    s.swing = (s.swing ?? 0) + 1; s.swingAt = now; s.swingKick = false; s.swingArt = null;
    ctx.emit("cameraPunch", { direction: { x: f.x, y: 0, z: f.z }, intensity: 0.8 }, { audience: { player: ctx.self.id } });
    if (n) ctx.emit("hitstop", { duration: 0.05 }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", mid, 1, 1.2);
    clog(ctx, `${W.name} · ${n} sipped${n ? ` · ABSORB x${s.absorbs.length}` : ""}`, "#ffd84a", ctx.self.id, "grush");
    return true;
  }
  if (W.kind === "absorb") {
    let n = 0;
    for (const e of ctx.query({ tags: ["enemy"], radius: W.radius, center: p })) {
      if (e.state?.dead || e.id === ctx.self.id) continue;
      const E = ctx.getObject(e.id), at = E?.bounds?.center ?? { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z };
      if (hurt(ctx, ctx.self.id, e.id, W.damage ?? 0, at, undefined, W.name) === false) continue; // an ally, a watcher, a phased ghost: nothing to take
      e.state.sap = { m: A.sap ?? 0.15, until: now + (A.seconds ?? 10) * 1000 };
      if (W.stunMs) e.state.stunUntil = Math.max(e.state.stunUntil ?? 0, now + W.stunMs);
      ctx.emit("damageNumber", { position: { ...at, y: at.y + 1.6 }, text: W.stunMs ? "DRAINED · STUNNED" : "ABSORBED", color: W.color ?? "#ffd84a" });
      ctx.emit("flash", { target: e.id, color: W.color ?? "#ffd84a", duration: 0.35 });
      n++;
    }
    if (n) gatoDrain(ctx, s, n, A);
    const keep = (s.absorbs ?? []).filter((t) => t > now);
    for (let i = 0; i < n; i++) keep.push(now + (A.seconds ?? 10) * 1000);
    keep.sort((a, b) => a - b); while (keep.length > 12) keep.shift();
    s.absorbs = keep.length ? keep : null; s.absorbBuff = Math.min(A.cap ?? 0.6, +(keep.length * (A.perFoe ?? 0.1)).toFixed(2));
    const col = W.color === "#c89a3a" ? { r: 0.9, g: 0.6, b: 0.2 } : { r: 1, g: 0.82, b: 0.25 };
    ctx.emit("fx", { position: mid, script: GOLD_FX, params: { spd: W.radius * 1.3, rad: W.radius, ...col } });
    ctx.emit("shockwave", { position: mid, speed: W.radius * 2, thickness: 1.2, intensity: 0.5 });
    ctx.emit("screenShake", { intensity: W.stunMs ? 0.5 : 0.25, duration: 0.3 }, { audience: { player: ctx.self.id } });
    snd(ctx, W.sound ?? "cdn/moodboard-painterly-fantasy/sfx-golden-shield-dome-raise-resonant-hum.mp3", mid, 0.9, W.stunMs ? 0.7 : 1.1);
    clog(ctx, `${W.name} · ${n} drained · ABSORB x${keep.length} +${Math.round((s.absorbBuff ?? 0) * 100)}%`, W.color ?? "#ffd84a", ctx.self.id, "gabs");
    return true;
  }
  // TIGER CANNON: one great beam down the look line; what it strikes and what stands round the impact is floored in place
  const C = c.M?.cannon ?? FRAMES.gato.modes[3].cannon, held = (s.absorbs ?? []).filter((t) => t > now).length;
  let T = C.tiers[0]; for (const x of C.tiers) if (held >= x.from) T = x;
  const topT = C.tiers[C.tiers.length - 1], dmg = T.damage + (T === topT ? Math.max(0, held - topT.from) * (C.perExtra ?? 0) : 0);
  const a3 = ctx.self.session.aim3 ?? { x: f.x, y: 0, z: f.z }, dl = Math.hypot(a3.x, a3.y, a3.z) || 1, d = { x: a3.x / dl, y: a3.y / dl, z: a3.z / dl };
  const hit = raycast(ctx, eye, d, { distance: C.range, ignoreEntities: [ctx.self.id] });
  const end = hit?.position ?? { x: eye.x + d.x * C.range, y: eye.y + d.y * C.range, z: eye.z + d.z * C.range }, len = hit?.distance ?? C.range;
  let n = 0;
  for (const e of ctx.query({ tags: ["enemy"], radius: len + C.radius, center: eye })) {
    if (e.state?.dead || e.id === ctx.self.id) continue;
    const E = ctx.getObject(e.id), at = E?.bounds?.center ?? { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z };
    const vx = at.x - eye.x, vy = at.y - eye.y, vz = at.z - eye.z, pr = Math.max(0, Math.min(len, vx * d.x + vy * d.y + vz * d.z));
    const off = Math.hypot(vx - d.x * pr, vy - d.y * pr, vz - d.z * pr), nearEnd = Math.hypot(at.x - end.x, at.y - end.y, at.z - end.z);
    if (off > 2.5 && nearEnd > C.radius) continue;
    const k = off <= 2.5 ? 1 : 1 - 0.5 * Math.min(1, nearEnd / C.radius);
    if (hurt(ctx, ctx.self.id, e.id, Math.round(dmg * k), at, undefined, `${W.name}[blast]`) === false) continue;
    e.state.stunUntil = Math.max(e.state.stunUntil ?? 0, now + C.downMs); e.state.downUntil = now + C.downMs; // KNOCKDOWN: floored where it stood, no throw (creator)
    ctx.emit("squash", { target: e.id, axis: "y", intensity: 0.5, duration: C.downMs / 1000 });
    ctx.emit("damageNumber", { position: { ...at, y: at.y + 2 }, text: "KNOCKDOWN", color: C.color });
    n++;
  }
  const from = { x: eye.x + d.x * 1.2, y: eye.y - 0.35, z: eye.z + d.z * 1.2 };
  beam(ctx, from, end, { color: C.color, width: T.name === "SUPER" ? 2.2 : T.name === "MEDIUM" ? 1.6 : 1.1, life: 0.5 });
  ctx.emit("fx", { position: end, script: BIGBOOM });
  ctx.emit("shockwave", { position: end, speed: 30, thickness: 2, intensity: 0.8 });
  ctx.emit("screenShake", { intensity: 0.6, duration: 0.4 }, { audience: { player: ctx.self.id } });
  ctx.emit("cameraPunch", { direction: { x: 0, y: 0.3, z: -1 }, intensity: 1.4 }, { audience: { player: ctx.self.id } });
  ctx.emit("damageNumber", { position: { ...end, y: end.y + 3 }, text: `TIGER CANNON · ${T.name} TIER`, color: C.color, crit: true, size: 1.3 });
  snd(ctx, W.sound ?? "cdn/moodboard-scifi-neon/sfx-getter-beam-roaring-blast.mp3", eye, 1, 0.8);
  clog(ctx, `TIGER CANNON · ${T.name} · ${held} absorbed · ${n} floored`, C.color, ctx.self.id, "tcan");
  return true;
}

// HALO GUARD (creator 2026-11-18): BEETLEBIRDMAN's divine shield on RB.
// a press flashes full shield for parryMs: a shot bounces back at its shooter, a blow goes back into the part that threw it (combat.parryBack, enemy-shot.js).
// held past holdMs the gold dome stands: it takes guard.mul of each hit and the rest comes out of its own pool, which cracks at zero.
// a clean parry tops the pool back up, so tapping into the hits is what keeps it standing
const HALO = `fx
pop ring burst=36 life=.25..0.4 at=disc(.1).c(1) v=sdir()*(9..13) size=.12..0.22 col=hdr(5,3.6,1.4)>hdr(1.6,.9,.2) a=1>0 sz=$size r=sprite(ember,add,velocity,.05)
pop glow burst=1 life=.3 g=1>0 at=disc(.01).c(1) r=light(<1,.8,.4>,$g*60,9)`;
const CRACK = `fx
pop shard burst=40 life=.5..0.9 at=disc(.4).c(1) v=sdir()*(4..8)+up(2) size=.08..0.16 spin=-8..8 acc=grav() col=hdr(2.4,1.7,.6) a=1>0 sz=$size rot=$age*$spin r=sprite(ember,add,velocity,.03)`;
const DOME_ARCS = `fx
pop arc rate=?mobile:40|80 on=sphere(1.7).c(1.7) life=.06..0.14 v=sdir()*(5..9) size=.05..0.09 col=hdr(5,3.8,1.4)>hdr(2.4,1.2,.3) a=flick(24,.6) sz=$size r=sprite(ember,add,velocity,.08)
pop glint rate=6 on=sphere(1.7).c(1.7) life=.2..0.35 size=.3..0.5 col=hdr(3,2.2,.8) a=1>0 sz=$size r=sprite(soft-disc,add)`;
function guardInput(ctx, s, G, input, now, eye, B = "melee") { // B: the button that raises it (GATOROBO's tiger: R / LB)
  if (FRAMES[s.frame]?.chimes) {
    const up = !!(input.pressed[B] || input.held[B]);
    if (up !== !!s.chimeHand) s.chimeHand = up;
    if (input.pressed[B]) ringTingsha(ctx, s, FRAMES[s.frame].chimes, now);
  }
  const gs = (ctx.self.session.guard ??= {});
  if (!input.held[B]) gs.from = null;
  if (now < (s.guardBroken ?? 0)) {
    if (input.pressed[B]) { clog(ctx, "HALO GUARD CRACKED · it re-forms in a moment", "#ffb070", ctx.self.id, "gcrack"); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", eye, 0.5); }
    if (s.shielding) s.shielding = false; return;
  }
  if (input.pressed[B]) {
    gs.from = now;
    if (now >= (s.nextParryAt ?? 0)) {
      s.nextParryAt = now + G.parryCooldownMs; s.parry = true; s.parryAt = now;
      ctx.after(G.parryMs / 1000, "parryEnd", { at: now });
      const p = ctx.self.feetPosition;
      ctx.emit("fx", { position: { x: p.x, y: p.y + 0.4, z: p.z }, script: HALO });
      if (s.chimeAt !== now) snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-halo-shield-flash-shimmer-bright-chime.mp3", eye, 0.8, 0.95 + ctx.random() * 0.1);
    }
  }
  const hold = !!input.held[B] && gs.from != null && now - gs.from >= G.holdMs;
  if (hold !== !!s.shielding) { s.shielding = hold; if (hold) snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-golden-shield-dome-raise-resonant-hum.mp3", eye, 0.6); }
}
export function parryEnd(ctx, { at }) { const s = ctx.self.state; if (s.parryAt === at && s.parry) s.parry = false; }
function guardTick(ctx, s, now, m) {
  const G = guardOf(s); if (!G) { if (s.shielding) s.shielding = false; if (s.parry) s.parry = false; m.ghp = null; dome(ctx, m, false); return; } // GATOROBO out of tiger mode: no dome
  if (s.guard == null) s.guard = G.hp;
  if (s.dead) { if (s.shielding) s.shielding = false; m.ghp = null; dome(ctx, m, false); return; }
  const hp = s.hp ?? 0;
  if (m.ghp != null && hp < m.ghp && s.shielding) { // the dome took a share; the rest came out of the guard pool
    const absorbed = Math.round((m.ghp - hp) * (1 / G.mul - 1));
    s.guard = Math.max(0, s.guard - absorbed); m.gHit = now;
    if (s.guard <= 0) {
      s.shielding = false; s.guardBroken = now + G.brokenMs;
      const p = ctx.self.feetPosition; ctx.emit("fx", { position: { x: p.x, y: p.y + 0.6, z: p.z }, script: CRACK });
      snd(ctx, "cdn/moodboard-realistic-gritty/sfx-glass-dome-shatter-crack-burst.mp3", p, 0.9);
      ctx.emit("screenShake", { intensity: 0.4, duration: 0.3 }, { audience: { player: ctx.self.id } });
      clog(ctx, `HALO GUARD SHATTERED · back in ${(G.brokenMs / 1000).toFixed(0)}s`, "#ffb070", ctx.self.id);
    }
  }
  m.ghp = hp;
  const pr = s.parried ?? 0; if (m.gpar != null && pr > m.gpar) { s.guard = Math.min(G.hp, s.guard + G.parryRefill * (pr - m.gpar)); m.gHit = now - G.regenDelayMs; } m.gpar = pr;
  if (!s.shielding && s.guard < G.hp && now >= (s.guardBroken ?? 0) && now - (m.gHit ?? 0) > G.regenDelayMs && now - (m.gReg ?? 0) > 250) { m.gReg = now; s.guard = Math.min(G.hp, s.guard + Math.round(G.regen / 4)); }
  dome(ctx, m, !!(s.shielding || s.parry));
}
function dome(ctx, m, on) { // the gold dome other pilots see; your own screen gets the HUD's gold rim instead
  let d = m.dome ? ctx.getObject(m.dome) : null;
  if (!d && on) { m.dome = ctx.spawn({ parent: ctx.self.id, scope: "session", physics: "none", castShadow: false, visibleInFirstPerson: false, feetPosition: { x: 0, y: -0.3, z: 0 },
    primitive: { kind: "sphere", radius: 1.7 }, material: { color: "#ffd27a", emissive: "#ffb040", emissiveIntensity: 2, transparent: true, opacity: 0.18, depthWrite: false }, fx: { script: DOME_ARCS } }); d = ctx.getObject(m.dome); }
  if (d && d.visible !== on) d.visible = on;
}

// the IRL track's start line: the middle of the road, square down -Z, standing still, so a straight-held stick runs true (creator 2026-11-21)
export const TRACK_START = { x: 0, y: 0.2, z: 40 };
function trackStart(ctx, s, now, quiet) {
  ctx.self.feetPosition = { ...TRACK_START }; ctx.self.velocity = { x: 0, y: 0, z: 0 };
  ctx.self.rotation = { yaw: 0 }; s.lookReq = { yaw: 0, at: Math.round(now) + 1 };
  const w = ctx.self.session["player.js"]; if (w) { w.pDist = 0; w.pTop = 0; }
  if (!quiet) { clog(ctx, "BACK ON THE START LINE", "#ffd84a", ctx.self.id, "trreset"); quietEmit(ctx, "playSound", { clip: "cdn/moodboard-scifi-neon/sfx-weapon-switch-clack.mp3", position: ctx.self.feetPosition, volume: 0.5 }, { audience: { player: ctx.self.id } }); }
}

// Gate 1's coin shot is a push between two weights (creator 2026-11-21): the coin's force against the heavier of the mech it hits
// or the ground close underfoot. Lighter than what you push on: you slide back. A max shot fired standing launches you into flight.
function coinRecoil(ctx, s, k, dir, struck, heavy, now) {
  const CW = PLAYER.coinWeight, c = current(s), me = ctx.self.feetPosition, v = ctx.self.velocity ?? { x: 0, y: 0, z: 0 };
  const eyeH = c?.F?.eye ?? 4, myW = PLAYER.stomp.weightPerM3 * eyeH ** 3 * (heavy ? CW.heavyMul : 1);
  const force = CW.force[0] + (CW.force[1] - CW.force[0]) * k;
  let foeW = 0;
  for (const id of struck) { const e = ctx.getObject(id), E = e && sized(ENEMIES[e.state.kind], e.state.size); if (E) foeW = Math.max(foeW, PLAYER.stomp.weightPerM3 * E.height ** 3); }
  const down = raycast(ctx, { x: me.x, y: me.y + 0.3, z: me.z }, { x: 0, y: -1, z: 0 }, { distance: CW.groundNear + 0.3, ignoreEntities: [ctx.self.id] });
  const grounded = !!ctx.self.grounded, near = grounded || !!down;
  // a steelpush (creator 2026-11-21, "like Mistborn"): a max coin anchored in something solid within reach, the ground, a wall, a heavier mech,
  // throws the whole machine straight back along the aim. dv = impulse / mass: heavy stores weight into the push (x heavyForce) but carries x heavyMul the mass
  // anchors (creator 2026-11-21, Allomancy): ground, walls, enemies, burning wrecks, obstacles, loose objects, metal attacks (fists, axes, missiles);
  // energy bolts, acid and effects carry no metal. both ends share the push by weight: a fixed anchor throws you whole, a light one flies off instead
  const aim = raycast(ctx, { x: me.x, y: me.y + eyeH, z: me.z }, dir, { distance: CW.anchorRange, ignoreEntities: [ctx.self.id], bodies: "all", excludeTags: CW.unanchored });
  let anchorW = aim ? Infinity : foeW, held = null;
  // a slug or shell in flight is steel too: the nearest one on the coin's line, closer than the wall, is the anchor; it's light, so it goes back where it came from
  const eyeP = { x: me.x, y: me.y + eyeH, z: me.z };
  let slug = null, slugD = aim?.distance ?? CW.anchorRange;
  for (const q of ctx.query({ tags: ["slug"], center: eyeP, radius: CW.anchorRange })) {
    const o = ctx.getObject(q.id); if (!o || o.state.done || o.state.ownerId === ctx.self.id) continue;
    const rx = q.feetPosition.x - eyeP.x, ry = q.feetPosition.y - eyeP.y, rz = q.feetPosition.z - eyeP.z, along = rx * dir.x + ry * dir.y + rz * dir.z;
    if (along <= 0 || along >= slugD) continue;
    if (Math.hypot(rx - dir.x * along, ry - dir.y * along, rz - dir.z * along) < (o.state.slug === "shell" ? 2.2 : 1.5)) { slug = o; slugD = along; }
  }
  if (slug && k >= 1) {
    const sw = slug.state.w ?? 2, share = sw / (sw + myW), dv0 = CW.launchUp * (heavy ? CW.heavyForce / CW.heavyMul : 1), sp = Math.max(CW.slugBack, Math.hypot(slug.state.vel.x, slug.state.vel.y, slug.state.vel.z));
    slug.state.vel = { x: dir.x * sp, y: dir.y * sp, z: dir.z * sp }; slug.state.reflected = true; slug.state.skip = [ctx.self.id]; slug.state.ownerId = ctx.self.id;
    slug.state.dmg = Math.round(slug.state.dmg * (heavy ? 2 : 1.5)); slug.rotation = { lookAt: { x: slug.feetPosition.x + dir.x, y: slug.feetPosition.y + dir.y, z: slug.feetPosition.z + dir.z }, include: ["yaw", "pitch"] };
    ctx.self.velocity = { x: v.x - dir.x * dv0 * share, y: v.y - dir.y * dv0 * share, z: v.z - dir.z * dv0 * share };
    ctx.emit("damageNumber", { position: slug.feetPosition, text: slug.state.slug === "shell" ? "SHELL PUSHED BACK!" : "SLUG PUSHED BACK!", color: "#ffd84a", crit: true });
    ctx.emit("fx", { position: slug.feetPosition, script: SPARKS, params: { r: 5, g: 3.6, b: 1 } });
    quietEmit(ctx, "playSound", { clip: "cdn/moodboard-scifi-neon/sfx-bullet-whizz-ricochet-near-miss.mp3", position: slug.feetPosition, pitch: 0.7 });
    clog(ctx, `STEELPUSH · ${slug.state.slug} sent back`, "#ffd84a", ctx.self.id, "slugpush");
    return;
  }
  if (aim?.id) {
    const o = ctx.getObject(aim.id), E = o?.state?.kind && ENEMIES[o.state.kind] ? sized(ENEMIES[o.state.kind], o.state.size) : null;
    if (E) { anchorW = PLAYER.stomp.weightPerM3 * E.height ** 3; held = o; }
    else if (o && o.physics?.body === "dynamic") { anchorW = (o.measure?.mass ?? 60) * CW.kgToWeight; held = o; }
  } else if (foeW > 0) held = ctx.getObject(struck[0]);
  if (k >= 1 && anchorW > 0) {
    const share = anchorW === Infinity ? 1 : anchorW / (anchorW + myW);
    const dv0 = CW.launchUp * (heavy ? CW.heavyForce / CW.heavyMul : 1), dv = dv0 * share; s.heavyUntil = 0; s.coinLaunchAt = now;
    if (held && share < 1) { // the anchor's half of the push: it flies along the coin's line
      const dvA = Math.min(CW.shoveMax, dv0 * (1 - share) * (myW / anchorW));
      if (held.state?.kind) { held.state.shoveUntil = now + 900; held.velocity = { x: dir.x * dvA, y: Math.max(2, dir.y * dvA), z: dir.z * dvA }; fling(ctx, held, dir.x * dvA, Math.max(2, dir.y * dvA), dir.z * dvA, dvA); }
      else ctx.emit("impulse", { target: held.id, impulse: { x: dir.x * dvA * (held.measure?.mass ?? 60), y: dir.y * dvA * (held.measure?.mass ?? 60), z: dir.z * dvA * (held.measure?.mass ?? 60) } });
    }
    ctx.self.velocity = { x: v.x - dir.x * dv, y: Math.max(v.y, 0) - dir.y * dv, z: v.z - dir.z * dv };
    const at = aim?.position ?? me;
    ctx.emit("shockwave", { position: at, speed: 22, thickness: 1.2, intensity: 0.6 });
    burstArt(ctx, { position: at, script: BOOM }, true);
    ctx.emit("damageNumber", { position: { x: me.x, y: me.y + eyeH + 1, z: me.z }, text: heavy ? "HEAVY PUSH!" : "COIN PUSH!", color: "#ffd84a" }, { audience: { player: ctx.self.id } });
    snd(ctx, "cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3", me, 1, 0.7);
    ctx.emit("cameraPunch", { direction: dir, intensity: 1.2 }, { audience: { player: ctx.self.id } });
    return;
  }
  const brace = Math.max(foeW, near ? myW * 1.01 : 0); // the ground under you: you can't push the planet away, so the push comes back
  if (brace <= myW) return; // nothing heavier to push against: the coin carries it all
  const sp = Math.min(CW.pushMax, CW.pushScale * force / myW * (brace > myW ? 1 : 0));
  if (sp < 0.5) return;
  ctx.self.velocity = { x: v.x - dir.x * sp, y: Math.max(v.y, -dir.y * sp * 0.5), z: v.z - dir.z * sp };
  if (sp > 4) ctx.emit("damageNumber", { position: { x: me.x, y: me.y + eyeH + 1, z: me.z }, text: foeW > myW ? "PUSHED BACK" : "RECOIL", color: "#ffd84a" }, { audience: { player: ctx.self.id } });
}

// SUN JET carry (creator 2026-11-28: "the jet can't kick either... have the jet try to carry though since it is extra big"): melee grabs the nearest foe under the nose, it hangs under the hull stunned; melee again, a form change or 8 s drops it, and the fall hurts by height. Reach 9 m, 8 s, my picks
const CARRY = { reach: 9, maxMs: 8000, below: 3.2, fwd: 2.5, dropPerM: 260 };
function jetGrab(ctx, s, now) {
  const m = (ctx.self.session.gun ??= { t: 0 }); s.nextSwingAt = now + 400;
  if (m.carry) { jetDrop(ctx, s, m, now, true); return; }
  const me = ctx.self.worldFeetPosition, t = ctx.query({ tags: ["enemy"], center: me, radius: CARRY.reach + 4 }).find((q) => !q.state?.dead && !q.state?.boss && (q.state?.hp ?? 1) > 0 && !q.state?.ally && !q.state?.giant);
  if (!t) { clog(ctx, "SUN JET · nothing under the nose to carry", "#9fe3e8", ctx.self.id, "jetcarry"); snd(ctx, "cdn/moodboard-scifi-neon/sfx-energy-empty-click.mp3", me, 0.4); return; }
  m.carry = { id: t.id, at: now, top: me.y };
  snd(ctx, "cdn/moodboard-scifi-neon/sfx-magnetic-pull-hum-whoosh.mp3", me, 0.8); ctx.emit("shake", { target: t.id, intensity: 0.3, duration: 0.3 });
  clog(ctx, "SUN JET · CARRYING · melee again to drop it", "#ffd84a", ctx.self.id, "jetcarry");
}
function jetDrop(ctx, s, m, now, said) {
  const g = m.carry; m.carry = null; const t = g && ctx.getObject(g.id); if (!t) return;
  const tp = t.worldFeetPosition ?? t.feetPosition, gh = ctx.place.terrain?.heightAt?.(tp.x, tp.z) ?? 0, h = Math.max(0, tp.y - (Number.isFinite(gh) ? gh : 0));
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + 900);
  if (h > 2) hurt(ctx, ctx.self.id, t.id, Math.round(h * CARRY.dropPerM), { x: tp.x, y: tp.y, z: tp.z }, undefined, "SUN JET[drop]");
  if (said) clog(ctx, h > 2 ? `SUN JET · DROPPED from ${Math.round(h)} m` : "SUN JET · set it down", "#ffd84a", ctx.self.id, "jetcarry");
}
function jetCarry(ctx, s, now) {
  const m = ctx.self.session.gun, g = m?.carry; if (!g) return;
  const t = ctx.getObject(g.id);
  if (s.form !== "jet" || s.dead || !t || t.state?.dead || (t.state?.hp ?? 1) <= 0 || now - g.at > CARRY.maxMs) { jetDrop(ctx, s, m, now, !!t); return; }
  const me = ctx.self.worldFeetPosition, yaw = (ctx.self.camera?.rotation?.yaw ?? 0) * Math.PI / 180;
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + 400);
  t.feetPosition = { x: me.x - Math.sin(yaw) * CARRY.fwd, y: me.y - CARRY.below, z: me.z - Math.cos(yaw) * CARRY.fwd };
  t.velocity = { x: 0, y: 0, z: 0 };
}

// SUN WHIP wrap (creator 2026-11-28): the trigger held after a hit keeps the whip round them; they are pinned and the sun-hot chain burns (fire). Let go, swap, drift out of reach or 4 s: it lets go
function whipWrap(ctx, s, now, m) {
  const g = m?.wrap; if (!g) return;
  const c = current(s), W = c.arms[(s.weapon ?? 1) - 1], R = W?.wrap, t = ctx.getObject(g.id);
  const me = ctx.self.worldFeetPosition, tp = t?.worldFeetPosition ?? t?.feetPosition;
  if (!R || s.dead || !m.fireHeld || s.weapon !== g.w || !t || t.state?.dead || (t.state?.hp ?? 1) <= 0 || !tp || Math.hypot(tp.x - me.x, tp.z - me.z) > (W.reach ?? 10) * 1.4 || now - g.at > (R.maxMs ?? 4000)) { m.wrap = null; return; }
  t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + 350); // pinned while wrapped
  if (now < g.next) return; g.next = now + (R.tickMs ?? 250);
  const at = { x: tp.x, y: tp.y + 2, z: tp.z };
  hurt(ctx, ctx.self.id, t.id, Math.round((R.dps ?? 1600) * (R.tickMs ?? 250) / 1000), at, undefined, "SUN WHIP[burn]");
  burstArt(ctx, { position: at, script: SPARKS, params: hex("#ff8a30") });
  ctx.emit("shake", { target: t.id, intensity: 0.15, duration: 0.25 });
}

// JUNKDOG's D4 ball thrusters (creator 2026-11-28: theirs alone): VOTOMS-style pods cut as four-sided dice, on both hips while SPACE MODE is on
const D4MAT = { color: "#c9ccd4", metalness: 0.7, roughness: 0.35 }, D4RIM = { color: "#2a2f3a", metalness: 0.5, roughness: 0.5 };
const D4GLOW = "fx\npop glow n=1 at=point() size=.5 col=<.3,.8,1.6> a=.6 sz=$size*flick(3,.2) r=sprite(soft-disc,add)";
function junkPods(ctx, on) {
  for (const q of ctx.query({ tags: ["d4pod"], radius: 40 })) if (q.state?.owner === ctx.self.id) ctx.destroy(q.id);
  if (!on) return; const w = 3.2, h = 5, r = 0.77;
  for (const sd of [-1, 1]) ctx.spawn({ tags: ["d4pod"], scope: "session", parent: ctx.self.id, state: { owner: ctx.self.id }, feetPosition: { x: sd * (w * 0.42 + r * 0.6), y: h * 0.45, z: r * 0.4 }, rotation: { yaw: 45 * sd, pitch: 35, roll: 0 }, primitive: { kind: "tetrahedron", radius: r }, material: D4MAT, castShadow: false, fx: { script: D4GLOW },
    children: [{ feetPosition: { x: 0, y: -r * 0.5, z: 0 }, primitive: { kind: "cylinder", radiusTop: r * 0.22, radiusBottom: r * 0.35, height: r * 0.4 }, material: D4RIM, castShadow: false }] });
}

// STORY HIT ACCURACY (creator 2026-11-28: "Max Hit accuracy should make the ranged attack hit if it is up to 5 degrees off"): the pilot's cone bends the shot onto the nearest foe in sight; how far off the player was feeds the crit odds
function hitAssist(ctx, s, eye, d, now) {
  const P = pilotStats(s); if (!P) return d; const dl = Math.hypot(d.x, d.y ?? 0, d.z) || 1, u = { x: d.x / dl, y: (d.y ?? 0) / dl, z: d.z / dl };
  let best = null, bestDeg = 99;
  for (const r of ctx.query({ tags: ["enemy"], center: eye, radius: 260 })) { if (r.state?.dead || r.state?.faction === "ally" || r.state?.ally) continue;
    const c = { x: r.feetPosition.x, y: r.feetPosition.y + (r.state?.aimH ?? 3), z: r.feetPosition.z }, v = { x: c.x - eye.x, y: c.y - eye.y, z: c.z - eye.z }, L = Math.hypot(v.x, v.y, v.z) || 1;
    const deg = Math.acos(Math.max(-1, Math.min(1, (v.x * u.x + v.y * u.y + v.z * u.z) / L))) * 180 / Math.PI;
    if (deg < bestDeg) { bestDeg = deg; best = { id: r.id, v: { x: v.x / L, y: v.y / L, z: v.z / L }, L }; } }
  setAim(bestDeg, ctx.now());
  if (P.shake > 0 && now >= (s.unshakenUntil ?? 0)) { const a = (ctx.random() - 0.5) * 2 * P.shake * Math.PI / 180, b = (ctx.random() - 0.5) * 2 * P.shake * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a); // a shaky pilot: the shot wanders
    const x = u.x * ca - u.z * sa, z = u.x * sa + u.z * ca; return { x, y: u.y + b, z }; }
  if (!best || bestDeg <= 0.6 || bestDeg > P.hit) return d; // on target already, or past the pilot's reach
  const h = raycast(ctx, eye, best.v, { distance: best.L, ignoreEntities: [ctx.self.id] }); if (h && h.id !== best.id && h.distance < best.L - 4) return d; // a wall between: no help
  return best.v;
}


// STARDUST DJINN's DRY VOLLEYS (creator 2026-12-08: "when you rocket punch too many times, tiny spiked missiles should fly out ... volleys of eight ... alternating spots where it would normally rocket punch"; the same with the beam on no EN; the acid on no EN throws ninja stars, "grabbed off the body then tossed quickly at opponent in handfuls", piercing, no explosion). Numbers in frames.yml djinn.volleys
const WISH_BODY = [
  { feetPosition: { x: 0, y: -0.13, z: -0.45 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.14, radiusBottom: 0.16, height: 0.9, radialSegments: 12 }, material: { color: "#4a2a7a", metalness: 0.7, roughness: 0.3 } },
  { feetPosition: { x: 0, y: -0.13, z: -1.0 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.14, height: 0.3, radialSegments: 12 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 2.5, metalness: 0.8 } },
  { feetPosition: { x: 0, y: -0.13, z: -0.05 }, primitive: { kind: "box", width: 0.5, height: 0.04, depth: 0.2 }, material: { color: "#ffd84a", metalness: 0.9 } },
  { feetPosition: { x: 0, y: -0.33, z: -0.05 }, primitive: { kind: "box", width: 0.04, height: 0.44, depth: 0.2 }, material: { color: "#ffd84a", metalness: 0.9 } }];
const SPIKE_BODY = [
  { feetPosition: { x: 0, y: -0.06, z: -0.22 }, rotation: { pitch: 90 }, primitive: { kind: "cylinder", radiusTop: 0.06, radiusBottom: 0.06, height: 0.44, radialSegments: 8 }, material: { color: "#3a2450", metalness: 0.6, roughness: 0.35 } },
  { feetPosition: { x: 0, y: -0.06, z: -0.5 }, rotation: { pitch: -90 }, primitive: { kind: "cone", radius: 0.07, height: 0.2, radialSegments: 6 }, material: { color: "#c58aff", emissive: "#9a40ff", emissiveIntensity: 2 } },
  ...[[0.09, 0, -90], [-0.09, 0, 90], [0, 0.09, 0], [0, -0.09, 180]].map(([x, y, r]) => ({ feetPosition: { x, y: y - 0.06, z: -0.3 }, rotation: { roll: r }, primitive: { kind: "cone", radius: 0.025, height: 0.12, radialSegments: 4 }, material: { color: "#d8d8e0", metalness: 1, roughness: 0.2 } }))];
const STAR_BODY = [
  { feetPosition: { x: 0, y: 0, z: 0 }, rotation: { yaw: 45 }, primitive: { kind: "box", width: 0.9, height: 0.03, depth: 0.16 }, material: { color: "#dfe4f0", metalness: 1, roughness: 0.15 } },
  { feetPosition: { x: 0, y: 0, z: 0 }, rotation: { yaw: -45 }, primitive: { kind: "box", width: 0.9, height: 0.03, depth: 0.16 }, material: { color: "#dfe4f0", metalness: 1, roughness: 0.15 } },
  { feetPosition: { x: 0, y: -0.01, z: 0 }, primitive: { kind: "cylinder", radiusTop: 0.09, radiusBottom: 0.09, height: 0.05, radialSegments: 10 }, material: { color: "#2a2a34", metalness: 0.8 } }];
function dryVolley(ctx, s, W, ray, now) {
  const V = current(s)?.F?.volleys?.[W.dry]; if (!V || !ray) return false;
  if (s.volAmmo?.[W.dry] === undefined) s.volAmmo = { ...(s.volAmmo ?? {}), [W.dry]: V.ammo }; // a pilot already in the cockpit when the volleys came in starts full
  const A = s.volAmmo ?? {}, left = A[W.dry] ?? 0;
  if (left <= 0) { if (now - (s.dryLogAt ?? 0) > 3000) { s.dryLogAt = now; clog(ctx, `${V.name} SPENT · find an ammo crate`, "#ff9a30", ctx.self.id); } return false; }
  if (now < (s.volleyAt ?? 0)) return true;
  const n = Math.min(V.per, left); s.volAmmo = { ...A, [W.dry]: left - n }; s.volleyAt = now + V.rateMs; s.nextShotAt = now + V.rateMs; s.firedAt = now; s.shot = (s.shot ?? 0) + 1;
  const dir = ray.direction, o = ray.origin, right = { x: -dir.z, z: dir.x }, rl = Math.hypot(right.x, right.z) || 1, star = W.dry === "stars";
  const tgt = V.lock ? aimedEnemy(ctx, dir, o, V.range, 0.95) : null;
  if (tgt) ctx.emit("highlightSet", { target: tgt.id, color: V.color, style: "outline", duration: 1, width: 3 }, { audience: { player: ctx.self.id } });
  if (!star) snd(ctx, V.sound, o, 0.85, 0.95 + ctx.random() * 0.1); // stars ring their own SHWING each, rolling down the handful (rocket-punch.js)
  ctx.emit("cameraPunch", { direction: { x: 0, y: 0.2, z: -1 }, intensity: 0.5 }, { audience: { player: ctx.self.id } });
  clog(ctx, `${V.name} · ${left - n} left${star ? " · plucked off the armor" : tgt ? " · LOCKED" : ""}`, V.color, ctx.self.id, "dryvolley");
  for (let i = 0; i < n; i++) {
    const hand = i % 2 ? -1 : 1, row = Math.floor(i / 2), fan = (row - (Math.ceil(n / 2) - 1) / 2) * (V.fan ?? 0.04) * hand, jy = (ctx.random() - 0.5) * (V.spread ?? 0.05);
    let d = { x: dir.x + (right.x / rl) * fan, y: dir.y + jy + (star ? 0 : 0.04), z: dir.z + (right.z / rl) * fan }; const dl = Math.hypot(d.x, d.y, d.z); d = { x: d.x / dl, y: d.y / dl, z: d.z / dl };
    const back = row * (star ? 0.6 : 1.1); // a stream out of each hand, not one blob
    const from = { x: o.x + dir.x * (1.2 - back) + (right.x / rl) * 0.35 * hand, y: o.y + dir.y * (1.2 - back) - 0.35 - (star ? 0.05 * row : 0), z: o.z + dir.z * (1.2 - back) + (right.z / rl) * 0.35 * hand };
    ctx.spawn({ tags: ["projectile"], lifetime: V.range / V.speed + 0.3, physics: "none", feetPosition: from, rotation: rotationFromDirection(d), children: star ? STAR_BODY : SPIKE_BODY,
      behavior: "scripts/rocket-punch.js", state: { shwing: star ? { k: i, clip: V.sound, at: { x: o.x, y: o.y, z: o.z } } : undefined, name: V.name, vel: { x: d.x * V.speed, y: d.y * V.speed, z: d.z * V.speed }, ownerId: ctx.self.id, damage: V.damage, splash: V.splash ?? 0, homing: tgt?.id ?? null, turn: 5, seek: star ? null : 0.9, through: V.through ?? 0, noBoom: star, noTrail: star, small: !star } });
  }
  return true;
}

const LION_FLURRY = `fx
pop fist burst=7 on=sphere(.75) life=.16..0.28 v=<%dx|0,0,%dz|1>*(16..24) size=.38..0.55 col=hdr(4,2.9,.6)>hdr(2.4,1.4,.2) a=.95>0 sz=$size*(1>.55) r=sprite(soft-disc,add,velocity,.35)
pop trail on=@fist?.6 inh=p life=.12..0.2 size=.25..0.35 col=hdr(2.6,1.8,.3) a=.6>0 sz=$size r=sprite(soft-disc,add)
pop glow burst=1 life=.25 glo=1>0 r=light(<1,.8,.3>,$glo*10,6)`;
// GATOROBO LION's afterimage hits (creator 2026-12-09): one small blow per ghost fist, a beat apart, on whatever the jab connected with
export function lionEcho(ctx, { hits, n, dmg, every, name }) {
  for (const h of hits) {
    const o = ctx.getObject(h.id); if (!o || o.state?.dead) continue;
    const at = { x: h.at.x + (ctx.random() - 0.5) * 1.2, y: h.at.y + (ctx.random() - 0.3) * 1, z: h.at.z + (ctx.random() - 0.5) * 1.2 };
    hurt(ctx, ctx.self.id, h.id, dmg, at, undefined, `${name ?? "LION JAB"} AFTERIMAGE`);
    burstArt(ctx, { position: at, script: SPARKS, params: { r: 4, g: 3.2, b: 0.6 } });
  }
  if (hits[0]) snd(ctx, "cdn/moodboard-realistic-gritty/sfx-mech-heavy-punch-metal-thud.mp3", hits[0].at, 0.25, 1.6);
  if (n > 1) ctx.after(every / 1000, "lionEcho", { hits, n: n - 1, dmg, every, name });
}

// GATOROBO LION's EMPTY BURST (creator 2026-12-09): drained to 5 EN, the Kheldian core blows out of her in a giant golden thunderwave
// sphere that flings the swarm off her; ~3 s later her EN comes back full. Numbers frames.yml gato.modes.1.burst
function lionBurstTick(ctx, s, now) {
  const B = FRAMES.gato?.modes?.[1]?.burst; if (!B || (s.mode ?? 1) !== 1) return;
  if (s.lionBurstAt != null) { if (now - s.lionBurstAt >= B.recoverMs) { s.lionBurstAt = null; s.en = FRAMES.gato.en ?? 220; clog(ctx, "KHELDIAN CORE · EN RESTORED", "#ffd84a", ctx.self.id); snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-golden-shield-dome-raise-resonant-hum.mp3", me(ctx), 0.8, 1.3); } else if (s.en > 0) s.en = 0; return; }
  if ((s.en ?? 999) > B.atEn || now < (s.nextLionBurst ?? 0)) return;
  s.lionBurstAt = now; s.nextLionBurst = now + B.cooldownMs; s.en = 0;
  const R = B.radius, p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 1.2, z: p.z };
  let hit = 0;
  for (const e of ctx.query({ tags: ["enemy"], center: c0, radius: R + 4 })) {
    if (e.id === ctx.self.id || e.state.dead) continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    const at = t.bounds?.center ?? e.feetPosition, dx = at.x - c0.x, dy = at.y - c0.y, dz = at.z - c0.z, d = Math.hypot(dx, dy, dz);
    if (d > R + (t.bounds ? Math.max(t.bounds.size.x, t.bounds.size.z) / 2 : 0)) continue;
    if (hurt(ctx, ctx.self.id, t.id, B.damage, at, undefined, "KHELDIAN BURST") === false) continue;
    hit++;
    const hl = Math.hypot(dx, dz) || 1, ux = dx / hl, uz = dz / hl;
    if (t.state.impaled) t.state.impaled = null;
    t.state.stunUntil = Math.max(t.state.stunUntil ?? 0, now + B.stunMs);
    if (!ctx.place.players.some((q) => q.id === t.id)) t.state.thrown = { vx: ux * B.push, vy: 6 + Math.max(0, dy / (d || 1)) * B.push * 0.5, vz: uz * B.push, by: ctx.self.id, dmg: 0, at: now, hit: [] };
    t.state.lastHitBy = ctx.self.id;
  }
  for (const q of ctx.query({ tags: ["eshot"], center: c0, radius: R })) ctx.destroy(q.id);
  ctx.emit("fx", { position: c0, script: THUNDER, params: { r: R } });
  ctx.emit("fx", { position: c0, script: GOLD_FX, params: { spd: R * 1.6, rad: R * 1.5, r: 1, g: 0.82, b: 0.25 } });
  ctx.emit("shockwave", { position: c0, speed: 50, thickness: 3, intensity: 0.9 });
  ctx.emit("screenFlash", { color: "#ffd84a", duration: 0.25, intensity: 0.5 }, { audience: { player: ctx.self.id } });
  ctx.emit("screenShake", { intensity: 0.8, duration: 0.5 }, { audience: { player: ctx.self.id } });
  snd(ctx, "cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3", c0, 1, 0.6);
  ctx.emit("damageNumber", { position: { ...c0, y: c0.y + 3 }, text: "KHELDIAN BURST!", color: "#ffd84a" });
  clog(ctx, `KHELDIAN BURST · ${hit} blown away · EN back in ${(B.recoverMs / 1000).toFixed(0)}s`, "#ffd84a", ctx.self.id);
}

// TIGER OVERDRIVE's heat (creator 2026-12-09): a pulse of heat damage on everything round her, a few times a second, while it lasts
const HEAT_FX = `fx
pop heat burst=?mobile:24|60 on=sphere(%r|8) life=.4..0.7 v=up(1..3) size=.3..0.7 col=hdr(3,1.2,.3)>hdr(1.2,.3,.05) a=0>.15:.7>0 sz=$size*(.6>1.6) r=sprite(soft-disc,add)`;
function tigerHeatTick(ctx, s, now) {
  const S = FRAMES.gato?.modes?.[3]?.self; if (!S) return; // rides every mode once lit (creator 2026-12-09: buffs carry across modes and stack)
  const ses = ctx.self.session; if (now - (ses.odTick ?? 0) < S.pulseMs) return; ses.odTick = now;
  const p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 1.2, z: p.z };
  for (const e of ctx.query({ tags: ["enemy"], center: c0, radius: S.radius + 4 })) {
    if (e.id === ctx.self.id || e.state.dead) continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    const at = t.bounds?.center ?? e.feetPosition;
    if (Math.hypot(at.x - c0.x, at.y - c0.y, at.z - c0.z) > S.radius + (t.bounds ? Math.max(t.bounds.size.x, t.bounds.size.z) / 2 : 0)) continue;
    hurt(ctx, ctx.self.id, t.id, S.heat, at, undefined, "OVERDRIVE HEAT");
  }
  ctx.emit("fx", { position: c0, script: HEAT_FX, params: { r: S.radius * 0.6 } });
}

// KHELDIAN REZ (creator 2026-12-09): when the suit goes down, if the rez is off cooldown (5 min), it drains the life of every foe within 15 m
// to restore her: two foes put her back to full, one foe half (Savi's pick); every foe past two adds +5% defense, HP max and attack, stacking
// until she truly goes down. Numbers frames.yml gato.rez
function gatoRez(ctx, s, now) {
  const R = FRAMES.gato?.rez; if (!R || now < (s.nextRezAt ?? 0)) return false;
  const p = ctx.self.feetPosition, c0 = { x: p.x, y: p.y + 1.2, z: p.z }; let n = 0;
  for (const e of ctx.query({ anyTags: ["enemy", "arcfoe"], center: c0, radius: R.radius + 4 })) {
    if (e.id === ctx.self.id || e.state.dead || e.state.neutral || e.state.faction === "sks") continue;
    const t = ctx.getObject(e.id); if (!t) continue;
    const at = t.bounds?.center ?? e.feetPosition, d = Math.hypot(at.x - c0.x, at.y - c0.y, at.z - c0.z);
    if (d > R.radius + (t.bounds ? Math.max(t.bounds.size.x, t.bounds.size.z) / 2 : 0)) continue;
    if (hurt(ctx, ctx.self.id, t.id, R.drain, at, undefined, "KHELDIAN REZ") === false) continue;
    n++; ctx.emit("fx", { position: at, script: REZ_SIP, params: { tx: c0.x - at.x, ty: c0.y - at.y, tz: c0.z - at.z } });
  }
  if (!n) return false;
  s.nextRezAt = now + R.cooldownMs; s.rezWait = true; s.rezAt = now; // the camera drops and rises on this stamp (scripts/camera.js)
  const extra = Math.max(0, n - (R.fullAt ?? 2));
  if (extra) s.rezBuff = Math.min(R.cap ?? 1, +((s.rezBuff ?? 0) + extra * (R.perExtra ?? 0.05)).toFixed(2));
  init(s);
  s.hp = n >= (R.fullAt ?? 2) ? s.maxHp : Math.round(s.maxHp * (R.oneFoe ?? 0.5)); s.safeHp = s.hp; s.safeUntil = now + (R.shieldMs ?? 1500);
  clog(ctx, `KHELDIAN REZ · ${n} drained · ${n >= (R.fullAt ?? 2) ? "FULL HP" : "HALF HP"}${extra ? ` · +${Math.round(extra * (R.perExtra ?? 0.05) * 100)}% DEF/HP/ATK (total +${Math.round(s.rezBuff * 100)}%)` : ""}`, "#ffd84a", ctx.self.id);
  ctx.emit("shockwave", { position: c0, speed: 26, thickness: 2.5, intensity: 0.9 });
  ctx.emit("screenFlash", { color: "#ffd84a", duration: 0.5, intensity: 0.6 }, { audience: { player: ctx.self.id } });
  ctx.emit("fx", { position: p, script: REZ_RISE });
  snd(ctx, "cdn/moodboard-painterly-fantasy/sfx-golden-shield-dome-raise-resonant-hum.mp3", c0, 1, 0.8);
  return true;
}
const REZ_SIP = `fx
pop sip burst=30 life=.6..0.9 on=sphere(.8) v=<%tx|0,%ty|0,%tz|0>*(1.2..1.6)+sdir()*.6 size=.12..0.22 col=hdr(3.4,2.4,.6)>hdr(1.6,.9,.2) a=1>.7:1>0 sz=$size*(1>.3) r=sprite(soft-disc,add,velocity,.04)`;
const REZ_RISE = `fx
pop pillar burst=90 life=.8..1.4 on=disc(1.6) v=up(6..11)+sdir()*.8 size=.15..0.3 acc=drag(1.2) col=hdr(4,3,.9)>.5:hdr(2.4,1.4,.3)>hdr(.8,.4,.08) a=1>.6:1>0 sz=$size*(1>.4) r=sprite(ember,add,velocity,.03)
pop ring burst=60 life=.7 on=disc(.5) v=radial(18..22) size=.25 a=1>0 col=hdr(3,2.2,.6) sz=$size r=sprite(soft-disc,add,velocity,.05)
pop glow burst=1 life=1.2 at=disc(.1).c(1.5) r=light(<1,.8,.3>,40>0,22)`;
