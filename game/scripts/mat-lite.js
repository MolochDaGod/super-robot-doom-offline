// A painted picture on a 3D surface that swaps to its light copy on low and medium picture tiers (creator #78615, #78632):
// params.full is the picture PCs and high/ultra phones draw, params.lite the small webp from lite.yml. Render-only, per viewer.
import { uv } from "builtin/tsl";
import { MeshBasicNodeMaterial, SRGBColorSpace } from "builtin/three";
export function material(ctx) {
  const q = ctx.device?.quality ?? ctx.quality;
  const small = q !== "high" && q !== "ultra"; // the light copy rides the picture tier the engine picked, on any machine (Savi 2026-12-02: low-tier desktops too)
  const m = new MeshBasicNodeMaterial(), ref = small && ctx.params?.lite ? ctx.params.lite : ctx.params?.full;
  if (!ref) return m; // no picture named: the plain face
  const t = ctx.texture(ref);
  t.colorSpace = SRGBColorSpace;
  m.colorNode = t.sample(uv());
  return m;
}
