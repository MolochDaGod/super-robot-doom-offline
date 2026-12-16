import chart from './data/sizes.yml';
// Use the printed weight class, including Tiger and Sabertooth. Transforming
// Sun Titan lowers its eye line, not its mass. An unlisted frame defaults to REAL.
const loads = { SMALL:0, REAL:.25, MEDIUM:1, SUPER:1.5 };
const roof = {};
for(const row of chart.rows) (roof[row.frame]??={})[row.mode??1]=loads[row.size];
export function roofLoad(s){
  const modes=roof[s.frame];
  return modes?.[s.mode??1] ?? modes?.[1] ?? loads.REAL;
}
export function roofDamage(load,fall){
  return Math.round(load*(120+60*Math.max(0,fall-4)));
}
