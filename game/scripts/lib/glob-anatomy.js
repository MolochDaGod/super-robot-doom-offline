// THE GLOB's black tentacle-guts hands (creator 2026-11-27): rim, eye sections, crater edges, swipes
const GUTS = { color: "#3a2440", emissive: "#2a0f2e", emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.2, outline: { color: "#000000", width: 5 } }; // bruise-purple guts so the black ink line reads (creator 2026-12-04: "they have no black outline")
export function blackHand(ctx, x, y, z, a, len) {
  const yaw = 90 - a * 57.3, lean = 25 + ctx.random() * 25;
  return { tags: ["arcstage"], feetPosition: { x, y, z }, rotation: { yaw, pitch: 0, roll: 0 }, castShadow: false,
    children: [{id:'arm',rotation:{yaw:0,pitch:lean,roll:0},castShadow:false,
      primitive:{kind:'scripted',script:'scripts/glob-grip.js',params:{len}},
      material:{...GUTS,side:'double',kind:'scripted',script:'scripts/glob-film.js',params:{part:'hand'}}}] };
}
