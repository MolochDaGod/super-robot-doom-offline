// The ark's own layout (the creator's 60-acre ark model, read cell by cell): 232 hex cells, each with its terrace level 4..9.
// x,z are metres from the ark's centre at giant scale (4x plan). col is the 3-colouring of the hex lattice:
// 0 = a block (tower or residential frame), 1 = a park, 2 = street / plaza.
import D from "./data/pluto-ark-cells.json";
export const DATA = D, W = D.W, RH = D.RH, R = D.W / Math.sqrt(3);
const c0 = D.cells[0];
export function grid(cut = []) {
  const out = [];
  for (const [x, z, lv] of D.cells) {
    if (cut.some((k) => x >= k[0] && x <= k[2] && z >= k[1] && z <= k[3])) continue;
    const q = Math.round((x - c0[0]) / (W / 2)), r = Math.round((z - c0[1]) / RH), a = (q - r) / 2;
    out.push({ x, z, lv, q, r, col: (((a - r) % 3) + 3) % 3 });
  }
  return out;
}
export const topOf = (lv, stepH) => (lv - 3) * stepH;
export function nearest(cells, x, z, col = -1) { let b = null, bd = 1e9; for (const c of cells) { if (col >= 0 && c.col !== col) continue; const d = Math.hypot(c.x - x, c.z - z); if (d < bd) { bd = d; b = c; } } return b; }
// a slab's footprint minus its holes, as plain rectangles [x0, z0, x1, z1]
export function rects(w, d, holes = []) {
  const xs = [...new Set([-w / 2, w / 2, ...holes.flatMap((h) => [h[0], h[2]])])].sort((a, b) => a - b), zs = [...new Set([-d / 2, d / 2, ...holes.flatMap((h) => [h[1], h[3]])])].sort((a, b) => a - b), out = [];
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const mx = (xs[i] + xs[i + 1]) / 2, mz = (zs[j] + zs[j + 1]) / 2; if (!holes.some((h) => mx > h[0] && mx < h[2] && mz > h[1] && mz < h[3])) out.push([xs[i], zs[j], xs[i + 1], zs[j + 1]]); }
  return out;
}
