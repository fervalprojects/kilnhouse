import { rig } from "@/lib/rig";

/** The pint glass, in units of its own height: 0 is the counter, 1 the rim. */
export const BOTTOM = 0.085; // the thick base
export const WALL = 0.014;
/** Where the top of the head ends up. */
const FULL = 0.945;
const HEAD = 0.092;
const HEAD_CM = 1.4;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smoothstep = (value: number, from: number, to: number) => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};

/** Outside of the glass: it widens towards the top and bulges under the rim. */
export const radiusAt = (y: number) => 0.195 + 0.083 * y + 0.02 * Math.exp(-(((y - 0.77) / 0.06) ** 2));

/** The same for shaders, on the inside. */
export const innerRadius = /* glsl */ `
  float innerRadius(float y) {
    return mix(0.195, 0.278, y) + 0.02 * exp(-pow((y - 0.77) / 0.06, 2.0)) - ${WALL.toFixed(4)};
  }
`;

/** What's in the glass at some point of the pour, from 0 to 1. The counterpart of the
 *  stream: filling starts when its front lands and ends when its tail does. */
export function contents(pour: number) {
  const top = BOTTOM + (FULL - BOTTOM) * smoothstep(pour, 0.09, 0.97);
  const foam = smoothstep(pour, 0.08, 0.96);
  return {
    /** Top of the head and of the beer under it, in glass units. */
    top,
    level: Math.max(BOTTOM, top - HEAD * foam - 0.008),
    /** Part of the inside that's filled, head included. */
    fill: (top - BOTTOM) / (1 - BOTTOM),
    headCm: HEAD_CM * foam,
  };
}

/** Parts of the fall, from the lip (0) to the beer (1), between which there's beer. */
export function stream(pour: number) {
  const front = Math.min(1, pour / 0.1);
  const tail = clamp01((pour - 0.88) / 0.09);
  return { front, tail };
}

/** Shared by the can, the glass and the copy. The scene writes `amount`, rig.pour damped,
 *  so that the meter and the beer always agree. Cans.tsx writes `lip`. */
export const pouring = {
  amount: 0,
  /** Lowest point of the active can's rim, in the world. */
  lip: { x: 0, y: 0, z: 0 },
};

/** Where the glass stands. `width` and `height` are the visible size at z = 0, `centreY`
 *  the middle of the pinned panel. */
export function placeGlass(width: number, height: number, centreY: number) {
  const size = rig.glassH * height;
  return { x: rig.glassX * width, base: centreY + rig.glassY * height - size / 2, size };
}

/** Where the can's lip is held, relative to the glass: over the rim and inside it. */
export const LIP = { x: 0.15, y: 1.07 };
