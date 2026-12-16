// spawn6 native template "player"
export const player = {
  behavior: ["scripts/humanoid-locomotion.js", "scripts/player.js", "scripts/player-gun.js", "scripts/mech-anim.js", "scripts/theme-music.js", "scripts/war-input.js", "scripts/front-door.js", "scripts/radar.js", "scripts/lock-on.js", "scripts/arcade-body.js", "scripts/command-input.js", "scripts/fight-rec.js", "scripts/touch-pad.js"],
  feetPosition: { x: 0, y: 2, z: 6 },
  physics: { body: "character" },
  tags: ["player"],
};
