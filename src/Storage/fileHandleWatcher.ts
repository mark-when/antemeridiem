import { ChangeDesc, ChangeSet } from "@codemirror/state";
import { FileHandleStorage } from "./Storager";
import {
  hasFileSystemObserver,
  observeFileSystemHandle,
} from "./fileSystemObserver";

type WatchEntry = {
  id: string;
  handle: FileSystemFileHandle;
  storages: Set<FileHandleStorage>;
  stop?: () => void;
  lastText?: string;
  lastSaveTime?: number;
  debounceTimeout?: ReturnType<typeof setTimeout>;
};

/** How long to wait after observer fires before syncing (debounce) */
const OBSERVER_DEBOUNCE_MS = 150;

/** Ignore observer events within this window after we save */
const SELF_SAVE_IGNORE_MS = 500;

const watchers: WatchEntry[] = [];

const nextId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `handle-${Math.random().toString(16).slice(2)}`;

const handlesSame = async (
  a: FileSystemFileHandle,
  b: FileSystemFileHandle
) => {
  try {
    if (a === b) return true;
    if (typeof a.isSameEntry === "function") {
      return await a.isSameEntry(b);
    }
  } catch (e) {
    console.warn("isSameEntry failed", e);
  }
  return false;
};

const syncStoragesFromDisk = async (entry: WatchEntry) => {
  if (!entry || entry.storages.size === 0) {
    return;
  }

  // Skip if we just saved this file ourselves
  if (
    entry.lastSaveTime &&
    Date.now() - entry.lastSaveTime < SELF_SAVE_IGNORE_MS
  ) {
    return;
  }

  const handle = entry.handle;
  try {
    const hasPermission = await FileHandleStorage.hasPermission(handle);
    if (!hasPermission) {
      return;
    }

    const file = await handle.getFile();
    const text = await file.text();

    if (text === entry.lastText) {
      return;
    }

    entry.lastText = text;

    for (const storage of entry.storages) {
      const previous = storage.savedString ?? "";
      
      const changes = ChangeSet.of(
        [{ from: 0, to: previous.length, insert: text }],
        previous.length
      );
      storage.setSavedText(text);
      storage.editState = "saved";
      storage.localEdit({
        changes,
        clientId: "fs-observer",
        persisted: true,
      });
    }
  } catch (e) {
    console.error("Failed to sync file handle from disk", e);
  }
};

const findEntryForHandle = (handle: FileSystemFileHandle) => {
  return watchers.find((w) => w.handle === handle);
};

const mergeEntries = (target: WatchEntry, other: WatchEntry) => {
  if (target === other) return target;
  other.stop?.();
  for (const s of other.storages) {
    target.storages.add(s);
  }
  if (other.lastText && !target.lastText) {
    target.lastText = other.lastText;
  }
  const idx = watchers.indexOf(other);
  if (idx >= 0) {
    watchers.splice(idx, 1);
  }
  return target;
};

const dedupeAsync = (entry: WatchEntry) => {
  queueMicrotask(async () => {
    for (const other of [...watchers]) {
      if (other === entry) continue;
      const same = await handlesSame(entry.handle, other.handle);
      if (same) {
        mergeEntries(entry, other);
      }
    }
  });
};

export const ensureFileHandleWatcher = (storage: FileHandleStorage) => {
  if (!hasFileSystemObserver()) {
    return () => {};
  }

  const existing = findEntryForHandle(storage.fileHandle);
  let entry = existing;

  if (!entry) {
    entry = {
      id: nextId(),
      handle: storage.fileHandle,
      storages: new Set<FileHandleStorage>(),
      lastText: storage.savedString,
    };
    watchers.push(entry);
  }

  entry.storages.add(storage);

  if (!entry.stop) {
    entry.stop = observeFileSystemHandle(entry.handle, () => {
      // Debounce the callback - file systems can fire multiple events for one write
      clearTimeout(entry!.debounceTimeout);
      entry!.debounceTimeout = setTimeout(
        () => syncStoragesFromDisk(entry!),
        OBSERVER_DEBOUNCE_MS
      );
    });
  }

  dedupeAsync(entry);

  const cleanup = () => {
    const current = watchers.find((w) => w === entry);
    if (!current) return;
    current.storages.delete(storage);
    if (current.storages.size === 0) {
      clearTimeout(current.debounceTimeout);
      current.stop?.();
      const idx = watchers.indexOf(current);
      if (idx >= 0) watchers.splice(idx, 1);
    }
  };

  return cleanup;
};

/**
 * Notify the watcher that we just saved a file. This updates lastText so the
 * observer comparison will match and skip re-dispatching content we wrote.
 */
export const notifySaveComplete = async (
  handle: FileSystemFileHandle,
  text: string
) => {
  for (const entry of watchers) {
    const same = await handlesSame(entry.handle, handle);
    if (same) {
      entry.lastText = text;
      entry.lastSaveTime = Date.now();
      break;
    }
  }
};
