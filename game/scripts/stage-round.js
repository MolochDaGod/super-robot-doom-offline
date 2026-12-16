// Shared stage atlas: orb, hatch, column, and a radial section of a coil.
const ink='/cdn/value.bc2775c4f35a049d1da94650db125cddafcc86ecd171c6d943a06090580a9aea.webp';
const {sin,cos,PI}=Math,T=PI*2;
export function collider(ctx){
  const {kind,radius,height:h,radiusTop,radiusBottom}=ctx.params;
  if(kind==='sphere')return {kind,radius,center:[0,radius,0]};
  if(kind==='cylinder')return {kind,radiusTop,radiusBottom,height:h,center:[0,h/2,0]};
  return null;
}
export function geometry(ctx){
  const p=ctx.params, low=ctx.quality==='low', {kind:k,height:h,radius:r,radiusTop:t,radiusBottom:b,tube:d}=p;
  const uvs=[];
  if(low)ctx.albedo({texture:ink,pbr:false});
  function tri(a,b,c){ctx.tri(...a,...b,...c);}
  function strip(a,b,c,d,u=0,v=0,s=1,w=1,col=0,row=0){
    tri(a,b,c);tri(c,d,a);
    if(!low)return;
    const x=col*.5+.005,y=row*.5+.005,X=x+s*.49,Y=y+w*.49,l=x+u*.49,f=y+v*.49;
    uvs.push(l,f,X,f,X,Y,X,Y,l,Y,l,f);
  }
  if(k==='sphere'){
    const half=p.thetaLength!=null, cy=half?0:r;
    if(low){
      const y=cy+r;
      for(const a of [0,PI/3,2*PI/3]){
        const x=r*cos(a),z=r*sin(a);
        strip([-x,0,-z],[x,0,z],[x,y,z],[-x,y,-z],0,half?.5:0,1,1,0,1);
      }
      strip([-r,cy,r],[r,cy,r],[r,cy,-r],[-r,cy,-r],0,0,1,1,0,1);
    }else{
      const n=p.widthSegments??32,m=p.heightSegments??16;
      ctx.smooth();
      function pt(i,j){const a=T*(i%n)/n,b=(half?PI/2:PI)*j/m,s=j===0||(!half&&j===m)?0:r*sin(b);return [s*sin(a),cy+r*cos(b),s*cos(a)];}
      for(let i=0;i<n;i++)for(let j=0;j<m;j++){
        const a=pt(i,j+1),b=pt(i+1,j+1),c=pt(i+1,j),d=pt(i,j);
        if(half||j<m-1)tri(a,b,c);if(j)tri(c,d,a);
      }
    }
  }else if(k==='torus'){
    const n=low?Math.min(p.tubularSegments,p.gate?80:24):p.tubularSegments,m=p.radialSegments;
    const pt=(i,j)=>{const a=T*(i%n)/n,b=T*(j%m)/m,s=r+d*cos(b);return [s*cos(a),r+d+s*sin(a),d*sin(b)];};
    if(!low)ctx.smooth();
    for(let i=0;i<n;i++){
      if(low){for(const a of [0,m/4])strip(pt(i,a),pt(i+1,a),pt(i+1,a+m/2),pt(i,a+m/2),0,0,1,1,1);}
      else for(let j=0;j<m;j++)strip(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1));
    }
  }else{
    const n=Math.min(p.radialSegments??32,low?(b>7?12:8):Infinity);
    const point=(i,y,q)=>[q*sin(T*(i%n)/n),y,q*cos(T*(i%n)/n)];
    if(!low)ctx.smooth();
    if(low&&b<.8&&h>3*b){
      for(let j=0;j<2;j++){
        const v=(q,y)=>j?[0,y,q]:[q,y,0];strip(v(-b,0),v(b,0),v(t,h),v(-t,h));
      }
    }else for(let i=0;i<n;i++)strip(point(i,0,b),point(i+1,0,b),point(i+1,h,t),point(i,h,t),i/n,0,(i+1)/n);
    ctx.flat();
    for(const y of [0,h]){
      const q=y?t:b;
      for(let i=0;i<n;i++){
        const A=point(y?i:i+1,y,q),B=point(y?i+1:i,y,q);
        tri([0,y,0],A,B);
        if(low)uvs.push(.75,.75,.75+A[0]/q*.24,.75+A[2]/q*.24,.75+B[0]/q*.24,.75+B[2]/q*.24);
      }
    }
  }
  if(low)return {uvs};
}
