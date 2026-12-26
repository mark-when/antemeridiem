import { cp, mkdir, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!process.argv[2]) throw new Error("Pass an empty destination directory");
const destination = path.resolve(process.argv[2]);
const publicRoot = path.resolve(root, "..");
if (
  destination === publicRoot ||
  destination.startsWith(`${publicRoot}${path.sep}`)
)
  throw new Error("Export outside the public source tree");
await mkdir(destination, { recursive: true });
if ((await readdir(destination)).length)
  throw new Error("Export destination must be empty");
const omitted = new Set([
  "node_modules",
  ".git",
  ".gitrepo",
  ".DS_Store",
  "dist",
  "dist-cli",
  "dist-ios",
  ".vite",
  ".local-assets",
  ".dependency-releases",
  "out",
  "test-results",
  "playwright-report",
  ".yalc",
  "yalc.lock",
  "_bundled-views",
]);
// The standalone checkout installs its editor and views as versioned packages.
for (const name of ["antemeridiem"]) {
  await cp(path.join(publicRoot, name), path.join(destination, name), {
    recursive: true,
    filter: (file) =>
      !omitted.has(path.basename(file)) &&
      !/^\.env(?:\.|$)/.test(path.basename(file)) &&
      !file.endsWith(".tsbuildinfo"),
  });
}
console.log(
  `Exported public packages: ${destination}\nRun contributor commands from ${path.join(destination, "antemeridiem")}`,
);
