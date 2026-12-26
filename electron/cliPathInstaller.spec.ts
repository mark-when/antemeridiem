import { describe, expect, test, vi } from "vitest";
import {
  createCliPathInstaller,
  type CliInstallerExecFile,
  type CliInstallerFs,
} from "./cliPathInstaller";

type VirtualEntry =
  | { kind: "file"; content: string }
  | { kind: "symlink"; target: string }
  | { kind: "dir" };

const createMockFs = (
  initial: Record<string, VirtualEntry> = {},
  options: { denyWritePrefixes?: string[] } = {},
) => {
  const entries = new Map<string, VirtualEntry>(Object.entries(initial));
  const denyWritePrefixes = options.denyWritePrefixes ?? [];

  const checkWritePermission = (target: string) => {
    if (denyWritePrefixes.some((prefix) => target.startsWith(prefix))) {
      const error = new Error(`EACCES: permission denied, '${target}'`) as NodeJS.ErrnoException;
      error.code = "EACCES";
      throw error;
    }
  };

  const fsApi: CliInstallerFs = {
    existsSync: (target) => entries.has(target),
    lstatSync: (target) => {
      const entry = entries.get(target);
      if (!entry) {
        const error = new Error(`ENOENT: ${target}`) as NodeJS.ErrnoException;
        error.code = "ENOENT";
        throw error;
      }
      return {
        isSymbolicLink: () => entry.kind === "symlink",
      };
    },
    readlinkSync: (target) => {
      const entry = entries.get(target);
      if (!entry || entry.kind !== "symlink") {
        throw new Error(`EINVAL: not a symlink: ${target}`);
      }
      return entry.target;
    },
    realpathSync: (target) => {
      const entry = entries.get(target);
      if (entry?.kind === "symlink") {
        return entry.target;
      }
      return target;
    },
    mkdirSync: (target) => {
      checkWritePermission(target);
      if (!entries.has(target)) {
        entries.set(target, { kind: "dir" });
      }
    },
    symlinkSync: (target, linkPath) => {
      checkWritePermission(linkPath);
      entries.set(linkPath, { kind: "symlink", target });
    },
    unlinkSync: (target) => {
      checkWritePermission(target);
      if (!entries.has(target)) {
        const error = new Error(`ENOENT: ${target}`) as NodeJS.ErrnoException;
        error.code = "ENOENT";
        throw error;
      }
      entries.delete(target);
    },
    readFileSync: (target) => {
      const entry = entries.get(target);
      if (!entry || entry.kind !== "file") {
        const error = new Error(`ENOENT: ${target}`) as NodeJS.ErrnoException;
        error.code = "ENOENT";
        throw error;
      }
      return entry.content;
    },
    writeFileSync: (target, data) => {
      checkWritePermission(target);
      entries.set(target, { kind: "file", content: data });
    },
    chmodSync: () => {},
    readdirSync: (target) => {
      const prefix = target.endsWith("\\") || target.endsWith("/")
        ? target
        : `${target}${target.includes("\\") ? "\\" : "/"}`;
      const children: string[] = [];
      for (const key of entries.keys()) {
        if (key.startsWith(prefix)) {
          const rest = key.slice(prefix.length);
          if (rest && !rest.includes("/") && !rest.includes("\\")) {
            children.push(rest);
          }
        }
      }
      return children;
    },
    rmdirSync: (target) => {
      checkWritePermission(target);
      entries.delete(target);
    },
  };

  return { fsApi, entries };
};

describe("cliPathInstaller", () => {
  describe("macOS (darwin)", () => {
    const cliPath = "/Applications/Ante Meridiem.app/Contents/Resources/cli/mw";

    test("reports not installed, installs via symlink, and uninstalls cleanly", async () => {
      const { fsApi, entries } = createMockFs({
        [cliPath]: { kind: "file", content: "#!/bin/sh" },
      });
      const installer = createCliPathInstaller({
        platform: "darwin",
        fs: fsApi,
        homedir: () => "/Users/alice",
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "/Applications/Ante Meridiem.app/Contents/Resources",
          appPath: "/Applications/Ante Meridiem.app/Contents/Resources/app.asar",
          execPath: "/Applications/Ante Meridiem.app/Contents/MacOS/Ante Meridiem",
        },
      });

      const before = await installer.getStatus();
      expect(before).toEqual({
        supported: true,
        installed: false,
        cliPath,
        installPath: "/usr/local/bin/mw",
        warning: undefined,
      });

      const installResult = await installer.install();
      expect(installResult.ok).toBe(true);
      expect(installResult.status.installed).toBe(true);
      expect(entries.get("/usr/local/bin/mw")).toEqual({
        kind: "symlink",
        target: cliPath,
      });

      const uninstallResult = await installer.uninstall();
      expect(uninstallResult.ok).toBe(true);
      expect(uninstallResult.status.installed).toBe(false);
      expect(entries.has("/usr/local/bin/mw")).toBe(false);
    });

    test("detects when /usr/local/bin/mw is linked to another app bundle and refuses to uninstall it", async () => {
      const otherCliPath = "/Applications/Meridiem.app/Contents/Resources/cli/mw";
      const { fsApi, entries } = createMockFs({
        [cliPath]: { kind: "file", content: "#!/bin/sh" },
        [otherCliPath]: { kind: "file", content: "#!/bin/sh" },
        "/usr/local/bin/mw": { kind: "symlink", target: otherCliPath },
      });
      const installer = createCliPathInstaller({
        platform: "darwin",
        fs: fsApi,
        homedir: () => "/Users/alice",
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "/Applications/Ante Meridiem.app/Contents/Resources",
          appPath: "/Applications/Ante Meridiem.app/Contents/Resources/app.asar",
          execPath: "/Applications/Ante Meridiem.app/Contents/MacOS/Ante Meridiem",
        },
      });

      const status = await installer.getStatus();
      expect(status.installed).toBe(false);
      expect(status.installedByOtherApp).toBe("Meridiem");

      const uninstallResult = await installer.uninstall();
      expect(uninstallResult.ok).toBe(false);
      expect(uninstallResult.error).toContain("Meridiem");
      expect(entries.get("/usr/local/bin/mw")).toEqual({
        kind: "symlink",
        target: otherCliPath,
      });

      // Installing switches ownership to Ante Meridiem
      const installResult = await installer.install();
      expect(installResult.ok).toBe(true);
      expect(installResult.status.installed).toBe(true);
      expect(entries.get("/usr/local/bin/mw")).toEqual({
        kind: "symlink",
        target: cliPath,
      });
    });

    test("warns when running from a DMG volume or outside /Applications", async () => {
      const dmgCli = "/Volumes/Ante Meridiem/Ante Meridiem.app/Contents/Resources/cli/mw";
      const { fsApi } = createMockFs({
        [dmgCli]: { kind: "file", content: "#!/bin/sh" },
      });
      const installer = createCliPathInstaller({
        platform: "darwin",
        fs: fsApi,
        homedir: () => "/Users/alice",
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "/Volumes/Ante Meridiem/Ante Meridiem.app/Contents/Resources",
          appPath: "/Volumes/Ante Meridiem/Ante Meridiem.app/Contents/Resources/app.asar",
          execPath: "/Volumes/Ante Meridiem/Ante Meridiem.app/Contents/MacOS/Ante Meridiem",
        },
      });

      const status = await installer.getStatus();
      expect(status.supported).toBe(true);
      expect(status.warning).toContain("/Volumes/");
    });

    test("falls back to osascript with escaped shell paths on EACCES", async () => {
      const quotedCli = "/Applications/Bob's Ante Meridiem.app/Contents/Resources/cli/mw";
      const { fsApi, entries } = createMockFs(
        { [quotedCli]: { kind: "file", content: "#!/bin/sh" } },
        { denyWritePrefixes: ["/usr/local/bin"] },
      );
      const execFile = vi.fn<CliInstallerExecFile>(async (_file, args) => {
        if (args[1]?.includes("ln -sf")) {
          entries.set("/usr/local/bin/mw", { kind: "symlink", target: quotedCli });
        } else if (args[1]?.includes("rm -f")) {
          entries.delete("/usr/local/bin/mw");
        }
        return { stdout: "", stderr: "" };
      });
      const installer = createCliPathInstaller({
        platform: "darwin",
        fs: fsApi,
        execFile,
        homedir: () => "/Users/bob",
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "/Applications/Bob's Ante Meridiem.app/Contents/Resources",
          appPath: "/Applications/Bob's Ante Meridiem.app/Contents/Resources/app.asar",
          execPath: "/Applications/Bob's Ante Meridiem.app/Contents/MacOS/Ante Meridiem",
        },
      });

      const installResult = await installer.install();
      expect(installResult.ok).toBe(true);
      expect(execFile).toHaveBeenCalledWith(
        "osascript",
        expect.arrayContaining([
          "-e",
          expect.stringContaining("with administrator privileges"),
        ]),
      );
      expect(execFile.mock.calls[0][1][1]).toContain("'\\\\''");

      const uninstallResult = await installer.uninstall();
      expect(uninstallResult.ok).toBe(true);
      expect(execFile).toHaveBeenCalledTimes(2);
    });
  });

  describe("Windows (win32)", () => {
    const cliPath = "C:\\Users\\Alice\\AppData\\Local\\antemeridiem\\app-1.0.0\\resources\\cli\\mw.cmd";
    const posixCliPath = "C:\\Users\\Alice\\AppData\\Local\\antemeridiem\\app-1.0.0\\resources\\cli\\mw";
    const binDir = "C:\\Users\\Alice\\AppData\\Local\\Markwhen\\bin";
    const cmdShim = `${binDir}\\mw.cmd`;
    const posixShim = `${binDir}\\mw`;

    test("writes shims with owner header, updates user Path, detects other app, and uninstalls", async () => {
      let userPath = "C:\\Windows\\System32";
      const { fsApi, entries } = createMockFs({
        [cliPath]: { kind: "file", content: "@echo off" },
        [posixCliPath]: { kind: "file", content: "#!/bin/sh" },
      });

      const execFile = vi.fn<CliInstallerExecFile>(async (_file, args, opts) => {
        const command = args.join(" ");
        if (command.includes("GetEnvironmentVariable")) {
          return { stdout: `${userPath}\r\n`, stderr: "" };
        }
        if (command.includes("SetEnvironmentVariable")) {
          userPath = opts?.env?.MARKWHEN_CLI_USER_PATH ?? "";
          return { stdout: "", stderr: "" };
        }
        return { stdout: "", stderr: "" };
      });

      const installer = createCliPathInstaller({
        platform: "win32",
        env: { LOCALAPPDATA: "C:\\Users\\Alice\\AppData\\Local" },
        homedir: () => "C:\\Users\\Alice",
        fs: fsApi,
        execFile,
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "C:\\Users\\Alice\\AppData\\Local\\antemeridiem\\app-1.0.0\\resources",
          appPath: "C:\\Users\\Alice\\AppData\\Local\\antemeridiem\\app-1.0.0\\resources\\app.asar",
          execPath: "C:\\Users\\Alice\\AppData\\Local\\antemeridiem\\app-1.0.0\\Ante Meridiem.exe",
        },
      });

      const installResult = await installer.install();
      expect(installResult.ok).toBe(true);
      expect(installResult.status.installed).toBe(true);
      expect(userPath).toContain(binDir);

      const cmdEntry = entries.get(cmdShim);
      expect(cmdEntry?.kind).toBe("file");
      if (cmdEntry?.kind === "file") {
        expect(cmdEntry.content).toContain("REM markwhen-cli-owner: Ante Meridiem");
        expect(cmdEntry.content).toContain(`"${cliPath}" %*`);
      }

      const posixEntry = entries.get(posixShim);
      expect(posixEntry?.kind).toBe("file");
      if (posixEntry?.kind === "file") {
        expect(posixEntry.content).toContain("# markwhen-cli-owner: Ante Meridiem");
        expect(posixEntry.content).toContain("/c/Users/Alice/AppData/Local/antemeridiem/app-1.0.0/resources/cli/mw");
      }

      // Check another app detects ownership
      const otherAppInstaller = createCliPathInstaller({
        platform: "win32",
        env: { LOCALAPPDATA: "C:\\Users\\Alice\\AppData\\Local" },
        homedir: () => "C:\\Users\\Alice",
        fs: fsApi,
        execFile,
        app: {
          appName: "Meridiem",
          isPackaged: true,
          resourcesPath: "C:\\Users\\Alice\\AppData\\Local\\meridiem\\app-1.0.0\\resources",
          appPath: "C:\\Users\\Alice\\AppData\\Local\\meridiem\\app-1.0.0\\resources\\app.asar",
          execPath: "C:\\Users\\Alice\\AppData\\Local\\meridiem\\app-1.0.0\\Meridiem.exe",
        },
      });
      entries.set(
        "C:\\Users\\Alice\\AppData\\Local\\meridiem\\app-1.0.0\\resources\\cli\\mw.cmd",
        { kind: "file", content: "@echo off" },
      );
      const otherStatus = await otherAppInstaller.getStatus();
      expect(otherStatus.installed).toBe(false);
      expect(otherStatus.installedByOtherApp).toBe("Ante Meridiem");

      // Uninstall removes shims and cleans user Path
      const uninstallResult = await installer.uninstall();
      expect(uninstallResult.ok).toBe(true);
      expect(uninstallResult.status.installed).toBe(false);
      expect(entries.has(cmdShim)).toBe(false);
      expect(entries.has(posixShim)).toBe(false);
      expect(userPath).toBe("C:\\Windows\\System32");
    });
  });

  describe("Linux & development mode", () => {
    test("symlinks ~/.local/bin/mw on Linux and warns if missing from PATH", async () => {
      const cliPath = "/opt/antemeridiem/resources/cli/mw";
      const { fsApi, entries } = createMockFs({
        [cliPath]: { kind: "file", content: "#!/bin/sh" },
      });
      const installer = createCliPathInstaller({
        platform: "linux",
        env: { PATH: "/usr/bin:/bin" },
        homedir: () => "/home/alice",
        fs: fsApi,
        app: {
          appName: "Ante Meridiem",
          isPackaged: true,
          resourcesPath: "/opt/antemeridiem/resources",
          appPath: "/opt/antemeridiem/resources/app.asar",
          execPath: "/opt/antemeridiem/antemeridiem",
        },
      });

      const status = await installer.getStatus();
      expect(status.supported).toBe(true);
      expect(status.installPath).toBe("/home/alice/.local/bin/mw");
      expect(status.warning).toContain("/home/alice/.local/bin");

      const installed = await installer.install();
      expect(installed.ok).toBe(true);
      expect(entries.get("/home/alice/.local/bin/mw")).toEqual({
        kind: "symlink",
        target: cliPath,
      });
    });

    test("falls back gracefully in unpackaged dev mode when dist-cli is absent", async () => {
      const { fsApi } = createMockFs();
      const installer = createCliPathInstaller({
        platform: "darwin",
        fs: fsApi,
        homedir: () => "/Users/alice",
        cwd: () => "/repo",
        app: {
          appName: "Ante Meridiem",
          isPackaged: false,
          resourcesPath: "/repo/node_modules/electron/dist",
          appPath: "/repo",
          execPath: "/repo/node_modules/electron/dist/Electron",
        },
      });

      const status = await installer.getStatus();
      expect(status.supported).toBe(false);
      expect(status.cliPath).toBeNull();
      expect(status.warning).toBeTruthy();

      const installResult = await installer.install();
      expect(installResult.ok).toBe(false);
    });
  });
});
