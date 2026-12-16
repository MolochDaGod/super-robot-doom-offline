import {positionWorld,normalWorld,vec2,vec3,materialColor,time,select,float,sin,cos,smoothstep,mix,normalize,dot,cameraPosition,abs,clamp} from 'builtin/tsl';
import {MeshBasicNodeMaterial,MeshStandardNodeMaterial,SRGBColorSpace} from 'builtin/three';
const maps={sea:'/cdn/value.4d1b57939fb1318472d69f13cfe844620eaad18bf7acf8abe16fd1c90c4ddd88.png',dust:'/cdn/value.7691da2dd342572ccddca71098f32bde42f2c73d917691fc507d1638aeef06f8.png',tower:'/cdn/value.db2cbdb13c40d86586e02c3fa484f98581d8b5f6fa6e7f147b6b524deca78be0.png',deck:'/cdn/value.e684aa35b0078953f9ff43f9986481a4d2b3c1b4e4f62778c58bf9edd88a9c41.webp'};
export function material(ctx){
  const q=ctx.device?.quality??ctx.quality, low=q==='low', swell=q==='high'||q==='ultra';
  const storm=ctx.params.surface==='stormSea';
  const k=storm?(swell?'sea':'deck'):(ctx.params.surface??'deck'), sea=k==='sea';
  const m=low?new MeshBasicNodeMaterial():new MeshStandardNodeMaterial();
  const p=positionWorld,n=normalWorld.abs(),wall=select(n.x.greaterThan(n.z),p.zy,p.xy);
  const coords=sea?p.xz:select(n.y.greaterThan(.65),p.xz,wall);
  const tile=ctx.texture(maps[k]);tile.colorSpace=SRGBColorSpace;
  const at=coords.div(k==='tower'?19:sea?36:14);
  const pigment=materialColor.rgb;
  if(low){
    // One lookup fixed in world metres, no wave simulation or reflection.
    const face=tile.sample(at).rgb;
    const shade=sea?float(1.31):n.y.mul(.15).add(n.x.mul(.09)).add(.71);
    m.colorNode=pigment.mul(face.mul(sea?.83:1.05).add(sea?.46:.23)).mul(shade).add(k==='tower'?face.mul(.092):vec3(.013));
  }else if(sea&&swell){
    // Interference of two wind trains, capillary ripples and a travelling foam mask.
    // All terms use world metres, including the distant plane under Uranus.
    const t=time.mul(ctx.param('speed',.6));
    const a=p.x.mul(.28).add(p.z.mul(.43)).add(t.mul(1.95));
    const b=p.x.mul(-.46).add(p.z.mul(.22)).sub(t.mul(1.5));
    const flow=vec2(t.mul(.034),t.mul(.069));
    const u=tile.sample(at.mul(1.57).add(flow).add(sin(b).mul(.045))).r;
    const v=tile.sample(at.yx.mul(2.36).sub(flow).add(sin(a).mul(.062))).r;
    const ripple=q==='ultra'?tile.sample(at.mul(5.4).add(flow.mul(1.47)).add(v.mul(.09))).r:u;
    const wave=sin(a).mul(.29).add(sin(b).mul(.18)).add(u.mul(.86)).add(v.mul(.52));
    const foam=smoothstep(.86,1.16,wave.add(ripple.mul(.36)));
    const slope=normalize(vec3(cos(a).mul(.16).add(v.sub(.33).mul(.54)),1,cos(b).mul(.19).add(u.sub(.33).mul(.71)).add(ripple.sub(.33).mul(.33))));
    const view=normalize(cameraPosition.sub(p));
    const rim=clamp(abs(dot(view,slope)),0,1).oneMinus();
    const shine=smoothstep(.975,1,dot(slope,normalize(view.add(vec3(.43,.56,.71)))));
    const deep=pigment.mul(wave.mul(.64).add(.68));
    const light=mix(deep,vec3(.17,.43,.57),rim.mul(rim).mul(.86));
    m.colorNode=light;
    m.emissiveNode=light.mul(.37).add(vec3(.51,.88,.96).mul(foam.mul(.82).add(shine.mul(1.1))));
    m.roughnessNode=foam.mul(.54).add(.31);
  }else if(sea){
    const phase=time.mul(ctx.param('speed',.6)).mul(.032);
    const a=tile.sample(at.add(vec2(phase,phase.mul(.43)))).r;
    const b=tile.sample(at.yx.mul(1.8).sub(vec2(phase.mul(.71),phase))).r;
    const foam=a.mul(b);
    m.colorNode=pigment.mul(a.add(b).mul(.65).add(.45)).add(foam.mul(.13));
    m.emissiveNode=pigment.mul(.2);m.roughnessNode=foam.mul(.46).add(.18);
  }else{
    // Share Low's plate grain, dark seams and illustrated window lights. Keep
    // directional light, specular rolloff and real shadows on the solid tiers.
    const ink=tile.sample(at).rgb;
    const paint=pigment.mul(ink.mul(1.05).add(.23));
    m.colorNode=paint.mul(.9);
    m.roughnessNode=ink.g.mul(-.35).add(.85);
    m.emissiveNode=paint.mul(.1).add(k==='tower'?ink.mul(ink).mul(.31).add(ink.mul(.092)):vec3(.013));
  }
  if(sea&&(!low||ctx.params.opacity<.85)){m.transparent=true;m.depthWrite=false;m.opacityNode=ctx.param('opacity',.95);}
  return m;
}
