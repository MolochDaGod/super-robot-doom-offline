// Reference shelves: the menu and the field manual share the very same dossiers.
import {preview} from './lib/thumbs.js';
export {releaseManual} from './lib/manual.js';
import {manualItems, MANUAL} from './lib/manual.js';
import SPECS from './lib/data/specs.yml';
import {FRAMES} from './lib/frames.js';
import WEAPONS from './lib/data/weapons.yml';
import FOES_ from './lib/data/enemies.yml';
import {foeAttacks, galleryItems, ZOOMS, pilotOf} from './lib/gallery.js';
import {G_ENV} from './lib/ui-theme.js';
import {MANUAL_BUTTON} from './lib/manual-button.js';
export function archive(s,ctx,{face,RE,cinePlayer}) {
  return s.screen==='manual' ? fieldManual(s) : galleryScreen(s,ctx);
function fieldManual(s) { // THE FIELD MANUAL (creator 2026-11-26): every unit on the left; on the right its art turned infographic, numbers live from the data
  const items = manualItems(), L = MANUAL.layout ?? {}, R = MANUAL.roles ?? {};
  const i = Math.max(0, Math.min(items.length - 1, s.manSel ?? 0)), it = items[i] ?? { name: "FIELD MANUAL", role: "unit", pages: [{}] }, P = it.pages?.length ? it.pages : [{}], pi = Math.max(0, Math.min(P.length - 1, s.manPage ?? 0)), pg = P[pi], role = R[pg.role ?? it.role] ?? { color: "#ccc", says: String(it.role).toUpperCase() };
  const fmt = (v) => (v == null ? null : typeof v === "number" ? v.toLocaleString("en-US") : v);
  const stat = (w) => [`${fmt(w.damage)} dmg`, w.range != null ? `${fmt(w.range)} m` : null, w.en ? `${fmt(w.en)} EN` : null, w.ammo ? `${fmt(w.ammo)} rds` : null].filter(Boolean).join(" · ");
  const band = (r) => (r == null ? "#9ab8e0" : r < (L.bands?.melee ?? 10) ? "#ff3a2a" : r < (L.bands?.close ?? 45) ? "#ffd84a" : "#4ad8ff");
  let lastG = null;
  const list = items.map((u, k) => { const head = u.group !== lastG ? `<div class="fm-g">${u.groupLabel}</div>` : ""; lastG = u.group;
    return `${head}<button class="fm-u pointer-events-auto${k === i ? " on" : ""}" onclick="sendAction('title',{manSel:${k}})"><span style="color:${(R[u.role] ?? {}).color ?? "#ccc"}">■</span> ${u.pages.some(p=>p.report)?u.name.replace(' DEFENCE FORCE · ',' · '):u.name}${u.pages.length > 1 ? ` <i>${u.pages.length}p</i>` : ""}</button>`; }).join("");
  const A = pg.anchors ?? L.anchors ?? [];
  const calls = pg.calls.slice(0, A.length);
  const lines = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none">${calls.map((w, k) => { const [bx, by, px, py] = A[k], ex = bx < 50 ? bx + 27 : bx, ey = by + 5; return `<line x1="${ex}" y1="${ey}" x2="${px}" y2="${py}" stroke="${band(w.range)}" stroke-width=".35" vector-effect="non-scaling-stroke" stroke-dasharray="2 1"/><circle cx="${px}" cy="${py}" r=".9" fill="${band(w.range)}"/>`; }).join("")}</svg>`;
  const boxes = calls.map((w, k) => { const [bx, by] = A[k]; return `<div class="fm-call" style="left:${bx}%;top:${by}%;border-color:${band(w.range)}"><b>${w.name}</b><span>${stat(w)}</span></div>`; }).join("");
  const art = pg.bibliography || innerHeight<=340 ? "" : pg.modes ? `<div style="position:absolute;inset:0;display:flex;gap:6px">${pg.modes.map((m) => `<div style="flex:1;min-width:0;position:relative"><img decoding="async" src="${m.card}" style="width:100%;height:100%;object-fit:contain"><div class="fm-call" style="left:4%;bottom:4%;top:auto;width:auto"><b>${m.name}</b><span>${m.tag ?? ""}</span></div></div>`).join("")}</div>`
    : `${pg.card ? `<img decoding="async" src="${pg.card}" alt="${it.name}" style="position:absolute;inset:0 18%;width:64%;height:100%;object-fit:contain;filter:drop-shadow(0 0 18px rgba(74,216,255,.25))">` : ""}${lines}${boxes}`;
  const Rmax = L.ringScale ?? 190, rr = (r) => 8 + Math.min(1, r / Rmax) * 56;
  const ringW = pg.calls.filter((w) => w.range != null);
  const diagram = `<svg viewBox="0 0 140 140" class="fm-range"><circle cx="70" cy="70" r="${rr(L.bands?.melee ?? 10)}" fill="rgba(255,58,42,.12)" stroke="#ff3a2a" stroke-width=".8"/><circle cx="70" cy="70" r="${rr(L.bands?.close ?? 45)}" fill="rgba(255,216,74,.06)" stroke="#ffd84a" stroke-width=".6" stroke-dasharray="3 2"/><circle cx="70" cy="70" r="64" fill="none" stroke="#4ad8ff" stroke-width=".6" stroke-dasharray="1 2"/>${ringW.map((w) => `<circle cx="70" cy="70" r="${rr(w.range)}" fill="none" stroke="${band(w.range)}" stroke-width="1.4" opacity=".85"/>`).join("")}<circle cx="70" cy="70" r="2.6" fill="#fff"/><text x="70" y="9" text-anchor="middle" font-size="7" fill="#4ad8ff">${Rmax} m</text><text x="70" y="${70 - rr(L.bands?.close ?? 45) + 7}" text-anchor="middle" font-size="6" fill="#ffd84a">CLOSE ${L.bands?.close ?? 45}</text><text x="70" y="${70 - rr(L.bands?.melee ?? 10) - 1.5}" text-anchor="middle" font-size="5.5" fill="#ff3a2a">MELEE</text></svg>`;
  const citations=(pg.refs??[]).map(({book,location})=>`<div class="fm-line fm-source"><b>${book.author}</b> · <i>${book.title}</i>${book.edition?`<div>${book.edition}${book.isbn?` ISBN ${book.isbn}.`:''}</div>`:''}<div class="fm-locator">${location}</div></div>`).join('');
  const dossier=P.some(p=>p.report);
  const pager = P.length > 1 ? `<div style="display:flex;align-items:center;gap:6px;flex:none"><button class="re-item pointer-events-auto fm-pg" onclick="sendAction('title',{manPage:-1})">◀</button><span style="font-size:13px;color:#9ab8e0;letter-spacing:.12em">${pi + 1} / ${P.length}</span><button class="re-item on pointer-events-auto fm-pg" onclick="sendAction('title',{manPage:1})">▶</button></div>` : "";
  return `${RE}<style>.front-radio{display:none!important}
.fm .fm-record{flex:1.6;gap:5px;padding-right:4px;pointer-events:auto;overscroll-behavior:contain}
.fm-record .fm-line{font-size:clamp(12px,2.1vh,16px);padding:6px 10px;font-variant-numeric:tabular-nums}
.fm-record .fm-line:first-child{color:#ffd84a;background:#292418;box-shadow:inset 3px 0 #ffd84a}
.fm-record .fm-line b{color:#76e4ff}
.fm-record.pilot .fm-line:nth-child(6){color:#ffe4a1;box-shadow:inset 3px 0 #ffd84a}
.fm .fm-report-art{flex:1}
.fm .fm-report-art img{inset:0 3%!important;width:94%!important}
.fm .fm-brief .fm-pg{font-size:16px!important;min-height:32px}
.fm .fm-brief{gap:6px!important}
.fm .fm-brief button{line-height:1.1}
.fm .fm-brief>span:first-child{font-size:10px!important;letter-spacing:.08em!important}
@media(max-width:970px){.fm .fm-brief>span:first-child,.fm .fm-brief>span:nth-child(2){display:none}}
@media(max-width:640px){.fm .fm-brief>span:nth-child(3){display:none}.fm .fm-report-art{display:none}.fm .fm-brief{justify-content:space-between}.fm .fm-record .fm-line{font-size:13px}}
.fm{position:absolute;inset:0;background:rgba(4,6,10,.9);display:flex;gap:14px;padding:clamp(8px,2.4vh,24px) calc(var(--spawn-chrome-reservation-right-inset,50px) + 18px) clamp(8px,2vh,18px) clamp(8px,2vw,24px)}
.fm-list{flex:0 0 clamp(150px,20vw,250px);overflow-y:auto;display:flex;flex-direction:column;gap:2px;min-height:0}
.fm-g{flex:none;font-size:11px;letter-spacing:.2em;color:#9ab8e0;margin:8px 0 2px;border-bottom:1px solid #3a3f4a}
.fm-u{flex:none;background:none;border:0;text-align:left;font:inherit;font-size:clamp(11px,1.8vh,14px);color:#c8c4bc;padding:3px 6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.fm-u i{color:#ffd84a;font-style:normal;font-size:10px}
.fm-u.on{background:#ff3a2a;color:#fff;outline:3px solid #fff;outline-offset:2px;filter:brightness(1.2);position:relative;overflow:visible;margin-left:22px}.fm-u.on::before{content:"▶";position:absolute;left:-22px;top:50%;translate:0 -50%;color:#fff;font-size:15px;text-shadow:2px 2px #000;animation:srdPadNudge .6s ease-in-out infinite alternate}
.fm-main{flex:1;min-width:0;min-height:0;display:flex;flex-direction:column;gap:8px}
.fm-body{flex:1;min-height:0;display:flex;gap:12px}
.fm-art{flex:3 1 0;min-width:0;position:relative;background:radial-gradient(ellipse at 50% 60%,rgba(31,58,147,.35),rgba(0,0,0,0) 70%),repeating-linear-gradient(0deg,rgba(74,216,255,.05) 0 1px,transparent 1px 24px),repeating-linear-gradient(90deg,rgba(74,216,255,.05) 0 1px,transparent 1px 24px);box-shadow:0 0 0 1px #3a3f4a}
.fm-call{position:absolute;width:27%;background:rgba(6,8,12,.82);border-left:3px solid;padding:3px 6px;display:flex;flex-direction:column;font-size:clamp(9px,1.5vh,13px);line-height:1.2}.fm-call b{color:#fff;letter-spacing:.06em}.fm-call span{color:#c8c4bc}
.fm-side{flex:2 1 0;min-width:0;display:flex;flex-direction:column;gap:6px;overflow-y:auto}
.fm-line{background:rgba(20,24,32,.85);box-shadow:inset 3px 0 #6c7686;padding:5px 9px;font-size:clamp(11px,1.9vh,15px);line-height:1.3;color:#e8e4dc}
.fm-side .fm-source{flex:none;box-shadow:inset 3px 0 #4ad8ff;background:#101d2c;color:#dceaf7;line-height:1.35;overflow-wrap:anywhere;user-select:text}
.fm-source b{color:#78dcff}.fm-source i{color:white}.fm-source>div{margin-top:3px;color:#bacce0}.fm-source .fm-locator{white-space:pre-line;color:#ffde8a}
.fm-body.fm-books .fm-art{display:none}.fm-books .fm-side{max-width:780px;margin:0 auto}.fm-books .fm-line{padding:12px 16px;font-size:clamp(13px,2.15vh,18px)}
.fm-strip{padding:4px 9px;font-size:clamp(10px,1.7vh,13px);line-height:1.3}
.fm-range{width:clamp(90px,24vh,220px);height:auto;flex:none;align-self:center}
.fm-pg{width:auto!important;padding:2px 12px!important}
@media (max-height:340px){.fm-art,.fm-range{display:none!important}.fm{flex-direction:column;gap:4px}.fm-list{flex:none;flex-direction:row;overflow-x:auto;overflow-y:hidden;gap:4px;align-items:center}.fm-g{margin:0 2px 0 8px;border:0;white-space:nowrap;color:#ffd84a}.fm-u{font-size:11px}}
@media (max-width:640px){.fm{flex-direction:column}.fm-list{flex:0 0 26%;}}
 .fm .fm-list,.fm .fm-side{pointer-events:auto;overscroll-behavior:contain}
 .fm .fm-list{scrollbar-width:thin}.fm-u.on{overflow:hidden}
 .fm-mini{display:none}
 @media(max-height:340px){.fm .fm-list{flex:none;padding:5px;margin-left:0}.fm .fm-list .fm-u{min-height:32px}.fm .fm-u.on{margin-left:0}.fm .fm-mini{display:flex;flex-wrap:wrap;gap:4px}.fm-mini .fm-call{position:static;width:auto;flex:auto;font-size:12px}.fm-side>*{flex:none}}
 @media(pointer:coarse) and (max-height:340px){.fm .fm-list{margin-left:98px;padding-left:4px!important}}
 @media(max-width:640px) and (min-height:341px){.fm .fm-list{flex-basis:18%}.fm-main{gap:5px}.fm .fm-body{overflow:auto;display:block;pointer-events:auto;overscroll-behavior:contain}.fm .fm-art{height:178px;margin:2px 4px 8px;overflow:auto}.fm .fm-art>svg{display:none}.fm .fm-art>img{inset:0 auto 0 0!important;width:48%!important}.fm .fm-art>.fm-call{position:static;margin:5px 0 5px 49%;width:auto;overflow-wrap:anywhere;font-size:11px}.fm .fm-side{overflow:visible}.fm .fm-side .fm-line{font-size:13px}.fm .fm-range{width:88px}.fm .fm-side>div{overflow-wrap:anywhere}.fm-main>div:first-child>span:first-child{display:none}}

</style><div class="re fm" data-modal>
  <div class="fm-list">${list}</div>
  <div class="fm-main">
    <div class="${dossier?"fm-brief":""}" style="flex:none;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
      <span style="font-size:11px;letter-spacing:.24em;color:#9ab8e0">SKS ARCADIA · FIELD MANUAL</span>
      <span style="padding:2px 8px;background:${role.color};color:#000;text-shadow:none;font-size:12px;font-weight:800;letter-spacing:.1em">${role.says}</span>
      ${it.hp ? `<span style="font-size:12px;color:#c8c4bc">HP ${fmt(it.hp)}${it.en ? ` · EN ${fmt(it.en)}` : ""}</span>` : ""}
      <span style="margin-left:auto"></span>${pager}
      <button class="re-item pointer-events-auto fm-pg" style="color:#8a8680" onclick="sendAction('title',{go:'back'})">BACK<span class="kb"> · H / ${face.B}</span></button></div>
    <div style="flex:none;font-size:clamp(16px,3.6vh,30px);color:#ff3a2a;text-shadow:3px 3px #000;letter-spacing:.05em;line-height:1.05">${it.name}${pg.title && pg.title !== it.name ? ` <span style="color:#ffd84a;font-size:.7em">· ${pg.title}</span>` : dossier?' <span style="color:#ffd84a;font-size:.6em"> · FRAME & PILOT ▶</span>':''}</div>
    <div class="fm-body${pg.bibliography?' fm-books':''}" id="fm-body-${i}-${pi}">
      <div class="fm-art ${pg.report?'fm-report-art':''}">${art}</div>
      <div id="fm-${i}-${pi}" class="fm-side ${pg.report?'fm-record '+pg.report:''}">
        ${pg.use ? `<div class="fm-strip" style="background:rgba(125,255,154,.14);box-shadow:inset 3px 0 #7dff9a;color:#d8ffe0"><b style="color:#7dff9a">${String(pg.role ?? it.role).toUpperCase()}${pg.extra?" + BOMBARDMENT":""} ·</b> ${pg.use}</div>` : ""}
        ${pg.watch ? `<div class="fm-strip" style="background:rgba(255,58,42,.14);box-shadow:inset 3px 0 #ff3a2a;color:#ffe0dc"><b style="color:#ff3a2a">WATCH OUT ·</b> ${pg.watch}</div>` : ""}
        ${boxes ? `<div class="fm-mini">${boxes}</div>` : ""}${pg.lines.map((l) => `<div class="fm-line">${pg.report&&l.includes(' · ')?l.replace(/^([^·]+) · /,'<b>$1</b> · '):l}</div>`).join("")}
        ${citations || (pg.refs ? '<div class="fm-strip" style="color:#ffd84a">FLEET ASSIGNMENT · No book source recorded for this posting.</div>' : '')}
        ${pg.parallel?`<div class="fm-line" style="box-shadow:inset 3px 0 #80dba9"><b style="color:#80dba9">COMPARE · </b>${pg.parallel}</div>`:''}
        <div style="display:${pg.report||pg.bibliography?'none':'flex'};gap:8px;align-items:center">${diagram}<div style="font-size:11px;line-height:1.5;color:#8a8680">${ringW.slice(0, 6).map((w) => `<div><span style="color:${band(w.range)}">◯</span> ${w.name} ${fmt(w.range)} m</div>`).join("")}</div></div>
      </div></div>
    <div class="kb" style="flex:none;font-size:11px;letter-spacing:.12em;color:#8a8680">W/S or D-PAD ↑↓ · UNIT &nbsp; A/D, ◀ ▶ or SPACE · PAGE &nbsp; H or ${face.B} · BACK</div>
  </div></div>`;
}
function galStat(it, name) { // a weapon's live numbers by name: mode arms, frame arms (a string = weapons.yml), melee and its two-hand kick
  const F = FRAMES[it.frame]; if (!F) return null; const M = F.modes?.[it.mode] ?? {};
  const rows = (a) => typeof a === "string" ? Object.values(WEAPONS) : Array.isArray(a) ? a : a && typeof a === "object" ? Object.values(a) : [];
  for (const r of [...rows(M.arms), ...rows(F.arms), M.melee, F.melee, M.melee?.twoHand, F.melee?.twoHand]) if (r && r.name === name) return r;
  return null;
}
function specSheet(it) { // the sheet beside the card: size, output, build, then each weapon with its line and live numbers
  if (it.foe) { const E = FOES_[it.foe]; if (!E) return ""; const KC = { MELEE: "#ff5a3a", CLOSE: "#ff8a3a", RANGED: "#ffb030", "BULLET HELL": "#9ad8ff", "ON DEATH": "#8a8680" }; // a foe's attack list (creator 2026-12-03)
    const atk = foeAttacks(E).map((a) => `<div style="margin-top:9px"><div style="color:#ffd84a;letter-spacing:.1em">${a.name} <span style="font-size:11px;color:${KC[a.kind] ?? "#c8a0ff"}">${a.kind}</span></div><div style="color:#c8c4bc">${a.bits}</div>${a.tell ? `<div style="color:#8a8680;font-size:12px">tell: ${a.tell}</div>` : ""}</div>`).join("");
    return `<div class="pointer-events-auto g-spec-info" style="position:absolute;left:24px;top:4vh;bottom:120px;width:min(400px,calc(50% - 33vh - 110px));min-width:260px;overflow-y:auto;z-index:4;background:rgba(6,8,12,.86);box-shadow:0 0 0 2px #0a0c10,0 0 0 4px #ff5a3a;padding:14px 16px;font-size:14px;line-height:1.35;color:#e8e4dc">
      <div style="font-size:15px;letter-spacing:.16em;color:#ff5a3a;margin-bottom:6px">ATTACKS</div><div style="color:#8a8680;font-size:12px">HP ${E.hp ?? "?"} · ${E.height ?? "?"} M TALL · SPEED ${E.speed ?? "?"}</div>${atk}</div>`; }
  if (it.note) return `<div class="pointer-events-auto g-spec-info" style="position:absolute;left:24px;top:4vh;bottom:120px;width:min(400px,calc(50% - 33vh - 110px));min-width:260px;overflow-y:auto;z-index:4;background:rgba(6,8,12,.86);box-shadow:0 0 0 2px #0a0c10,0 0 0 4px #ffd84a;padding:14px 16px;font-size:14px;line-height:1.4;color:#e8e4dc"><div style="font-size:15px;letter-spacing:.16em;color:#ffd84a;margin-bottom:6px">HOW IT'S USED</div>${it.note.map((n) => `<div style="margin-top:7px">${n}</div>`).join("")}<div style="margin-top:12px;color:#8a8680;font-size:12px">${face.Y} shows the mech in 3D</div></div>`; // armory cards (creator 2026-12-09)
  const S = SPECS[it.ship ? `ship:${it.ship}` : `${it.frame}:${it.mode}`]; if (!S) return "";
  const row = (k, v) => `<div style="display:flex;gap:10px"><span style="color:#8a8680;min-width:74px">${k}</span><span>${v}</span></div>`;
  const arms = Object.entries(S.weapons ?? {}).map(([n, d]) => { const w = galStat(it, n), bits = [];
    if (w?.damage) bits.push(`${w.damage} DMG`); if (w?.range) bits.push(`${w.range} M`); if (w?.en) bits.push(`${w.en} EN`); if (w?.ammo) bits.push(`${w.ammo} AMMO`);
    return `<div style="margin-top:9px"><div style="color:#ffd84a;letter-spacing:.1em">${n}${bits.length ? ` <span style="color:#8a8680;font-size:12px">${bits.join(" · ")}</span>` : ""}</div><div style="color:#c8c4bc">${d}</div></div>`; }).join("");
  const F = FRAMES[it.frame], M = F?.modes?.[it.mode] ?? {};
  return `<style>.srd-spec{display:block}@media (max-width:1100px){.srd-spec{display:none}html.srd-spec-on .srd-spec{display:block}}</style>
  <button class="pointer-events-auto g-spec-key" onclick="document.documentElement.classList.toggle('srd-spec-on')" style="position:absolute;left:24px;top:4vh;z-index:5;padding:8px 12px;background:rgba(6,8,12,.75);border:0;box-shadow:0 0 0 2px #6c7686;color:#e8e4dc;font-size:13px;letter-spacing:.16em;cursor:pointer;display:var(--srd-specbtn,none)">SPECS</button>
  <style>@media (max-width:1100px){:root{--srd-specbtn:block}}</style>
  <div class="srd-spec pointer-events-auto g-spec-info" style="position:absolute;left:24px;top:calc(4vh + 44px);bottom:120px;width:min(400px,calc(50% - 33vh - 110px));min-width:260px;overflow-y:auto;z-index:4;background:rgba(6,8,12,.86);box-shadow:0 0 0 2px #0a0c10,0 0 0 4px #6c7686;padding:14px 16px;font-size:14px;line-height:1.35;color:#e8e4dc">
    <div style="font-size:15px;letter-spacing:.16em;color:#ffd84a;margin-bottom:8px">SPEC SHEET</div>
    ${row("HEIGHT", S.height)}${row("WEIGHT", S.weight)}${row("OUTPUT", S.output)}${F ? row("HP / EN", `${M.hp ?? F.hp} / ${M.en ?? F.en}`) : ""}
    <div style="margin-top:10px;color:#c8c4bc">${S.build}</div>
    ${S.pilot ? `<div style="margin-top:10px;font-size:13px;letter-spacing:.16em;color:#8a8680">PILOT</div><div style="margin-top:4px;color:#c8c4bc">${S.pilot}</div>` : ""}
    <div style="margin-top:12px;font-size:13px;letter-spacing:.16em;color:#8a8680">${it.ship ? "ARMAMENT" : "WEAPONS"}</div>${arms}</div>`;
}
// Gallery inset: plate / combat sprite and the two live leaves of the Field Manual.
function godPlate(G,i,s,z,p) {
  const it=G[i], E=FOES_[it.foe], row=manualItems().find(x=>x.id===it.foe), gods=G.filter(x=>x.home);
  const tab=s.galLeaf??0, pg=row?.pages?.find(x=>x.report===(tab===1?'pilot':'frame'));
  const plate=row?.pages?.[0]?.card??it.card, src=tab===2?it.card:plate;
  const lines=tab===2?[`${row?.role?.toUpperCase()} · ${row?.pages[0]?.use}`, ...foeAttacks(E).map(a=>[a.name,a.kind,a.bits,a.tell].filter(Boolean).join(' · '))]:(pg?.lines??[]);
  const btn=(t,a,on=false)=>`<button class="${on?'lit':''}" onclick="sendAction('title',{${a}})">${t}</button>`;
  const names=gods.filter((g,k)=>g.home!==gods[k-1]?.home);
  const local=gods.filter(g=>g.home===it.home), at=gods.indexOf(it);
  return `${RE}<div class="re gd-book" data-modal style="background:radial-gradient(ellipse at 20% 32%,#1e3059,#080b16 74%)">${G_ENV}
  <style>
  .gd-book[data-modal]{overflow:hidden!important;isolation:isolate}
  .gd-book .g-env{z-index:0}
  @media(pointer:coarse){.re.gd-book[data-modal]{background:rgba(10,15,29,.96)!important}}
  .gd-book~.srd-back{display:none!important}
  .gd{position:absolute;z-index:2;inset:3vh calc(var(--spawn-chrome-reservation-right-inset,50px) + 18px) 3vh 20px;display:flex;flex-direction:column;gap:10px;pointer-events:auto;letter-spacing:.04em}
  .gd button{cursor:pointer;font-weight:700;letter-spacing:.06em;border:1px solid #586684;background:#0b1221dd;padding:9px 10px;color:#dfedff;font-size:clamp(11px,1vw,15px);white-space:nowrap;pointer-events:auto}
  .gd button.lit,.gd button:hover{color:#ffda79;border-color:#ffda79;background:#352611}
  .gd .gdnav{display:flex;gap:5px;align-items:stretch;overflow:auto;scrollbar-width:thin;flex:none}
  .gdnav button{flex:auto}.gd .gdmain{flex:1;min-height:0;display:grid;grid-template-columns:46% 1fr;gap:18px}
  .gd .gdphoto{min-height:0;min-width:0;overflow:hidden;cursor:zoom-in;background:#05081088;box-shadow:0 0 0 1px #8396b6}
  .gd .gdtext{display:flex;flex-direction:column;gap:9px;min-width:0;min-height:0}
  .gd .gdlines{overflow:auto;min-height:0;background:#070d1bdd;border-top:2px solid #5ae0ff;padding:0 14px;scrollbar-width:thin}
  .gdlines>div{padding:9px 0;font-size:clamp(14px,1.12vw,19px);line-height:1.43;color:#d5e4f9;border-bottom:1px solid #27364e}.gdlines b{color:#ffda79}
  .gd .gdstrip{display:flex;align-items:center;justify-content:center;gap:6px}.gd .gdstrip button{padding:0;flex:0 1 55px;height:clamp(32px,9vh,72px);min-width:0}.gdstrip img{object-fit:contain;width:100%;height:100%}
  .gd .gdhint{color:#adbcd2;font-size:12px;text-align:center}.gd .gdstrip .lit{box-shadow:0 0 0 1px #ffda79}
  @media(max-width:660px) and (orientation:portrait){.gd{inset:10px calc(var(--spawn-chrome-reservation-right-inset,50px) + 9px) 12px 10px;gap:7px}.gd .gdmain{grid-template-columns:1fr;grid-template-rows:42% 1fr;gap:8px}.gd button{padding:9px 5px;font-size:10px}.gd .gdhint{display:none}.gd .gdtext{gap:5px}.gd .gdstrip{gap:3px}.gd .gdstrip button{height:36px}}
  @media(max-height:430px){.gd{gap:6px;inset:6px calc(var(--spawn-chrome-reservation-right-inset,50px) + 12px) 6px 10px}.gd button{padding:6px;font-size:10px}.gd .gdhint,.gd .gdstrip{display:none}.gd .gdtext{gap:5px}}
  @media(pointer:coarse){.gd .gdhint{display:none}.gd .gdnav:first-child button:first-child{position:sticky;left:0;background:#0b1221;z-index:1;box-shadow:4px 0 #091225}.gd .gdnav:first-child{scroll-padding-left:80px}.gd .gdlines{overscroll-behavior:contain}.gd .gdstrip button{min-height:34px}}
  </style>
  <div class="gd">
    <div class="gdnav">${btn('◀ GALLERY',`gal:${s.galReturn??0}`)}${names.map(g=>btn(g.home.toUpperCase(),`gal:${G.indexOf(g)}`,g.home===it.home)).join('')}</div>
    <div class="gdmain"><div class="gdphoto" onclick="const r=this.getBoundingClientRect();sendAction('title',{gal:'zoom',at:{x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height}})"><img src="${src}" alt="${it.name}" style="width:100%;height:100%;object-fit:contain;transform:scale(${z});transform-origin:${p.x*100}% ${p.y*100}%;transition:transform .22s"></div>
    <div class="gdtext"><div style="color:#78dcff;font-size:11px;letter-spacing:.16em">GODMECH ${at+1} / ${gods.length} · ${it.home.toUpperCase()}</div><div style="font-size:clamp(16px,min(2.5vw,4.5vh),35px);letter-spacing:.07em;color:#ffda79">${E.name.split(' · ').pop()}</div>
    <div class="gdnav">${['FRAME REPORT','PILOT ROLL','ATTACKS'].map((t,k)=>btn(t,`leaf:${k}`,tab===k)).join('')}</div>
    <div class="gdlines" id="gd-${it.foe}-${tab}">${lines.map(l=>`<div>${l.replace(/^([^·]{1,65}) · /,'<b>$1</b> · ')}</div>`).join('')}</div></div></div>
    <div class="gdstrip">${innerHeight<=430?"":local.map(g=>`<button class="${it===g?'lit':''}" title="${g.name}" onclick="sendAction('title',{gal:${G.indexOf(g)}})"><span aria-hidden="true" style="display:block;height:100%;max-width:100%;aspect-ratio:1;margin:auto;background:${preview(g.card)}"></span></button>`).join('')}</div>
    <div class="gdnav">${btn('◀ PREV',"gal:'prev'")}${btn('FIELD MANUAL',"gal:'dossier'")}${btn('NEXT ▶',"gal:'next'")}</div>
    <div class="gdhint">A/D · flip &nbsp; / &nbsp; Q/E · reports &nbsp; / &nbsp; SPACE · zoom &nbsp; / &nbsp; H · back</div>
  </div></div>`;
}
function galleryScreen(s, ctx) { // the gallery (creator 2026-11-19): the card art alone, no schematic lines; click or A zooms where you point
  const G = galleryItems(), i = Math.min(s.galSel ?? 0, G.length - 1), it = G[i], z = ZOOMS[s.galZoom ?? 0] ?? 1, p = s.galPan ?? { x: 0.5, y: 0.3 };
  if(it.home && !s.galStand && !s.cine) return godPlate(G,i,s,z,p);
  const arrow = (dir, ch, side) => `<button class="pointer-events-auto g-galbtn g-galarrow" onclick="sendAction('title',{gal:'${dir}'})" style="position:absolute;${side};top:50%;transform:translateY(-50%);width:56px;height:96px;background:rgba(6,8,12,.7);border:0;box-shadow:0 0 0 2px #6c7686;color:#e8e4dc;font-size:34px;cursor:pointer;z-index:3">${ch}</button>`;
  const count=Math.max(3,Math.min(21,Math.floor(innerWidth*.8/50)));
  const start=Math.max(0,Math.min(i-Math.floor(count/2),G.length-count));
  const thumbs = G.slice(start,start+count).map((g,off)=>{const k=start+off;return `<button class="pointer-events-auto" title="${g.name}" aria-label="${g.name}" onclick="sendAction('title',{gal:${k}})" style="flex:none;width:44px;height:44px;padding:0;border:0;cursor:pointer;background:#060910 ${preview(g.card)};box-shadow:0 0 0 2px ${k === i ? "#ffd84a" : "#2a2f3a"};opacity:${k === i ? 1 : 0.55}"></button>`}).join("");
  const standBtn = it.frame || it.ship ? `<button class="pointer-events-auto g-galbtn g-stand" onclick="sendAction('title',{gal:'stand'})" style="position:absolute;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px);top:4vh;padding:10px 16px;background:rgba(6,8,12,.75);border:0;box-shadow:0 0 0 2px ${s.galStand ? "#ffd84a" : "#6c7686"};color:#e8e4dc;font-size:15px;letter-spacing:.16em;cursor:pointer;z-index:3">${s.galStand ? "CARD ART" : (ctx.quality??ctx.device?.quality)==="low" ? "TURN STAND" : "3D STAND"} <span style="color:#8a8680">${face.Y}</span></button>` : "";
const galMan = `<style>@media (pointer:coarse) and (max-width:600px){.re:not([data-stand]) .g-galarrow{top:calc(4vh + 80vw + 96px)!important;width:48px!important;height:72px!important}.re:not([data-stand]) .g-stand{top:calc(4vh + 80vw + 80px)!important;right:auto!important;left:50%!important;transform:translateX(-50%);padding:6px 10px!important;font-size:14px!important}}@media (pointer:coarse) and (max-height:500px){.g-galman{bottom:auto!important;top:64px}}</style><div class="g-galman" style="position:absolute;left:24px;bottom:96px;z-index:6">${MANUAL_BUTTON}</div>`; // the field manual from the gallery (creator 2026-11-26)
  if (s.cine && ctx) return cinePlayer(ctx, s);
  if (s.galStand) { const pil = pilotOf(it);
    return `${RE}<div class="re" data-modal data-stand="1" style="background:linear-gradient(transparent 70%,rgba(4,5,8,.85))">${standBtn}${it.frame === 'beetle' ? `<button class="pointer-events-auto g-galbtn" onclick="sendAction('title',{gal:'chimes'})" style="position:absolute;left:50%;transform:translateX(-50%);top:4vh;background:#171420ed;color:#ffd784;box-shadow:0 0 0 1px #bd984a;padding:8px;font:bold 12px monospace;z-index:4">HALO GUARD · F / ${face.RB}</button>` : ''}${it.art === "armory" ? `<button class="pointer-events-auto g-galbtn" onclick="sendAction('title',{gal:'anim'})" style="position:absolute;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px);top:calc(4vh + 52px);padding:10px 16px;background:rgba(6,8,12,.75);border:0;box-shadow:0 0 0 2px ${s.galAnim ? "#ffd84a" : "#6c7686"};color:${s.galAnim ? "#ffd84a" : "#e8e4dc"};font-size:15px;letter-spacing:.16em;cursor:pointer;z-index:3">${s.galAnim ? "■ STOP" : "▶ ANIMATE"}</button>` : ""}${galMan}${specSheet(it)}
    ${arrow("prev", "◀", "left:24px")}${arrow("next", "▶", "right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px)")}
    <div style="position:absolute;left:0;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);padding-left:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);bottom:118px;text-align:center;font-size:26px;letter-spacing:.14em;text-shadow:0 2px 8px #000">${it.name}</div>
    <div style="position:absolute;left:0;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);padding-left:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);bottom:92px;text-align:center;font-size:15px;letter-spacing:.14em;color:${pil ? "#ffd84a" : "#8a8680"};text-shadow:0 2px 8px #000">${it.ship ? `<span style="color:#ffd84a">SKS ARCADIA · HOME SHIP OF THE PILOTS</span>` : pil ? `PILOT · ${pil.name}` : "PILOT · not yet on file"}</div>
    <div style="position:absolute;left:50%;bottom:38px;transform:translateX(-50%);display:flex;gap:6px;max-width:80vw;overflow:hidden">${thumbs}</div>
    <div style="position:absolute;left:0;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);padding-left:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);bottom:16px;text-align:center;font-size:13px;letter-spacing:.14em;color:#8a8680">A/D or D-PAD flips · RIGHT STICK turns · ${face.A} closer · ${face.LT} or SHIFT back · ${face.Y} card art · ${face.B} back</div></div>`; }
  const playBtn = it.cine ? `<button class="pointer-events-auto" onclick="sendAction('title',{cine:'open'})" style="position:absolute;left:50%;top:calc(4vh + min(33vh,40vw));transform:translate(-50%,-50%);padding:16px 34px;background:#0c1220ee;border:0;box-shadow:0 0 0 3px #ffd84a,5px 5px 0 #000;color:#ffd84a;font-size:26px;letter-spacing:.16em;cursor:pointer;z-index:4">▶ PLAY CINEMATIC</button>` : "";
  const pilC = pilotOf(it), pilCard = pilC?.card && !(innerHeight<=620 && innerWidth>innerHeight) ? `<div class="g-bio" style="position:absolute;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px);top:calc(4vh + 56px);width:min(17vw,250px);z-index:3;text-align:center"><img decoding="async" src="${pilC.card}" alt="${pilC.name}" style="width:100%;aspect-ratio:3/4;object-fit:cover;display:block;box-shadow:0 0 0 2px #0a0c10,0 0 0 4px #ffd84a,0 12px 40px rgba(0,0,0,.8)"><div style="margin-top:8px;font-size:13px;letter-spacing:.14em;color:#ffd84a">PILOT</div><div style="font-size:15px;letter-spacing:.08em">${pilC.name}</div><div style="margin-top:4px;font-size:12px;color:#8a8680">${pilC.note ?? ""}</div></div>` : ""; // the pilot's card beside the mech (creator 2026-11-27)
  return `${RE}<div class="re g-show" data-modal style="background:radial-gradient(60% 50% at 30% 30%,rgba(31,58,147,.35),transparent 70%),rgba(6,4,14,.94)">${G_ENV}${standBtn}${playBtn}${galMan}${pilCard}${specSheet(it)}
    <style>.gdentry{position:absolute;left:24px;bottom:138px;z-index:7;pointer-events:auto;border:2px solid #71dcff;color:#aeeaff;background:#08182a;padding:8px 12px;font-weight:bold;font-size:14px;letter-spacing:.1em;cursor:pointer}@media(max-width:660px),(max-height:450px){.gdentry{left:auto;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 12px);bottom:95px;padding:7px;font-size:12px}}.g-bio{box-sizing:border-box;max-height:calc(86vh - 162px);overflow:auto;pointer-events:auto;background:#080d19ee;border:1px solid #395068;scrollbar-width:thin;padding:8px;overscroll-behavior:contain}
.g-bio img{max-height:31vh;object-position:50% 20%}
.g-bio div{overflow-wrap:anywhere}.g-bio>div:last-child{color:#bcc9d8!important}
.re.g-show>.g-galarrow{width:clamp(34px,4vw,56px)!important;height:70px!important;top:45%!important}
.re.g-show>.g-galarrow:last-of-type{right:calc(50% - min(32vh,25vw) - 5vw)!important}
.re.g-show>.g-galarrow:nth-last-of-type(2){left:calc(50% - min(32vh,25vw) - 5vw)!important}
.re.g-show>.g-photo{height:min(64vh,50vw)!important}
.re.g-show>.g-label{top:calc(4vh + min(64vh,50vw) + 10px)!important;font-size:clamp(14px,2.35vh,22px)!important;left:21%!important;right:21%!important;padding:0!important}
@media(max-width:1420px){.re.g-show>.g-bio{right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 14px)!important;width:calc(20vw - 76px)!important}}
@media(max-width:790px),(orientation:portrait){
.re.g-show{--card:min(74vw,46vh);--gx:calc(50% - 16px)}
.re.g-show>.g-photo{height:var(--card)!important;top:57px!important;left:var(--gx)!important}
.re.g-show>.g-bio{top:calc(166px + var(--card))!important;width:auto!important;left:14px;right:66px!important;max-height:calc(100vh - var(--card) - 317px);text-align:left!important;padding:6px 9px;font-size:12px}
.re.g-show>.g-bio img{float:left;margin:0 12px 0 0;width:clamp(36px,12vw,90px)!important;max-height:calc(100vh - var(--card) - 333px)}
.re.g-show>.g-bio>div{margin-top:0!important;font-size:12px!important}
.re.g-show>.g-label{top:calc(61px + var(--card))!important;left:8px!important;right:56px!important;letter-spacing:.04em!important;font-size:15px!important;line-height:1.15}
.re.g-show>.g-galarrow,.re.g-show>.g-stand{top:calc(122px + var(--card))!important;width:42px!important;height:40px!important;line-height:1!important;font-size:16px!important;padding:3px!important}
.re.g-show>.g-galarrow:nth-last-of-type(2){left:18px!important}
.re.g-show>.g-galarrow:last-of-type{right:66px!important}
.re.g-show>.g-stand{left:calc(50% - 24px)!important;right:auto!important;transform:translate(-50%,-50%)!important;width:148px!important;font-size:13px!important}
.re.g-show>.gdentry{left:auto!important;right:63px!important;bottom:96px!important;font-size:12px!important}
.re.g-show>.g-galman{left:10px!important;bottom:96px!important;top:auto!important}
.re.g-show>.g-galman button{padding:6px!important;font-size:12px!important}
}
@media(max-height:620px) and (orientation:landscape){
.re.g-show>.g-bio{display:none!important}.re.g-show>.g-photo{height:59vh!important;left:50%!important;top:3vh!important}
.re.g-show>.g-label{top:64vh!important;left:24%!important;right:22%!important;font-size:13px!important}
.re.g-show>.g-stand{left:auto!important;right:70px!important;top:8px!important;width:auto!important;transform:none!important}
.re.g-show>.g-galarrow{top:36vh!important;height:44px!important}
.re.g-show>.g-galarrow:last-of-type{right:18%!important}.re.g-show>.g-galarrow:nth-last-of-type(2){left:18%!important}
.re.g-show>.gdentry{left:auto!important;right:60px!important;bottom:48px!important;font-size:11px!important}
.re.g-show>.g-galman{left:10px!important;top:auto!important;bottom:48px!important}
.re.g-show>.g-galman button{padding:5px!important;font-size:11px!important}
.re.g-show>.g-teasers{bottom:2px!important}.re.g-show>.g-teasers button{height:34px!important;width:34px!important;min-height:30px!important}
.re.g-show>div:last-child{display:none}
}
</style><button class="gdentry" onclick="sendAction('title',{gal:'gods'})">GODMECHS · F</button>
    <div class="pointer-events-auto g-photo" onclick="const r=this.getBoundingClientRect();sendAction('title',{gal:'zoom',at:{x:Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(event.clientY-r.top)/r.height))}})" style="position:absolute;left:50%;top:4vh;height:min(66vh,80vw);aspect-ratio:1/1;transform:translateX(-50%);overflow:hidden;cursor:${z > 1 ? "zoom-out" : "zoom-in"};box-shadow:0 0 0 2px #0a0c10,0 0 0 4px #6c7686,0 18px 60px rgba(0,0,0,.8)">
      <img decoding="async" src="${it.card}" alt="${it.name}" style="width:100%;height:100%;object-fit:contain;display:block;transform:scale(${z})${it.flip ? " scaleX(-1)" : ""};transform-origin:${(p.x * 100).toFixed(1)}% ${(p.y * 100).toFixed(1)}%;transition:transform .25s ease-out,transform-origin .25s ease-out"></div>
    ${arrow("prev", "◀", "left:max(24px,calc(50% - 33vh - 84px))")}${arrow("next", "▶", "right:max(calc(var(--spawn-chrome-reservation-right-inset,50px) + 24px),calc(50% - 33vh - 84px))")}
    <div class="g-label" style="position:absolute;left:0;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);padding-left:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);top:calc(4vh + min(66vh,80vw) + 8px);text-align:center;font-size:22px;letter-spacing:.14em">${it.name} <span style="font-size:14px;color:#8a8680">${i + 1} / ${G.length}${z > 1 ? ` · ZOOM ${z}x` : ""}</span></div>
    <div class="g-teasers" style="position:absolute;left:50%;bottom:38px;transform:translateX(-50%);display:flex;gap:6px;max-width:80vw;overflow:hidden">${thumbs}</div>
    <div style="position:absolute;left:0;right:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);padding-left:calc(var(--spawn-chrome-reservation-right-inset,50px) + 8px);bottom:16px;text-align:center;font-size:13px;letter-spacing:.14em;color:#8a8680">${it.cine ? `${face.A}, SPACE or CLICK plays the cinematic` : z > 1 ? `STICK, WASD or D-PAD pans · ${face.A} zooms in · ${face.LT} or SHIFT zooms out` : `A/D, STICK or D-PAD flips · ${face.A}, SPACE or CLICK zooms in`} · ${face.Y} 3D stand · H or ${face.B} back</div></div>`;
}
}
