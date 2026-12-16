import { raycast, overlapPoint } from "builtin/physics";
// A pilot in ARCADE (creator 2026-11-23): the referee's stage warps land here, a fall off the battlefield
// drops you back at the stage's start, and the squad fights as SKS beside any allies on the field.
export function update(ctx) {
  const s = ctx.self.state, ss = ctx.self.session;
  if (ctx.self.place !== "arcade") { if (s.arcFree) s.arcFree = false; if (s.winRoll != null) s.winRoll = null; ss.arcSeen = false; return ctx.sleep(1); }
  if (!s.frame && s.arcadePlan && !s.screen) { s.toHangar = true; ctx.cross(ctx.self, "main"); return ctx.sleep(1); } // mid-run HANGAR: to the hangar with the run kept, the pick flies you back (Savi 12-02)
  if (s.screen === "arena" || (!s.frame && !s.arcadePlan && s.screen !== "manual" && (!s.screen || /^(menu|title|difficulty|arcmode|gallery|manual|tutorial|desk)$/.test(s.screen)))) { /* a menu without a mech is the Arcadia's, never the stage's (creator 11-29: "home room arcadia?") */ ctx.cross(ctx.self, "main"); return ctx.sleep(1); } // no mech, or done in the arena: back to the Arcadia's menu // no mech: back to the Arcadia for the menu
  if (s.faction !== "sks") s.faction = "sks";
  { const T = ctx.place.state?.arc?.surrender; // the creator on the YOU WIN ending for 10 s (card shows 9 s after the surrender): wake Savi to talk publishing (creator 2026-12-08)
    if (T && ss.endPing !== T && ctx.now() - T > 19000) { ss.endPing = T; const me = ctx.place.players.find((p) => p.id === ctx.self.id);
      if (me?.isEditor && me?.isLocal !== false) ctx.notifyDm(`${me.displayName ?? "the creator"} has sat on the YOU WIN ending for 10 s: the CEO run is cleared. come talk publishing.`, { wake: true }); } }
  const w = s.arcWarp;
  if (w && `${w.n}:${w.x}` !== ss.warpN) { ss.warpN = `${w.n}:${w.x}`; /* a warp is its count AND its spot: a fresh run restarts the count at 1, so n alone read a new Arrest's landing as already taken and left the pilot falling where the last run ended (Savi 2026-12-07, Pluto test) */ if (ss.arcSeen) { ctx.self.feetPosition = { x: w.x, y: w.y, z: w.z }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; } if (ctx.place.state.arc?.arrest) ctx.self.state.landUntil = ctx.now() + 15000; /* THE ARREST landing grace: no foe picks a fresh lander for 15 s (tester 2026-12-07: aces reached the pad in 50 s and killed twice; 15 s my pick) */ }
  if (s.arcJoinTo && ss.arcSeen && !ctx.place.state.arcQ) {
    const F=ctx.place.players.find(p=>p.id===s.arcJoinTo && p.state.frame);
    if(F) {
      const f=F.feetPosition;
      let to=null;
      for(const [dx,dz] of [[3,3],[-3,3],[3,-3],[-3,-3],[5,0],[-5,0]]) {
        const x=f.x+dx,z=f.z+dz,eye={x:f.x,y:f.y+2,z:f.z},len=Math.hypot(dx,dz);
        if(raycast(ctx,eye,{x:dx/len,y:0,z:dz/len},{distance:len+1,ignoreEntities:[F.id,ctx.self.id],physicsOnly:true}))continue;
        const floor=raycast(ctx,{x,y:f.y+2,z},{x:0,y:-1,z:0},{distance:8,ignoreEntities:[F.id,ctx.self.id],physicsOnly:true});
        if(!floor && F.grounded) continue;
        to={x,y:Math.max(f.y+.5,(floor?.position.y??f.y)+.4),z};break;
      }
      to??={x:f.x,y:f.y+3,z:f.z};
      ctx.self.feetPosition=to;ctx.self.velocity={x:0,y:0,z:0};
      ss.holdUntil=0;ss.holdAt=to;ss.offAt=0;ss.safe=null;
      s.arcJoinTo=null;ss.joinWait=null;
    } else { ss.joinWait??=ctx.now(); if(ctx.now()-ss.joinWait>3000){s.arcJoinTo=null;ss.joinWait=null;} }
  }
  { const R = ctx.place.state.arc, st = R?.arrest && R.phase !== "hangar" ? R.startAt : null; if (!ss.arcSeen && st) { const sf = ss.safe, to = sf && sf.warp === ss.warpN ? sf : w && Math.hypot(w.x - st.x, w.z - st.z) < 12 && Math.abs(w.y - st.y) < 6 ? w : { x: st.x, y: st.y + 1, z: st.z }; ctx.self.feetPosition = { x: to.x, y: to.y, z: to.z }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; ctx.self.state.landUntil = ctx.now() + 15000; } } // back from a mid-Arrest HANGAR trip: the place's door set you at 0,0,6 on the boardroom floor and the warp was already taken; you go to your last checkpoint, or the Ark landing (tester 2026-12-07)
  if (!ss.arcSeen || ss.holdWarp !== ss.warpN) { ss.holdWarp = ss.warpN; ss.holdUntil = ctx.now() + 5000; ss.holdAt = { ...ctx.self.feetPosition }; } // a fresh arrival or warp (a Continue too) waits for the stage's floor (creator 11-29: "fell through the floor on the continue")
  ss.arcSeen = true;
  if (ss.holdUntil && ctx.now() < ss.holdUntil) {
    const f = ctx.self.feetPosition, g = raycast(ctx, { x: f.x, y: f.y + 1, z: f.z }, { x: 0, y: -1, z: 0 }, { distance: 60, ignoreEntities: [ctx.self.id] });
    const building = !!ctx.place.state.arcQ; if (building) ss.holdUntil = Math.max(ss.holdUntil, ctx.now() + 1500); // the stage is still landing (Savi 2026-12-07, Pluto test: the old run's floor was still under the pad, the hold let go on it, then the sweep took it and the pilot fell 560 m to the boardroom)
    if (!g || building) { const h = ss.holdAt ?? f; ctx.self.feetPosition = { x: h.x, y: Math.max(h.y, 1), z: h.z }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; return ctx.sleep(0.05); } // no floor under yet: hang in place
    ss.holdUntil = 0;
  }
  { const top = ctx.place.state.arc?.skyY ?? 600, f = ctx.self.feetPosition, v = ctx.self.velocity; if (f.y > top && !s.dead) { ctx.self.feetPosition = { x: f.x, y: top, z: f.z }; ctx.self.velocity = { x: v.x, y: Math.min(0, v.y), z: v.z }; } } // a soft ceiling, never a recovery zone: recovery sits only UNDER the platforms, the flying space above stays clear (creator 2026-12-04; Savi 2026-12-09 audit: was a teleport + 10% HP) // flung into the sky (Savi 2026-11-24, player test: a pilot hung 1.1 km up over jupiter 10, minutes from the fight): back to the last ground stood on
  { const R = ctx.place.state.arc?.rooms, f = ctx.self.feetPosition; // past the stage (creator 2026-12-04: "out in nowhere ville getting hurt for not having a stage under me"): 30 m beyond every room's square for 2 s sends you back to the last floor
    const far = !s.dead && !ctx.self.grounded && f.y < -25 && R?.length && R.every((r) => Math.max(Math.abs(f.x - r.x), Math.abs(f.z - r.z)) - r.S / 2 > 30) && !raycast(ctx, { x: f.x, y: f.y + 1, z: f.z }, { x: 0, y: -1, z: 0 }, { distance: 300, ignoreEntities: [ctx.self.id] }); // only BELOW the floors (creator 12-04: "move it to under the platforms... above should be totally clear"): flying over or beside a platform never trips it; floor under you = never off-stage (creator 12-04: "but it was above the platform?")
    const out = far && !raycast(ctx, { x: f.x, y: f.y + 1, z: f.z }, { x: 0, y: -1, z: 0 }, { distance: 120, ignoreEntities: [ctx.self.id] }); // only over open void: the corridors between rooms run 50+ m from any room's square and are floor (creator 2026-12-04: "teleporting all over the place")
    if (!out) ss.offAt = 0; else if (!ss.offAt) ss.offAt = ctx.now(); else if (ctx.now() - ss.offAt > 2000) { ss.offAt = 0; onOutOfBounds(ctx); return ctx.sleep(0.25); } }
  { const R = ctx.place.state.arc, f = ctx.self.feetPosition; if (R?.arrest && !s.dead && R.arkYs?.some((y) => f.y > y - 4 && f.y < y + 130)) { const k = ss.stk; if (!k || Math.hypot(f.x - k.x, f.y - k.y, f.z - k.z) > 0.6) ss.stk = { x: f.x, y: f.y, z: f.z, at: ctx.now() }; else if (ctx.now() - k.at > 3000) stk: { ss.stk = null; const body = ctx.self.grounded && !(overlapPoint(ctx, { x: f.x, y: f.y + 2, z: f.z })?.objects ?? []).some((o) => (o?.id ?? o) !== ctx.self.id); if (body) break stk; /* standing still on a floor is not stuck: a pilot resting on a hollow tower deck was lifted 24 m onto the deck above (Savi walk test 2026-12-09) */ const g = raycast(ctx, { x: f.x, y: f.y + 30, z: f.z }, { x: 0, y: -1, z: 0 }, { distance: 30, ignoreEntities: [ctx.self.id] }); if (g && g.position.y > f.y + 1.5 && g.position.y < f.y + 28) { ctx.self.feetPosition = { x: f.x, y: g.position.y + 1, z: f.z }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; } else { let out = null; for (const r of [6, 12, 20]) { for (let i = 0; i < 8 && !out; i++) { const a = i * Math.PI / 4, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r, side = raycast(ctx, { x: f.x, y: f.y + 4, z: f.z }, { x: Math.cos(a), y: 0, z: Math.sin(a) }, { distance: r, ignoreEntities: [ctx.self.id] }); if (side) continue; const d = raycast(ctx, { x, y: f.y + 6, z }, { x: 0, y: -1, z: 0 }, { distance: 14, ignoreEntities: [ctx.self.id] }); if (d && Math.abs(d.position.y - f.y) < 6) out = { x, y: d.position.y + 1, z }; } if (out) break; } if (!out && R.startAt) out = { x: R.startAt.x, y: R.startAt.y + 1, z: R.startAt.z }; if (out) { ctx.self.feetPosition = out; ctx.self.velocity = { x: 0, y: 0, z: 0 }; } } } } } // no surface just above: step out sideways to the nearest clear floor in 8 directions at 6/12/20 m, else back to the Ark landing (Savi 2026-12-08) // wedged inside the Ark's terraces (tester 2026-12-07: stuck in the black hex-tower base at 256.7, 616.6, -12.3): still 3 s with a surface over your feet, you pop up onto it
  if (ctx.self.grounded && !s.dead) { const f = ctx.self.feetPosition; if ((f.y > -2 && f.y < 0.8) || ctx.place.state.arc?.floorYs?.some((y) => f.y > y - 2 && f.y < y + 0.8) || ctx.place.state.arc?.arkYs?.some((y) => f.y > y - 2 && f.y < y + 130)) ss.safe = { x: f.x, y: f.y + 2, z: f.z, warp: ss.warpN }; } // the last FLOOR stood on, never a lip or crate top at the edge (Savi 2026-11-23: a slip off an asteroid sent you 400 m back; 2026-11-24: a checkpoint on a doorway lip dropped a pilot back over the void)
  ctx.sleep(0.25);
}
function unwedge(ctx, s) { // wedged: pushing for 2 s and not moving (Savi 2026-11-25, player test: gate 2 pinned in the notch of two crossed cover boxes by the jupiter gate)
  const ss = ctx.self.session, f = ctx.self.feetPosition, now = ctx.now(), push = !!ss.push;
  if (!push || s.dead || !s.frame || !ss.wedge || Math.hypot(f.x - ss.wedge.x, f.z - ss.wedge.z) > 0.4) { ss.wedge = push ? { x: f.x, z: f.z, at: now } : null; return; }
  if (now - ss.wedge.at < 2000) return;
  let best = null; for (let i = 0; i < 12; i++) { const ang = (i / 12) * Math.PI * 2, d = { x: Math.cos(ang), y: 0, z: Math.sin(ang) }, h = raycast(ctx, { x: f.x, y: f.y + 1, z: f.z }, d, { distance: 6, ignoreEntities: [ctx.self.id] }), free = h ? h.distance : 6; if (!best || free > best.free) best = { d, free }; }
  const step = Math.min(2.5, Math.max(0.8, best.free - 0.8));
  ctx.self.feetPosition = { x: f.x + best.d.x * step, y: f.y + 0.3, z: f.z + best.d.z * step }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; ss.wedge = null;
}
export function onOutOfBounds(ctx) {
  if (ctx.self.place !== "arcade") return true;
  const s = ctx.self.state, sf = ctx.self.session.safe; ctx.self.feetPosition = sf && sf.warp === ctx.self.session.warpN ? { x: sf.x, y: sf.y, z: sf.z } : (() => { const st = ctx.place.state?.arc?.startAt; return st ? { x: st.x, y: st.y + 2, z: st.z } : { x: 0, y: 2, z: 6 }; })(); ctx.self.velocity = { x: 0, y: 0, z: 0 };
  if (s.frame && !s.dead) { s.hp = Math.max(1, Math.round((s.hp ?? 0) - (s.maxHp ?? 5000) * 0.1)); s.safeUntil = ctx.now() + 2000; s.safeHp = s.hp; }
  ctx.emit("screenFlash", { color: "#5ae0ff", duration: 0.3, intensity: 0.5 }, { audience: { player: ctx.self.id } });
  return false;
}

// the credits door and alien contact answers (creator 2026-11-23): the HUD's buttons arrive here
export function onInput(ctx, input) {
  if (input.pressed.arcTalk && input.actionData?.arcTalk?.winRoll !== undefined) { ctx.self.state.winRoll = input.actionData.arcTalk.winRoll ? ctx.now() : null; return; } // ENDING credits over the Pluto sunrise, the ending theme again (creator 2026-12-07)
  if (input.pressed.arcTalk && input.actionData?.arcTalk?.aar !== undefined) { ctx.self.state.aarView = input.actionData.arcTalk.aar || null; if (input.actionData.arcTalk.code !== undefined) ctx.self.state.aarCode = String(input.actionData.arcTalk.code).slice(0, 400); if (ctx.self.state.menu) { ctx.self.state.menu = false; ctx.self.state.askHangar = false; ctx.place.timeScale = 1; } return; } // the report never sits on the pause screen (creator 2026-11-26) // the records screen: THIS RUN · PAST RUNS · ALL-TIME TOTALS, any place (creator 2026-11-26)
  if (ctx.self.place !== "arcade") return;
  const s = ctx.self.state, a = ctx.place.state.arc;
  ctx.self.session.push = Math.abs(input.axes?.moveX ?? 0) + Math.abs(input.axes?.moveZ ?? 0) > 0.5; // held movement, read by unwedge() in update
  if (a?.surrender && ctx.now() - a.surrender > 9000) {
    if (input.pressed.arcTalk && input.actionData?.arcTalk?.watchWin) { s.winWatch = a.surrender; return; }
    if (input.pressed.special && (s.winRoll != null || s.aarView)) { s.winRoll = null; s.aarView = null; return; }
  }
  const metro = input.pressed.metro || (input.pressed.arcTalk && input.actionData?.arcTalk?.metro);
  if (metro) ctx.log("metro press", a?.phase);
  if (a?.phase === "credits" && input.pressed.special && s.aarView) { s.aarView = null; return; } // B / G closes the report back onto the ending card, never past it to the title (creator 2026-12-03: "the ship returns to menu")
  const overlay = s.screen === "manual" || s.aarView || ctx.now() - (s.manClosedAt ?? -1e9) < 800; // a back press inside the manual or report belongs to it
  const toTitle = (input.pressed.arcTalk && input.actionData?.arcTalk?.title) || (a?.phase === "credits" && input.pressed.special && !overlay && ctx.now() - (a.at ?? 0) > 160500);
  if (toTitle && a?.phase === "credits") { s.frame = null; s.arenaPlan = null; s.arcadePlan = null; s.menu = false; s.screen = "title"; s.frontSel = 0; ctx.cross(ctx.self, "main"); return; } // the metro door is optional: back to PRESS START (creator 2026-11-26)
  if (input.pressed.arcTalk && input.actionData?.arcTalk?.bonus && a?.phase === "credits" && !a.bonusEnd && s.frame) { s.arcReq = { mode: "bonus", n: (s.arcReq?.n ?? 0) + 1 }; return; } // CONTINUE · the bonus round, Venus and Mercury (creator 2026-12-01)
  if (input.pressed.arcTalk && input.actionData?.arcTalk?.arrest && a?.phase === "credits" && (ctx.place.state.arcStory || a.bonusEnd) && s.frame) { s.arcReq = { mode: "arrest", n: (s.arcReq?.n ?? 0) + 1 }; return; } // STORY GRAND FINALE (creator #110166): the system healed, the lawmen serve the warrant on T.h.R.E.A.T.'s executives, if they take it on
  if (metro && a?.phase === "credits") return; // the metro opens in a new window from the card's link now, nobody is carried off (creator 2026-11-26)
  // The same hangar confirmation owns H in repair and flight (player-gun-core).
  if (input.pressed.arcTalk && a?.phase === "contact" && input.actionData?.arcTalk?.next && a.contact?.result != null) s.arcTalk = { next: true, n: a.contact?.n }; // the reply holds till the pilot has read it (creator 2026-11-29: "it just blurted through")
  else if (a?.phase === "contact" && (s.menu || overlay)) { /* paused or in the field manual: the pad belongs to that screen, never to the alien (creator 2026-12-09: "when i went to go back and talk to the alien it kicked me") */ }
  else if (a?.phase === "contact" && a.contact?.result != null && ctx.now() - (a.contact?.doneAt ?? 0) > 1500 && (input.pressed.jump || input.pressed.special)) s.arcTalk = { next: true, n: a.contact?.n }; // A or B on the pad, space or G on keys continue; the d-pad no longer skips the reply (creator 2026-12-04)
  else if (input.pressed.arcTalk && a?.phase === "contact" && input.actionData?.arcTalk?.pick != null) s.arcTalk = { pick: input.actionData.arcTalk.pick, n: a.contact?.n };
  else if (a?.phase === "contact" && a.contact?.result == null && ctx.now() - (a.contact?.at ?? 0) > 1500) { const n = a.contact?.n, cur = s.talkSel?.n === n ? s.talkSel.i : 0, d = (input.pressed.w1 || input.pressed.w4) ? -1 : (input.pressed.w2 || input.pressed.w3) ? 1 : 0; const cnt = a.contact?.opts ?? 3; if (d) s.talkSel = { n, i: (cur + d + cnt) % cnt }; else if (input.pressed.jump && s.talkSel?.n === n) s.arcTalk = { pick: s.talkSel.i, n }; } // the d-pad / 1-4 only move the highlight, A or space answers with it (creator 2026-12-04: "I only hit the dpad to look at the answers and it auto picked")
  // A / space no longer teleport to the metro from the end card (creator 2026-11-26: "open a new window instead of auto teleports")
}

export function onRefuse(ctx, other, verdict) { ctx.log("metro refused", JSON.stringify(verdict)); }
