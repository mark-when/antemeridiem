import { defineStore } from "pinia";
import { ref } from "vue";
import {
  getDocumentManagementApi,
  DocumentProviderUnavailableError,
} from "@/Documents/documentHost";
import { DocumentManagementError } from "@/Documents/documentManagementApi";

export type StorageType = "draft" | "file" | "fileHandle" | "cloud";

export type StorageErrorType =
  "cloudConflict" | "localStorage" | "cloudOther" | "notFileHandle";

export interface StorageError {
  type: StorageErrorType;
  msg: string;
}

export const useStorageStore = defineStore("storage", () => {
  const showingOpenDialog = ref(false);

  /// For sharing a new timeline
  const share = async (
    text?: string,
    name?: string,
    wait?: boolean,
  ): Promise<{ path: string; docId?: string } | undefined> => {
    try {
      const management = getDocumentManagementApi();
      return await management.create({ text, name, wait });
    } catch (error) {
      if (error instanceof DocumentProviderUnavailableError) {
        alert(error.message);
      } else if (
        error instanceof DocumentManagementError &&
        error.serverMessage
      ) {
        alert("Unable to share: " + error.serverMessage);
      } else {
        alert("Unable to share, try again?");
      }
    }
  };

  return {
    showingOpenDialog,
    share,
  };
});
