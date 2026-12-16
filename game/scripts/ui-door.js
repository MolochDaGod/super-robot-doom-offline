// Reload phone layout selection and pause rows together.
// boss arrows 2026-12-07: a save of ui.js reloads through this door
// THE HUD'S DOOR (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB). world.config.yaml renders this file; every screen stays in scripts/ui.js, asked for the moment
// the page runs. render, onMount, onDestroy and the page globals pass straight through; while ui.js is on its way the render
// draws nothing for that frame (never throws). A new page-global export in ui.js needs its twin here.
import * as PAD from "./ui-touch.js"; // the phone pad's chips ride the door: small, and up before the big HUD file lands (creator 2026-12-06)
let M = null, P = null, box = null, mountedIn = null;
const load = () => (P ??= import("./ui.js").then((m) => { M = m; if (box && mountedIn !== box) { mountedIn = box; m.onMount?.(box); } return m; }).catch(() => { P = null; }));
load();
export const UI_SIZES = [0.8, 0.9, 1, 1.15, 1.3, 1.5];
export function srdMore() { M?.srdMore?.(); }
export function cineLen() { return M?.cineLen?.() ?? 0; }
export function onMount(container) { try { PAD.mount(container); } catch {} box = container; if (M) { mountedIn = container; M.onMount?.(container); } else load(); }
export function onDestroy(container) { try { PAD.unmount(); } catch {} const was = mountedIn; box = null; mountedIn = null; if (M && was) M.onDestroy?.(was); }
export default function render(ctx, player) {
  try { PAD.sync(ctx, player); } catch {}
  if (M) return M.default(ctx, player);
  ctx.now(); load(); return "";
}
