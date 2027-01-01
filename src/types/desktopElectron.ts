import type { ThemeDefinition } from "../Theme/theme.types";

export type ElectronMenuTemplateItem = {
  id: string;
  label: string;
  type?: "normal" | "separator" | "checkbox";
  enabled?: boolean;
  checked?: boolean;
  submenu?: ElectronMenuTemplateItem[];
  role?: string;
  accelerator?: string;
};

export type ElectronContextMenuOptions = {
  x?: number;
  y?: number;
  items: ElectronMenuTemplateItem[];
};

export type ElectronUpdateInfo = {
  releaseName?: string;
  releaseNotes?: string;
  releaseDate?: Date | string;
  updateURL?: string;
};

export type NativeOpenFileDescriptor = {
  path: string;
  name: string;
};

export type CliPathStatus = {
  supported: boolean;
  installed: boolean;
  installedByOtherApp?: string;
  cliPath: string | null;
  installPath: string | null;
  warning?: string;
};

export type CliPathActionResult = {
  ok: boolean;
  status: CliPathStatus;
  error?: string;
};

export type DesktopThemeEntry = {
  definition: ThemeDefinition;
  companionCss?: string;
  sourcePath: string;
  manifestId?: string;
  warnings: string[];
};

export type DesktopDiscoveryError = {
  path: string;
  message: string;
};

export type DesktopThemesSnapshot = {
  folderPath: string;
  themes: DesktopThemeEntry[];
  errors: DesktopDiscoveryError[];
};

export type DesktopSnippetEntry = {
  id: string;
  name: string;
  fileName: string;
  css: string;
  sourcePath: string;
};

export type DesktopSnippetsSnapshot = {
  folderPath: string;
  snippets: DesktopSnippetEntry[];
  errors: DesktopDiscoveryError[];
};

export type DesktopOpenFolderResult = {
  ok: boolean;
  path: string;
  error?: string;
};

export type DesktopElectronAPI = {
  onDeepLink: (callback: (url: string) => void) => () => void;
  getInitialDeepLink?: () => Promise<string | null>;
  getInitialOpenFiles?: () => Promise<NativeOpenFileDescriptor[]>;
  onOpenFiles?: (
    callback: (files: NativeOpenFileDescriptor[]) => void,
  ) => () => void;
  readNativeFile?: (filePath: string) => Promise<string>;
  writeNativeFile?: (filePath: string, content: string) => Promise<void>;
  getCliPathStatus?: () => Promise<CliPathStatus>;
  installCliInPath?: () => Promise<CliPathActionResult>;
  uninstallCliFromPath?: () => Promise<CliPathActionResult>;
  getIsFullScreen?: () => Promise<boolean>;
  onFullScreenChange?: (
    callback: (isFullScreen: boolean) => void,
  ) => () => void;
  setApplicationMenu?: (template: ElectronMenuTemplateItem[]) => Promise<void>;
  onMenuAction?: (callback: (id: string) => void) => () => void;
  showContextMenu?: (options: ElectronContextMenuOptions) => Promise<void>;
  onContextMenuAction?: (callback: (id: string) => void) => () => void;
  openExternal?: (url: string) => Promise<void>;
  setNativeTheme?: (theme: "system" | "light" | "dark") => Promise<void>;
  setDockIcon?: (dataUrl: string) => Promise<void>;
  saveDockIcon?: (dataUrl: string) => Promise<void>;
  resetDockIcon?: () => Promise<void>;
  getElectronUpdateStatus?: () => Promise<ElectronUpdateInfo | null>;
  installElectronUpdate?: () => Promise<boolean>;
  onElectronUpdateDownloaded?: (
    callback: (info: ElectronUpdateInfo | null) => void,
  ) => () => void;
  listThemes?: () => Promise<DesktopThemesSnapshot>;
  openThemesFolder?: () => Promise<DesktopOpenFolderResult>;
  onThemesChanged?: (
    callback: (snapshot: DesktopThemesSnapshot) => void,
  ) => () => void;
  listSnippets?: () => Promise<DesktopSnippetsSnapshot>;
  openSnippetsFolder?: () => Promise<DesktopOpenFolderResult>;
  onSnippetsChanged?: (
    callback: (snapshot: DesktopSnippetsSnapshot) => void,
  ) => () => void;
  isSafeThemeMode?: () => Promise<boolean>;
  log?: (
    level: "debug" | "info" | "warn" | "error",
    message: string,
    data?: unknown,
  ) => Promise<void>;
};

export type DesktopEnvVars = {
  isElectron?: boolean;
  isElectronDev?: boolean;
  platform?: string;
  safeTheme?: boolean;
};

declare global {
  interface Window {
    electronAPI?: DesktopElectronAPI;
  }
}

export {};
