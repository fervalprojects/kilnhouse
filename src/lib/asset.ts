const versions = JSON.parse(process.env.ASSET_VERSIONS ?? "{}") as Record<string, string>;

/** Address of a file in public/, with its version, because browsers keep those files for days. */
export function asset(path: string) {
  const version = versions[path];
  return version ? `${path}?v=${version}` : path;
}
