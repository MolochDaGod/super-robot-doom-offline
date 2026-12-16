// REACH (Savi 2026-12-07, creator: "make sure physics real life apply so we don't get hit invisibly"): a blow lands on a pilot only
// when no solid stage piece stands between. Point blank (inside 3 m) always lands; past that one ray against static colliders
// (walls, floors, towers) must find nothing before the pilot. Mechs in between don't block: only the city does.
import { raycast } from "builtin/physics";
export function canReach(ctx, from, pl, ignoreId, h = 2) {
  const fp = pl.feetPosition; if (!fp || !from) return true;
  const fy = from.y ?? fp.y;
  if (Math.hypot(fp.x - from.x, fp.z - from.z) < 3 && Math.abs(fp.y - fy) < 4) return true;
  const eye = { x: from.x, y: fy + h, z: from.z }, q = { x: fp.x - eye.x, y: fp.y + 1.5 - eye.y, z: fp.z - eye.z }, L = Math.hypot(q.x, q.y, q.z) || 1;
  const hit = raycast(ctx, eye, { x: q.x / L, y: q.y / L, z: q.z / L }, { distance: L, ignoreEntities: ignoreId ? [ignoreId] : [], physicsOnly: true, bodies: "static" });
  return !hit || hit.distance >= L - 0.6;
}
