import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolveViewBundles } from "./viewBundles.mjs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const require = createRequire(path.join(root, "products/local/package.json"));
const { meridiem } = JSON.parse(
  await readFile(path.join(root, "products/local/package.json"), "utf8"),
);
const destination = path.join(root, ".local-assets/_bundled-views");
// Resolve every input before replacing the previous bundle.
const installed = meridiem.bundledVisualizations.map(({ id, packageName, aliases }) => ({
  id,
  aliases,
  source: require.resolve(`${packageName}/index.html`),
}));
const views = await resolveViewBundles(installed);
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
for (const { id, source } of views) {
  const target = path.join(destination, id);
  await cp(path.dirname(source), target, { recursive: true });
}
await writeFile(
  path.join(destination, "manifest.json"),
  JSON.stringify({
    views: views.map(({ id, aliases }) => ({
      path: `_bundled-views/${id}/index.html`,
      aliases,
    })),
  }, null, 2) + "\n",
);
console.log(`Bundled ${views.length} View Protocol v2 packages.`);
