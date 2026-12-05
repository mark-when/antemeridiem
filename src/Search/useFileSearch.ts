import MiniSearch, { type Options as MiniSearchOptions } from "minisearch";
import { get } from "idb-keyval";
import SearchWorker from "@/Search/searchWorker.ts?worker";
import { loadPersistedState, persistState } from "@/Search/searchPersistence";
import { normalizeKey, pathTokenizer } from "@/Search/searchUtils";

export type IndexedFileMeta = {
  key: string; // rootId|relativePath
  name: string;
  displayName: string; // RootName/sub/file.ext
  rootId: string;
  relativePath: string;
};

export type FileSearchResult = IndexedFileMeta & {
  snippet?: string;
  matchCount?: number;
  score: number;
};

export type SearchFilesOptions = {
  searchContent?: boolean;
  limit?: number;
  rootId?: string;
  extensions?: string[];
  onProgress?: (results: FileSearchResult[]) => void;
};

type StoredDirectoryRoot = {
  id: string;
  name: string;
  handle: FileSystemDirectoryHandle;
};

const directoryRootsKey = "mw_directory_roots";

const ensureHandlePermission = async (
  handle: FileSystemHandle,
  mode: "read" | "readwrite" = "read",
) => {
  const opts = { mode } as any;
  try {
    const query = (handle as any).queryPermission;
    if (query) {
      const result = await query.call(handle, opts);
      if (result === "granted") {
        return true;
      }
    }
    const request = (handle as any).requestPermission;
    if (request) {
      const result = await request.call(handle, opts);
      return result === "granted";
    }
  } catch {
    // ignore
  }
  return false;
};

const getDirectoryHandleForPath = async (
  rootHandle: FileSystemDirectoryHandle,
  path: string,
) => {
  const parts = path.split("/").filter(Boolean);
  let current = rootHandle;
  for (const part of parts) {
    current = await current.getDirectoryHandle(part, { create: false });
  }
  return current;
};

const getFileHandleFromRoot = async (
  rootHandle: FileSystemDirectoryHandle,
  relativePath: string,
) => {
  const parts = relativePath.split("/").filter(Boolean);
  const fileName = parts.pop();
  if (!fileName) return undefined;
  const parentPath = parts.join("/");
  const parent = await getDirectoryHandleForPath(rootHandle, parentPath);
  return await parent.getFileHandle(fileName, { create: false });
};

const getStoredRootById = async (rootId: string) => {
  if (typeof indexedDB === "undefined") return null;
  try {
    const stored = await get(directoryRootsKey);
    if (!Array.isArray(stored)) return null;
    return (
      stored.find((entry: StoredDirectoryRoot) => entry?.id === rootId) || null
    );
  } catch {
    return null;
  }
};

const metadataIndexOptions: MiniSearchOptions<IndexedFileMeta> = {
  fields: ["name", "displayName", "relativePath"],
  storeFields: ["key", "name", "displayName", "rootId", "relativePath"],
  idField: "key",
  tokenize: (text: string) => pathTokenizer(text),
  searchOptions: {
    prefix: true,
    fuzzy: 0.2,
    boost: { name: 3, displayName: 1, relativePath: 1 },
    combineWith: "AND",
  },
};

let metadataIndex = new MiniSearch<IndexedFileMeta>(metadataIndexOptions);

const fileMeta = new Map<string, IndexedFileMeta>();
const handleStore = new Map<string, FileSystemFileHandle>();
const displayNameIndex = new Map<string, string>();

let restorePromise: Promise<void> | null = null;
let persistTimer: number | undefined;
let dirty = false;

let worker: Worker | null = null;
let activeWorkerSearchId = 0;
let activeSearchRunId = 0;
let pendingWorkerSearch:
  | {
      id: number;
      settle: (results: FileSearchResult[]) => void;
      cleanup: () => void;
    }
  | null = null;

const requestIdle = (cb: () => void) => {
  const ric = (globalThis as any).requestIdleCallback as
    | ((fn: () => void) => number)
    | undefined;
  if (ric) {
    ric(cb);
  } else {
    setTimeout(cb, 0);
  }
};

const yieldToMainThread = () =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });

const compareResults = (a: FileSearchResult, b: FileSearchResult) => {
  if (b.score !== a.score) {
    return b.score - a.score;
  }
  return a.displayName.localeCompare(b.displayName);
};

const getTopResults = (
  source: Map<string, FileSearchResult>,
  limit: number,
) => {
  if (limit <= 0) return [];

  const top: FileSearchResult[] = [];
  for (const item of source.values()) {
    if (top.length < limit) {
      top.push(item);
      top.sort(compareResults);
      continue;
    }

    const last = top[top.length - 1];
    if (!last) continue;
    if (compareResults(item, last) >= 0) continue;

    top[top.length - 1] = item;
    let cursor = top.length - 1;
    while (cursor > 0 && compareResults(top[cursor], top[cursor - 1]) < 0) {
      const tmp = top[cursor - 1];
      top[cursor - 1] = top[cursor];
      top[cursor] = tmp;
      cursor--;
    }
  }

  return top;
};

const schedulePersist = () => {
  dirty = true;
  if (persistTimer) {
    window.clearTimeout(persistTimer);
  }
  persistTimer = window.setTimeout(() => {
    requestIdle(() => {
      void persistIfDirty();
    });
  }, 500);
};

const persistIfDirty = async () => {
  if (!dirty) return;
  dirty = false;

  const fileMetaEntries = Array.from(fileMeta.values());

  await persistState({
    metadataIndexJson: JSON.stringify(metadataIndex),
    fileMetaEntries,
  });
};

const rebuildDisplayNameIndex = () => {
  displayNameIndex.clear();
  for (const meta of fileMeta.values()) {
    displayNameIndex.set(normalizeKey(meta.displayName), meta.key);
  }
};

const restore = async () => {
  const persisted = await loadPersistedState();

  if (persisted.metadataIndexJson) {
    try {
      metadataIndex = await MiniSearch.loadJSONAsync(
        persisted.metadataIndexJson,
        metadataIndexOptions,
      );
    } catch {
      metadataIndex = new MiniSearch<IndexedFileMeta>(metadataIndexOptions);
    }
  }

  fileMeta.clear();
  if (Array.isArray(persisted.fileMetaEntries)) {
    for (const entry of persisted.fileMetaEntries) {
      if (
        entry &&
        typeof entry === "object" &&
        typeof (entry as any).key === "string" &&
        typeof (entry as any).name === "string" &&
        typeof (entry as any).displayName === "string" &&
        typeof (entry as any).rootId === "string" &&
        typeof (entry as any).relativePath === "string"
      ) {
        fileMeta.set((entry as any).key, entry as IndexedFileMeta);
      }
    }
  }

  rebuildDisplayNameIndex();
};

const ensureRestored = () => {
  if (!restorePromise) {
    restorePromise = restore();
  }
  return restorePromise;
};

void ensureRestored();

export function invalidateContentCache(key: string): void {
  void key;
}

// ── Indexing ───────────────────────────────────────────────────────────

export function indexFileHandle(
  meta: IndexedFileMeta & { handle: FileSystemHandle },
): void {
  if (meta.handle.kind !== "file") {
    return;
  }
  const fileHandle = meta.handle as FileSystemFileHandle;

  const previous = fileMeta.get(meta.key);
  fileMeta.set(meta.key, {
    key: meta.key,
    name: meta.name,
    displayName: meta.displayName,
    rootId: meta.rootId,
    relativePath: meta.relativePath,
  });
  handleStore.set(meta.key, fileHandle);

  if (previous && normalizeKey(previous.displayName) !== normalizeKey(meta.displayName)) {
    displayNameIndex.delete(normalizeKey(previous.displayName));
  }
  displayNameIndex.set(normalizeKey(meta.displayName), meta.key);

  try {
    if (previous) {
      const changed =
        previous.name !== meta.name ||
        previous.displayName !== meta.displayName ||
        previous.relativePath !== meta.relativePath ||
        previous.rootId !== meta.rootId;
      if (changed) {
        metadataIndex.replace(meta);
        schedulePersist();
      }
    } else {
      metadataIndex.add(meta);
      schedulePersist();
    }
  } catch {
    // ignore
  }

}

export function clearFileSearchRoot(rootId: string): void {
  const keysToRemove: string[] = [];
  for (const [key, meta] of fileMeta.entries()) {
    if (meta.rootId === rootId) {
      keysToRemove.push(key);
    }
  }

  for (const key of keysToRemove) {
    removeKey(key);
  }

  if (keysToRemove.length) {
    schedulePersist();
  }
}

export function pruneFileSearchRoot(rootId: string, keepKeys: Set<string>): void {
  const keysToRemove: string[] = [];
  for (const [key, meta] of fileMeta.entries()) {
    if (meta.rootId !== rootId) continue;
    if (!keepKeys.has(key)) {
      keysToRemove.push(key);
    }
  }

  for (const key of keysToRemove) {
    removeKey(key);
  }

  if (keysToRemove.length) {
    schedulePersist();
  }
}

const removeKey = (key: string) => {
  const meta = fileMeta.get(key);
  if (meta) {
    displayNameIndex.delete(normalizeKey(meta.displayName));
  }

  fileMeta.delete(key);
  handleStore.delete(key);

  try {
    metadataIndex.discard(key);
  } catch {
    // ignore
  }
};

// ── Querying ───────────────────────────────────────────────────────────

export function listIndexedFiles(): IndexedFileMeta[] {
  return Array.from(fileMeta.values());
}

export function getIndexedFileByDisplayName(
  displayName: string,
): IndexedFileMeta | undefined {
  const key = displayNameIndex.get(normalizeKey(displayName));
  return key ? fileMeta.get(key) : undefined;
}

export function suggestFiles(
  query: string,
  options?: { limit?: number; rootId?: string },
): IndexedFileMeta[] {
  const trimmed = query.trim();
  const limit = options?.limit ?? 20;
  const rootId = options?.rootId;

  if (!trimmed) {
    return Array.from(fileMeta.values())
      .filter((m) => (rootId ? m.rootId === rootId : true))
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .slice(0, limit);
  }

  const results = metadataIndex.search(trimmed, {
    prefix: true,
    fuzzy: 0.2,
    boost: { name: 3, displayName: 1, relativePath: 1 },
    combineWith: "AND",
    filter: rootId ? (r) => (r as any).rootId === rootId : undefined,
  });

  const metas: IndexedFileMeta[] = [];
  for (const r of results) {
    const meta = fileMeta.get(String((r as any).id));
    if (!meta) continue;
    metas.push(meta);
    if (metas.length >= limit) break;
  }

  return metas;
}

// ── Handle resolution ──────────────────────────────────────────────────

export async function getFileHandleByKey(
  key: string,
): Promise<FileSystemFileHandle | undefined> {
  const fromStore = handleStore.get(key);
  if (fromStore) return fromStore;

  const meta = fileMeta.get(key);
  if (!meta) return undefined;

  const root = await getStoredRootById(meta.rootId);
  if (!root?.handle) return undefined;

  const allowed = await ensureHandlePermission(root.handle, "read");
  if (!allowed) return undefined;

  try {
    const handle = await getFileHandleFromRoot(root.handle, meta.relativePath);
    if (handle) {
      handleStore.set(key, handle);
    }
    return handle;
  } catch {
    return undefined;
  }
}

// ── Search ─────────────────────────────────────────────────────────────

export async function searchFiles(
  query: string,
  options?: SearchFilesOptions,
): Promise<FileSearchResult[]> {
  const runId = ++activeSearchRunId;
  const isCancelled = () => runId !== activeSearchRunId;

  await ensureRestored();
  if (isCancelled()) return [];

  const trimmed = query.trim();
  if (!trimmed) return [];

  const limit = options?.limit ?? 50;
  const rootId = options?.rootId;
  const wantContent = options?.searchContent !== false;
  const normalizedExtensions =
    options?.extensions
      ?.map((ext) => ext.trim().replace(/^\./, "").toLowerCase())
      .filter(Boolean) ?? [];
  const hasExtensionFilter = normalizedExtensions.length > 0;
  const allowedExtensions = new Set(normalizedExtensions);
  const isAllowedMeta = (meta: IndexedFileMeta) => {
    if (rootId && meta.rootId !== rootId) return false;
    if (!hasExtensionFilter) return true;
    const match = meta.name.toLowerCase().match(/\.([a-z0-9]+)$/i);
    if (!match) return false;
    return allowedExtensions.has(match[1].toLowerCase());
  };

  const metaMatches = metadataIndex.search(trimmed, {
    prefix: true,
    fuzzy: 0.2,
    boost: { name: 3, displayName: 1, relativePath: 1 },
    combineWith: "AND",
    filter: rootId ? (r) => (r as any).rootId === rootId : undefined,
  });

  const resultByKey = new Map<string, FileSearchResult>();

  for (let index = 0; index < metaMatches.length; index++) {
    if (isCancelled()) return [];
    const match = metaMatches[index];
    const key = String((match as any).id);
    const meta = fileMeta.get(key);
    if (!meta) continue;
    if (!isAllowedMeta(meta)) continue;
    resultByKey.set(key, {
      ...meta,
      score: typeof (match as any).score === "number" ? (match as any).score : 0,
    });

    if (index > 0 && index % 250 === 0) {
      await yieldToMainThread();
    }
  }

  let emitTimer: number | undefined;
  let emitQueued = false;
  let lastEmitAt = 0;
  const flushEmit = () => {
    emitQueued = false;
    if (!options?.onProgress || isCancelled()) return;
    lastEmitAt = Date.now();
    options.onProgress(getTopResults(resultByKey, limit));
  };
  const emit = () => {
    if (!options?.onProgress || isCancelled()) return;
    const now = Date.now();
    if (now - lastEmitAt >= 100) {
      flushEmit();
      return;
    }
    if (emitQueued) return;
    emitQueued = true;
    const waitMs = Math.max(0, 100 - (now - lastEmitAt));
    emitTimer = window.setTimeout(flushEmit, waitMs);
  };

  const finalizeResults = () => getTopResults(resultByKey, limit);

  emit();

  if (!wantContent || trimmed.length < 2) {
    if (emitTimer) {
      window.clearTimeout(emitTimer);
    }
    return finalizeResults();
  }

  const keysToScan: IndexedFileMeta[] = [];
  let scanIndex = 0;
  for (const meta of fileMeta.values()) {
    if (isCancelled()) {
      if (emitTimer) {
        window.clearTimeout(emitTimer);
      }
      return [];
    }
    if (!isAllowedMeta(meta)) continue;
    keysToScan.push(meta);

    scanIndex++;
    if (scanIndex % 500 === 0) {
      await yieldToMainThread();
    }
  }

  if (!keysToScan.length) {
    if (emitTimer) {
      window.clearTimeout(emitTimer);
    }
    return finalizeResults();
  }

  const searchId = ++activeWorkerSearchId;
  if (!worker) {
    worker = new SearchWorker();
  }

  if (pendingWorkerSearch) {
    try {
      worker.postMessage({ type: "cancel", id: pendingWorkerSearch.id });
    } catch {
      // ignore
    }
    pendingWorkerSearch.settle([]);
    pendingWorkerSearch.cleanup();
    pendingWorkerSearch = null;
  }

  if (worker) {
    try {
      worker.postMessage({ type: "cancel", id: searchId - 1 });
    } catch {
      // ignore
    }
  }

  const filesWithHandles: Array<{ key: string; handle: FileSystemFileHandle }> =
    [];

  // Resolve handles in small batches so we can start scanning quickly.
  const batchSize = 25;
  for (let i = 0; i < keysToScan.length; i += batchSize) {
    if (isCancelled()) {
      if (emitTimer) {
        window.clearTimeout(emitTimer);
      }
      return [];
    }
    const batch = keysToScan.slice(i, i + batchSize);
    const resolved = await Promise.all(
      batch.map(async (meta) => {
        const handle = await getFileHandleByKey(meta.key);
        return handle ? { key: meta.key, handle } : null;
      }),
    );
    for (const entry of resolved) {
      if (entry) filesWithHandles.push(entry);
    }

    // Don’t resolve everything up-front if we already have plenty.
    if (filesWithHandles.length > 500) break;

    await yieldToMainThread();
  }

  if (!filesWithHandles.length) {
    if (emitTimer) {
      window.clearTimeout(emitTimer);
    }
    return finalizeResults();
  }

  const workerPromise = new Promise<FileSearchResult[]>((resolve) => {
    let settled = false;
    const handleMessage = (event: MessageEvent<any>) => {
      const data = event.data;
      if (!data || data.id !== searchId) return;
      if (searchId !== activeWorkerSearchId) return;

      if (data.type === "progress" || data.type === "done") {
        const incoming = Array.isArray(data.results) ? data.results : [];
        for (const match of incoming) {
          if (!match || typeof match.key !== "string") continue;
          const meta = fileMeta.get(match.key);
          if (!meta) continue;

          const existing = resultByKey.get(match.key);
          const contentBoost = typeof match.matchCount === "number" ? Math.min(10, match.matchCount) : 1;
          const nextScore = (existing?.score ?? 0) + contentBoost;

          const next: FileSearchResult = {
            ...(existing ?? meta),
            ...meta,
            snippet: typeof match.snippet === "string" ? match.snippet : existing?.snippet,
            matchCount:
              typeof match.matchCount === "number"
                ? match.matchCount
                : existing?.matchCount,
            score: nextScore,
          };
          resultByKey.set(match.key, next);
        }

        emit();

        if (data.type === "done") {
          settle(finalizeResults());
        }
      }
    };

    const settle = (results: FileSearchResult[]) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (emitTimer) {
        window.clearTimeout(emitTimer);
      }
      if (pendingWorkerSearch?.id === searchId) {
        pendingWorkerSearch = null;
      }
      resolve(results);
    };

    const cleanup = () => {
      if (!worker) return;
      worker.removeEventListener("message", handleMessage as any);
    };

    worker!.addEventListener("message", handleMessage as any);

    pendingWorkerSearch = {
      id: searchId,
      settle,
      cleanup,
    };

    worker!.postMessage({
      type: "search",
      id: searchId,
      query: trimmed,
      files: filesWithHandles,
    });
  });

  return workerPromise;
}

