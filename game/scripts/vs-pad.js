// a launch pad between the Neptune surface and THE PIT: step on, you're carried across. state.to = the place
export function onTriggerEnter(ctx, other) {
  if (!other?.tags?.includes("player")) return;
  const to = ctx.self.state?.to; if (!to) return;
  const v = other.velocity; if (v && Math.hypot(v.x, v.z) > 40) return; // blasting past at mach: the pad lets you through (creator 11-19)
  ctx.cross(other, to);
}
