import type { BrowserWindow } from "electron";

/** Product-owned services; the local shell supplies none. */
export type DesktopServicesFactory = (host: {
  getWindow: () => BrowserWindow | null;
  ensureWindowVisible: () => void;
}) => {
  ready(): void;
  isQuitting(): boolean;
  beforeQuit(event: { preventDefault(): void }): boolean;
};
