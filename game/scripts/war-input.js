import { pilotPad, pilotShortcuts } from "./lib/pilot-pad.js";
// THE PIT's war table, the pilot's hands: T near the table opens it; its buttons send "war" asks the arena referee applies.
import BATTLE from "./lib/data/battle.yml";
import { pitBoard, warItems } from "./lib/war-menu.js";
const TABLE = { x: 9, z: -46 }, NEAR = 12;
// X (prevWeapon) by the table between fights: the table, not a weapon swap. player-gun.js asks the same question.
export function xAtTable(ctx, input) {
  if (ctx.self.place !== "arena" || !input.pressed.prevWeapon || !ctx.self.state.frame) return false;
  const B = pitBoard(ctx,ctx.place.state,BATTLE); if (B && B.phase && B.phase !== "setup") return false;
  const p = ctx.self.feetPosition; return Math.hypot(p.x - TABLE.x, p.z - TABLE.z) < NEAR;
}
export function onInput(ctx, input) {
  input = pilotPad(ctx, input, "arena");
  const s = ctx.self.state;
  if (ctx.self.place !== "arena") { if (s.warOpen) s.warOpen = false; return; }
  if (s.screen) return;
  if (s.menu && input.pressed.prevWeapon && pilotShortcuts(ctx.self)) return;
  if (!s.warOpen && xAtTable(ctx, input)) { s.warOpen = true; return; } // X at the table opens it too (creator 11-19)
  if (input.pressed.warTable) {
    const p = ctx.self.feetPosition, near = Math.hypot(p.x - TABLE.x, p.z - TABLE.z) < NEAR;
    s.warOpen = s.warOpen ? false : near;
    if (!near && !s.warOpen) ctx.emit("damageNumber", { position: { x: p.x, y: p.y + 3, z: p.z }, text: "WALK TO THE WAR TABLE", color: "#ffd04a" }, { audience: { player: ctx.self.id } });
  }
  if (s.warOpen) { // the pad drives the table: stick / d-pad move the cursor, A presses, B closes (creator 11-19)
    const ss = ctx.self.session, B = pitBoard(ctx,ctx.place.state,BATTLE), items = warItems(B, ctx.self.id, BATTLE);
    const ax = input.axes ?? {}, ez = ax.moveZ > 0.5 ? -1 : ax.moveZ < -0.5 ? 1 : 0, ex = ax.moveX > 0.5 ? 1 : ax.moveX < -0.5 ? -1 : 0;
    let dy = ez && ez !== ss.wz ? ez : 0, dx = ex && ex !== ss.wx ? ex : 0; ss.wz = ez; ss.wx = ex;
    if (input.pressed.w1) dy = -1; if (input.pressed.w3) dy = 1; if (input.pressed.w2) dx = 1; if (input.pressed.w4) dx = -1;
    let i = Math.min(s.warSel ?? items.length - 1, items.length - 1);
    if (dx) i = (i + dx + items.length) % items.length;
    if (dy) { const r = items[i].row + dy, rows = items[items.length - 1].row + 1, want = (r + rows) % rows; i = items.findIndex((it) => it.row === want); }
    if (i !== s.warSel) { s.warSel = i; if (dx || dy) ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-menu-cursor-tick-typewriter.mp3", position: ctx.self.feetPosition, volume: 0.5 }, { audience: { player: ctx.self.id } }); }
    if (input.pressed.special) { s.warOpen = false; return; }
    if (input.pressed.jump && items[i]) { const o = items[i].o; if (o.op === "close") { s.warOpen = false; return; } if (o.op === "place") return goPlace(ctx, s, o.to); s.warAsk = { ...o, n: (s.warAsk?.n ?? 0) + 1 }; return; }
  }
  if (input.pressed.droneCam) s.droneCam = !(s.droneCam ?? droneAuto(ctx, s)); // C: up into the drone and back
  if ((s.droneCam ?? droneAuto(ctx, s)) && (input.pressed.nextWeapon || input.pressed.prevWeapon)) ctx.self.session.camStep = (ctx.self.session.camStep ?? 0) + (input.pressed.nextWeapon ? 1 : -1); // Q/E: next mech to follow
  if (input.pressed.war) {
    const d = input.actionData?.war ?? {};
    if (d.op === "close") { s.warOpen = false; return; }
    if (d.op === "place") return goPlace(ctx, s, d.to);
    s.warAsk = { ...d, n: (s.warAsk?.n ?? 0) + 1 }; // the referee reads this change and edits the battle
  }
}
// the referee's word reaches the body here: a battle start carries you to your side's corner; leaving THE PIT drops your side
export function update(ctx) {
  const s = ctx.self.state, ss = ctx.self.session;
  if (s.screen) { ss.pitCam = false; return; } // never clear another camera or take control from a menu
  if (ctx.self.place !== "arena") { if (s.faction && ctx.self.place !== "arcade") s.faction = null; if (ss.pitCam) { ss.pitCam = false; ctx.view.camera = null; } return ctx.sleep(1); }
  drone(ctx, s, ss);
  const w = s.warpTo;
  if (w && w.n !== ss.warpN) {
    ss.warpN = w.n;
    s.warOpen = false; // the fight is on: hands off the table, back on the sticks
    if (ss.seenWarp) { const gy = ctx.place.terrain?.heightAt?.(w.x, w.z) ?? 0; ctx.self.feetPosition = { x: w.x, y: gy + 1.5, z: w.z }; ctx.self.velocity = { x: 0, y: 0, z: 0 }; }
  }
  if (s.warOpen) { const p = ctx.self.feetPosition; if (s.dead || Math.hypot(p.x - TABLE.x, p.z - TABLE.z) > NEAR + 4) s.warOpen = false; } // away from the table or shot down: it never holds your legs
  ss.seenWarp = true; // a stale order from before this visit never yanks a fresh arrival
}

// ---- the drone cam (creator 2026-11-18: a drop-in scouts the fight before picking a mech): a slow orbit high over the pit,
// or riding behind one mech (Q/E steps through them). On by itself for a watcher while a battle runs; C toggles it any time.
function droneAuto(ctx, s) { const B = pitBoard(ctx,ctx.place.state,BATTLE); return !!(B && B.phase !== "setup" && s.faction === "watch"); }
function drone(ctx, s, ss) {
  const on = s.droneCam ?? droneAuto(ctx, s);
  if (!on) { if (ss.pitCam) { ss.pitCam = false; ctx.view.camera = null; } return; }
  ss.pitCam = true;
  const marks = [...ctx.query({ tags: ["unit"] }), ...ctx.query({ tags: ["sparring"] }), ...ctx.place.players.filter((p) => p.id !== ctx.self.id && p.state?.frame)].filter((e) => !e.state?.dead);
  const step = ss.camStep ?? 0, t = ctx.now() / 1000;
  if (step === 0 || !marks.length) { // the orbit: the whole bowl in view
    const a = t * 0.08; s.camOn = "THE WHOLE PIT";
    ctx.view.camera = { eye: { x: Math.cos(a) * 58, y: 42, z: Math.sin(a) * 58 }, aim: { x: 0, y: 2, z: 0 }, fov: 62 };
    return;
  }
  const m = marks[((step - 1) % marks.length + marks.length) % marks.length], p = m.feetPosition, a = t * 0.15;
  const label = m.displayName ?? `${String(m.state?.faction ?? "").toUpperCase()} ${String(m.state?.kind ?? "mech").toUpperCase()}`;
  if (s.camOn !== label) s.camOn = label;
  ctx.view.camera = { eye: { x: p.x + Math.cos(a) * 16, y: p.y + 11, z: p.z + Math.sin(a) * 16 }, aim: { x: p.x, y: p.y + 3, z: p.z }, fov: 58 };
}

// ARENA keeps you in THE PIT with the table closed; IRL TEST TRACK carries you to the speed road (creator 11-19)
function goPlace(ctx, s, to) {
  s.warOpen = false;
  ctx.emit("playSound", { clip: "cdn/moodboard-gothic-horror/sfx-menu-cursor-tick-typewriter.mp3", position: ctx.self.feetPosition, volume: 0.7 }, { audience: { player: ctx.self.id } });
  if (to && to !== ctx.self.place) ctx.cross(ctx.self, to);
}
