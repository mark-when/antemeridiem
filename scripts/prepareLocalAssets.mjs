import { cp, mkdir, readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("..", import.meta.url));
const target = path.join(root, ".local-assets");
const { files } = JSON.parse(
  await readFile(path.join(root, "products/local/assets.json"), "utf8"),
);
await rm(target, { recursive: true, force: true });
for (const file of files) {
  if (path.isAbsolute(file) || file.split(/[\\/]/).includes(".."))
    throw new Error(`Invalid local asset: ${file}`);
  await mkdir(path.dirname(path.join(target, file)), { recursive: true });
  await cp(path.join(root, "public", file), path.join(target, file));
}
