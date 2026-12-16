// COMMAND MODE (creator 2026-11-26): "an escort mission each mission, keeping the SKS Arcadia in one piece through the map.
// It has a orders system that starts with three major routes across the map, if it takes too much damage it goes down,
// but is also shooting back at the opponents with the appropriate elements." Run by places/arcade/sim.js; numbers: arcade.yml command.
import AR from "./data/arcade.yml";
import DMG from "./data/damage.yml";
import { hurt } from "./combat.js";
const C = AR.command ?? {};
// a word per damage type that damage.yml's patterns read back as that type (the bracket is stripped before typing)
const WORD = { kinetic: "RAIL SLUG", blast: "MISSILE", beam: "BEAM CANNON", impact: "RAM HAMMER", fire: "PLASMA", frost: "FROST CANNON", electric: "LIGHTNING", acid: "ACID", psychic: "PSY RAY" };
const hex = (h) => { const n = parseInt(String(h ?? "#ffffff").slice(1), 16); return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const CLK = new Map(); // per stage: last tick and next shot, kept off the synced record
const getObj = (ctx, id) => { try { return id ? ctx.getObject(id) : null; } catch { return null; } };
// the type this enemy kind is weakest to (highest share that lands); a kind with no table takes the ship's beam
export function weakest(kind) { const R = DMG.resist?.[kind]; if (!R) return "beam"; let best = "beam", v = 1; for (const t of DMG.types ?? []) { const m = R[t] ?? 1; if (m > v) { v = m; best = t; } } return best; }
// three routes start → exit over run.links: shortest first, longest last
export function routes(run) {
  const n = run.rooms?.length ?? 0, ex = run.exitRoom ?? n - 1, adj = Array.from({ length: n }, () => []);
  for (const [a, b] of run.links ?? []) { if (adj[a] && adj[b]) { adj[a].push(b); adj[b].push(a); } }
  const found = [], seen = new Set([0]), path = [0]; let tries = 0;
  const dfs = (k) => { if (tries++ > (C.routeTries ?? 400) || found.length > 40) return; if (k === ex) { found.push([...path]); return; }
    for (const m of adj[k]) if (!seen.has(m)) { seen.add(m); path.push(m); dfs(m); path.pop(); seen.delete(m); } };
  dfs(0);
  if (!found.length) found.push(ex === 0 ? [0] : [0, ex]);
  const len = (p) => p.reduce((s, k, i) => i ? s + Math.hypot(run.rooms[k].x - run.rooms[p[i - 1]].x, run.rooms[k].z - run.rooms[p[i - 1]].z) : 0, 0);
  found.sort((a, b) => len(a) - len(b));
  const A = found[0], Cc = found[found.length - 1], mid = found.slice(1, -1).filter((p) => p.join() !== A.join() && p.join() !== Cc.join());
  const B = mid[Math.floor(mid.length / 2)] ?? (found.length > 1 ? Cc : A);
  const out = []; for (const p of [A, B, Cc]) if (!out.some((q) => q.join() === p.join())) out.push(p); // a map with two ways through offers two routes, never the same one twice (Savi 11-30, tester: B and C were both 0-3-2-5)
  return out.map((p) => ({ rooms: p, m: Math.round(len(p)) }));
}
// at stage build: the ship at the start room, the three routes waiting for a pick
export function cmdSetup(ctx, run) {
  const r0 = run.rooms?.[0] ?? { x: 0, z: 0 }, hp = C.hull?.[run.diff ?? "normal"] ?? C.hull?.normal ?? 30000;
  const ship = ctx.spawn({ tags: ["unit", "arcship", "arcstage", "arcescort"], feetPosition: { x: r0.x, y: C.lift ?? 9, z: r0.z }, rotation: C.yawOffset ?? 0, scale: C.scale ?? 6, physics: { body: "kinematic", collider: "box" }, // a deck to stand and ride on (creator 2026-11-26: "ride on the ship if they wanted to be silly")
    material: {kind:"scripted",script:"scripts/ship-ink.js",side:"double"}, primitive: { kind: "scripted", script: "scripts/arcadia-ship.js", params: { ship: (AR.difficulty ?? []).find((x) => x.id === run.diff)?.ship ?? "islandship" } }, castShadow: true, state: { faction: "sks", hp, maxHp: hp, name: "SKS ARCADIA" }, // the form you fly, every stage: Hard is the frigate start to end (creator 2026-12-04)
    light: { kind: "point", color: "#9fe8ff", intensity: 4, distance: 30 } });
  run.cmd = { key: ctx.now(), ship, routes: routes(run), route: null, order: "advance", orderAt: 0, seg: 0, pickUntil: ctx.now() + (C.pickSeconds ?? 12) * 1000 + 3500, home: false };
  run.ship = { hp, max: hp };
}
function markers(ctx, run, pts) {
  const every = C.markerEvery ?? 10;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.floor(d / every)), yaw = Math.atan2(b.x - a.x, b.z - a.z) * 180 / Math.PI;
    for (let j = 0; j < n; j++) { const t = j / n; ctx.spawn({ tags: ["arcstage", "arcroute"], feetPosition: { x: a.x + (b.x - a.x) * t, y: 0.12, z: a.z + (b.z - a.z) * t }, rotation: { yaw: yaw + 180, pitch: 0 },
      primitive: { kind: "cone", radius: 1.1, height: 0.15, radialSegments: 3 }, material: { color: "#ffd84a", emissive: "#ffb020", emissiveIntensity: 3 }, castShadow: false }); } }
  const ex = pts[pts.length - 1];
  ctx.spawn({ tags: ["arcstage", "arcroute"], feetPosition: { x: ex.x, y: 0.1, z: ex.z }, rotation: { pitch: -90 }, primitive: { kind: "ring", innerRadius: (C.arriveRadius ?? 8) - 0.6, outerRadius: C.arriveRadius ?? 8 }, material: { color: "#ffd84a", emissive: "#ffd84a", emissiveIntensity: 3, side: "double" }, castShadow: false });
}
export function cruise(diff) {
  const form = AR.difficulty.find(x=>x.id===diff)?.ship ?? 'islandship';
  return C.cruise[form];
}
// If any pilot is screening the bow (even around a corner) the bridge
// can cruise. Otherwise taper to the closest pilot, rather than leapfrogging.
function pace(run, K, f, players, ck) {
  const F=C.formation, speed=cruise(run.diff);
  if (K.order !== 'advance' || K.route==null || K.brk) {
    if (K.waiting) K.waiting=false;
    return K.order==='full' ? speed*F.full : 0;
  }
  const route=K.routes[K.route].rooms;
  let gap=Infinity;
  for(const p of players){
    if(!p.state.frame || p.state.dead || p.state.downBay?.until>ck.t) continue;
    const q=p.feetPosition;
    gap=Math.min(gap,Math.hypot(f.x-q.x,f.z-q.z));
    if(gap<=F.soften)break;
    let a=f;
    for(let i=K.seg+1;i<route.length;i++){
      const b=run.rooms[route[i]], dx=b.x-a.x,dz=b.z-a.z;
      const u=Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.z-a.z)*dz)/(dx*dx+dz*dz||1)));
      gap=Math.min(gap,Math.hypot(q.x-a.x-u*dx,q.z-a.z-u*dz)); a=b;
    }
  }
  const wait=gap>=(K.waiting?F.resume:F.limit);
  if(wait!==!!K.waiting)K.waiting=wait;
  return wait?0:speed*Math.min(1,(F.limit+1-gap)/(F.limit+1-F.soften));
}
const ORDER_NAME = { hold: "HOLD", advance: "ADVANCE", full: "FULL AHEAD" };
// every sim tick in a COMMAND stage's fight: votes, movement, guns, hull. Returns "down" or "home" when the stage turns.
export function cmdTick(ctx, run, players, hostile, now, clog) {
  const K = run.cmd; if (!K || K.home) return null;
  const ship = getObj(ctx, K.ship); if (!ship) return null;
  if (players.some((p) => p.state?.menu) || (ctx.place.timeScale ?? 1) === 0) return null; // paused: the Arcadia holds where it is (creator 2026-11-26)
  let dirty = false;
  // the pilots' orders: any framed pilot in the run may give one (player.state.cmdVote, scripts/command-input.js)
  for (const p of players) { const v = p.state.cmdVote; if (!v || v.key !== K.key || !p.state.frame) continue;
    if (v.route != null && K.route == null && K.routes[v.route]) { K.route = v.route; K.by = p.displayName ?? "a pilot"; dirty = true; }
    if (v.order && ORDER_NAME[v.order] && (v.at ?? 0) > (K.orderAt ?? 0) && K.route != null) { K.order = v.order; K.orderAt = v.at; dirty = true; clog(ctx, `${p.displayName ?? "a pilot"}: ARCADIA, ${ORDER_NAME[v.order]}`, "#ffd84a"); } }
  if (K.route == null && now > K.pickUntil) { K.route = 0; K.by = "the bridge"; dirty = true; }
  if (dirty && K.route != null && !K.drawn) { K.drawn = true; const R = K.routes[K.route]; markers(ctx, run, R.rooms.map((k) => run.rooms[k]));
    clog(ctx, `ROUTE ${"ABC"[K.route]} · ${R.rooms.length} rooms · ${K.by} sets the Arcadia's course`, "#ffd84a"); }
  const ck = CLK.get(K.key) ?? (CLK.size > 8 && CLK.clear(), CLK.set(K.key, { t: now, fire: 0 }).get(K.key)); const dt = Math.min(1, (now - ck.t) / 1000); ck.t = now;
  const f = ship.feetPosition, contacts=[];
  for (const e of hostile) { const pos=e.feetPosition; contacts.push({e,d2:(pos.x-f.x)**2+(pos.z-f.z)**2}); }
  const near=r=>contacts.filter(c=>c.d2<r*r).map(c=>c.e);
  // BREAK AWAY (as the moon core's, creator 2026-12-04): under half hull she pulls off her route away from what claws her, guns still firing, and goes back on course once they're gone; numbers arcade.yml command.breakAway
  const BK = C.breakAway ?? {}, chase = near((C.reach ?? 16) * (BK.chaseMul ?? 1.6)).filter((e) => !e.state.boss), frac = (ship.state.hp ?? 0) / (ship.state.maxHp || 1);
  if (!K.brk && K.route != null && frac < (BK.below ?? 0.5) && chase.length) { K.brk = true; ck.brkFrom = { x: f.x, z: f.z }; ck.brkClear = 0; dirty = true; clog(ctx, "NORICH: ARCADIA BREAKING AWAY · hull under half · pulling off the route till they're off her", "#ff9a3a"); }
  const rate=pace(run,K,f,players,ck);
  if (K.brk) {
    if (chase.length) ck.brkClear = 0; else ck.brkClear ||= now;
    if (ck.brkClear && now - ck.brkClear > (BK.clearMs ?? 4000)) { K.brk = false; dirty = true; clog(ctx, `NORICH: ARCADIA SHOOK THEM OFF · back on ROUTE ${"ABC"[K.route] ?? ""}`, "#5affe0"); }
    else if (chase.length) { let ax = 0, az = 0; for (const e of chase) { ax += e.feetPosition.x; az += e.feetPosition.z; } ax /= chase.length; az /= chase.length;
      let ux = f.x - ax, uz = f.z - az; const ul = Math.hypot(ux, uz) || 1, st = cruise(run.diff) * (BK.speedMul ?? 1.4) * dt, o = ck.brkFrom ?? f;
      let nx = f.x + ux / ul * st, nz = f.z + uz / ul * st; const lx = nx - o.x, lz = nz - o.z, ll = Math.hypot(lx, lz), L = BK.leash ?? 40; if (ll > L) { nx = o.x + lx / ll * L; nz = o.z + lz / ll * L; } // kept on a leash around where she broke off
      ship.feetPosition = { x: nx, y: (C.lift ?? 9) + (BK.climb ?? 5), z: nz }; }
    if (K.moving) { K.moving = false; dirty = true; } }
  // move: HOLD stops, ADVANCE stops while a hostile is close, FULL AHEAD pushes through
  else if (rate>0 && K.route != null && K.order !== "hold" && !(K.order === "advance" && near(C.blockRange ?? 26).length)) {
    const R = K.routes[K.route].rooms, nx = run.rooms[R[Math.min(K.seg + 1, R.length - 1)]];
    const dx = nx.x - f.x, dz = nx.z - f.z, d = Math.hypot(dx, dz), step = rate * dt;
    if (d <= Math.max(step, 0.5)) { ship.feetPosition={x:nx.x,y:C.lift,z:nx.z}; if (K.seg + 1 >= R.length - 1) { K.home = true; ship.feetPosition = { x: nx.x, y: f.y, z: nx.z }; return "home"; } K.seg++; dirty = true; }
    else { ship.feetPosition = { x: f.x + dx / d * step, y: C.lift ?? 9, z: f.z + dz / d * step }; const yaw=Math.atan2(-dx,-dz)*180/Math.PI+(C.yawOffset??0); if (ck.lastYaw==null || Math.abs(ck.lastYaw-yaw)>.01) {ship.rotation={yaw};ck.lastYaw=yaw;} }
    if (!K.moving) { K.moving = true; dirty = true; } }
  else if (K.moving) { K.moving = false; dirty = true; }
  // the hull: hostiles close scrape it, FULL AHEAD takes more (like the core's sludges)
  const close = near(C.reach ?? 16).filter((e) => !e.state.boss).length;
  if (close) { const sk = (AR.difficulty ?? []).find((x) => x.id === run.diff)?.ship ?? "islandship", down = (ship.state.fieldDown ?? 0) > now, raw = close * (C.dps ?? 140) * dt * (K.order === "full" && K.moving ? (C.fullAheadDamage ?? 1.5) : 1) * (C.hullTake?.[sk] ?? 1) * (down ? (C.map?.forms?.[sk]?.fieldOffMul ?? 1) : 1);
    ship.state.hp = Math.max(0, (ship.state.hp ?? 0) - Math.round(Math.max(raw * 0.25, raw - (down ? 0 : (C.field?.[sk] ?? 0)) * dt))); } // the distortion field soaks a little, never all
  const hp = Math.round(ship.state.hp ?? 0), fd = ship.state.fieldDown ?? 0; if (run.ship?.hp !== hp || (run.ship?.fieldDown ?? 0) !== fd) run.ship = { hp, max: ship.state.maxHp ?? hp, fieldDown: fd }; // fieldDown: the HUD says FIELD DOWN while the map blast's drain lasts
  if (hp <= 0) return "down";
  // the guns: the nearest hostile in range, in the type it is weakest to
  shipGuns(ctx, K.ship, f, hostile, now, ck, (AR.difficulty ?? []).find((x) => x.id === run.diff)?.ship ?? "islandship");
  // K is the live command row; changes above already land by field.
  return null;
}

// the Arcadia's guns: the nearest hostile in range, in the type it is weakest to. Command stages and the moon's core both fire them (creator 2026-12-04: "wasn't really even shooting at anything")
export function shipGuns(ctx, shipId, f, hostile, now, ck, form) {
  mapAttack(ctx, shipId, f, hostile, now, ck, form);
  if (now >= ck.fire) { const tgs = hostile.filter((e) => Math.hypot(e.feetPosition.x - f.x, e.feetPosition.z - f.z) < (C.range ?? 70)).sort((a, b) => Math.hypot(a.feetPosition.x - f.x, a.feetPosition.z - f.z) - Math.hypot(b.feetPosition.x - f.x, b.feetPosition.z - f.z)).slice(0, C.guns ?? 1); // each battery takes the next nearest (creator 2026-12-08: "where all their firepower went")
    if (tgs.length) ck.fire = now + (C.fireMs ?? 900);
    for (const tg of tgs) { const ty = weakest(tg.state.kind), col = DMG.colors?.[ty] ?? "#ffffff", [r, g, b] = hex(col);
      const from = { x: f.x, y: f.y + 1, z: f.z }, to = { x: tg.feetPosition.x, y: tg.feetPosition.y + 2, z: tg.feetPosition.z }, dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.hypot(dx, dy, dz) || 1, sp = C.boltSpeed ?? 90;
      ctx.emit("fx", { position: from, script: `fx\npop bolt burst=1 life=${(d / sp).toFixed(2)} v=<${(dx / d * sp).toFixed(1)},${(dy / d * sp).toFixed(1)},${(dz / d * sp).toFixed(1)}> col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> sz=1.4 a=1 r=sprite(soft-disc,add,velocity,.06)\npop trail burst=14 life=${(d / sp).toFixed(2)} v=<${(dx / d * sp * 0.97).toFixed(1)},${(dy / d * sp * 0.97).toFixed(1)},${(dz / d * sp * 0.97).toFixed(1)}>*(.6..1) col=<${(r * 2).toFixed(2)},${(g * 2).toFixed(2)},${(b * 2).toFixed(2)}> sz=.5..0.9 a=1>0 r=sprite(soft-disc,add)` });
      ctx.emit("damageNumber", { position: { x: to.x, y: to.y + 2.5, z: to.z }, text: `ARCADIA · ${ty.toUpperCase()}`, color: col, size: 0.8, lifetime: 0.9 });
      hurt(ctx, shipId, tg.id, C.shotDamage ?? 900, to, true, `${WORD[ty] ?? "BEAM CANNON"}[SKS A.]`);
      if (!tg.state.boss && now > (tg.state.evade?.until ?? 0) + (C.evadeEvery ?? 5000)) tg.state.evade = { x: f.x, z: f.z, until: now + (C.evadeMs ?? 1800), side: ctx.random() < 0.5 ? -1 : 1 }; } } // creator 2026-11-27: the mechs get smarter under the Arcadia's guns
}

// the Arcadia's MAP weapon (creator 2026-12-08: "even when in real robot form has a map attack"): every form, one wide blast at every hostile in the ring, like a Super Robot Wars MAP attack
export function mapAttack(ctx, shipId, f, hostile, now, ck, form) {
  const M = C.map ?? {}; if (M.everyMs === 0) return;
  if (ck.mapAt == null) { ck.mapAt = now + (M.firstMs ?? 8000); return; }
  if (now < ck.mapAt) return;
  const W = M.forms?.[form ?? "islandship"] ?? M.forms?.islandship ?? { name: "GRAVITY BLAST", color: "#b48cff" }, [r, g, b] = hex(W.color);
  const R = W.radius ?? M.radius ?? 60, hit = hostile.filter((e) => Math.hypot(e.feetPosition.x - f.x, e.feetPosition.z - f.z) < R);
  if (hit.length < (M.minTargets ?? 2)) { ck.mapAt = now + 1500; return; } // waits for a crowd worth it
  ck.mapAt = now + (W.everyMs ?? M.everyMs ?? 18000);
  const at = { x: f.x, y: f.y, z: f.z };
  if (W.kind === "volley") { volley(ctx, shipId, f, hit.slice(0, W.guns ?? 12), W, now); return; } // the real robot ship: no field to burn, every gun at once
  if (W.drainMs) { const sh = getObj(ctx, shipId); if (sh) sh.state.fieldDown = now + W.drainMs; } // the blast is paid for with the field: it drops a while (creator 2026-12-08: "for a drain on its shields")
  ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 10, z: f.z }, text: `MAP WEAPON · ${W.name}`, color: W.color, size: 2.2, lifetime: 2.2 });
  ctx.emit("shockwave", { position: { x: f.x, y: 1, z: f.z }, speed: R * 1.5, thickness: 4, intensity: 1.2 }, { audience: { nearby: at, radius: R * 3 } });
  ctx.emit("screenShake", { intensity: 0.35, duration: 0.5 }, { audience: { nearby: at, radius: R * 1.5 } });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-map-weapon-gravity-blast-boom.mp3", position: at, volume: 0.9, maxDistance: 300 });
  ctx.emit("fx", { position: { x: f.x, y: 1, z: f.z }, script: `fx\npop ring burst=90 life=.9..1.3 on=disc(2) v=sdir()*<1,0,1>*${(R * 0.9).toFixed(0)} size=1.5..3 col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> a=1>0 sz=$size*(1>2.5) r=sprite(soft-disc,add)\npop core burst=1 life=.6 size=${(R * 0.5).toFixed(0)} col=<${(r * 2).toFixed(2)},${(g * 2).toFixed(2)},${(b * 2).toFixed(2)}> a=.9>0 sz=$size*(.2>1) r=sprite(soft-disc,add)\npop glow burst=1 life=.8 r=light(<${r.toFixed(2)},${g.toFixed(2)},${b.toFixed(2)}>,60,${R})` });
  for (const e of hit) { const to = { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z };
    ctx.emit("fx", { position: to, script: `fx\npop burst burst=24 life=.4..0.8 v=sdir()*(4..10) size=.6..1.2 col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> a=1>0 r=sprite(soft-disc,add)` });
    hurt(ctx, shipId, e.id, (W.damage ?? M.damage ?? 1800) * (e.state.boss ? (M.bossShare ?? 0.5) : 1), to, true, `${W.word ?? "GRAVITY BLAST"}[SKS A. MAP]`); }
}

// the frigate's MAP: every gun on the hull fires once, each bolt at its own hostile, a staggered broadside (creator 2026-12-08: "a solid volley of a bunch of guns at once")
function volley(ctx, shipId, f, hit, W, now) {
  const [r, g, b] = hex(W.color), sp = C.boltSpeed ?? 90, M = C.map ?? {};
  ctx.emit("damageNumber", { position: { x: f.x, y: f.y + 10, z: f.z }, text: `MAP WEAPON · ${W.name}`, color: W.color, size: 2.2, lifetime: 2.2 });
  ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-warship-broadside-volley-many-guns.mp3", position: f, volume: 0.9, maxDistance: 300 });
  ctx.emit("screenShake", { intensity: 0.25, duration: 0.4 }, { audience: { nearby: f, radius: 90 } });
  hit.forEach((e, i) => { const side = i % 2 ? 1 : -1, from = { x: f.x + side * 3, y: f.y + 1 + (i % 3), z: f.z + ((i % 4) - 1.5) * 2 }, to = { x: e.feetPosition.x, y: e.feetPosition.y + 2, z: e.feetPosition.z };
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, d = Math.hypot(dx, dy, dz) || 1;
    ctx.emit("fx", { position: from, script: `fx\npop flash burst=1 life=.15 size=2.5 col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> a=1>0 r=sprite(soft-disc,add)\npop bolt burst=1 life=${(d / sp).toFixed(2)} v=<${(dx / d * sp).toFixed(1)},${(dy / d * sp).toFixed(1)},${(dz / d * sp).toFixed(1)}> col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> sz=1.2 a=1 r=sprite(soft-disc,add,velocity,.06)\npop smoke burst=4 life=.6..1 v=sdir()*(1..2) size=.8..1.4 col=<.4,.38,.36> a=.5>0 sz=$size*(1>2) r=sprite(smoke-puff,alpha)` });
    ctx.emit("fx", { position: to, script: `fx\npop burst burst=20 life=.4..0.7 v=sdir()*(4..9) size=.5..1 col=<${(r * 3).toFixed(2)},${(g * 3).toFixed(2)},${(b * 3).toFixed(2)}> a=1>0 r=sprite(soft-disc,add)` });
    hurt(ctx, shipId, e.id, (W.damage ?? 1200) * (e.state.boss ? (M.bossShare ?? 0.5) : 1), to, true, `${W.word ?? "BEAM CANNON"}[SKS A. MAP]`); });
  // the missile rack (creator 2026-12-08: "and launches missiles too"): each lobs up off the deck and comes down on its own hostile
  const T = W.missileFlight ?? 1.3, gy = -24;
  hit.slice(0, W.missiles ?? 8).forEach((e, i) => { const from = { x: f.x + ((i % 4) - 1.5) * 1.5, y: f.y + 3, z: f.z + (i % 2 ? 2 : -2) }, to = { x: e.feetPosition.x, y: e.feetPosition.y + 1.5, z: e.feetPosition.z };
    const vx = (to.x - from.x) / T, vz = (to.z - from.z) / T, vy = (to.y - from.y - 0.5 * gy * T * T) / T;
    ctx.emit("fx", { position: from, script: `fx\npop missile burst=1 life=${T.toFixed(2)} v=<${vx.toFixed(1)},${vy.toFixed(1)},${vz.toFixed(1)}> acc=<0,${gy},0> col=<3,2.4,1.6> sz=.7 a=1 r=sprite(soft-disc,add,velocity,.12)\npop smoke rate=40 life=.5..0.9 local v=sdir()*.3 size=.4..0.7 col=<.55,.52,.5> a=.6>0 sz=$size*(1>2.2) win=0;${T.toFixed(2)} r=sprite(smoke-puff,alpha)` });
    ctx.emit("fx", { position: to, script: `fx\npop boom burst=26 delay=${T.toFixed(2)} life=.4..0.8 v=sdir()*(5..11) size=.6..1.3 col=<3.2,1.6,.4> a=1>0 r=sprite(soft-disc,add)\npop smoke burst=8 delay=${T.toFixed(2)} life=1..1.6 v=up(1..2)+sdir() size=1..1.8 col=<.3,.28,.26> a=.6>0 sz=$size*(1>2.5) r=sprite(smoke-puff,alpha)` });
    hurt(ctx, shipId, e.id, (W.missileDamage ?? 700) * (e.state.boss ? (M.bossShare ?? 0.5) : 1), to, true, `MISSILE[SKS A. MAP]`); });
}
