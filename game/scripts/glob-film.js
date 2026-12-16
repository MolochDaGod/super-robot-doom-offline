import {MeshBasicNodeMaterial,MeshStandardNodeMaterial} from 'builtin/three';
import {vec3} from 'builtin/tsl';
export function material(ctx){
  if(ctx.quality!=='low')return new MeshStandardNodeMaterial();
  const m=new MeshBasicNodeMaterial(),c=ctx.map.texture.sample(ctx.map.uv);
  const {part,alarm}=ctx.params;
  m.colorNode=alarm?(part==='eye'?vec3(c.r.mul(1.6).add(c.g.mul(.65)),c.g.mul(.008),c.b.mul(.018)):c.rgb.mul(2).add(vec3(.01,.48,.27))):c.rgb;
  m.emissiveNode=vec3(0);m.opacityNode=c.a;m.alphaTest=.46;return m;
}
