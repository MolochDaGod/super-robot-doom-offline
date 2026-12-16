import AR from './data/arcade.yml';
// The classic planet field covers the base game. A bonus checkpoint already
// carries the precise destination in its stage index, even for a typed code.
const planets=[...AR.route,...(AR.bonus??[])].flatMap(p=>p.stages.map(()=>p.planet));
export function checkpointVoyage(v){
  const trip=v?.flags?.voy, planet=planets[v?.idx];
  if(!trip || !planet || trip.planet===planet) return trip??null;
  return {...trip,planet};
}
