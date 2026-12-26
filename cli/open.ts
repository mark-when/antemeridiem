import { spawn } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { getDefaultCliDir } from "./views";

export interface DiscoverAppOptions {
  cliDir?: string;
  env?: NodeJS.ProcessEnv;
  platform?: NodeJS.Platform;
  appName?: string;
}

export interface LaunchAppOptions {
  platform?: NodeJS.Platform;
}

export type AppLauncher = (
  appPath: string,
  filePaths: string[],
  options: LaunchAppOptions,
) => void | Promise<void>;

function existsAsDirectory(target: string): boolean {
  try {
    return statSync(target).isDirectory();
  } catch {
    return false;
  }
}

function existsAsFile(target: string): boolean {
  try {
    return statSync(target).isFile();
  } catch {
    return false;
  }
}

function findEnclosingMacAppBundle(startDir: string): string | null {
  let current = path.resolve(startDir);
  for (let depth = 0; depth < 8; depth++) {
    if (current.endsWith(".app") && existsAsDirectory(current)) {
      return current;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return null;
}

/**
 * Discover the backing desktop application executable or macOS .app bundle.
 */
export function discoverDesktopApp(
  options: DiscoverAppOptions = {},
): string | null {
  const env = options.env ?? process.env;
  const platform = options.platform ?? process.platform;
  const cliDir = options.cliDir ?? getDefaultCliDir();
  const appName = options.appName ?? env.MW_APP_NAME ?? "Ante Meridiem";

  const envOverride = env.MW_APP_PATH?.trim();
  if (envOverride) {
    return envOverride;
  }

  if (platform === "darwin") {
    const enclosingBundle = findEnclosingMacAppBundle(cliDir);
    if (enclosingBundle) {
      return enclosingBundle;
    }

    const macExecutableCandidates = [
      path.resolve(cliDir, "../../../MacOS", appName),
      path.resolve(cliDir, "../../MacOS", appName),
      path.resolve(cliDir, "../../../MacOS/Ante Meridiem"),
      path.resolve(cliDir, "../../../MacOS/Meridiem"),
    ];
    for (const candidate of macExecutableCandidates) {
      if (existsAsFile(candidate)) {
        return candidate;
      }
    }

    const macAppBundleCandidates = [
      `/Applications/${appName}.app`,
      path.join(os.homedir(), "Applications", `${appName}.app`),
      "/Applications/Ante Meridiem.app",
      "/Applications/Meridiem.app",
    ];
    for (const candidate of macAppBundleCandidates) {
      if (existsAsDirectory(candidate)) {
        return candidate;
      }
    }

    return null;
  }

  if (platform === "win32") {
    const winCandidates = [
      path.resolve(cliDir, "../../", `${appName}.exe`),
      path.resolve(cliDir, "../../Ante Meridiem.exe"),
      path.resolve(cliDir, "../../Meridiem.exe"),
      path.resolve(cliDir, "../../../", `${appName}.exe`),
      path.resolve(cliDir, "../../../Ante Meridiem.exe"),
      path.resolve(cliDir, "../../../Meridiem.exe"),
    ];
    for (const candidate of winCandidates) {
      if (existsAsFile(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  // Linux / other POSIX
  const slug = appName.toLowerCase().replace(/\s+/g, "-");
  const linuxCandidates = [
    path.resolve(cliDir, "../../", slug),
    path.resolve(cliDir, "../../ante-meridiem"),
    path.resolve(cliDir, "../../meridiem"),
    path.resolve(cliDir, "../../../", slug),
  ];
  for (const candidate of linuxCandidates) {
    if (existsSync(candidate) && existsAsFile(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Compute the spawn command + arguments to open the desktop app with files.
 */
export function buildAppLaunchCommand(
  appPath: string,
  filePaths: string[],
  platform: NodeJS.Platform = process.platform,
): { command: string; args: string[] } {
  if (platform === "darwin" && appPath.endsWith(".app")) {
    const args =
      filePaths.length > 0
        ? ["-a", appPath, "--args", ...filePaths]
        : ["-a", appPath];
    return { command: "open", args };
  }

  return { command: appPath, args: filePaths };
}

/**
 * Launch the backing desktop application detached so the CLI exits promptly.
 */
export function launchDesktopApp(
  appPath: string,
  filePaths: string[],
  options: LaunchAppOptions = {},
): Promise<void> {
  const platform = options.platform ?? process.platform;
  const { command, args } = buildAppLaunchCommand(appPath, filePaths, platform);

  return new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {
      detached: true,
      stdio: "ignore",
    });

    let settled = false;
    child.once("error", (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });
    child.once("spawn", () => {
      if (!settled) {
        settled = true;
        child.unref();
        resolve();
      }
    });
  });
}

/**
 * Open a URL in the system default browser (used by `mw serve --open`).
 */
export function openUrlInBrowser(
  url: string,
  platform: NodeJS.Platform = process.platform,
): void {
  let command: string;
  let args: string[];

  if (platform === "darwin") {
    command = "open";
    args = [url];
  } else if (platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else {
    command = "xdg-open";
    args = [url];
  }

  const child = spawn(command, args, {
    detached: true,
    stdio: "ignore",
  });
  child.on("error", () => {
    // Browser launch is best-effort
  });
  child.unref();
}
