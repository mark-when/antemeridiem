import { del, get, set } from "idb-keyval";

export const SEARCH_SCHEMA_VERSION = 2;

export const SEARCH_KEYS = {
  version: "mw_search_version",
  metadataIndex: "mw_search_metadata_index",
  fileMeta: "mw_search_file_meta",
} as const;

export type PersistedState = {
  version: number;
  metadataIndexJson: string | null;
  fileMetaEntries: unknown;
};

const persistenceAvailable = () => typeof indexedDB !== "undefined";

export async function loadPersistedState(): Promise<PersistedState> {
  if (!persistenceAvailable()) {
    return {
      version: SEARCH_SCHEMA_VERSION,
      metadataIndexJson: null,
      fileMetaEntries: null,
    };
  }

  const [versionRaw, metadataIndexJson, fileMetaEntries] =
    await Promise.all([
      get(SEARCH_KEYS.version),
      get(SEARCH_KEYS.metadataIndex),
      get(SEARCH_KEYS.fileMeta),
    ]);

  const version = typeof versionRaw === "number" ? versionRaw : SEARCH_SCHEMA_VERSION;

  if (version < SEARCH_SCHEMA_VERSION) {
    await Promise.all([
      del("mw_search_content_index"),
      del("mw_search_content_freshness"),
      set(SEARCH_KEYS.version, SEARCH_SCHEMA_VERSION),
    ]);
  }

  return {
    version,
    metadataIndexJson: typeof metadataIndexJson === "string" ? metadataIndexJson : null,
    fileMetaEntries,
  };
}

export async function persistState(payload: {
  metadataIndexJson: string;
  fileMetaEntries: unknown;
}): Promise<void> {
  if (!persistenceAvailable()) return;

  await Promise.all([
    set(SEARCH_KEYS.version, SEARCH_SCHEMA_VERSION),
    set(SEARCH_KEYS.metadataIndex, payload.metadataIndexJson),
    set(SEARCH_KEYS.fileMeta, payload.fileMetaEntries),
  ]);
}

export async function clearPersistedState(): Promise<void> {
  if (!persistenceAvailable()) return;
  await Promise.all([
    del(SEARCH_KEYS.version),
    del(SEARCH_KEYS.metadataIndex),
    del(SEARCH_KEYS.fileMeta),
    del("mw_search_content_index"),
    del("mw_search_content_freshness"),
  ]);
}
