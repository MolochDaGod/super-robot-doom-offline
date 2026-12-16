// Co-op pause (creator 2026-12-04): one pause freezes the fight for the whole room; every other pilot gets
// "CONTINUE FIGHTING?". One yes and the fight runs for those who said yes; paused pilots and anyone who
// hasn't answered stay frozen and untouchable. A new pauser asks everyone again (gen goes up). Once nobody
// is paused, everyone's back in.
// place.state.pz = { gen, ids: [pauser ids], names } | null · a pilot's yes: player.state.goGen = pz.gen
export const BIG = 4; // Savi's pick: past four pilots a pause holds only the one who paused
export function referee(ctx) {
  const P = ctx.place, st = P.state, pl = P.players.filter((q) => q.state?.frame && !q.state?.dead);
  const paused = pl.filter((q) => q.state.menu);
  if (pl.length > BIG) { if (st.pz) st.pz = null; if ((P.timeScale ?? 1) === 0) P.timeScale = 1; return; } // a big room (creator 2026-12-09: 63 others might show up) never freezes for one pause: the pauser alone is held
  if (!paused.length) { if (st.pz) st.pz = null; if ((P.timeScale ?? 1) === 0) P.timeScale = 1; return; }
  const ids = paused.map((q) => q.id).sort(), old = st.pz;
  const fresh = !old || ids.some((i) => !old.ids.includes(i)); // someone new paused: everyone's asked again
  const gen = fresh ? (old?.gen ?? 0) + 1 : old.gen;
  if (fresh || ids.join() !== old.ids.join()) st.pz = { gen, ids, names: paused.map((q) => q.displayName ?? "a pilot") };
  const running = pl.some((q) => !q.state.menu && q.state.goGen === gen);
  const ts = running ? 1 : 0; if ((P.timeScale ?? 1) !== ts) P.timeScale = ts;
}
// a pilot leaving the pause menu: the fight comes back only if nobody else holds a pause
export function unpause(ctx) {
  if (!ctx.place.players.some((q) => q.id !== ctx.self.id && q.state?.menu && q.state?.frame)) ctx.place.timeScale = 1;
}
// frozen and safe: paused, or not yet answered someone else's pause
export function held(ctx, s) {
  const pz = ctx.place.state?.pz;
  return !!s.menu || (!!pz && s.goGen !== pz.gen);
}
