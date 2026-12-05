import { adjectives, animals } from "@/Editor/CodeMirror/utilities/animals";
import { HUMAN_COLORS } from "@markwhen/parser";
import type { Storager } from "./storage";
import { FileHandleStorage } from "./Storager";
import { ensureFileHandleWatcher } from "./fileHandleWatcher";
import { storageKey } from "./storageKey";
import { getDocumentApiForStorage } from "@/Documents/documentApiForStorage";

const registry = new Map<string, Storager>();
const watcherCleanup = new WeakMap<Storager, () => void>();

// Returns a shared storage instance for the given storage identity.
export const registerStorage = <T extends Storager>(storage: T): T => {
  const key = storageKey(storage);
  const existing = registry.get(key);
  if (existing) {
    return existing as T;
  }
  // Validate the provider before publishing this storage. A failed registration
  // must not make a later attempt bypass the document API check.
  getDocumentApiForStorage(storage);

  if (storage instanceof FileHandleStorage) {
    watcherCleanup.set(storage, ensureFileHandleWatcher(storage));
  }

  registry.set(key, storage);

  return storage;
};

export const getRegisteredStorage = (storage: Storager) => {
  return registry.get(storageKey(storage));
};

export const refreshStorageRegistration = (
  previousKey: string,
  storage: Storager,
) => {
  if (registry.get(previousKey) === storage) {
    registry.delete(previousKey);
  }
  registry.set(storageKey(storage), storage);
};

const r = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];
const randomIndex = Math.floor(Math.random() * 8);
const randomId = () => Math.random().toString(36).slice(2, 4);
const colorName = HUMAN_COLORS[randomIndex];
export const collabClientId = `${r(adjectives)}-${colorName}-${r(animals)}-${randomId()}`;
