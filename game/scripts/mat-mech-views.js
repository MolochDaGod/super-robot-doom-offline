// An enemy mech's sprite, drawn the way Unreal '98 did it: each viewer sees the view that fits where they stand.
// layers: 0 front · 1 side (faces image-left, mirrored for its other flank) · 2 back · 3 top-down · 4..7 the 2x2 death sheet seen from each of those.
// params: f s b t = alive views, d ds db dt = death sheets; heading = the mech's facing, atan2(x, z) in radians (enemy.js writes it on a turn);
// flat = 1: the card lies on its back over the mech and shows only the top view, turned with heading, only from above (creator 2026-11-16).
// stage = -1 alive, 0..3 = the death frame (enemy.js steps it as the wreck burns and blows).
import { vec2, vec3, vec4, uv, float, atan, abs, mod, select, normalize, cameraPosition, modelWorldMatrix, floor } from "builtin/tsl";
import { MeshBasicNodeMaterial } from "builtin/three";

export function material(ctx) {
  const P = ctx.params;
  const F0 = P.f ?? P.s ?? P.b ?? P.t ?? P.d ?? "/cdn/value.e3f6d530f72475eb793484f1092432585b7c1011b7173a1cdf486902c43e8041.png", D0 = P.d ?? F0; const tex = ctx.texture([F0, P.s ?? F0, P.b ?? F0, P.t ?? F0, D0, P.ds ?? D0, P.db ?? D0, P.dt ?? D0]); // a missing view borrows another, never undefined
  const heading = ctx.param("heading", 0), stage = ctx.param("stage", -1), flinch = ctx.param("flinch", 0); // flinch: -1..1, the top rocks that way on a hit
  const pos = modelWorldMatrix.mul(vec4(0, 0, 0, 1)).xyz;
  const d = cameraPosition.sub(pos);
  const rel = mod(atan(d.x, d.z).sub(heading).add(Math.PI), float(Math.PI * 2)).sub(Math.PI); // where the eye stands, around the mech
  const a = abs(rel);
  const fromAbove = normalize(d).y.greaterThan(0.62); // ~38° above the mech: the flat top card takes over
  const ring = select(a.lessThan(0.785), float(0), select(a.greaterThan(2.356), float(2), float(1)));
  const view = P.flat ? float(3) : select(fromAbove, float(3), ring);
  const flip = view.equal(1).and(rel.lessThan(0));
  const ur = uv().sub(0.5), ca = heading.sub(Math.PI).cos(), sa = heading.sub(Math.PI).sin(); // the flat card's art turns with the mech
  const u0 = P.flat ? vec2(ur.x.mul(ca).sub(ur.y.mul(sa)), ur.x.mul(sa).add(ur.y.mul(ca))).add(0.5) : uv(), u = vec2(u0.x.add(flinch.mul(0.14).mul(u0.y)), u0.y.add(flinch.abs().mul(0.03)));
  const ux = select(flip, u.x.oneMinus(), u.x), alive = vec2(ux, u.y);
  const f = stage.max(0).min(3), col = mod(f, 2), row = floor(f.div(2));
  const sheet = vec2(u0.x.mul(0.5).add(col.mul(0.5)), u0.y.mul(0.5).add(row.oneMinus().mul(0.5))); // the wreck holds still: no flip, no flinch rock
  const dead = stage.greaterThanEqual(0);
  const c = tex.sample(vec3(select(dead, sheet, alive), select(dead, select(view.equal(3), float(7), float(4)), view)));
  const m = new MeshBasicNodeMaterial();
  // an ace (creator 2026-11-21): its armour wears the tier's colour, the shading kept
  const tc = vec3(ctx.param("tr", 1), ctx.param("tg", 1), ctx.param("tb", 1)), aceOn = ctx.param("ace", 0); // tier colour as numbers (a string param is dropped after build)
  const lum = c.r.mul(0.3).add(c.g.mul(0.59)).add(c.b.mul(0.11)), plate = lum.sub(0.22).mul(4).max(0).min(1).mul(aceOn.mul(0.85)); // armour plates take the colour; dark joints and guns stay
  const base = c.rgb.mul(plate.oneMinus()).add(tc.mul(lum.mul(1.6)).mul(plate));
  m.colorNode = base.mul(flinch.abs().mul(0.5).add(1)).add(vec3(0.22, 0.08, 0.02).mul(flinch.abs()));
  const inside = u0.x.greaterThanEqual(0).and(u0.x.lessThanEqual(1)).and(u0.y.greaterThanEqual(0)).and(u0.y.lessThanEqual(1));
  // the flat card sits higher than the upright one, so measured from its own centre it read "not above yet" while the upright
  // already hid: a band where the mech vanished. the flat card now takes over from a lower angle (~24°) so the two overlap
  const flatAbove = normalize(d).y.greaterThan(0.4);
  // the upright card now billboards fully (sim.js), tipping back to face a pilot overhead and showing the top art there;
  // the old flat card read as the mech flopping over (creator 2026-11-17), so it stays hidden
  // the unseen: a cutout can't fade, so hidden it keeps only a stipple of its pixels (veil = the share kept), full when revealed
  const grain = uv().mul(256).floor().dot(vec2(12.9898, 78.233)).sin().mul(43758.5453).fract();
  m.opacityNode = P.flat ? float(0) : P.ghost ? c.a.mul(grain.lessThan(ctx.param("veil", 1)).select(float(1), float(0))) : c.a; // one card at a time: upright from the side, flat from above
  m.transparent = true;
  m.alphaTest = 0.5;
  return m;
}
