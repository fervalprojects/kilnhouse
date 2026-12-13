// Bakes the flecks of the giant type (.ink-texture in globals.css) into a picture:
// node scripts/bake-ink.mjs
// They're the mask of type that changes shape as the page scrolls, and Safari would work out
// this noise again, on the CPU, every time. Needs Chrome: set CHROME to its path if it isn't
// in the usual place.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const OUT = "src/app/textures/ink.webp";
const SIZE = 700;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" style="display:block">
  <filter id="n" x="0" y="0" width="1" height="1">
    <feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="3" stitchTiles="stitch" result="a"/>
    <feTurbulence type="fractalNoise" baseFrequency=".012" numOctaves="3" seed="8" stitchTiles="stitch" result="b"/>
    <feComposite in="a" in2="b" operator="arithmetic" k2=".5" k3=".5"/>
    <feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 16 0 0 0 -5.9"/>
  </filter>
  <rect width="${SIZE}" height="${SIZE}" filter="url(#n)"/>
</svg>`;

const temp = mkdtempSync(join(tmpdir(), "bake-"));
try {
  const page = join(temp, "page.html");
  const png = join(temp, "shot.png");
  writeFileSync(page, `<!doctype html><style>*{margin:0}body{overflow:hidden}</style>${svg}`);
  execFileSync(CHROME, [
    "--headless=new",
    "--hide-scrollbars",
    "--default-background-color=00000000",
    "--force-device-scale-factor=1",
    `--window-size=${SIZE},${SIZE}`,
    `--user-data-dir=${join(temp, "profile")}`,
    `--screenshot=${png}`,
    pathToFileURL(page).href,
  ], { stdio: "ignore" });
  mkdirSync(dirname(OUT), { recursive: true });
  // Only its transparency counts.
  const info = await sharp(png).webp({ quality: 1, alphaQuality: 60, effort: 6 }).toFile(OUT);
  console.log(OUT, `${info.width}×${info.height}`, `${Math.round(info.size / 1024)} KB`);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
