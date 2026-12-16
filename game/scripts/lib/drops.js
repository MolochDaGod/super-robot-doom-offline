import {supply} from "./deck-props.js";
import RULES from "./data/rules.yml";
// Pickups a wreck leaves (creator 2026-11-19: "shouldn't get destroyed nor despawn quite so quickly"): the wreck only
// writes place.state.drops[<its id>]; the place's referee spawns the box, so it isn't the wreck's and doesn't die with it.
export function spawnDrops(ctx) {
  const q = ctx.place.state.drops; if (!q) return;
  for (const k of Object.keys(q)) {
    const d = q[k]; delete q[k]; if (!d) continue;
    ctx.spawn({ tags: ["pickup"], lifetime: RULES.dropLifetime ?? 120, feetPosition: { x: d.x, y: (d.y ?? 0) + 0.4, z: d.z }, ...supply(d.kind) });
  }
}
