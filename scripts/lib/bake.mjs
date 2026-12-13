// Shared by the scripts that bake pictures with a browser (bake-badges.mjs, bake-names.mjs).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright-core";
import sharp from "sharp";

const VERSIONS = "scripts/versions.json";
/** Mean difference per channel, out of 255, under which two pictures are the same one. */
const SAME = 0.6;

/** The Chrome that's installed, so there's no browser to download. CHROME is another's path. */
export function openBrowser() {
  const { CHROME } = process.env;
  return chromium.launch(CHROME ? { executablePath: CHROME } : { channel: "chrome" });
}

/** A GPU never draws quite the same twice: compared by eye, not by byte. */
async function looksTheSame(a, b) {
  const [one, two] = await Promise.all(
    [a, b].map((file) => sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })),
  );
  if (one.info.width !== two.info.width || one.info.height !== two.info.height) return false;
  let total = 0;
  for (let i = 0; i < one.data.length; i += 4) {
    const alpha = [one.data[i + 3], two.data[i + 3]];
    total += Math.abs(alpha[0] - alpha[1]);
    // What's under a transparent pixel doesn't show.
    for (let c = 0; c < 3; c++) total += Math.abs(one.data[i + c] * alpha[0] - two.data[i + c] * alpha[1]) / 255;
  }
  return total / one.data.length < SAME;
}

/** Writes pictures to public/<folder>, as [name, WebP] pairs, and if any of them changed
 *  adds one to the folder's number, which goes in their addresses (next.config.ts). */
export async function publish(folder, pictures) {
  let changed = 0;
  for (const [name, webp] of pictures) {
    const path = `public/${folder}/${name}.webp`;
    if (existsSync(path) && (await looksTheSame(readFileSync(path), webp))) continue;
    writeFileSync(path, webp);
    console.log(`${name}.webp`, `${Math.round(webp.length / 1024)} KB`);
    changed++;
  }
  const versions = JSON.parse(readFileSync(VERSIONS, "utf8"));
  if (changed) {
    versions[folder] = (versions[folder] ?? 0) + 1;
    writeFileSync(VERSIONS, `${JSON.stringify(versions, null, 2)}\n`);
  }
  console.log(`${changed} of ${pictures.length} changed. public/${folder} is at version ${versions[folder]}.`);
}
