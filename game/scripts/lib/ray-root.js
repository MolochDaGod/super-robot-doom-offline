// A shot that strikes an enemy's painted art (a tagless child sprite) counts as the enemy itself (Savi 2026-12-05: hits on the picture were read as a wall, zero damage)
import { raycast as rc } from "builtin/physics";
export function raycast(ctx, o, d, opt = {}) {
  const ign = opt.ignoreEntities ? opt.ignoreEntities.flatMap((id) => [id, `${id}/art`, `${id}/tag`]) : undefined;
  const h = rc(ctx, o, d, ign ? { ...opt, ignoreEntities: ign } : opt);
  if (h?.id) { let t = ctx.getObject(h.id), n = 0; while (t && !t.tags?.includes("enemy") && t.parent?.id && n++ < 3) { const p = ctx.getObject(t.parent.id); if (p?.tags?.includes("enemy")) { return { ...h, id: p.id }; } t = p; } }
  return h;
}
