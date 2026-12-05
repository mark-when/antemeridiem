import { PendingPage } from "@/Pages/src/Page";
import { usePageStore } from "@/Pages/pageStore";
import { FileHandleStorage, inferFileType } from "@/Storage/Storager";
import { getFileHandleByKey } from "@/Search/useFileSearch";

export async function openFileByKey(key: string, displayName: string) {
  const handle = await getFileHandleByKey(key);
  if (!handle) return;

  const fileType = inferFileType(displayName);
  const storage = await FileHandleStorage.fromHandle(handle, fileType);
  if (!storage) return;

  const pageStore = usePageStore();
  const pendingPage = new PendingPage(displayName, {
    type: "fileHandle",
    fileType: storage.fileType,
    loader: async () => ({ ok: storage }),
  });

  const activePage = pageStore.activePage;
  if (activePage instanceof PendingPage && !activePage.storage) {
    pageStore.replaceActivePage(pendingPage);
  } else {
    pageStore.addOrGoToPage(pendingPage);
  }
}
