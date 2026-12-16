// SRD cockpit-glass design system: tokens (ui-theme.yml) -> CSS variables -> components.
// Components: .g-env (aurora + canopy grid backdrop), .re-box / .g-panel (glass panel), .re-item (row: hover/focus/selected/disabled),
// .g-chip (status), .g-card (art card + caption), .g-legend (control strip). Phones (coarse pointer) and reduced-motion get opaque, still versions.
import T from "./data/ui-theme.yml";
const P = T.palette, R = T.roles, G = T.glass, Y = T.type, M = T.motion, S = T.space;
const vars = [
  ...Object.entries(P).map(([k, v]) => `--p-${k}:${v}`),
  ...Object.entries(R).map(([k, v]) => `--c-${k}:${v}`),
  `--g-tint:${G.tint}`, `--g-tint2:${G.tintStrong}`, `--g-edge:${G.edge}`, `--g-edge2:${G.edgeSoft}`, `--g-shine:${G.shine}`, `--g-cut:${G.cut}`,
  `--t-family:${Y.family}`, `--t-track:${Y.track}`, `--t-item:${Y.item}`, `--t-label:${Y.label}`, `--t-title:${Y.title}`,
  `--s-pad:${S.pad}`, `--s-gap:${S.gap}`, `--s-edge:${S.edge}`,
  `--m-fast:${M.fast}`, `--m-base:${M.base}`, `--m-slow:${M.slow}`, `--m-ease:${M.ease}`, `--m-drift:${M.drift}`,
].join(";");
const CUT = "polygon(var(--g-cut) 0,100% 0,100% calc(100% - var(--g-cut)),calc(100% - var(--g-cut)) 100%,0 100%,0 var(--g-cut))";
// gold corner ticks on the two chamfers, drawn as background layers (no filters, no svg: iPhone-safe)
const TICKS = "linear-gradient(135deg,transparent 9px,var(--c-accent) 9px 11px,transparent 11px) top left/22px 22px no-repeat,linear-gradient(315deg,transparent 9px,var(--c-accent) 9px 11px,transparent 11px) bottom right/22px 22px no-repeat";
export const G_CSS = `<style>
:root,.re,#hud{${vars}}
.re{font-family:var(--t-family)!important;color:var(--c-text)}
.re-box,.re-box *{scrollbar-width:thin;scrollbar-color:rgba(246,193,119,.55) transparent}.re-box{overflow-x:hidden!important}.re-box::-webkit-scrollbar{width:6px;height:6px}.re-box::-webkit-scrollbar-thumb{background:rgba(246,193,119,.55)}.re-box::-webkit-scrollbar-track{background:transparent}
.re-box,.g-panel{position:relative;background:${TICKS},linear-gradient(180deg,var(--g-shine),transparent 38%),var(--g-tint)!important;clip-path:${CUT};box-shadow:inset 0 0 0 1px var(--g-edge),inset 0 1px 0 rgba(255,255,255,.22),inset 0 -24px 40px rgba(0,0,0,.25)!important}
.re-item{position:relative;color:var(--c-textDim)!important;letter-spacing:var(--t-track);transition:color var(--m-fast),background var(--m-fast),transform var(--m-base) var(--m-ease);white-space:nowrap}
.re-item:hover:not(.on):not(.off){color:var(--c-text)!important;background:linear-gradient(90deg,rgba(246,193,119,.10),transparent)!important}
.re-item.on{color:#fff!important;transform:translateX(6px);background:linear-gradient(90deg,rgba(246,193,119,.30),rgba(246,193,119,.06) 70%,transparent)!important;box-shadow:inset 0 0 0 1px rgba(246,193,119,.55),inset 4px 0 var(--c-accent),0 0 22px rgba(246,193,119,.22)!important;text-shadow:0 0 12px rgba(246,193,119,.55),2px 2px 0 #000!important}
.re-item.on::before{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,rgba(255,240,200,.35) 48%,transparent 62%);transform:translateX(-100%);animation:gSweep .55s var(--m-ease) forwards;pointer-events:none}
.re-item .cur{color:var(--c-accent)!important}
.re-item.off{color:var(--c-textMute)!important}
.g-chip{display:inline-flex;align-items:center;gap:6px;margin-left:auto;padding:3px 10px;font-size:var(--t-label);letter-spacing:.14em;color:var(--chip,var(--c-accent));background:color-mix(in srgb,var(--chip,var(--c-accent)) 12%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--chip,var(--c-accent)) 65%,transparent);clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px);white-space:nowrap;text-shadow:none!important}
.g-stat{display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 10px;min-width:0;flex:1 1 72px;max-width:100%;box-sizing:border-box;background:rgba(10,8,20,.55);box-shadow:inset 0 0 0 1px var(--g-edge2);clip-path:polygon(6px 0,100% 0,100% calc(100% - 6px),calc(100% - 6px) 100%,0 100%,0 6px)}
.g-stat i{font-style:normal;font-size:11px;letter-spacing:.16em;color:var(--c-info)}.g-stat b{font-weight:600;font-size:17px;color:var(--c-accent);letter-spacing:.04em;white-space:normal;overflow-wrap:anywhere;text-align:center}
.g-env{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:-1}
.g-env::before{content:"";position:absolute;inset:-25%;background:radial-gradient(40% 30% at 25% 30%,rgba(31,58,147,.55),transparent 70%),radial-gradient(35% 28% at 75% 65%,rgba(224,123,57,.32),transparent 70%),radial-gradient(30% 25% at 60% 20%,rgba(120,60,200,.35),transparent 70%);animation:gDrift var(--m-drift) ease-in-out infinite alternate;will-change:transform}
.g-env::after{content:"";position:absolute;inset:0;background:repeating-linear-gradient(60deg,rgba(154,216,255,.06) 0 1px,transparent 1px 34px),repeating-linear-gradient(-60deg,rgba(154,216,255,.06) 0 1px,transparent 1px 34px),repeating-linear-gradient(0deg,rgba(154,216,255,.04) 0 1px,transparent 1px 30px);-webkit-mask-image:radial-gradient(80% 70% at 35% 50%,#000,transparent);mask-image:radial-gradient(80% 70% at 35% 50%,#000,transparent)}
.g-card{position:relative;display:flex;flex-direction:column;overflow:hidden;animation:gCardIn var(--m-slow) var(--m-ease)}
.g-card .g-art{position:relative;flex:1 1 auto;min-height:0;overflow:hidden;background:#05040a}
.g-card .g-art img{position:absolute;left:-6%;top:-6%;width:112%;height:112%;max-width:none;object-fit:cover;animation:gParallax 18s ease-in-out infinite alternate;will-change:transform}
.g-card .g-art.contain img{left:4%;top:4%;width:92%;height:92%;object-fit:contain;background:radial-gradient(circle,#2b1b3d,#05040a)}
.g-card .g-art::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 55%,rgba(10,8,20,.85)),linear-gradient(90deg,rgba(10,8,20,.35),transparent 30%)}
.g-cap{flex:none;display:flex;align-items:center;gap:var(--s-gap);padding:12px 18px;flex-wrap:wrap}
.g-kicker{font-size:var(--t-label);letter-spacing:.24em;color:var(--c-info)}
.g-name{font-size:clamp(20px,3.4vh,32px);letter-spacing:.1em;color:var(--c-accent);line-height:1.05}
.g-note{font-size:clamp(13px,1.8vh,16px);color:var(--c-textDim);letter-spacing:.03em}
.g-legend{display:flex;justify-content:center;align-items:center;gap:28px;padding:8px 18px;font-size:13px;letter-spacing:.16em;color:var(--c-textDim)}
.g-legend b{display:inline-grid;place-items:center;width:22px;height:22px;padding:0;margin-right:6px;border-radius:11px;font-family:Arial,Helvetica,sans-serif;font-weight:800;font-size:13px;line-height:1;letter-spacing:0;text-shadow:none;-webkit-font-smoothing:antialiased;color:#0a0814;background:var(--c-accent)}
.g-legend b.a{background:#3cff7a}.g-legend b.b{background:#ff5a5a}
.g-title{font-size:var(--t-title);letter-spacing:.08em;font-weight:700;color:var(--c-title);background:linear-gradient(180deg,#ffd0c0 0%,#ff4a3a 38%,#a3140c 62%,#ff6a4a 100%);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;filter:none;text-shadow:none!important}
.g-title-wrap{position:relative;padding-bottom:6px}.g-title-wrap::after{content:"";position:absolute;left:0;bottom:0;width:72%;height:2px;background:linear-gradient(90deg,var(--c-accent),transparent)}
.g-sub{font-size:13px;letter-spacing:.32em;color:var(--c-accent);margin-top:6px}
#hud .bar{background:linear-gradient(180deg,rgba(255,255,255,.10),transparent 40%),var(--g-tint2)!important;box-shadow:inset 0 1px 0 var(--g-edge),0 -1px 0 rgba(0,0,0,.6)!important}
#hud .cell{background:rgba(8,6,16,.55)!important;box-shadow:inset 0 0 0 1px var(--g-edge2),inset 0 8px 14px rgba(0,0,0,.35)!important}
#hud .slot{background:rgba(8,6,16,.5)!important;box-shadow:inset 0 0 0 1px rgba(154,148,166,.18)!important;transition:transform var(--m-fast) var(--m-ease)}
#hud .slot.on{background:linear-gradient(180deg,rgba(246,193,119,.35),rgba(246,193,119,.08))!important;box-shadow:inset 0 0 0 1px var(--c-accent),0 0 14px rgba(246,193,119,.35)!important;transform:translateY(-2px)}
.fm{background:radial-gradient(60% 50% at 30% 30%,rgba(31,58,147,.35),transparent 70%),radial-gradient(50% 40% at 80% 75%,rgba(224,123,57,.18),transparent 70%),rgba(6,4,14,.92)!important;font-family:var(--t-family)!important}
.fm-list{padding:8px 6px;background:${TICKS},var(--g-tint););clip-path:${CUT};box-shadow:inset 0 0 0 1px var(--g-edge);scrollbar-width:thin;scrollbar-color:rgba(246,193,119,.55) transparent}
.fm-g{color:var(--c-info)!important;border-bottom:1px solid var(--g-edge2)!important}
.fm-u{color:var(--c-textDim)!important;transition:background var(--m-fast),color var(--m-fast)}.fm-u:hover{color:var(--c-text)!important;background:rgba(246,193,119,.08)!important}
.fm-u.on{background:linear-gradient(90deg,rgba(246,193,119,.35),rgba(246,193,119,.05))!important;color:#fff!important;box-shadow:inset 3px 0 var(--c-accent)}
.fm-art{clip-path:${CUT};box-shadow:inset 0 0 0 1px var(--g-edge)!important}
.fm-call{background:var(--g-tint2)!important;}
.fm-line{background:var(--g-tint)!important;box-shadow:inset 3px 0 var(--c-info),inset 0 0 0 1px var(--g-edge2)!important}
.fm-side{scrollbar-width:thin;scrollbar-color:rgba(246,193,119,.55) transparent}
.g-rec{background:${TICKS},linear-gradient(180deg,var(--g-shine),transparent 30%),var(--g-tint2)!important;clip-path:${CUT};box-shadow:inset 0 0 0 1px var(--g-edge)!important;font-family:var(--t-family);color:var(--c-text)!important}
.g-rec td{padding:4px 6px;border-bottom:1px solid rgba(246,193,119,.10)}
.card{clip-path:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);transition:transform var(--m-base) var(--m-ease),filter var(--m-fast)!important}.card:hover{filter:brightness(1.12)}
.card img{transition:transform var(--m-slow) var(--m-ease)}.card[data-on]:not([data-on=""]) img{transform:scale(1.05)}
.g-hangar{scrollbar-width:thin;scrollbar-color:rgba(246,193,119,.55) transparent;background:radial-gradient(60% 50% at 30% 25%,rgba(31,58,147,.45),transparent 70%),radial-gradient(50% 40% at 80% 80%,rgba(224,123,57,.22),transparent 70%),rgba(6,4,14,.93)!important}
.g-hangar .card{background:linear-gradient(180deg,var(--g-shine),transparent 40%),var(--g-tint)!important;clip-path:${CUT};transition:transform var(--m-fast,.12s) var(--m-ease,ease)}
.g-hangar .card[data-on=""]{box-shadow:inset 0 0 0 1px var(--g-edge),inset 0 1px 0 rgba(255,255,255,.18)!important}
.g-hangar .card:not([data-on=""]){box-shadow:inset 0 0 0 2px var(--c-gold,#f6c177),0 0 28px rgba(246,193,119,.45)!important}
.g-galbtn{background:linear-gradient(180deg,var(--g-shine),transparent 45%),var(--g-tint)!important;);clip-path:${CUT};box-shadow:inset 0 0 0 1px var(--g-edge)!important}
@keyframes gSweep{to{transform:translateX(100%)}}
@keyframes gDrift{0%{transform:translate(0,0) rotate(0)}100%{transform:translate(6%,-4%) rotate(8deg)}}
@keyframes gParallax{0%{transform:translate(0,0) scale(1)}100%{transform:translate(-2.5%,-1.5%) scale(1.03)}}
@keyframes gCardIn{from{opacity:0;transform:translateX(18px) perspective(900px) rotateY(-4deg)}to{opacity:1;transform:none}}
@media (pointer:coarse){.re-box,.g-panel,#hud .bar{background:${G.fallback}!important}.g-env::before,.g-card .g-art img{animation:none!important}}
@media (prefers-reduced-motion:reduce){.g-env::before,.g-card .g-art img,.re-item.on::before,.g-card{animation:none!important}.re-item.on{transform:none}}
</style>`;
export const G_ENV = `<div class="g-env"></div>`;
export const MODE_ART = T.modeArt;
export const UI_SOUND = T.sound;
const esc = (x) => String(x ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
// the art card: the selected row's painting, its name, what it is, and live stat chips
export function artCard(id, item, extraChips = []) {
  const A = T.modeArt[id] ?? T.modeArt.battle, chips = [...(A.chips ?? []), ...extraChips];
  return `<div id="gcard-${esc(id)}" class="g-panel g-card" style="height:100%"><div class="g-art${A.fit === "contain" ? " contain" : ""}"><img decoding="async" src="${A.img}" alt="${esc(item?.label ?? id)}" loading="lazy"></div>
  <div class="g-cap"><div style="flex:1 1 220px;min-width:0"><div class="g-kicker">${esc(A.kicker ?? "")}</div><div class="g-name">${esc(item?.label ?? "")}</div><div class="g-note">${item?.note ?? ""}</div></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;flex:1 1 220px;min-width:0">${chips.map(([k, v]) => `<div class="g-stat"><i>${esc(k)}</i><b>${esc(v)}</b></div>`).join("")}</div></div></div>`;
}
export const LEGEND = face => `<div class="g-panel g-legend"><span><b><svg viewBox="0 0 16 16" width="14" height="14"><path d="M6 1h4v5h5v4h-5v5H6v-5H1V6h5z" fill="#0a0814"/></svg></b>W/S · D-PAD MOVE</span><span><b class="a" style="background:${face.ink[3]}">${face.A}</b>SPACE · CLICK CHOOSE</span><span><b class="b" style="background:${face.ink[2]}">${face.B}</b>H BACK</span></div>`;
