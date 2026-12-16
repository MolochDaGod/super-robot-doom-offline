// builtin/physics for the offline runtime (original code): ray casts and point tests on the place's Rapier world.
const E = () => globalThis.SRD;
const placeOf = (ctx) => { const e = E(); const n = ctx?.self?.place ?? ctx?.place?.name; return (n && e.places.get(n)) || e.activePlace; };
export function raycast(ctx, origin, direction, opts = {}) {
  const e = E(); if (!e?.physics || !origin || !direction) return null;
  const o = { ...opts };
  if (opts.ignoreSelf !== false && ctx?.self?.id) o.ignoreEntities = [...(opts.ignoreEntities || []), ctx.self.id];
  return e.physics.raycast(placeOf(ctx), origin, direction, o);
}
export function overlapPoint(ctx, p) { const e = E(); return e?.physics ? e.physics.overlapPoint(placeOf(ctx), p) : { objects: [], hit: false }; }
// the ray under the player's aim: the eye, along the view (a locked pointer aims at the crosshair)
export function getInputRay(ctx, input) {
  const e = E(); const cam = e?.render?.camera; if (!cam) return null;
  const rig = e.cameraRig; const o = rig ? rig.pos : cam.position;
  const v = e.view, cp = Math.cos(v.pitch);
  return { origin: { x: o.x, y: o.y, z: o.z }, direction: { x: -Math.sin(v.yaw) * cp, y: Math.sin(v.pitch), z: -Math.cos(v.yaw) * cp } };
}
export function shapecast(ctx, origin, direction, opts) { return raycast(ctx, origin, direction, opts); }
