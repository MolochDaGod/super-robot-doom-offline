// Orthographic z-buffer renders of the L1 triangles; atlas rectangles in top-left pixels.
const route='/cdn/value.4aae0c7d2a43f28991c2ca7edd7aba2c62bafbc67979a5d81bccd2451febbbe0.webp';
const garden='/cdn/value.eef571fa2e323aa671f8bf5ebb114757cbc55b4208079d9c7ef5664714ec2caa.webp';
const rects={"apple": [6, 6, 312, 498], "applet": [328, 6, 176, 176], "orange": [518, 6, 312, 498], "oranget": [840, 6, 176, 176], "oak": [6, 518, 312, 498], "oakt": [328, 518, 176, 176], "bush": [518, 518, 312, 498], "busht": [840, 518, 176, 176], "fruit": [328, 210, 120, 120], "tuft": [840, 210, 96, 210], "flower": [328, 740, 128, 128], "stem": [840, 740, 40, 220], "top": [8, 8, 312, 548], "side": [335, 8, 670, 196], "tail": [335, 220, 344, 176], "ice": [702, 220, 100, 360], "cap": [825, 220, 156, 156], "frost": [825, 398, 156, 156], "road": [8, 576, 400, 160], "red": [430, 410, 32, 160], "amber": [480, 410, 32, 160], "lamp": [8, 752, 244, 256], "gate": [430, 600, 580, 240], "mast": [260, 752, 54, 256], "rock": [335, 877, 192, 128], "peak": [550, 870, 150, 140], "shard": [735, 861, 64, 150]};
// Only trees have row alphaTest. Use blended ink elsewhere, opaque on the roadway.
export function prints(ctx,green=false,cut=false){
  ctx.albedo({texture:green?garden:route,pbr:false});
  const uvs=[];
  function tint(c='#ffffff'){ctx.color(c,cut?1:.995)}
  tint();
  function card(key,x,y,z,w,h,axis=0,leanX=0,leanZ=0,crop=[0,0,1,1]){
    const [l,t,b,d]=rects[key], [u,v,r,s]=crop;
    const at=(i,j)=>[x+(axis===1?0:(i-.5)*w)+leanX*j,y+(axis===2?0:axis===3?-6.48*j:h*j),z+(axis===1?(i-.5)*w:axis>=2?-h*j:0)+leanZ*j];
    const A=at(u,v),B=at(r,v),C=at(r,s),D=at(u,s);
    ctx.tri(...A,...B,...C);ctx.tri(...A,...C,...D);
    const a=(l+b*u)/1024,e=(l+b*r)/1024,f=1-(t+d*(1-v))/1024,g=1-(t+d*(1-s))/1024;
    uvs.push(a,f,e,f,e,g,a,f,e,g,a,g);
  }
  function cross(k,x,y,z,w,h,dx=0,dz=0){for(let i=0;i<2;i++)card(k,x,y,z,w,h,i,dx,dz)}
  function cap(k,x,y,z,w,d=w){card(k,x,y,z+d/2,w,d,2)}
  return {card,cross,cap,tint,result:{uvs}};
}
export function orchard(ctx,H){
  const k=ctx.params.kind==='orange'?(H<=3?'bush':'orange'):ctx.params.kind==='apple'?'apple':'oak';
  const w=H*({apple:7.6/6,orange:7.2/5.5,bush:1.6,oak:1.4})[k];
  const p=prints(ctx,true,true);
  p.cross(k,0,-.3,0,w,H*1.18+.3);p.cap(k+'t',0,.68*H,0,w);return p.result;
}
export function wreck(ctx){
  const p=prints(ctx);
  // Split the plan view at the nose so that the snow bank sits in the ice.
  p.card('side',0,-.2,-1.5,15,4.4,1);
  p.card('tail',0,-.2,2.1,8.6,4.4);
  p.card('top',0,2.42,6,8.6,15,2,0,0,[0,0,1,.676]);
  p.card('top',0,6.8,6,8.6,15,3,0,0,[0,.676,1,1]);
  return p.result;
}
export function crystals(ctx,layout){
  const p=prints(ctx);p.cap('frost',0,.09,0,6);
  ctx.emissive('#092b49');
  for(const {x,z,r,h,tx,tz} of layout){
    p.cross('ice',x,-.6,z,r*2,h+.6+2.2*r,tx*h*1.25,tz*h*1.25);
    p.cap('cap',x+tx*h,h,z+tz*h,2*r);
  }
  return p.result;
}
export function speedway(ctx){
  const p=prints(ctx),R=()=>ctx.random();
  ctx.color('#ffffff');ctx.roughness(.85);
  for(let i=0;i<500;i+=12)p.card('road',0,.055,-i,30,12,2,0,0,[0,0,1,Math.min(1,(500-i)/12)]);
  p.tint();
  for(let i=0;i<500;i+=20)for(const s of [-1,1])p.cross(i%100?'amber':'red',s*17,0,-i,.34,1.6);
  for(let i=50;i<500;i+=100)for(const s of [-1,1]){
    p.card('lamp',s*14.325,0,-i,-s*10.85,11,0,0,0,[0,0,.048,1]);
    p.card('lamp',s*14.325,0,-i,-s*10.85,11,0,0,0,[.048,.93,1,1]);
    p.card('lamp',s*19.5,0,-i+5.175,10.85,11,1,0,0,[0,0,.046,1]);
    p.card('lamp',s*14.325,11,-i+10.55,-s*10.85,10.7,2,0,0,[0,.97,1,1]);
  }
  for(const a of [0,.927])p.card('gate',0,0,0,36,15,0,0,0,[a,0,a+.073,.85]);
  p.card('gate',0,0,0,36,15,0,0,0,[0,.845,1,1]);
  p.card('gate',0,15,12,36,13,2,0,0,[0,.845,1,1]);
  for(const s of [-1,1])p.card('gate',16.5*s,0,11.27,24.3,15,1,0,0,[.005,0,.078,1]);
  // Same random stream as the sculpted road: all parallax markers keep their positions.
  function peak(k,x,z,r,h){p.cross(k,x,-1,z,2*r,h+1);p.card(k,x,.2*h,z+r,2*r,2*r,2)}
  for(let i=0;i<14;i++){
    const x=(R()<.5?-1:1)*(22+R()*40),z=-R()*500,r=1+R()*3;
    p.tint(R()<.5?'#c9cada':'#ffffff');peak('rock',x,z,r,r*(.6+R()*.6));R();
  }
  for(let i=0;i<10;i++){
    const x=(R()<.5?-1:1)*(35+R()*160),z=-R()*500,r=3+R()*6,h=12+R()*50;R();
    p.tint(i%2?'#ffffff':'#d4deff');ctx.emissive(i%2?'#0a3050':'#06243e');peak('shard',x,z,r,h);
    if(ctx.lod<=2)p.cross('shard',x+r*1.2,-1,z+r*.6,r,h*.55+1);
  }
  ctx.emissive(null);p.tint();
  for(let i=0;i<2;i++)p.cross('mast',(i?1:-1)*(70+R()*90),-1,-60-R()*380,12,46.6+R()*45);
  for(let i=0;i<3;i++){
    peak('peak',(i%2?1:-1)*(420+R()*260),-R()*500,90+R()*120,80+R()*180);R();
  }
  return p.result;
}
