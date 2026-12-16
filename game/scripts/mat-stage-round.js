import {materialColor} from 'builtin/tsl';
import {MeshBasicNodeMaterial} from 'builtin/three';
import {material as stage} from './mat-stage.js';
export function material(ctx){
  if(ctx.quality!=='low')return stage(ctx);
  const m=new MeshBasicNodeMaterial();m.colorNode=materialColor.mul(1.32);return m;
}
