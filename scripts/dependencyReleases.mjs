import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

export const packageDirectories = ["editor", "timeline", "calendar", "resume"];

export const readReleases = async (directory, applicationRoot) => {
  const manifest = JSON.parse(await readFile(path.join(directory, "releases.json"), "utf8"));
  const application = JSON.parse(await readFile(path.join(applicationRoot, "package.json"), "utf8"));
  const local = JSON.parse(await readFile(path.join(applicationRoot, "products/local/package.json"), "utf8"));
  const expected = { ...application.devDependencies, ...local.dependencies };
  if (manifest.packages?.length !== packageDirectories.length)
    throw new Error("Expected one release for the editor and each bundled view");
  const names = new Set();
  for (const release of manifest.packages) {
    if (!packageDirectories.some((name) => release.name === `@markwhen/${name}`) || names.has(release.name))
      throw new Error(`Unexpected or duplicate release: ${release.name}`);
    names.add(release.name);
    if (release.version !== expected[release.name])
      throw new Error(`Release ${release.name}@${release.version} does not match the application manifest`);
    if (path.basename(release.filename) !== release.filename)
      throw new Error(`Invalid release filename: ${release.filename}`);
    const tarball = await readFile(path.join(directory, release.filename));
    const integrity = `sha512-${createHash("sha512").update(tarball).digest("base64")}`;
    if (release.integrity !== integrity) throw new Error(`Integrity mismatch: ${release.filename}`);
  }
  return manifest.packages;
};

/** Release verification requires committed bytes; local development may replace them. */
export const useCandidateLock = async (
  root,
  directory,
  releases,
  { allowChangedIntegrity = false } = {},
) => {
  const filename = path.join(root, "package-lock.json");
  const lock = JSON.parse(await readFile(filename, "utf8"));
  for (const release of releases) {
    const entry = lock.packages[`node_modules/${release.name}`];
    if (entry?.version !== release.version ||
        (!allowChangedIntegrity && entry.integrity !== release.integrity))
      throw new Error(`Lockfile does not match candidate ${release.name}@${release.version}`);
    entry.resolved = `file:${path.join(directory, release.filename)}`;
    entry.integrity = release.integrity;
  }
  await writeFile(filename, JSON.stringify(lock, null, 2) + "\n");
};
