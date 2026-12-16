// ARCADE's referee, its DOOR (Savi 2026-12-03, lightweight pass: 210 KB off the front door's first wave). The campaign ladder, stages, hangar, contacts,
// capital ships, Moon core, Sun finale, run clock and records all live in scripts/arcade-sim.js; it is asked for the first tick a pilot stands here
// (or a run's row is waiting) and every tick is handed through. A place nobody is in costs the front door one small file.
let M = null, P = null;
const load = () => (P ??= import("../../scripts/arcade-sim.js").then((m) => (M = m)).catch(() => { P = null; }));
export function tick(ctx) {
  if (M) return M.tick(ctx);
  const s = ctx.place.state; if (ctx.place.players.length || s.arc || s.arcQ) load();
}
// reload 2026-12-07 ending menu
