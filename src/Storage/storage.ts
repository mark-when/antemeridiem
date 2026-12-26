import type { Timeline } from "@markwhen/parser";
import type { ChangeSet } from "@codemirror/state";

export type StorageType =
  | "draft"
  | "file"
  | "fileHandle"
  | "nativeFile"
  | "collab";
export type EditState = "error" | "saving" | "saved" | "loading";

export type FileType = "markwhen" | "markdown" | "plaintext";

export const inferFileType = (
  name?: string,
  mime?: string,
  fallback: FileType = "markwhen",
): FileType => {
  const lowerName = (name || "").toLowerCase();
  if (lowerName.endsWith(".mw")) {
    return "markwhen";
  }
  if (lowerName.endsWith(".md") || lowerName.endsWith(".markdown")) {
    return "markdown";
  }
  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".text") ||
    lowerName.endsWith(".csv")
  ) {
    return "plaintext";
  }

  const lowerMime = (mime || "").toLowerCase();
  if (lowerMime.includes("markdown")) {
    return "markdown";
  }
  if (lowerMime.includes("markwhen")) {
    return "markwhen";
  }
  if (lowerMime.includes("text/")) {
    return "plaintext";
  }

  return lowerName.includes(".") ? "plaintext" : fallback;
};

export const mimeForFileType = (kind: FileType) =>
  kind === "markwhen"
    ? "text/markwhen"
    : kind === "markdown"
      ? "text/markdown"
      : "text/plain";

export type StorageErrorType =
  "cloudConflict" | "localStorage" | "cloudOther" | "notFileHandle";

export interface StorageError {
  type: StorageErrorType;
  msg: string;
}

export interface StorageEdit {
  changes: ChangeSet;
  clientId: string;
  /**
   * When true, the origin already persisted this edit, so receivers can skip
   * triggering an additional save.
   */
  persisted?: boolean;
}

export interface StorageSave {
  previousText: string;
  text: string;
}

/** Display/routing metadata for a trusted provider-backed storage instance.
 * This is not an authorization or document revision API.
 */
export type ProviderStorageMetadata = {
  /** Stable provider list identity, retained across path/name changes. */
  readonly documentId?: string;
  readonly name: string;
  readonly path: string;
  readonly ownedByCurrentUser: boolean;
  readonly accountName?: string;
};

/** Host-owned storage lifecycle shared by local and trusted provider adapters. */
export abstract class Storager {
  /** Internal pane/registry identity; separate from the host DocumentRef. */
  abstract readonly storageKey: string;

  get providerMetadata(): ProviderStorageMetadata | undefined {
    return undefined;
  }

  type!: StorageType;
  fileType: FileType = "markwhen";
  savedString!: string;
  initiallyParsed!: Timeline;
  editState!: EditState;
  private editListeners = new Set<(edit: StorageEdit) => void>();
  private saveListeners = new Set<(save: StorageSave) => void>();

  abstract save(text: string): Promise<void>;

  localEdit(edit: StorageEdit) {
    for (const listener of this.editListeners) {
      listener(edit);
    }
  }

  subscribeToEdits(listener: (edit: StorageEdit) => void) {
    this.editListeners.add(listener);
    return () => this.editListeners.delete(listener);
  }

  /**
   * Records a completed durable write. Storage synchronization and document
   * adapters consume this instead of observing an implementation's fields.
   */
  setSavedText(text: string) {
    const previousText = this.savedString;
    this.savedString = text;
    if (previousText === text) {
      return;
    }
    for (const listener of this.saveListeners) {
      listener({ previousText, text });
    }
  }

  subscribeToSaves(listener: (save: StorageSave) => void) {
    this.saveListeners.add(listener);
    return () => this.saveListeners.delete(listener);
  }
}
