import type { BeerId } from "@/data/beers";
import { labelLines } from "@/lib/label/painted";
import { rig } from "@/lib/rig";

// rig.read covers the can's header, then the description, then the spec table.
const WORDS_FROM = 0.09;
const WORDS_TO = 0.87;
/** How long the light takes to move to the next line, in rig.read. */
const STEP = 0.02;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (value: number) => value * value * (3 - 2 * value);

/** How many words have been read, e.g. 12.4. The page and the can both follow this. */
export function wordsRead(total: number) {
  return clamp01((rig.read - WORDS_FROM) / (WORDS_TO - WORDS_FROM)) * total;
}

/** Where the light is on the can: its centre and half its height, as fractions of the
 *  label's height from its top. */
export function lightOnLabel(id: BeerId) {
  const lines = labelLines[id];
  if (!lines) return { centre: 0.13, half: 0.06 };
  const total = lines.reduce((sum, line) => sum + line.words, 0);
  let top = lines[0].top;
  let bottom = lines[0].bottom;
  let words = 0;
  for (let i = 1; i < lines.length; i++) {
    words += lines[i - 1].words;
    const start = WORDS_FROM + (words / total) * (WORDS_TO - WORDS_FROM);
    const moved = smooth(clamp01((rig.read - start) / STEP + 0.5));
    top += (lines[i].top - lines[i - 1].top) * moved;
    bottom += (lines[i].bottom - lines[i - 1].bottom) * moved;
  }
  return { centre: (top + bottom) / 2, half: (bottom - top) / 2 };
}
