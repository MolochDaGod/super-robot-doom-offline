export const pilotShortcuts = player => player?.userId === "pa_32d1d672e3d28807c5ccbab6486a09f1";
// Use the existing actions, not a second cursor. Only the stick click has two jobs:
// release alone for the local interaction; hold with a direction for the second bank.
const bay = { w1:'w5', w3:'w6', w4:'w7', w2:'w8', transform:'w9', melee:'w10' };
const flight = { w1:'w5', w3:'w6', w4:'strafeL', w2:'strafeR' };
const pit = { ...flight, prevWeapon:'droneCam' };
export function pilotPad(ctx, input, reader) {
  const p = input.pressed, h = input.held, up = input.released?.warTable;
  if (!(h?.warTable || p?.warTable || up)) return input;
  if (!pilotShortcuts(ctx.self) || input.actionData?.warTable != null) return input;
  const {state:s, place, session} = ctx.self;
  // Only one behavior in each place consumes the tap, regardless of hook order.
  const tap = reader === place;
  const overlay = s.screen || s.menu || s.dockOpen || s.storyTrain || s.askHangar || s.askQuit || s.aarView || s.irlIntro || (place === 'arcade' && ['contact','credits'].includes(ctx.place.state.arc?.phase));
  if (tap && p.warTable) session.stickTap = !overlay && s.frame ? place : null;
  if (overlay) { if (tap) session.stickTap = null; return input; }
  const bank = !s.frame ? bay : place === 'arena' ? pit : flight;
  let pressed = p.warTable ? {...p, warTable:false} : null, held;
  if (!s.warOpen) for (const from in bank) {
    if (!p[from] && !h?.[from]) continue;
    if (tap) session.stickTap = null;
    if (!p.warTable && !h?.warTable && !p[from]) continue;
    pressed ??= {...p}; held ??= {...h};
    if (p[from]) pressed[bank[from]] = true;
    if (h?.[from]) held[bank[from]] = true;
    pressed[from] = held[from] = false;
  }
  if (tap && up) {
    if (session.stickTap === place && s.frame) {
      pressed ??= {...p}; pressed[place === 'arcade' ? 'orders' : 'warTable'] = true;
    }
    session.stickTap = null;
  }
  return pressed ? {...input, pressed, held:held ?? h} : input;
}
