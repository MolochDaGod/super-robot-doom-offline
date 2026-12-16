import {dressDrops} from './lib/pickup-style.js';
// the cockpit radar (creator 11-19): units, drops and parts around you, turned so up is where you look.
// runs only on the pilot's own machine, a few times a second, and hands the picture to ui.js as a uiEvent: no shared state.
import { clog } from "./lib/clog.js";
import { raycast } from "builtin/physics";
const SWEEP = 6; // five sweeps/sec; leave census tick free of rays and projectile searches
const RANGE = 160; // my pick: the scope's edge, in metres
// DETECTION (creator 2026-12-06: "If the unit is unactivated as though the pilot is out of it, it is undetected and not on the radar"): a powered-down unit is cold:
// no blip, no IR, no life reading, until it wakes (a pilot inside 50 m of it), takes a hit, or you come inside 60 m of it (my picks)
// Survival pilots have no faction. Friendly relief still has an SKS transponder.
const sameWing = (s,t) => !!t && (s.faction ? s.faction===t.faction : t.ally && t.faction==='sks');
const WAKE = 50, NEAR = 60;
export function hot(ctx, f, me, pilots) {
  const st = f.state ?? {}; if (st.dead) return false;
  if (st.lastHitBy || (st.maxHp && (st.hp ?? st.maxHp) < st.maxHp) || st.aggroOn) return true;
  const q = f.feetPosition; if (Math.hypot(q.x - me.x, q.z - me.z) < NEAR) return true;
  if (pilots) return pilots.some(p => (p.x-q.x)**2 + (p.z-q.z)**2 < WAKE*WAKE);
  return ctx.place.players.some((pl) => pl.state?.frame && !pl.state?.dead && Math.hypot(pl.feetPosition.x - q.x, pl.feetPosition.z - q.z) < WAKE);
}
export function onInput(ctx, input) {
  const ss = ctx.self.session; ss.rs = input.axes?.aimYawSin ?? ss.rs ?? 0; ss.rc = input.axes?.aimYawCos ?? ss.rc ?? 1;
}
// Only display samples cross ticks. No handles, attacks or pickups are cached.
// Low starts collecting echoes two ticks before the sweep, in thirds. Read
// positions again for actual infrared rays, and all status on the sweep itself.
function sample(ctx, list, end) {
  for (;list.i<end;list.i++) {
    const id=list.ids[list.i], p=ctx.getObject(id)?.feetPosition;
    if(p) list.points[list.i]={x:p.x,y:p.y,z:p.z};
  }
}
function reset(ss) { ss.echoes=null; ss.irQueue=null; ss.irShots=null; ss.radarTick=0; }
export function update(ctx) {
  if (!ctx.self.isLocal) return ctx.sleep(5);
  const s = ctx.self.state, ss = ctx.self.session;
  if (!s.frame || s.screen) { if(ss.crateArt)dressDrops(ctx,[]); reset(ss); ss.briefRadar=null; if (ss.radarOn) { ss.radarOn = false; ctx.emit("uiEvent", { name: "radar", payload: null }, { audience: { player: ctx.self.id } }); } return; }
  if (ss.radarOn && (s.menu || ctx.place.state.pz) && ctx.place.timeScale===0) {
    if (ss.radarTick || ss.echoes) reset(ss);
    return;
  }
  if (ss.radarTick > 0) {
    if(ss.radarTick===2 && !s.arcFree && (ctx.quality??ctx.device?.quality)==='low') {
      ss.echoes={ids:ctx.query({tags:['enemy'],select:'ids'}),points:[],i:0,place:ctx.self.place,run:ctx.place.state.arcRunId};
    }
    if(ss.echoes && ss.radarTick<=2) sample(ctx,ss.echoes,Math.ceil(ss.echoes.ids.length*(3-ss.radarTick)/3));
    ss.radarTick--;
    if (ss.irQueue?.length) traceBatch(ctx,ss);
    return;
  }
  const batch=ss.echoes; ss.echoes=null;
  ss.radarTick = SWEEP-1;
  // When the arena is held, reuse the last picture until aim changes,
  // a pilot joins/leaves, or a periodic refresh catches a changed contact.
  const arc=ctx.place.state.arc, a=s.arcFree && arc;
  const k=a?.phase==='brief' && a.launchKey;
  if (k && !s.drillOut) {
    const now=ctx.now(), bp=ss.briefRadar;
    if (bp && bp.key===k && bp.sn===ss.rs && bp.cs===ss.rc && bp.count===ctx.place.playerCount && now<bp.until) return;
    ss.briefRadar={key:k,sn:ss.rs,cs:ss.rc,count:ctx.place.playerCount,until:now+1000};
  } else if (ss.briefRadar) ss.briefRadar=null;
  ss.radarOn = true;
  const me = ctx.self.feetPosition, sn = ss.rs ?? 0, cs = ss.rc ?? 1;
  const rel = (p) => { const dx = p.x - me.x, dz = p.z - me.z; const dy = (p.y ?? me.y) - me.y; return { x: Math.round(dx * cs - dz * sn), f: Math.round(-dx * sn - dz * cs), ...(Math.abs(dy) > 8 ? { u: dy > 0 ? 1 : -1, h: Math.round(Math.abs(dy)) } : {}) }; }; // altitude modifier (creator 2026-12-07: "above and below as radar modifiers for altitude"), past 8 m up or down: my pick
  const all = [], near = [], drops = [], drills = [], ships = [], players = ctx.place.players;
  const staged=batch && batch.place===ctx.self.place && batch.run===ctx.place.state.arcRunId && !s.arcFree;
  function contact(row,q) {
    const state=row.state; if(!q) return;
    const d2=(me.x-q.x)**2+(me.y-q.y)**2+(me.z-q.z)**2;
    const f={id:row.id,state,feetPosition:q,d2};
    all.push(f); if(d2 <= (RANGE*1.2)**2) near.push(f);
  }
  if(staged) {
    for(let i=0;i<batch.ids.length;i++) {
      const row=ctx.getObject(batch.ids[i]); if(row) contact(row,batch.points[i]??row.feetPosition);
    }
  }
  const kinds=staged?['pickup','drill-drop','arcship']:['enemy','pickup','drill-drop','arcship'];
  for (const row of ctx.query({anyTags:kinds})) {
    const tags = row.tags;
    if (!staged && tags.includes('enemy')) contact(row,row.feetPosition);
    if (tags.includes('pickup')) drops.push(row);
    if (tags.includes('drill-drop')) drills.push(row);
    if (tags.includes('arcship')) ships.push(row);
  }
  if(s.pickupCases||ss.crateArt)dressDrops(ctx,drops);
  near.sort((a,b)=>a.d2-b.d2);
  const recovered = grabDrill(ctx,s,ss,drills);
  const pilots = players.filter(pl => pl.state?.frame && !pl.state.dead).map(pl => pl.feetPosition);
  // Reuse the sorted census in the training recorder; never for damage or lock tests.
  ss.recRange=Infinity; ss.recStamp=ctx.now(); ss.recPlace=ctx.self.place;
  for(const f of near) {
    if(f.d2>120*120) break;
    if(f.state.dead || f.state.faction==='sks') continue;
    ss.recRange=Math.hypot(f.feetPosition.x-me.x,f.feetPosition.z-me.z); break;
  }
  // Only local contact records, never the shared enemy state.
  const awake = f => f.awake ??= hot(ctx,f,me,pilots);
  const friendly = f => f.wing ??= sameWing(s,f.state);
  const within = (f,r) => f.d2 <= r*r;
  const out = [];
  const relative = f => f.scope ??= rel(f.feetPosition);
  const add = (rows, k) => { for (const r of rows) { if (r.state?.dead || (k === "foe" && !r.state?.neutral && !(friendly(r)) && !awake(r))) continue; const v = k==="foe" ? relative(r) : rel(r.feetPosition); const d = Math.hypot(v.x, v.f); if (k === "foe" && d > RANGE) continue; out.push({ ...v, d: Math.round(d), k, ally: k === "foe" && friendly(r), calm: k === "foe" && !!r.state?.neutral }); if (out.length > 60) return; } };
  add(near, "foe");
  add(drops, "drop");
  add(recovered ? drills.filter(d=>d.id!==recovered) : drills, "part");
  add(players.filter((p) => p.id !== ctx.self.id && p.state?.frame), "pilot");
  for (const c of arc?.captives ?? []) { if (c.freed || Math.abs((c.y ?? 0) - me.y) > 30) continue; const v = rel(c); const d = Math.hypot(v.x, v.f); if (d < RANGE * 1.5) out.push({ ...v, d: Math.round(d), k: "life" }); } // captives: green life readings (creator 2026-12-06)
  for (const r of ships) { const v = rel(r.feetPosition); out.push({ ...v, d: Math.round(Math.hypot(v.x, v.f)), k: "ship" }); } // the SKS Arcadia: its own blue ship mark, always on the scope (creator 2026-12-04)
  heat(ctx, me, ss, near, within, awake, friendly);
  // BOSS ARROWS (creator 2026-12-07: "arrows to point at the bosses"): every living boss on this stage, any range, hot or cold, with its name
  const bo = []; for (const r of all) { const st = r.state ?? {}; if (!st.boss || st.dead || st.gone || (st.hp ?? 1) <= 0 || st.neutral || (friendly(r)) || !r.feetPosition || Math.abs(r.feetPosition.y - me.y) > 60) continue; /* this floor's bosses only: the boardroom's don't crowd the ark surface (tester 2026-12-07) */ const v = relative(r); bo.push({ ...v, d: Math.round(Math.hypot(v.x, v.f)), n: String(st.boss).split(" ·")[0].slice(0, 22) }); if (bo.length >= 8) break; }
  // REAR WARNING (creator 2026-12-07: "an alert or something for rear attack please? On all mechs"): the nearest awake hostile inside 45 m in the back 120 degrees, my picks
  // THE HATCH ARROW (tester 2026-12-07: nothing pointed to the hatch ~600 m off): this floor's iris, red while sealed, green once clear
  let hx = null; if (!arc?.surrender) for (const h of arc?.arkHatch ?? [])  /* the war is won: no sealed-hatch arrow over YOU WIN (tester 2026-12-07) */ { if (me.y < h.y - 5 || me.y > h.y + 130) continue; const v = rel(h); hx = { ...v, d: Math.round(Math.hypot(v.x, v.f)), open: !!h.open }; }
  let rear = null; for (const r of near) { if (!within(r,45)) break; const st = r.state ?? {}; if (st.dead || st.neutral || (friendly(r)) || !awake(r)) continue; const v = relative(r), d = Math.hypot(v.x, v.f); if (v.f < -0.5 * d && (!rear || d < rear.d)) rear = { x: v.x, f: v.f, d: Math.round(d), n: String(st.boss ?? st.label ?? st.name ?? st.kind ?? "HOSTILE").split(" ·")[0].slice(0, 22).toUpperCase() }; }
  if (rear && !ss.rearWas) quietBeep(ctx); ss.rearWas = !!rear;
  ctx.emit("uiEvent", { name: "radar", payload: { r: RANGE, b: out, bo, rear, hx, z: scan(arc, me, rel, all, awake, friendly) } }, { audience: { player: ctx.self.id } });
}

// TAC SCAN (creator 2026-12-06: "contact zones probabilities more clearly defined and structure names on the HUD ... Life Readings ... heat signatures like a mech screen"):
// the named places of this stage near you, each with how many heat signatures sit within 70 m of it and the odds you meet them there.
// odds = 1 - e^(-0.55 x hostiles): 1 signature ~42%, 3 ~81%, 5+ ~94% (my pick). Captives read as green life, never as contact.
const ZONE_R = 70;
function scan(a, me, rel, all, awake, friendly) {
  if (!a || a.phase !== "fight") return null;
  const fy = a.floorYs ? Array.from(a.floorYs) : null, floorOf = (y) => fy ? fy.reduce((b, v, i) => Math.abs(v - (y ?? 0)) < Math.abs(fy[b] - (y ?? 0)) ? i : b, 0) : 0, myF = floorOf(me.y);
  const zs = [], here = (p) => !fy || floorOf(p.y) === myF;
  for (const c of a.captives ?? []) if (!c.freed && here(c)) zs.push({ p: c, n: c.dome ? `CAPTIVE CELL · FLOOR ${c.dome}` : "CAPTIVE CELL", inn: 4 });
  if (fy && myF < fy.length - 1) { const st = (a.rooms ?? []).filter((r) => r.S === 30 && Math.abs((r.y ?? 0) - fy[myF]) < 2); if (st[0]) zs.push({ p: st[0], n: `STAIRS DOWN · B${myF + 2}` }); }
  const ex = (a.execSpots ?? []).filter(here); ex.forEach((e, i) => zs.push({ p: e, n: fy && myF === fy.length - 1 ? "HQ BOARDROOM" : `EXEC STAND ${String.fromCharCode(65 + i)}` }));
  if (a.gate && here(a.gate)) zs.push({ p: a.gate, n: "MISSION EXIT" });
  if (a.cache && !a.cache.taken && here(a.cache)) zs.push({ p: a.cache, n: "SUPPLY CACHE" });
  if (!zs.length) return null;
  const closest = zs.map(z => {
    const v = rel(z.p);
    return { z, d: Math.round(Math.hypot(v.x,v.f)), a: Math.round(Math.atan2(v.x,v.f)*100)/100 };
  }).sort((x,y) => x.d-y.d).slice(0,4);
  // Copy each zone centre once, not once per mech per candidate.
  for (const v of closest) {
    const p=v.z.p; v.x=p.x; v.y=p.y??0; v.zc=p.z; v.h=0;
  }
  for (const f of all) {
    const q=f.feetPosition;
    for (const v of closest) {
      const dx=q.x-v.x, dz=q.z-v.zc;
      if (dx*dx+dz*dz >= ZONE_R*ZONE_R || (fy && Math.abs(q.y-v.y)>=30)) continue;
      if (!(f.zoneHot ??= !f.state.dead && !f.state.neutral && !friendly(f) && awake(f))) break;
      v.h++;
    }
  }
  return closest.map(({z,d,a,h}) => {
    return {n:z.n, d, a, h, inn:z.inn ?? 0, c:h ? Math.round((1-Math.exp(-.55*h))*100) : 0};
  });
}

// the drill comes back from further off (creator 11-19): 6 m around you, up to 20 m the nearer you run to mach 3 (my picks).
// checked along the path you ran since the last look, so a mach pass still grabs it.
const GRAB = 6, BONUS = 14;
function grabDrill(ctx, s, ss, drills) {
  const p = ctx.self.feetPosition, last = ss.lastP ?? p; ss.lastP = { x: p.x, z: p.z };
  if (!s.drillOut || s.dead) return;
  const mach = s.vision ? (s.mach ?? 1) : 0, reach = GRAB + BONUS * Math.max(0, 1 - Math.abs(mach - 3) / 3);
  for (const d of drills) {
    if (d.state?.taken || d.state?.ownerId !== ctx.self.id) continue;
    const q = d.feetPosition, ax = p.x - last.x, az = p.z - last.z, L = ax * ax + az * az;
    const t = L ? Math.max(0, Math.min(1, ((q.x - last.x) * ax + (q.z - last.z) * az) / L)) : 0;
    const dist = Math.hypot(q.x - (last.x + ax * t), q.z - (last.z + az * t));
    if (dist > reach) continue;
    d.state.taken = true; s.drillOut = null;
    ctx.emit("playSound", { clip: "cdn/moodboard-realistic-gritty/sfx-drill-spin-up-whir.mp3", position: p, volume: 0.8 });
    ctx.emit("damageNumber", { position: { ...p, y: p.y + 3 }, text: mach >= 2 ? `DRILL SNATCHED AT MACH ${mach}` : "DRILL RECOVERED", color: "#ff7a3a" });
    clog(ctx, `DRILL RECOVERED · ${Math.round(dist)} m grab${mach ? ` at mach ${mach}` : ""}`, "#ff7a3a", ctx.self.id);
    const id=d.id; ctx.destroy(id); return id;
  }
}

// IR HEAT SIGNATURES (creator 2026-12-06): a hostile hidden from you (inside a building, behind cover, in fog, in the dark, behind a storm of shots) glows red-orange through the wall on your screen alone;
// the moment you have a clear line to it the IR shuts off. Checked 5x a second from your eye height, 140 m out, 12 nearest (my picks).
function heat(ctx, me, ss, near, within, awake, friendly) {
  const on = ss.ir ?? (ss.ir = {}), seen = {};
  // Store only IDs; read current positions on the tick each ray actually runs.
  const pending=[],s=ctx.self.state;
  for (let i=0; i<12 && i<near.length; i++) {
    const f=near[i]; if (!within(f,140)) break;
    if (f.state?.dead || f.state?.neutral || friendly(f) || !awake(f)) continue;
    seen[f.id]=1; pending.push(f.id);
  }
  for (const id of Object.keys(on)) if (!seen[id]) { delete on[id]; ctx.emit("highlightClear", { target: id }, { audience: { player: ctx.self.id } }); }
  const memo=ss.irSight??(ss.irSight={});
  for(const id of Object.keys(memo)) if(!seen[id])delete memo[id];
  ss.irQueue=pending;
  if (!pending.length) return;
  // the other veils (creator 2026-12-06): heavy fog past half its depth, deep dark past 90 m (night on a world's surface, under Pluto's ice), or 3+ shots crowding the line within 2.5 m (my picks)
  const A = ctx.place.atmosphere ?? {}, fg = A.fog ?? {}, arc = ctx.place.state?.arc ?? {}, tod = A.timeOfDay ?? 12;
  const fogAt = fg.density ? 1.2 / fg.density : fg.far != null && fg.far < 5000 ? (fg.near ?? 0) + (fg.far - (fg.near ?? 0)) * 0.5 : Infinity;
  const dark = arc.type === "pluto-hex" || (arc.kind !== "space" && (tod < 5.5 || tod > 19.5));
  ss.irWeather={fogAt,dark}; ss.irShots=null;
}
function traceBatch(ctx,ss) {
  const me=ctx.self.feetPosition, eye={x:me.x,y:me.y+4,z:me.z}, on=ss.ir;
  const {fogAt,dark}=ss.irWeather;
  let shots=ss.irShots;
  const veiled = (d, t) => { if (d > fogAt || (dark && d > 90)) return true; if (!shots) {
      const ids=ctx.query({ anyTags: ["eshot", "projectile"], radius: 140, select:'ids' });
      shots=ss.irShots=[];
      if(ids.length>=3) for(const id of ids) { const p=ctx.getObject(id)?.feetPosition; if(p) shots.push({x:p.x,y:p.y,z:p.z}); }
    }
    if (shots.length < 3) return false;
    const ax = t.x - eye.x, ay = t.y - eye.y, az = t.z - eye.z, L2 = ax * ax + ay * ay + az * az || 1; let n = 0;
    for (const p of shots) { const u = Math.max(0, Math.min(1, ((p.x - eye.x) * ax + (p.y - eye.y) * ay + (p.z - eye.z) * az) / L2));
      if (u > 0.05 && u < 0.95 && (p.x-eye.x-ax*u)**2 + (p.y-eye.y-ay*u)**2 + (p.z-eye.z-az*u)**2 < 6.25 && ++n >= 3) return true; }
    return false; };
  const epoch=ctx.place.state.coverEpoch, now=ctx.now();
  // Two first, then divide the remainder across the four remaining ticks.
  const batch=ss.radarTick===4 ? 2 : Math.ceil(ss.irQueue.length/(ss.radarTick+1));
  for (const id of ss.irQueue.splice(0,batch)) {
    const f=ctx.getObject(id), pos=f?.feetPosition;
    if (!pos || f.state.dead) continue;
    const t = { x: pos.x, y: pos.y + 3, z: pos.z }, dx = t.x - eye.x, dy = t.y - eye.y, dz = t.z - eye.z, d = Math.hypot(dx, dy, dz) || 1;
    // Only cover, not moving shots or weather. A short expiry covers moving hulls.
    const memo=ss.irSight??(ss.irSight={}), last=memo[id];
    let hit;
    if(d > fogAt || (dark && d > 90)) hit=true;
    else if(last && last.epoch===epoch && now<last.until && last.ex===eye.x && last.ey===eye.y && last.ez===eye.z && last.x===t.x && last.y===t.y && last.z===t.z) hit=last.hit;
    else {
      hit=d>4 && !!raycast(ctx,eye,{x:dx/d,y:dy/d,z:dz/d},{distance:d-4,bodies:'static',physicsOnly:true});
      memo[id]={epoch,until:now+650,ex:eye.x,ey:eye.y,ez:eye.z,x:t.x,y:t.y,z:t.z,hit};
    }
    if (!hit && !veiled(d,t)) {
      if (on[id]) { delete on[id]; ctx.emit("highlightClear",{target:id},{audience:{player:ctx.self.id}}); }
      continue;
    }
    if (!on[f.id]) { on[f.id] = 1; ctx.emit("highlightSet", { target: f.id, color: "#ff5a1f", style: "xray", intensity: 1.4, fill: "#ff5a1f59" }, { audience: { player: ctx.self.id } }); }
  }

}

function quietBeep(ctx) { ctx.emit("playSound", { clip: "cdn/moodboard-scifi-neon/sfx-rear-warning-double-beep.mp3", volume: 0.5 }, { audience: { player: ctx.self.id } }); }
