// RUN PASSWORDS (creator 2026-11-26, River City Ransom style): a run's report packed into letters and numbers.
// It does nothing outside the report: typed into RECORDS it rebuilds that run's after action report.
const A = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 signs, no 0/O/1/I
const RES = ["ABANDONED", "HEALED", "FALLEN", "LOST", "CLEARED", "SUN CLEAR", "ARREST CLEAR", "ARRESTED"], DIFF = ["easy", "normal", "hard", "ace", "extreme", "ace-easy", "ace-normal", "ace-hard", "xt-easy", "xt-normal", "xt-hard"];
const NUM = ["reached", "total", "kills", "shotsR", "hitsR", "shotsM", "hitsM", "dmg", "taken", "deaths", "retreats", "repairs", "caches", "contacts"];
const day0 = Date.UTC(2026, 0, 1) / 864e5;
const b36 = (s) => (s ? parseInt(String(s).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10), 36) || 0 : 0);
function put(out, n) { n = Math.max(0, Math.round(n || 0)); do { const d = n % 16; n = Math.floor(n / 16); out.push(d + (n > 0 ? 16 : 0)); } while (n > 0); }
export function encodeRun(r) {
  const v = [], dt = r.date ? Math.round(Date.parse(r.date + "T00:00:00Z") / 864e5 - day0) : 0;
  put(v, 1); put(v, b36(r.frame)); put(v, b36(r.mode)); put(v, Math.max(0, DIFF.indexOf(r.diff ?? "normal"))); put(v, Math.max(0, RES.indexOf(r.result))); put(v, Math.max(0, dt));
  for (const k of NUM) put(v, r[k]);
  let sum = 7; for (const x of v) sum = (sum * 31 + x) % 32; v.push(sum);
  const s = v.map((x, i) => A[(x + i * 13 + 5) % 32]).join(""); // the spaghetti: each sign shifts by its place
  return s.match(/.{1,4}/g).join("-");
}
export function decodeRun(code) {
  const s = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/0/g, "O").replace(/1/g, "I"); if (s.length < 8) return null;
  const v = []; for (let i = 0; i < s.length; i++) { const c = A.indexOf(s[i]); if (c < 0) return null; v.push(((c - i * 13 - 5) % 32 + 64) % 32); }
  const sum0 = v.pop(); let sum = 7; for (const x of v) sum = (sum * 31 + x) % 32; if (sum !== sum0) return null;
  let i = 0; const get = () => { let n = 0, m = 1, d; do { if (i >= v.length) throw 0; d = v[i++]; n += (d & 15) * m; m *= 16; } while (d & 16); return n; };
  try { if (get() !== 1) return null; const r = { frame: get().toString(36), mode: get(), diff: DIFF[get()] ?? "normal", result: RES[get()] ?? "?" };
    r.mode = r.mode ? r.mode.toString(36) : null; const dt = get(); r.date = dt ? new Date((dt + day0) * 864e5).toISOString().slice(0, 10) : "";
    for (const k of NUM) r[k] = get(); return r; } catch { return null; }
}

// STORY / CAMPAIGN PASSWORDS (creator 2026-11-27, "spaghetti code system for the flags"): the mech, the stage and every
// checkpoint flag packed into one code. Typed at the difficulty screen, it rebuilds the checkpoint CONTINUE reads.
// The creator expects to rework it when build-up enhancements land; bump SAVE_V when the layout changes.
import ARCY from "./data/arcade.yml";
const SAVE_V = 9; // 9: an open EXT table, hashed names: new abilities, unlocks and stats ride old codes with no new version (creator 2026-12-03: "room to expand new characters and some blank abilities")
// // 8: the brass names and titles already used, so a continued story never repeats one (Savi 2026-11-30, audit of "all the major gameplay flags")
// // 7: kills by enemy name, aces too (creator 2026-11-30: "hook up enemy names to that") // 6: the AAR tallies, caught executives, Arcade clears (creator 2026-11-30: "accurately record all the major gameplay flags and the aars")
const AAR_NUM = ["shotsR", "hitsR", "shotsM", "hitsM", "dmg", "taken", "deaths", "retreats", "repairs", "caches", "contacts", "rescued"];
const EXECS = (ARCY.warrant?.execs ?? []).map((x) => x.name);
import FOES from "./data/enemies.yml";
import RULES from "./data/rules.yml";
const KNOWN = new Map(); // every enemy name the game can print, keyed by a 24-bit hash: adding foes later never breaks an old code
const h24 = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h & 0xffffff; };
(function walk(o) { if (!o || typeof o !== "object") return; if (typeof o.name === "string" && !KNOWN.has(h24(o.name))) KNOWN.set(h24(o.name), o.name); for (const v of Object.values(o)) walk(v); })([FOES, ARCY]);
const TIERS = (RULES.aces?.tiers ?? []).map((t) => t.name);
function killRow(v, nm, n) { // known name: 1 + hash + ace tier; anything else spelled out
  let base = KNOWN.has(h24(nm)) ? nm : null, tier = 0; const m = !base && /^(.+?) ACE (.+)$/.exec(nm);
  if (m && TIERS.includes(m[1])) for (const c of ["THREAT " + m[2], m[2]]) if (KNOWN.has(h24(c))) { base = c; tier = TIERS.indexOf(m[1]) + 1; break; }
  if (base) { put(v, 1); put(v, h24(base)); put(v, tier); } else { put(v, 0); const s = String(nm).slice(0, 40); put(v, s.length); for (const ch of s) put(v, ch.charCodeAt(0)); }
  put(v, n);
}
function readKill(get) {
  let nm; if (get() === 1) { const base = KNOWN.get(get()) ?? "UNIT", tier = get(); nm = tier ? `${TIERS[tier - 1] ?? "?"} ACE ${base.replace(/^THREAT /, "")}` : base; }
  else { const L = get(); if (L > 40) throw 0; let s = ""; for (let k = 0; k < L; k++) s += String.fromCharCode(get()); nm = s; }
  return [nm, get()];
} // 5: HIT accuracy (creator 2026-11-28); // 4: pilot EVADE and skills (creator 2026-11-28); // 3: the SRW upgrade list (creator 2026-11-27); 2 still reads
export const PICK_KEYS = ["junk", "real", "gate:1", "gate:2", "gate:3", "djinn", "emp", "aura", "sun", "beetle", "mimi", "hiker", "solara", "gato"]; // gato appended last: every old code's index holds
const PLANETS = (ARCY.route ?? []).map((r) => r.planet);
const BOONS = Object.keys(ARCY.boons ?? {});
const RACES = (ARCY.contact?.races ?? []).map((r) => r.id);
const CAPS = ARCY.story?.capital?.planets ?? [];
const LV3 = ["arm", "mob", "mel", "rng", "skl", "def"], LV4 = ["eva", "guts", "attk", "block"], LV5 = ["hit"];
const BRN = ARCY.warrant?.brass?.names ?? [], BRT = ARCY.warrant?.brass?.titles ?? [];
function strRow(v, x, list) { const i = list.indexOf(x); put(v, i + 1); if (i < 0) { const t = String(x).slice(0, 40); put(v, t.length); for (const ch of t) put(v, ch.charCodeAt(0)); } }
function readStr(get, list) { const i = get(); if (i) return list[i - 1] ?? "?"; const L = get(); if (L > 40) throw 0; let t = ""; for (let k = 0; k < L; k++) t += String.fromCharCode(get()); return t; }
// EXT names the decoder can spell: every training stat and every frame's abilities/weapons in the data; anything newer keeps its hash
import FRAMES from "./data/frames.yml";
import UNLD from "./data/unlocks.yml";
const UNLK = Object.keys(UNLD.locked ?? {});
const EXTN = new Map([[0, ""]]); EXTN.delete(0); for (const k of ["time:m", "time:s", ...UNLK.map((u) => "unl:" + u)]) EXTN.set(h24(k), k); for (const k of Object.keys(ARCY.story?.train ?? {})) EXTN.set(h24("lv:" + k), "lv:" + k);
(function walk(o, d) { if (!o || typeof o !== "object" || d > 6) return; for (const [k, v] of Object.entries(o)) { if (typeof k === "string" && !EXTN.has(h24(k))) EXTN.set(h24(k), k); if (typeof v?.name === "string" && !EXTN.has(h24(v.name))) EXTN.set(h24(v.name), v.name); walk(v, d + 1); } })(FRAMES, 0);
export const frameKey = (s) => (s?.frame === "gate" ? `gate:${s.mode ?? 1}` : s?.frame ?? null);
const raceIx = (v) => { let i = RACES.indexOf(v); if (i < 0) i = (ARCY.contact?.races ?? []).findIndex((r) => r.name === v); return i; };
export function encodeSave(sv) {
  const v = [], F = sv.flags ?? {}, V = F.voy, lv = sv.lv ?? {};
  put(v, SAVE_V); put(v, PICK_KEYS.indexOf(sv.frame) + 1); put(v, sv.idx); put(v, Math.max(0, DIFF.indexOf(sv.diff ?? "normal")));
  put(v, (sv.cmd ? 1 : 0) | (sv.story ? 2 : 0) | (V ? 4 : 0) | (sv.ng ? 8 : 0) | (sv.sun ? 16 : 0) | (F.arrest ? 32 : 0)); // 16: the SUN clear (creator 2026-12-01): its own ending and the Arrest; old codes never set it // 8: NEW GAME+, printed by an Arcade clear (creator 2026-11-28)
  if (V) { put(v, Math.max(0, PLANETS.indexOf(V.planet))); for (const k of ["days", "day", "rollsLeft", "rollInDay", "totalDay"]) put(v, V[k]); put(v, V.seg == null ? 0 : V.seg + 1); }
  const met = (F.met ?? []).map(raceIx).filter((i) => i >= 0); put(v, met.length); for (const i of met) put(v, i);
  const bn = (F.boons ?? []).filter((b) => BOONS.includes(b.key)); put(v, bn.length); for (const b of bn) { put(v, BOONS.indexOf(b.key)); put(v, raceIx(b.race) + 1); put(v, b.left); }
  put(v, F.ambush ? raceIx(F.ambush) + 1 : 0);
  put(v, sv.res == null ? 0 : Math.round(sv.res) + 1);
  let cap = 0; CAPS.forEach((p, i) => { if (F.cap?.[p]) cap |= 1 << i; }); put(v, cap);
  put(v, lv.hp); put(v, lv.en); put(v, lv.atk); put(v, sv.pp); for (const k of LV3) put(v, lv[k]); for (const k of LV4) put(v, lv[k]); for (const k of LV5) put(v, lv[k]);
  const aar = sv.aar ?? {}; for (const k of AAR_NUM) put(v, aar[k]); put(v, Object.values(aar.kills ?? {}).reduce((a, b) => a + (b || 0), 0));
  let ex = 0; EXECS.forEach((n, i) => { if ((sv.execs ?? []).includes(n)) ex |= 1 << i; }); put(v, ex); put(v, sv.clears);
  const kl = Object.entries(aar.kills ?? {}).filter(([, n]) => n > 0).slice(0, 60); put(v, kl.length); for (const [nm, n] of kl) killRow(v, nm, n);
  put(v, sv.ngRuns); // NEW GAME+ runs started (creator 2026-11-30)
  const B = sv.brass ?? {}, nmL = (B.names ?? []).slice(-40); put(v, nmL.length); for (const n of nmL) strRow(v, n, BRN);
  const tp = Object.entries(B.titles ?? {}).filter(([pl, a]) => PLANETS.includes(pl) && a?.length); put(v, tp.length); for (const [pl, a] of tp) { put(v, PLANETS.indexOf(pl)); const t = a.slice(-20); put(v, t.length); for (const x of t) strRow(v, x, BRT); }
  const ext = { ...(sv.ext ?? {}) }; for (const [k, on] of Object.entries(sv.unl ?? {})) if (on && UNLK.includes(k)) ext["unl:" + k] = 1; /* unlocked mechs ride the EXT table (creator 2026-12-04: GatoRobo's unlock carries) */ if (sv.time > 0) { ext["time:m"] = Math.floor(sv.time / 60); ext["time:s"] = Math.round(sv.time % 60) || undefined; } for (const [k, n] of Object.entries(lv)) if (![...LV3, ...LV4, ...LV5, "hp", "en", "atk"].includes(k) && n) ext["lv:" + k] = n; // any training stat added later rides here
  const xe = Object.entries(ext).filter(([, n]) => Number.isFinite(+n) && +n > 0).slice(0, 64); put(v, xe.length); for (const [k, n] of xe) { put(v, /^#[0-9a-f]{6}$/.test(k) ? parseInt(k.slice(1), 16) : h24(k)); put(v, n); }
  // Finale export is also a handoff to Metro. Keep its v9 wire format.
  return printSave(sv.ng && !(sv.idx > 0 || V) ? v : shorter(v));
}
function printSave(v) {
  if (v[0] === 10) { const crc = seal(v); v.push(crc & 31, crc >> 5); }
  else { let sum = 11; for (const x of v) sum = (sum * 29 + x) % 32; v.push(sum); }
  const s = v.map((x, i) => A[(x + i * 7 + 19 + (i % 3) * 5) % 32]).join(""); // the spaghetti: each sign shifts by its place, a different twist from the report codes
  return s.match(/.{1,4}/g).join("-");
}
function unpack(code) {
  const s = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/0/g, "O").replace(/1/g, "I"); if (s.length < 10) return null;
  const v = []; for (let i = 0; i < s.length; i++) { const c = A.indexOf(s[i]); if (c < 0) return null; v.push(((c - i * 7 - 19 - (i % 3) * 5) % 32 + 128) % 32); }
  if (v[0] === 10) {
    const crc = (v.pop() << 5) | v.pop();
    if (crc !== seal(v)) return null;
    try { return convert(v, false); } catch { return null; }
  }
  const sum0 = v.pop(); let sum = 11; for (const x of v) sum = (sum * 29 + x) % 32; if (sum !== sum0) return null;
  return v;
}
// Shorten an already-saved v9 checkpoint for display/copy only. Never rewrite a slot.
const displayCache = new Map();
export function displaySave(code) {
  if (!code || code[0] !== A[(9 + 19) % 32]) return code;
  if (displayCache.has(code)) return displayCache.get(code);
  const raw = unpack(code);
  if (!raw || raw[0] !== 9) return code;
  const compact = shorter(raw);
  const result = compact === raw ? code : printSave(compact);
  if (displayCache.size >= 12) displayCache.clear();
  displayCache.set(code, result);
  return result;
}
export function decodeSave(code) {
  const v = unpack(code); if (!v) return null;
  let i = 0; const get = () => { let n = 0, m = 1, d; do { if (i >= v.length) throw 0; d = v[i++]; n += (d & 15) * m; m *= 16; } while (d & 16); return n; };
  try {
    const ver = get(); if (ver !== SAVE_V && ver !== 8 && ver !== 7 && ver !== 2 && ver !== 3 && ver !== 4 && ver !== 5 && ver !== 6) return null;
    const fr = get(), sv = { frame: fr ? PICK_KEYS[fr - 1] ?? null : null, idx: get(), diff: DIFF[get()] ?? "normal" }, bits = get(), F = {};
    sv.cmd = !!(bits & 1); sv.story = !!(bits & 2); sv.ng = !!(bits & 8); sv.sun = !!(bits & 16); if (bits & 32) F.arrest = true;
    if (bits & 4) { const V = { planet: PLANETS[get()] ?? PLANETS[0] }; for (const k of ["days", "day", "rollsLeft", "rollInDay", "totalDay"]) V[k] = get(); const sg = get(); if (sg) V.seg = sg - 1; F.voy = V; }
    const nm = get(); if (nm > 40) return null; const met = []; for (let k = 0; k < nm; k++) { const r = RACES[get()]; if (r) met.push(r); } F.met = met.length ? met : null;
    const nb = get(); if (nb > 20) return null; const bn = []; for (let k = 0; k < nb; k++) { const key = BOONS[get()], ri = get(), left = get(); const R = (ARCY.contact?.races ?? [])[ri - 1]; if (key) bn.push({ key, race: R?.name ?? "?", left }); } F.boons = bn.length ? bn : null;
    const am = get(); F.ambush = am ? RACES[am - 1] ?? null : null;
    const res = get(); sv.res = res ? res - 1 : undefined;
    const cap = get(); const C = {}; CAPS.forEach((p, k) => { if (cap & (1 << k)) C[p] = true; }); F.cap = Object.keys(C).length ? C : null;
    sv.lv = { hp: get(), en: get(), atk: get() }; sv.pp = get(); if (ver >= 3) for (const k of LV3) sv.lv[k] = get(); if (ver >= 4) for (const k of LV4) sv.lv[k] = get(); if (ver >= 5) for (const k of LV5) sv.lv[k] = get();
    if (ver >= 6) { const aar = {}; for (const k of AAR_NUM) aar[k] = get(); const kt = get(); aar.kills = kt ? { "EARLIER STAGES": kt } : {}; sv.aar = aar; const ex = get(); sv.execs = EXECS.filter((_, k) => ex & (1 << k)); sv.clears = get();
      if (ver >= 7) { const nk = get(); if (nk > 60) return null; const K = {}; for (let k = 0; k < nk; k++) { const [nm, n] = readKill(get); K[nm] = (K[nm] ?? 0) + n; } sv.aar.kills = K; sv.ngRuns = ver === 7 && i === v.length ? 0 : get(); /* first v7 had no replay counter */ }
      if (ver >= 8) { const nn = get(); if (nn > 40) return null; const names = []; for (let k = 0; k < nn; k++) names.push(readStr(get, BRN)); const np = get(); if (np > 20) return null; const titles = {}; for (let k = 0; k < np; k++) { const pl = PLANETS[get()] ?? "?", nt = get(); if (nt > 20) return null; const a = []; for (let j = 0; j < nt; j++) a.push(readStr(get, BRT)); titles[pl] = a; } sv.brass = { names, titles }; } }
    if (ver >= 9) { const nx = get(); if (nx > 64) return null; const ext = {}; for (let k = 0; k < nx; k++) { const h = get(), n = get(), nm = EXTN.get(h) ?? "#" + h.toString(16).padStart(6, "0"); if (nm.startsWith("lv:")) (sv.lv ??= {})[nm.slice(3)] = n; else if (nm.startsWith("unl:")) (sv.unl ??= {})[nm.slice(4)] = true; else ext[nm] = n; } const tm = (ext["time:m"] ?? 0) * 60 + (ext["time:s"] ?? 0); if (tm > 0) sv.time = tm; delete ext["time:m"]; delete ext["time:s"]; sv.ext = ext; } // the run clock rides the EXT table (minutes + seconds). an unknown name stays as its hash and rides the next code untouched
    if (i !== v.length) return null;
    sv.flags = F; return clampSave(sv);
  } catch { return null; }
}

// ANY CODE, ANYONE (creator 2026-12-03: "the password should work for anybody to achieve nearly any state in the game ... but hopefully be unable to exceed maximum parameters of the mechs and story flags"):
// a code is never tied to who printed it; whatever it says is held inside the game's own ceilings before it lands.
const ST = ARCY.story ?? {}, TR = ST.train ?? {}, CL = (n, hi) => Math.max(0, Math.min(hi, Math.round(Number(n) || 0)));
export function clampSave(sv) {
  if (sv.lv) for (const k of Object.keys(sv.lv)) { const t = TR[k]; sv.lv[k] = CL(sv.lv[k], !t ? 0 : t.skill ? 1 : t.tab === "mech" ? (ST.mechMaxLv ?? 20) : (ST.maxLv ?? 10)); }
  sv.idx = CL(sv.idx, 199); sv.pp = CL(sv.pp, 9999); if (sv.res != null) sv.res = CL(sv.res, 999999);
  if (sv.clears != null) sv.clears = CL(sv.clears, 99); if (sv.ngRuns != null) sv.ngRuns = CL(sv.ngRuns, 99);
  const V = sv.flags?.voy; if (V) for (const k of ["days", "day", "rollsLeft", "rollInDay", "totalDay", "seg"]) if (V[k] != null) V[k] = CL(V[k], 999);
  for (const b of sv.flags?.boons ?? []) b.left = CL(b.left, 99);
  if (sv.aar) for (const [k, n] of Object.entries(sv.aar)) if (typeof n === "number") sv.aar[k] = CL(n, 9999999);
  if (sv.ext) for (const k of Object.keys(sv.ext)) sv.ext[k] = CL(sv.ext[k], 9999);
  return sv;
}

// V10 is a lossless envelope around the V9 fields. Keep these indices frozen:
// the frozen roster of named enemies on 2026-12-15, then literal 24-bit hashes for all others.
const UNIT_IDS = [
  14334568,9968329,13853011,15674738,16197720,10648860,8113411,15685326,4140600,14191395,16019028,7924042,
  3488060,16443919,6015637,7115625,11183498,15105046,16604018,3950807,1337102,5664345,11707831,10377445,
  5169024,5339801,8959286,3079830,12720269,537643,12456220,16654934,10848946,13199917,10480718,14905489,
  5102852,6021305,12280427,2891903,7779586,14640401,3119974,963288,8292014,4747649,4091072,5762990,
  11791473,15686043,10751265,2484101,472261,11913584,5881703,7841896,2743570,13815236,14907915,11901089,
  14384665,2737442,5977176,9696178,952084,11670515,908478,15878257,12305725,5392869,6417281,9824499,
  13686407,12020240,6927017,7747851,13568289,2588009,8676973,11127276,14608964,12203341,13870453,2597185,
  6053455,11669788,3184093,10011085,7314468,11979190,12629683,4437203,7460378,11222970,2029011,239760,
  5898792,14138328,2643012,2122146,2003361,6683098,12070237,2082681,7663953,14750020,2659963,4567278,
  15964730,5298585,6724981,9051271,13273021,4311095,7072875,2166937,5016401,11155121,2096038,11254233,
  8600125,7764248,15959855,16376367,14303246,11441028,14584812,9641420,6903715,7962407,11589824,16746333,
  6992728,14315028,12189396,3923440,11328923,8688920,14576564,8278020,15038564,3994390,8123697,14078791,
  12712074,9137088,15238379,7407735,16072809,8419387,12557879,3948425,11508591,11627853,3540172,16345314,
  14496475,11516334,3513491,2282219,8460380,5800011,13627565,11924058,16112938,16303630,7163849,3872206,
  3677339,13485986,8937658,8526521,5390501,9936133,12416661,14767202,15134811,1234510,778040,7385243,
  12410505,8126838,11318910,156084,930518,7795582,2641957,16759149,1226933,15382777,6642909,1511988,
  7634902,10855862,713125,13432730,13222724,12110393,15261218,7627161,13146013,2599830,4859017,10812900,
  16164087,2951954,4785908,12152370,4025239,4572568,5672526,5201692,12673883,996278,14748002,10465450,
  8702936,5251947,3320625,8843783,13176491,7260213,10447673,12076396,8235748,4167605,10916487,5250224,
  787136,11064359,6235648,915176,12774175,5333869,12154385,14431398,4026784,12183539,13444270,16508717,
  7133806,14598663,442853,167483,14667155,16556401,5450607,2881504,7342632,9131640,14948585,
];
const EXTRA_IDS = ['time:m','time:s','unl:beetle','unl:aura','unl:sun','unl:gato'].map(h24);
const SPELL = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ-\'./';
// CRC-10 over the version and every 5-bit symbol, including tail padding.
function seal(v) {
  let c = 0;
  for (const d of v) {
    c ^= d << 5;
    for (let i = 0; i < 5; ++i) c = ((c << 1) ^ ((c & 512) ? 0x233 : 0)) & 1023;
  }
  return c;
}
function convert(src, writing) {
  let pos = 1, buf = 0, bits = 0;
  const out = [writing ? 10 : 9];
  // In one direction we read the v9 numbers. In the other we rebuild those exact
  // numbers for the existing decoder. No second interpretation of game state.
  function take() {
    if (!writing) return 0;
    let n = 0;
    for (let m = 1; m <= 2 ** 52; m *= 16) {
      if (pos >= src.length) throw 0;
      const d = src[pos++]; n += (d & 15) * m;
      if (!(d & 16)) { if (!Number.isSafeInteger(n)) throw 0; return n; }
    }
    throw 0;
  }
  function fixed(n, w) {
    if (writing) {
      if (!(n >= 0 && n < 2 ** w)) throw 0;
      buf |= n << bits; bits += w;
      while (bits >= 5) { out.push(buf & 31); buf >>>= 5; bits -= 5; }
      return n;
    }
    while (bits < w) {
      if (pos >= src.length) throw 0;
      buf |= src[pos++] << bits; bits += 5;
    }
    const r = buf & ((1 << w) - 1); buf >>>= w; bits -= w; return r;
  }
  // Unsigned integers in variable-width groups. Zero stats cost one bit.
  function uint(n, width = 4) {
    let r = 0, m = 1;
    const base = 1 << width;
    do {
      r += fixed(n % base, width) * m;
      n = Math.floor(n / base); m *= base;
      if (!fixed(n ? 1 : 0, 1)) { if (!Number.isSafeInteger(r)) throw 0; return r; }
    } while (m <= 2 ** 52);
    throw 0;
  }
  function field(fn) { const r = fn(take()); if (!writing) put(out, r); return r; }
  const num = () => field(n => uint(n));
  const small = () => field(n => fixed(n ? 1 : 0, 1) ? 1 + uint(n - 1, 3) : 0);
  const stat = () => field(n => fixed(n ? 1 : 0, 1) ? 1 + uint(n - 1, 6) : 0);
  const each = (count, max, fn) => { if (count > max) throw 0; for (let i = 0; i < count; ++i) fn(); };
  function ref(ids, w) {
    field(n => {
      const id = fixed(writing ? ids.indexOf(n) + 1 : 0, w);
      if (id > ids.length) throw 0;
      return id ? ids[id - 1] : fixed(n, 24);
    });
  }
  function spelling() {
    each(field(n => fixed(n, 6)), 40, () => field(n => {
      const id = fixed(writing ? SPELL.indexOf(String.fromCharCode(n)) + 1 : 0, 5);
      return id ? SPELL.charCodeAt(id - 1) : fixed(n, 16);
    }));
  }
  const brass = () => { if (!num()) spelling(); };
  field(n => fixed(n, 4)); num(); field(n => fixed(n, 4)); // frame, stage, difficulty
  const flags = field(n => fixed(n, 6));
  if (flags & 4) each(7, 7, num);
  each(small(), 40, num); each(small(), 20, () => { num(); num(); num(); });
  small(); stat(); small(); // ambush, resources, capitals
  each(15, 15, small); // upgrades including PP
  each(13, 13, stat); // report and kill total
  small(); small(); // executives, clears
  each(small(), 60, () => {
    if (field(n => fixed(n, 1))) { ref(UNIT_IDS, 8); small(); } else spelling();
    field(n => uint(writing ? n - 1 : 0, 2) + 1); // positive kill count
  });
  small(); // ng runs
  each(small(), 40, brass);
  each(small(), 20, () => { num(); each(small(), 20, brass); });
  each(small(), 64, () => { ref(EXTRA_IDS, 3); small(); });
  if (pos !== src.length) throw 0;
  if (writing) { if (bits) out.push(buf); }
  else if (buf !== 0 || bits > 4) throw 0;
  return out;
}
function shorter(v) {
  try {
    if (v[0] === 9) {
      const compact = convert(v, true);
      if (compact.length + 2 < v.length + 1) {
        const proof = convert(compact, false);
        if (v.length === proof.length && v.every((d,i) => proof[i] === d)) return compact;
      }
    }
  } catch { /* Future layouts or larger ids keep their readable v9 form. */ }
  return v;
}
