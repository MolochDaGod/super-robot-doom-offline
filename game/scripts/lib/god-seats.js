import D from './data/god-seats.yml';
export const crewTable = D;
export const focusName = { power:'main damage', pace:'travel speed', cycle:'main cooldown', myth:'myth cooldown' };
export function rollSeat(ctx, kind, races) {
  let roll = ctx.random()*100;
  const rank = D.seats.findIndex(r => (roll -= r.chance) < 0);
  const species = rank <= 0 ? '' : ctx.random()*100 < D.human || !races?.length ? 'HUMAN' : races[Math.floor(ctx.random()*races.length)].name;
  const stage=ctx.place.state.arc;
  return {rank:Math.max(0,rank), species, active:!!(ctx.place.state.arcStory && stage && !stage.mode), secret:stage?.planet==='sun'};
}
export function seatStats(E,kind,rank) {
  const edge = (D.seats[rank]?.edge ?? 0)/100;
  if(!E || !edge) return E;
  const faster = ms=>Math.round(ms*(1-edge));
  const recur = g=>({...g,cooldownMs:faster(g.cooldownMs??11000)});
  switch(D.focus[kind]) {
    case 'power': return {...E,damage:Math.round(E.damage*(1+edge))};
    case 'pace': return {...E,speed:E.speed*(1+edge)};
    case 'cycle': return {...E,cooldownMs:faster(E.cooldownMs)};
    case 'myth': if(E.sig) return {...E,sig:Array.isArray(E.sig)?E.sig.map(recur):recur(E.sig)};
  }
  return E;
}
export function readSeat(kind,c) {
  const r=D.seats[c.rank];
  return `${c.species ? c.species+' ' : ''}${r.name}${r.edge ? ' · '+focusName[D.focus[kind]]+' '+(['cycle','myth'].includes(D.focus[kind])?'−':'+')+r.edge+'%' : ' · stock'}`;
}
