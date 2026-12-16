// The wearer gets one host, never a new roll when it backs away. Only a Story kill can replace it.
import P from './data/psprites.yml';
// Default new chassis to line service. The Glob, remotes and disembodied
// creatures have no machine to steal. A collapsed astral hull still does.
function chassisTier(key,u) {
  if (!u?.sprite || /^(facewearer$|astral_ghost$|sludge_|glob_|ceo_bit$)/.test(key)) return null;
  if (key==='bluejay') return 'rescue';
  if (key.startsWith('god_')) return 'gods';
  if (/^(super_|ceo_|rogue_|threat_legate$|threat_behemoth$|sunstar_)/.test(key)) return 'custom';
  if (/^(minion_|ace_|zace_)/.test(key)) return 'escort';
  return 'line';
}
let pools;
export function rollFace(ctx, units) {
  if (!pools) {
    pools={gods:[],custom:[],hangar:Object.keys(P.art).filter(k=>k!=='mimi'),escort:[],line:[],rescue:[]};
    for(const key of Object.keys(units)) {
      const tier=chassisTier(key,units[key]);
      if(tier) pools[tier].push(key);
    }
  }
  let n = ctx.random()*100;
  for (const [tier, odds] of Object.entries(units.facewearer.disguise.chances)) {
    if ((n -= odds) >= 0) continue;
    let list = pools[tier];
    // The retired pilot is only in circulation when actually flying on a legacy save.
    if (tier === 'hangar' && ctx.place.players.some(p => p.state.frame === 'mimi')) list = [...list,'mimi'];
    return list[Math.floor(ctx.random()*list.length)] ?? 'bluejay';
  }
  return 'bluejay';
}
export function faceSprite(id, units, e) {
  const u = units[id], f = P.art[id] ?? u?.sprite ?? units.bluejay.sprite, v = u?.views;
  // Steal paint and armament, not the host's hitbox. Keep the silhouette on the parasite's body.
  return { texture:f, size:[e.width,e.height], cutout:true, lit:false, billboard:v?'full':'yaw',
    ...(v? {material:{kind:'scripted',script:'scripts/mat-mech-views.js',params:{f,s:v.side??f,b:v.back??f,t:v.top??f,d:f,heading:0,stage:-1}}}: {}) };
}
export function shellSpec(ctx, spec, units) {
  if (spec.state.kind !== 'facewearer' || spec.state.junk) return spec;
  const id = spec.state.face = rollFace(ctx, units);
  spec.state.undead = true;
  const body = spec.children.find(c => c.id === 'art');
  body.visible = false;
  spec.children.push({id:'mask',sprite:faceSprite(id, units, units.facewearer),castShadow:true});
  return spec;
}
export function victimFace(t,units) {
  const key = t.hostFrame ?? t.merc ?? t.kind;
  if (key === 'gato') return 'gato:1';
  if (key === 'gate') return 'gate:1';
  return P.art[key] || chassisTier(key,units[key]) ? key : null;
}
