/** Can pose. x and y are fractions of the viewport's width and height from its
 *  centre (right and up are positive), s is the can's height as a fraction of the
 *  viewport's height, rotations are radians: ry spins the can about its own axis,
 *  then rx and rz tilt it. */
export type Pose = { x: number; y: number; s: number; rx: number; ry: number; rz: number };

/** Everything the scroll timeline owns. Progress values run from 0 to 1. */
const scrollDriven = {
  x: 0,
  y: 0,
  s: 0.7,
  rx: 0,
  ry: 0,
  rz: 0,

  /** The hero has scrolled away. */
  leave: 0,
  /** The six cans land on their cards (see lib/range). */
  range: 0,
  bubbles: 0,
  /** The beer has risen over the screen. */
  dive: 0,
  /** How solid that beer is; at 0 only the dark page is left. */
  beer: 1,
  /** The page has turned to the dark mood colour. */
  deep: 0,
  spot: 0,
  /** How much of the description has been read. */
  read: 0,
  /** The ingredients explode out of the can... */
  burst: 0,
  /** ...scale up to full size... */
  pop: 0,
  /** ...and travel around it. */
  orbit: 0,
  frost: 0,
  fizz: 0,
  /** The can's mouth is held at the glass rim. */
  lock: 0,
  pour: 0,

  /** Glass centre and height, in the same units as the can pose. */
  glassX: 0,
  glassY: 0,
  glassH: 0.5,
  /** Height on screen of the light that reads the can, in the same units as y. */
  readLine: 0,
};

/** The one mutable object between scroll and WebGL. The director writes it, the
 *  render loop reads it every frame and damps towards it. Never put it in React state. */
export const rig = {
  ...scrollDriven,
  /** Entrance after the preloader. Runs on time, not scroll, so the director leaves it alone. */
  intro: 0,
  /** Smoothed scroll speed in viewport heights per second; positive is down. */
  velocity: 0,
  /** Mouse position from -1 to 1; right and up are positive. */
  pointerX: 0,
  pointerY: 0,
};

export type ScrollDriven = typeof scrollDriven;

export function resetScrollDriven() {
  Object.assign(rig, scrollDriven);
}
