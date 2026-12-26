import { execFile as execFileCb } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import type {
  CliPathActionResult,
  CliPathStatus,
} from "../src/types/desktopElectron";

export type { CliPathActionResult, CliPathStatus };

const execFileAsync = promisify(execFileCb);

const WINDOWS_OWNER_COMMENT_PREFIX = "REM markwhen-cli-owner: ";
const WINDOWS_TARGET_COMMENT_PREFIX = "REM markwhen-cli-target: ";
const POSIX_OWNER_COMMENT_PREFIX = "# markwhen-cli-owner: ";

export interface CliInstallerAppContext {
  appName: string;
  isPackaged: boolean;
  resourcesPath: string;
  appPath: string;
  execPath: string;
}

export interface CliInstallerFs {
  existsSync(target: string): boolean;
  lstatSync(target: string): { isSymbolicLink(): boolean };
  readlinkSync(target: string): string;
  realpathSync(target: string): string;
  mkdirSync(target: string, options?: { recursive?: boolean }): void;
  symlinkSync(target: string, linkPath: string): void;
  unlinkSync(target: string): void;
  readFileSync(target: string, encoding: "utf8"): string;
  writeFileSync(target: string, data: string, encoding: "utf8"): void;
  chmodSync(target: string, mode: number): void;
  readdirSync(target: string): string[];
  rmdirSync(target: string): void;
}

export type CliInstallerExecFile = (
  file: string,
  args: string[],
  options?: { env?: NodeJS.ProcessEnv },
) => Promise<{ stdout: string; stderr: string }>;

export interface CliPathInstallerDeps {
  platform?: NodeJS.Platform;
  env?: NodeJS.ProcessEnv;
  homedir?: () => string;
  cwd?: () => string;
  fs?: CliInstallerFs;
  execFile?: CliInstallerExecFile;
  app: CliInstallerAppContext;
}

export const shellSingleQuote = (value: string): string =>
  `'${value.replace(/'/g, `'\\''`)}'`;

export const appleScriptDoubleQuote = (value: string): string =>
  `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

const isPermissionError = (error: unknown): boolean => {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "EACCES" || code === "EPERM" || code === "EROFS";
};

const extractMacAppBundleName = (targetPath: string): string | undefined => {
  const normalized = targetPath.replace(/\\/g, "/");
  const match = normalized.match(/\/([^/]+)\.app(?:\/|$)/);
  return match?.[1];
};

const normalizeWindowsPathEntry = (entry: string): string =>
  entry.trim().replace(/[\\/]+$/, "").toLowerCase();

const toGitBashPath = (windowsPath: string): string => {
  const slashPath = windowsPath.replace(/\\/g, "/");
  const driveMatch = slashPath.match(/^([A-Za-z]):\/(.*)$/);
  if (driveMatch) {
    return `/${driveMatch[1].toLowerCase()}/${driveMatch[2]}`;
  }
  return slashPath;
};

const parseWindowsShimMetadata = (
  content: string,
): { owner?: string; target?: string } => {
  let owner: string | undefined;
  let target: string | undefined;
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.startsWith(WINDOWS_OWNER_COMMENT_PREFIX)) {
      owner = line.slice(WINDOWS_OWNER_COMMENT_PREFIX.length).trim();
    } else if (line.startsWith(POSIX_OWNER_COMMENT_PREFIX)) {
      owner = line.slice(POSIX_OWNER_COMMENT_PREFIX.length).trim();
    } else if (line.startsWith(WINDOWS_TARGET_COMMENT_PREFIX)) {
      target = line.slice(WINDOWS_TARGET_COMMENT_PREFIX.length).trim();
    }
  }
  return { owner, target };
};

const buildWindowsCmdShim = (appName: string, cliPath: string): string =>
  [
    "@echo off",
    `${WINDOWS_OWNER_COMMENT_PREFIX}${appName}`,
    `${WINDOWS_TARGET_COMMENT_PREFIX}${cliPath}`,
    `"${cliPath}" %*`,
    "",
  ].join("\r\n");

const buildWindowsPosixShim = (
  appName: string,
  cliPath: string,
  posixLauncherPath: string,
): string =>
  [
    "#!/usr/bin/env sh",
    `${POSIX_OWNER_COMMENT_PREFIX}${appName}`,
    `# markwhen-cli-target: ${cliPath}`,
    `exec ${shellSingleQuote(toGitBashPath(posixLauncherPath))} "$@"`,
    "",
  ].join("\n");

export const createCliPathInstaller = (deps: CliPathInstallerDeps) => {
  const platform = deps.platform ?? process.platform;
  const env = deps.env ?? process.env;
  const homedir = deps.homedir ?? os.homedir;
  const cwd = deps.cwd ?? process.cwd;
  const fsApi: CliInstallerFs = deps.fs ?? fs;
  const execFile: CliInstallerExecFile =
    deps.execFile ??
    (async (file, args, options) => {
      const result = await execFileAsync(file, args, {
        env: options?.env ?? env,
      });
      return {
        stdout: String(result.stdout ?? ""),
        stderr: String(result.stderr ?? ""),
      };
    });
  const pathApi = platform === "win32" ? path.win32 : path.posix;
  const { appName, isPackaged, resourcesPath, appPath, execPath } = deps.app;

  const resolveInstallPath = (): string | null => {
    if (platform === "darwin") {
      return "/usr/local/bin/mw";
    }
    if (platform === "win32") {
      const localAppData =
        env.LOCALAPPDATA || path.win32.join(homedir(), "AppData", "Local");
      return path.win32.join(localAppData, "Markwhen", "bin", "mw.cmd");
    }
    if (platform === "linux") {
      return path.posix.join(homedir(), ".local", "bin", "mw");
    }
    return null;
  };

  const resolveCliPath = (): { cliPath: string | null; warning?: string } => {
    const launcherName = platform === "win32" ? "mw.cmd" : "mw";
    if (isPackaged) {
      const packagedPath = pathApi.join(resourcesPath, "cli", launcherName);
      if (fsApi.existsSync(packagedPath)) {
        return { cliPath: packagedPath };
      }
      return {
        cliPath: null,
        warning: `Bundled CLI launcher was not found at ${packagedPath}.`,
      };
    }

    const devCandidates = [
      pathApi.join(appPath, "dist-cli", launcherName),
      pathApi.join(cwd(), "dist-cli", launcherName),
    ];
    for (const candidate of devCandidates) {
      if (fsApi.existsSync(candidate)) {
        return { cliPath: candidate };
      }
    }

    return {
      cliPath: null,
      warning:
        "CLI PATH installation is unavailable in unpackaged development mode unless dist-cli/mw is built.",
    };
  };

  const computeLocationWarning = (cliPath: string): string | undefined => {
    if (platform === "darwin" && isPackaged) {
      const normalizedExec = execPath.replace(/\\/g, "/");
      const normalizedCli = cliPath.replace(/\\/g, "/");
      if (
        normalizedExec.startsWith("/Volumes/") ||
        normalizedCli.startsWith("/Volumes/")
      ) {
        return `${appName} is running from a disk image (/Volumes/). Move it to /Applications before installing 'mw' in PATH.`;
      }
      const userAppsDir = `${homedir().replace(/\\/g, "/")}/Applications/`;
      if (
        !normalizedExec.startsWith("/Applications/") &&
        !normalizedExec.startsWith(userAppsDir)
      ) {
        return `${appName} is running outside /Applications. Moving the app later will break the 'mw' symlink.`;
      }
    }

    if (platform === "linux") {
      const localBin = path.posix.join(homedir(), ".local", "bin");
      const pathEntries = (env.PATH ?? "")
        .split(":")
        .map((entry) => entry.replace(/\/+$/, ""));
      if (!pathEntries.includes(localBin.replace(/\/+$/, ""))) {
        return `Add ${localBin} to your shell PATH to run 'mw' from a terminal.`;
      }
    }

    return undefined;
  };

  const pathsPointToSameTarget = (
    linkTarget: string,
    expectedCliPath: string,
  ): boolean => {
    const resolvedLink = pathApi.resolve(linkTarget);
    const resolvedExpected = pathApi.resolve(expectedCliPath);
    if (resolvedLink === resolvedExpected) {
      return true;
    }
    try {
      return (
        fsApi.realpathSync(resolvedLink) ===
        fsApi.realpathSync(resolvedExpected)
      );
    } catch {
      return false;
    }
  };

  const readWindowsUserPath = async (): Promise<string> => {
    try {
      const { stdout } = await execFile("powershell.exe", [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Environment]::GetEnvironmentVariable('Path', 'User')",
      ]);
      return stdout.trim();
    } catch {
      try {
        const { stdout } = await execFile("reg", [
          "query",
          "HKCU\\Environment",
          "/v",
          "Path",
        ]);
        const match = stdout.match(/Path\s+REG_(?:EXPAND_)?SZ\s+(.+)/i);
        return match?.[1]?.trim() ?? "";
      } catch {
        return "";
      }
    }
  };

  const writeWindowsUserPath = async (nextPath: string): Promise<void> => {
    await execFile(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        "[Environment]::SetEnvironmentVariable('Path', $env:MARKWHEN_CLI_USER_PATH, 'User')",
      ],
      {
        env: {
          ...env,
          MARKWHEN_CLI_USER_PATH: nextPath,
        },
      },
    );
  };

  const getStatus = async (): Promise<CliPathStatus> => {
    const installPath = resolveInstallPath();
    if (!installPath) {
      return {
        supported: false,
        installed: false,
        cliPath: null,
        installPath: null,
        warning: `CLI PATH installation is not supported on platform '${platform}'.`,
      };
    }

    const { cliPath, warning: resolveWarning } = resolveCliPath();
    if (!cliPath) {
      return {
        supported: false,
        installed: false,
        cliPath: null,
        installPath,
        warning: resolveWarning,
      };
    }

    const locationWarning = computeLocationWarning(cliPath);

    if (platform === "darwin" || platform === "linux") {
      try {
        const stat = fsApi.lstatSync(installPath);
        if (!stat.isSymbolicLink()) {
          return {
            supported: true,
            installed: false,
            installedByOtherApp: installPath,
            cliPath,
            installPath,
            warning: locationWarning,
          };
        }

        const rawTarget = fsApi.readlinkSync(installPath);
        const resolvedTarget = pathApi.resolve(
          pathApi.dirname(installPath),
          rawTarget,
        );
        if (pathsPointToSameTarget(resolvedTarget, cliPath)) {
          return {
            supported: true,
            installed: true,
            cliPath,
            installPath,
            warning: locationWarning,
          };
        }

        const otherApp =
          platform === "darwin"
            ? extractMacAppBundleName(resolvedTarget) ?? rawTarget
            : rawTarget;
        return {
          supported: true,
          installed: false,
          installedByOtherApp: otherApp,
          cliPath,
          installPath,
          warning: locationWarning,
        };
      } catch (error) {
        const code = (error as NodeJS.ErrnoException | undefined)?.code;
        if (code === "ENOENT") {
          return {
            supported: true,
            installed: false,
            cliPath,
            installPath,
            warning: locationWarning,
          };
        }
        return {
          supported: true,
          installed: false,
          cliPath,
          installPath,
          warning:
            locationWarning ??
            (error instanceof Error ? error.message : String(error)),
        };
      }
    }

    // Windows
    const binDir = path.win32.dirname(installPath);
    if (!fsApi.existsSync(installPath)) {
      return {
        supported: true,
        installed: false,
        cliPath,
        installPath,
        warning: locationWarning,
      };
    }

    let owner: string | undefined;
    let target: string | undefined;
    try {
      const content = fsApi.readFileSync(installPath, "utf8");
      ({ owner, target } = parseWindowsShimMetadata(content));
    } catch {
      return {
        supported: true,
        installed: false,
        cliPath,
        installPath,
        warning: locationWarning,
      };
    }

    const sameOwner = owner === appName;
    const sameTarget =
      typeof target === "string" &&
      normalizeWindowsPathEntry(target) === normalizeWindowsPathEntry(cliPath);
    if (sameOwner && sameTarget) {
      const userPath = await readWindowsUserPath();
      const entries = userPath
        .split(";")
        .map((entry) => normalizeWindowsPathEntry(entry))
        .filter(Boolean);
      const inUserPath = entries.includes(normalizeWindowsPathEntry(binDir));
      return {
        supported: true,
        installed: inUserPath,
        cliPath,
        installPath,
        warning: inUserPath
          ? locationWarning
          : `${binDir} is not in your user PATH yet. Run Install to update PATH.`,
      };
    }

    return {
      supported: true,
      installed: false,
      installedByOtherApp: owner || target || installPath,
      cliPath,
      installPath,
      warning: locationWarning,
    };
  };

  const runMacAdminShell = async (shellCommand: string): Promise<void> => {
    const script = `do shell script ${appleScriptDoubleQuote(shellCommand)} with administrator privileges`;
    await execFile("osascript", ["-e", script]);
  };

  const install = async (): Promise<CliPathActionResult> => {
    const current = await getStatus();
    if (!current.supported || !current.cliPath || !current.installPath) {
      return {
        ok: false,
        status: current,
        error:
          current.warning ?? "CLI PATH installation is not supported here.",
      };
    }

    const { cliPath, installPath } = current;

    try {
      if (platform === "darwin" || platform === "linux") {
        const parentDir = pathApi.dirname(installPath);
        try {
          fsApi.mkdirSync(parentDir, { recursive: true });
          try {
            fsApi.lstatSync(installPath);
            fsApi.unlinkSync(installPath);
          } catch (error) {
            const code = (error as NodeJS.ErrnoException | undefined)?.code;
            if (code !== "ENOENT") {
              throw error;
            }
          }
          fsApi.symlinkSync(cliPath, installPath);
        } catch (error) {
          if (platform === "darwin" && isPermissionError(error)) {
            const cmd = `mkdir -p ${shellSingleQuote(parentDir)} && ln -sf ${shellSingleQuote(cliPath)} ${shellSingleQuote(installPath)}`;
            await runMacAdminShell(cmd);
          } else {
            throw error;
          }
        }
      } else if (platform === "win32") {
        const binDir = path.win32.dirname(installPath);
        const posixShimPath = path.win32.join(binDir, "mw");
        const bundledPosixLauncher = path.win32.join(
          path.win32.dirname(cliPath),
          "mw",
        );

        fsApi.mkdirSync(binDir, { recursive: true });
        fsApi.writeFileSync(
          installPath,
          buildWindowsCmdShim(appName, cliPath),
          "utf8",
        );
        fsApi.writeFileSync(
          posixShimPath,
          buildWindowsPosixShim(
            appName,
            cliPath,
            fsApi.existsSync(bundledPosixLauncher)
              ? bundledPosixLauncher
              : cliPath,
          ),
          "utf8",
        );

        const existingUserPath = await readWindowsUserPath();
        const entries = existingUserPath
          .split(";")
          .map((entry) => entry.trim())
          .filter(Boolean);
        const normalizedBin = normalizeWindowsPathEntry(binDir);
        const alreadyPresent = entries.some(
          (entry) => normalizeWindowsPathEntry(entry) === normalizedBin,
        );
        if (!alreadyPresent) {
          const nextUserPath = [...entries, binDir].join(";");
          await writeWindowsUserPath(nextUserPath);
        }
      }

      const nextStatus = await getStatus();
      return { ok: nextStatus.installed, status: nextStatus };
    } catch (error) {
      const nextStatus = await getStatus();
      return {
        ok: false,
        status: nextStatus,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  };

  const uninstall = async (): Promise<CliPathActionResult> => {
    const current = await getStatus();
    if (!current.supported || !current.installPath) {
      return {
        ok: false,
        status: current,
        error:
          current.warning ?? "CLI PATH installation is not supported here.",
      };
    }

    const { installPath } = current;
    if (!current.installed) {
      if (current.installedByOtherApp) {
        return {
          ok: false,
          status: current,
          error: `'mw' is currently linked to ${current.installedByOtherApp}, not ${appName}.`,
        };
      }
      return { ok: true, status: current };
    }

    try {
      if (platform === "darwin" || platform === "linux") {
        try {
          fsApi.unlinkSync(installPath);
        } catch (error) {
          if (platform === "darwin" && isPermissionError(error)) {
            await runMacAdminShell(`rm -f ${shellSingleQuote(installPath)}`);
          } else {
            throw error;
          }
        }
      } else if (platform === "win32") {
        const binDir = path.win32.dirname(installPath);
        const posixShimPath = path.win32.join(binDir, "mw");

        if (fsApi.existsSync(installPath)) {
          fsApi.unlinkSync(installPath);
        }
        if (fsApi.existsSync(posixShimPath)) {
          fsApi.unlinkSync(posixShimPath);
        }

        let isEmpty = false;
        try {
          const remaining = fsApi.readdirSync(binDir);
          isEmpty = remaining.length === 0;
          if (isEmpty) {
            fsApi.rmdirSync(binDir);
          }
        } catch {
          isEmpty = false;
        }

        if (isEmpty) {
          const existingUserPath = await readWindowsUserPath();
          const normalizedBin = normalizeWindowsPathEntry(binDir);
          const filtered = existingUserPath
            .split(";")
            .map((entry) => entry.trim())
            .filter(
              (entry) =>
                entry.length > 0 &&
                normalizeWindowsPathEntry(entry) !== normalizedBin,
            );
          await writeWindowsUserPath(filtered.join(";"));
        }
      }

      const nextStatus = await getStatus();
      return { ok: !nextStatus.installed, status: nextStatus };
    } catch (error) {
      const nextStatus = await getStatus();
      return {
        ok: false,
        status: nextStatus,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  };

  return {
    getStatus,
    install,
    uninstall,
  };
};
