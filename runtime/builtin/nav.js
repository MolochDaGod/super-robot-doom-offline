// builtin/nav for the offline runtime (original code): a walk route. Straight when the way is open, else a coarse grid search
// around what the place's physics world blocks.
const E = () => globalThis.SRD;
export function findPath(ctx, from, to, opts = {}) {
  const e = E(); const ph = e?.physics; const place = (ctx?.self?.place && e.places.get(ctx.self.place)) || e.activePlace;
  const up = 1.2;
  const clear = (a, b) => { if (!ph) return true; const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz); if (L < 0.01) return true; const h = ph.raycast(place, { x: a.x, y: (a.y ?? 0) + up, z: a.z }, { x: dx / L, y: 0, z: dz / L }, { distance: L, ignoreEntities: ctx?.self?.id ? [ctx.self.id] : [], excludeTags: ["enemy", "player", "unit", "projectile"] }); return !h; };
  if (clear(from, to)) return { ok: true, partial: false, points: [{ x: to.x, y: to.y ?? 0, z: to.z }] };
  // A* on a 2 m grid within the budget
  const S = 2, budget = Math.min(opts.budget ?? 800, 2000);
  const key = (i, j) => i + "," + j, gi = (x) => Math.round(x / S);
  const start = [gi(from.x), gi(from.z)], goal = [gi(to.x), gi(to.z)];
  const open = [[start, 0, Math.hypot(goal[0] - start[0], goal[1] - start[1])]], came = new Map(), cost = new Map([[key(...start), 0]]);
  let best = start, bestH = Infinity, n = 0;
  while (open.length && n++ < budget) {
    open.sort((a, b) => a[1] + a[2] - (b[1] + b[2]));
    const [c, g] = open.shift();
    const h = Math.hypot(goal[0] - c[0], goal[1] - c[1]);
    if (h < bestH) { bestH = h; best = c; }
    if (h < 1) { best = c; break; }
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nc = [c[0] + di, c[1] + dj], k = key(...nc), ng = g + Math.hypot(di, dj);
      if (ng >= (cost.get(k) ?? Infinity)) continue;
      if (!clear({ x: c[0] * S, y: from.y, z: c[1] * S }, { x: nc[0] * S, y: from.y, z: nc[1] * S })) continue;
      cost.set(k, ng); came.set(k, c); open.push([nc, ng, Math.hypot(goal[0] - nc[0], goal[1] - nc[1])]);
    }
  }
  const pts = []; let c = best;
  while (c && key(...c) !== key(...start)) { pts.unshift({ x: c[0] * S, y: from.y ?? 0, z: c[1] * S }); c = came.get(key(...c)); }
  const reached = bestH < 1;
  if (reached) pts.push({ x: to.x, y: to.y ?? 0, z: to.z });
  return { ok: pts.length > 0, partial: !reached, points: pts };
}
