// No decisions based on the host's device. A screen chooses its own paint.
export function sea(color,opacity=.95,speed=.6){return {kind:'scripted',script:'scripts/mat-stage.js',color,params:{surface:'sea',speed,opacity},side:'double'};}
export function facade(m,surface='tower') {return {...m,kind:'scripted',script:'scripts/mat-stage.js',params:{surface}};}
// Preserve world placement, floorFirst's slabs and every collider. One floor picture
// from above on Low; leave side and roof faces on buildings for aerial navigation.
// Walk child specs too (trim, antennae, eyes, roof lamps). Keep the original
// rows so destruction, child ids, lights, pivots and animation are unchanged.
function rounds(spec,root){
  if(spec.children?.length)spec={...spec,children:spec.children.map(c=>rounds(c,false))};
  const p=spec.primitive,m=spec.material;
  // Distant gate rims: torus anchors at its centre, scripted coil anchors at its feet.
  if(p?.kind==='torus' && p.tubularSegments===160 && p.radialSegments===8 && !p.arc &&
     !spec.physics && spec.pivot==='center' && spec.visibleRange && spec.castShadow===false){
    return {...spec,feetPosition:{...spec.feetPosition,y:spec.feetPosition.y-p.radius-p.tube},
      primitive:{kind:'scripted',script:'scripts/stage-round.js',params:{...p,gate:true}}};
  }
  if(!p||!m||m.kind||m.texture||m.transparent||spec.sprite||spec.visibleRange||spec.behavior||
    (spec.physics&&spec.physics!=='static'&&spec.physics!=='none'))return spec;
  const solid=spec.physics==='static';
  const drum=p.kind==='cylinder'&&p.radiusTop>0&&p.radiusBottom>0&&p.radiusBottom<75&&p.height>0&&!p.openEnded&&!p.thetaLength&&!p.thetaStart;
  const globe=p.kind==='sphere'&&p.radius>0&&p.radius<20&&!p.phiLength&&!p.thetaStart&&
    (!p.thetaLength||(!solid&&Math.abs(p.thetaLength-Math.PI/2)<.001));
  const coil=p.kind==='torus'&&!p.arc&&!solid&&p.radius<60&&p.tube&&p.radialSegments&&p.tubularSegments;
  if(!drum&&!globe&&!coil)return spec;
  // High's plated cladding was applied to tall top-level drums only.
  const material=drum&&root&&p.height>3&&!m.emissive?
    {...m,kind:'scripted',script:'scripts/mat-stage-round.js',params:{surface:'deck'},side:'double'}:
    {...m,side:'double'};
  return {...spec,primitive:{kind:'scripted',script:'scripts/stage-round.js',params:{...p}},material};
}
export function scenery(spec){
  spec=rounds(spec,true);
  const p=spec.primitive,m=spec.material;
  if(!p||!m||m.kind||m.texture||m.transparent||m.emissive||spec.sprite) return spec;
  if(p.kind==='box'){
    const {width:w,depth:d,height:h}=p;
    if(Math.min(w,d)>=8 && h<=3 && spec.physics==='static' && !spec.children && !spec.pivot){
      return {...spec,primitive:{kind:'scripted',script:'scripts/stage-slab.js',params:{w,d,h}},material:facade(m, w>=1000?'dust':'deck')};
    }
    if(Math.max(w,d)>=4 || h>=4) return {...spec,material:facade(m,h>=6&&Math.min(w,d)>3?'tower':'deck')};
  }
  if(p.kind==='extrude'||p.kind==='icosahedron'||p.kind==='cylinder'&&p.height>3) return {...spec,material:facade(m,p.kind==='icosahedron'?'dust':'deck')};
  return spec;
}
