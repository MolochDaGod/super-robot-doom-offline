// Two leaves behind the existing illustrated entry. All numbers come from the same
// unit and crew tables as the fight. The fleet's readings are separate from Knight.
import {crewTable,focusName,seatStats} from './god-seats.js';
import reasons from './data/god-reasons.yml';
import damage from './data/damage.yml';
const num=n=>Number(n.toFixed(3)).toLocaleString('en-US');
const sec=n=>`${num(n/1000)} s`;
const sigs=E=>Array.isArray(E.sig)?E.sig:E.sig?[E.sig]:[];
function signature(g){
  let a=[];
  if(g.kind==='volley') a.push(`${g.count} × ${num(g.damage)} dmg`,`${g.spread}° fan`,`${g.speed??70} m/s`);
  else if(g.damage) a.push(`${num(g.damage)} dmg`);
  if(g.range && g.kind!=='nova') a.push(`${g.min?g.min+'–':''}${g.range} m`);
  if(g.radius) a.push(`${g.radius} m radius`);
  if(g.kind==='charge') a.push(`${g.speed} m/s for ${sec(g.ms)}`);
  if(g.kind==='smite') a.push(`${sec(g.delayMs??1100)} delay${g.track?', tracking':''}`);
  if(g.heal) a.push(`+${num(g.heal)} allied unit HP`);
  if(g.slowMs) a.push(`pilot pace ×${g.slow} for ${sec(g.slowMs)}`);
  if(g.stunMs) a.push(`unit stun ${sec(g.stunMs)}`);
  if(g.push||g.knock) a.push((g.push<0?'pull ':'push ')+Math.abs(g.push||g.knock));
  if(g.execute) a.push(`×${g.execute.mul} vs pilots below ${Math.round(g.execute.below*100)}% HP`);
  if(g.drain) a.push(`${g.drain*100}% drain`);
  return `${g.name} · ${a.join(' · ')} · ${sec(g.cooldownMs??11000)} cooldown`;
}
function readout(E,focus){
  if(focus==='pace')return num(E.speed)+' m/s';
  if(focus==='power')return num(E.damage)+' dmg';
  if(focus==='cycle')return sec(E.cooldownMs);
  return sigs(E).map(g=>sec(g.cooldownMs??11000)).join(' / ');
}
export function records(id,E,card){
  if(!E || !reasons[id]) return [];
  const [build,link]=reasons[id],focus=crewTable.focus[id], m=E.attack==='melee'&&!E.shotSpeed&&!E.spit?damage.meleeOnly:null;
  const F=m?{...E,speed:E.speed*m.speed,cooldownMs:Math.round(E.cooldownMs/m.rate)}:E;
  const main=x=>`${x.name??x.weapon} · ${num(x.damage)} dmg · ${num(x.range??x.reach)} m · ${sec(x.cooldownMs)} cooldown`;
  const lines=[build,`HULL · ${num(E.hp)} HP · ${num(E.height)} m tall · ${num(E.speed)} m/s base · flight`,main({...E,name:E.weapon})];
  if(m) lines.push(`MELEE PLATE · ${Math.round((1-m.armor)*100)}% less non-raw damage · field pace ${num(F.speed)} m/s · field cooldown ${sec(F.cooldownMs)}`);
  if(E.close) lines.push('CLOSE · '+main(E.close));
  lines.push(...sigs(E).map(signature));
  const S=E.starSpray;
  if(S) lines.push(`${S.name} · every ${S.every} shots · ${S.rings} rings × ${S.count} stars · ${S.damage} dmg each · ${S.spread}° fan · push ${S.knock}`);
  lines.push(`WRECK · ${num(E.blast)} dmg · ${num(E.blastRadius)} m radius`);
  const shorter=focus==='cycle'||focus==='myth';
  const label=focus==='myth'?sigs(E).map(g=>g.name).join(' / '):focus==='pace'?'TRAVEL':E.weapon;
  const rows=crewTable.seats.map((r,i)=>`${r.chance}%  ${r.name} · ${readout(seatStats(F,id,i),focus)}${r.edge?` (${shorter?'−':'+'}${r.edge}%)`:''} · ${r.trait}`);
  const crew=[`${focusName[focus].toUpperCase()} · ${label}`,link,...rows,`ORIGIN · ${crewTable.human}% of seated pilots are human. The rest draw from contact species. Species never changes stats.`, 'STORY · One roll per intact frame. Only the listed stat changes. Other modes use stock values. Sun escort identities stay sealed.'];
  return [{title:'FRAME REPORT',card,lines,calls:[],report:'frame'},{title:'PILOT ROLL',card,lines:crew,calls:[],report:'pilot'}];
}
