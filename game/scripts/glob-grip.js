const photo='/cdn/value.0910dbab500dcffc5acb978e4ea2eef84b94b51f1d2f0568183e7ab4b716ab0c.webp';
export function collider(ctx){const {len=6}=ctx.params,r=.45*len/6+.2;return {kind:'capsule',radius:r,halfHeight:len/2,center:[0,len/2+r,0]};}
export function geometry(ctx){
 const {len=6}=ctx.params,s=len/6,r=.45*s+.2,fr=.14*s+.06,fh=.6*s+.2,y=len+r*1.6;
 if(ctx.quality==='low'){
  // Axial cross stays seated along the leaning, hittable arm even in a flyover.
  ctx.albedo({texture:photo,pbr:false});const uvs=[],w=r*2.4/.65,h=y*11/7.04;
  for(const [x,z] of [[w,0],[0,w*.46]]){ctx.tri(-x,0,-z,x,0,z,x,h,z);ctx.tri(-x,0,-z,x,h,z,-x,h,-z);const u=x?0:.27,v=1-u;uvs.push(u,0,v,0,v,1,u,0,v,1,u,1);}
  return {uvs};
 }
 // Original palm, wrist, thumb, four knuckles, fingers and talons in one batch.
 const {cos,sin,PI}=Math;
 function pose(x,b,z,p=0,t=0,parent=null){p*=PI/180;t*=PI/180;return (u,v,w)=>{const X=x+u*cos(t)-v*sin(t),V=u*sin(t)+v*cos(t),Y=b+V*cos(p)-w*sin(p),Z=z+V*sin(p)+w*cos(p);return parent?parent(X,Y,Z):[X,Y,Z]}}
 ctx.emissive('#2a0f2e');const palm=pose(0,y,0),a=.75*s+.2,b=.9*s+.3,d=.25*s+.1;
 for(const f of [-1,1]){
  ctx.quad(...palm(-f*a,0,f*d),...palm(f*a,0,f*d),...palm(f*a,b,f*d),...palm(-f*a,b,f*d));
  ctx.quad(...palm(f*a,0,f*d),...palm(f*a,0,-f*d),...palm(f*a,b,-f*d),...palm(f*a,b,f*d));
  const B=f>0?b:0;ctx.quad(...palm(-a,B,f*d),...palm(a,B,f*d),...palm(a,B,-f*d),...palm(-a,B,-f*d));
 }
 ctx.smooth();
 function round(T,R,H=0,cone=0){const profile=[];
  if(cone)profile.push([0,0],[R,0],[0,cone]);else for(let j=-5;j<=5;j++){const q=j*PI/10;profile.push([R*cos(q),R*(1+sin(q))+(j>0?H:0)]);if(j===0&&H)profile.push([R,R+H]);}
  const point=([u,v],i)=>T(u*cos(i*PI/8),v,u*sin(i*PI/8));
  for(let i=0;i<16;i++)for(let j=1;j<profile.length;j++){const A=profile[j-1],B=profile[j];ctx.quad(...point(A,i),...point(B,i),...point(B,i+1),...point(A,i+1));}
 }
 round(pose(0,0,0),r,len);round(pose(0,y-.3*s,0),r*1.25);round(pose(-.8*s-.2,y+.2,.2,-20,55),fr*1.2,fh*1.6);
 const digits=[-1,-.33,.33,1];
 for(let i=0;i<4;i++){const f=digits[i],x=f*(.55*s+.15),T=pose(x,y+.8*s+.2,0,-35-i*5,f*10);
  round(pose(x,y+.85*s+.25,.05),fr*1.5);round(T,fr,2*fh);
  ctx.color('#b94065');ctx.emissive('#ff2040');round(pose(0,2*fh+2*fr-.1,0,-30,0,T),.12*s+.05,0,.5*s+.2);ctx.color(null);ctx.emissive('#2a0f2e');
 }
}
