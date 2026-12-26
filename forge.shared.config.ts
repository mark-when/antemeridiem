import type { ForgeConfig } from "@electron-forge/shared-types";
import { MakerSquirrel } from "@electron-forge/maker-squirrel";
import { MakerZIP } from "@electron-forge/maker-zip";
import { MakerDeb } from "@electron-forge/maker-deb";
import { MakerRpm } from "@electron-forge/maker-rpm";
import { VitePlugin } from "@electron-forge/plugin-vite";
import { FusesPlugin } from "@electron-forge/plugin-fuses";
import { FuseV1Options, FuseVersion } from "@electron/fuses";
import { execFileSync } from "child_process";
import fs from "fs";
import { tmpdir } from "os";
import path from "path";
import * as glob from "glob";
import type { MakerSquirrelConfig } from "@electron-forge/maker-squirrel";


const copyRuntimePackage = (
  packageName: string,
  buildPath: string,
  copied = new Set<string>(),
  productRoot = __dirname,
) => {
  if (copied.has(packageName)) return;
  copied.add(packageName);

  const source = path.join(productRoot, "node_modules", packageName);
  const destination = path.join(buildPath, "node_modules", packageName);
  const packageJsonPath = path.join(source, "package.json");
  const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, "utf8")) as {
    dependencies?: Record<string, string>;
    optionalDependencies?: Record<string, string>;
  };

  fs.cpSync(source, destination, { recursive: true });

  for (const dependency of Object.keys({
    ...packageJson.dependencies,
    ...packageJson.optionalDependencies,
  })) {
    copyRuntimePackage(dependency, buildPath, copied, productRoot);
  }
};

export const getMacAppBundlePath = (buildPath: string) => {
  let candidate = buildPath;

  // Electron Packager passes different hook paths depending on the hook:
  // either the directory that contains the .app bundle or the app directory
  // inside Contents/Resources. Walk up to the bundle in the latter case.
  for (let depth = 0; depth < 4; depth += 1) {
    if (candidate.endsWith(".app") && fs.statSync(candidate).isDirectory()) {
      return candidate;
    }

    const appBundle = fs
      .readdirSync(candidate, { withFileTypes: true })
      .find((entry) => entry.isDirectory() && entry.name.endsWith(".app"));
    if (appBundle) {
      return path.join(candidate, appBundle.name);
    }

    const parent = path.dirname(candidate);
    if (parent === candidate) break;
    candidate = parent;
  }

  throw new Error(`Packaged macOS app bundle is missing near ${buildPath}`);
};

const stageMacDockTilePlugin = (
  buildPath: string,
  platform: string,
  arch: string,
  profileName: string,
) => {
  if (platform !== "darwin" && platform !== "mas") {
    return;
  }
  if (process.platform !== "darwin") {
    throw new Error("The macOS Dock Tile plug-in must be built on macOS");
  }

  const appBundlePath = getMacAppBundlePath(buildPath);

  const source = path.join(__dirname, "electron", "macos", "DockTilePlugin.m");
  const pluginRoot = path.join(
    appBundlePath,
    "Contents",
    "PlugIns",
    "MeridiemDockTilePlugin.plugin",
  );
  const pluginExecutable = path.join(
    pluginRoot,
    "Contents",
    "MacOS",
    "MeridiemDockTilePlugin",
  );
  const temporaryRoot = fs.mkdtempSync(
    path.join(tmpdir(), "meridiem-dock-tile-"),
  );

  fs.mkdirSync(path.dirname(pluginExecutable), { recursive: true });
  fs.mkdirSync(path.join(pluginRoot, "Contents", "Resources"), {
    recursive: true,
  });

  const compile = (targetArch: string, output: string) => {
    execFileSync(
      "clang",
      [
        "-arch",
        targetArch,
        "-fobjc-arc",
        "-mmacosx-version-min=13.0",
        "-bundle",
        "-framework",
        "AppKit",
        source,
        "-o",
        output,
      ],
      { stdio: "inherit" },
    );
  };

  try {
    if (arch === "universal") {
      const arm64Output = path.join(temporaryRoot, "arm64");
      const x64Output = path.join(temporaryRoot, "x86_64");
      compile("arm64", arm64Output);
      compile("x86_64", x64Output);
      execFileSync(
        "lipo",
        ["-create", arm64Output, x64Output, "-output", pluginExecutable],
        { stdio: "inherit" },
      );
    } else {
      compile(arch === "x64" ? "x86_64" : arch, pluginExecutable);
    }

    fs.copyFileSync(
      path.join(__dirname, "electron", "macos", "DockTilePlugin-Info.plist"),
      path.join(pluginRoot, "Contents", "Info.plist"),
    );
    execFileSync("/usr/libexec/PlistBuddy", [
      "-c",
      `Add :MeridiemProfileName string ${profileName}`,
      path.join(pluginRoot, "Contents", "Info.plist"),
    ]);
  } finally {
    fs.rmSync(temporaryRoot, { recursive: true, force: true });
  }
};

const registerMacDockTilePlugin = (buildPath: string) => {
  const appBundlePath = getMacAppBundlePath(buildPath);

  const infoPlist = path.join(appBundlePath, "Contents", "Info.plist");
  try {
    execFileSync(
      "/usr/libexec/PlistBuddy",
      ["-c", "Set :NSDockTilePlugIn MeridiemDockTilePlugin.plugin", infoPlist],
      { stdio: "ignore" },
    );
  } catch {
    execFileSync(
      "/usr/libexec/PlistBuddy",
      [
        "-c",
        "Add :NSDockTilePlugIn string MeridiemDockTilePlugin.plugin",
        infoPlist,
      ],
      { stdio: "ignore" },
    );
  }
};

export const getPackagedResourcesDirectory = (
  buildPath: string,
  platform: string,
) => {
  if (platform !== "darwin" && platform !== "mas") {
    return path.join(buildPath, "resources");
  }

  const appBundlePath = getMacAppBundlePath(buildPath);
  return path.join(appBundlePath, "Contents", "Resources");
};

export type CliPackagingOptions = {
  enabled?: boolean;
  /**
   * Relative path from `<resourcesDir>/cli/` to the Node executable.
   * May be a function of target `platform`. When omitted, Node is copied into
   * `<resourcesDir>/cli/node` (or `node.exe` on Windows).
   */
  nodeRelativePath?: string | ((platform: string) => string);
  appName?: string;
  viewsDir?: string;
};

const renderPosixCliLauncher = (appName: string, posixNodeRel: string) => {
  const escapedAppName = appName.replace(/'/g, "'\\''");
  const normalizedNodeRel =
    posixNodeRel.startsWith("./") ||
    posixNodeRel.startsWith("../") ||
    posixNodeRel.startsWith("/")
      ? posixNodeRel
      : `./${posixNodeRel}`;

  return [
    "#!/bin/sh",
    "set -eu",
    "",
    'SOURCE="$0"',
    'while [ -L "$SOURCE" ]; do',
    '  DIR="$(CDPATH= cd -P -- "$(dirname -- "$SOURCE")" && pwd)"',
    '  LINK="$(readlink -- "$SOURCE")"',
    '  case "$LINK" in',
    '    /*) SOURCE="$LINK" ;;',
    '    *) SOURCE="$DIR/$LINK" ;;',
    "  esac",
    "done",
    'CLI_DIR="$(CDPATH= cd -P -- "$(dirname -- "$SOURCE")" && pwd)"',
    "",
    'if [ -z "${MW_APP_NAME:-}" ]; then',
    `  MW_APP_NAME='${escapedAppName}'`,
    "  export MW_APP_NAME",
    "fi",
    "",
    'if [ -z "${MW_VIEWS_DIR:-}" ] && [ -d "$CLI_DIR/views" ]; then',
    '  MW_VIEWS_DIR="$CLI_DIR/views"',
    "  export MW_VIEWS_DIR",
    "fi",
    "",
    'if [ -z "${MW_APP_PATH:-}" ]; then',
    '  CHECK_DIR="$CLI_DIR"',
    '  while [ "$CHECK_DIR" != "/" ]; do',
    '    case "$CHECK_DIR" in',
    "      *.app)",
    '        MW_APP_PATH="$CHECK_DIR"',
    "        export MW_APP_PATH",
    "        break",
    "        ;;",
    "    esac",
    '    CHECK_DIR="$(dirname -- "$CHECK_DIR")"',
    "  done",
    "fi",
    "",
    `NODE_BIN="$CLI_DIR/${normalizedNodeRel}"`,
    'if [ ! -x "$NODE_BIN" ]; then',
    '  NODE_BIN="node"',
    "fi",
    'exec "$NODE_BIN" "$CLI_DIR/cli.mjs" "$@"',
    "",
  ].join("\n");
};

const renderWindowsCliLauncher = (appName: string, winNodeRel: string) => {
  const normalizedNodeRel = winNodeRel
    .replace(/^\.[\\/]/, "")
    .replace(/\//g, "\\");

  return [
    "@echo off",
    "setlocal",
    'set "CLI_DIR=%~dp0"',
    `if not defined MW_APP_NAME set "MW_APP_NAME=${appName}"`,
    'if not defined MW_VIEWS_DIR if exist "%CLI_DIR%views" set "MW_VIEWS_DIR=%CLI_DIR%views"',
    `set "NODE_BIN=%CLI_DIR%${normalizedNodeRel}"`,
    'if not exist "%NODE_BIN%" set "NODE_BIN=node"',
    '"%NODE_BIN%" "%CLI_DIR%cli.mjs" %*',
    'set "EXIT_CODE=%ERRORLEVEL%"',
    "endlocal & exit /b %EXIT_CODE%",
    "",
  ].join("\r\n");
};

export const createStageCliBundleHook = (options: {
  antemeridiemRoot: string;
  productRoot: string;
  local: boolean;
  appName: string;
  nodeRelativePath?: string | ((platform: string) => string);
  viewsDir?: string;
}) => {
  return (
    buildPath: string,
    _electronVersion: string,
    platform: string,
    arch: string,
    done: (error?: Error) => void,
  ) => {
    try {
      const cliBundleSource = path.join(
        options.antemeridiemRoot,
        "dist-cli",
        "cli.mjs",
      );
      if (!fs.existsSync(cliBundleSource)) {
        throw new Error(
          `CLI bundle is missing at ${cliBundleSource}. Run "npm run build:cli" before packaging.`,
        );
      }

      const viewsCandidates = options.viewsDir
        ? [path.resolve(options.productRoot, options.viewsDir)]
        : [
            path.join(
              options.productRoot,
              options.local ? ".local-assets" : "public",
              "_bundled-views",
            ),
            path.join(
              options.antemeridiemRoot,
              ".local-assets",
              "_bundled-views",
            ),
          ];
      const viewsSource = viewsCandidates.find((candidate) =>
        fs.existsSync(candidate),
      );
      if (!viewsSource) {
        throw new Error(
          `Bundled views directory is missing (checked: ${viewsCandidates.join(", ")}). ` +
            `Run "npm run prepare:assets${options.local ? ":local" : ""}" before packaging.`,
        );
      }

      const resourcesDir = getPackagedResourcesDirectory(buildPath, platform);
      const cliDir = path.join(resourcesDir, "cli");
      fs.rmSync(cliDir, { recursive: true, force: true });
      fs.mkdirSync(cliDir, { recursive: true });

      fs.copyFileSync(cliBundleSource, path.join(cliDir, "cli.mjs"));
      fs.cpSync(viewsSource, path.join(cliDir, "views"), { recursive: true });

      let posixNodeRel: string;
      let winNodeRel: string;

      if (options.nodeRelativePath) {
        const resolvedRel =
          typeof options.nodeRelativePath === "function"
            ? options.nodeRelativePath(platform)
            : options.nodeRelativePath;
        posixNodeRel = resolvedRel.replace(/\\/g, "/");
        winNodeRel = resolvedRel;
      } else {
        const configuredRuntimePath = process.env.MERIDIEM_CLI_NODE_PATH?.trim();
        const runtimePath = configuredRuntimePath || process.execPath;
        const runtimePlatform = platform === "mas" ? "darwin" : platform;
        const targetMatchesHost =
          runtimePlatform === process.platform &&
          arch !== "universal" &&
          arch === process.arch;

        if (!configuredRuntimePath && !targetMatchesHost) {
          throw new Error(
            `Cannot bundle host Node ${process.platform}/${process.arch} for target ${platform}/${arch}. ` +
              "Set MERIDIEM_CLI_NODE_PATH to a Node executable built for the target.",
          );
        }

        const nodeFilename = platform === "win32" ? "node.exe" : "node";
        const packagedNodePath = path.join(cliDir, nodeFilename);
        fs.copyFileSync(runtimePath, packagedNodePath);
        if (platform !== "win32") {
          fs.chmodSync(packagedNodePath, 0o755);
        }
        posixNodeRel = `./${nodeFilename}`;
        winNodeRel = nodeFilename;
      }

      const posixLauncherPath = path.join(cliDir, "mw");
      const windowsLauncherPath = path.join(cliDir, "mw.cmd");
      fs.writeFileSync(
        posixLauncherPath,
        renderPosixCliLauncher(options.appName, posixNodeRel),
        "utf8",
      );
      if (platform !== "win32") {
        fs.chmodSync(posixLauncherPath, 0o755);
      }
      fs.writeFileSync(
        windowsLauncherPath,
        renderWindowsCliLauncher(options.appName, winNodeRel),
        "utf8",
      );

      done();
    } catch (error) {
      done(error instanceof Error ? error : new Error(String(error)));
    }
  };
};

export const createForgeConfig = (product: {
  local?: boolean;
  root?: string;
  iconsDirectory?: string;
  runtimePackages?: string[];
  signing?: Pick<
    NonNullable<ForgeConfig["packagerConfig"]>,
    "windowsSign" | "osxSign" | "osxNotarize"
  >;
  squirrel?: MakerSquirrelConfig | ((arch: string) => MakerSquirrelConfig);
  macUpdateManifestBaseUrl?: (arch: string) => string;
  main: string;
  preload: string;
  renderer: string;
  extraResource?: string[];
  afterCopyExtraResources?: NonNullable<
    ForgeConfig["packagerConfig"]
  >["afterCopyExtraResources"];
  cli?: CliPackagingOptions;
}): ForgeConfig => {
  const local = !!product.local;
  const productRoot = product.root ?? __dirname;
  const iconsDirectory = path.resolve(
    productRoot,
    product.iconsDirectory ?? "public/icons",
  );
  const name = local ? "Ante Meridiem" : "Meridiem";
  const existingAfterCopyExtraResources = Array.isArray(
    product.afterCopyExtraResources,
  )
    ? product.afterCopyExtraResources
    : product.afterCopyExtraResources
      ? [product.afterCopyExtraResources]
      : [];
  const afterCopyExtraResources =
    product.cli?.enabled === false
      ? existingAfterCopyExtraResources
      : [
          ...existingAfterCopyExtraResources,
          createStageCliBundleHook({
            antemeridiemRoot: __dirname,
            productRoot,
            local,
            appName: product.cli?.appName ?? name,
            nodeRelativePath: product.cli?.nodeRelativePath,
            viewsDir: product.cli?.viewsDir,
          }),
        ];
  const config: ForgeConfig = {
    ...(local ? { outDir: "out/local" } : {}),
    packagerConfig: {
      asar: true,
      name,
      ...(local ? { appBundleId: "com.markwhen.antemeridiem" } : {}),
      icon: path.join(iconsDirectory, "icon"),
      extraResource: [iconsDirectory, ...(product.extraResource ?? [])],
      afterCopyExtraResources,
      ...product.signing,
    },
    rebuildConfig: {},
    makers: [
      new MakerSquirrel(
        product.squirrel ?? {
          authors: "Markwhen",
          description: `${name} desktop app`,
          noDelta: true,
          noMsi: true,
          setupIcon: path.join(iconsDirectory, "icon.ico"),
        },
      ),
      new MakerZIP(
        (arch) =>
          product.macUpdateManifestBaseUrl
            ? {
                macUpdateManifestBaseUrl:
                  product.macUpdateManifestBaseUrl(arch),
              }
            : {},
        ["darwin"],
      ),
      new MakerRpm({}),
      new MakerDeb({}),
    ],
    plugins: [
      new VitePlugin({
        // `build` can specify multiple entry builds, which can be Main process, Preload scripts, Worker process, etc.
        // If you are familiar with Vite configuration, it will look really familiar.
        build: [
          {
            // `entry` is just an alias for `build.lib.entry` in the corresponding file of `config`.
            entry: product.main,
            config: "vite.main.config.ts",
          },
          {
            entry: product.preload,
            config: "vite.preload.config.ts",
          },
        ],
        renderer: [
          {
            name: "main_window",
            config: product.renderer,
          },
        ],
      }),
      // Fuses are used to enable/disable various Electron functionality
      // at package time, before code signing the application
      new FusesPlugin({
        version: FuseVersion.V1,
        [FuseV1Options.RunAsNode]: false,
        [FuseV1Options.EnableCookieEncryption]: true,
        [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
        [FuseV1Options.EnableNodeCliInspectArguments]: false,
        [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: true,
        [FuseV1Options.OnlyLoadAppFromAsar]: true,
      }),
    ],
    hooks: {
      ...(local
        ? {
            async postPackage(_config, result) {
              if (
                result.platform === "darwin" &&
                process.platform === "darwin" &&
                !product.signing?.osxSign
              ) {
                for (const outputPath of result.outputPaths) {
                  const appBundlePath = getMacAppBundlePath(outputPath);
                  execFileSync(
                    "codesign",
                    ["--force", "--deep", "--sign", "-", appBundlePath],
                    { stdio: "inherit" },
                  );
                }
              }
              if (process.env.MERIDIEM_LOCAL_PACKAGE_RECEIPT) {
                fs.writeFileSync(
                  process.env.MERIDIEM_LOCAL_PACKAGE_RECEIPT,
                  JSON.stringify(result),
                );
              }
            },
          }
        : {}),
      ...(local
        ? ({
            async readPackageJson(_config, packageJson) {
              return {
                ...packageJson,
                name: "meridiem-local",
                productName: name,
                dependencies: Object.fromEntries(
                  Object.entries(packageJson.dependencies ?? {}).filter(
                    ([dependency]) => dependency !== "update-electron-app",
                  ),
                ),
              };
            },
          } satisfies NonNullable<ForgeConfig["hooks"]>)
        : {}),
      async packageAfterPrune(config, buildPath, version, platform, arch) {
        // The Vite plugin keeps these main-process modules external, but does
        // not stage npm dependencies in the packaged app. Copy each package and
        // its own runtime dependency tree after Forge has pruned the app.
        const copied = new Set<string>();
        for (const packageName of product.runtimePackages ?? [
          "electron-log",
          "electron-squirrel-startup",
        ]) {
          copyRuntimePackage(packageName, buildPath, copied, productRoot);
        }

        if (platform === "darwin") {
          const dirs = glob.sync(
            path.join(buildPath, "node_modules/**/.bin/vue-demi-fix"),
          );
          for (const directory of dirs) {
            fs.rmSync(directory);
          }
          const vueDemiSwitch = glob.sync(
            path.join(buildPath, "node_modules/**/.bin/vue-demi-switch"),
          );
          for (const f of vueDemiSwitch) {
            fs.rmSync(f);
          }
        }

        if (platform === "darwin" || platform === "mas") {
          // Match existing icon storage even when the local app is renamed.
          stageMacDockTilePlugin(
            buildPath,
            platform,
            arch,
            local ? "Meridiem Local" : name,
          );
          registerMacDockTilePlugin(buildPath);
        }
      },
    },
  };

  return config;
};
