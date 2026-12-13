// Draws the four dry brush swipes of the hero's splash: node scripts/brush.mjs
// Each is a bundle of bristles that start together and run out of paint at different
// points. They're used as CSS masks, so only their shape matters.
import { mkdirSync, writeFileSync } from "node:fs";

const WIDTH = 1000;
const HEIGHT = 200;
const BRISTLES = 44;

/** Small seeded generator, so the files come out the same every time. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function swipe(seed) {
  const next = random(seed);
  const wobble = () => (next() - 0.5) * 5;
  const bow = (next() - 0.5) * 44;
  const load = Array.from({ length: 7 }, next); // paint carried across the brush
  let paths = "";

  for (let i = 0; i < BRISTLES; i++) {
    const across = i / (BRISTLES - 1);
    const edge = Math.abs(across * 2 - 1);
    const y = 34 + across * (HEIGHT - 68);
    const at = (shift = 0) => (y + shift + wobble()).toFixed(1);
    const paint = load[Math.floor(across * 6.99)] * 0.6 + next() * 0.4;
    const start = 12 + edge ** 3 * 46 + next() * 34;
    const end = WIDTH - 14 - edge ** 2 * 120 - (1 - paint) * 330 - next() * 30;
    const width = 3 + next() * 4.5;
    paths += `<path d="M${start.toFixed(0)} ${at()}C320 ${at(bow)} 640 ${at(bow)} ${end.toFixed(0)} ${at()}" stroke-width="${width.toFixed(1)}"/>`;

    // The last of the paint skips along the paper.
    if (next() > 0.45) {
      const skip = 14 + next() * 50;
      paths += `<path d="M${(end + 8).toFixed(0)} ${at()}h${(40 + next() * 90).toFixed(0)}" stroke-width="${(width * 0.5).toFixed(1)}" stroke-dasharray="${skip.toFixed(0)} ${(skip * 0.7).toFixed(0)}"/>`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" preserveAspectRatio="none" fill="none" stroke="#000" stroke-linecap="round">${paths}</svg>\n`;
}

mkdirSync("public/brush", { recursive: true });
[7, 23, 58, 91].forEach((seed, i) => writeFileSync(`public/brush/swipe-${i + 1}.svg`, swipe(seed)));
