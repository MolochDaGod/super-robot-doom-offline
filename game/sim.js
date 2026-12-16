import { reached } from "./scripts/lib/pilot-reach.js";
import { shellSpec } from "./scripts/lib/face-shell.js";
// The referee: waves out of the four gates, a wipe restarts the wave, wave 8 cleared = base liberated.
import RULES from "./scripts/lib/data/rules.yml";
let ENEMIES = null, EP = null; // the 152 KB foe table arrives just after a pilot stands, not before (Savi 2026-12-03, lightweight pass): the referee waits a beat for it
const foesReady = () => { if (!ENEMIES) EP ??= import("./scripts/lib/data/enemies.yml").then((m) => { ENEMIES = m.default ?? m; }).catch(() => { EP = null; }); return !!ENEMIES; };
import UNL from "./scripts/lib/data/unlocks.yml";
import { clog } from "./scripts/lib/clog.js";
import { sized, rollSize, aced, rollAce } from "./scripts/lib/sized.js";
function credit(ctx, players) { // the campaign is cleared: every pilot in a mech banks the clear, the bonus scrap and any mech it opens
  for (const p of players) { const st = p.state; if (!st?.frame) continue;
    st.clears = { ...(st.clears ?? {}), [st.frame]: (st.clears?.[st.frame] ?? 0) + 1 };
    st.scrap = (st.scrap ?? 0) + (UNL.clearBonus ?? 0);
    // SURVIVAL ENDING (creator 2026-12-09): all 8 waves held proves the skill THE SUN and THE ARREST ask, so both open early; the YOU WIN card offers the Sun on the next trip to the menu
    st.clears = { ...st.clears, survival: (st.clears.survival ?? 0) + 1, bonus: Math.max(1, st.clears.bonus ?? 0), sunGate: Math.max(1, st.clears.sunGate ?? 0) };
    st.endCard = { kind: "earth", frame: st.frame, diff: "normal", survival: true };
    clog(ctx, `${p.displayName ?? "a pilot"} held all 8 waves · THE SUN and THE ARREST UNLOCKED`, "#ffb020");
    for (const [k, L] of Object.entries(UNL.locked ?? {})) if (L.clearWith === st.frame && !st.unlocked?.[k]) { st.unlocked = { ...(st.unlocked ?? {}), [k]: true }; clog(ctx, `${p.displayName ?? "a pilot"} cleared Neptune as ${L.clearName} · ${k.toUpperCase()} UNLOCKED`, "#ffd84a"); }
  }
}
export const cadence = "250ms";
function spec(ctx, kind, gate, i) {
  if (RULES.godPools?.[kind]) { const P = RULES.godPools[kind]; kind = P[Math.floor(ctx.random() * P.length)]; } // one god of the planet's pantheon (creator 2026-11-26)
  const ace = kind === "bluejay" ? 0 : rollAce(ctx, ctx.place.state.wave ?? 1, RULES.waves.length); if (ace && RULES.aces?.commander && ENEMIES[RULES.aces.commander] && !ENEMIES[kind]?.acePilot) kind = RULES.aces.commander; // an ace is a colour-coded LEGATE commander (creator 2026-11-26)
  const k = rollSize(ctx, ENEMIES[kind]), E = aced(sized(ENEMIES[kind], k), ace), a = i * 2.39;
  if (ace) clog(ctx, `ACE INBOUND · ${E.name}`, E.aceColor);
  const x = gate.x * 0.9 + Math.cos(a) * 3, z = gate.z * 0.9 + Math.sin(a) * 3;
  return shellSpec(ctx, { tags: ["enemy", kind], feetPosition: { x, y: E.hover ?? 0.1, z },
    primitive: { kind: "capsule", radius: E.radius, halfHeight: Math.max(0.2, E.height / 2 - E.radius) },
    material: { color: "#000000", transparent: true, opacity: 0 }, castShadow: false,
    physics: { body: "character" }, behavior: "scripts/enemy.js",
    state: { kind, size: k, hp: E.hp, maxHp: E.hp, seed: ctx.random() * 10, ...(ace ? { ace } : {}) },
    children: [{ id: "art", sprite: { texture: E.sprite, size: [E.width, E.height], billboard: E.views ? "full" : "yaw", cutout: true, lit: false, ...(E.views ? { material: { kind: "scripted", script: "scripts/mat-mech-views.js", params: { f: E.sprite, s: E.views.side, b: E.views.back, t: E.views.top, d: E.views.die, ds: E.views.dside ?? E.views.die, db: E.views.dback ?? E.views.die, dt: E.views.dtop ?? E.views.die, heading: 0, stage: -1, ...(E.unseen ? { ghost: 1, veil: E.unseen.veil } : E.astralGhost ? { ghost: 1, veil: E.astralGhost.veil, ace: 1, tr: 0.45, tg: 0.95, tb: 1 } : {}), ...(ace ? { ace: 1, tr: parseInt(E.aceColor.slice(1, 3), 16) / 255, tg: parseInt(E.aceColor.slice(3, 5), 16) / 255, tb: parseInt(E.aceColor.slice(5, 7), 16) / 255 } : {}) } } } : {}) }, castShadow: true }, ...(false && E.views?.top ? [{ id: "top", feetPosition: { x: 0, y: E.height * 0.5, z: 0 }, rotation: { pitch: -90 }, castShadow: false, sprite: { texture: E.views.top, size: [E.width * 1.15, E.width * 1.15], billboard: "none", cutout: true, lit: false, material: { kind: "scripted", script: "scripts/mat-mech-views.js", params: { f: E.views.top, s: E.views.top, b: E.views.top, t: E.views.top, d: E.views.die, ds: E.views.dside ?? E.views.die, db: E.views.dback ?? E.views.die, dt: E.views.dtop ?? E.views.die, heading: 0, stage: -1, flat: 1 } } } }] : [])] }, ENEMIES); // from above: the top-down art lies flat over its footprint (creator 2026-11-16)
}
import { spawnDrops } from "./scripts/lib/drops.js";
import { referee as pauseRef } from "./scripts/lib/pause.js";
export function tick(ctx) {
  if (!foesReady()) return;
  pauseRef(ctx); // // a pause nobody here holds (its player left or went to the title) lets go: it froze foes at 0 HP (Savi 2026-11-30, demo mode report)
  spawnDrops(ctx);
  { const G = ctx.place.state.ghosts; if (G && Object.keys(G).length) { // astral pilots: a soul-bound wreck, and the ghost tethered to it
    for (const [k, g] of Object.entries(G)) {
      const h = spec(ctx, "astral_husk", { x: g.x / 0.9, z: g.z / 0.9 }, 0); h.feetPosition = { x: g.x, y: 0.1, z: g.z }; delete h.state.ace; const hid = ctx.spawn(h);
      const s2 = spec(ctx, "astral_ghost", { x: g.x / 0.9, z: g.z / 0.9 }, 0); s2.feetPosition = { x: g.x + 2.5, y: 0.1, z: g.z }; s2.state.anchor = hid; ctx.spawn(s2);
      ctx.emit("fx", { position: { x: g.x + 2.5, y: 2, z: g.z }, script: "fx\npop rise burst=24 life=.8..1.6 on=disc(1.2) v=up(2..4) size=.15..0.3 acc=drag(1.2) col=<.6,.95,1.4> a=0>.8:.6>0 r=sprite(soft-disc,add)" });
    }
    ctx.place.state.ghosts = {};
  } }
  const s = ctx.place.state, now = ctx.now(), players = ctx.place.players;
  if (!players.length) { if (!s.swept) { sweepFx(ctx); s.swept = true; } return; } // everyone left Neptune: its drops go with them (creator 2026-11-30)
  if (s.swept) s.swept = false;
  if (ctx.place.state.vs || players.some((p) => p.place === "arena" || p.place === "arcade")) return; // THE PIT has its own referee (places/arena/sim.js)
  // // nobody holds the pause (left mid-menu): the fight resumes
  if (!s.phase) { s.phase = "break"; s.phaseAt = now; s.next = 1; s.wave = 0; }
  // nobody is in a mech (title, menus, the hangar): the war waits. The break clock holds, and a fight left running 15 s with no pilot folds back to its own wave's break,
  // so the deck behind the menu draws and steps no battle (Savi's pick 2026-12-02, perf on the creator's desktop: 25 mechs fought behind the title screen)
  if (!players.some((p) => p.state?.frame)) {
    if (s.phase === "break") s.phaseAt = now;
    else if (s.phase === "fight") { s.idleAt ??= now; if (now - s.idleAt > 15000) { for (const e of ctx.query({ tags: ["enemy"] })) ctx.destroy(e.id); sweepFx(ctx); s.phase = "break"; s.phaseAt = now; s.next = s.wave; s.replayWipe=false; s.idleAt = null; } }
    return;
  }
  if (s.idleAt) s.idleAt = null;
  // The referee still ticks during the pause menu; keep its inter-wave timer
  // from deploying a fresh wave behind the frozen cockpit.
  if (s.phase === "break" && ctx.place.timeScale === 0) { s.phaseAt = now; return; }
  const enemies = ctx.query({ tags: ["enemy"] });
  const live = enemies.filter((e) => !e.state.dead && !e.state.ally && !(ENEMIES[e.state.kind]?.sentinel && !e.state.provoked)); // an unwoken god never holds a wave open (creator 2026-11-21)
  if (s.phase === "fight") reached(ctx,players,"survival",s.wave,RULES.waves.length);
  const allDown = s.phase === "fight" && players.every((p) => p.state?.dead);
  if (allDown && !s.allDown) { // a wipe is counted once, on the edge (Savi 2026-11-21: one death no longer throws the whole wave away)
    s.downs = (s.downs ?? 0) + 1;
    const lives = RULES.wipeLives ?? 3;
    if (s.downs >= lives) {
      s.phase = "wiped"; s.phaseAt = now; clog(ctx, `ALL PILOTS DOWN ${lives}x · wave ${s.wave} restarts`, "#ff3030");
      for (const e of enemies) ctx.destroy(e.id);
    } else clog(ctx, `ALL PILOTS DOWN · ${lives - s.downs} reboot${lives - s.downs > 1 ? "s" : ""} left this wave`, "#ff8030");
  }
  s.allDown = allDown;
  if (s.phase === "wiped" && now - s.phaseAt > 2500) { sweepFx(ctx); s.phase = "break"; s.phaseAt = now; s.next = s.wave; s.replayWipe=true; }
  if (s.phase === "won" && now - s.phaseAt > 10000) { sweepFx(ctx); s.phase = "break"; s.phaseAt = now; s.next = 1; }
  if (s.phase === "break" && now - s.phaseAt > RULES.breakMs) {
    s.wave = s.next; s.phase = "fight"; s.phaseAt = now; s.downs = 0;
    reached(ctx,players,"survival",s.wave,RULES.waves.length);
    const w = RULES.waves[s.wave - 1]; let i = 0;
    const yawOf = (p) => p.camera?.rotation?.yaw ?? p.rotation?.yaw ?? 0, live2 = players.filter((p) => !p.state?.dead && p.state?.frame);
    const fwdOf = (p) => { const c = p.camera?.rotation?.yaw; if (typeof c === "number") { const y = c * Math.PI / 180; return { x: -Math.sin(y), z: -Math.cos(y) }; } const q = p.rotation; if (q && typeof q === "object" && "w" in q) { const { x, y, z, w } = q; return { x: -2 * (x * z + w * y), z: -(1 - 2 * (x * x + y * y)) }; } const y = (typeof q === "number" ? q : q?.yaw ?? 0) * Math.PI / 180; return { x: -Math.sin(y), z: -Math.cos(y) }; }; // the look where a camera is read, else the body's facing
    const ahead = (g, p) => { const f = fwdOf(p), fx = f.x, fz = f.z, dx = g.x - p.feetPosition.x, dz = g.z - p.feetPosition.z; return fx * dx + fz * dz > 0.17 * Math.hypot(dx, dz); }; // within ~80° of the look: a gate exactly beside you is not "in front" (Savi 2026-11-30)
    let gates = RULES.gates.filter((g) => !live2.length || live2.every((p) => ahead(g, p))); // only gates in front of every pilot (creator 2026-11-30: "if a spawn point is behind the player, the enemies don't spawn there; they reuse another enemies' spawn point")
    if (!gates.length) gates = RULES.gates.filter((g) => live2.some((p) => ahead(g, p))); // pilots facing apart: in front of anyone
    if (!gates.length) gates = RULES.gates;
    const pilots = Math.max(1, players.length), more = 1 + (RULES.perPilot ?? 0.5) * (pilots - 1); // co-op: every extra pilot brings half a wave more
    if (w.facewearer && ctx.random() < ENEMIES.bluejay.starling.relief) {
      const a = spec(ctx, 'bluejay', {x:0,z:0},0);
      a.feetPosition = {x:8,y:1,z:-7}; a.state.ally = true; a.state.faction = 'sks';
      a.tags.push('unit','arcally');
      a.children.push({id:'tag',feetPosition:{x:0,y:7,z:0},vector:`<svg viewBox='0 0 140 30' width='4m' billboard='yaw'><rect width='140' height='30' fill='#091529'/><text x='70' y='21' font-family='display' text-anchor='middle' font-size='16' fill='#50ffac'>SKS · BLUEJAY</text></svg>`});
      ctx.spawn(a); clog(ctx, 'SKS BLUEJAY · covering your wing', '#50ffac');
    }
    for (const kind of Object.keys(w)) for (let k = 0; k < Math.round(w[kind] * more); k++, i++) {
      const g = spec(ctx, kind, gates[i % gates.length], i); ctx.spawn(g);
      const esc = ENEMIES[kind].escort; // a god's honor guard stands either side of it (creator 2026-11-21: armies built around their gods)
      if (esc) for (let n = 0; n < esc.count; n++) { const e = spec(ctx, esc.kind, gates[i % gates.length], i); const side = n % 2 ? 1 : -1; e.feetPosition = { ...g.feetPosition, x: g.feetPosition.x + side * 9, z: g.feetPosition.z + 4 }; ctx.spawn(e); }
    }
    clog(ctx, `WAVE ${s.wave} / ${RULES.waves.length} · T.h.R.E.A.T. inbound${pilots > 1 ? ` · ${pilots} pilots, ${i} mechs` : ""}`, "#ffd04a");
    ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-alarm-klaxon-warning.mp3", position: { x: 0, y: 4, z: 0 }, volume: 0.6 });
    return;
  }
  if (s.phase === "fight" && now - s.phaseAt > 1500 && live.length === 0) {
    for (const e of enemies) if (ENEMIES[e.state.kind]?.sentinel && !e.state.provoked && !e.state.dead) { clog(ctx, `${ENEMIES[e.state.kind].name} withdraws · spared`, "#bcd8ff"); ctx.emit("fx", { position: { ...e.feetPosition }, script: "fx\npop rise burst=40 on=disc(3) life=1..2 v=up(4..8) size=.2..0.5 col=<.9,.85,.6> a=1>0 r=sprite(soft-disc,add)" }); ctx.destroy(e.id); }
    for (const e of enemies) if (e.state.ally && e.state.kind === "bluejay") ctx.destroy(e.id);
    s.refill = (s.refill ?? 0) + 1;
    clog(ctx, s.wave >= RULES.waves.length ? "NEPTUNE HOLDS · all waves cleared" : `WAVE ${s.wave} CLEAR · EN refilled`, "#3cff7a");
    if (s.wave >= RULES.waves.length) { s.phase = "won"; s.phaseAt = now; credit(ctx, players); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-victory-fanfare-sting.mp3", position: { x: 0, y: 4, z: 0 } }); }
    else { s.phase = "break"; s.phaseAt = now; s.next = s.wave + 1; }
    sweepFx(ctx); // wave over: any effect still standing (a stuck ring, a spark that never ended) is cleared (creator 2026-11-18)
  }
  s.left = live.length;
}

function sweepFx(ctx) { for (const t of ["fx", "pickup"]) for (const r of ctx.query({ tags: [t], select: "ids" })) ctx.destroy(r.id ?? r); } // a restart clears leftover drops too (creator 2026-11-30)
