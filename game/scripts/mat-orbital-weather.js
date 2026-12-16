// The weather map is polar-unwrapped: u is longitude around this storm, v=1 at its eye.
// Spin the core under a still outer shelf. No motion of the silhouette or the globe itself.
import { uv, vec2, mix, smoothstep, time } from 'builtin/tsl';
import { MeshStandardNodeMaterial, SRGBColorSpace } from 'builtin/three';
export function material(ctx) {
  if(ctx.quality==='low') return new MeshStandardNodeMaterial();
  const m = new MeshStandardNodeMaterial(), t = ctx.texture(ctx.params?.map ?? '/cdn/value.69aa9e89da913015c47041e1fca46e73d09858dde8f87d4d7d248c6eea45424c.png');
  t.colorSpace = SRGBColorSpace;
  const p=uv(), v=p.y.clamp(.002,.998), still=t.sample(vec2(p.x,v));
  const core = smoothstep(.22,.63, v.oneMinus().mul(ctx.param('radial',9))).oneMinus();
  const longitude = p.x.add(time.mul(ctx.param('spin',.01)));
  const inner = t.sample(vec2(longitude,v));
  m.colorNode = mix(still.rgb,inner.rgb,core.mul(.92));
  m.emissiveNode = m.colorNode.mul(.21);
  m.opacityNode = still.a;
  m.transparent = true;
  m.depthWrite = false;
  return m;
}
