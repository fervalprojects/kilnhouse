// Screenshots the brushed names of the hero and their swipes, at 2x, from the running site:
//
//   pnpm dev                    (in another terminal)
//   pnpm bake:names [address]   (http://localhost:3000 unless told otherwise)
//
// The site paints them with SVG filters and masks, which Safari runs on the CPU, and swaps in
// these pictures when they arrive (lib/hero/hero.ts). Here they never arrive, so what's on the
// page is the original. Run it again after changing the filter, a swipe, a name or a colour.
// Needs Chrome: set CHROME to its path if it isn't in the usual place.
import sharp from "sharp";
import { openBrowser, publish } from "./lib/bake.mjs";

const address = process.argv[2] ?? "http://localhost:3000";
const SCREEN = { width: 1440, height: 900 };
/** The sizes that lib/hero/pictures.ts tells the browser. */
const NAME_WIDTH = 2400;
const SWIPE = { width: 1600, height: 400 };
/** How far the filter reaches outside the ink's box, on each side: the same as in HeroBack.tsx. */
const REACH = { x: 0.05, y: 0.25 };

/** Nothing but the piece marked data-shot, straight and in its place. */
const STYLE = `
  html, body { background: none !important }
  body * { visibility: hidden !important }
  [data-shot], [data-shot] * { visibility: visible !important }
  [data-track], [data-track] * { animation: none !important; transition: none !important; opacity: 1 !important }
  [data-track], [data-name], [data-name] * { transform: none !important; rotate: none !important }
`;

const browser = await openBrowser();
try {
  const page = await browser.newPage({ viewport: SCREEN, deviceScaleFactor: 2 });
  await page.addInitScript(() => sessionStorage.setItem("kilnhouse-intro", "1"));
  await page.route("**/brush/*.webp*", (route) => route.abort());
  await page.goto(address);
  await page.waitForSelector("[data-nav][data-ready]", { timeout: 120_000 });
  // Names that slide in with their paint: let the first one finish.
  await page.waitForTimeout(4000);
  if (await page.$("[data-track][data-unfiltered]")) throw new Error("This browser isn't given the brush filter");
  await page.addStyleTag({ content: STYLE });

  const ids = await page.$$eval("[data-name]", (names) =>
    names.map((name) => {
      // At the size of this screen, whatever the next one is.
      const letters = name.querySelector("[data-letters]");
      letters.style.fontSize = getComputedStyle(letters).fontSize;
      const splash = name.querySelector("[data-swipe]").parentElement;
      const { width, height } = getComputedStyle(splash);
      Object.assign(splash.style, { width, height });
      return name.dataset.name;
    }),
  );
  // Room for the filter of the short names, which is taller than the screen. The same shape, or
  // it would be the layout of a phone.
  await page.setViewportSize({ width: SCREEN.width * 2, height: SCREEN.height * 2 });

  const shoot = async (name, selector, reach = { x: 0, y: 0 }) => {
    const clip = await page.evaluate(
      ([name, selector, reach]) => {
        document.querySelector("[data-shot]")?.removeAttribute("data-shot");
        const element = document.querySelector(`[data-name="${name}"]`).querySelector(selector);
        element.dataset.shot = "";
        const { x, y, width, height } = element.getBoundingClientRect();
        return {
          x: x - width * reach.x,
          y: y - height * reach.y,
          width: width * (1 + reach.x * 2),
          height: height * (1 + reach.y * 2),
        };
      },
      [name, selector, reach],
    );
    await page.waitForTimeout(150);
    const { width, height } = page.viewportSize();
    if (clip.x < 0 || clip.y < 0 || clip.x + clip.width > width || clip.y + clip.height > height) {
      throw new Error(`${selector} of ${name} is cut off by the edge of the screen`);
    }
    return page.screenshot({ clip, omitBackground: true });
  };
  /** Full size, and half of it. */
  const both = async (name, image, width) => {
    const png = await image.png().toBuffer();
    const at = (width) => sharp(png).resize({ width }).webp({ quality: 60, alphaQuality: 70, effort: 6 }).toBuffer();
    return [[name, await at(width)], [`${name}-half`, await at(width / 2)]];
  };

  const pictures = [];
  for (const id of ids) {
    const letters = sharp(await shoot(id, "[data-ink]", REACH));
    pictures.push(...(await both(`${id}-name`, letters, NAME_WIDTH)));

    // The four swipes, one under another.
    const rows = [];
    for (let n = 1; n <= 4; n++) {
      const shot = await shoot(id, `[data-swipe]:nth-child(${n})`);
      rows.push({
        input: await sharp(shot).resize({ ...SWIPE, fit: "fill" }).png().toBuffer(),
        left: 0,
        top: (n - 1) * SWIPE.height,
      });
    }
    const sheet = sharp({
      create: { width: SWIPE.width, height: SWIPE.height * 4, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    }).composite(rows);
    pictures.push(...(await both(`${id}-swipes`, sheet, SWIPE.width)));
  }
  await publish("brush", pictures);
} finally {
  await browser.close();
}
