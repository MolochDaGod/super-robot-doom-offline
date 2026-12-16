// Cosmetic kits. The shared trigger stays on the token; cases are this pilot's
// untagged, non-physical art, reconciled using the existing radar list.
import {animate} from 'builtin/tween';
import {deckProp} from './deck-props.js';
export function dressDrops(ctx,rows){
  const p=ctx.self,ss=p.session, cases=!!p.state.pickupCases;
  if(!cases&&!ss.crateArt)return;
  const old=ss.crateArt??{}, next={}; let changed=false;
  if(cases)for(const r of rows){
    const k=r.state.kind;
    if(!['ammo','epack','repair'].includes(k)||r.state.taken)continue;
    let id=old[r.id];
    if(!id||!ctx.getObject(id)){
      const o=deckProp(k);o.primitive.params.caseSkin=true;o.material.params={caseSkin:true};
      id=ctx.spawn({...o,audience:'local',scope:'session',physics:'none',feetPosition:r.feetPosition});
      if(!id)continue;
      animate(ctx,id,{'rotation.yaw':[0,360]},{duration:3,loop:true,easing:'linear'});
      changed=true;
    }
    next[r.id]=id;
  }
  for(const key in old)if(!next[key]){if(ctx.getObject(old[key]))ctx.destroy(old[key]);changed=true;}
  if(!changed)return;
  const keep=(p.hidden??[]).filter(id=>!old[id]);
  p.hidden=[...new Set([...keep,...Object.keys(next)])];
  ss.crateArt=Object.keys(next).length?next:null;
}
