import { notifySaveComplete } from "./fileHandleWatcher";
import { fileSave } from "browser-fs-access";
import { clearOldLocalStorage, draftKey } from "./getDrafts";
import { emptyTimeline, parse, type Timeline } from "@markwhen/parser";
import {
  Storager,
  inferFileType,
  mimeForFileType,
  type FileType,
  type EditState,
  type StorageError,
} from "./storage";

// Local storage implementations retain this entrypoint. Shared contracts live
// separately so trusted providers never import browser file implementations.
export * from "./storage";
export { NativeFileStorage } from "./NativeFileStorage";

const fileHandleIds = new WeakMap<FileSystemFileHandle, string>();

const getFileHandleId = (handle: FileSystemFileHandle) => {
  const existing = fileHandleIds.get(handle);
  if (existing) return existing;
  const next =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `fh_${Math.random().toString(16).slice(2)}`;
  fileHandleIds.set(handle, next);
  return next;
};

export class DraftStorage extends Storager {
  get storageKey() {
    return "draft_" + (this.name ?? "__draft__");
  }

  type = "draft" as const;
  name?: string;
  error?: StorageError;
  editState: EditState = "saved";
  savedString: string;
  lastUsedKey?: string;
  initiallyParsed: Timeline;
  fileType: FileType;

  constructor({
    name,
    startingText,
    lastUsedKey,
    fileType,
  }: {
    name: string | undefined;
    startingText: string;
    lastUsedKey: string | undefined;
    fileType?: FileType;
  }) {
    super();
    this.name = name;
    this.savedString = startingText;
    this.lastUsedKey = lastUsedKey;
    this.fileType = fileType ?? inferFileType(name, undefined, "markwhen");
    this.initiallyParsed =
      this.fileType === "markwhen" ? parse(startingText) : emptyTimeline();
  }

  async save(text: string) {
    this.editState = "saving";
    const key = this.key();
    try {
      localStorage.setItem(key, JSON.stringify({ rawString: text }));
      this.setSavedText(text);
    } catch (e: any) {
      if (e.name && e.name === "QuotaExceededError" && clearOldLocalStorage()) {
        this.save(text);
      } else {
        this.error = {
          type: "localStorage",
          msg: "Could not save to local storage. Storage may be full. Are cookies blocked?",
        };
      }
    }
    this.editState = "saved";
  }

  key() {
    const key = this.name
      ? `__nmw__${Math.floor(Date.now() / 1000)}__${this.name}`
      : `${draftKey}_${Math.floor(Date.now() / 1000)}`;
    this.lastUsedKey = key;
    return key;
  }
}

export class FileStorage extends Storager {
  get storageKey() {
    return "file_" + this.name;
  }

  type = "file" as const;
  name: string;
  savedString: string;
  initiallyParsed: Timeline;
  editState: EditState = "saved";
  error?: StorageError;
  fileType: FileType;

  constructor(name: string, startingText: string, fileType?: FileType) {
    super();
    this.name = name;
    this.savedString = startingText;
    this.fileType = fileType ?? inferFileType(name);
    this.initiallyParsed =
      this.fileType === "markwhen" ? parse(startingText) : emptyTimeline();
  }

  async save(text: string) {
    this.editState = "saving";
    await fileSave(
      new Blob([text], {
        type: mimeForFileType(this.fileType),
      }),
      {
        fileName:
          this.name ||
          (this.fileType === "markdown"
            ? "Document.md"
            : this.fileType === "plaintext"
              ? "Document.txt"
              : "Timeline.mw"),
      },
    );
    this.setSavedText(text);
    this.editState = "saved";
  }
}

export class FileHandleStorage extends Storager {
  get storageKey() {
    return `fileHandle_${this.fileHandle.name}_${getFileHandleId(this.fileHandle)}`;
  }

  type = "fileHandle" as const;
  fileHandle: FileSystemFileHandle;
  savedString: string;
  error?: StorageError;
  initiallyParsed: Timeline;
  editState: EditState = "saved";
  fileType: FileType;

  constructor(
    handle: FileSystemFileHandle,
    startingText: string,
    fileType?: FileType,
  ) {
    super();
    this.fileHandle = handle;
    this.savedString = startingText;
    this.fileType = fileType ?? inferFileType(handle.name);
    this.initiallyParsed =
      this.fileType === "markwhen" ? parse(startingText) : emptyTimeline();
  }

  async save(text: string) {
    this.editState = "saving";
    notifySaveComplete(this.fileHandle, text);
    await fileSave(
      new Blob([text], {
        type: mimeForFileType(this.fileType),
      }),
      {
        fileName:
          this.fileHandle.name ||
          (this.fileType === "markdown"
            ? "Document.md"
            : this.fileType === "plaintext"
              ? "Document.txt"
              : "Timeline.mw"),
      },
      this.fileHandle,
    );
    this.setSavedText(text);
    this.editState = "saved";
  }

  static async hasPermission(fileHandle: FileSystemFileHandle) {
    try {
      //@ts-ignore
      if ((await fileHandle.queryPermission()) === "granted") return true; // Permission already granted
      //@ts-ignore
      if ((await fileHandle.requestPermission()) === "granted") return true; // Prompt user for permission
    } catch (e) {
      console.error(e);
    }
    return false; // Permission denied
  }

  static async fromHandle(
    handle: FileSystemFileHandle,
    fileType?: FileType,
  ): Promise<FileHandleStorage | undefined> {
    if (!(await this.hasPermission(handle))) {
      return;
    }
    try {
      const file = await handle.getFile();
      const text = await file.text();
      return new FileHandleStorage(
        handle,
        text,
        fileType ?? inferFileType(handle.name, (file as File).type),
      );
    } catch (e) {
      console.error(e);
    }
  }
}
