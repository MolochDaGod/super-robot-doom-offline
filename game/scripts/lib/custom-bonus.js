import D from './data/custom-bonus.yml';
// Existing levels are authoritative on a purchase, reload or form change.
export const tuneLevel = D.level;
export const parts = ['hp','en','arm','mob','atk'];
export function tuned(lv) { return !!lv && parts.every(k => lv[k] >= D.level); }
export function signature(s) { return D.frames[s.frame === 'gate' ? `gate:${s.mode ?? 1}` : s.frame]; }
export function tuneText(b) {
  const words=[b.damage ? `+${b.damage}% damage` : `−${b.reduction}% damage taken`];
  if(b.style) words.push({mel:'melee',rng:'ranged',both:'hybrid'}[b.style]);
  if(b.hpBelow) words.push(`below ${b.hpBelow}% HP`);
  if(b.hpMin) words.push(`at ${b.hpMin}%+ HP`);
  if(b.enBelow) words.push(`below ${b.enBelow}% EN`);
  if(b.enMin) words.push(`at ${b.enMin}%+ EN`);
  if(b.cold) words.push('vs slowed or frozen foes');
  if(b.targetBelow) words.push(`vs foes below ${b.targetBelow}% HP`);
  if(b.targetAbove) words.push(`vs foes above ${b.targetAbove}% HP`);
  return words.join(' · ');
}
function unlocked(s) {
  if (!s?.storyRun || !s.storyMul || !tuned(s.storyLv)) return null;
  const b=signature(s); if (!b) return null;
  if(b.hpBelow && !(100*s.hp < b.hpBelow*s.maxHp)) return null;
  if(b.hpMin && !(100*s.hp >= b.hpMin*s.maxHp)) return null;
  if(b.enBelow && !(100*s.en < b.enBelow*s.maxEn)) return null;
  if(b.enMin && !(100*s.en >= b.enMin*s.maxEn)) return null;
  return b;
}
export function tuneAttack(s,target,style,now) {
  const b=unlocked(s);
  if(!b?.damage || (b.style && style!==b.style)) return 1;
  if(b.cold && !(target.slowUntil>now || target.frozenUntil>now)) return 1;
  if(b.targetBelow && !(100*target.hp < b.targetBelow*target.maxHp)) return 1;
  if(b.targetAbove && !(100*target.hp > b.targetAbove*target.maxHp)) return 1;
  return 1+b.damage/100;
}
export function tuneGuard(s) { return 1-(unlocked(s)?.reduction ?? 0)/100; }
