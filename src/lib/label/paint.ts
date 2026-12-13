import type { Beer } from "@/data/beers";
import { createRandom } from "@/lib/random";
import { paintBackPanel, type LabelLine } from "./backPanel";
import { FRONT, HEIGHT, WIDTH, setHardShadow, type Ctx } from "./canvas";
import type { LabelFonts } from "./fonts";
import type { Photos } from "./ingredients";
import { labelArt, paintBadge } from "./motifs";

const NAME_WIDTH = 560;
const NAME_BASELINE = 1010;
/** Short names would grow tall enough to run into the badge. */
const NAME_MAX_HEIGHT = 235;

let grain: HTMLCanvasElement | undefined;

/** Specks of light and dark. 256 goes into the label's width a whole number of times. */
function grainTile() {
  if (grain) return grain;
  grain = document.createElement("canvas");
  grain.width = grain.height = 256;
  const ctx = grain.getContext("2d")!;
  const pixels = ctx.createImageData(256, 256);
  const random = createRandom(3);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const value = random() < 0.5 ? 0 : 255;
    pixels.data.set([value, value, value, random() * 34], i);
  }
  ctx.putImageData(pixels, 0, 0);
  return grain;
}

function paintWordmark(ctx: Ctx, ink: string, fonts: LabelFonts) {
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = `800 92px ${fonts.condensed}`;
  const half = ctx.measureText("KILNHOUSE").width / 2;
  ctx.fillText("KILNHOUSE", FRONT, 172);
  for (const side of [-1, 1]) {
    const inner = FRONT + side * (half + 26);
    const left = side < 0 ? inner - 130 : inner;
    ctx.fillRect(left, 126, 130, 8);
    ctx.fillRect(left, 146, 130, 3);
  }
}

function paintName(ctx: Ctx, beer: Beer, shadow: string, fonts: LabelFonts) {
  const { ink, can } = beer.colors;
  ctx.textAlign = "center";
  ctx.font = `900 100px ${fonts.condensed}`;
  const size = (100 * NAME_WIDTH) / ctx.measureText(beer.word).width;
  ctx.font = `900 ${size}px ${fonts.condensed}`;
  const height = ctx.measureText(beer.word).actualBoundingBoxAscent;
  ctx.save();
  setHardShadow(ctx, shadow, 11);
  ctx.fillStyle = ink;
  ctx.translate(FRONT, NAME_BASELINE);
  ctx.scale(1, Math.min(1, NAME_MAX_HEIGHT / height));
  ctx.fillText(beer.word, 0, 0);
  ctx.restore();

  // Style and volume on a solid strip, readable over any pattern.
  const line = `${beer.style.toUpperCase()}  /  ${beer.volumeMl} ML`;
  ctx.font = `800 44px ${fonts.condensed}`;
  const width = ctx.measureText(line).width + 44;
  ctx.fillStyle = ink;
  ctx.fillRect(FRONT - width / 2, NAME_BASELINE + 36, width, 64);
  ctx.fillStyle = can;
  ctx.fillText(line, FRONT, NAME_BASELINE + 84);
}

/** Paints a whole label and returns what the reading light stops at. */
export function paintLabel(
  canvas: HTMLCanvasElement,
  beer: Beer,
  fonts: LabelFonts,
  photos: Photos,
): LabelLine[] {
  const ctx = canvas.getContext("2d")!;
  const art = labelArt[beer.id];
  ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);

  ctx.fillStyle = beer.colors.can;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  art.pattern(ctx, beer.colors);
  // A plain edge, so the pattern ends on purpose where the painted shoulder begins.
  ctx.fillStyle = beer.colors.can;
  ctx.fillRect(0, 0, WIDTH, 34);
  ctx.fillStyle = beer.colors.ink;
  ctx.fillRect(0, 34, WIDTH, 6);

  paintWordmark(ctx, beer.colors.ink, fonts);
  paintBadge(ctx, art, photos);
  paintName(ctx, beer, art.shadow, fonts);

  // Once per edge: the can's seam runs down the middle of the panel.
  let lines: LabelLine[] = [];
  for (const edge of [0, WIDTH]) {
    ctx.save();
    ctx.translate(edge, 0);
    lines = paintBackPanel(ctx, beer, fonts);
    ctx.restore();
  }

  ctx.fillStyle = ctx.createPattern(grainTile(), "repeat")!;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  return lines;
}
