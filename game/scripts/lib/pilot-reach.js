// Referee observation only. No dependency on exit, last shot or end report.
// The per-machine cache suppresses repeats. SQL is authoritative across rooms.
const sent = new Map();
export function reached(ctx, players, mode, stage, total=0, day=0, planet='', difficulty='', command=false) {
  if (!(stage>0)) return;
  for (const p of players) {
    if (!p.userId || !p.state?.frame || (mode==='pit-survival' && p.state.faction!=='sks')) continue;
    if(mode==='survival' && (p.state.arcadePlan || p.state.arcReq || p.state.arenaPlan || p.state.arenaGo || p.state.irlGo)) continue;
    const key = p.userId+':'+mode, last = sent.get(key);
    if (last && (last.stage>stage || (last.stage===stage && last.day>=day))) continue;
    if(sent.size>=1024) sent.delete(sent.keys().next().value);
    sent.set(key,{stage,day});
    ctx.sql`INSERT INTO pilot_reach (user_id,mode,name,stage,total,day,planet,difficulty,command,frame,date,test)
      VALUES (${p.userId},${mode},${p.displayName??'pilot'},${stage},${total},${day},${planet},${difficulty},${command?1:0},${p.state.frame},${ctx.world.date},${p.isTestAccount?1:0})
      ON CONFLICT(user_id,mode) DO UPDATE SET name=excluded.name, stage=excluded.stage, total=excluded.total, day=excluded.day, planet=excluded.planet, difficulty=excluded.difficulty, command=excluded.command, frame=excluded.frame, date=excluded.date, test=excluded.test
      WHERE excluded.stage>pilot_reach.stage OR (excluded.stage=pilot_reach.stage AND excluded.day>pilot_reach.day)`
      .catch(e=>ctx.log('pilot reach',String(e)));
  }
}
export function campaignReach(ctx, players, run) {
  const s=ctx.place.state, story=!run.mode && !!(run.story||s.arcStory);
  reached(ctx,players,run.mode || (story?'story':'arcade'),run.mode?(run.wave??1):run.idx+1,
    run.mode?0:run.total,story?(s.arcVoy?.totalDay??1):0,run.planet,run.diff,!run.mode && !!s.arcCmd);
}
