import type { Pose } from "./rig";

type Glass = { x: number; y: number; h: number };

export type PoseSet = {
  hero: Pose;
  dive: Pose;
  /** Under the surface, next to the copy. */
  sunk: Pose;
  read: Pose;
  storm: Pose;
  cold: Pose;
  /** Standing on the bar, next to the glass. */
  counter: Pose;
  /** Over the glass. From there rig.lock holds it by its lip. */
  pour: Pose;
  range: Pose;
  glass: Glass;
  /** Height of the light that reads the can. Meanwhile it decides the can's y. */
  readLine: number;
};

// The front faces the camera whenever ry is a multiple of a full turn, and the printed
// back panel half a turn later.
const TURN = Math.PI * 2;
/** The mouth is on the label's side of the lid; this brings it round to the glass. */
const MOUTH_LEFT = TURN * 2 - 1.2;

const desktop: PoseSet = {
  hero: { x: 0, y: -0.02, s: 0.74, rx: 0.06, ry: -0.3, rz: 0.12 },
  dive: { x: 0, y: 0.01, s: 0.64, rx: 0.3, ry: 0.45, rz: -0.24 },
  sunk: { x: 0.23, y: -0.07, s: 0.7, rx: 0.1, ry: TURN + 0.25, rz: 0.2 },
  read: { x: 0.25, y: 0, s: 1.5, rx: 0, ry: TURN * 1.5 - 0.25, rz: 0.04 },
  storm: { x: 0, y: 0, s: 0.6, rx: 0.1, ry: TURN * 2 - 0.35, rz: -0.1 },
  cold: { x: -0.22, y: -0.06, s: 0.69, rx: 0, ry: TURN * 2 - 0.15, rz: -0.05 },
  counter: { x: 0.19, y: -0.2, s: 0.44, rx: 0, ry: TURN * 2 - 0.3, rz: 0 },
  pour: { x: 0.15, y: 0.22, s: 0.44, rx: 0, ry: MOUTH_LEFT, rz: 1.8 },
  range: { x: 0, y: 0.06, s: 0.42, rx: 0.1, ry: TURN * 3, rz: 0.12 },
  glass: { x: 0, y: -0.19, h: 0.46 },
  readLine: 0.05,
};

const mobile: PoseSet = {
  hero: { x: 0, y: -0.11, s: 0.42, rx: 0.06, ry: -0.3, rz: 0.12 },
  dive: { x: -0.05, y: 0.02, s: 0.42, rx: 0.3, ry: 0.45, rz: -0.24 },
  sunk: { x: 0.13, y: 0.14, s: 0.4, rx: 0.1, ry: TURN + 0.2, rz: 0.2 },
  read: { x: 0, y: 0.2, s: 0.92, rx: 0, ry: TURN * 1.5 - 0.25, rz: 0.04 },
  storm: { x: 0, y: 0, s: 0.46, rx: 0.1, ry: TURN * 2 - 0.35, rz: -0.1 },
  cold: { x: 0, y: 0.13, s: 0.42, rx: 0, ry: TURN * 2 - 0.15, rz: -0.05 },
  counter: { x: 0.28, y: 0.005, s: 0.28, rx: 0, ry: TURN * 2 - 0.3, rz: 0 },
  pour: { x: 0.2, y: 0.29, s: 0.26, rx: 0, ry: MOUTH_LEFT, rz: 1.8 },
  range: { x: 0, y: 0.08, s: 0.3, rx: 0.1, ry: TURN * 3, rz: 0.12 },
  glass: { x: -0.07, y: 0.015, h: 0.3 },
  readLine: 0.26,
};

// Less height to share with the copy, so the can shrinks and moves up.
const shortMobile: PoseSet = {
  ...mobile,
  read: { ...mobile.read, s: 1 },
  counter: { ...mobile.counter, y: 0.005, s: 0.25 },
  pour: { ...mobile.pour, y: 0.26, s: 0.25 },
  glass: { x: -0.04, y: 0.015, h: 0.27 },
  readLine: 0.27,
};

/** What has a fixed size on phones, in pixels from the top or the bottom of the screen. */
const UNDER_NAV = 92;
const UNDER_TAG = 126;
const HERO_COPY = 178;
const DIVE_COPY = 242;

/** Upright screens are from 1.4 to 2.2 times as tall as they're wide, but the copy on them
 *  hardly changes size: here the can gets what's left between two lines. */
function upright(width: number, height: number): PoseSet {
  const base = width < 768 && height / width < 1.95 ? shortMobile : mobile;
  const between = (top: number, bottom: number, largest: number) => {
    // A bit more than its height, because it leans.
    const s = Math.min(largest, (bottom - top) / height / 1.05);
    return { s, y: 0.5 - (top + bottom) / 2 / height };
  };
  return {
    ...base,
    hero: { ...base.hero, ...between(height * 0.39, height - HERO_COPY, 0.46) },
    sunk: { ...base.sunk, ...between(UNDER_NAV - 8, height * 0.93 - DIVE_COPY, 0.4) },
    // At the right, and the splats around it.
    storm: { ...base.storm, x: 0.22, ...between(UNDER_NAV, UNDER_NAV + height * 0.38, 0.36) },
    cold: { ...base.cold, ...between(UNDER_TAG, height * 0.61, 0.42) },
    // On its side it has to fit in the width.
    pour: { ...base.pour, s: Math.min(base.pour.s, (0.45 * width) / height) },
  };
}

// A phone on its side: the nav takes a fifth of the height.
const squat: PoseSet = {
  ...desktop,
  hero: { ...desktop.hero, y: -0.08, s: 0.62 },
  dive: { ...desktop.dive, y: -0.07 },
  cold: { ...desktop.cold, y: -0.1, s: 0.62 },
  counter: { ...desktop.counter, y: -0.25, s: 0.38 },
  pour: { ...desktop.pour, y: 0.12, s: 0.38 },
  glass: { x: 0, y: -0.245, h: 0.39 },
};

export function pickPoses(width: number, height: number): PoseSet {
  if (width >= 768 && width >= height) {
    const poses = height < 560 ? squat : desktop;
    // The can is sized by height; on squarer screens this one would reach the copy.
    const s = Math.min(poses.read.s, (0.9 * width) / height);
    return { ...poses, read: { ...poses.read, s } };
  }
  return upright(width, height);
}
