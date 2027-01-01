import {
  app,
  BrowserWindow,
  ipcMain,
  shell,
  Menu,
  session,
  nativeTheme,
  dialog,
  nativeImage,
} from "electron";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "path";
import { createRequire } from "module";
import { dirname } from "path";
import { fileURLToPath } from "url";
import log from "electron-log/main";
import type { ElectronMenuTemplateItem } from "../src/types/desktopElectron";
import {
  AuthorizedNativeFileRegistry,
  extractOpenFilePaths,
} from "./nativeFiles";
import { createCliPathInstaller } from "./cliPathInstaller";
import {
  createDesktopThemeWatcher,
  type DesktopThemeWatcher,
} from "./themeDiscovery";

declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
declare const MAIN_WINDOW_VITE_NAME: string;

import type { DesktopServicesFactory } from "./desktopServices";

export const startDesktop = (options: {
  deepLinkScheme: string;
  /** Persist custom icons independently of the app's display name. */
  dockIconProfileName?: string;
  hostedOrigin?: string;
  moveToApplicationsFolder?: boolean;
  createServices?: DesktopServicesFactory;
}) => {
  const DEEP_LINK_SCHEME = options.deepLinkScheme;
  const WIN32_TITLE_BAR_HEIGHT = 40;
  const WIN32_TITLE_BAR_DARK_BG = "#00000000";
  const WIN32_TITLE_BAR_LIGHT_BG = "#00000000";
  const WIN32_TITLE_BAR_DARK_SYMBOL = "#f4f4f5";
  const WIN32_TITLE_BAR_LIGHT_SYMBOL = "#111827";
  const __dirname = fileURLToPath(dirname(import.meta.url));
  const require = createRequire(import.meta.url);
  let mainWindow: BrowserWindow | null = null;
  let pendingDeepLink: string | null = null;
  let rendererReadyForOpenFiles = false;
  let themeWatcher: DesktopThemeWatcher | null = null;
  const isSafeThemeArg = process.argv.includes("--safe-theme");
  const nativeFileRegistry = new AuthorizedNativeFileRegistry();
  const MAX_CUSTOM_DOCK_ICON_BYTES = 2 * 1024 * 1024;
  const CUSTOM_DOCK_ICON_SCALE_FACTOR = 2;

  // Handle Squirrel.Windows install/update/uninstall events before app startup.
  const isHandlingSquirrelStartup =
    process.platform === "win32" && require("electron-squirrel-startup");
  if (isHandlingSquirrelStartup) {
    app.quit();
  }

  const extractDeepLink = (argv: string[]) =>
    argv.find((arg) => arg.startsWith(`${DEEP_LINK_SCHEME}://`));

  const sendPendingDeepLink = () => {
    if (mainWindow && pendingDeepLink) {
      mainWindow.webContents.send("deep-link", pendingDeepLink);
      pendingDeepLink = null;
    }
  };

  const handleDeepLink = (url: string) => {
    pendingDeepLink = url;
    if (mainWindow) {
      if (mainWindow.webContents.isLoadingMainFrame()) {
        mainWindow.webContents.once("did-finish-load", sendPendingDeepLink);
      } else {
        sendPendingDeepLink();
      }
    }
  };

  const handleOpenFiles = (filePaths: readonly string[]) => {
    const descriptors = nativeFileRegistry.authorizeMany(filePaths);
    if (descriptors.length === 0) {
      return;
    }
    if (
      mainWindow &&
      rendererReadyForOpenFiles &&
      !mainWindow.isDestroyed() &&
      !mainWindow.webContents.isLoadingMainFrame()
    ) {
      mainWindow.webContents.send("open-files", descriptors);
    } else {
      nativeFileRegistry.enqueue(descriptors);
    }
  };

  const getCliPathInstaller = () =>
    createCliPathInstaller({
      app: {
        appName: app.getName(),
        isPackaged: app.isPackaged,
        resourcesPath: process.resourcesPath,
        appPath: app.getAppPath(),
        execPath: process.execPath,
      },
    });

  const registerDeepLinkProtocol = () => {
    if (process.defaultApp && process.argv.length >= 2) {
      app.setAsDefaultProtocolClient(DEEP_LINK_SCHEME, process.execPath, [
        path.resolve(process.argv[1]),
      ]);
    } else {
      app.setAsDefaultProtocolClient(DEEP_LINK_SCHEME);
    }
  };

  const win32TitleBarOverlayTheme = () => {
    const dark = nativeTheme.shouldUseDarkColors;
    return {
      color: dark ? WIN32_TITLE_BAR_DARK_BG : WIN32_TITLE_BAR_LIGHT_BG,
      symbolColor: dark
        ? WIN32_TITLE_BAR_DARK_SYMBOL
        : WIN32_TITLE_BAR_LIGHT_SYMBOL,
      height: WIN32_TITLE_BAR_HEIGHT,
    };
  };

  const applyWin32TitleBarTheme = () => {
    if (process.platform !== "win32" || !mainWindow) {
      return;
    }

    mainWindow.setTitleBarOverlay(win32TitleBarOverlayTheme());
  };

  const sendFullScreenState = () => {
    if (!mainWindow) {
      return;
    }
    mainWindow.webContents.send(
      "window-full-screen-change",
      mainWindow.isFullScreen(),
    );
  };

  const titleBarOverlayOptions = () =>
    process.platform === "win32"
      ? win32TitleBarOverlayTheme()
      : { height: WIN32_TITLE_BAR_HEIGHT };

  const getDefaultDockIconPath = () => {
    const candidates = [
      path.join(process.resourcesPath, "icons", "icon.icns"),
      path.join(app.getAppPath(), "public", "icons", "icon.icns"),
      path.join(__dirname, "..", "public", "icons", "icon.icns"),
      path.join(__dirname, "..", "dist", "icons", "icon.icns"),
    ];
    return candidates.find((candidate) => existsSync(candidate));
  };

  const getCustomDockIconPath = () =>
    path.join(
      app.getPath("appData"),
      options.dockIconProfileName ?? app.getName(),
      "icons",
      "custom-dock-icon@2x.png",
    );

  const getLegacyCustomDockIconPath = () =>
    path.join(app.getPath("userData"), "icons", "custom-dock-icon.png");

  const getPreviousCustomDockIconPath = () =>
    path.join(app.getPath("userData"), "icons", "custom-dock-icon@2x.png");

  const applyDockIconFromPath = (iconPath: string | undefined) => {
    if (process.platform !== "darwin" || !app.dock || !iconPath) {
      return;
    }
    const image = nativeImage.createFromPath(iconPath);
    if (image.isEmpty()) {
      log.warn("dock icon could not be loaded", { iconPath });
      return;
    }
    app.dock.setIcon(image);
  };

  const restoreDockIcon = async () => {
    if (process.platform !== "darwin" || !app.dock) {
      return;
    }
    const customIconPath = getCustomDockIconPath();
    const previousCustomIconPath = getPreviousCustomDockIconPath();
    const storedIconPath = [customIconPath, previousCustomIconPath].find(
      (candidate) => existsSync(candidate),
    );
    if (!storedIconPath) {
      applyDockIconFromPath(getDefaultDockIconPath());
      return;
    }

    try {
      const image = nativeImage.createFromBuffer(
        await readFile(storedIconPath),
        {
          scaleFactor: CUSTOM_DOCK_ICON_SCALE_FACTOR,
        },
      );
      if (!image.isEmpty()) {
        app.dock.setIcon(image);
        return;
      }
    } catch (error) {
      log.warn("stored dock icon could not be restored", { error });
    }
    applyDockIconFromPath(getDefaultDockIconPath());
  };

  const ensureWindowVisible = () => {
    if (!mainWindow) {
      createWindow();
    }
    if (!mainWindow) {
      return;
    }
    if (mainWindow.isMinimized()) {
      mainWindow.restore();
    }
    mainWindow.show();
    mainWindow.focus();
  };

  const createWindow = () => {
    rendererReadyForOpenFiles = false;
    // Create the browser window
    mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      titleBarStyle: "hidden",
      titleBarOverlay: titleBarOverlayOptions(),
      webPreferences: {
        preload: path.join(__dirname, "preload.js"),
        ...(isSafeThemeArg ? { additionalArguments: ["--safe-theme"] } : {}),
      },
      trafficLightPosition: { x: 20, y: 12 },
    });

    // and load the index.html of the app
    if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
      mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
      mainWindow.webContents.openDevTools({ mode: "detach" });
    } else {
      mainWindow.loadFile(
        path.join(__dirname, `./${MAIN_WINDOW_VITE_NAME}/index.html`),
      );
    }
    attachExtenalLinkListeners(mainWindow);

    mainWindow.webContents.once("did-finish-load", sendPendingDeepLink);

    mainWindow.on("closed", () => {
      mainWindow = null;
      rendererReadyForOpenFiles = false;
    });
    mainWindow.on("enter-full-screen", sendFullScreenState);
    mainWindow.on("leave-full-screen", sendFullScreenState);
  };

  function attachExtenalLinkListeners(window: BrowserWindow) {
    const isAllowedAppUrl = (raw: string) => {
      const u = new URL(raw);
      if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
        return u.origin === new URL(MAIN_WINDOW_VITE_DEV_SERVER_URL).origin;
      }
      return u.protocol === "file:" || u.origin === options.hostedOrigin;
    };

    const openInBrowser = (url: string) => shell.openExternal(url);
    window.webContents.setWindowOpenHandler(({ url }) => {
      if (!isAllowedAppUrl(url)) {
        void openInBrowser(url);
        return { action: "deny" };
      }
      return { action: "allow" };
    });

    for (const evt of ["will-navigate", "will-redirect"] as const) {
      const onNavigate = (event: Electron.Event, url: string) => {
        if (!isAllowedAppUrl(url)) {
          event.preventDefault();
          void openInBrowser(url);
        }
      };
      if (evt === "will-navigate")
        window.webContents.on("will-navigate", onNavigate);
      else window.webContents.on("will-redirect", onNavigate);
    }
  }

  const gotLock = isHandlingSquirrelStartup
    ? true
    : app.requestSingleInstanceLock();
  type RendererLogLevel = "debug" | "info" | "warn" | "error";
  const services = options.createServices?.({
    getWindow: () => mainWindow,
    ensureWindowVisible,
  });
  const writeRendererLog = (
    level: RendererLogLevel,
    message: string,
    data?: unknown,
  ) => {
    const prefix = `[renderer] ${message}`;
    switch (level) {
      case "debug":
        log.debug(prefix, data);
        break;
      case "info":
        log.info(prefix, data);
        break;
      case "warn":
        log.warn(prefix, data);
        break;
      case "error":
        log.error(prefix, data);
        break;
    }
  };

  const toMenuItem = (
    item: ElectronMenuTemplateItem,
    sendAction: (id: string) => void = (id) =>
      mainWindow?.webContents.send("menu-action", id),
    actionLabel = "menu-action",
  ): Electron.MenuItemConstructorOptions => {
    const menuItem: Electron.MenuItemConstructorOptions = {
      id: item.id,
      label: item.label,
      type:
        item.submenu && item.submenu.length > 0
          ? "submenu"
          : (item.type ?? "normal"),
      checked: item.checked,
      enabled: item.enabled ?? true,
      accelerator: item.accelerator,
    };

    // Add submenu if it exists
    if (item.submenu) {
      menuItem.submenu = item.submenu.map((child) =>
        toMenuItem(child, sendAction, actionLabel),
      );
    }

    // Only add role if specified and no submenu
    if (item.role && !item.submenu) {
      menuItem.role = item.role as Electron.MenuItemConstructorOptions["role"];
    } else if (item.id && !item.submenu) {
      // Only add click handler if no role and no submenu
      menuItem.click = () => {
        log.info(`${actionLabel} click`, { id: item.id });
        sendAction(item.id);
      };
    }

    return menuItem;
  };

  ipcMain.handle(
    "set-application-menu",
    (_event, template: ElectronMenuTemplateItem[]) => {
      log.info("set-application-menu ipc received", {
        platform: process.platform,
        templateItems: template?.length ?? 0,
      });

      if (!mainWindow) {
        log.warn("mainWindow not available, skipping menu update");
        return;
      }

      const base: Electron.MenuItemConstructorOptions[] = [];
      if (process.platform === "darwin") {
        base.push({ role: "appMenu" as const });
      }

      const converted = template.map((item) => toMenuItem(item));

      // Don't add extra Edit/View menus - your template already has them!
      const finalTemplate: Electron.MenuItemConstructorOptions[] = [
        ...base,
        ...converted,
        { role: "windowMenu" },
      ];

      const menu = Menu.buildFromTemplate(finalTemplate);
      Menu.setApplicationMenu(menu);
    },
  );

  ipcMain.handle(
    "show-context-menu",
    (
      event,
      options: { x?: number; y?: number; items: ElectronMenuTemplateItem[] },
    ) => {
      if (!Array.isArray(options?.items)) {
        return;
      }

      const window = BrowserWindow.fromWebContents(event.sender);
      if (!window) {
        log.warn("window not available, skipping context menu");
        return;
      }

      const menu = Menu.buildFromTemplate(
        options.items.map((item) =>
          toMenuItem(
            item,
            (id) => {
              event.sender.send("context-menu-action", id);
            },
            "context-menu-action",
          ),
        ),
      );

      menu.popup({
        window,
        x: options.x,
        y: options.y,
      });
    },
  );

  ipcMain.handle(
    "renderer-log",
    (_event, level: RendererLogLevel, message: string, data?: unknown) => {
      if (!["debug", "info", "warn", "error"].includes(level)) {
        return;
      }
      writeRendererLog(level, message, data);
    },
  );

  ipcMain.handle(
    "set-native-theme",
    (_event, theme: "system" | "light" | "dark") => {
      if (process.platform !== "win32") {
        return;
      }

      nativeTheme.themeSource = theme;
      applyWin32TitleBarTheme();
    },
  );

  if (!gotLock) {
    app.quit();
    process.exit(0);
  }

  app.on("second-instance", (_event, argv, workingDirectory) => {
    const url = extractDeepLink(argv);
    if (url) {
      handleDeepLink(url);
    }
    const filePaths = extractOpenFilePaths(argv, {
      deepLinkScheme: DEEP_LINK_SCHEME,
      isPackaged: app.isPackaged && !process.defaultApp,
      cwd: workingDirectory || process.cwd(),
    });
    if (filePaths.length > 0) {
      handleOpenFiles(filePaths);
    }
    if (!services?.isQuitting()) ensureWindowVisible();
  });

  app.on("open-url", (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });

  app.on("open-file", (event, filePath) => {
    event.preventDefault();
    handleOpenFiles([filePath]);
    if (app.isReady() && !services?.isQuitting()) {
      ensureWindowVisible();
    }
  });

  if (!isHandlingSquirrelStartup) {
    app.whenReady().then(() => {
      log.info("app ready", {
        platform: process.platform,
        devServer: !!MAIN_WINDOW_VITE_DEV_SERVER_URL,
      });

      const attachPermissionHandlers = (
        targetSession: Electron.Session,
        label: string,
      ) => {
        targetSession.setPermissionRequestHandler(
          (webContents, permission, callback, details) => {
            if (permission === "fileSystem") {
              callback(true);
            } else {
              callback(false);
            }
          },
        );

        // Set up filesystem permission check handler (for PERSISTENT/STORED permissions)
        targetSession.setPermissionCheckHandler(
          (webContents, permission, origin, details) => {
            if (permission === "fileSystem") {
              return true; // Note: return value, not callback
            } else {
              return false;
            }
          },
        );
      };

      // Optional simple debug menu to isolate macOS menu visibility issues
      if (process.env.DEBUG_FORCE_SIMPLE_MENU === "1") {
        const debugMenu = Menu.buildFromTemplate([
          { role: "appMenu" as const },
          {
            label: "Debug",
            submenu: [
              {
                label: "Test Menu Item",
                click: () => log.info("debug test menu clicked"),
              },
            ],
          },
          { role: "windowMenu" },
        ]);
        Menu.setApplicationMenu(debugMenu);
        mainWindow?.setMenu(debugMenu);
        mainWindow?.setMenuBarVisibility(true);
        log.info("debug simple menu applied", {
          labels: debugMenu.items.map((i) => i.label),
        });
      }

      attachPermissionHandlers(session.defaultSession, "defaultSession");

      services?.ready();
      void restoreDockIcon();
      registerDeepLinkProtocol();
      createWindow();

      themeWatcher = createDesktopThemeWatcher({
        userDataPath: app.getPath("userData"),
        onThemesChanged: (snapshot) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("themes:changed", snapshot);
          }
        },
        onSnippetsChanged: (snapshot) => {
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("snippets:changed", snapshot);
          }
        },
        onError: (error) => {
          log.warn("theme watcher error", { error });
        },
      });
      void themeWatcher.start().catch((error) => {
        log.warn("failed to start desktop theme watcher", { error });
      });

      nativeTheme.on("updated", applyWin32TitleBarTheme);
      if (mainWindow) {
        attachPermissionHandlers(mainWindow.webContents.session, "mainWindow");
      }
      const initialDeepLink =
        process.platform === "win32" ? extractDeepLink(process.argv) : null;
      if (initialDeepLink) {
        handleDeepLink(initialDeepLink);
      }
      const initialFilePaths = extractOpenFilePaths(process.argv, {
        deepLinkScheme: DEEP_LINK_SCHEME,
        isPackaged: app.isPackaged && !process.defaultApp,
        cwd: process.cwd(),
      });
      if (initialFilePaths.length > 0) {
        handleOpenFiles(initialFilePaths);
      }
    });
  }

  // Quit when all windows are closed, except on macOS. There, it's common
  // for applications and their menu bar to stay active until the user quits
  // explicitly with Cmd + Q.
  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("activate", () => {
    if (!services?.isQuitting()) ensureWindowVisible();
  });

  if (
    options.moveToApplicationsFolder &&
    process.platform === "darwin" &&
    app.isPackaged &&
    !app.isInApplicationsFolder()
  ) {
    app.moveToApplicationsFolder();
  }

  app.on("before-quit", (event) => {
    void themeWatcher?.close();
    // Squirrel also applies staged updates on normal quit; close the tray first.
    services?.beforeQuit(event);
  });

  const getOrCreateThemeWatcher = () => {
    if (!themeWatcher) {
      themeWatcher = createDesktopThemeWatcher({
        userDataPath: app.getPath("userData"),
      });
    }
    return themeWatcher;
  };

  ipcMain.handle("themes:list", async () =>
    getOrCreateThemeWatcher().listThemes(),
  );

  ipcMain.handle("themes:openFolder", async () => {
    const watcher = getOrCreateThemeWatcher();
    await watcher.ensureDirectories();
    const errorMessage = await shell.openPath(watcher.themesDir);
    return errorMessage
      ? { ok: false, path: watcher.themesDir, error: errorMessage }
      : { ok: true, path: watcher.themesDir };
  });

  ipcMain.handle("snippets:list", async () =>
    getOrCreateThemeWatcher().listSnippets(),
  );

  ipcMain.handle("snippets:openFolder", async () => {
    const watcher = getOrCreateThemeWatcher();
    await watcher.ensureDirectories();
    const errorMessage = await shell.openPath(watcher.snippetsDir);
    return errorMessage
      ? { ok: false, path: watcher.snippetsDir, error: errorMessage }
      : { ok: true, path: watcher.snippetsDir };
  });

  ipcMain.handle("themes:is-safe-mode", () => isSafeThemeArg);

  ipcMain.handle("open-external", async (_event, url: string) => {
    await shell.openExternal(url);
  });

  ipcMain.handle("get-initial-deep-link", () => pendingDeepLink);

  ipcMain.handle("get-initial-open-files", () => {
    rendererReadyForOpenFiles = true;
    return nativeFileRegistry.drainPending();
  });

  ipcMain.handle("native-file:read", async (_event, filePath: string) =>
    nativeFileRegistry.read(filePath),
  );

  ipcMain.handle(
    "native-file:write",
    async (_event, filePath: string, content: string) =>
      nativeFileRegistry.write(filePath, content),
  );

  ipcMain.handle("cli:status", async () => getCliPathInstaller().getStatus());
  ipcMain.handle("cli:install", async () => getCliPathInstaller().install());
  ipcMain.handle("cli:uninstall", async () =>
    getCliPathInstaller().uninstall(),
  );

  ipcMain.handle(
    "get-is-full-screen",
    () => mainWindow?.isFullScreen() ?? false,
  );

  const decodeDockIcon = (dataUrl: unknown) => {
    if (
      typeof dataUrl !== "string" ||
      !dataUrl.startsWith("data:image/png;base64,")
    ) {
      throw new Error("Dock icon must be a base64-encoded PNG data URL");
    }

    const image = nativeImage.createFromBuffer(
      Buffer.from(dataUrl.slice("data:image/png;base64,".length), "base64"),
      { scaleFactor: CUSTOM_DOCK_ICON_SCALE_FACTOR },
    );
    if (image.isEmpty()) {
      throw new Error("Dock icon image could not be decoded");
    }
    const png = image.toPNG({ scaleFactor: CUSTOM_DOCK_ICON_SCALE_FACTOR });
    if (png.byteLength > MAX_CUSTOM_DOCK_ICON_BYTES) {
      throw new Error("Dock icon is too large");
    }
    return { image, png };
  };

  ipcMain.handle("set-dock-icon", (_event, dataUrl: unknown) => {
    if (process.platform !== "darwin" || !app.dock) {
      return;
    }
    const { image } = decodeDockIcon(dataUrl);
    app.dock.setIcon(image);
  });

  ipcMain.handle("save-dock-icon", async (_event, dataUrl: unknown) => {
    if (process.platform !== "darwin" || !app.dock) {
      return;
    }
    const { image, png } = decodeDockIcon(dataUrl);
    const iconPath = getCustomDockIconPath();
    await mkdir(path.dirname(iconPath), { recursive: true });
    await writeFile(iconPath, png);
    app.dock.setIcon(image);
  });

  ipcMain.handle("reset-dock-icon", async () => {
    if (process.platform !== "darwin" || !app.dock) {
      return;
    }
    await rm(getCustomDockIconPath(), { force: true });
    await rm(getPreviousCustomDockIconPath(), { force: true });
    await rm(getLegacyCustomDockIconPath(), { force: true });
    applyDockIconFromPath(getDefaultDockIconPath());
  });

  // In this file you can include the rest of your app's specific main process
  // code. You can also put them in separate files and import them here.
};
