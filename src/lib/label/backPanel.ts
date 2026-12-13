import type { Beer } from "@/data/beers";
import { createRandom } from "@/lib/random";
import { HEIGHT, WIDTH, type Ctx } from "./canvas";
import type { LabelFonts } from "./fonts";

/** Something the reading light stops at: the header, a line of the description or the
 *  spec table. Heights are fractions of the label's height from its top; `words` is how
 *  many words of the description it holds. */
export type LabelLine = { top: number; bottom: number; words: number };

const HALF_WIDTH = 296;
const TOP = 78;
const BOTTOM = 1238;
const MARGIN = 34;
const LEFT = -HALF_WIDTH + MARGIN;
const RIGHT = HALF_WIDTH - MARGIN;

/** Half the panel's width, as a fraction of the label's. */
export const PANEL_HALF = HALF_WIDTH / WIDTH;

const TEXT_TOP = 292;
const SPECS_TOP = 898;
const SPECS_HEIGHT = 133;
const LINE_HEIGHT = 63;
const WORD_SPACE = 13;

type Piece = { text: string; mark: number; width: number };
/** Pieces with no space between them, such as a marked word and its comma. */
type Word = Piece[];

/** Splits the description at spaces and at the edges of the marked phrases. Marked
 *  pieces carry the index of their mark, the rest -1. */
function toWords(beer: Beer, measure: (text: string, mark: number) => number): Word[] {
  const runs: { text: string; mark: number }[] = [];
  let at = 0;
  beer.marks.forEach(({ phrase }, mark) => {
    const start = beer.description.indexOf(phrase, at);
    runs.push({ text: beer.description.slice(at, start), mark: -1 }, { text: phrase, mark });
    at = start + phrase.length;
  });
  runs.push({ text: beer.description.slice(at), mark: -1 });

  const words: Word[] = [[]];
  for (const { text, mark } of runs) {
    text.split(" ").forEach((part, i) => {
      if (i > 0) words.push([]);
      if (!part) return;
      const printed = mark < 0 ? part : part.toUpperCase();
      words[words.length - 1].push({ text: printed, mark, width: measure(printed, mark) });
    });
  }
  return words.filter((word) => word.length > 0);
}

function paintDescription(ctx: Ctx, beer: Beer, fonts: LabelFonts): LabelLine[] {
  const { ink, can } = beer.colors;
  const serif = `italic 400 57px ${fonts.serif}`;
  const caps = `800 48px ${fonts.condensed}`;
  const words = toWords(beer, (text, mark) => {
    ctx.font = mark < 0 ? serif : caps;
    return ctx.measureText(text).width;
  });

  const lines: Word[][] = [[]];
  let used = 0;
  for (const word of words) {
    const width = word.reduce((sum, piece) => sum + piece.width, 0);
    if (used > 0 && used + WORD_SPACE + width > RIGHT - LEFT) {
      lines.push([]);
      used = 0;
    }
    lines[lines.length - 1].push(word);
    used += (used > 0 ? WORD_SPACE : 0) + width;
  }

  return lines.map((line, index) => {
    const top = TEXT_TOP + index * LINE_HEIGHT;
    const baseline = top + 47;

    // Place the pieces, then join neighbours of the same phrase into one span.
    const placed: (Piece & { x: number })[] = [];
    let x = LEFT;
    for (const word of line) {
      for (const piece of word) {
        placed.push({ ...piece, x });
        x += piece.width;
      }
      x += WORD_SPACE;
    }
    const spans: { mark: number; from: number; to: number }[] = [];
    for (const { mark, x: from, width } of placed) {
      if (mark < 0) continue;
      const last = spans[spans.length - 1];
      if (last?.mark === mark) last.to = from + width;
      else spans.push({ mark, from, to: from + width });
    }

    ctx.fillStyle = ink;
    for (const { mark, from, to } of spans) {
      if (mark === 0) ctx.fillRect(from - 7, top + 4, to - from + 14, LINE_HEIGHT - 8);
      else ctx.fillRect(from, baseline + 7, to - from, 5);
    }
    for (const { text, mark, x: left } of placed) {
      ctx.font = mark < 0 ? serif : caps;
      ctx.fillStyle = mark === 0 ? can : ink;
      ctx.fillText(text, left, mark < 0 ? baseline : baseline - 2);
    }
    return { top: top / HEIGHT, bottom: (top + LINE_HEIGHT) / HEIGHT, words: line.length };
  });
}

function paintSpecs(ctx: Ctx, beer: Beer, fonts: LabelFonts, top: number) {
  const specs = [
    ["ABV", `${beer.abv.toFixed(1)}%`],
    ["IBU", String(beer.ibu)],
    ["SERVE", `${beer.servingTempC}°C`],
  ];
  const width = (RIGHT - LEFT) / specs.length;
  ctx.fillStyle = beer.colors.ink;
  ctx.fillRect(LEFT, top, RIGHT - LEFT, 5);
  ctx.fillRect(LEFT, top + 128, RIGHT - LEFT, 5);
  ctx.textAlign = "center";
  specs.forEach(([name, value], i) => {
    const centre = LEFT + (i + 0.5) * width;
    if (i > 0) ctx.fillRect(LEFT + i * width - 1.5, top + 18, 3, 96);
    ctx.font = `800 27px ${fonts.condensed}`;
    ctx.fillText(name, centre, top + 40);
    ctx.font = `900 70px ${fonts.condensed}`;
    ctx.fillText(value, centre, top + 108);
  });
  ctx.textAlign = "left";
}

/** Decorative: the bars don't encode a real product number. */
function paintBarcode(ctx: Ctx, beer: Beer, fonts: LabelFonts, top: number) {
  const random = createRandom(beer.ibu * 100 + beer.priceInr);
  const width = 270;
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(LEFT, top, width, 132);
  ctx.fillStyle = "#16120e";
  for (let x = LEFT + 16; x < LEFT + width - 18; ) {
    const bar = 2 + Math.floor(random() * 4) * 2;
    ctx.fillRect(x, top + 14, bar, 104);
    x += bar + 3 + Math.floor(random() * 3) * 2;
  }
  ctx.fillStyle = beer.colors.ink;
  ctx.textAlign = "right";
  ctx.font = `900 62px ${fonts.condensed}`;
  ctx.fillText(`${beer.volumeMl} ML`, RIGHT, top + 56);
  ctx.font = `800 27px ${fonts.condensed}`;
  ctx.fillText(beer.style.toUpperCase(), RIGHT, top + 94);
  ctx.fillText(beer.release.toUpperCase(), RIGHT, top + 127);
  ctx.textAlign = "left";
}

/** Paints the panel centred on x = 0. Call it once per edge of the label. */
export function paintBackPanel(ctx: Ctx, beer: Beer, fonts: LabelFonts): LabelLine[] {
  const { ink, can } = beer.colors;
  ctx.fillStyle = ink;
  ctx.fillRect(-HALF_WIDTH - 6, TOP - 6, HALF_WIDTH * 2 + 12, BOTTOM - TOP + 12);
  ctx.fillStyle = can;
  ctx.fillRect(-HALF_WIDTH, TOP, HALF_WIDTH * 2, BOTTOM - TOP);

  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.font = `800 100px ${fonts.condensed}`;
  ctx.fillText("KILNHOUSE", 0, TOP + 112);
  ctx.font = `800 31px ${fonts.condensed}`;
  ctx.fillText("BREWED & CANNED IN BENGALURU", 0, TOP + 160);
  ctx.textAlign = "left";
  ctx.fillRect(LEFT, TOP + 182, RIGHT - LEFT, 5);

  const lines = paintDescription(ctx, beer, fonts);
  paintSpecs(ctx, beer, fonts, SPECS_TOP);
  paintBarcode(ctx, beer, fonts, 1070);
  return [
    { top: (TOP + 14) / HEIGHT, bottom: (TOP + 178) / HEIGHT, words: 0 },
    ...lines,
    { top: SPECS_TOP / HEIGHT, bottom: (SPECS_TOP + SPECS_HEIGHT) / HEIGHT, words: 0 },
  ];
}
