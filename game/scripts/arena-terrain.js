// THE PIT: a VS bowl cut into Neptune's ice. Round floor ±52 m, a low ridge across the middle to break sightlines,
// two sunken trenches to sneak along, a raised ring of shelves under a 20 m cliff rim. Savi's numbers.
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const ss = (t) => t * t * (3 - 2 * t);
export function heightAt(ctx) {
  const { x, z, noise, seedOffset } = ctx;
  const r = Math.hypot(x, z);
  const bumps = 0.4 * noise.fbm2({ x, z, frequency: 1 / 22, octaves: 2, seed: seedOffset(1) });
  const ridge = 3.2 * Math.exp(-(x * x) / 40) * clamp01((24 - Math.abs(z)) / 10);          // the spine: north-south, broken at both ends
  const trench = -2.4 * Math.exp(-((Math.abs(z) - 20) ** 2) / 10) * clamp01((34 - Math.abs(x)) / 8); // two trenches east-west
  const shelf = 2.5 * ss(clamp01((r - 42) / 4));                                            // the outer shelf to hold
  const rim = 20 * ss(clamp01((r - 54) / 8)) + 2 * noise.fbm2({ x, z, frequency: 1 / 30, octaves: 3, seed: seedOffset(2) }) * clamp01((r - 54) / 8);
  return bumps + ridge + trench + shelf + rim;
}
export function materialAt(ctx) {
  const { worldHeight, slope, noise, x, z, seedOffset } = ctx;
  const n = noise.fbm2({ x, z, frequency: 1 / 10, octaves: 3, seed: seedOffset(5) });
  const rock = clamp01((slope - 0.25 + n * 0.12) * 4);
  const ice = clamp01((n - 0.05) * 3) * (1 - rock) * (worldHeight < 0 ? 1 : 0.5);
  const gravel = clamp01(1 - Math.abs(x) / 4) * (1 - rock) * 0.7;
  return { rock, ice, gravel, grass: Math.max(0, 1 - rock - ice - gravel) };
}
