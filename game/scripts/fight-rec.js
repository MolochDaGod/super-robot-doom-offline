// the creator's fighting data, measured live as they fight, kept on their own save (player.state.fightRec) for bots to learn from (creator 2026-12-04)
const OWNER = "pa_c0caa92c04284472be8336c618351212";
const ACTS = ["fire", "melee", "dodge", "special", "transform", "jump", "descend"];
function bucket(ctx) {
  const s = ctx.self.state; if (!s?.frame) return null;
  const S = ctx.self.session.rec ??= { b: {}, flushAt: 0 }, k = `${s.frame}:${s.mode ?? 0}`;
  return S.b[k] ??= { secs: 0, acts: {}, dist: 0, distN: 0, close: 0, mid: 0, far: 0, strafe: 0, fwd: 0, back: 0, air: 0, hurt: 0, weapons: {} };
}
export function onInput(ctx, input) {
  if (ctx.self.userId !== OWNER) return;
  if (!ctx.self.session.inFight) return;
  const B = bucket(ctx); if (!B) return;
  for (const a of ACTS) if (input.pressed?.[a]) B.acts[a] = (B.acts[a] ?? 0) + 1;
  const x = input.axes?.moveX ?? 0, z = input.axes?.moveZ ?? 0;
  if (Math.abs(x) > 0.4) B.strafe++; if (z > 0.4) B.fwd++; if (z < -0.4) B.back++;
}
export function update(ctx, dt) {
  const me = ctx.self, uid = me.userId;
  if (uid !== OWNER || !me.state?.frame) return ctx.sleep(2);
  // Sleep can be interrupted by input. A fresh 0.5 s sample still counts once.
  const ss=me.session, now=ctx.now();
  if(me.state.menu || me.state.screen || me.state.arcFree || me.state.dead || ctx.place.timeScale===0){ss.inFight=false;return ctx.sleep(.25);}
  if(now<(ss.recNext??0) && now>=ss.recNext-500) return ctx.sleep((ss.recNext-now)/1000);
  ss.recNext=now+500;
  let best=ss.recRange??Infinity;
  if(ss.recPlace!==me.place || !(now>=ss.recStamp && now-ss.recStamp<=250)) {
    best=Infinity;
    for (const id of ctx.query({ tags: ["enemy"], radius: 120, select:'ids' })) {
      const e=ctx.getObject(id); if(!e || e.state.dead || e.state.faction==='sks') continue;
      const p=e.feetPosition,q=me.feetPosition; best=Math.hypot(p.x-q.x,p.z-q.z); break;
    }
  }
  me.session.inFight = best < 120;
  const B = bucket(ctx);
  if (B && me.session.inFight) {
    B.secs += 0.5; B.dist += best; B.distN++;
    if (best < 15) B.close++; else if (best < 50) B.mid++; else B.far++;
    if (!me.grounded) B.air++;
    const hp = me.state.hp; if (hp != null && me.session.lastHp != null && hp < me.session.lastHp) B.hurt += me.session.lastHp - hp; me.session.lastHp = hp;
    const w = String(me.state.weapon ?? "?"); B.weapons[w] = (B.weapons[w] ?? 0) + 1;
  }
  const S = me.session.rec;
  if (S && ctx.now() > S.flushAt) { S.flushAt = ctx.now() + 10000; flush(ctx, S); }
  ctx.sleep(0.5);
}
function flush(ctx, S) {
  const R = { ...(ctx.self.state.fightRec ?? {}) };
  for (const [k, b] of Object.entries(S.b)) {
    const o = R[k] ?? { secs: 0, acts: {}, dist: 0, distN: 0, close: 0, mid: 0, far: 0, strafe: 0, fwd: 0, back: 0, air: 0, hurt: 0, weapons: {} };
    for (const f of ["secs", "dist", "distN", "close", "mid", "far", "strafe", "fwd", "back", "air", "hurt"]) o[f] = Math.round(((o[f] ?? 0) + b[f]) * 10) / 10;
    for (const [a, n] of Object.entries(b.acts)) o.acts[a] = (o.acts[a] ?? 0) + n;
    for (const [a, n] of Object.entries(b.weapons)) o.weapons[a] = (o.weapons[a] ?? 0) + n;
    R[k] = o;
  }
  S.b = {}; R.at = ctx.world.date; ctx.self.state.fightRec = R;
}
