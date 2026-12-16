// The Neptune drop zone: a rounded-square crater floor (±38 m, gently rolling), a cliff rim the mechs
// drop in over, and frozen plains beyond. Savi's numbers: floor bumps 0.5 m / 30 m, rim 14 m.
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const sq = (x, z) => Math.sqrt(Math.sqrt(x*x*x*x + z*z*z*z));
export function heightAt(ctx) {
  const { x, z, noise, seedOffset } = ctx;
  // The floor has zero weight beyond the rim, and the rim has none inside the bowl.
  const d = sq(x, z);
  const floor = d < 46 ? 0.5 * noise.fbm2({ x, z, frequency: 1 / 30, octaves: 2, seed: seedOffset(1) }) * (d >= 10 ? 1 : clamp01(Math.sqrt(x*x + z*z) / 10)) : 0;
  if (d <= 38) return floor;
  const rimY = 14 + 2.2 * noise.fbm2({ x, z, frequency: 1 / 40, octaves: 3, seed: seedOffset(2) });
  if (d >= 46) return rimY - clamp01((d - 60) / 60) * 6;
  const t = (d - 38) / 8, rim = t * t * (3 - 2 * t);
  return floor * (1 - rim) + rim * rimY;
}
export function materialAt(ctx) {
  const { worldHeight, slope, noise, x, z, seedOffset } = ctx;
  const n = noise.fbm2({ x, z, frequency: 1 / 12, octaves: 3, seed: seedOffset(5) });
  const rock = clamp01((slope - 0.2 + n * 0.12) * 4);
  const ice = clamp01((n - 0.15) * 3) * (1 - rock) * (worldHeight < 1 ? 1 : 0.4);
  const gravel = (x*x + z*z >= 1444 ? 1 : clamp01((Math.sqrt(x*x + z*z) - 30) / 8)) * (1 - rock) * 0.6;
  return { rock, ice, gravel, grass: Math.max(0, 1 - rock - ice - gravel) };
}
