import B from './data/battle.yml';
export const RAID = B.raid;
// Only combat starts call this. One shared die per field, never per player.
export function raidCrew(ctx, mode, odds, early=false) {
  if (mode==='survival') return [];
  const p=Number.isFinite(odds) ? Math.max(0,Math.min(1,odds)) : RAID.chance;
  if (ctx.random()>=p) return [];
  const deck=[...(early ? RAID.light : RAID.junk)], crew=[];
  const n=early ? RAID.min : RAID.min+Math.floor(ctx.random()*(1+RAID.max-RAID.min));
  while(deck.length && crew.length<n) crew.push(deck.splice(Math.floor(ctx.random()*deck.length),1)[0]);
  if (!early && crew.length && ctx.random()<RAID.captainChance) crew[0]=RAID.captains[Math.floor(ctx.random()*RAID.captains.length)];
  return crew;
}
export function markRaider(spec) {
  if (RAID.captains.includes(spec.state.kind)) {
    spec.state.captain=true;
    if(spec.state.kind==='rogue_gate1') spec.behavior=['scripts/enemy.js','scripts/rogue-gate.js'];
  } else spec.state.junk=true;
   spec.state.shipFirst=false; spec.state.provoked=true;
  spec.tags.push('pirate-raid');
  return spec;
}
