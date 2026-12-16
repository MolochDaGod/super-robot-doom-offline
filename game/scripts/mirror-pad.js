// the mirror hall's way home (creator 2026-12-03): step on, you're carried back to the place the creator warp brought you from
export function onTriggerEnter(ctx, other) {
  if (!other?.tags?.includes("player")) return;
  const from = other.state?.mirrorFrom;
  ctx.cross(other, from && from !== "mirror" ? from : "main");
}
