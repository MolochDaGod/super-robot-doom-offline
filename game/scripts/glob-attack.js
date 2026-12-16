// Shared by the stalks and attacks. UV units are pixels from the bottom of the wet ink sheet.
export function sheet(ctx){
 ctx.albedo({texture:'/cdn/value.2b1542608504cc1bcf496d2ee384b64c0139ef3349d69cc09610aee918e0757b.webp',pbr:false});
 const uvs=[];
 function panel(a,b,c,d,left,bottom,right,top){
  ctx.tri(...a,...b,...c); ctx.tri(...a,...c,...d);
  for(const n of [left,bottom,right,bottom,right,top,left,bottom,right,top,left,top])uvs.push(n/1024);
 }
 return {uvs,panel};
}
export function geometry(ctx){
 const {part,h,r}=ctx.params, spike=part==='spike', shot=part==='shot', mound=part==='mound', wound=part==='wound';
 if(ctx.quality==='low'){
  const {uvs,panel}=sheet(ctx);
  if(spike){
   for(const [x,z] of [[.99,0],[0,.99]]){
    const row=(y)=>[[-x,y,-z],[x,y,z]],strip=(y,t,v,w)=>panel(...row(y),...row(t).reverse(),514,v,670,w);
    strip(0,h,258,870);strip(h,h+2.2,870,1022);
   }
  }else{
   const w=(wound?r*.95:shot||mound?r:r+.3)/.96, u=shot?768:mound?512:wound?0:256;
   const quad=(a,b,c,d)=>panel(a,b,c,d,u+1,1,u+255,255), y=shot||mound?r:wound?.1:.12;
   quad([-w,y,w],[w,y,w],[w,y,-w],[-w,y,-w]);
   if(mound||shot)for(const [x,z] of [[w,0],[0,w]])quad([-x,r-w,-z],[x,r-w,z],[x,r+w,z],[-x,r+w,-z]);
  }
  return {uvs};
 }
 const n=wound?24:20, y=wound?.1:.12, R=wound?r*.85:r;
 function band(count,lo,a,hi,b){
  const at=(i,y,u)=>[u*Math.cos(i*Math.PI*2/count),y,u*Math.sin(i*Math.PI*2/count)];
  for(let i=0;i<count;i++)ctx.quad(...at(i,lo,a),...at(i,hi,b),...at(i+1,hi,b),...at(i+1,lo,a));
 }
 if(shot||mound||spike){
  if(spike){ctx.color('#1fb89c');ctx.emissive('#19d6b0');}ctx.smooth();const k=shot?6:4, rad=spike?.7:r;
  let a=0,b=0;
  for(let i=-k;i<=k;i++){
   const ang=i*Math.PI/(2*k),x=rad*Math.cos(ang),v=rad*(1+Math.sin(ang))+(spike&&i>0?h:0);
   if(i>-k)band(16,a,b,v,x);a=v;b=x;
   if(!i&&spike){band(16,a,b,h+a,b);a+=h;}
  }
  if(spike){
   ctx.color('#0e6e5e');ctx.emissive('#5affe0');band(20,h,0,h,.9);band(20,h,.9,h+2.2,0);}
 }else{
  ctx.color('#020a0c');ctx.roughness(1);band(n,0,r*(wound?.6:.7),y,R);band(n,y,R,y,0);
  ctx.color('#5affe0');ctx.emissive('#2fd8c0');band(n+4,y+.005,wound?r*.95:r+.3,y+.005,wound?r*.8:r-.4);
 }
}
