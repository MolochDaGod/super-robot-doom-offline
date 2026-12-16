import ASSIGN from './data/assignments.yml';
import GUARDS from './data/guard-jobs.yml';
import GODS from './data/god-jobs.yml';
import WARD from './data/wardens.yml';
import {records} from "./god-records.js";
// THE FIELD MANUAL (creator 2026-11-26): every unit, and per unit pages of tactics with its real weapons read live from the data.
// One list for scripts/front-menu.js (input) and scripts/ui.js (the screen).
import FOE_CARDS from "./data/foe-cards.yml";
import BIB from "./data/bibliography.yml";
import MAN from "./data/manual.yml";
import FRAMES from "./data/frames.yml";
import ENEMIES from "./data/enemies.yml";
import WEAPONS from "./data/weapons.yml";
import { sizeChartUrl } from "./size-chart.js";
export const MANUAL = MAN;
// a button the credits / AAR can drop in as is (creator 2026-11-26: the manual at the end)
export { MANUAL_BUTTON } from "./manual-button.js";
const at = (o, path) => path.split(".").reduce((v, k) => (v == null ? v : v[k] ?? v[Number(k)]), o);
const fill = (t) => String(t).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, p) => { const v = at(FRAMES, p); return v == null ? "?" : typeof v === "number" ? v.toLocaleString("en-US") : String(v); });
function weaponsOf(o, out = [], d = 0) { // every named thing with damage under a frame/mode: arms, melee, special, sub-blows
  if (!o || typeof o !== "object" || d > 4) return out;
  if (Array.isArray(o)) { for (const v of o) weaponsOf(v, out, d + 1); return out; }
  if (o.name && o.damage != null && !out.some((w) => w.name === o.name)) out.push({ name: o.name, damage: o.damage, range: o.range ?? o.reach ?? o.radius ?? null, en: o.en ?? null, ammo: o.rounds ?? o.shells ?? o.arrows ?? o.ammo ?? null });
  for (const [k, v] of Object.entries(o)) if (k !== "modes" && v && typeof v === "object") weaponsOf(v, out, d + 1);
  return out;
}
function frameWeapons(fid, mode) {
  const F = FRAMES[fid]; if (!F) return [];
  const M = F.modes?.[mode] ?? F.modes?.[String(mode)];
  const out = [];
  if (fid === "gate" && mode === "jets") return weaponsOf(F.jetBurst);
  if (M) weaponsOf(M, out);
  if (typeof F.arms === "string") for (const w of Object.values(WEAPONS)) weaponsOf(w, out);
  weaponsOf({ ...F, modes: null, jetBurst: null }, out);
  return out;
}
function enemyWeapons(eid) {
  const E = ENEMIES[eid]; if (!E) return [];
  const out = [];
  if (E.weapon) out.push({ name: String(E.weapon).toUpperCase(), damage: E.damage ?? 0, range: E.range ?? E.reach ?? null, en: null, ammo: null });
  weaponsOf({ ...E, name: E.weapon ? null : E.name, views: null, sig: null }, out);
  for (const G of (Array.isArray(E.sig) ? E.sig : E.sig ? [E.sig] : [])) out.push({ name: G.name, damage: G.damage ?? 0, range: G.kind === "nova" ? G.radius ?? null : G.range ?? null, en: null, ammo: null }); // each god's myth move (creator 2026-12-08)
  if(E.starSpray) out.push({name:E.starSpray.name,damage:E.starSpray.damage,range:E.range});
  if(E.snipe) out.push({name:"HARPOON LOCK",damage:E.snipe.damage,range:E.snipe.range});
  if (E.blast) out.push({ name: "DEATH BLAST", damage: E.blast, range: E.blastRadius ?? null, en: null, ammo: null });
  return out;
}
// creator 2026-12-09 #251113 "move more of the aces to the aces category": each planet's super robot, the rogue gates and the corrupted sunstar are named champions, so Aces; the gods' wardens (minion_) and each planet's surplus army (surplus_, sunstar_lesser) are that planet's defence forces. Savi's sort
const guessGroup = (id) => /^z?ace_|^ceo_|^super_|^rogue_|^sunstar_corrupt/.test(id) || ENEMIES[id]?.acePilot ? "aces" : id.startsWith("sludge") ? "sludge" : /^(god_|army_|minion_|surplus_|sunstar_lesser)/.test(id) ? "planetary" : id.startsWith("astral") ? "strange" : "threat";
// Duties belong to a unit, not to its entire weight class. A second assignment can depend on the page.
const jobs = {...ASSIGN, ...GUARDS, ...GODS};
function specialty(id,E) {
  const j=jobs[id]; if (!j) return [];
  const out=j.detail?[j.detail]:[];
  if(GUARDS[id]) {
    const w=WARD[E.pantheon];
    if(w?.brief) out.push(w.name+' · '+w.brief);
    if(E.flood) out.push('TIDE WARDEN · Waters rise when angered. Grounded rivals stagger.');
    if(E.tesla) out.push('STORM WARDEN · A continuous electrical arc intensifies at close range.');
  }
  if(GODS[id]) {
    const gap=E.attack==='melee' ? `Closes to ${E.reach} m for ${E.weapon}.` : `Prefers ${E.keep} m spacing. ${E.weapon} reaches ${E.range} m.`;
    out.push(gap + (E.guard? ` Guard radius ${E.guard} m.`:''));
    const tale=E.lore?.split('TALL TALE: ')[1]?.split(' It stands')[0]?.split(' MYTH MOVE')[0];
    if (tale) out.push(tale);
  }
  return out;
}
// every pilot page names its F melee: kick or punch, and what F turns into when both hands are full (creator 2026-11-27)
const BLOW = { kick: "kick", punch: "punch", hook: "punch", chop: "swing" };
const kindOf = (m) => BLOW[m.blow] ?? (/KICK/.test(m.name) ? "kick" : /PUNCH|HOOK|FIST|KNUCKLE/.test(m.name) ? "punch" : m.guard ? "guard" : "swing");
const stat = (m) => [m.damage != null ? `${m.damage} dmg` : null, m.stun ? `${(m.stun / 1000).toFixed(1)} s stun` : null, m.reach ? `${m.reach} m` : null].filter(Boolean).join(", ");
function meleeLine(F, M, lines) {
  const m = M?.melee ?? F.melee; if (!m?.name) return null;
  const text = lines.join(" ");
  if (text.includes(m.name) && text.includes("F ")) return null;
  const k = kindOf(m);
  let out = `F · MELEE: ${m.name}, a ${k} (${stat(m)}).`;
  if (k === "kick") out += " Kicks stun longer; punches hit a little harder.";
  else if (k === "punch") out += " Punches hit a little harder; kicks stun longer.";
  if (m.twoHand) out += ` Both hands full: F becomes ${m.twoHand.name}, a kick (${stat(m.twoHand)}).`;
  if (m.fistsOut) out += ` A rocket fist out: ${m.fistsOut.name} instead, more shove.`;
  return out;
}
// a heavy weapon on the page makes its doctrine BOMBARDMENT: the job officers and command push heavy pieces into (creator 2026-12-03)
const HEAVY_RE = /cannon|missile|rocket|artillery|mortar|howitzer|bomb|nuke|torpedo|launcher|salvo|barrage|railgun|siege|phalanx|meteor/i;
const heavyOf = (ws) => ws.some((w) => w.name !== "DEATH BLAST" && (HEAVY_RE.test(w.name) || ((w.damage ?? 0) >= 2000 && (w.range ?? 0) >= 40)));
const canBombard = (ws,E) => heavyOf(ws.filter(w => (w.range??40)>12 && !/rocket (punch|fist|hammer)|siege hammer/i.test(w.name))) || [E?.sig].flat().some(g => (g?.range??0)>=80 && (g?.kind==='volley' || (g?.kind==='smite'&&!g.track&&g.radius>=5)));
// Never attribute a fleet assignment, a pilot or a weapon to the correspondence tables.
function archiveNote(id, E) {
  const ashim = id === 'army_earth';
  if (!ashim && !id?.startsWith('god_')) return {};
  const { homes, entries } = MAN.pantheonNotes;
  const world = ashim ? 'earth' : E.pantheon;
  const chart = !['uranus','neptune','pluto'].includes(world);
  const refs = [], reading = BIB.readings[id];
  let line = ashim ? 'Knight names the Ashim as the Souls of Fire. The fleet made them ember escorts.' : entries[id];
  if (E.archive?.startsWith('777 · ')) {
    const [,key,row,...extra] = E.archive.split(' · ');
    const col = key.startsWith('Planet ') ? 'XIX · planetary note 13 (Chomse)' : key.replace('Notes ', 'notes to column ').replace('bracketed','(bracketed)');
    const locator = `Table I · ${col}${row ? ' · '+row : ''} · ${BIB.columns[key]}`;
    refs.push({ book:BIB.books.crowley, location:locator });
    line = ['The fleet adapted this aspect from 777.', ...extra].join(' ');
  }
  if (reading || chart) refs.push({book:BIB.books.knight,location:[reading && BIB.knight[reading],chart && BIB.knight.chart].filter(Boolean).join('\n')});
  if (!line && chart) line = 'Knight’s chart pairs the world and sphere. The fleet chose the guardian.';
  const parallel=[BIB.fortune[world] && `Dion Fortune, The Mystical Qabalah, ch. ${BIB.fortune[world]} (sphere only).`,BIB.parallels[id]].filter(Boolean).join(' ');
  return { parallel, note:`ARCADIA ARCHIVE · ${homes[world]}${line ? ' · '+line : ''}`, refs };
}
let cache = null;
export function releaseManual(){ cache=null; }
export function manualItems() {
  if (cache) return cache;
  const rows = MAN.units ?? [], items = [];
  const seenF = new Set(rows.filter((r) => r.frame).map((r) => r.frame)), seenE = new Set(rows.filter((r) => r.enemy && !r.name).map((r) => r.enemy));
  const all = [...rows];
  for (const k of Object.keys(FRAMES)) if (!seenF.has(k)) all.push({ id: k, frame: k, group: "pilots", role: "flanker", lines: [FRAMES[k].tag ?? ""] });
  for (const k of Object.keys(ENEMIES)) if (!seenE.has(k)) {
    const E=ENEMIES[k];
    all.push({id:k,enemy:k,group:guessGroup(k),lines: jobs[k] ? [] : [E.lore ?? E.note ?? E.name]});
  }
  // creator 2026-12-09: inside each category, by the planet a unit appears on (route order, outermost first; no home planet = met everywhere, so first), then weakest to strongest. Power is my pick: hit points x its hardest hit
  const ROUTE = ["neptune", "uranus", "saturn", "jupiter", "mars", "earth", "moon", "venus", "mercury", "sun", "pluto"];
  const planetOf = (r) => { const t = `${r.planet ?? ""} ${r.enemy ?? ""} ${r.id ?? ""} ${r.name ?? ""} ${ENEMIES[r.enemy]?.planet ?? ""} ${ENEMIES[r.enemy]?.name ?? ""}`.toLowerCase(); const i = ROUTE.findIndex((n) => t.includes(n)); return i; };
  const powerOf = (r) => { const E = ENEMIES[r.enemy]; if (!E) return 0; let top = 1; try { top = Math.max(1, ...enemyWeapons(r.enemy).map((w) => w.damage ?? 0)); } catch (e) { top = 1; } return (E.hp ?? 1) * top * (E.boss || /glob/i.test(r.enemy ?? "") ? 1e6 : 1); };
  const sorted = (g) => { const rs = all.filter((r) => r.group === g.id); return g.id === "pilots" ? rs.map((r, i) => ({ r, i, w: r.frame && FRAMES[r.frame] ? (FRAMES[r.frame].hp ?? 1) * (FRAMES[r.frame].power ?? 1) : r.id === "sizes" ? -1 : powerOf(r) })).sort((a, b) => a.w - b.w || a.i - b.i).map((x) => x.r) : rs.map((r, i) => ({ r, i, p: planetOf(r), w: powerOf(r) })).sort((a, b) => a.p - b.p || a.w - b.w || a.i - b.i).map((x) => x.r); };
  for (const g of MAN.groups ?? []) for (const r of sorted(g)) {
    const F = r.frame ? FRAMES[r.frame] : null, E = r.enemy ? ENEMIES[r.enemy] : null;
    const job=r.name?null:jobs[r.enemy];
    const {note,refs,parallel} = archiveNote(r.enemy,E);
    const base = { lines: r.lines ?? [], use: r.use, watch: r.watch, mode: 1 };
    const pages = (r.pages ?? [base]).map((p) => {
      const mode = p.show === "jets" ? "jets" : p.mode ?? 1;
      let ws = F ? frameWeapons(r.frame, mode) : enemyWeapons(r.enemy);
      if (p.pick) ws = p.pick.map((n) => ws.find((w) => w.name === n)).filter(Boolean);
      const M = F?.modes?.[p.mode ?? 1];
      const card = p.show === "modes" ? null : (p.card ?? M?.card ?? F?.card ?? (r.enemy ? FOE_CARDS?.[r.enemy] : null) ?? E?.sprite ?? null);
      const ml = F && mode !== "jets" ? meleeLine(F, M, p.lines ?? []) : null;
      const role=p.role ?? (r.frame==='gate' ? p.show==='jets'?'raider':p.show==='modes'?'multirole':({1:'interceptor',2:'breaker',3:'tank'})[mode] : job?.role ?? r.role);
      const duty=job?.use ?? p.use ?? r.use ?? '';
      const extra=role!=='bombardment' && !p.show && canBombard(ws,E);
      return { role, extra, title: fill(p.title ?? (F?.name ?? E?.name ?? r.id)), lines: [...(job?specialty(r.enemy,E):[]), ...(p.lines ?? []).map(fill), ...(ml ? [ml] : []), ...(note ? [note] : [])], refs, parallel, use: fill(duty), watch: fill(job?.watch ?? p.watch ?? r.watch ?? ""), calls: ws.slice(0, p.pick ? 8 : MAN.layout?.maxCalls ?? 6), card,
        anchors: p.anchors ?? null, modes: p.show === "modes" ? Object.values(F?.modes ?? {}).map((m) => ({ name: m.name, card: m.card, tag: m.tag })) : null };
    });
    if(r.enemy?.startsWith('god_')) pages.push(...records(r.enemy,E,pages[0]?.card));
    items.push({ id: r.id, group: g.id, groupLabel: g.label, name: r.name ?? F?.name ?? E?.name ?? r.id, role: pages[0].role ?? r.role ?? "support", hp: F?.hp ?? E?.hp ?? null, en: F?.en ?? null, pages });
  }
  { const gi = items.findIndex((x) => x.group === "pilots"); const end = gi < 0 ? 0 : items.length - [...items].reverse().findIndex((x) => x.group === "pilots");
    items.splice(gi < 0 ? 0 : end, 0, { id: "sizes", group: "pilots", groupLabel: (MAN.groups ?? []).find((g) => g.id === "pilots")?.label ?? "SKS PILOTS", name: "SIZE & SPEED CHART", role: "chart", hp: null, en: null,
      pages: [{ title: "SIZE & SPEED CHART", lines: ["Every SKS mech side by side: real height, walk speed, top Mach.", "COMMAND · SMALL frames land and walk on roofs safely. REAL presses at ¼ load, MEDIUM at full load and SUPER at 1½. Fast landings hit harder. Weapons can still damage fragile buildings.", "Bigger frames stride farther; the speedsters stay fastest."], use: "know who outruns whom", watch: "SUPER frames turn slow", calls: [], card: sizeChartUrl(), chart: true }] }); } // creator 2026-12-08
  // Append so saved selections and Gallery links keep their original indices.
  items.push({ id:'bibliography', group:'references', groupLabel:'ARCADIA ARCHIVE', name:'BIBLIOGRAPHY', role:'sources',
    pages:[{lines:['The books describe symbols and correspondences. The fleet chose the deployments and designed the machines, pilots and attacks.'],calls:[],
      bibliography:true,refs:Object.values(BIB.books).map(book=>({book,location:book.guide}))},
      ...BIB.trails.map(t=>({title:t.title,lines:[t.intro],calls:[],bibliography:true,refs:t.notes.map(book=>({book,location:book.guide}))}))] });
  cache = items;
  return items;
}
