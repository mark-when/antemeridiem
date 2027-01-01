import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnNpmSync } from "./npmCommand.mjs";
import { buildViewPackage, supportsViewProtocolV2 } from "./viewBundles.mjs";
import { packageDirectories } from "./dependencyReleases.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const destination = path.resolve(process.argv[2] ?? path.join(root, ".dependency-releases"));
const sourceRoot = path.resolve(process.argv[3] ?? path.join(root, ".."));
await mkdir(destination, { recursive: true });
// The views link to the local v2 client. A clean checkout has no dist yet.
buildViewPackage(path.join(sourceRoot, "view-client"));

const packages = [];
for (const directory of packageDirectories) {
  const cwd = path.join(sourceRoot, directory);
  const pkg = JSON.parse(await readFile(path.join(cwd, "package.json"), "utf8"));
  if (pkg.private) throw new Error(`${pkg.name} is private`);
  const build = spawnNpmSync(["run", "prepack"], { cwd, stdio: "inherit" });
  if (build.error) throw build.error;
  if (build.status !== 0) throw new Error(`Build failed: ${pkg.name}`);
  if (directory !== "editor" && !(await supportsViewProtocolV2(path.join(cwd, "dist/index.html")))) {
    throw new Error(`${pkg.name} must embed View Protocol v2`);
  }
  const pack = spawnNpmSync(["pack", "--ignore-scripts", "--json", "--pack-destination", destination], {
    cwd, encoding: "utf8", maxBuffer: 10 * 1024 * 1024,
  });
  if (pack.error) throw pack.error;
  if (pack.status !== 0) throw new Error(pack.stderr);
  const metadata = JSON.parse(pack.stdout);
  const [result] = Array.isArray(metadata) ? metadata : Object.values(metadata);
  const files = result.files.map((file) => file.path);
  if (directory === "editor") {
    if (!files.includes("dist/index.js") || !files.includes("dist/index.d.ts"))
      throw new Error("Editor tarball is missing its library or declarations");
  } else if (!files.includes("dist/index.html") || !files.includes("dist/mw.json") || Object.keys(pkg.dependencies ?? {}).length) {
    throw new Error(`${pkg.name} must ship its built HTML and view metadata without runtime dependencies`);
  }
  packages.push({
    name: result.name, version: result.version, filename: result.filename,
    integrity: result.integrity, shasum: result.shasum, files,
  });
}
await writeFile(path.join(destination, "releases.json"), JSON.stringify({ packages }, null, 2) + "\n");
console.log(`Prepared ${packages.length} npm release candidates in ${destination}. Nothing was published.`);
