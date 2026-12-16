import { impact as burstArt } from "./lib/impact-budget.js";
// A mech's bolt: flies straight, hurts the pilot it meets, sparks on walls.
import { strikeBit } from "./lib/citybit.js";
import { raycast } from "./lib/ray.js";
import { SPARKS } from "./lib/fxprogs.js";
import { stagger } from "./enemy.js";
import { clog } from "./lib/clog.js";
import { guarded, guardMul, isHeadshot, hurt, sapOut, otherKnot } from "./lib/combat.js";
import FRAMES from "./lib/data/frames.yml";
export function update(ctx, dt) {
  if (ctx.place.timeScale === 0) return; // start's pause holds this one still: no steps, shots or swings (creator 2026-11-18)
  const s = ctx.self.state; if (s.done) return;
  const v = s.vel, sp = Math.hypot(v.x, v.y, v.z), step = sp * dt, p = ctx.self.feetPosition;
  const dir = { x: v.x / sp, y: v.y / sp, z: v.z / sp };
  const hit = raycast(ctx, p, dir, { distance: step * 1.5, ignoreEntities: [s.ownerId, ctx.self.id, ...(s.skip ?? [])], excludeTags: s.reflected ? ["eshot", "player"] : s.faction ? ["eshot"] : ["eshot", "enemy"] }); // a side's bolt (war table, sparring) can meet any mech or pilot; it sorts friend from foe below
  if (hit) {
    const t = hit.id ? ctx.getObject(hit.id) : null;
    if (s.faction && !s.reflected && t) { // THE PIT's war table: through its own side and watchers, into the other sides' mechs
      const f = t.state?.faction, pilot = t.tags?.includes("player");
      if ((s.rescue && (pilot || t.state?.ally || t.state?.edf)) || (f === s.faction && !otherKnot(ctx.getObject(s.ownerId)?.state, t.state)) || f === "watch" || t.state?.dead) { (s.skip ??= []).push(t.id); ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt }; return; }
      if (!pilot && (t.tags?.includes("enemy") || t.tags?.includes("arcship"))) { s.done = true; hurt(ctx, s.ownerId, t.id, s.dmg, hit.position, true, s.name ?? "plasma bolt"); burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 4, g: 1.2, b: 0.6 } }); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: hit.position, volume: 0.6 }); ctx.destroy(ctx.self.id); return; }
    }
    if (s.reflected) { // HALO GUARD sent it back: it hurts the mechs now (creator 2026-11-18)
      s.done = true;
      if (t && t.tags?.includes("enemy") && !t.state.dead) hurt(ctx, s.ownerId, t.id, s.dmg, hit.position, true, "HALO PARRY[bolt]");
      burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 5, g: 3.6, b: 1 } }); ctx.destroy(ctx.self.id); return;
    }
    if (t && t.tags?.includes("player") && !t.state.dead && (t.state.frame === "beetle" || (t.state.frame === "gato" && t.state.mode === 3 && t.state.parry) || (t.state.frame === "gate" && t.state.mode === 2 && (t.state.revving || ctx.now() - (t.state.drillAt ?? -1e9) < 900)))) {
      const G = t.state.frame === "gato" ? FRAMES.gato.modes[3].guard : FRAMES.beetle.guard, K = t.state.frame === "gato" ? null : FRAMES.beetle.airSkew; // GATOROBO's tiger: the halo parry alone
      if (t.state.parry) { // the parry flash: the bolt goes back the way it came, harder and faster, at whoever fired it
        const src = ctx.getObject(s.ownerId), to = src && !src.state.dead ? (src.bounds?.center ?? src.feetPosition) : { x: p.x - dir.x * 50, y: p.y - dir.y * 50, z: p.z - dir.z * 50 };
        const bx = to.x - hit.position.x, by = to.y - hit.position.y, bz = to.z - hit.position.z, bl = Math.hypot(bx, by, bz) || 1, ns = sp * G.shotSpeedMul;
        s.vel = { x: bx / bl * ns, y: by / bl * ns, z: bz / bl * ns }; s.ownerId = t.id; s.reflected = true; s.dmg = Math.round(s.dmg * G.reflectMul); s.skip = [t.id];
        ctx.self.material = { color: "#ffd27a", emissive: "#ffc040", emissiveIntensity: 10 };
        ctx.self.feetPosition = { x: hit.position.x - dir.x * 0.4, y: hit.position.y - dir.y * 0.4, z: hit.position.z - dir.z * 0.4 };
        t.state.parried = (t.state.parried ?? 0) + 1;
        ctx.emit("damageNumber", { position: hit.position, text: "REFLECT!", color: "#ffe28a", crit: true });
        ctx.emit("playSound", { clip: "cdn/moodboard-painterly-fantasy/sfx-divine-shield-parry-bright-bell-ping.mp3", position: hit.position });
        burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 5, g: 3.6, b: 1 } });
        clog(ctx, "HALO PARRY · bolt sent back", "#ffe28a", t.id, "reflect");
        return;
      }
      // DISTORTION FIELD (creator 2026-11-19, SRW J's Aestivalis field, made of the wing song): before the armour math, a roll
      // bounces the bolt physically off the field; what gets through goes through the gate-1 armour, and a hit that lands
      // under nullBelow is swallowed for EN. Numbers frames.yml beetle.distortion (my picks)
      const DF = t.state.frame === "beetle" ? FRAMES.beetle.distortion : emField(t.state);
      if (DF && !t.state.shielding && ctx.random() < DF.deflect) {
        const nx = hit.position.x - (t.bounds?.center?.x ?? t.feetPosition.x), nz = hit.position.z - (t.bounds?.center?.z ?? t.feetPosition.z), nl = Math.hypot(nx, nz) || 1;
        const ox = -dir.x + nx / nl * 1.2, oz = -dir.z + nz / nl * 1.2, ol = Math.hypot(ox, oz) || 1;
        s.vel = { x: ox / ol * sp * 0.7, y: Math.abs(v.y) * 0.3 + sp * 0.25, z: oz / ol * sp * 0.7 }; (s.skip ??= []).push(t.id);
        ctx.self.feetPosition = { x: hit.position.x + nx / nl * 0.5, y: hit.position.y, z: hit.position.z + nz / nl * 0.5 };
        ctx.emit("damageNumber", { position: hit.position, text: (t.state.frame === "emp" ? "EM DISTORTION" : "DISTORTION"), color: "#9ad8ff" });
        ctx.emit("shockwave", { position: hit.position, speed: 10, thickness: 0.3, intensity: 0.3 });
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-bullet-whizz-ricochet-near-miss.mp3", position: hit.position, volume: 0.6, pitch: 1.3 });
        burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 1.5, g: 3, b: 5 } });
        clog(ctx, "DISTORTION FIELD · bolt turned aside", "#9ad8ff", t.id, "dfdeflect");
        return;
      }
      if ((t.grounded === false || t.state.frame === "gate") && K) { // beetle in the air, or gate 2 while its drill spins (creator 11-19) // in the air the shell turns shots aside: an edge clip slides off, a glance does half
        const hl = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / hl, dz = dir.z / hl, cx = hit.position.x - t.feetPosition.x, cz = hit.position.z - t.feetPosition.z;
        const r = Math.max(0.5, (t.bounds?.size?.x ?? 1.6) / 2), pr = cx * dx + cz * dz, px = cx - pr * dx, pz = cz - pr * dz, off = Math.hypot(px, pz) / r;
        if (off > K.miss) {
          const pl = Math.hypot(px, pz) || 1; s.vel = { x: v.x + px / pl * sp * 0.15, y: v.y, z: v.z + pz / pl * sp * 0.15 }; (s.skip ??= []).push(t.id);
          ctx.emit("damageNumber", { position: hit.position, text: "SKEWED", color: "#ffe28a" });
          ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-bullet-whizz-ricochet-near-miss.mp3", position: hit.position, volume: 0.6 });
          ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt }; return;
        }
        if (off > K.graze) s.dmg = Math.round(s.dmg * K.grazeMul), s.graze = true; else s.dmg = Math.round(s.dmg * (K.solidMul ?? 1));
      }
    }
    s.done = true;
    if (t && t.tags?.includes("player") && !t.state.dead && t.state.cutting && t.state.frame === "gate" && t.state.mode === 2) { // Gate 2's samurai cut: a bolt from the front is cut in two
      const y = (t.camera?.rotation?.yaw ?? 0) * Math.PI / 180, fwd = -Math.sin(y) * -dir.x + -Math.cos(y) * -dir.z;
      if (fwd > 0.2) {
        ctx.emit("damageNumber", { position: hit.position, text: "CUT!", color: "#ffd84a" }); clog(ctx, "samurai cut split a bolt", "#ffd84a", t.id);
        ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-beam-saber-swing-hum-slash.mp3", position: hit.position, pitch: 1.4 });
        burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 4, g: 3, b: 1 } }); ctx.destroy(ctx.self.id); return;
      }
    }
    if (t && t.tags?.includes("minimech")) { t.state.hp -= s.dmg; ctx.emit("damageNumber", { position: hit.position, value: s.dmg, color: "#ff8ad8" }); burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 3, g: 1, b: 2 } }); ctx.destroy(ctx.self.id); return; } // a mini mech that pulled aggro takes the bolt
    if (t && t.tags?.includes("player") && !t.state.dead) {
      let dmg = Math.round(s.dmg * sapOut(ctx, ctx.getObject(s.ownerId)?.state) * guardMul(t.state, t, { x: p.x - dir.x * 5, y: p.y - (dir.y ?? 0) * 5, z: p.z - dir.z * 5 }, false, hit.position, s.ownerH, s.dtype));
      const DFn = t.state.frame === "beetle" ? FRAMES.beetle.distortion : emField(t.state);
      if (DFn && dmg > 0 && dmg <= DFn.nullBelow && (t.state.en ?? 0) >= DFn.en) { // the field swallows a weak hit, for EN
        t.state.en -= DFn.en; ctx.emit("damageNumber", { position: hit.position, text: "DF NULL", color: "#9ad8ff" }); clog(ctx, `DISTORTION FIELD · ${dmg} nulled · -${DFn.en} EN`, "#9ad8ff", t.id, "dfnull");
        burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 1.5, g: 3, b: 5 } }); ctx.destroy(ctx.self.id); return;
      }
      const empTag = t.state.frame === "emp" ? (isHeadshot(t, hit.position) ? "HEADSHOT" : dmg < s.dmg ? "ARMOR" : null) : null;
      t.state.hp -= dmg; t.state.hitBy = s.ownerId; t.state.hitAt = ctx.now();
      if (guarded(t.state, t, { x: p.x - dir.x * 5, z: p.z - dir.z * 5 })) { const src = ctx.getObject(s.ownerId); if (src && !src.state.dead) stagger(ctx, src, t.feetPosition, t.id); }
      clog(ctx, `${s.name ?? "bolt"} hit you${empTag === "HEADSHOT" ? " · HEADSHOT, full damage" : empTag ? ` · EMP V armor took ${s.dmg - dmg}` : dmg < s.dmg ? " (shield halved it)" : ""}`, dmg < s.dmg ? "#9ad8ff" : "#ff5040", t.id, `bolt`, dmg);
      ctx.emit("damageNumber", { position: hit.position, value: dmg, text: empTag ? `${dmg} ${empTag}` : s.graze ? `${dmg} GRAZE` : dmg < s.dmg ? `${dmg} ${t.state.frame === "beetle" ? "HALO" : "SHIELD"}` : undefined, color: dmg < s.dmg ? "#9ad8ff" : "#ff5040" });
      ctx.emit("screenFlash", { color: "#ff2010", duration: 0.15, intensity: 0.3 }, { audience: { player: t.id } });
      ctx.emit("cameraPunch", { direction: dir, intensity: 0.6 }, { audience: { player: t.id } });
      if (s.knock && t.velocity) { const hl = Math.hypot(dir.x, dir.z) || 1; t.velocity = { x: t.velocity.x + dir.x / hl * s.knock, y: Math.max(t.velocity.y, 2), z: t.velocity.z + dir.z / hl * s.knock }; } // a star that lands shoves (Ouranos, creator 2026-12-03)
      ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-metal-armor-hit-clang.mp3", position: hit.position });
    }
    if (hit.id && !t?.tags?.includes("player")) strikeBit(ctx, hit.id, s.dmg, hit.position, null); // a stray bolt chips the city (creator 2026-12-08); no bill, it wasn't a pilot
    burstArt(ctx, { position: hit.position, script: SPARKS, params: { r: 4, g: 1.2, b: 0.6 } });
    ctx.destroy(ctx.self.id);
    return;
  }
  ctx.self.feetPosition = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt };
}

// EMP V's EM DISTORTION (creator 2026-12-01): story only, bought with PP (storyMul.emag), live at minEnFrac of max EN or more
function emField(st) { const E = FRAMES.emp?.emField; if (!E || st.frame !== "emp" || !((st.storyMul?.emag ?? 1) > 1)) return null; return (st.en ?? 0) >= (st.maxEn ?? Infinity) * E.minEnFrac ? E : null; }
