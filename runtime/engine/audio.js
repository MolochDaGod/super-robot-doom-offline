// Super Robot DOOM · offline runtime: sound. The creator's own clips and songs play from the bundled files;
// Spawn library sounds are synthesized stand-ins (standins.js). Spatial one-shots, object audio (the radio), buses.
// Original code for this port.
import * as THREE from "three";
import { cdnUrl } from "./assets.js";
import { isLibrary, synthSound, synthMusic } from "./standins.js";
import { report } from "./core.js";

export class Audio {
  constructor(engine) {
    this.engine = engine;
    this.ctx = null;
    this.buffers = new Map();
    this.durations = new Map();
    this.ids = new Map();
    this.objAudio = new Map(); // ent -> { src, gain, clip }
    this.voices = 0;
  }
  start() {
    if (this.ctx) { this.ctx.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C({ latencyHint: "interactive" });
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.connect(this.master);
    this.music = this.ctx.createGain(); this.music.connect(this.master);
    this.applyVolumes();
  }
  applyVolumes() {
    if (!this.ctx) return;
    const s = this.engine.settings || {};
    this.master.gain.value = s.master ?? 0.9;
    this.sfx.gain.value = s.sfx ?? 0.8;
    this.music.gain.value = s.music ?? 0.7;
  }
  buffer(name) {
    const key = String(name || "");
    let p = this.buffers.get(key);
    if (p) return p;
    if (!this.ctx) return Promise.resolve(null);
    const n = key.replace(/^\/+/, "").replace(/^cdn\//, "");
    if (isLibrary(key)) {
      if (/^music-|ambient|ambience/.test(n.replace(/^.*\//, ""))) {
        const m = synthMusic(n), b = this.ctx.createBuffer(2, m.left.length, m.rate);
        b.copyToChannel(m.left, 0); b.copyToChannel(m.right, 1);
        p = Promise.resolve(b);
      } else {
        const s = synthSound(n), b = this.ctx.createBuffer(1, s.data.length, s.rate);
        b.copyToChannel(s.data, 0);
        p = Promise.resolve(b);
      }
    } else {
      const url = cdnUrl(key);
      p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((ab) => this.ctx.decodeAudioData(ab)).then((b) => { this.durations.set(key, b.duration); return b; }).catch((e) => { report(`sound ${key}: ${e.message}`); return null; });
    }
    this.buffers.set(key, p);
    return p;
  }
  // a one-shot: playSound { clip, position, volume, pitch, maxDistance, refDistance, loop, soundId }
  play(p, from) {
    if (!this.ctx || !p) return;
    const clip = p.clip || p.sound || p.src; if (!clip) return;
    if (this.voices > 48 && !p.loop) return;
    const at = performance.now();
    this.buffer(clip).then((buf) => {
      if (!buf || performance.now() - at > 600) return; // a sound that missed its moment stays quiet
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = Math.max(0.25, Math.min(4, p.pitch ?? 1));
      src.loop = !!p.loop;
      const g = this.ctx.createGain(); g.gain.value = Math.max(0, Math.min(2, p.volume ?? p.gain ?? 1));
      let tail = g;
      if (p.position && p.spatial !== false) {
        const pn = this.ctx.createPanner();
        pn.panningModel = "equalpower"; pn.distanceModel = "inverse";
        pn.refDistance = p.refDistance ?? 6; pn.maxDistance = p.maxDistance ?? 120; pn.rolloffFactor = p.rolloffFactor ?? 1;
        pn.positionX.value = p.position.x ?? 0; pn.positionY.value = p.position.y ?? 0; pn.positionZ.value = p.position.z ?? 0;
        g.connect(pn); tail = pn;
        // past its reach it is not played at all
        const lp = this.listenerPos; if (lp && p.maxDistance) { const d = Math.hypot(lp.x - p.position.x, lp.y - (p.position.y ?? 0), lp.z - p.position.z); if (d > p.maxDistance * 1.2) return; }
      }
      tail.connect(p.bus === "Music" ? this.music : this.sfx);
      src.connect(g);
      this.voices++;
      src.onended = () => { this.voices--; if (p.soundId) this.ids.delete(p.soundId); };
      src.start();
      if (p.soundId) { this.stop(p.soundId); this.ids.set(p.soundId, src); }
    });
  }
  stop(id) { const s = this.ids.get(id); if (s) { try { s.stop(); } catch {} this.ids.delete(id); } }
  // an object's audio prop (the radio rides the player): { clip, loop, gain, time, bus, spatial }
  entityAudio(ent) {
    const spec = ent.props.audio;
    const cur = this.objAudio.get(ent);
    if (!spec || !spec.clip || spec.paused) { if (cur) { this.fade(cur); this.objAudio.delete(ent); } return; }
    if (!this.ctx) return;
    if (cur && cur.clip === spec.clip && (spec.time == null || spec.time === cur.time)) { cur.gain.gain.setTargetAtTime(Math.max(0, spec.gain ?? 1), this.ctx.currentTime, 0.05); if (cur.src) cur.src.loop = !!spec.loop; return; }
    if (cur) { this.fade(cur); this.objAudio.delete(ent); }
    const rec = { clip: spec.clip, time: spec.time, gain: this.ctx.createGain(), src: null };
    rec.gain.gain.value = Math.max(0, spec.gain ?? 1);
    rec.gain.connect(spec.bus === "Music" || spec.spatial === false ? this.music : this.sfx);
    this.objAudio.set(ent, rec);
    this.buffer(spec.clip).then((buf) => {
      if (!buf || this.objAudio.get(ent) !== rec) return;
      const src = this.ctx.createBufferSource(); src.buffer = buf; src.loop = !!spec.loop;
      src.connect(rec.gain); src.start(0, Math.max(0, Math.min(buf.duration - 0.05, spec.time ?? 0)));
      rec.src = src;
      src.onended = () => { if (this.objAudio.get(ent) === rec && !src.loop) { this.engine.hook?.(ent, "onSoundEnd", { clip: spec.clip }); } };
    });
  }
  fade(rec) { try { rec.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); const s = rec.src; setTimeout(() => { try { s?.stop(); } catch {} rec.gain.disconnect(); }, 400); } catch {} }
  setMusic() {}
  setAmbience() {}
  get api() { return {}; }
  // each frame: the ear follows the eye
  frame(camera) {
    if (!this.ctx) return;
    const L = this.ctx.listener;
    camera.getWorldPosition(_p); camera.getWorldDirection(_d); _u.set(0, 1, 0).applyQuaternion(camera.quaternion);
    this.listenerPos = { x: _p.x, y: _p.y, z: _p.z };
    if (L.positionX) { const t = this.ctx.currentTime; L.positionX.setValueAtTime(_p.x, t); L.positionY.setValueAtTime(_p.y, t); L.positionZ.setValueAtTime(_p.z, t); L.forwardX.setValueAtTime(_d.x, t); L.forwardY.setValueAtTime(_d.y, t); L.forwardZ.setValueAtTime(_d.z, t); L.upX.setValueAtTime(_u.x, t); L.upY.setValueAtTime(_u.y, t); L.upZ.setValueAtTime(_u.z, t); }
    else { L.setPosition(_p.x, _p.y, _p.z); L.setOrientation(_d.x, _d.y, _d.z, _u.x, _u.y, _u.z); }
  }
}
const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _u = new THREE.Vector3();
