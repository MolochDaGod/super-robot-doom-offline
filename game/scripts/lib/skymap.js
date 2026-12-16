// The voyage's one sky map: where every body sits from where this stage is on the route. Pure math, no engine reads.
import SKY from "./data/skymap.yml";
const RAD = Math.PI / 180, AU_KM = 1.496e8;
// STORY uses the saved voyage day, not wall time. Kepler ellipse -> J2000 ecliptic, north up.
// Navigating along -Z: a positive ecliptic longitude turns left when seen from north.
function posOf(n, real, day) {
  const b = SKY.bodies[n], row = real && SKY.orbits[n];
  if (!row) return { x: b.au * Math.cos(b.lon * RAD), y: 0, z: b.au * Math.sin(b.lon * RAD) };
  const t = (SKY.startDaysJ2000 + Math.max(0, day - 1)) / 36525;
  const [a, e, inc, L, peri, node] = row.slice(0,6).map((v,k) => v + row[k+6]*t);
  const m = ((L-peri)%360)*RAD, w = (peri-node)*RAD, i = inc*RAD, h = node*RAD;
  let E = m;
  for (let k=0;k<6;k++) E -= (E - e*Math.sin(E) - m)/(1 - e*Math.cos(E));
  const X = a*(Math.cos(E)-e), Y = a*Math.sqrt(1-e*e)*Math.sin(E);
  const u = X*Math.cos(w)-Y*Math.sin(w), v = X*Math.sin(w)+Y*Math.cos(w);
  return { x: u*Math.cos(h)-v*Math.cos(i)*Math.sin(h), y:v*Math.sin(i), z: -u*Math.sin(h)-v*Math.cos(i)*Math.cos(h) };
}
// Preserve each bearing. Try the nearest clear height above the stage when exaggerated discs overlap.
function chartHeight(o, shown, homeAhead, homeBehind, nearGlobe) {
  const base = Math.max(9, SKY.skyLift + o.latitude), gap = (a,b) => Math.abs(((a-b+540)%360)-180);
  const extent = b => b.size * (b.name === 'sun' ? (b.size > 20 ? .5 : .86) : b.name === 'saturn' && !b.star ? 1.1 : .5);
  const r = extent(o), home = (homeAhead && Math.abs(o.az)<42) || (homeBehind && Math.abs(o.az)>133);
  const blocked = nearGlobe && gap(nearGlobe.az,o.az)<nearGlobe.width;
  const floor = blocked ? 63+r : home ? 58+r : Math.max(8,r+3);
  const start = Math.max(floor,base);
  let best = start, score = -Infinity;
  for (let k=0;k<150;k++) {
    const h = start + (k%2 ? 1 : -1)*Math.ceil(k/2);
    if (h<floor || h>86) continue;
    let margin = Infinity;
    for (const b of shown) {
      const across = gap(o.az,b.az)*Math.cos((h+b.el)*RAD/2);
      margin = Math.min(margin,Math.hypot(across,h-b.el)-extent(b)-r-1.6);
    }
    if (margin>=0) return h;
    if (margin>score) { score=margin; best=h; }
  }
  return best;
}
// every other body as seen from `planet`, forward = toward the next stop on the route. az: degrees right of forward, el: degrees up.
export function skyFrom(planet, { homeAhead = false, homeBehind = false, nearGlobe = null, real = false, day = 1, bigSun = false } = {}) {
  const ord = SKY.order, i = ord.indexOf(planet); if (i < 0 || !SKY.bodies[planet]) return [];
  const O = posOf(planet, real, day), nxt = ord[i + 1] ?? "sun", N = planet === "sun" ? posOf("mercury", real, day) : posOf(nxt, real, day);
  let fx = N.x - O.x, fz = N.z - O.z; const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
  const out = [];
  for (const n of Object.keys(SKY.bodies)) { if (n === planet) continue;
    const b = SKY.bodies[n], P = posOf(n, real, day), vx = P.x - O.x, vz = P.z - O.z, d = Math.hypot(vx, vz, P.y-O.y), latitude = Math.asin((P.y-O.y)/d)/RAD;
    const az = Math.atan2(fx * vz - fz * vx, fx * vx + fz * vz) / RAD; // signed angle from forward
    const arcsec = (2 * b.radiusKm) / (d * AU_KM) * 206265, E = SKY.eye;
    const size = Math.max(E.min, Math.min(E.max, E.gain * Math.pow(arcsec, E.power)));
    const star = (planet === "saturn" && n === "earth") || planet === "sun" && !(SKY.sunDiscs ?? ["mercury", "venus"]).includes(n); // FROM THE SUN (creator 2026-12-09): Mercury and Venus stay discs, Earth on out read as stars
    out.push({ name: n, az, latitude, au: d, arcsec, size: bigSun && n === "sun" ? 48 : star ? (SKY.starSize ?? 0.45) : size, star, tilt: b.tilt, ahead: Math.abs(az) < 90, step: ord.indexOf(n) < 0 ? 99 : Math.abs(ord.indexOf(n) - i) }); }
  out.sort((a, b) => a.au - b.au);
  if (real) {
    const shown = [];
    for (const o of [...out].sort((a,b)=>b.size-a.size)) {
      o.el = chartHeight(o, shown, homeAhead, homeBehind, nearGlobe); shown.push(o);
    }
    return out;
  }
  out.forEach((o, k) => { const back = Math.abs(Math.abs(o.az) - 180); // lift what the home globe would cover; the rest ride a loose ecliptic band
    o.el = (homeAhead && Math.abs(o.az) < 44) || (homeBehind && back < 50) ? 38 + (k % 4) * 6 : 13 + ((k * 7) % 5) * 4; });
  for (let a = 0; a < out.length; a++) for (let b = 0; b < a; b++) { const A = out[a], B = out[b]; // no two discs on top of each other: the farther one steps up
    if (Math.abs(A.az - B.az) < (A.size + B.size) / 2 + 1.5 && Math.abs(A.el - B.el) < (A.size + B.size) / 2 + 1.5) A.el = B.el + (A.size + B.size) / 2 + 2.5; }
  return out;
}
// the specs for those bodies, hung on a shell round (ox, oz); (dx, dz) is the stage's forward on the ground
export function skySpecs(planet, ox, oz, dx, dz, T, opts = {}) {
  const D = SKY.shell, far = { visibleRange: { min: 0, max: 100000 }, castShadow: false }, specs = [];
  for (const o of skyFrom(planet, opts)) { const a = o.az * RAD, e = o.el * RAD, ca = Math.cos(a), sa = Math.sin(a);
    const hx = dx * ca - dz * sa, hz = dz * ca + dx * sa, x = ox + hx * Math.cos(e) * D, z = oz + hz * Math.cos(e) * D, cy = Math.sin(e) * D, r = D * Math.sin((o.size / 2) * RAD), y = cy - r;
    const sun = o.name === "sun", tex = T.tex[o.name], col = T.col[o.name] ?? "#c8c0b0";
    specs.push(orbit(o.star?"star":o.name,{x:ox,y:20,z:oz},{ ...far, tags: ["skybody"], state: { name:o.name, au:o.au, az:o.az, latitude:o.latitude, elevation:o.el, day:opts.real ? opts.day : 0, star:o.star }, feetPosition: { x, y, z }, pivot: "center", rotation: { yaw: (o.name.length * 53) % 360, roll: o.tilt }, primitive: { kind: "sphere", radius: r, widthSegments: sun ? 32 : 48, heightSegments: sun ? 24 : 32 },
      material: o.star ? { color: "#ffffff", emissive: T.col[o.name] ?? "#fff4e0", emissiveIntensity: 6, roughness: 1, metalness: 0 } : sun ? { color: "#fff6d8", emissive: "#ffd070", emissiveIntensity: 4, roughness: 1, metalness: 0 } : { ...(tex ? { texture: tex, color: "#ffffff" } : { color: col }), emissive: col, emissiveIntensity: 0.6, roughness: 0.9, metalness: 0 } }));
    if (!sun && !o.star && o.size >= 2) for (const ps of plateSpecs(o.name, { x, y: y + r, z }, r, { x: ox, y: 20, z: oz })) specs.push(ps);
    if (sun && !opts.bigSun) specs.push(orbit("glare",{x:ox,y:20,z:oz},{ ...far, feetPosition: { x, y: cy - r * 1.7, z }, pivot: "center", primitive: { kind: "sphere", radius: r * 1.7, widthSegments: 24, heightSegments: 16 }, material: { color: "#ffd890", emissive: "#ffb040", emissiveIntensity: 1.6, transparent: true, opacity: 0.16, depthWrite: false } })); // the glare
    if (o.name === "saturn" && !o.star) specs.push({ ...far, feetPosition: { x, y: cy, z }, pivot: "center", rotation: ringAxis({ x, y: cy, z }, { x: ox, y:20, z:oz }), primitive: { kind: "ring", innerRadius: r * 1.25, outerRadius: r * 2.2, thetaSegments: 96 }, material: { texture: T.ring, color: "#ffffff", emissive: "#d8c49a", emissiveIntensity: 0.25, side: "double", transparent: true, roughness: 0.9 } });
    if (o.name === "earth" && o.size > 1) specs.push(orbit("moon",{x:ox,y:20,z:oz},{ ...far, feetPosition: { x: x + r * 2.6 * hz, y: cy + r * 0.43, z: z - r * 2.6 * hx }, pivot: "center", primitive: { kind: "sphere", radius: r * 0.27, widthSegments: 16, heightSegments: 12 }, material: { color: "#d8d6d0", emissive: "#8a8880", emissiveIntensity: 0.4, roughness: 1 } })); // the Moon beside it
    const w = o.star ? 900 : Math.min(2100, Math.max(r * 6, 1160)), dist = o.au >= 1 ? o.au.toFixed(1) + " AU" : Math.round(o.au * 149.6) + " M KM"; // the chart label: name and the true distance from here
    // Offset down along the tangent to the sky, not vertically into the planet at high elevation.
    const pad = r * (sun && !opts.bigSun ? 1.78 : o.name === "saturn" && !o.star ? 1.6 : 1.04) + w*.115;
    specs.push({ ...far, tags: ["skylabel"], feetPosition: { x:x+hx*Math.sin(e)*pad, y:cy-Math.cos(e)*pad, z:z+hz*Math.sin(e)*pad }, vector: `<svg viewBox='0 0 300 44' width='${Math.round(w)}m' billboard='full'><text x='150' y='22' text-anchor='middle' font-family='display' font-size='22' fill='${sun ? "#ffe0a0" : o.name === "earth" ? "#8fcfff" : col}' opacity='0.85'>${o.name.toUpperCase()}</text><text x='150' y='40' text-anchor='middle' font-family='sans-serif' font-size='12' fill='#9fb4c8' opacity='0.8'>${dist}</text></svg>` }); }
  return specs;
}
// THE GATE at halo scale: a flat band GR across, lit inner ribbon, amber rim walls, anchor blocks. (dx, dz) is its axis.
export function gateSpecs(gx, gy, gz, dx, dz, GR) {
  const far = { visibleRange: { min: 0, max: 100000 }, castShadow: false, tags: ["skygate"] }, yaw = Math.atan2(dx, dz) / RAD, k = GR / 2600, S = [];
  S.push({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90 }, primitive: { kind: "cylinder", radiusTop: GR + 60 * k, radiusBottom: GR + 60 * k, height: 420 * k, radialSegments: 160, openEnded: true }, material: { color: "#2c313b", metalness: 0.9, roughness: 0.35, emissive: "#1a2a3a", emissiveIntensity: 0.3, side: "double" } });
  S.push({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw, pitch: 90 }, primitive: { kind: "cylinder", radiusTop: GR, radiusBottom: GR, height: 360 * k, radialSegments: 160, openEnded: true }, material: { color: "#9fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.1, roughness: 0.6, side: "back" } });
  for (const sgn of [-1, 1]) S.push({ ...far, feetPosition: { x: gx + dx * sgn * 215 * k, y: gy, z: gz + dz * sgn * 215 * k }, pivot: "center", rotation: { yaw }, primitive: { kind: "torus", radius: GR + 40 * k, tube: 34 * k, radialSegments: 8, tubularSegments: 160 }, material: { color: "#22262e", metalness: 0.9, roughness: 0.3, emissive: "#ffb030", emissiveIntensity: 0.7 } });
  S.push({ ...far, feetPosition: { x: gx, y: gy, z: gz }, pivot: "center", rotation: { yaw }, primitive: { kind: "circle", radius: GR - 20 * k, segments: 160 }, material: { color: "#7fe8ff", emissive: "#2ad8ff", emissiveIntensity: 1.2, transparent: true, opacity: 0.12, side: "double" } });
  for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.283, ox = Math.cos(a) * GR, oy = Math.sin(a) * GR; S.push({ ...far, feetPosition: { x: gx + ox * dz, y: gy + oy, z: gz - ox * dx }, pivot: "center", rotation: { yaw, roll: a / RAD }, primitive: { kind: "box", width: 160 * k, height: 300 * k, depth: 520 * k }, material: { color: "#22262e", metalness: 0.8, roughness: 0.4, emissive: "#ffb030", emissiveIntensity: q % 2 ? 0 : 1.2 } }); }
  return S;
}
export const gateScale = (k) => SKY.gate.radius / (1 + SKY.gate.shrink * Math.max(0, k));
export { SKY };
// THE PLAYED-UP ANOMALIES (creator lock-in 2026-12-09: "any weird alien structures are then played up and made more visible"): each plate is a redrawn probe photo,
// unwrapped to a polar cap and laid on the globe as a curved decal, turned to face the stage. C = the globe's centre, R its radius, V = where the pilots stand.
export function plateSpecs(name, C, R, V, close = false) {
  const giant = close && SKY.giants[name];
  const out = [];
  for (const P of SKY.plates?.[name]?.slice(0,1) ?? []) { if (!P.tex) continue;
    const {a,e} = axis(C,V,P), py = Math.sin(e), px = Math.sin(a)*Math.cos(e), pz = Math.cos(a)*Math.cos(e);
    const Rc = R * 1.004, w = 1 + py, ql = Math.hypot(pz, -px, w) || 1;
    out.push(orbit('plate',V,{ visibleRange: { min: 0, max: 100000 }, castShadow: false, tags: ["skyplate"], state: { plate: P.id, keys: P.keys }, feetPosition: { x: C.x, y: C.y - Rc, z: C.z }, pivot: "center", rotation: { x: pz / ql, y: 0, z: -px / ql, w: w / ql },
      primitive: { kind: "sphere", radius: Rc, widthSegments: 64, heightSegments: 48 }, material: { ...(giant ? { kind:'scripted', script:'scripts/mat-orbital-weather.js', params: { map:P.tex, spin:giant.spin, radial:180/P.cap } } : { texture:P.tex }), color: "#ffffff", emissive: P.glow ?? "#806040", emissiveIntensity: 0.22, transparent: true, roughness: 0.9, metalness: 0, depthWrite: false } })); }
  if (giant) {
    const tilt = giant.up == null ? SKY.plates[name][0] : giant;
    const city = name === 'saturn' && R === 360;
    out.push({ ...skyRing, state:{ planet:name }, feetPosition:C, rotation:ringAxis(C,V,tilt),
      primitive:{ kind:'ring', innerRadius:city ? 445 : giant.inside*R, outerRadius:city ? 700 : giant.outside*R, thetaSegments:160 },
      material:{ texture:giant.map, color:'#ffffff', side:'double', transparent:true, depthWrite:false, roughness:.93,
        ...(name === 'saturn' ? {emissive:'#d8c49a',emissiveIntensity:.12} : {unlit:true}) } });
  }
  return out;
}
const skyRing = { visibleRange:{min:0,max:100000}, castShadow:false, tags:['planet-rings'] };
// Rotate the ring's +Z normal to the selected pole. Uranus and Saturn share the cap axis.
export function ringAxis(C,V,pole=SKY.plates.saturn[0]) {
  const {a,e} = axis(C,V,pole);
  const x = -Math.sin(e), y = Math.sin(a)*Math.cos(e), w = 1+Math.cos(a)*Math.cos(e), f = Math.hypot(x,y,w);
  return f < 1e-7 ? { yaw:180 } : { x:x/f,y:y/f,z:0,w:w/f };
}

function axis(C,V,pole) {
  const a = Math.atan2(V.x-C.x,V.z-C.z) + (pole.side ?? 0)*RAD;
  const e = Math.atan2(V.y-C.y,Math.hypot(V.x-C.x,V.z-C.z)) + pole.up*RAD;
  return {a,e};
}
// Latitude stripes run around the sphere's local Y. Tip that same pole onto the ring normal.
// Yaw around the planet last in local space: the original small spots stay on its hidden side.
export function globeAxis(name,C,V,yaw) {
  const giant=SKY.giants[name];
  if (!giant) return {yaw,roll:name==='earth'?23:0};
  const {a,e}=axis(C,V,giant.up==null?SKY.plates[name][0]:giant);
  const half=(Math.PI/2-e)*.5, roll=(giant.meridian==null?yaw:giant.meridian+(yaw-180)*.07)*RAD*.5;
  const c=Math.cos(half),s=Math.sin(half);
  return {x:s*Math.cos(a*.5-roll),y:c*Math.sin(a*.5+roll),z:-s*Math.sin(a*.5-roll),w:c*Math.cos(a*.5+roll)};
}

// Shared chart data; the geometry, never the referee, selects the image.
export function orbit(name,V,spec){
 const {radius:r,widthSegments:w,heightSegments:h}=spec.primitive,{x,y,z}=spec.feetPosition;
 const {texture:map,repeat,...material}=spec.material;
 if((map || name==='moon') && name!=='plate'){ material.kind='scripted';material.script='scripts/ship-ink.js'; }
 // No explicit center pivot on the upper-air Earth. Preserve its original
 // rotation around the feet on the full sphere and center the Low view on it.
 let dx=0,dy=0,dz=0;
 if(!spec.pivot && spec.rotation?.roll){
   const a=spec.rotation.yaw*RAD,b=spec.rotation.roll*RAD;
   dx=-r*Math.sin(b)*Math.cos(a);dy=r*(Math.cos(b)-1);dz=r*Math.sin(b)*Math.sin(a);
 }
 spec.material=material;
 spec.primitive={kind:'scripted',script:'scripts/orbit-disc.js',params:{r,w,h,name,map:map||null,repeat:repeat||null,rot:spec.rotation||{},eye:[V.x-x-dx,V.y-y-r-dy,V.z-z-dz]}};
 return spec;
}
