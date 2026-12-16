import { pilotShortcuts } from "./lib/pilot-pad.js";
// each pilot's own soundtrack: their mech's theme first, then the rest of the songs at random
// heard by this player alone (listeners), on the Music bus. Enemies get no themes (creator 2026-11-17)
// the player panel (hangar, P / Start menu): back, stop/play, skip; volume is Spawn's own Settings > sound
import MUSIC from "./lib/data/music.yml";
let AR = {}; import("./lib/data/arcade.yml").then((m) => { AR = m.default; }).catch(() => {}); // big tables arrive just after the pilot stands (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB)
const END_DESTINY = "/cdn/value.4e59e273fc11a29f955ed326f6d5ffd4399b5dff4c1ce5cda41bc5072560cd9c.mp3", END_HORIZONS = "/cdn/value.884f8c75fb14482f460eb800a9dae2ee359bf2b480df4e8f4938692768c9b093.mp3"; // creator 2026-11-28: the ending song, horizons over the healing

const pick = (ctx, list, not) => {
  const l = list.filter((r) => r !== not);
  return (l.length ? l : list)[Math.floor(ctx.random() * (l.length ? l.length : list.length))];
};

// player picks (creator 2026-11-26): repeat off / one / mech, a genre filter, songs they unchecked; kept in player.state so they save
const GENRES = MUSIC.genres ?? ["AMBIENT", "SYNTH", "CHIPTUNE", "ANIME ROCK", "ORCHESTRAL / METAL", "BIG BAND", "SWING", "LOUNGE JAZZ"];
export const genreOf = (ref) => { const v = MUSIC.style?.[ref]; return v == null ? 3 : Math.round(v) % GENRES.length; };
const themed = () => new Set([...Object.values(MUSIC.themes ?? {}).flat(), ...Object.values(MUSIC.mechExtra ?? {}).flat()]);
function allowed(ctx, ref, ignoreGenre) {
  const s = ctx.self.state;
  if ((s.musicOff ?? []).includes(ref)) return false;
  return ignoreGenre || !s.musicGenres || s.musicGenres.includes(genreOf(ref));
}
function mechList(ctx) { // REPEAT MECH: this mech's songs, then the mech-neutral songs in the picked genres, round and round
  const f = ctx.self.state.frame ?? "hangar", T = themed();
  const own = [...(MUSIC.themes?.[f] ?? []), ...(MUSIC.mechExtra?.[f] ?? [])].filter((r) => allowed(ctx, r, true));
  const neutral = MUSIC.pool.filter((r) => !T.has(r) && allowed(ctx, r));
  const l = [...new Set([...own, ...neutral])];
  return l.length ? l : MUSIC.pool.filter((r) => allowed(ctx, r, true));
}
function nextMech(ctx) { const m = ctx.self.session, l = mechList(ctx); if (!l.length) return nextUp(ctx); const i = l.indexOf(m.ref); return l[(i + 1) % l.length]; }

// the rotation: every pool song once, each step weighted toward its neighbours on the genre wheel; what's left plays out
function nextUp(ctx) {
  const m = ctx.self.session, W = MUSIC.wheel ?? 8, D = MUSIC.drift ?? 1.1, st = MUSIC.style ?? {};
  const ok = MUSIC.pool.filter((r) => allowed(ctx, r)), okAny = ok.length ? ok : MUSIC.pool.filter((r) => allowed(ctx, r, true)), base = okAny.length ? okAny : MUSIC.pool;
  let left = (m.left ?? []).filter((r) => base.includes(r) && r !== m.ref);
  if (!left.length) left = base.filter((r) => r !== m.ref);
  if (!left.length) return m.ref ?? base[0];
  const at = st[m.ref];
  const w = left.map((r) => {
    if (at == null || st[r] == null) return 1;
    let d = Math.abs(st[r] - at) % W; d = Math.min(d, W - d);
    return Math.exp(-(d * d) / (2 * D * D)) + 0.02; // a far jump stays possible, just rare
  });
  let roll = ctx.random() * w.reduce((a, b) => a + b, 0), i = 0;
  while (i < w.length - 1 && (roll -= w[i]) > 0) i++;
  m.left = left.filter((_, j) => j !== i);
  return left[i];
}

function show(ctx) { // what the panel reads: written on a change only
  const m = ctx.self.session;
  ctx.self.state.music = { title: MUSIC.titles?.[m.ref] ?? "Arcadia radio", playing: !m.paused, back: (m.hist?.length ?? 0) > 0, rep: ctx.self.state.musicRep ?? "off" };
}

function play(ctx, ref, keep) {
  const m = ctx.self.session;
  if (!keep && m.ref && m.ref !== ref) { m.hist = [...(m.hist ?? []), m.ref].slice(-12); }
  m.ref = ref; m.paused = false;
  if (m.left) m.left = m.left.filter((r) => r !== ref); // a song heard, by pick or theme, counts for the rotation
  m.endsAt = ctx.now() + ((ctx.world.assets?.[ref]?.duration ?? MUSIC.fallbackSeconds) - 1) * 1000;
  ctx.self.audio = { clip: ref, spatial: false, loop: false, bus: "Music", gain: ctx.self.state.musicMute ? 0 : MUSIC.gain, listeners: [ctx.self.id] };
  show(ctx);
}

export function onInput(ctx, input) {
  if (!ctx.self.isLocal) return;
  const s = ctx.self.state, m = ctx.self.session, p = input.pressed ?? {};
  if (p.menu && s.frame) s.menu = !s.menu;
  if (p.menu && s.frame) ctx.place.timeScale = s.menu ? 0 : 1; // start pauses the whole fight, foes and allies alike (creator 2026-11-18)          // the menu opens mid-fight only; the hangar shows the panel itself
  if (!s.frame && s.menu) { s.menu = false; ctx.place.timeScale = 1; }
  const open = !s.frame || s.menu;
  const d = input.actionData?.music;
  let cmd = d?.cmd ?? (p.musicNext ? "next" : p.musicPrev ? "prev" : p.musicToggle ? "toggle" : null);
  if (s.musicCmd && s.musicCmd !== m.seenCmd) { m.seenCmd = s.musicCmd; cmd = cmd ?? "toggle"; } // the radio row in the pause menu
  if (!cmd && s.menu) cmd = p.w2 ? "next" : p.w4 ? "prev" : p.prevWeapon && !s.screen && !s.askHangar && !s.askQuit && pilotShortcuts(ctx.self) ? "toggle" : null; // pause: ← X → radio
  if (!cmd || !open && !d && !p.musicNext && !p.musicPrev && !p.musicToggle) return; // a click on the on-screen radio works mid-fight too
  if (cmd === "mute") { s.musicMute = !s.musicMute; if (ctx.self.audio && !m.paused) ctx.self.audio = { ...ctx.self.audio, gain: s.musicMute ? 0 : MUSIC.gain }; return; } // mute keeps the song rolling, silent (creator 2026-11-30)
  if (cmd === "list") { s.musicList = !s.musicList; return; }
  if (cmd === "rep") { s.musicRep = s.musicRep === "one" ? "mech" : s.musicRep === "mech" ? "off" : "one"; if (s.musicRep === "mech") { s.musicGenreOpen = true; m.mechStart = true; } else s.musicGenreOpen = false; show(ctx); return; } // off → REPEAT 1 → REPEAT MECH (asks genres) → off
  if (cmd === "genres") { s.musicGenreOpen = !s.musicGenreOpen; return; }
  if (cmd === "gall") { s.musicGenres = null; m.left = null; return; }
  if (cmd === "genre") { const g = d?.g | 0, all = GENRES.map((_, i) => i); let cur = s.musicGenres ?? all; cur = cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g].sort(); s.musicGenres = cur.length === all.length ? null : cur.length ? cur : [g]; m.left = null; return; }
  if (cmd === "off") { const r = Object.keys(MUSIC.titles ?? {})[d?.i]; if (!r) return; const o = s.musicOff ?? []; s.musicOff = o.includes(r) ? o.filter((x) => x !== r) : [...o, r]; if (r === m.ref && s.musicOff.includes(r) && !m.paused) play(ctx, s.musicRep === "mech" ? nextMech(ctx) : nextUp(ctx)); return; } // an unchecked song leaves every rotation                 // the song list opens under the radio
  if (cmd === "pick") { const r = Object.keys(MUSIC.titles ?? {})[d?.i]; if (r) play(ctx, r); return; } // a song picked from the list plays now; then the pool goes on at random
  if (cmd === "next") play(ctx, s.musicRep === "mech" ? nextMech(ctx) : nextUp(ctx));
  else if (cmd === "prev") { const h = m.hist ?? []; if (h.length) { const r = h[h.length - 1]; m.hist = h.slice(0, -1); play(ctx, r, true); } else if (m.ref) play(ctx, m.ref, true); }
  else if (cmd === "toggle") {
    if (m.paused) play(ctx, m.ref ?? nextUp(ctx), true); // stopped songs start over
    else { m.paused = true; ctx.self.audio = null; show(ctx); }
  }
}

export function update(ctx) {
  if (!ctx.self.isLocal) return ctx.sleep(5);
  { // pause holds this pilot's own clocks too: corrosion, tentacle wrap, goo, frost, stun resume where they stood (creator 2026-12-02)
    const ss = ctx.self.session, st = ctx.self.state, nowP = ctx.now();
    if (ctx.place.timeScale === 0) { if (ss.pauseAt == null) { ss.pauseAt = nowP; ss.pauseWall = Date.now(); ss.pauseHeld = { corrode: st.corrode?.until ?? 0, tangledUntil: st.tangledUntil ?? 0, frozenUntil: st.frozenUntil ?? 0, slowUntil: st.slowUntil ?? 0, stunUntil: st.stunUntil ?? 0 }; } } // what each clock read as the pause began: the resume writes held + pause length, an absolute, so two machines running this hook can't each add the pause (test pilot 2026-12-02: a 1 s grip came back as 11.6 s)
    else if (ss.pauseAt != null) {
      const d = nowP - ss.pauseAt; ss.pauseAt = null;
      { const w0 = ss.pauseWall ?? 0, dw = Date.now() - w0; const h0 = ss.pauseHeld?.corrode ?? 0; if (w0 && dw > 0 && st.corrode && h0 > w0) st.corrode = { ...st.corrode, until: h0 + dw }; } // the pilot's acid clock is wall time (combat.js acidEats), not world age: it was compared against ctx.now() here, so the hold never matched its clock (test pilot 2026-12-02)
      if (d > 0) {
        for (const k of ["tangledUntil", "frozenUntil", "slowUntil", "stunUntil"]) { const h0 = ss.pauseHeld?.[k] ?? 0; if (h0 > nowP - d) st[k] = h0 + d; }
      }
    }
  }
  const m = ctx.self.session, frame = ctx.self.state.frame ?? "hangar";
  const arc = ctx.place.state?.arc, cine = ctx.self.state.cine;
  const endAt = arc?.phase === "credits" && arc.at != null ? arc.at : cine && cine.pos == null && !cine.mute ? cine.at : null; // the real credits, or the gallery's ending player while it plays
  { const wr = ctx.self.state.winRoll; if (wr != null && endAt == null) { if (m.endAt !== wr) { m.endAt = wr; m.endSeg = 9; ctx.self.audio = { clip: END_DESTINY, spatial: false, loop: false, time: 0, bus: "Music", gain: MUSIC.gain, listeners: [ctx.self.id] }; ctx.self.state.music = { ...(ctx.self.state.music ?? {}), title: "Echoes of Destiny", playing: true }; } return ctx.sleep(0.25); } } // the YOU WIN credits play the ending theme again (creator 2026-12-07)
  if (endAt != null) { // creator 2026-11-28: destiny to the moons, horizons from the moons (its swell on the moons healing) through the heal map, then destiny again from where it paused
    const F = AR.finale ?? {}, E = F.cinema?.e ?? 20000, CM = F.cinemaMs ?? 61500, SWELL_LEAD = F.horizonsLead ?? 12, t = ctx.now() - endAt, seg = t < E ? 0 : t < CM ? 1 : 2;
    if (m.endAt !== endAt || m.endSeg !== seg) {
      m.endAt = endAt; m.endSeg = seg;
      const time = seg === 0 ? t / 1000 : seg === 1 ? SWELL_LEAD + (t - E) / 1000 : E / 1000 + (t - CM) / 1000;
      ctx.self.audio = { clip: seg === 1 ? END_HORIZONS : END_DESTINY, spatial: false, loop: false, time: Math.max(0, time), bus: "Music", gain: MUSIC.gain, listeners: [ctx.self.id] };
      ctx.self.state.music = { ...(ctx.self.state.music ?? {}), title: seg === 1 ? "Eternal Horizons" : "Echoes of Destiny", playing: true };
    }
    return ctx.sleep(0.25);
  }
  if (m.endAt != null) { m.endAt = null; m.endSeg = null; if (m.paused) ctx.self.audio = null; else play(ctx, m.ref ?? nextUp(ctx), true); } // back to the radio after the end card
  if (m.endAt == null && m.ref && ctx.self.state.music?.title !== (MUSIC.titles?.[m.ref] ?? "Arcadia radio")) show(ctx);
  if (frame !== m.frame) {
    m.frame = frame;
    const themes = MUSIC.themes[frame];
    if (!m.paused) play(ctx, themes?.length ? pick(ctx, themes) : nextUp(ctx)); // a theme first; no theme, the rotation. stopped stays stopped across a mech swap
  } else if (!m.paused && ctx.now() >= (m.endsAt ?? 0)) {
    const rep = ctx.self.state.musicRep;
    play(ctx, rep === "one" && m.ref ? m.ref : rep === "mech" ? nextMech(ctx) : nextUp(ctx), rep === "one"); // REPEAT 1 plays it again; REPEAT MECH cycles the mech's list; else the rotation drifts across the genres
  }
  ctx.sleep(1);
}
