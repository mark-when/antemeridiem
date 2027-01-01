import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnNpmSync } from "./npmCommand.mjs";

const publicRoot = fileURLToPath(new URL("../..", import.meta.url));

// Inspect the shipped HTML. A candidate may have the same package version as
// the registry build while embedding a different version of view-client.
export async function supportsViewProtocolV2(filename) {
  const html = await readFile(filename, "utf8");
  return (
    html.includes("mw:view:ready") && html.includes("__markwhen_initial_theme")
  );
}

function runNpm(directory, args) {
  const result = spawnNpmSync(args, {
    cwd: directory,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(`npm ${args.join(" ")} failed in ${directory}`);
}

export function buildViewPackage(directory) {
  // A fresh app install has no sibling build tooling. Never replace an
  // existing developer install when preparing the fallback.
  if (!existsSync(path.join(directory, "node_modules"))) {
    runNpm(directory, ["ci", "--ignore-scripts", "--no-audit", "--no-fund"]);
  }
  runNpm(directory, ["run", "build"]);
}

async function isViewSource(sourceRoot, id) {
  const manifest = path.join(sourceRoot, id, "package.json");
  if (!existsSync(manifest)) return false;
  const pkg = JSON.parse(await readFile(manifest, "utf8"));
  return pkg.name === `@markwhen/${id}`;
}

export async function resolveViewBundles(views, sourceRoot = publicRoot) {
  const resolved = [];
  let builtClient = false;
  for (const view of views) {
    if (await supportsViewProtocolV2(view.source)) {
      resolved.push(view);
      continue;
    }
    // During the v2 transition, local development may still have v1 releases.
    // Only build the known sibling projects in a monorepo checkout.
    const directory = path.join(sourceRoot, view.id);
    if (
      !["timeline", "calendar", "resume"].includes(view.id) ||
      !(await isViewSource(sourceRoot, "view-client")) ||
      !(await isViewSource(sourceRoot, view.id))
    ) {
      throw new Error(
        `${view.id} requires a View Protocol v2 bundle. Install the v2 dependency candidates before preparing assets.`,
      );
    }
    console.log(
      `Installed ${view.id} lacks View Protocol v2. Building from source.`,
    );
    if (!builtClient) {
      buildViewPackage(path.join(sourceRoot, "view-client"));
      builtClient = true;
    }
    buildViewPackage(directory);
    const source = path.join(directory, "dist/index.html");
    if (!(await supportsViewProtocolV2(source))) {
      throw new Error(`${source} does not support View Protocol v2`);
    }
    resolved.push({ ...view, source });
  }
  return resolved;
}
