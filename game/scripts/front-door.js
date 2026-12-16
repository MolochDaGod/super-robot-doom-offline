// THE FRONT MENU'S DOOR (Savi 2026-12-03, creator's lock-in redo: arrival under 450 KB). PRESS START, mech pick, Story/Arcade setup, save slots, gallery and manual input
// stay in scripts/front-menu.js with their tables; this behavior asks for it on the body's first tick and hands each hook through.
let M = null, P = null;
const load = () => (P ??= import("./front-menu.js").then((m) => (M = m)).catch(() => { P = null; }));
// Gift access is not a receipt or an earned unlock. Never pack it in a checkpoint.
function checkGift(ctx) {
  const p = ctx.self;
  if (p.session.giftChecked || !p.userId) return;
  const gift = p.userId === "pa_2ff5bb82ed3dc27de8c971372098b9c7";
  if (!!p.state.pilotGift !== gift) p.state.pilotGift = gift;
  if (gift) { p.state.storyGate = null; p.state.arenaGate = null; }
  p.session.giftChecked = true;
}
export function onInput(ctx, input) { checkGift(ctx); if (M) return M.onInput(ctx, input); load(); }
export function update(ctx, dt) { checkGift(ctx); if (M) return M.update(ctx, dt); load(); }
