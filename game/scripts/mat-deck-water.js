// Decorative zero-g fountain only. Flow down the column and concentric
// ripples on the pool; use a painted rim rather than a second scene image.
import { normalWorld, positionWorld, positionLocal, cameraPosition, time, vec3, normalize, dot, abs, sin, length, mix, smoothstep, clamp } from 'builtin/tsl';
import { MeshBasicNodeMaterial } from 'builtin/three';
export function material(ctx) {
  const m = new MeshBasicNodeMaterial();
  if ((ctx.device?.quality??ctx.quality)==='low') {
    const water=ctx.texture('/cdn/value.4d1b57939fb1318472d69f13cfe844620eaad18bf7acf8abe16fd1c90c4ddd88.png');
    m.colorNode=water.sample(positionWorld.xz.mul(.16)).rgb.mul(vec3(.08,.43,.66));return m;
  }
  const v = normalize(cameraPosition.sub(positionWorld));
  const edge = clamp(abs(dot(normalWorld,v)),0,1).oneMinus();
  const rim = edge.mul(edge);
  const phase = positionWorld.y.mul(5).add(time.mul(3.2)).sub(length(positionLocal.xz).mul(8));
  const glint = smoothstep(.78,1,sin(phase));
  const shine = rim.mul(.78).add(glint.mul(.19));
  m.colorNode = mix(vec3(.024,.24,.39),vec3(.52,.95,1),shine);
  m.opacityNode = shine.mul(.43).add(ctx.param('alpha',.4));
  m.transparent = true;
  m.depthWrite = false;
  return m;
}
