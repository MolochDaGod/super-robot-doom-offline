// The combat log: one line into the HUD's log. to = a player id (their log alone) or omitted (everyone in the place).
// key + n: lines with the same key within 1.5 s merge, n summed (a vulcan burst reads as one line).
export function clog(ctx, text, color = "#ffffff", to, key, n) {
  ctx.emit("uiEvent", { name: "clog", payload: { text, color, key, n } }, to ? { audience: { player: to } } : undefined);
}
