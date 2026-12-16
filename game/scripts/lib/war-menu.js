// the war table's buttons in cursor order (creator 11-19: the table is a menu you drive with a pad).
// ui.js highlights the item at state.warSel; war-input.js moves the cursor and presses it. lit() is the exact sendAction literal ui.js prints.
export const lit = (o) => "{" + Object.entries(o).map(([k, v]) => `${k}:${typeof v === "number" ? v : `'${v}'`}`).join(",") + "}";
export function warItems(B, me, BATTLE) {
  const out = [], surv = B?.mode === "survival", mine = B?.join?.[me] ?? "sks";
  let row = 0; const add = (o) => out.push({ o, k: lit(o), row });
  add({ op: "place", to: "arena" }); add({ op: "place", to: "practice" }); row++; // where to fight: here, or the IRL speed test track (creator 11-19)
  add({ op: "mode", m: "custom" }); add({ op: "mode", m: "survival" }); row++;
  for (const p of ["duel", "pack", "brawl", "squad"]) add({ op: "preset", p }); row++;
  for (const f of surv ? ["sks"] : Object.keys(BATTLE.factions)) {
    if (mine !== f) { add({ op: "join", f }); row++; }
    for (const u of BATTLE.units) { add({ op: "add", f, u, d: -1 }); add({ op: "add", f, u, d: 1 }); row++; }
  }
  if (mine !== "watch") add({ op: "join", f: "watch" });
  add({ op: "close" }); add({ op: "start" });
  return out;
}
// A closed fight can outlive the roster snapshot on a watcher. Never hold
// the table past the result deadline or the referee's matching receipt.
export function pitBoard(ctx, ps, rules){
 const b=ps?.battle;
 if(b?.phase==='over' && (ps.pitClosed===b.overAt || ctx.now()-b.overAt>=rules.overMs))return {...b,phase:'setup',result:null,winner:null};
 return b;
}
