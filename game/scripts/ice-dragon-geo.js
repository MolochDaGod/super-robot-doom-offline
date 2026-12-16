// SOLARA's ICE DRAGON (creator 2026-12-03): a serpent wyrm of moon-ice, head leading along -Z, body rippling back, two blade wings.
const SEG = 10, LEN = 9;
function ring(z, r, k) { const out = []; const ox = Math.sin(z * 0.9) * 0.55; for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + k; out.push([ox + Math.cos(a) * r, 1.2 + Math.sin(a) * r * 0.8, z]); } return out; }
export function geometry(ctx) {
  ctx.roughness(0.1); ctx.metalness(0.1);
  let prev = null;
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG, z = 0.8 + t * LEN, r = 0.75 * (1 - t * 0.85) + 0.05, cur = ring(z, r, 0);
    if (prev) for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; ctx.color(i % 2 ? "#bfe8ff" : "#8ccaf5"); ctx.emissive(i % 2 ? "#1c5f96" : "#0d3e6e"); ctx.quad(prev[i][0], prev[i][1], prev[i][2], prev[j][0], prev[j][1], prev[j][2], cur[j][0], cur[j][1], cur[j][2], cur[i][0], cur[i][1], cur[i][2]); }
    if (s % 2 === 1) { ctx.color("#e8f8ff"); ctx.emissive("#3a8ad0"); const top = cur[1]; ctx.tri(top[0] - 0.15, top[1], top[2] - 0.2, top[0], top[1] + r * 1.1, top[2] + 0.1, top[0] + 0.15, top[1], top[2] - 0.2); } // dorsal ice spines
    prev = cur;
  }
  // head: a long wedge snout, jaw open, two swept horns
  const h = ring(0.8, 0.8, 0), sn = [0, 1.25, -2.2], jaw = [0, 0.75, -1.9];
  ctx.color("#d6f2ff"); ctx.emissive("#2a78c0");
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; const tip = h[i][1] >= 1.2 ? sn : jaw; ctx.tri(h[j][0], h[j][1], h[j][2], h[i][0], h[i][1], h[i][2], tip[0], tip[1], tip[2]); }
  ctx.color("#ffffff"); ctx.emissive("#7fd4ff");
  for (const sx of [-1, 1]) { ctx.tri(sx * 0.35, 1.7, 0.6, sx * 0.55, 1.6, 0.2, sx * 0.9, 2.6, 1.8); ctx.tri(sx * 0.42, 1.45, -1.0, sx * 0.5, 1.5, -0.9, sx * 0.5, 1.6, -1.1); } // horns and glowing eyes
  // wings: two blade fans of thin ice
  ctx.color("#a8dcff"); ctx.emissive("#1a5a90");
  for (const sx of [-1, 1]) { ctx.tri(sx * 0.4, 1.4, 2.0, sx * 3.6, 2.8, 3.2, sx * 0.4, 1.3, 4.2); ctx.tri(sx * 0.4, 1.3, 2.6, sx * 3.0, 1.9, 4.6, sx * 0.4, 1.2, 4.4); ctx.tri(sx * 0.4, 1.4, 2.0, sx * 0.4, 1.3, 4.2, sx * 3.6, 2.8, 3.2); }
}
