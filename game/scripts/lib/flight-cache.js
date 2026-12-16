// A preference, not a readiness check. Only this pilot receives the request.
// Do not scan whole catalogs or pin the whole campaign in memory.
import {current} from './frames.js';
const common = [
 'cdn/moodboard-scifi-neon/sfx-pickup-power-chime.mp3',
 'cdn/moodboard-realistic-gritty/sfx-giant-mech-footstep-heavy-thud.mp3',
 'cdn/moodboard-realistic-gritty/sfx-mech-jet-kick-whoosh-impact.mp3',
 'cdn/moodboard-realistic-gritty/sfx-sonic-boom-crack.mp3',
 'cdn/moodboard-realistic-gritty/sfx-mech-explosion-heavy.mp3',
 'cdn/moodboard-realistic-gritty/sfx-heavy-metal-wrecking-ball-impact-crunch.mp3',
 'cdn/moodboard-scifi-neon/sfx-enemy-plasma-bolt-fire.mp3',
 'cdn/moodboard-scifi-neon/sfx-rocket-thruster-burst-whoosh.mp3'
];
export function warm(ctx,stage,foes){
  const p=ctx.self,s=p.state,se=p.session;
  if(!s.frame||!s.warmCache||!p.isLocal)return;
  const key=stage?.launchKey || p.place;
  if(se.cacheDeck===key && se.cacheFrame===s.frame && se.cacheCase===!!s.pickupCases)return;
  const c=current(s); if(!c)return;
  const set=new Set(common);
  set.add(s.pickupCases?'/cdn/value.a534d22a5a8cefb26ed6cd1276e0f930d6bcd8e690900a35151c249653283113.webp':'/cdn/value.294178e4e9321bfb6f02f027cb7c9cc70be5f6c4db82f3668f4829c2b1afb165.webp');
  const add=x=>{if(typeof x==='string' && /^\/?cdn\/[^\s]+\.(mp3|ogg|wav|png|webp|jpe?g|glb)$/i.test(x))set.add(x)};
  for(const item of [...c.arms,c.melee,c.special,c.M.self]){add(item?.sound);add(item?.melee?.sound)}
  // Nearest distinct enemies first. Do not warm unused bosses or songs.
  const seen=new Set();
  for(const row of ctx.query({tags:['enemy'],center:p.feetPosition})){
    const k=row.state.kind; if(seen.has(k)||row.state.dead)continue;
    const e=foes[k];if(!e)continue;seen.add(k);
    add(e.sprite);add(e.views?.side);add(e.views?.back);add(e.sound);add(e.close?.sound);
    if(seen.size>=6)break;
  }
  const refs=[...set];
  ctx.emit('preload',{refs},{audience:{player:p.id}});
  se.cacheDeck=key; se.cacheFrame=s.frame; se.cacheCase=!!s.pickupCases;
}
export function toggleWarm(ctx,stage,foes){
  const p=ctx.self; p.state.warmCache=!p.state.warmCache;
  if(p.state.warmCache)warm(ctx,stage,foes);
  ctx.emit('playSound',{clip:'cdn/moodboard-gothic-horror/sfx-menu-cursor-tick-typewriter.mp3',volume:.38,pitch:p.state.warmCache?1.2:.85},{audience:{player:p.id}});
}
