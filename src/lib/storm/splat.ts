import { createRandom } from "@/lib/random";

type Point = [x: number, y: number];
export type Drop = { x: number; y: number; length: number; width: number; angle: number };

const TURN = Math.PI * 2;
const polar = (angle: number, radius: number): Point => [
  Math.cos(angle) * radius,
  Math.sin(angle) * radius,
];
const round = (value: number) => Math.round(value * 10) / 10;

/** A smooth closed curve through the points (Catmull-Rom as Béziers). */
function closedCurve(points: Point[]) {
  const at = (i: number) => points[(i + points.length) % points.length];
  let path = `M${at(0).map(round).join(" ")}`;
  points.forEach((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const controls = [0, 1].map((n) => b[n] + (c[n] - a[n]) / 6);
    controls.push(...[0, 1].map((n) => c[n] - (d[n] - b[n]) / 6));
    path += `C${[...controls, ...c].map(round).join(" ")}`;
  });
  return `${path}Z`;
}

/** Ink thrown at paper: a blob about 70 units in radius, spikes that end in a bead, and
 *  the drops that came off them. */
export function createSplat(seed: number) {
  const random = createRandom(seed * 7919 + 11);
  // A few turns of the generator: close seeds start out alike.
  for (let i = 0; i < 5; i++) random();

  const points: Point[] = [];
  const drops: Drop[] = [];
  const spikes = 11 + Math.floor(random() * 4);
  for (let i = 0; i < spikes; i++) {
    const step = TURN / spikes;
    const angle = (i + (random() - 0.5) * 0.5) * step;
    const reach = random() ** 1.4;
    const tip = 78 + reach * 30;
    const neck = 0.05 + random() * 0.02;
    const bead = neck * 0.85;
    points.push(
      polar(angle - neck * 2.4, 68 + random() * 3),
      polar(angle - neck * 0.75, 74 + reach * 10),
      polar(angle - bead, tip - 4),
      polar(angle, tip),
      polar(angle + bead, tip - 4),
      polar(angle + neck * 0.75, 74 + reach * 10),
      polar(angle + neck * 2.4, 68 + random() * 3),
      polar(angle + step / 2, 66 + random() * 6),
    );
    // The longer the spike, the further its drops.
    const flung = reach > 0.3 ? 2 : random() < 0.5 ? 1 : 0;
    for (let n = 0; n < flung; n++) {
      const width = (n ? 1.4 : 3) + random() * 2.6;
      const [x, y] = polar(angle + (random() - 0.5) * 0.12, tip + 9 + n * 11 + random() * 8);
      drops.push({
        x: round(x),
        y: round(y),
        width: round(width),
        length: round(width * (1 + random() * 1.1)),
        angle: round((angle * 360) / TURN),
      });
    }
  }
  return { path: closedCurve(points), drops };
}

/** Whether dark text reads better than light on a colour, by its relative luminance. */
export function wantsDarkText(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  // Above this, black has more contrast than white.
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179;
}
