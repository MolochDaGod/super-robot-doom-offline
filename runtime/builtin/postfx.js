// builtin/postfx for the offline runtime (original code): whole-screen grading and pixelation as shading nodes.
import { vec3, vec4, float, dot, mix, screenUV, screenSize, floor, uniform } from "three/tsl";
export function grade(c, o = {}) {
  let rgb = c.rgb ?? c;
  if (o.exposure != null && o.exposure !== 1) rgb = rgb.mul(o.exposure);
  if (o.temperature) rgb = rgb.mul(vec3(1 + o.temperature * 0.1, 1, 1 - o.temperature * 0.1));
  if (o.contrast != null && o.contrast !== 1) rgb = rgb.sub(0.18).mul(o.contrast).add(0.18).max(0);
  if (o.saturation != null && o.saturation !== 1) { const l = dot(rgb, vec3(0.2126, 0.7152, 0.0722)); rgb = mix(vec3(l), rgb, o.saturation); }
  return vec4(rgb, float(1));
}
export function pixelate(scene, size = 2) {
  const px = screenSize.div(size);
  const uv = floor(screenUV.mul(px)).add(0.5).div(px);
  return scene.sample ? scene.sample(uv) : scene;
}
export function vignette(c, amount = 0.2, o = {}) {
  const d = screenUV.sub(0.5).length().mul(1.4);
  const col = o.color ? vec3(...o.color) : vec3(0);
  return vec4(mix(c.rgb, col, d.pow(2.2).mul(amount)), float(1));
}
export function grain(c) { return c; }
export function scanlines(c) { return c; }
