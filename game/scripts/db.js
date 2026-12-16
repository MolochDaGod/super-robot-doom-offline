// the game's database: the Arcade world record board (creator 2026-11-26), one row per finished or abandoned run
export async function migrate(sql) {
  await sql`CREATE TABLE IF NOT EXISTS pilot_reach (user_id TEXT NOT NULL, mode TEXT NOT NULL, name TEXT, stage INTEGER NOT NULL, total INTEGER, day INTEGER NOT NULL, planet TEXT, difficulty TEXT, command INTEGER, frame TEXT, date TEXT, test INTEGER DEFAULT 0, PRIMARY KEY(user_id,mode))`;
  await sql`CREATE INDEX IF NOT EXISTS pilot_reach_by_mode ON pilot_reach (test,mode,stage DESC,day DESC)`;
  await sql`CREATE TABLE IF NOT EXISTS arc_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, name TEXT, frame TEXT, mode TEXT, diff TEXT, reached INTEGER, total INTEGER, result TEXT, kills INTEGER, dmg INTEGER, code TEXT, date TEXT, test INTEGER DEFAULT 0)`;
  await sql`CREATE INDEX IF NOT EXISTS arc_runs_rank ON arc_runs (reached, kills)`;
  // RANKED (creator 2026-12-03): only fresh runs the referee measured live, filed under the pilot's Spawn account
  await sql`CREATE TABLE IF NOT EXISTS arc_ranked (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, name TEXT, frame TEXT, diff TEXT, result TEXT, reached INTEGER, total INTEGER, time_s INTEGER, kills INTEGER, shots INTEGER, hits INTEGER, mhits INTEGER, dmg INTEGER, date TEXT, test INTEGER DEFAULT 0)`;
  await sql`CREATE INDEX IF NOT EXISTS arc_ranked_frame ON arc_ranked (frame, result, time_s)`;
}
