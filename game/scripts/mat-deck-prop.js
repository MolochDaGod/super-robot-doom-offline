import {billboarding} from 'builtin/tsl';
import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'builtin/three';
export function material(ctx) {
  if(ctx.params?.caseSkin||(!ctx.params?.token&&ctx.quality!=='low')){ const m=new MeshStandardNodeMaterial(); m.transparent=true;return m; }
  const m=new MeshBasicNodeMaterial();
  m.vertexNode=billboarding({horizontal:true, vertical:!!ctx.params?.token});
  const c=ctx.map.texture.sample(ctx.map.uv);
  m.colorNode=c.rgb;
  m.opacityNode=c.a; m.alphaTest=.48;
  return m;
}
