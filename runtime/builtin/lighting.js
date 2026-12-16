// builtin/lighting for the offline runtime (original code): the sun as shading nodes.
import { uniform } from "three/tsl";
import { Vector3, Color } from "three";
export const sunDirection = uniform(new Vector3(0.3, 0.8, 0.2).normalize());
export const sunRadiance = uniform(new Color(1, 0.95, 0.85));
export const wet = uniform(0);
export const rain = uniform(0);
