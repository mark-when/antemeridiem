// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts
// Preload Script
import { contextBridge, ipcRenderer } from "electron";
declare const MAIN_WINDOW_VITE_DEV_SERVER_URL: string;
import type {
  DesktopElectronAPI,
  DesktopSnippetsSnapshot,
  DesktopThemesSnapshot,
  ElectronContextMenuOptions,
  ElectronMenuTemplateItem,
  NativeOpenFileDescriptor,
} from "../src/types/desktopElectron";

export const exposeDesktopApi = <T extends Partial<DesktopElectronAPI>>(
  contributions: T = {} as T,
) => {
  const safeTheme =
    Array.isArray(process.argv) && process.argv.includes("--safe-theme");

  contextBridge.exposeInMainWorld("envVars", {
    isElectron: true,
    isElectronDev: !!MAIN_WINDOW_VITE_DEV_SERVER_URL,
    platform: process.platform,
    safeTheme,
  });

  contextBridge.exposeInMainWorld("electronAPI", {
    onDeepLink: (callback: (url: string) => void) => {
      const listener = (_event: unknown, url: string) => callback(url);
      ipcRenderer.on("deep-link", listener);
      return () => ipcRenderer.removeListener("deep-link", listener);
    },
    getInitialDeepLink: () => ipcRenderer.invoke("get-initial-deep-link"),
    getInitialOpenFiles: () => ipcRenderer.invoke("get-initial-open-files"),
    onOpenFiles: (callback: (files: NativeOpenFileDescriptor[]) => void) => {
      const listener = (_event: unknown, files: NativeOpenFileDescriptor[]) =>
        callback(files);
      ipcRenderer.on("open-files", listener);
      return () => ipcRenderer.removeListener("open-files", listener);
    },
    readNativeFile: (filePath: string) =>
      ipcRenderer.invoke("native-file:read", filePath),
    writeNativeFile: (filePath: string, content: string) =>
      ipcRenderer.invoke("native-file:write", filePath, content),
    getCliPathStatus: () => ipcRenderer.invoke("cli:status"),
    installCliInPath: () => ipcRenderer.invoke("cli:install"),
    uninstallCliFromPath: () => ipcRenderer.invoke("cli:uninstall"),
    getIsFullScreen: () => ipcRenderer.invoke("get-is-full-screen"),
    onFullScreenChange: (callback: (isFullScreen: boolean) => void) => {
      const listener = (_event: unknown, isFullScreen: boolean) =>
        callback(isFullScreen);
      ipcRenderer.on("window-full-screen-change", listener);
      return () =>
        ipcRenderer.removeListener("window-full-screen-change", listener);
    },
    openExternal: (url: string) => ipcRenderer.invoke("open-external", url),
    log: (
      level: "debug" | "info" | "warn" | "error",
      message: string,
      data?: unknown,
    ) => ipcRenderer.invoke("renderer-log", level, message, data),
    setNativeTheme: (theme: "system" | "light" | "dark") =>
      ipcRenderer.invoke("set-native-theme", theme),
    setDockIcon: (dataUrl: string) =>
      ipcRenderer.invoke("set-dock-icon", dataUrl),
    saveDockIcon: (dataUrl: string) =>
      ipcRenderer.invoke("save-dock-icon", dataUrl),
    resetDockIcon: () => ipcRenderer.invoke("reset-dock-icon"),
    setApplicationMenu: (template: ElectronMenuTemplateItem[]) =>
      ipcRenderer.invoke("set-application-menu", template),
    onMenuAction: (callback: (id: string) => void) => {
      const listener = (_event: unknown, id: string) => callback(id);
      ipcRenderer.on("menu-action", listener);
      return () => ipcRenderer.removeListener("menu-action", listener);
    },
    showContextMenu: (options: ElectronContextMenuOptions) =>
      ipcRenderer.invoke("show-context-menu", options),
    onContextMenuAction: (callback: (id: string) => void) => {
      const listener = (_event: unknown, id: string) => callback(id);
      ipcRenderer.on("context-menu-action", listener);
      return () => ipcRenderer.removeListener("context-menu-action", listener);
    },
    listThemes: () => ipcRenderer.invoke("themes:list"),
    openThemesFolder: () => ipcRenderer.invoke("themes:openFolder"),
    onThemesChanged: (callback: (snapshot: DesktopThemesSnapshot) => void) => {
      const listener = (_event: unknown, snapshot: DesktopThemesSnapshot) =>
        callback(snapshot);
      ipcRenderer.on("themes:changed", listener);
      return () => ipcRenderer.removeListener("themes:changed", listener);
    },
    listSnippets: () => ipcRenderer.invoke("snippets:list"),
    openSnippetsFolder: () => ipcRenderer.invoke("snippets:openFolder"),
    onSnippetsChanged: (
      callback: (snapshot: DesktopSnippetsSnapshot) => void,
    ) => {
      const listener = (_event: unknown, snapshot: DesktopSnippetsSnapshot) =>
        callback(snapshot);
      ipcRenderer.on("snippets:changed", listener);
      return () => ipcRenderer.removeListener("snippets:changed", listener);
    },
    isSafeThemeMode: () => ipcRenderer.invoke("themes:is-safe-mode"),
    ...contributions,
  });
};
