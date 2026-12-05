import type { Storager } from "./storage";

export type StorageKey = string;

// Preserve the adapter's existing pane/registry identity without depending on
// any concrete storage implementation. DocumentRef semantics remain host-owned.
export const storageKey = (storage: Storager): StorageKey => storage.storageKey;
