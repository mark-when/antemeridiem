import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { packageDirectories, readReleases } from "./dependencyReleases.mjs";
import { spawnNpmSync } from "./npmCommand.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const [candidateDirectory, packageDirectory] = process.argv.slice(2);
if (!candidateDirectory || !packageDirectories.includes(packageDirectory))
  throw new Error("Pass a release candidate directory and one of: editor, timeline, calendar, resume");

const directory = path.resolve(candidateDirectory);
const releases = await readReleases(directory, root);
const release = releases.find(({ name }) => name === `@markwhen/${packageDirectory}`);
const packageVersion = `${release.name}@${release.version}`;
const lock = JSON.parse(await readFile(path.join(root, "package-lock.json"), "utf8"));
const locked = lock.packages[`node_modules/${release.name}`];
if (locked?.version !== release.version || locked.integrity !== release.integrity)
  throw new Error(`The committed lockfile does not match ${packageVersion}`);

const registry = "https://registry.npmjs.org/";
const versionUrl = new URL(`${encodeURIComponent(release.name)}/${release.version}`, registry);
const response = await fetch(versionUrl, { signal: AbortSignal.timeout(15_000) });

if (response.ok) {
  const published = await response.json();
  if (published.dist?.integrity !== release.integrity)
    throw new Error(`Published bytes for ${packageVersion} differ from the verified candidate. Bump the package version.`);
  console.log(`${packageVersion} is already published with the verified integrity.`);
} else if (response.status === 404) {
  const tarball = path.join(directory, release.filename);
  const result = spawnNpmSync(
    ["stage", "publish", tarball, "--access", "public", "--ignore-scripts", "--registry", registry],
    { cwd: directory, stdio: "inherit" },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Staging failed for ${packageVersion}`);
} else {
  throw new Error(`npm registry lookup for ${packageVersion} failed with HTTP ${response.status}`);
}
