import path from "node:path";
import { fileURLToPath } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import { readReleases, useCandidateLock } from "./dependencyReleases.mjs";
import { spawnNpmSync } from "./npmCommand.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.argv[2]) throw new Error("Pass the directory containing releases.json and candidate tarballs");
const directory = path.resolve(process.argv[2]);
const releases = await readReleases(directory, root);
// Use the locked graph so testing a local package does not upgrade unrelated dependencies.
// Restore the release lockfile even when installation fails.
const filename = path.join(root, "package-lock.json");
const releaseLock = await readFile(filename);
try {
  await useCandidateLock(root, directory, releases, {
    allowChangedIntegrity: !process.argv.includes("--strict"),
  });
  for (const args of [
    ["ci", "--ignore-scripts", "--no-audit", "--no-fund"],
    ["exec", "--", "patch-package"],
  ]) {
    const result = spawnNpmSync(args, { cwd: root, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Candidate installation failed: npm ${args.join(" ")}`);
  }
} finally {
  await writeFile(filename, releaseLock);
}
