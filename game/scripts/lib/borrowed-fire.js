import { current } from './frames.js';
// One equipped ranged weapon per stolen suit. Use its native numbers for NPCs and the
// chosen arm's data for hangar frames, with the same incoming projectile rules as other foes.
export function borrowed(body, key, table) {
  const u = table[key], tune = body.disguise;
  let w, title;
  if (!u) {
    const [frame, mode] = key.split(':'), load = current({frame,mode:Number(mode)||1,form:mode});
    w = load?.arms?.[(tune.variants[key] ?? 1)-1];
    title = load?.M?.name ?? load?.F?.name;
  }
  // An unarmed scout or empty hull has no trigger to copy. Spit through the shell.
  if (u && u.damage===0) {
    const spit=table.sludge_grunt;
    return {...body, name:`STOLEN · ${u.name}`, weapon:spit.weapon, attack:'ranged', borrowed:true,
      range:spit.range, keep:0, damage:spit.damage, cooldownMs:spit.cooldownMs,
      shotSpeed:spit.shotSpeed, shotSize:spit.shotSize, shotColor:spit.shotColor, shotSound:spit.shotSound};
  }
  const echo = u?.attack === 'melee';
  const color = u?.shotColor ?? w?.beam?.color ?? w?.color ?? u?.sig?.color ?? '#a5cfff';
  const weapon = u?.weapon ?? w?.name ?? u?.name ?? title ?? 'SIGNAL';
  const power=u?.damage ?? Math.min(tune.pilotCap,w?.damage??380);
  const cd = u?.cooldownMs ?? Math.max(w?.rateMs ?? 900, power*1.4);
  return {...body, name:`STOLEN · ${title ?? u?.name ?? key}`, attack:'ranged',
    weapon:echo ? `${weapon} · ECHO` : weapon, borrowed:true, echo, pantheon:u?.pantheon,
    starling:u?.starling, slug:u?.slug, starSpray:u?.starSpray, shotType:u?.shotType,
    shotSize:u?.shotSize ?? (echo ? .52 : w?.kind==='arrow' ? .18 : .36),
    shotSpeed:u?.shotSpeed ?? w?.speed ?? (echo ? 32 : 62), shotColor:color,
    shotSound:u?.shotSound ?? w?.sound, range:u?.range ?? w?.range ?? 58, keep:0,
    damage:Math.max(1,Math.round(power*(echo ? .55 : 1))),
    pulseShape:echo || w?.crescent ? 'edge' : w?.yoyo || w?.kind==='cone' ? 'ring' : w?.kind==='fist' ? 'comet' : w?.kind==='arrow' || /BOW|JAVELIN/.test(weapon) ? 'arrow' : w ? 'beam' : '',
    spectrum:w?.rainbow || w?.name==='WING SONG',
    cooldownMs:Math.round(cd), windMs: u?.starling || cd < 450 ? 0 : Math.min(610,Math.round(cd*.45))};
}
// Full-auto Starling. A tap is an interruptible hold; count only pulses actually emitted.
export function starlingTick(ctx, me, E, d, now, target, clear) {
  const b = E.starling, t = me.session;
  if (!clear) { t.tapLeft=0; t.pulseAt=now+E.cooldownMs; return; }
  if (d <= b.near) t.tapLeft=0;
  else {
    if (!t.tapLeft || t.pulseTarget !== target) t.tapLeft=1+Math.floor(ctx.random()*b.taps);
    t.tapLeft--;
  }
  t.pulseTarget=target;
  t.pulseAt=now+E.cooldownMs;
  t.releaseAt= d > b.near && t.tapLeft===0 ? t.pulseAt+b.resetMs : 0;
}
