import { createRandom } from "@/lib/random";

const SEED = 77;

/** Ferns of ice growing in from the edges of a canvas. Drawn once per size. */
export function drawFrost(canvas: HTMLCanvasElement, width: number, height: number) {
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext("2d")!;
  const random = createRandom(SEED);
  const short = Math.min(width, height);
  ctx.lineCap = "round";
  ctx.strokeStyle = "#fff";

  /** A needle with smaller needles at 60 degrees, as ice does it. */
  const fern = (x: number, y: number, angle: number, length: number, depth: number) => {
    const step = Math.max(3.5, length / 16);
    let heading = angle;
    for (let gone = 0; gone < length; gone += step) {
      const left = 1 - gone / length;
      const nextX = x + Math.cos(heading) * step;
      const nextY = y + Math.sin(heading) * step;
      ctx.globalAlpha = 0.22 + left * 0.5;
      ctx.lineWidth = 0.5 + left * (depth === 0 ? 1.9 : 0.8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(nextX, nextY);
      ctx.stroke();
      [x, y] = [nextX, nextY];
      heading += (random() - 0.5) * 0.09;
      if (depth < 2 && gone > step) {
        const branch = length * (depth === 0 ? 0.36 : 0.3) * left * (0.6 + random() * 0.6);
        if (branch > 4) {
          fern(x, y, heading + 1.05, branch, depth + 1);
          fern(x, y, heading - 1.05, branch, depth + 1);
        }
      }
    }
  };

  // A frozen rim first, then the ferns: longest in the corners.
  const edge = short * 0.09;
  for (const [x0, y0, x1, y1] of [
    [0, 0, 0, edge],
    [0, height, 0, height - edge],
    [0, 0, edge, 0],
    [width, 0, width - edge, 0],
  ]) {
    const rim = ctx.createLinearGradient(x0, y0, x1, y1);
    rim.addColorStop(0, "rgb(255 255 255 / 0.7)");
    rim.addColorStop(1, "rgb(255 255 255 / 0)");
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, width, height);
  }
  const around = 2 * (width + height);
  const gap = short * 0.085;
  for (let at = 0; at < around; at += gap * (0.6 + random() * 0.8)) {
    let [x, y, inwards] = [at, 0, Math.PI / 2];
    if (at > width + height + width) [x, y, inwards] = [0, around - at, 0];
    else if (at > width + height) [x, y, inwards] = [at - width - height, height, -Math.PI / 2];
    else if (at > width) [x, y, inwards] = [width, at - width, Math.PI];
    const corner = Math.min(Math.hypot(Math.min(x, width - x), Math.min(y, height - y)) / short, 0.5);
    const length = short * (0.07 + random() * 0.08) * (1.9 - corner * 2);
    fern(x, y, inwards + (random() - 0.5) * 0.9, length, 0);
  }
}
