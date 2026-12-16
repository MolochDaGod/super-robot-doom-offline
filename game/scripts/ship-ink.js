import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'builtin/three';
export function material(ctx){
  if(ctx.quality!=='low')return new MeshStandardNodeMaterial();
  const m=new MeshBasicNodeMaterial(), c=ctx.map.texture.sample(ctx.map.uv);
  m.colorNode=c.rgb; m.opacityNode=c.a; m.alphaTest=.48; return m;
}
