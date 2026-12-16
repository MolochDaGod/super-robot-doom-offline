// One physical row, regardless of who looks at it. Geometry and material are per screen.
export function deckProp(kind, radius=7) {
  return {primitive:{kind:'scripted',script:'scripts/deck-prop.js',params:{kind,radius}},
    material:{kind:'scripted',script:'scripts/mat-deck-prop.js',color:'#ffffff',side:'double',roughness:.54,metalness:.17},physics:'static'};
}
export function supply(kind) {
  const o=deckProp(kind);o.material.params={token:true};
  return {...o,physics:{body:'static',trigger:true},behavior:'scripts/pickup.js',state:{kind}};
}
