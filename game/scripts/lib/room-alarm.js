// A positive post number is a sleeping room. Negative = the room was alerted.
// Use the stage's actual rooms (including stacked decks), not a second spatial grid.
export function post(unit, run, spot, types) {
  if (run.mode || run.rooms.length < 2 || unit.state.boss || unit.state.runTo) return unit;
  const type = types[unit.state.kind];
  if (!type || type.pantheon || type.orbit || type.guard || type.disguise || type.dive) return unit;
  let room = 0, dist = Infinity;
  for (let i=0;i<run.rooms.length;i++) {
    const r = run.rooms[i], d = (spot.x-r.x)**2 + (spot.z-r.z)**2 + ((spot.y??0)-(r.y??0))**2;
    if (d < dist) { dist = d; room = i; }
  }
  if (room) unit.state.watchPost = room;
  return unit;
}

// Same 4 Hz census that counts the foes for the exit. No per-guard target scans.
export function soundRooms(run, foes, hostile, players, now, rule, ship) {
  if (run.phase !== 'fight' || run.postsClear || run.mode) return;
  const waiting = [], alarm = new Set(), contacts = [];
  for (const f of foes) {
    const s = f.state, post = s.watchPost;
    if (post < 0 || (post && (s.dead || s.hp < s.maxHp || s.lastHitBy))) alarm.add(Math.abs(post));
    if (s.dead || s.hp <= 0 || s.neutral) continue;
    if (post > 0) waiting.push({f,post,p:f.feetPosition});
    else if (s.faction && s.faction !== 'threat' && s.faction !== 'watch') contacts.push({p:f.feetPosition, r2:rule.approach**2});
  }
  if (!waiting.length) { run.postsClear = true; return; }
  if (ship) contacts.push({p:{...ship.feetPosition,y:0}, r2:rule.gun**2});
  let pilots = 0;
  for (const pl of players) {
    const s = pl.state;
    if (!s.frame || s.dead) continue;
    const age = now - (s.firedAt ?? -Infinity);
    contacts.push({p:pl.feetPosition, r2:(age >= 0 && age <= rule.echoMs ? rule.gun : rule.approach)**2, pilot:true});
    pilots++;
  }
  if (!pilots) return;
  let next = 0, shortest = Infinity;
  for (const {p,post} of waiting) {
    if (hostile.length <= rule.last) alarm.add(post);
    if (alarm.has(post)) continue;
    for (const c of contacts) {
      const d = (p.x-c.p.x)**2+(p.y-c.p.y)**2+(p.z-c.p.z)**2;
      if (d <= c.r2) { alarm.add(post); break; }
      if (c.pilot && d < shortest) { shortest = d; next = post; }
    }
  }
  // No hunt for a hidden final grunt. If the only opposition left is on standby,
  // dispatch the closest squad even if the player holds at the landing zone.
  if (next && waiting.length >= hostile.length && !waiting.some(w=>alarm.has(w.post))) alarm.add(next);
  for (const w of waiting) if (alarm.has(w.post)) w.f.state.watchPost = -w.post;
}
