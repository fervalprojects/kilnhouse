import { createRandom } from "@/lib/random";

/** Longest shift of the print under a bead, in texels. The shader needs it to decode `lens`. */
export const LENS_RANGE = 40;

export type CondensationRequest = { width: number; height: number; lite: boolean };

/** Three RGBA maps that wrap around the can. Rows go from the top of the label down.
 *  normal: rgb the surface (right, down, out), a how far inside a bead: 1 in its middle.
 *  lens: rg the shift of the print, b when the bead starts to grow.
 *  mist: r the mist, g where a runner wiped it, b when the runner got there. */
export type Condensation = {
  normal: Uint8ClampedArray<ArrayBuffer>;
  lens: Uint8ClampedArray<ArrayBuffer>;
  mist: Uint8ClampedArray<ArrayBuffer>;
};

type Bead = {
  x: number;
  y: number;
  /** Half width. */
  radius: number;
  /** Heights above and below the centre, relative to the radius: big beads sag. */
  up: number;
  down: number;
  /** 0 to 1: when it starts to grow. */
  birth: number;
};

const SEED = 4242;
const RUNNERS = 9;
/** Radii are for a map 2048 wide. From the big ones down, so the small ones fill the gaps. */
const PASSES = [
  { count: 52, radius: [23, 37], sag: 0.5, birth: [0.4, 0.85], halo: 1.4 },
  { count: 300, radius: [11, 19], sag: 0.22, birth: [0.25, 0.7], halo: 1.45 },
  { count: 1300, radius: [5.5, 9.5], sag: 0.08, birth: [0.1, 0.6], halo: 1.4 },
  { count: 4600, radius: [2.6, 4.6], sag: 0, birth: [0.02, 0.45], halo: 1.25 },
] as const;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

/** Draws the condensation. Slow (hundreds of milliseconds): run it in the worker.
 *  Seeded, so every visit gets the same can. */
export function createCondensation({ width, height, lite }: CondensationRequest): Condensation {
  const random = createRandom(SEED);
  const between = (from: number, to: number) => from + random() * (to - from);
  // Small maps get fewer, relatively bigger beads: the tiniest would be under a texel.
  const unit = (width / 2048) * (lite ? 1.35 : 1);
  const share = lite ? 0.5 : 1;

  const size = width * height;
  const surface = new Float32Array(size); // height of the water, in texels
  const inside = new Float32Array(size);
  const taken = new Uint8Array(size); // no new beads here
  const mist = new Float32Array(size);
  const wiped = new Float32Array(size);
  const wipedAt = new Float32Array(size);
  const lens = new Uint8ClampedArray(size * 4);
  for (let i = 0; i < size; i++) lens.set([128, 128, 255, 255], i * 4);

  const wrap = (x: number) => ((x % width) + width) % width;
  const at = (x: number, y: number) => y * width + wrap(x);

  // ---- Mist: three octaves of noise that meet themselves around the can, and grain.
  const octaves = [6, 17, 48].map((columns) => {
    const rows = Math.ceil((columns * height) / width) + 2;
    const values = Float32Array.from({ length: columns * rows }, () => random());
    return (x: number, y: number) => {
      const u = (x / width) * columns;
      const v = (y / width) * columns;
      const [cx, cy] = [Math.floor(u), Math.floor(v)];
      const [fx, fy] = [smooth(u - cx), smooth(v - cy)];
      const value = (i: number, j: number) => values[(cy + j) * columns + ((cx + i) % columns)];
      const top = value(0, 0) + (value(1, 0) - value(0, 0)) * fx;
      const bottom = value(0, 1) + (value(1, 1) - value(0, 1)) * fx;
      return top + (bottom - top) * fy;
    };
  });
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const cloud = octaves[0](x, y) * 0.5 + octaves[1](x, y) * 0.32 + octaves[2](x, y) * 0.18;
      mist[y * width + x] = clamp01(0.36 + cloud * 0.72 + (random() - 0.5) * 0.14);
    }
  }

  // ---- One bead of water.
  const addBead = ({ x, y, radius, up, down, birth }: Bead, halo: number) => {
    const turns = [random() * 6.28, random() * 6.28];
    const uneven = radius > 5 * unit ? 0.055 : 0;
    const reach = radius * halo + 2;
    const tall = Math.max(up, down);
    for (let py = Math.floor(y - reach * tall); py <= y + reach * tall; py++) {
      if (py < 0 || py >= height) continue;
      for (let px = Math.floor(x - reach); px <= x + reach; px++) {
        const dx = px - x;
        const dy = py - y;
        const ny = dy / (radius * (dy < 0 ? up : down));
        const nx = dx / radius;
        let far = Math.hypot(nx, ny);
        if (uneven) {
          const angle = Math.atan2(ny, nx);
          far /= 1 + uneven * (Math.sin(angle * 2 + turns[0]) + 0.7 * Math.sin(angle * 3 + turns[1]));
        }
        if (far > halo) continue;
        const i = at(px, py);
        // The bead drank the water around it: a dry ring.
        mist[i] *= smooth((far - 0.9) / (halo - 0.9));
        taken[i] = 1;
        // A little past the edge, so that filtering doesn't mix in another bead's time.
        if (far < 1 + 2 / radius && inside[i] === 0) lens[i * 4 + 2] = birth * 255;
        const depth = 1 - far * far;
        if (depth <= inside[i]) continue;
        inside[i] = depth;
        surface[i] = radius * 0.8 * depth ** 0.6;
        // A magnifier in the middle, squeezing the print together towards the edge.
        const pull = 0.42 + 0.4 * far ** 3 - 1;
        lens[i * 4] = 128 + ((dx * pull) / LENS_RANGE) * 127;
        lens[i * 4 + 1] = 128 + ((dy * pull) / LENS_RANGE) * 127;
        lens[i * 4 + 2] = birth * 255;
      }
    }
  };

  // ---- Runners: beads that got too heavy and slid down, wiping a channel.
  for (let n = 0; n < RUNNERS; n++) {
    const radius = between(11, 17) * unit;
    const start = between(0.03, 0.4) * height;
    const end = between(0.55, 0.95) * height;
    const x0 = ((n + between(0.2, 0.8)) / RUNNERS) * width;
    const bends = [between(0, 6.28), between(0, 6.28), between(5, 13) * unit, between(3, 6) * unit];
    const path = (y: number) =>
      x0 +
      Math.sin(y / (95 * unit) + bends[0]) * bends[2] +
      Math.sin(y / (37 * unit) + bends[1]) * bends[3];
    const from = between(0.42, 0.62);
    const to = from + between(0.2, 0.3);
    const timeAt = (y: number) => from + ((y - start) / (end - start)) * (to - from);

    for (let y = Math.floor(start); y < end; y++) {
      const middle = path(y);
      const half = radius * (0.72 + 0.12 * Math.sin(y / (21 * unit) + bends[0]));
      for (let px = Math.floor(middle - half - 4); px <= middle + half + 4; px++) {
        const i = at(px, y);
        const clean = smooth((half + 3 - Math.abs(px - middle)) / 5) * smooth((y - start) / (20 * unit));
        wiped[i] = Math.max(wiped[i], clean);
        wipedAt[i] = timeAt(y);
        if (clean > 0.2) taken[i] = 1;
      }
    }
    addBead({ x: path(end), y: end, radius: radius * 1.15, up: 1.9, down: 1.25, birth: to - 0.06 }, 1.3);
    // What it left behind, finer towards the top.
    for (let y = start + 14 * unit; y < end - radius * 2.6; y += between(20, 62) * unit) {
      const grown = 0.5 + ((y - start) / (end - start)) * 0.5;
      const bead = between(2.8, 6.2) * unit * grown;
      const off = between(-0.3, 0.3) * radius;
      addBead({ x: path(y) + off, y, radius: bead, up: 1.15, down: 1.1, birth: timeAt(y) + 0.03 }, 1.2);
    }
  }

  // ---- The rest, wherever there's room.
  for (const { count, radius: [least, most], sag, birth, halo } of PASSES) {
    for (let n = 0; n < count * share; n++) {
      // A few tries each; a crowded can simply gets fewer.
      for (let attempt = 0; attempt < 6; attempt++) {
        const radius = (least + (most - least) * random() ** 1.6) * unit;
        const x = random() * width;
        const y = random() * height;
        const free = [0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => {
          const angle = (k / 8) * Math.PI * 2;
          const r = k === 8 ? 0 : radius * 1.05;
          const py = Math.round(y + Math.sin(angle) * r * (1 + sag));
          return py < 0 || py >= height || !taken[at(Math.round(x + Math.cos(angle) * r), py)];
        });
        if (!free) continue;
        const hang = sag * between(0.5, 1.2);
        addBead(
          { x, y, radius, up: 1 - hang * 0.15, down: 1 + hang, birth: between(birth[0], birth[1]) },
          halo,
        );
        break;
      }
    }
  }

  // ---- Pack. The slope of the water gives the normals.
  const normal = new Uint8ClampedArray(size * 4);
  const mistMap = new Uint8ClampedArray(size * 4);
  for (let y = 0; y < height; y++) {
    const above = Math.max(0, y - 1) * width;
    const below = Math.min(height - 1, y + 1) * width;
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const sx = (surface[y * width + wrap(x - 1)] - surface[y * width + wrap(x + 1)]) / 2;
      const sy = (surface[above + x] - surface[below + x]) / 2;
      const length = Math.hypot(sx, sy, 1);
      normal.set(
        [128 + (sx / length) * 127, 128 + (sy / length) * 127, 128 + 127 / length, inside[i] * 255],
        i * 4,
      );
      mistMap.set([mist[i] * 255, wiped[i] * 255, wipedAt[i] * 255, 255], i * 4);
    }
  }
  return { normal, lens, mist: mistMap };
}
