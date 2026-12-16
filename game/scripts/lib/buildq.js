// THE BUILD QUEUE (creator 2026-12-02: "DOOM simplification of things... run on even integrated graphics machines"):
// a stage used to be spawned whole inside one sim tick (92.8 ms measured against a 33.3 ms budget), a hitch every
// pilot felt at each stage start. Now the sim's code runs as before, every roll in the same order, but each
// ctx.spawn / ctx.destroy it makes is a ROW on a queue; the rows are landed a time-sliced few per tick.
// The floor under the warp point is always landed in the first slice, so nobody falls through a half-built stage.
// No game rule lives here: only WHEN a row lands.
const clock = typeof performance !== "undefined" && performance?.now ? () => performance.now() : typeof Date !== "undefined" ? () => Date.now() : null;
export const hasClock = !!clock;
export const nowMs = () => (clock ? clock() : 0);
let MINT = 0;
export function makeQ() { return { rows: [], pend: new Map(), at: 0, n: 0, ticks: 0, maxMs: 0, genMs: 0, total: 0 }; }
const stateOf = (spec) => (spec.state ??= {});
// the sim's ctx with spawn/destroy turned into rows. A handle asked for before its row lands answers from the row:
// state written to it rides the spec (populate tags a fresh mech .edf / .pilotKill this way).
export function qctx(ctx, Q) {
  return {
    raw: ctx,
    get place() { return ctx.place; }, get world() { return ctx.world; }, get self() { return ctx.self; }, get quality() { return ctx.quality; },
    random: () => ctx.random(), now: () => ctx.now(), emit: (a, b, c) => ctx.emit(a, b, c), query: (a) => ctx.query(a), log: (...a) => ctx.log(...a),
    sql: (...a) => ctx.sql(...a), after: (...a) => ctx.after(...a), cancel: (a) => ctx.cancel(a), notifyDm: (...a) => ctx.notifyDm(...a),
    getObject: (id) => { const r = Q.pend.get(id); if (r) return { id, tags: r.s.tags ?? [], get state() { return stateOf(r.s); }, set state(v) { r.s.state = v; }, feetPosition: r.s.feetPosition, pending: true }; return ctx.getObject(id); },
    spawn: (a, b) => { const spec = b ?? a, given = typeof a === "string" ? a : spec?.id, id = given ?? `q${Math.floor(ctx.now()).toString(36)}x${(MINT = (MINT + 1) % 1e9).toString(36)}`;
      const r = { id, s: spec, own: !given }; Q.rows.push(r); Q.pend.set(id, r); return id; },
    sweep: (tags) => { Q.rows.push({ sweep: tags }); }, // "everything wearing these tags goes": the census is read when the row lands, never in the tick that rolls the next stage
    destroy: (id) => { const r = Q.pend.get(id); if (r) { r.dead = true; Q.pend.delete(id); return; } Q.rows.push({ id, kill: true }); },
  };
}
// the floor first: a static slab whose footprint holds the warp point (stage, hangar and mode warps all land within a few metres of it)
function isFloor(s, pt) {
  const ph = s.physics, f = s.feetPosition, P = s.primitive; if (!f || !P || !(ph === "static" || ph?.body === "static") || typeof f.y !== "number") return false;
  const dx = Math.abs((f.x ?? 0) - pt.x), dz = Math.abs((f.z ?? 0) - pt.z), b = pt.y ?? 0;
  if (b > 2) { const pw = P.params ?? {}, w = P.width ?? pw.w, d = P.depth ?? pw.d; return !!w && !!d && f.y <= b + 1.5 && f.y >= b - 12 && dx <= w / 2 + 6 && dz <= d / 2 + 6; } // a raised start (Pluto's ark surface): the slab under it, at its height
  if(P.script==='scripts/stage-slab.js'){const {w,d,h}=P.params;return f.y+h<=1.5 && dx<=w/2+6 && dz<=d/2+6;}
  if (P.kind === "box") return f.y + (P.height ?? 1) <= 1.5 && dx <= (P.width ?? 1) / 2 + 6 && dz <= (P.depth ?? 1) / 2 + 6 && (P.width ?? 1) >= 8 && (P.depth ?? 1) >= 8;
  if (P.kind === "cylinder") { const r = Math.max(P.radiusTop ?? P.radius ?? 1, P.radiusBottom ?? P.radius ?? 1); return r >= 6 && f.y + (P.height ?? 1) <= 1.5 && Math.hypot(dx, dz) <= r + 6; }
  return f.y <= 0.5 && Math.hypot(dx, dz) <= 40 && (P.kind === "scripted" || P.kind === "extrude" || P.kind === "plane" || P.kind === "circle");
}
export function floorFirst(Q, pt) { if (Q.rows.length < 8) return; const a = [], b = [];
  for (const r of Q.rows) { if (!r.kill && !r.dead && r.own && isFloor(r.s, pt)) { r.must = true; a.push(r); } else b.push(r); }
  Q.kept = new Map(a.map((r) => [r.id, r])); if (a.length) Q.rows = a.concat(b); }
// land rows until the slice is spent (ms since t0, or a fixed count with no clock); `must` rows always land. True when empty.
export function drain(ctx, Q, t0, ms, count = 10) {
  const rows = Q.rows; let i = Q.at, n = 0, last = 0; Q.ticks++;
  for (; i < rows.length; i++) { const r = rows[i], el = clock ? clock() - t0 : 0;
    if (!r.must && (clock ? el >= ms || (n > 0 && el + last > ms + 3) : n >= count)) break; // a costly row (a mech with its art) is not started at the end of a slice
    if (r.dead) continue;
    if (r.sweep) { // the old stage: one tag's census per visit, its rows cut in right here; the floor already landed ahead of it stays
      const tag = r.sweep[r.k ?? 0], kills = []; for (const q of ctx.query({ tags: [tag], select: "ids" })) { const id = q.id ?? q, mine = Q.kept?.get(id); if (!mine) kills.push({ id, kill: true }); }
      r.k = (r.k ?? 0) + 1; rows.splice(i + 1, 0, ...kills, ...(r.k < r.sweep.length ? [r] : [])); n++; last = clock ? clock() - t0 - el : 0; continue; }
    try { if (r.kill) { if (ctx.getObject(r.id)) ctx.destroy(r.id); } else { Q.pend.delete(r.id); ctx.spawn(r.id, r.s); } } catch (e) { ctx.log("buildq row", r.id, String(e)); }
    r.s = null; n++; if (clock) last = clock() - t0 - el; }
  Q.at = i; Q.n += n; if (clock) Q.maxMs = Math.max(Q.maxMs, clock() - t0);
  if (i >= rows.length) { Q.rows = []; Q.at = 0; Q.pend.clear(); Q.kept = null; return true; }
  return false;
}
