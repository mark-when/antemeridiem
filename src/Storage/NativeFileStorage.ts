import { emptyTimeline, parse, type Timeline } from "@markwhen/parser";
import {
  Storager,
  inferFileType,
  type EditState,
  type FileType,
  type StorageError,
} from "./storage";

export class NativeFileStorage extends Storager {
  get storageKey() {
    return "nativeFile_" + this.filePath;
  }

  type = "nativeFile" as const;
  filePath: string;
  name: string;
  savedString: string;
  initiallyParsed: Timeline;
  editState: EditState = "saved";
  error?: StorageError;
  fileType: FileType;

  constructor(
    filePath: string,
    name: string,
    startingText: string,
    fileType?: FileType,
  ) {
    super();
    this.filePath = filePath;
    this.name = name;
    this.savedString = startingText;
    this.fileType = fileType ?? inferFileType(name);
    this.initiallyParsed =
      this.fileType === "markwhen" ? parse(startingText) : emptyTimeline();
  }

  async save(text: string) {
    const writeNativeFile = window.electronAPI?.writeNativeFile;
    if (!writeNativeFile) {
      this.editState = "error";
      this.error = {
        type: "notFileHandle",
        msg: "Native file saving is only available in the desktop app.",
      };
      throw new Error(this.error.msg);
    }

    this.editState = "saving";
    this.error = undefined;
    try {
      await writeNativeFile(this.filePath, text);
      this.setSavedText(text);
      this.editState = "saved";
    } catch (error) {
      this.editState = "error";
      this.error = {
        type: "notFileHandle",
        msg:
          error instanceof Error
            ? error.message
            : "Could not save native file.",
      };
      throw error;
    }
  }
}
