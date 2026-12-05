import { spawn, spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);

const npmCliPath = () => {
  // npm supplies its CLI path to lifecycle scripts, including on Windows.
  if (process.env.npm_execpath) return process.env.npm_execpath;

  // Also support running the scripts directly with a standard Node install.
  const nodeDirectory = path.dirname(realpathSync(process.execPath));
  const candidates = [
    path.join(nodeDirectory, "node_modules/npm/bin/npm-cli.js"),
    path.resolve(nodeDirectory, "../lib/node_modules/npm/bin/npm-cli.js"),
  ];
  try {
    candidates.push(
      path.join(
        path.dirname(require.resolve("npm/package.json")),
        "bin/npm-cli.js",
      ),
    );
  } catch {}
  const cli = candidates.find((candidate) => existsSync(candidate));
  if (!cli)
    throw new Error(
      "Cannot find the npm CLI. Run this script through npm run.",
    );
  return cli;
};

// Execute JavaScript through Node instead of spawning the Windows npm.cmd shim.
// Argument arrays keep paths, spaces, and shell metacharacters literal.
export const spawnNpm = (args, options) =>
  spawn(process.execPath, [npmCliPath(), ...args], options);

export const spawnNpmSync = (args, options) =>
  spawnSync(process.execPath, [npmCliPath(), ...args], options);
