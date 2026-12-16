// builtin/fx for the offline runtime (original code): build an FX program string from parts.
export function pop(name, attrs = {}) { return "pop " + name + " " + Object.entries(attrs).map(([k, v]) => `${k}=${v}`).join(" "); }
export function fx(...pops) { return "fx\n" + pops.join("\n"); }
