import { mkdtemp, readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readReleases, useCandidateLock } from "./dependencyReleases.mjs";
import { spawnNpmSync } from "./npmCommand.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.argv[2]) throw new Error("Pass the directory containing releases.json and candidate tarballs");
const directory = path.resolve(process.argv[2]);
const releases = await readReleases(directory, root);
const destination = process.argv[3]
  ? path.resolve(process.argv[3])
  : await mkdtemp(path.join(os.tmpdir(), "antemeridiem-packages-"));
const exportResult = spawnSync(process.execPath, [path.join(root, "scripts/exportLocalSource.mjs"), destination], { stdio: "inherit" });
if (exportResult.error) throw exportResult.error;
if (exportResult.status !== 0) throw new Error("Source export failed");
const cwd = path.join(destination, "antemeridiem");
await useCandidateLock(cwd, directory, releases);
const commands = [
  ["ci", "--ignore-scripts", "--no-audit", "--no-fund"],
  ["exec", "--", "patch-package"],
  ["run", "test:dependency-releases"],
  ["run", "prepare:assets:local"],
  ["run", "type-check"],
  ["run", "test:unit", "--", "--run"],
  ["run", "test:electron"],
  ["run", "build:local"],
];
for (const args of commands) {
  const result = spawnNpmSync(args, { cwd, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Failed in ${cwd}: npm ${args.join(" ")}`);
}
const require = createRequire(path.join(cwd, "package.json"));
for (const release of releases.filter(({ name }) => name !== "@markwhen/editor")) {
  const entry = require.resolve(`${release.name}/index.html`);
  // CLI and Obsidian consumers still use the original dist subpath.
  if (entry !== require.resolve(`${release.name}/dist/index.html`))
    throw new Error(`Legacy HTML entrypoint differs: ${release.name}`);
  const metadata = JSON.parse(await readFile(require.resolve(`${release.name}/mw.json`), "utf8"));
  if (!metadata.name) throw new Error(`Missing view metadata: ${release.name}`);
}
console.log(`Verified candidate packages without sibling source checkouts: ${cwd}`);
