import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readReleases } from "./dependencyReleases.mjs";
import { spawnNpmSync } from "./npmCommand.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.argv[2]) throw new Error("Pass the directory containing releases.json and candidate tarballs");
const directory = path.resolve(process.argv[2]);
const releases = await readReleases(directory, root);
const temporary = await mkdtemp(path.join(os.tmpdir(), "antemeridiem-lock-"));
try {
  await mkdir(path.join(temporary, "products/local"), { recursive: true });
  const manifests = new Map();
  for (const filename of ["package.json", "products/local/package.json"]) {
    const manifest = JSON.parse(await readFile(path.join(root, filename), "utf8"));
    manifests.set(filename, manifest);
    const candidate = structuredClone(manifest);
    for (const release of releases) {
      for (const field of ["dependencies", "devDependencies"]) {
        if (candidate[field]?.[release.name])
          candidate[field][release.name] = `file:${path.join(directory, release.filename)}`;
      }
    }
    await writeFile(path.join(temporary, filename), JSON.stringify(candidate, null, 2) + "\n");
  }
  await writeFile(path.join(temporary, "package-lock.json"), await readFile(path.join(root, "package-lock.json")));
  const result = spawnNpmSync(["install", "--package-lock-only", "--ignore-scripts", "--no-audit", "--no-fund"], {
    cwd: temporary, stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error("Dependency lock generation failed");
  const lock = JSON.parse(await readFile(path.join(temporary, "package-lock.json"), "utf8"));
  for (const [filename, manifest] of manifests) {
    const entry = lock.packages[filename === "package.json" ? "" : "products/local"];
    for (const field of ["dependencies", "devDependencies"])
      if (manifest[field]) entry[field] = manifest[field];
  }
  for (const release of releases) {
    const entry = lock.packages[`node_modules/${release.name}`];
    if (entry?.version !== release.version || entry.integrity !== release.integrity)
      throw new Error(`Unexpected package resolution: ${release.name}`);
    const basename = release.name.split("/")[1];
    entry.resolved = `https://registry.npmjs.org/${release.name}/-/${basename}-${release.version}.tgz`;
  }
  await writeFile(path.join(root, "package-lock.json"), JSON.stringify(lock, null, 2) + "\n");
  console.log("Updated release lockfile from verified candidate tarballs. Nothing was published.");
} finally {
  await rm(temporary, { recursive: true, force: true });
}
