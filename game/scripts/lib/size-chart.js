// THE SIZE & SPEED CHART (creator 2026-12-08): drawn from lib/data/sizes.yml as one SVG picture, so the gallery and the field manual show it like any card.
import SZ from "./data/sizes.yml";
const COL = { SMALL: "#4ade80", REAL: "#4ad8ff", MEDIUM: "#ffd84a", SUPER: "#ff6a3a" };
const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
let url = null;
export function sizeChartSvg() {
  const R = SZ.rows ?? [], W = 1600, top = 150, rowH = Math.min(52, 820 / Math.max(1, R.length)), H = top + rowH * R.length + 70;
  const hMax = Math.max(...R.map((r) => r.height_m || 0), 1), wMax = Math.max(...R.map((r) => r.walk_ms || 0), 1);
  const X0 = 470, BW = 400, S0 = 1000, SW = 280, M0 = 1380;
  let g = `<rect width="${W}" height="${H}" fill="#06040e"/><rect x="8" y="8" width="${W - 16}" height="${H - 16}" fill="none" stroke="#6c7686" stroke-width="3"/>
<text x="40" y="70" font-family="sans-serif" font-size="44" fill="#ffd84a" letter-spacing="6">SIZE &amp; SPEED CHART</text>
<text x="40" y="108" font-family="sans-serif" font-size="20" fill="#8a8680" letter-spacing="2">every SKS mech, smallest to largest · real height, walk speed on foot, top Mach of the run</text>
<text x="${X0}" y="${top - 12}" font-family="sans-serif" font-size="18" fill="#9ab8e0" letter-spacing="3">HEIGHT</text>
<text x="${S0}" y="${top - 12}" font-family="sans-serif" font-size="18" fill="#9ab8e0" letter-spacing="3">WALK m/s</text>
<text x="${M0}" y="${top - 12}" font-family="sans-serif" font-size="18" fill="#9ab8e0" letter-spacing="3">MACH MAX</text>`;
  R.forEach((r, i) => {
    const y = top + i * rowH, c = COL[r.size] ?? "#ccc", hb = (r.height_m / hMax) * BW, wb = (r.walk_ms / wMax) * SW, mid = y + rowH / 2, fs = Math.min(22, rowH * 0.45);
    if (i % 2) g += `<rect x="20" y="${y}" width="${W - 40}" height="${rowH}" fill="#ffffff08"/>`;
    g += `<text x="40" y="${mid + fs * 0.35}" font-family="sans-serif" font-size="${fs}" fill="#e8e4dc">${esc(r.name)}</text>
<text x="${X0 - 14}" y="${mid + fs * 0.35}" font-family="sans-serif" font-size="${fs * 0.7}" fill="${c}" text-anchor="end" letter-spacing="2">${esc(r.size)}</text>
<rect x="${X0}" y="${y + rowH * 0.22}" width="${hb}" height="${rowH * 0.56}" fill="${c}" opacity=".85"/>
<text x="${X0 + hb + 10}" y="${mid + fs * 0.35}" font-family="sans-serif" font-size="${fs}" fill="#e8e4dc">${r.height_m} m</text>
<rect x="${S0}" y="${y + rowH * 0.22}" width="${wb}" height="${rowH * 0.56}" fill="#9ab8e0" opacity=".75"/>
<text x="${S0 + wb + 10}" y="${mid + fs * 0.35}" font-family="sans-serif" font-size="${fs}" fill="#e8e4dc">${r.walk_ms}</text>
<text x="${M0}" y="${mid + fs * 0.35}" font-family="sans-serif" font-size="${fs}" fill="#ffd84a">${r.mach_max ? `MACH ${r.mach_max}` : "—"}${r.note ? `<tspan fill="#8a8680" font-size="${fs * 0.7}">  ${esc(r.note)}</tspan>` : ""}</text>`;
  });
  g += `<text x="40" y="${H - 28}" font-family="sans-serif" font-size="17" fill="#8a8680">${Object.entries(COL).map(([k, v]) => `<tspan fill="${v}">■ ${k}</tspan>`).join("   ")}   · bigger frames stride farther, never past the speedsters</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${g}</svg>`;
}
// the card shown in game: the chart drawn from sizes.yml and uploaded (Savi 2026-12-08); after an edit to sizes.yml, Savi redraws it and swaps this address
export const SIZE_CHART_PNG = "/cdn/value.555668ca92af369c2798f89061faf28aab7b68a7c4a38bddcc7a8e4cd5c5e445.png";
export function sizeChartUrl() { return SIZE_CHART_PNG; }
export function sizeChartLive() { return (url ??= `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sizeChartSvg())}`); }
export const SIZE_CHART = { get name() { return "SIZE & SPEED CHART"; }, get card() { return sizeChartUrl(); }, chart: true };
