// Orthographic bakes of the voyage maps with their first probe plate, lit from upper left.
const portraits={
  neptune: '/cdn/value.ce23aa7e9879484400a386fd24251161fd8b122f90cae18f6e60f7f1ef90a0af.webp',
  uranus: '/cdn/value.86d9552f3cc2fc3cef54f9ba935a3cd86f9e0324657662871ad564272cb72345.webp',
  saturn: '/cdn/value.51bf7809ec09af8cdfdff1df726cd3d7b3bccaa003f8d345cb4ea6d54b48df8e.webp',
  jupiter: '/cdn/value.475c27ef607901ac7cf86fee27ddbbe423839fb9de9366d9e37f22b7fb53e589.webp',
  earth: '/cdn/value.ef5290f38b7e7b8e3dacfb509bba770d82a809a171273925b8a2a489fc197436.webp',
  mars: '/cdn/value.5a72a63428a374b6dc98faec70a4ffcfcc2167ee1ca28ed6aa5fad2bb974f370.webp',
  mercury: '/cdn/value.f2f4fa746e2c6eb82516968172b1219839bc118db16c49bc31eb387851a0b67b.webp',
  venus: '/cdn/value.34eb87842ee63086f2ea93820f2ffa8617f68b183f9b02fb0b734a7af0504e23.webp',
  moon: '/cdn/value.59c98be4bdfa954bea1596e912ca39b286b8e42db0b5d757b6ef199395fbde90.webp',
};
export function collider(){return null;}
export function geometry(ctx){
 const {name,r,w,h,map,eye,rot,repeat}=ctx.params, uvs=[],normals=[];
 if(ctx.quality==='low'){
   // Probe shells are already painted onto the disc. Keep the state row, no surface.
   if(name==='plate'){ctx.tri(0,0,0,0,0,0,0,0,0);return;}
   const [i,j,k]=eye,d=Math.hypot(i,j,k),a=Math.atan2(i,k),e=Math.atan2(j,Math.hypot(i,k));
   const {cos,sin}=Math, rad=Math.PI/360, b=(rot.yaw||0)*rad,c=(rot.roll||0)*rad;
   const {x,y,z,w:q}=rot.w!=null?rot:{x:sin(b)*sin(c),y:sin(b)*cos(c),z:cos(b)*sin(c),w:cos(b)*cos(c)};
   // Undo the world's meridian rotation on this side only; match the sphere's apparent radius.
   const size=r/Math.sqrt(Math.max(.15,1-(r/d)**2));
   function point(u,v){
     const X=size*(u*cos(a)-v*sin(a)*sin(e)),Y=size*v*cos(e),Z=size*(-u*sin(a)-v*cos(a)*sin(e));
     const A=2*(y*Z-z*Y),B=2*(z*X-x*Z),C=2*(x*Y-y*X);
     return [X-q*A+y*C-z*B,r+Y-q*B+z*A-x*C,Z-q*C+x*B-y*A];
   }
   if(portraits[name]){
     ctx.albedo({texture:portraits[name],pbr:false});
     const A=point(-1,-1),B=point(1,-1),C=point(1,1),D=point(-1,1);
     ctx.tri(...A,...B,...C);ctx.tri(...A,...C,...D);return {uvs:[0,0,1,0,1,1,0,0,1,1,0,1]};
   }
   const n=r>200?64:16;
   for(let l=0;l<n;l++){
     const t=l*2*Math.PI/n,f=(l+1)*2*Math.PI/n;
     if(name==='air')ctx.tri(0,r,0,...point(cos(f),sin(f)),...point(cos(t),sin(t)));
     else ctx.tri(0,r,0,...point(cos(t),sin(t)),...point(cos(f),sin(f)));
   }
   return;
 }
 if(map)ctx.albedo({texture:map,pbr:false});
 // Same latitude and longitude grid, pole seams, normals and source map as the sphere.
 function row(j){
   const v=j/h,s=Math.sin(Math.PI*v),y=Math.cos(Math.PI*v),line=[];
   for(let i=0;i<=w;i++){
     const a=i/w*2*Math.PI;
     line.push([-s*Math.cos(a),y,s*Math.sin(a),(i+(j===0?.5:j===h?-.5:0))/w,1-v]);
   }
   return line;
 }
 function face(a,b,c){
   ctx.tri(r*a[0],r+r*a[1],r*a[2],r*b[0],r+r*b[1],r*b[2],r*c[0],r+r*c[1],r*c[2]);
   for(const p of [a,b,c]){uvs.push(p[3]*(repeat?.[0]||1),p[4]*(repeat?.[1]||1));normals.push(p[0],p[1],p[2]);}
 }
 let top=row(0);
 for(let j=1;j<=h;j++){
   const low=row(j);
   for(let i=0;i<w;i++){
     if(j>1)face(top[i+1],top[i],low[i+1]);
     if(j<h)face(top[i],low[i],low[i+1]);
   }
   top=low;
 }
 return {uvs,normals};
}
