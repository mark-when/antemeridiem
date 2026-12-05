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

export type DesktopElectronAPI = {
  onDeepLink: (callback: (url: string) => void) => () => void;
  getInitialDeepLink?: () => Promise<string | null>;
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
  log?: (
    level: "debug" | "info" | "warn" | "error",
    message: string,
    data?: unknown,
  ) => Promise<void>;
};

declare global {
  interface Window {
    electronAPI?: DesktopElectronAPI;
  }
}

export {};
