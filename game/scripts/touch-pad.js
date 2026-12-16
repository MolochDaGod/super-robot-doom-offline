// The phone pad's own settings ride the pilot's save (creator 2026-12-06): TANK CONTROLS on/off, the layout editor open, and where they dragged each chip.
// Report the actual incoming action (any device), not an inference from the diagram.
const scopeActions={menu:'PAUSE',warTable:'WAR TABLE',fire:'FIRE',jump:'JUMP',special:'SPECIAL',transform:'MODE',melee:'MELEE',descend:'DIVE',dodge:'DODGE',hangar:'HANGAR',prevWeapon:'PREV',nextWeapon:'NEXT',w1:'1',w2:'2',w3:'3',w4:'4',w5:'5',w6:'6',w7:'7',w8:'8',w9:'9',w10:'10',title:'BACK',orders:'ORDERS',droneCam:'DRONE',musicToggle:'RADIO',musicPrev:'TRACK −',musicNext:'TRACK +'};
export function onInput(ctx, input) {
  if(ctx.self.userId==='pa_c0caa92c04284472be8336c618351212' && input.pressed){
    let payload='';
    for(const a in input.pressed)if(input.pressed[a] && scopeActions[a])payload+=(payload?' + ':'')+scopeActions[a];
    if(payload)ctx.emit('uiEvent',{name:'scopeInput',payload},{audience:{player:ctx.self.id}});
  }
  if (!input.pressed?.pad) return;
  const d = input.actionData?.pad; if (!d || typeof d !== "object") return;
  const s = ctx.self.state;
  if (typeof d.autoMobile === "boolean") s.padAutoMobile=d.autoMobile;
  if (d.tank != null) s.padTank = !!d.tank;
  if (d.one != null) s.padOne = !!d.one;
  if (d.edit != null) s.padEdit = !!d.edit;
  if (d.layout !== undefined) { let ok = d.layout === null; try { ok ||= typeof d.layout === "object" && JSON.stringify(d.layout).length < 6000; } catch {} if (ok) s.padLayout = d.layout; }
}
