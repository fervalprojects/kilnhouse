import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import type { NextConfig } from "next";

/** The version of every file in public/, for its address (src/lib/asset.ts): a changed file gets
 *  a new one, so nobody sees the old one that Cloudflare told them to keep (public/_headers).
 *  Baked pictures have the number that their script adds one to; the rest, a short hash. */
function assetVersions() {
  const baked: Record<string, number> = JSON.parse(readFileSync("scripts/versions.json", "utf8"));
  const versions: Record<string, string> = {};
  for (const entry of readdirSync("public", { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith("_")) continue;
    const path = `${entry.parentPath}/${entry.name}`.replaceAll("\\", "/");
    const [, folder] = path.split("/");
    versions[path.slice("public".length)] =
      path.endsWith(".webp") && baked[folder]
        ? String(baked[folder])
        : createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 8);
  }
  return versions;
}

const nextConfig: NextConfig = {
  // Static files only (Cloudflare). Not compatible with cacheComponents / partialPrefetching.
  output: "export",
  images: { unoptimized: true },
  reactCompiler: true,
  env: { ASSET_VERSIONS: JSON.stringify(assetVersions()) },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
