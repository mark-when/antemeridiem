import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createStageCliBundleHook } from "../forge.shared.config";

const tempDirs: string[] = [];

const makeTempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "antemeridiem-cli-pkg-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  vi.unstubAllEnvs();
  while (tempDirs.length > 0) {
    fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
  }
});

const runHook = (
  hook: ReturnType<typeof createStageCliBundleHook>,
  buildPath: string,
  platform: string,
  arch: string,
) =>
  new Promise<void>((resolve, reject) => {
    hook(buildPath, "43.0.0", platform, arch, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });

describe("createStageCliBundleHook", () => {
  test("stages cli.mjs, views, node runtime, and launchers for Ante Meridiem on macOS", async () => {
    const root = makeTempDir();
    const antemeridiemRoot = path.join(root, "antemeridiem");
    const buildPath = path.join(root, "build");
    const appResources = path.join(
      buildPath,
      "Ante Meridiem.app",
      "Contents",
      "Resources",
    );
    const fakeNode = path.join(root, "fake-node");

    fs.mkdirSync(path.join(antemeridiemRoot, "dist-cli"), { recursive: true });
    fs.writeFileSync(
      path.join(antemeridiemRoot, "dist-cli", "cli.mjs"),
      "console.log('cli');",
    );
    fs.mkdirSync(
      path.join(antemeridiemRoot, ".local-assets", "_bundled-views", "timeline"),
      { recursive: true },
    );
    fs.writeFileSync(
      path.join(
        antemeridiemRoot,
        ".local-assets",
        "_bundled-views",
        "timeline",
        "index.html",
      ),
      "<html></html>",
    );
    fs.mkdirSync(appResources, { recursive: true });
    fs.writeFileSync(fakeNode, "node-binary");
    vi.stubEnv("MERIDIEM_CLI_NODE_PATH", fakeNode);

    const hook = createStageCliBundleHook({
      antemeridiemRoot,
      productRoot: antemeridiemRoot,
      local: true,
      appName: "Ante Meridiem",
    });

    await runHook(hook, buildPath, "darwin", "x64");

    const cliDir = path.join(appResources, "cli");
    expect(fs.readFileSync(path.join(cliDir, "cli.mjs"), "utf8")).toBe(
      "console.log('cli');",
    );
    expect(
      fs.existsSync(path.join(cliDir, "views", "timeline", "index.html")),
    ).toBe(true);
    expect(fs.readFileSync(path.join(cliDir, "node"), "utf8")).toBe(
      "node-binary",
    );
    const mwSh = fs.readFileSync(path.join(cliDir, "mw"), "utf8");
    expect(mwSh).toContain('NODE_BIN="$CLI_DIR/./node"');
    expect(mwSh).toContain("Ante Meridiem");
    expect(fs.statSync(path.join(cliDir, "mw")).mode & 0o111).not.toBe(0);
  });

  test("stages Windows launchers reusing sync-agent node for Connected Meridiem without copying node", async () => {
    const root = makeTempDir();
    const antemeridiemRoot = path.join(root, "antemeridiem");
    const webRoot = path.join(root, "web");
    const buildPath = path.join(root, "build");
    const resourcesDir = path.join(buildPath, "resources");

    fs.mkdirSync(path.join(antemeridiemRoot, "dist-cli"), { recursive: true });
    fs.writeFileSync(
      path.join(antemeridiemRoot, "dist-cli", "cli.mjs"),
      "console.log('cli');",
    );
    fs.mkdirSync(path.join(webRoot, "public", "_bundled-views", "calendar"), {
      recursive: true,
    });
    fs.writeFileSync(
      path.join(webRoot, "public", "_bundled-views", "calendar", "index.html"),
      "<html></html>",
    );
    fs.mkdirSync(resourcesDir, { recursive: true });

    const hook = createStageCliBundleHook({
      antemeridiemRoot,
      productRoot: webRoot,
      local: false,
      appName: "Meridiem",
      nodeRelativePath: (platform) =>
        platform === "win32"
          ? "..\\sync-agent\\node.exe"
          : "../sync-agent/node",
    });

    await runHook(hook, buildPath, "win32", "arm64");

    const cliDir = path.join(resourcesDir, "cli");
    expect(fs.existsSync(path.join(cliDir, "node.exe"))).toBe(false);
    expect(fs.existsSync(path.join(cliDir, "node"))).toBe(false);
    expect(
      fs.existsSync(path.join(cliDir, "views", "calendar", "index.html")),
    ).toBe(true);
    const mwCmd = fs.readFileSync(path.join(cliDir, "mw.cmd"), "utf8");
    expect(mwCmd).toContain('set "NODE_BIN=%CLI_DIR%..\\sync-agent\\node.exe"');
    expect(mwCmd).toContain('"%NODE_BIN%" "%CLI_DIR%cli.mjs" %*');
    expect(mwCmd).toContain("MW_APP_NAME=Meridiem");
    const mwSh = fs.readFileSync(path.join(cliDir, "mw"), "utf8");
    expect(mwSh).toContain('NODE_BIN="$CLI_DIR/../sync-agent/node.exe"');
    expect(mwSh).toContain("MW_APP_NAME='Meridiem'");
  });

  test("throws a clear error when dist-cli/cli.mjs is missing", async () => {
    const root = makeTempDir();
    const hook = createStageCliBundleHook({
      antemeridiemRoot: root,
      productRoot: root,
      local: true,
      appName: "Ante Meridiem",
    });

    await expect(runHook(hook, root, "darwin", "arm64")).rejects.toThrow(
      "npm run build:cli",
    );
  });
});
