import { pilotPad } from "./lib/pilot-pad.js";
// COMMAND MODE orders from a pilot (creator 2026-11-26): routes A/B/C on 1/2/3 (pad: d-pad up/right/down) while the route is open,
// orders HOLD/ADVANCE/FULL AHEAD on 4/5/6 while the orders panel is open (O toggles it), and the HUD's buttons. The vote rides
// player.state.cmdVote; places/arcade/sim.js reads it (scripts/lib/command.js).
export function onInput(ctx, input) {
  input = pilotPad(ctx, input, "arcade");
  if (ctx.self.place !== "arcade") return;
  const s = ctx.self.state, A = ctx.place.state?.arc, core = !A?.cmd && A?.type === "moon-core" && A?.core?.key ? A.core : null, K = A?.cmd ?? core; if (!K || K.home || !s.frame || s.menu) return; // the moon core takes orders with no route (creator 2026-12-04)
  const vote = (o) => { s.cmdVote = { key: K.key, at: ctx.now(), ...o }; };
  const P = input.pressed ?? {};
  if (P.cmd) { const d = input.actionData?.cmd ?? {}; if (d.panel) { s.cmdPanel = !s.cmdPanel; return; } if (d.route != null) vote({ route: d.route }); else if (d.order) vote({ order: d.order }); return; }
  if (P.orders) { s.cmdPanel = !s.cmdPanel; return; }
  if (K.route == null && !core) { const r = P.w1 ? 0 : P.w2 ? 1 : P.w3 ? 2 : null; if (r != null) { vote({ route: r }); s.cmdPanel = true; } return; } // the panel opens on the pick
  if (!s.cmdPanel) return;
  if (core) { const CO = ["fallback", "hold", "advance"]; // the moon core's three (creator 2026-12-04): 4 / 5 / 6, pad: d-pad right steps, d-pad left falls back
    if (P.w4) vote({ order: "fallback" }); else if (P.w5) vote({ order: "hold" }); else if (P.w6) vote({ order: "advance" }); else if (P.w2) vote({ order: CO[(CO.indexOf(K.order ?? "hold") + 1) % 3] }); return; }
  const ORD = ["hold", "advance", "full"];
  if (P.w4) vote({ order: "hold" }); else if (P.w5) vote({ order: "advance" }); else if (P.w6) vote({ order: "full" });
  else if (P.w2) vote({ order: ORD[(ORD.indexOf(K.order ?? "advance") + 1) % 3] }); // pad: d-pad right cycles the order
}
