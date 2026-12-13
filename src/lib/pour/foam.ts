import * as THREE from "three";
import { createRandom } from "@/lib/random";
import { turn } from "@/lib/warmup";

const SIZE = 512;
/** Bubbles painted in one go. */
const SLICE = 350;

/** Paints the foam: grey for its colour in red, height in green. It repeats both ways.
 *  It's flat until `painted`, because it takes a while and is done bit by bit. */
export function createFoamTexture(rank: number) {
  const random = createRandom(909);
  type Draw = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, tone: number) => void;
  const paint = async (background: string, draw: Draw) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < bubbles.length; i += SLICE) {
      await turn(rank, () => each(bubbles.slice(i, i + SLICE), (x, y, r, tone) => draw(ctx, x, y, r, tone)));
    }
    return ctx.getImageData(0, 0, SIZE, SIZE).data;
  };
  // Big bubbles last, on top of the fine ones.
  const bubbles = [
    { count: 5200, least: 1.2, most: 3 },
    { count: 900, least: 3, most: 6 },
    { count: 130, least: 6, most: 12 },
  ].flatMap(({ count, least, most }) =>
    Array.from({ length: count }, () => ({
      x: random() * SIZE,
      y: random() * SIZE,
      r: least + (most - least) * random() ** 2,
      tone: random(),
    })),
  );
  /** Once more on the other side for those that cross an edge. */
  const each = (some: typeof bubbles, draw: (x: number, y: number, r: number, tone: number) => void) => {
    for (const { x, y, r, tone } of some) {
      for (const dx of [0, x < r ? SIZE : x > SIZE - r ? -SIZE : 0]) {
        for (const dy of [0, y < r ? SIZE : y > SIZE - r ? -SIZE : 0]) {
          draw(x + dx, y + dy, r, tone);
          if (dy === 0 && y >= r && y <= SIZE - r) break;
        }
        if (dx === 0 && x >= r && x <= SIZE - r) break;
      }
    }
  };
  const paintColour: Draw = (ctx, x, y, r, tone) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    const grey = Math.round(214 + tone * 41);
    ctx.fillStyle = `rgb(${grey} ${grey} ${grey} / 0.8)`;
    ctx.fill();
    ctx.lineWidth = Math.max(0.5, r * 0.14);
    ctx.strokeStyle = `rgb(120 120 120 / ${0.16 + Math.min(0.3, r * 0.035)})`;
    ctx.stroke();
  };
  const paintHeight: Draw = (ctx, x, y, r) => {
    const dome = ctx.createRadialGradient(x, y, 0, x, y, r);
    const peak = Math.round(120 + Math.min(1, r / 9) * 120);
    dome.addColorStop(0, `rgb(${peak} ${peak} ${peak})`);
    dome.addColorStop(0.7, `rgb(${peak * 0.8} ${peak * 0.8} ${peak * 0.8})`);
    dome.addColorStop(1, "rgb(50 50 50)");
    ctx.fillStyle = dome;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 216;
    data[i + 1] = 68;
    data[i + 3] = 255;
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  const painted = Promise.all([paint("#d8d8d8", paintColour), paint("#444", paintHeight)]).then(([colour, height]) => {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = colour[i];
      data[i + 1] = height[i];
    }
    texture.needsUpdate = true;
  });
  return { texture, painted };
}
