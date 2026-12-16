// Assets for the offline runtime: every CDN name the tree uses resolves to a file this app carries (/cdn/...),
// served by the local server: the creator's own uploads, or an original / CC0 stand-in for a Spawn library name.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { isLibrary, textureCanvas } from "./standins.js";

export function cdnUrl(name) {
  if (!name) return null;
  let n = String(name).trim();
  if (/^(data:|blob:)/.test(n)) return n;
  if (/^https?:\/\//.test(n)) { const m = n.match(/\/cdn\/(.+)$/); return m ? "/cdn/" + m[1] : null; } // never the network
  n = n.replace(/^\/+/, "").replace(/^cdn\//, "");
  return "/cdn/" + n;
}

const texCache = new Map();
const imgCache = new Map();
const loaderImg = (url) => {
  let p = imgCache.get(url);
  if (!p) {
    p = new Promise((res, rej) => { const im = new Image(); im.decoding = "async"; im.onload = () => res(im); im.onerror = () => rej(new Error("image " + url)); im.src = url; });
    imgCache.set(url, p);
  }
  return p;
};
export function loadImage(name) { if (name && isLibrary(name)) return Promise.resolve(textureCanvas(name)); const url = cdnUrl(name); return url ? loaderImg(url) : Promise.reject(new Error("no image")); }

// a texture now, its pixels when they land (an image that never lands stays a transparent 1x1)
export function texture(name, opts = {}) {
  const url = cdnUrl(name);
  const key = url + "|" + (opts.pixel ? "p" : "l") + "|" + (opts.repeat ? "r" : "c") + "|" + (opts.data ? "d" : "c");
  let t = texCache.get(key);
  if (t) return t;
  t = new THREE.Texture();
  t.colorSpace = opts.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.image = blankImage();
  if (opts.pixel) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; }
  else { t.anisotropy = 4; }
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.userData.url = url;
  t.userData.ready = false;
  texCache.set(key, t);
  if (name && isLibrary(name)) { t.image = textureCanvas(name); t.userData.ready = true; t.needsUpdate = true; return t; } // an original stand-in
  if (url) loaderImg(url).then((im) => { t.image = im; t.userData.ready = true; t.needsUpdate = true; for (const f of t.userData.onReady ?? []) try { f(t); } catch {} }).catch(() => {});
  return t;
}
let blank = null;
function blankImage() { if (!blank) { blank = document.createElement("canvas"); blank.width = blank.height = 1; } return blank; }

// an array texture of several pictures (a sprite's directional views), resized to one size
const arrCache = new Map();
export function textureArray(names, opts = {}) {
  const urls = names.map(cdnUrl);
  const key = urls.join("|") + (opts.pixel ? "p" : "");
  let t = arrCache.get(key);
  if (t) return t;
  const W = 4, H = 4;
  const data = new Uint8Array(W * H * 4 * urls.length);
  t = new THREE.DataArrayTexture(data, W, H, urls.length);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = opts.pixel ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  arrCache.set(key, t);
  Promise.all(names.map((nm, i) => (nm && isLibrary(nm) ? Promise.resolve(textureCanvas(nm)) : urls[i] ? loaderImg(urls[i]).catch(() => null) : Promise.resolve(null)))).then((imgs) => {
    const ok = imgs.filter(Boolean);
    if (!ok.length) return;
    // one layer size for all views: the largest, capped
    let w = Math.max(...ok.map((i) => i.naturalWidth || i.width)), h = Math.max(...ok.map((i) => i.naturalHeight || i.height));
    const cap = 1024, s = Math.min(1, cap / Math.max(w, h)); w = Math.max(4, Math.round(w * s)); h = Math.max(4, Math.round(h * s));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d", { willReadFrequently: true });
    const buf = new Uint8Array(w * h * 4 * urls.length);
    imgs.forEach((im, i) => {
      g.clearRect(0, 0, w, h);
      if (im) { g.save(); g.translate(0, h); g.scale(1, -1); g.drawImage(im, 0, 0, w, h); g.restore(); }
      buf.set(g.getImageData(0, 0, w, h).data, i * w * h * 4);
    });
    // a GPU texture keeps the size it was made at, so the loaded views go into a new one and the shaders switch to it
    const nt = new THREE.DataArrayTexture(buf, w, h, urls.length);
    nt.colorSpace = t.colorSpace; nt.magFilter = t.magFilter; nt.minFilter = t.minFilter; nt.generateMipmaps = true; nt.needsUpdate = true;
    t.userData.replacement = nt;
    arrCache.set(key, nt);
    for (const f of t.userData.onReplace ?? []) { try { f(nt); } catch {} }
    t.userData.onReplace = null;
  });
  return t;
}

// GLB models (only original stand-ins ship for Spawn's library models)
const gltf = new GLTFLoader();
const modelCache = new Map();
export function loadModel(name) {
  const url = cdnUrl(name);
  let p = modelCache.get(url);
  if (!p) { p = gltf.loadAsync(url).catch((e) => { console.warn("[srd] model", url, e.message); return null; }); modelCache.set(url, p); }
  return p;
}

export function preload(refs) {
  for (const r of refs || []) {
    const u = cdnUrl(r); if (!u) continue;
    if (/\.(png|webp|jpe?g)$/i.test(u)) loaderImg(u).catch(() => {});
  }
}
