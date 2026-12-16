// All versions share the original foundation. The decorative glass, coral branches
// and antenna heads never counted as extra walls. Drops retain the old trigger box.
const LOW='/cdn/value.294178e4e9321bfb6f02f027cb7c9cc70be5f6c4db82f3668f4829c2b1afb165.webp';
const FULL='/cdn/value.a534d22a5a8cefb26ed6cd1276e0f930d6bcd8e690900a35151c249653283113.webp';
const STEEL='/cdn/value.e684aa35b0078953f9ff43f9986481a4d2b3c1b4e4f62778c58bf9edd88a9c41.webp';
const TAU=2*Math.PI, {cos,sin}=Math;
const names=['tank','coral','green','dish','repair','epack','ammo'];
export function collider(ctx) {
  const {kind:k,radius:r=7}=ctx.params;
  if(names.indexOf(k)>=4){const h=k==='ammo'?.6:.8;return {kind:'box',width:.8,height:h,depth:k==='ammo'?1.1:.8,center:[0,h/2,0]};}
  if(k==='coral')return {kind:'sphere',radius:2.4,center:[0,2.4,0]};
  const h=k==='dish'?7:.8,rad=k==='green'?r:k==='dish'?1.6:2.6;
  return {kind:'cylinder',radiusBottom:rad,radiusTop:k==='dish'?.8:rad,height:h,center:[0,h/2,0]};
}
export function geometry(ctx) {
  const {kind:k,radius:r=7}=ctx.params, ix=names.indexOf(k), lod=ctx.lod;
  const uvs=[], standard=[0,0,1,1];
  function quad(a,b,c,d,rect=standard){
    ctx.tri(...a,...b,...c);ctx.tri(...a,...c,...d);
    const [x,y,u,v]=rect;uvs.push(x,y,u,y,u,v,x,y,u,v,x,v);
  }
  function card(x,y,z,w,h,i,back=false){
    const x0=(i%4)/4,y0=i<4?.5:0,dx=(back?-1:1)*w/2;
    quad([x-dx,y,z],[x+dx,y,z],[x+dx,y+h,z],[x-dx,y+h,z],[x0+.002,y0+.002,x0+.248,y0+.498]);
  }
  if(ix>=4?!ctx.params.caseSkin:ctx.quality==='low'){
    const [w,h]=[[5.2,11],[7.4,12.5],[2*r,r+.8],[8.5,12],[1,1],[.65,1.22],[1.1,.86]][ix];
    ctx.color('#ffffff');ctx.albedo({texture:LOW,pbr:false});card(0,0,0,w,h,ix);return {uvs};
  }
  const high=ctx.quality==='high'||ctx.quality==='ultra', rich=high && lod<=3;
  const n=lod>=4?8:rich?24:14;
  const dark='#23334e',steel='#8291a5',gold='#eca540',white='#ebf3ff';
  function paint(col,glow=null,alpha=1,map=null){ctx.color(col,alpha);ctx.emissive(glow);ctx.albedo(map?{texture:map,pbr:false}:null);}
  const plate=(c)=>paint(c,null,1,high?STEEL:null);
  // A lathe also draws the brass bands and glass. Axis leans in the YZ plane.
  function lathe(x,y,z,profile,N=n,tilt=0){
    const ct=cos(tilt),st=sin(tilt);
    function pt([h,b],a){const t=b*cos(a);return [x+b*sin(a),y+h*ct-t*st,z+h*st+t*ct];}
    for(let j=0;j<N;j++){
      const a=j*TAU/N,b=(j+1)*TAU/N;
      for(let i=1;i<profile.length;i++){
        const l=profile[i-1],u=profile[i];
        quad(pt(l,a),pt(l,b),pt(u,b),pt(u,a),[4*j/N,0,4*(j+1)/N,1]);
      }
    }
  }
  function drum(y,b,h,t=b,x=0,z=0,N=n){lathe(x,y,z,[[0,0],[0,b],[h,t],[h,0]],N);}
  function box(x,y,z,w,h,d){
    const a=x-w/2,b=x+w/2,c=z-d/2,f=z+d/2,t=y+h;
    const ring=[[a,y,f],[b,y,f],[b,y,c],[a,y,c]],top=ring.map(p=>[p[0],t,p[2]]);
    for(let i=0;i<4;i++){const j=(i+1)%4;quad(ring[i],ring[j],top[j],top[i]);}
    quad(...top);quad(...ring.reverse());
  }
  if(ix>=4){
    // Use the painted icon's opaque centre as the skin, all the way round.
    // The rim, feet and grip stand proud so the art reads from above too.
    const cell=ix-4, col=['#48ff71','#27ceff','#ff9727'][cell];
    const h=k==='ammo'?.6:.8,d=k==='ammo'?1.1:.8;
    const band=k==='epack'?gold:steel;
    const skin=[cell*.25+.02,.025,cell*.25+.23,k==='epack'?.47:.422];
    plate(dark);box(0,0,0,.78,h,d-.02);
    paint('#ffffff',null,1,FULL);
    for(const sign of [-1,1]){
      const x=sign*.39,z=sign*d/2;
      quad([-x,.015,z],[x,.015,z],[x,h-.015,z],[-x,h-.015,z],skin);
      quad([sign*.4,.015,z],[sign*.4,.015,-z],[sign*.4,h-.015,-z],[sign*.4,h-.015,z],skin);
    }
    // Top label for pilots diving in; inset under the grab rail.
    quad([-.32,h+.006,d*.43],[.32,h+.006,d*.43],[.32,h+.006,-d*.29],[-.32,h+.006,-d*.29],skin);
    plate(band);
    for(const y of [0,h-.035])box(0,y,0,.815,.035,d+.015);
    for(const x of [-.17,.17])box(x,h,-d*.35,.06,.12,.08);
    plate(dark);box(0,h+.102,-d*.35,.39,.062,.09);
    if(rich){
      for(const x of [-.38,.38])for(const z of [-(d/2-.018),d/2-.018]){
        plate(dark);box(x,.018,z,.065,h-.036,.065);
        plate(band);for(const y of [.05,h-.13])box(x,y,z,.081,.08,.081);
      }
    }
    paint(col,col);for(const x of [-.37,.37])box(x,h+.003,0,.034,.018,d*.64);
  }else if(k==='tank'){
    plate(steel);drum(0,2.6,.8);drum(9.8,2.6,1.2,1.6);
    paint('#e976ae','#812860');lathe(0,4.3,0,[[-1.8,0],[-.65,1.1],[.5,1.2],[1.8,0]],10);
    if(rich){
      plate(dark);for(let i=0;i<6;i++){const a=TAU*i/6;drum(.7,.13,9.2,.13,2.21*sin(a),2.21*cos(a),6);}
      plate(gold);for(const y of [.75,1.35,9.2,9.7])drum(y,2.38,.16);
      paint('#ffefa0','#ffa843');drum(10.94,1,.14);
      paint('#b8fff8','#88ffe0');for(let j=0;j<10;j++)drum(1.3+j*.63,.1,.18,.07,1.6*sin(j*4),1.6*cos(j*4),5);
    }
    paint('#3affb0','#149570',.46);drum(.8,2,7);paint('#9fffd8',null,.29);drum(.8,2.2,9);
  }else if(k==='green'){
    plate(steel);drum(0,r,.8);
    const rad=r-.4,arc=[];
    for(let j=0;j<=8;j++){const a=j*Math.PI/16;arc.push([rad*sin(a),rad*cos(a)]);}
    paint('#bff6ff',null,.30);lathe(0,.8,0,arc,n);
    paint('#ffaaff','#ff5fcb');drum(r-1.4,r*.09,.5,r*.05);
    const rows=Math.max(1,Math.round(r/4));
    for(let a=-rows;a<=rows;a++)for(let b=-rows;b<=rows;b++){
      const x=a*3.2,z=b*3.2;if(Math.hypot(x,z)>r*.7)continue;
      const h=1.8+((a*7+b*3)&3)*.6;
      paint(['#4f9a3a','#6fbf4a','#3a7a5a','#c8b03a'][(a+b+8)&3]);
      lathe(x,.8,z,[[0,1.1],[h,.01]],7);
      if(rich){plate(dark);drum(.8,1.34,.32,1.3,x,z,8);paint('#97d856');for(let j=0;j<3;j++)lathe(x+.6*cos(j*2.1),1,z+.6*sin(j*2.1),[[0,.45],[h*.74,0]],5,.27*cos(j));}
    }
    if(rich){
      plate(dark);for(let j=0;j<12;j++){const a=j*TAU/12;
        for(let i=1;i<arc.length;i++){
          const p=([h,b],t)=>[(b+.03)*sin(t),.82+h,(b+.03)*cos(t)];
          quad(p(arc[i-1],a),p(arc[i-1],a+.04),p(arc[i],a+.04),p(arc[i],a));
        }
      }
      for(const i of [2,5]){const [h,b]=arc[i];lathe(0,.8+h,0,[[0,b+.06],[.13,b]],n);}
      plate(gold);drum(r+.27,.15*r,.3,.11*r);
    }
  }else if(k==='coral'){
    plate('#405f8e');lathe(0,0,0,[[0,0],[.65,1.9],[2.4,2.4],[4,1.9],[4.8,0]]);
    for(let i=0;i<(rich?11:3);i++){
      const a=i*2.0944+i*.25,h=i<3?7+i*2.5:4+(i%4),x=1.25*sin(a),z=1.25*cos(a);
      paint(['#ff7aa0','#ffb36a','#9a7aff'][i%3],['#bb2244','#c45f11','#6126c8'][i%3]);
      const t=.21*cos(a);lathe(x,1,z,[[0,.65],[h*.81,.51],[h,.18],[h+.1,0]],rich?9:6,t);
      if(rich){paint('#ffd697','#ff9b34');drum(1+h*cos(t)-.6,.44,.7,.25,x,z+h*sin(t),7);}
    }
  }else if(k==='dish'){
    plate('#c5d3e1');drum(0,1.6,7,.8);plate(dark);drum(6.1,1.35,1.3);
    plate(white);lathe(0,7.3,0,[[0,0],[.13,1.8],[.65,3.3],[1.55,4.35],[1.7,4.4]],n,-.87);
    plate(gold);lathe(0,7.3,0,[[0,.14],[3.9,.19],[4,.46],[4.4,.33],[4.5,0]],8,-.87);
    if(rich){plate(gold);lathe(0,7.3,0,[[1.48,4.37],[1.74,4.48]],n,-.87);plate(dark);drum(0,2,.6);for(const y of [1,2,5.5])drum(y,1.8-y*.11,.16);}
  }
  return {uvs};
}
