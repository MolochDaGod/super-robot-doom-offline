// The gallery turntable and the Pit desk still use their own 3D shots.
export function deckPanel(s) {
  return !!s?.screen && s.screen !== 'desk' && !(s.screen === 'gallery' && s.galStand) && !(s.screen === 'manual' && s.frame);
}
// Only the viewer decides which backdrop to draw. Never change a shared pilot.
export function flatDeck(ctx, place) {
  return (ctx.quality ?? ctx.device?.quality) === 'low' || !['main','arena','practice'].includes(place);
}
