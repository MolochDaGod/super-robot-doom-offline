// one twig spray per card: a stem at the foot, shoots forking up, leaves each with its own shade. ?kind=broad|small|needle
export const meta = { filter: "linear", wrap: "clamp" };
export function texture(ctx) {
  const S = 512, g = ctx.canvas(S, S), R = () => ctx.random(), kind = ctx.params.kind ?? "broad";
  g.clearRect(0, 0, S, S);
  const leaf = (x, y, a, len, wid, l) => {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `hsl(${95 + R() * 25}, ${45 + R() * 20}%, ${l}%)`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(wid, -len * 0.45, 0, -len); g.quadraticCurveTo(-wid, -len * 0.45, 0, 0); g.fill();
    g.strokeStyle = `hsla(90, 40%, ${l + 12}%, .5)`; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len * 0.9); g.stroke();
    g.restore();
  };
  const shoot = (x0, y0, ang, len, depth) => {
    const x1 = x0 + Math.sin(ang) * len, y1 = y0 - Math.cos(ang) * len;
    g.strokeStyle = "#4a3a22"; g.lineWidth = Math.max(1.5, 5 - depth * 1.5); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const n = kind === "small" ? 9 : 6;
    for (let i = 1; i <= n; i++) {
      const t = i / n, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t, side = i % 2 ? 1 : -1;
      const L = kind === "small" ? 26 + R() * 14 : 46 + R() * 26, W = kind === "small" ? 12 : 17;
      leaf(px, py, ang + side * (0.7 + R() * 0.5), L, W, 20 + R() * 28 + t * 8);
    }
    leaf(x1, y1, ang, kind === "small" ? 30 : 52, kind === "small" ? 12 : 17, 38 + R() * 12);
    if (depth < 2) for (let k = 0; k < 2; k++) shoot(x0 + (x1 - x0) * (0.35 + k * 0.3), y0 + (y1 - y0) * (0.35 + k * 0.3), ang + (k ? 0.6 : -0.6) + (R() - 0.5) * 0.3, len * 0.6, depth + 1);
  };
  // a fixed count of shoots: no pixel readback (the old coverage check read the whole canvas back per shoot and stalled the frame)
  const N = kind === "small" ? 5 : 4;
  for (let k = 0; k < N; k++) shoot(S / 2 + (R() - 0.5) * 120, S - 10, (R() - 0.5) * 0.9, 230 + R() * 80, 0);
}
