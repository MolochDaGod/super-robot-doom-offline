export function collider(ctx){const {w=64,d=64,h=3}=ctx.params;return {kind:'box',width:w,height:h,depth:d,center:[0,h/2,0]};}
export function geometry(ctx){
  const {w=64,d=64,h=3}=ctx.params,x=w/2,z=d/2;
  const top=[[-x,h,z],[x,h,z],[x,h,-z],[-x,h,-z]],base=top.map(v=>[v[0],0,v[2]]);
  ctx.quad(...top.flat());
  if(ctx.quality==='low')return;
  for(let j=0;j<4;j++){const i=(j+1)%4;ctx.quad(...base[j],...base[i],...top[i],...top[j]);}
  ctx.quad(...base.reverse().flat());
}
