import { reached } from "../../scripts/lib/pilot-reach.js";
import { RAID, raidCrew, markRaider } from "../../scripts/lib/raiders.js";
import { shellSpec } from "../../scripts/lib/face-shell.js";
// THE PIT's referee.
// · VS (no battle running): first pilot to vs.killsToWin shoot-downs takes the round; a lone pilot spars T.h.R.E.A.T. mechs till a rival lands.
// · WAR TABLE (creator 2026-11-18): any pilot sets up a fight at the table: up to four sides (SKS included), any mechs on each, every pilot
//   joins a side or watches. CUSTOM: last side standing wins. SURVIVAL: waves of T.h.R.E.A.T. against the SKS squad until its lives run out.
// pilots ask through their own state.warAsk (scripts/war-input.js); this reads the asks and owns place.state.battle.
import { referee as pauseRef } from "../../scripts/lib/pause.js";
import VS from "../../scripts/lib/data/vs.yml";
import ENEMIES from "../../scripts/lib/data/enemies.yml";
import BATTLE from "../../scripts/lib/data/battle.yml";
import { clog } from "../../scripts/lib/clog.js";
export const cadence = "250ms";
const FAC = Object.keys(BATTLE.factions), SV = BATTLE.survival;
const zero = () => Object.fromEntries(FAC.map((f) => [f, Object.fromEntries(BATTLE.units.map((u) => [u, 0]))]));
const blank = () => ({ phase: "setup", mode: "custom", rows: zero(), join: {}, n: 0 });

function mech(ctx, kind, at, extra) {
  const E = ENEMIES[kind], gy = ctx.place.terrain?.heightAt?.(at.x, at.z) ?? 0;
  return shellSpec(ctx, { tags: extra.tags, feetPosition: { x: at.x, y: gy + (E.hover ?? 0) + 2, z: at.z },
    primitive: { kind: "capsule", radius: E.radius, halfHeight: Math.max(0.2, E.height / 2 - E.radius) },
    material: { color: "#000000", transparent: true, opacity: 0 }, castShadow: false,
    physics: { body: "character" }, behavior: "scripts/enemy.js",
    state: { kind, size: 1, hp: extra.hp ?? E.hp, maxHp: extra.hp ?? E.hp, seed: ctx.random() * 10, faction: extra.faction },
    children: [{ id: "art", sprite: { texture: E.sprite, size: [E.width, E.height], billboard: E.views ? "full" : "yaw", cutout: true, lit: false, ...(E.views ? { material: { kind: "scripted", script: "scripts/mat-mech-views.js", params: { f: E.sprite, s: E.views.side, b: E.views.back, t: E.views.top, d: E.views.die, ds: E.views.dside ?? E.views.die, db: E.views.dback ?? E.views.die, dt: E.views.dtop ?? E.views.die, heading: 0, stage: -1 } } } : {}) }, castShadow: true },
      ...(extra.color ? [
        { id: "ring", feetPosition: { x: 0, y: 0.08, z: 0 }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: E.radius + 0.5, outerRadius: E.radius + 0.9 }, material: { color: extra.color, emissive: extra.color, emissiveIntensity: 2.5, side: "double" }, castShadow: false },
        { id: "tag", feetPosition: { x: 0, y: E.height + 1.2, z: 0 }, vector: `<svg viewBox='0 0 140 34' width='${Math.max(2.2, E.width * 0.55)}m' billboard='yaw'><rect x='2' y='2' width='136' height='30' rx='3' fill='#0c0a12' stroke='${extra.color}' stroke-width='3'/><text x='70' y='24' text-anchor='middle' font-family='display' font-size='19' fill='${extra.color}'>${extra.label}</text></svg>` }] : [])] }, ENEMIES);
}
function sparrer(ctx, kind, i) {
  const p = VS.spawns[(i * 3 + 1) % VS.spawns.length];
  return mech(ctx, kind, { x: p.x * 0.6, z: p.z * 0.6 }, { tags: ["enemy", kind, "sparring"], faction: "spar" });
}
function unit(ctx, f, kind, i, n, hp) {
  const F = BATTLE.factions[f], c = F.corner, a = (i / Math.max(1, n)) * 6.283 + ctx.random() * 0.4, r = 4 + Math.floor(i / 6) * 6 + ctx.random() * 2;
  const at = { x: c.x + Math.cos(a) * r - Math.sign(c.x) * 4, z: c.z + Math.sin(a) * r - Math.sign(c.z) * 4 };
  return mech(ctx, kind, at, { tags: ["enemy", kind, "unit", `fac-${f}`], faction: f, color: F.color, label: F.name, hp });
}
function sweep(ctx) { for (const e of ctx.query({ tags: ["pickup"], select: "ids" })) ctx.destroy(e.id ?? e); for (const e of ctx.query({ tags: ["unit"] })) ctx.destroy(e.id); for (const e of ctx.query({ tags: ["sparring"] })) ctx.destroy(e.id); }
function total(rows) { let n = 0; for (const f of FAC) for (const u of BATTLE.units) n += rows[f]?.[u] ?? 0; return n; }
function warp(p, f) { const c = BATTLE.factions[f]?.corner ?? { x: 0, z: -40 }; p.state.warpTo = { x: c.x * 1.15, z: c.z * 1.15, n: (p.state.warpTo?.n ?? 0) + 1 }; }

// ---- the table's asks
// Visitors do not occupy one of the four selectable teams. A full table lets
// the rolled crew land in the first slots freed instead of deleting a pick.
function landRaid(ctx, crew, room) {
  const count=Math.min(crew.length,Math.max(0,room));
  if (!count) return;
  for(let i=0;i<count;i++) {
    const kind=crew.shift(), at={x:20+i*5,z:28-i*5};
    ctx.spawn(markRaider(mech(ctx,kind,at,{tags:['enemy',kind,'unit','fac-pirate'], faction:'pirate',color:RAID.color,label:RAID.captains.includes(kind)?ENEMIES[kind].name:RAID.label})));
  }
  clog(ctx,`PIRATE RAID · ${count} raider${count===1?'':'s'} · no allegiance`,RAID.color);
}
function ask(ctx, B, pl, a) {
  const live = B.phase !== "setup", name = pl.displayName ?? "a pilot";
  if (a.op==='pitRound' && !live && (a.mode==='vs' || a.mode==='spar') && !ctx.place.state.pitFlight) {
    ctx.place.state.pitFlight={mode:a.mode,odds:pl.state.arenaRolls?.pit?.pirates ?? RAID.chance};
    landRaid(ctx,raidCrew(ctx,a.mode,ctx.place.state.pitFlight.odds),BATTLE.maxTotal);
  } else if (a.op === "add" && !live && FAC.includes(a.f) && BATTLE.units.includes(a.u)) {
    const step = a.d > 0 ? 1 : -1, row = B.rows[a.f];
    if (step > 0 && total(B.rows) >= BATTLE.maxTotal) return; // one cap for the whole field, any mix under it
    row[a.u] = Math.max(0, (row[a.u] ?? 0) + step);
  } else if (a.op === "join" && !live && (FAC.includes(a.f) || a.f === "watch")) {
    B.join[pl.id] = a.f;
  } else if (a.op === "mode" && !live && (a.m === "custom" || a.m === "survival")) {
    B.mode = a.m;
  } else if (a.op === "preset" && !live) {
    B.rows = zero();
    if (a.p === "duel") { B.rows.threat.rex = 1; B.rows.rogue.crab = 1; B.join[pl.id] = "watch"; B.mode = "custom"; }
    if (a.p === "pack") { B.rows.threat.trooper = 4; B.rows.threat.reaper = 2; B.join[pl.id] = "sks"; B.mode = "custom"; }
    if (a.p === "brawl") { for (const f of FAC) { B.rows[f].trooper = 2; B.rows[f].reaper = 1; B.rows[f].crab = 1; } B.join[pl.id] = "sks"; B.mode = "custom"; }
    if (a.p === "squad") { B.rows.sks.trooper = 2; B.join[pl.id] = "sks"; B.mode = "survival"; }
  } else if (a.op === "start" && !live) {
    start(ctx, B, name, pl.state.arenaRolls?.pit?.pirates);
  } else if (a.op === "clear" && B.phase === "over") { // the result's CLEAR NOW: sweep the field at once instead of waiting out the banner
    clog(ctx, `${name} cleared the field`, "#ffd04a"); close(ctx, B);
  } else if (a.op === "stop" && live) {
    clog(ctx, `${name} called off the battle`, "#ffd04a"); finish(ctx, B, null, "CALLED OFF");
  }
}
function sideOf(B, p) { return B.join[p.id] ?? "sks"; }
function start(ctx, B, by, odds) {
  const players = ctx.place.players, now = ctx.now();
  if (B.mode === "custom") {
    const sides = FAC.filter((f) => BATTLE.units.some((u) => B.rows[f][u] > 0) || players.some((p) => p.state?.frame && sideOf(B, p) === f));
    if (sides.length < 2) { clog(ctx, "WAR TABLE · put mechs or pilots on at least two sides", "#ff9a30"); return; }
  } else if (!players.some((p) => p.state?.frame && sideOf(B, p) !== "watch")) { clog(ctx, "WAR TABLE · survival needs at least one pilot on SKS", "#ff9a30"); return; }
  sweep(ctx); ctx.place.state.pitFlight=null;
  B.pendingRaid=raidCrew(ctx,B.mode,odds);
  B.alive={}; B.aliveKey=null;
  for (const p of players) { // every pilot here takes a side (or watches); full HP, off to their side's corner
    const f = B.mode === "survival" ? (sideOf(B, p) === "watch" ? "watch" : "sks") : sideOf(B, p);
    p.state.faction = f; p.state.vsKills = 0; p.state.vsDeaths = 0;
    if (p.state.frame) { p.state.hp = p.state.maxHp ?? p.state.hp; p.state.en = p.state.maxEn ?? p.state.en; }
    if (f !== "watch") warp(p, f);
  }
  const sideRows = B.mode === "survival" ? ["sks"] : FAC; // survival: the SKS rows are your squad; the foe comes in waves
  for (const f of sideRows) { let i = 0; const n = BATTLE.units.reduce((a, u) => a + (B.rows[f][u] ?? 0), 0); for (const u of BATTLE.units) for (let k = 0; k < B.rows[f][u]; k++) ctx.spawn(unit(ctx, f, u, i++, n)); }
  Object.assign(B, { phase: "count", countAt: now, winner: null, wave: 0, lives: SV.lives, n: (B.n ?? 0) + 1, by });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-battle-start-klaxon-horn.mp3", position: { x: 0, y: 6, z: 0 }, volume: 0.9, maxDistance: 400 });
  clog(ctx, `${by} opened the war table · ${B.mode === "survival" ? "SURVIVAL" : "CUSTOM BATTLE"}`, "#ffd04a");
}
function wave(ctx, B) {
  B.wave = (B.wave ?? 0) + 1; B.phase = "live";
  reached(ctx,ctx.place.players,"pit-survival",B.wave);
  const w = B.wave, n = SV.first + (w - 1) * SV.perWave, hp = (k) => Math.round(ENEMIES[k].hp * (1 + SV.hpPerWave * (w - 1)));
  const kinds = [];
  const rex = w >= SV.rexFrom ? 1 + Math.floor((w - SV.rexFrom) / 4) : 0;
  for (let i = 0; i < rex; i++) kinds.push("rex");
  for (let i = kinds.length; i < n; i++) { const r = ctx.random(); kinds.push(w >= SV.heavyFrom && r < 0.2 ? "crab" : r < 0.45 ? "grunt" : r < 0.7 ? "trooper" : "reaper"); }
  const corners = FAC.filter((f) => f !== "sks");
  kinds.forEach((k, i) => { const f = corners[i % corners.length], spec = unit(ctx, SV.foe, k, i, kinds.length, hp(k)); const c = BATTLE.factions[f].corner, gy = ctx.place.terrain?.heightAt?.(c.x, c.z) ?? 0; spec.feetPosition = { x: c.x + (ctx.random() - 0.5) * 10, y: gy + (ENEMIES[k].hover ?? 0) + 2, z: c.z + (ctx.random() - 0.5) * 10 }; ctx.spawn(spec); });
  clog(ctx, `SURVIVAL · WAVE ${w} · ${kinds.length} T.h.R.E.A.T. mechs inbound`, "#ff5a3a");
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-battle-start-klaxon-horn.mp3", position: { x: 0, y: 6, z: 0 }, volume: 0.6, pitch: 1.15, maxDistance: 400 });
}
function finish(ctx, B, winner, text) {
  B.phase = "over"; B.overAt = ctx.now(); B.winner = winner; B.result = text;
  if (B.mode === "survival") { const s = ctx.place.state, got = Math.max(0, (B.wave ?? 1) - 1); if (got > (s.bestWave ?? 0)) s.bestWave = got; }
  clog(ctx, text, "#ffd04a");
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-victory-fanfare-sting.mp3", position: { x: 0, y: 4, z: 0 }, maxDistance: 400 });
  ctx.emit("slowMo", { scale: 0.4, duration: 0.8 });
}
function close(ctx, B) {
  sweep(ctx);
  for (const p of ctx.place.players) { p.state.faction = null; p.state.vsKills = 0; p.state.vsDeaths = 0; if (p.state.frame && !p.state.dead) p.state.hp = p.state.maxHp ?? p.state.hp; }
  if(B.phase==="over")ctx.place.state.pitClosed=B.overAt;
  B.phase = "setup"; B.winner = null; B.result = null;
}
function battle(ctx, B) {
  const now = ctx.now(), players = ctx.place.players;
  for (const p of players) if (!p.state.faction) p.state.faction = "watch"; // landed mid-battle: watching till the next one
  if (B.phase === "count") { if (now - B.countAt > 3200) { if (B.mode === "survival") { B.phase = "break"; B.breakAt = now - SV.breakMs + 600; } else { B.phase = "live"; ctx.emit("screenShake", { intensity: 0.3, duration: 0.3 }); } } return; }
  if (B.phase === "over") { if (now - B.overAt > BATTLE.overMs) close(ctx, B); return; }
  // a pilot shot down: out (custom) or a life spent (survival)
  for (const c of ctx.changed("place.players.*.state.dead")) {
    if (c.value !== true) continue;
    const p = players.find((q) => q.id === c.path.split(".")[2]); if (!p || p.state.faction === "watch") continue;
    if (B.mode === "survival") { B.lives = (B.lives ?? SV.lives) - 1; clog(ctx, `${p.displayName ?? "a pilot"} is down · ${Math.max(0, B.lives)} reboots left`, "#ff5040"); if (B.lives <= 0) return finish(ctx, B, null, `SQUAD DOWN · survived ${Math.max(0, B.wave - 1)} wave${B.wave === 2 ? "" : "s"}`); }
    else { p.state.faction = "watch"; clog(ctx, `${p.displayName ?? "a pilot"} is out · watching the rest`, "#ff5040"); }
  }
  const units = ctx.query({ tags: ["unit"] }).filter((e) => !e.state.dead && (e.state.hp ?? 0) > 0);
  const alive = Object.fromEntries(FAC.map((f) => [f, units.filter((e) => e.state.faction === f).length + players.filter((p) => p.state.faction === f && p.state.frame).length]));
  if (B.mode==='custom') {
    alive.pirate=units.filter(e=>e.state.faction==='pirate').length;
    if (B.pendingRaid?.length && units.length<BATTLE.maxTotal) {
      const crew=[...B.pendingRaid];
      landRaid(ctx,crew,BATTLE.maxTotal-units.length);
      B.pendingRaid=crew;
      return; // count the new arrivals before testing for a winner
    }
  }
  const key = JSON.stringify(alive); if (key !== B.aliveKey) { B.aliveKey = key; B.alive = alive; }
  if (B.mode === "survival") {
    const foes = units.filter((e) => e.state.faction === SV.foe).length; B.foes = foes;
    if (!players.some((p) => p.state.faction === "sks")) return finish(ctx, B, null, `SQUAD GONE · survived ${Math.max(0, B.wave - 1)} waves`);
    if (B.phase === "live" && foes === 0) { B.phase = "break"; B.breakAt = now; clog(ctx, `WAVE ${B.wave} CLEAR · next in ${Math.round(SV.breakMs / 1000)}s`, "#3cff7a"); }
    else if (B.phase === "break" && now - B.breakAt > SV.breakMs) wave(ctx, B);
    return;
  }
  const standing = [...FAC,"pirate"].filter((f) => alive[f] > 0);
  if (standing.length <= 1) finish(ctx, B, standing[0] ?? null, standing[0] ? `${(BATTLE.factions[standing[0]] ?? RAID).name} HOLDS THE FIELD` : "NOBODY LEFT STANDING · DRAW");
}

import { spawnDrops } from "../../scripts/lib/drops.js";
export function tick(ctx) {
  spawnDrops(ctx);
  const s = ctx.place.state, now = ctx.now(), players = ctx.place.players;
  s.vs = true;
  if (!s.battle || !s.battle.rows) s.battle = blank();
  const B = s.battle;
  if (!players.length) { if (B.phase !== "setup") close(ctx, B); else if (!s.swept) sweep(ctx); if(s.pitFlight) s.pitFlight=null; s.swept = true; return; } // the pit emptied: its drops go too (creator 2026-11-30)
  if (s.swept) s.swept = false;
  pauseRef(ctx); // co-op pause
  // the war table's asks, one per pilot per change
  const before = JSON.stringify(B);
  for (const c of ctx.changed("place.players.*.state.warAsk")) { const pl = players.find((q) => q.id === c.path.split(".")[2]); if (pl && c.value) ask(ctx, B, pl, c.value); }
  if (B.phase !== "setup") battle(ctx, B);
  if (JSON.stringify(B) !== before) s.battle = { ...B, rows: JSON.parse(JSON.stringify(B.rows)), join: { ...B.join } }; // one whole write when it moved
  if (B.phase !== "setup") return; // a battle owns the pit: no VS round, no sparring
  // the board: every pilot's shoot-downs this round, best first
  const board = players.map((p) => ({ id: p.id, name: p.displayName ?? "pilot", k: p.state?.vsKills ?? 0, d: p.state?.vsDeaths ?? 0, frame: p.state?.frame ?? null })).sort((a, b) => b.k - a.k);
  const key = JSON.stringify(board); if (key !== s.boardKey) { s.boardKey = key; s.board = board; }
  if (s.winner && now - s.wonAt > VS.resetMs) {
    for (const p of players) { p.state.vsKills = 0; p.state.vsDeaths = 0; }
    if(s.pitFlight) {
      for(const e of ctx.query({tags:['pirate-raid']})) ctx.destroy(e.id);
      landRaid(ctx,raidCrew(ctx,s.pitFlight.mode,s.pitFlight.odds),BATTLE.maxTotal);
    }
    s.winner = null; s.round = (s.round ?? 1) + 1; clog(ctx, `ROUND ${s.round} · FIGHT`, "#ffd04a");
  }
  else if (!s.winner) { const top = board[0]; if (top && top.k >= VS.killsToWin && players.length > 1) { s.winner = top.name; s.wonAt = now; clog(ctx, `${top.name} TAKES THE PIT · ${top.k} shoot-downs`, "#ffd04a"); ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-victory-fanfare-sting.mp3", position: { x: 0, y: 4, z: 0 } }); } }
  // No opponents on arrival. The desk's explicit Spar choice sends out the pair once;
  // a rival or a new table battle ends the warm-up. Never spawn behind a menu.
  const pilots = players.filter((p) => p.state?.frame).length;
  if (pilots === 1 && s.pitFlight?.mode === 'spar') {
    if (!s.pitFlight.sent && ctx.place.timeScale !== 0) {
      VS.sparring.forEach((kind, i) => ctx.spawn(sparrer(ctx, kind, i)));
      s.pitFlight = { ...s.pitFlight, sent: true };
    }
  } else {
    for (const e of ctx.query({ tags: ['sparring'] })) ctx.destroy(e.id);
  }
  s.solo = pilots < 2;
  const sparLive=pilots===1 && s.pitFlight?.mode==='spar' && ctx.query({tags:['sparring']}).some(e=>!e.state.dead && e.state.hp>0);
  if(s.sparLive!==sparLive)s.sparLive=sparLive;
}
