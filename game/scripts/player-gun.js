// THE PILOT'S ROBOT, the door to it (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB):
// the whole weapons file lives in scripts/player-gun-core.js, untouched; this file asks for it on the body's first tick
// and hands every hook, ear and timer straight through. No rule lives here: only WHEN the code arrives.
// A new export or ctx.after timer name in the core needs its twin here.
let M = null, P = null;
import { combatReady } from "./lib/combat.js";
const load = () => (P ??= Promise.all([import("./player-gun-core.js"), combatReady]).then(([m]) => (M = m)).catch(() => { P = null; })); // the core waits for the enemy tables too, so no shot lands on a nameless foe
export const TRACK_START = { x: 0, y: 0.2, z: 40 };
export const ears = {
  async grappleHit(ctx, p) { (M ?? (await load())).ears.grappleHit(ctx, p); },
  async grappleMiss(ctx, p) { (M ?? (await load())).ears.grappleMiss(ctx, p); },
  async drillLanded(ctx, p) { (M ?? (await load())).ears.drillLanded(ctx, p); },
};
export async function onSpawn(ctx) { (M ?? (await load())).onSpawn(ctx); }
export function onInput(ctx, input) { if (M) return M.onInput(ctx, input); load(); }
export function update(ctx, dt) { if (M) return M.update(ctx, dt); load(); }
// the timers the core arms by name (ctx.after) ring here
export async function hammerRocket(ctx, p) { (M ?? (await load())).hammerRocket(ctx, p); }
export async function tunnelHit(ctx, p) { (M ?? (await load())).tunnelHit(ctx, p); }
export async function lionEcho(ctx, p) { (M ?? (await load())).lionEcho(ctx, p); }
export async function parryEnd(ctx, p) { (M ?? (await load())).parryEnd(ctx, p); }
