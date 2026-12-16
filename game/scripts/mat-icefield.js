// Keep the four authored ground colours and the same relief. On handhelds reuse a single
// frost tile for both fine grain and broad patches rather than layering full PBR maps.
import { vertexColor, positionWorld, vec2, float } from 'builtin/tsl';
import { MeshStandardNodeMaterial, SRGBColorSpace } from 'builtin/three';
export function material(ctx) {
  const m = new MeshStandardNodeMaterial();
  if ((ctx.device?.quality ?? ctx.quality) === 'low') {
    const tex = ctx.texture('/cdn/value.7691da2dd342572ccddca71098f32bde42f2c73d917691fc507d1638aeef06f8.png');
    m.colorNode=vertexColor().rgb.mul(tex.sample(positionWorld.xz.mul(.065)).g.mul(.76).add(.42));
    m.roughnessNode=float(1); return m;
  }
  if (ctx.device?.class !== 'mobile' && ctx.device?.class !== 'tablet') {
    const g = ctx.terrain.ground;
    m.colorNode = g.color;
    m.normalNode = g.normal;
    m.roughnessNode = g.roughness;
    m.metalnessNode = g.metalness;
    m.emissiveNode = g.emissive;
    return m;
  }
  const tile = ctx.texture('cdn/texture-terrain-snow-realistic-albedo.png');
  tile.colorSpace = SRGBColorSpace;
  const p = positionWorld.xz.add(positionWorld.y.mul(vec2(.41,.53)));
  const frost = tile.sample(p.mul(.34)).g;
  const drift = tile.sample(vec2(p.x.add(p.y),p.y.sub(p.x)).mul(.043)).g;
  m.colorNode = vertexColor().rgb.mul(frost.mul(.48).add(drift.mul(.26)).add(.57));
  m.roughnessNode = float(.78);
  return m;
}
