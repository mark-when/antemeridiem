import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));

/**
 * Generate the POSIX shell launcher (`mw`) that resolves symlinks cleanly,
 * locates the bundled Node runtime (falling back to `node` on PATH), sets
 * default MW_* environment variables, and execs `cli.mjs`.
 */
export function createPosixLauncher(options = {}) {
  const nodeRel = options.nodeRelativePath ?? "./node";
  const cliRel = options.cliRelativePath ?? "./cli.mjs";
  const viewsRel = options.viewsRelativePath ?? "./views";
  const appName = options.appName ?? "Ante Meridiem";
  const escapedAppName = appName.replace(/'/g, "'\\''");

  return `#!/bin/sh
set -eu

SOURCE="$0"
while [ -L "$SOURCE" ]; do
  DIR="$(CDPATH= cd -P -- "$(dirname -- "$SOURCE")" && pwd)"
  TARGET="$(readlink -- "$SOURCE")"
  case "$TARGET" in
    /*) SOURCE="$TARGET" ;;
    *) SOURCE="$DIR/$TARGET" ;;
  esac
done
SCRIPT_DIR="$(CDPATH= cd -P -- "$(dirname -- "$SOURCE")" && pwd)"

if [ -z "\${MW_APP_NAME:-}" ]; then
  MW_APP_NAME='${escapedAppName}'
  export MW_APP_NAME
fi

if [ -z "\${MW_VIEWS_DIR:-}" ] && [ -d "$SCRIPT_DIR/${viewsRel}" ]; then
  MW_VIEWS_DIR="$SCRIPT_DIR/${viewsRel}"
  export MW_VIEWS_DIR
fi

if [ -z "\${MW_APP_PATH:-}" ]; then
  CHECK_DIR="$SCRIPT_DIR"
  while [ "$CHECK_DIR" != "/" ]; do
    case "$CHECK_DIR" in
      *.app)
        MW_APP_PATH="$CHECK_DIR"
        export MW_APP_PATH
        break
        ;;
    esac
    CHECK_DIR="$(dirname -- "$CHECK_DIR")"
  done
fi

NODE_BIN="$SCRIPT_DIR/${nodeRel}"
if [ ! -x "$NODE_BIN" ]; then
  NODE_BIN="node"
fi

exec "$NODE_BIN" "$SCRIPT_DIR/${cliRel}" "$@"
`;
}

/**
 * Generate the Windows batch launcher (`mw.cmd`) that resolves its own
 * directory via `%~dp0`, sets default MW_* environment variables, locates the
 * bundled Node binary (falling back to `node` on PATH), and propagates
 * `%ERRORLEVEL%`.
 */
export function createWindowsLauncher(options = {}) {
  const nodeRel = (
    options.windowsNodeRelativePath ??
    options.nodeRelativePath ??
    "node.exe"
  )
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const cliRel = (options.cliRelativePath ?? "cli.mjs")
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const viewsRel = (options.viewsRelativePath ?? "views")
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const appName = options.appName ?? "Ante Meridiem";

  return [
    "@echo off",
    "setlocal",
    'set "SCRIPT_DIR=%~dp0"',
    `if not defined MW_APP_NAME set "MW_APP_NAME=${appName}"`,
    `if not defined MW_VIEWS_DIR if exist "%SCRIPT_DIR%${viewsRel}" set "MW_VIEWS_DIR=%SCRIPT_DIR%${viewsRel}"`,
    `set "NODE_BIN=%SCRIPT_DIR%${nodeRel}"`,
    'if not exist "%NODE_BIN%" set "NODE_BIN=node"',
    `"%NODE_BIN%" "%SCRIPT_DIR%${cliRel}" %*`,
    'set "EXIT_CODE=%ERRORLEVEL%"',
    "endlocal & exit /b %EXIT_CODE%",
    "",
  ].join("\r\n");
}

/**
 * Bundle `cli/index.ts` to `<outDir>/cli.mjs` and emit thin POSIX & Windows
 * launcher wrappers (`mw` and `mw.cmd`).
 */
export async function buildCli(options = {}) {
  const packageJsonPath = options.packageJsonPath ?? path.join(root, "package.json");
  const pkg = JSON.parse(await readFile(packageJsonPath, "utf8"));
  const version = options.version ?? pkg.version ?? "0.0.0";
  const appName = options.appName ?? pkg.productName ?? "Ante Meridiem";

  const entryPoint = options.entryPoint ?? path.join(root, "cli", "index.ts");
  const outDir = options.outDir ?? path.join(root, "dist-cli");
  const outFile = path.join(outDir, "cli.mjs");

  await mkdir(outDir, { recursive: true });

  await esbuild.build({
    entryPoints: [entryPoint],
    outfile: outFile,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node24",
    sourcemap: options.sourcemap ?? false,
    minify: options.minify ?? false,
    banner: {
      js: [
        "#!/usr/bin/env node",
        'import { createRequire as __mwCreateRequire } from "node:module";',
        "const require = __mwCreateRequire(import.meta.url);",
      ].join("\n"),
    },
    define: {
      __MW_CLI_VERSION__: JSON.stringify(version),
    },
    logLevel: options.logLevel ?? "info",
  });

  await chmod(outFile, 0o755);

  const launcherOptions = {
    appName,
    nodeRelativePath: options.nodeRelativePath ?? "./node",
    windowsNodeRelativePath: options.windowsNodeRelativePath ?? "node.exe",
    cliRelativePath: "./cli.mjs",
    viewsRelativePath: options.viewsRelativePath ?? "./views",
  };

  const posixLauncherPath = path.join(outDir, "mw");
  const windowsLauncherPath = path.join(outDir, "mw.cmd");

  await writeFile(posixLauncherPath, createPosixLauncher(launcherOptions), "utf8");
  await chmod(posixLauncherPath, 0o755);
  await writeFile(
    windowsLauncherPath,
    createWindowsLauncher(launcherOptions),
    "utf8",
  );

  return {
    outDir,
    outFile,
    posixLauncherPath,
    windowsLauncherPath,
    version,
    appName,
  };
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  const result = await buildCli();
  console.log(
    `Built mw CLI v${result.version} (${result.appName}) -> ${path.relative(root, result.outFile)}`,
  );
}
