export interface LauncherOptions {
  /** Relative path from the launcher script directory to the bundled Node binary (POSIX). */
  nodeRelativePath?: string;
  /** Relative path from the launcher script directory to the bundled Node binary (Windows). */
  windowsNodeRelativePath?: string;
  /** Relative path from the launcher script directory to cli.mjs. */
  cliRelativePath?: string;
  /** Relative path from the launcher script directory to the bundled views directory. */
  viewsRelativePath?: string;
  /** Display name of the host desktop app (e.g. "Ante Meridiem" or "Meridiem"). */
  appName?: string;
}

/**
 * Generate the POSIX shell launcher (`mw`) that resolves symlinks cleanly
 * (e.g. `/usr/local/bin/mw -> /Applications/Ante Meridiem.app/Contents/Resources/cli/mw`),
 * locates the bundled Node runtime, sets default MW_* environment variables,
 * and execs `cli.mjs` with all arguments forwarded intact.
 */
export function createPosixLauncher(options: LauncherOptions = {}): string {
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
 * Generate the Windows batch launcher (`mw.cmd`) that resolves its own directory
 * via `%~dp0`, sets default MW_* environment variables, locates the bundled Node
 * binary (falling back to `node` on PATH), and propagates `%ERRORLEVEL%`.
 */
export function createWindowsLauncher(options: LauncherOptions = {}): string {
  const nodeRel = (options.windowsNodeRelativePath ?? options.nodeRelativePath ?? "node.exe")
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const cliRel = (options.cliRelativePath ?? "cli.mjs")
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const viewsRel = (options.viewsRelativePath ?? "views")
    .replace(/\//g, "\\")
    .replace(/^\.\\/, "");
  const appName = options.appName ?? "Ante Meridiem";

  const lines = [
    "@echo off",
    "setlocal",
    'set "SCRIPT_DIR=%~dp0"',
    `if not defined MW_APP_NAME set "MW_APP_NAME=${appName}"`,
    `if not defined MW_VIEWS_DIR if exist "%SCRIPT_DIR%${viewsRel}" set "MW_VIEWS_DIR=%SCRIPT_DIR%${viewsRel}"`,
    `set "NODE_BIN=%SCRIPT_DIR%${nodeRel}"`,
    'if not exist "%NODE_BIN%" set "NODE_BIN=node"',
    `"%NODE_BIN%" "%SCRIPT_DIR%${cliRel}" %*`,
    "set \"EXIT_CODE=%ERRORLEVEL%\"",
    "endlocal & exit /b %EXIT_CODE%",
    "",
  ];
  return lines.join("\r\n");
}
