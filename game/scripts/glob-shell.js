// Spherical polar mesh, same 48 longitude strips and 24 pole-to-pole intervals
// for the collision surface on every machine. Only the upper 12 show on Low.
const skin='/cdn/value.60eda8ebb8e0f8cb640c7c996b956b2194c6e0d45ebf7b418b4284407b95b668.webp',
 face='/cdn/value.af01e5bf55dd10d4ab33c8a5388c8eaef656808f06c1d614a6fc1f9ac823ba6c.webp',
 back='/cdn/value.33c61ba0dc9adb2779c7f6213ecb61d27eccd9bba5d3d26bbac69f312d16fd9d.webp';
function sphere(ctx,low,solid){
 const {part,r=30,n=48,h=24}=ctx.params,eye=part==='eye',uvs=[],N=low&&eye?12:low&&part==='lobe'?16:n,H=low&&(eye||part==='lobe')?8:h;
 const P=(i,j)=>{const a=2*Math.PI*i/N,b=Math.PI*j/H;return [-Math.cos(a)*Math.sin(b),Math.cos(b),Math.sin(a)*Math.sin(b)]};
 function emit(a,b,c){ctx.tri(a[0]*r,(1+a[1])*r,a[2]*r,b[0]*r,(1+b[1])*r,b[2]*r,c[0]*r,(1+c[1])*r,c[2]*r);
 if(low)for(const [x,y,z] of [a,b,c])uvs.push(.5+x*(eye?.47:.499),.5+(eye?y*.47:-z*.499));}
 for(let i=0;i<N;i++){
  if(low)ctx.albedo({texture:eye?(i<N/2?back:face):skin,pbr:false});
  for(let j=0;j<(low&&!eye?H/2:H);j++){
   const a=P(i+1,j),b=P(i,j),c=P(i,j+1),d=P(i+1,j+1);
   if(j)emit(a,b,d);if(j!==H-1)emit(b,c,d);
  }
 }
 if(low)return {uvs};
}
export function collider(ctx){const {part,r}=ctx.params;if(part==='eye')return {kind:'sphere',radius:r,center:[0,r,0]};sphere(ctx,false,true);}
export function geometry(ctx){
 const low=ctx.quality==='low';
 // Ink hull and protruding lenses are in the pre-render. Leave their anchors inside.
 if(low&&ctx.params.part==='detail'){ctx.tri(0,0,0,.001,0,0,0,.001,0);return;}
 ctx.smooth();return sphere(ctx,low,false);
}
