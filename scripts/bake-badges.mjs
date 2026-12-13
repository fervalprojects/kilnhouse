// Renders each ingredient scan once, off-screen, to a transparent picture for the badges of the
// can labels:
//
//   pnpm bake:badges <folder with the scans> [name...]
//
// See scripts/ingredients/README.md for the scans. Needs Chrome: set CHROME to its path if it
// isn't in the usual place.
import { existsSync, readFileSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import { openBrowser, publish } from "./lib/bake.mjs";

/** Longest side, in pixels. */
const SIZE = 480;
const HOST = "http://bake.local";

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("Pass the folder with the scans");
const recipes = JSON.parse(readFileSync("scripts/ingredients/recipes.json", "utf8"));
const names = only.length ? only : Object.keys(recipes);
for (const name of names) {
  if (!recipes[name]) throw new Error(`No recipe for ${name}`);
  const scan = join(folder, `${recipes[name].file ?? name}.glb`);
  if (name !== "hop" && !existsSync(scan)) throw new Error(`${scan} is missing`); // the hop is modelled
}

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".glb": "model/gltf-binary" };
const browser = await openBrowser();
try {
  const page = await browser.newPage();
  page.on("pageerror", (error) => console.error(error));
  // Straight from the disk, without a server.
  await page.route(`${HOST}/**`, (route) => {
    const path = decodeURIComponent(new URL(route.request().url()).pathname);
    const root = resolve(path.startsWith("/scans/") ? folder : ".");
    const file = join(root, path.replace("/scans/", "/"));
    if (!file.startsWith(root + sep) || !existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ path: file, contentType: TYPES[extname(file)] });
  });
  await page.goto(`${HOST}/scripts/ingredients/bake.html`);
  await page.waitForFunction(() => window.ready);

  const pictures = [];
  for (const name of names) {
    const recipe = { ...recipes[name], size: SIZE, scans: "/scans" };
    const url = await page.evaluate(([name, recipe]) => window.bake(name, recipe), [name, recipe]);
    pictures.push([name, Buffer.from(url.split(",")[1], "base64")]);
  }
  await publish("ingredients", pictures);
} finally {
  await browser.close();
}
