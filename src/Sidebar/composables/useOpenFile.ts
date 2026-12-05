import { usePageStore } from "@/Pages/pageStore";
import { PendingPage } from "@/Pages/src/Page";
import {
  FileHandleStorage,
  FileStorage,
  inferFileType,
} from "@/Storage/Storager";
import { useStorageStore } from "@/Storage/storageStore";
import { fileOpen } from "browser-fs-access";

export function useOpenFile() {
  const pageStore = usePageStore();
  const storageStore = useStorageStore();

  const openFile = async () => {
    const blob = await fileOpen({
      description: "Markwhen File",
    });
    if (blob.handle) {
      try {
        const file = await blob.handle.getFile();
        if (
          !(
            file.type.includes("text") ||
            [".mw", ".txt", ".md", ".markdown", ".csv"].some((ending) =>
              file.name.endsWith(ending)
            )
          )
        ) {
          alert("File type not supported: " + file.type);
          return;
        }
        const text = await file.text();
        const fileType = inferFileType(file.name, file.type);
        storageStore.showingOpenDialog = false;
        const fileStorage = new FileHandleStorage(blob.handle, text, fileType);
        const pendingPage = new PendingPage(blob.handle.name, {
          type: "fileHandle",
          fileType,
          loader: () => ({ ok: fileStorage }),
        });
        pageStore.addPage(pendingPage);
      } catch (e) {
        console.log(e);
      }
    } else {
      const fileType = inferFileType(blob.name);
      const pendingPage = new PendingPage(blob.name, {
        type: "file",
        fileType,
        loader: async () => ({
          ok: new FileStorage(blob.name, await blob.text(), fileType),
        }),
      });
      pageStore.addPage(pendingPage);
    }
  };

  return { openFile };
}
