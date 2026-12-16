// Only cosmetics. Never spend a gameplay roll, suppress a hit or defer a cue.
const recent=[];
export function impact(ctx,fx,blast=false){
  const t=ctx.now(),p=fx.position, place=ctx.self.place;
  const color=fx.params, key=blast?'blast':`${color?.r}:${color?.g}:${color?.b}`;
  for(let i=recent.length-1;i>=0;i--){
    const a=recent[i],age=t-a.t;
    if(age<0||age>80){recent.splice(i,1);continue;}
    if(a.place===place && key===a.key && age<=(blast?80:40) && (p.x-a.x)**2+(p.y-a.y)**2+(p.z-a.z)**2 < (blast?9:1)) return;
  }
  if(recent.length>=32)recent.shift();
  recent.push({t,key,place,x:p.x,y:p.y,z:p.z});
  const seed=(Math.floor(t)*31 ^ Math.floor(p.x*101) ^ Math.floor(p.z*1031) ^ Math.floor(p.y*17))>>>1;
  ctx.emit('fx',{...fx,seed:seed||1});
}
