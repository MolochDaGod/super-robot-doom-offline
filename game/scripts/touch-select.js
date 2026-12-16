// Which phone-pad surface a pilot wears right now (creator 2026-12-06): any menu, card or the layout editor = bare glass;
// in the cockpit = the walking stick, or the tank stick when they switched TANK CONTROLS on. Read live, per player.
export default (ctx) => {
  const s = ctx.player?.state ?? {};
  if (s.padMode === "pc" || (s.padMode !== "mobile" && s.padAutoMobile === false)) return "menu";
  const fight = s.frame && !s.screen && !s.menu && !s.warOpen && !s.askHangar && !(s.arcFree && ctx.player?.place === "arcade") && !s.sheet && !s.padEdit && !s.irlIntro && !s.dead; // down = the repair bay card: bare glass so the stick never sits on its words
  return !fight ? "menu" : s.padOne ? "one" : s.padTank ? "tank" : "default"; // ONE HAND: the game's own stick, the engine's steps aside
};
