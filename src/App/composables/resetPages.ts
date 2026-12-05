import { PendingPage, type Loader } from "@/Pages/src/Page";
import {
  DraftStorage,
  FileHandleStorage,
  inferFileType,
} from "@/Storage/Storager";
import { useDraftsStore } from "@/Storage/draftsStore";
import { useStartingText } from "@/Storage/startingText";
import { get } from "idb-keyval";
import { cloudLoader } from "@/Pages/src/cloudLoader";

/*
{
  "activeIndex": number,
  pages: {
    storage: {

    },
    uiState: {

    }
  }[]
}
*/

export const defaultPage = () => {
  const loader: Loader = () => {
    const draftsStore = useDraftsStore();
    const mostRecentDraft = draftsStore.getMostRecentDraft();
    let st = mostRecentDraft
      ? new DraftStorage({
          name: mostRecentDraft.name,
          lastUsedKey: mostRecentDraft.key,
          startingText: mostRecentDraft.rawString,
          fileType: inferFileType(mostRecentDraft.name),
        })
      : new DraftStorage({
          name: "",
          startingText: useStartingText().get(),
          lastUsedKey: "",
          fileType: "markwhen",
        });
    return { ok: st };
  };

  return new PendingPage("Draft", {
    type: "draft",
    loader,
    fileType: "markwhen",
  });
};

type StoredPaneState = {
  paneOrder: number[];
  panes: Record<number, { order: number[]; activePageId?: number }>;
  activePaneId?: number;
};

export async function getStartingPages() {
  const pages: PendingPage[] = [];
  let paneState: StoredPaneState | undefined;

  if (typeof localStorage !== "undefined") {
    const savedPages = localStorage.getItem("pages");
    if (savedPages) {
      const pageConfiguration = (() => {
        try {
          return JSON.parse(savedPages);
        } catch (e) {
          return undefined;
        }
      })();
      if (pageConfiguration) {
        const { pages: storedPages, panes: storedPanes } = pageConfiguration;
        if (storedPanes) {
          paneState = storedPanes as StoredPaneState;
        }
        if (storedPages) {
          for (const storedPage of storedPages) {
            if (storedPage) {
              let pendingPage: PendingPage | undefined = undefined;
              switch (storedPage.storage?.type) {
                case "draft":
                  const loader: Loader = () => {
                    const lastUsedKey = storedPage.storage.lastUsedKey;
                    const saved = JSON.parse(
                      localStorage.getItem(lastUsedKey) as any,
                    );
                    if (saved) {
                      let startingText = saved.rawString || "";
                      const fileType = storedPage.storage.fileType;
                      return {
                        ok: new DraftStorage({
                          name: storedPage.storage.name || "",
                          lastUsedKey: storedPage.storage.lastUsedKey,
                          startingText,
                          fileType,
                        }),
                      };
                    }
                    return { error: { status: 404 } };
                  };
                  pendingPage = new PendingPage(
                    storedPage.storage.name,
                    {
                      type: "draft",
                      fileType: storedPage.storage.fileType,
                      loader,
                    },
                    storedPage.id,
                  );
                  break;
                case "fileHandle":
                  const handle: FileSystemFileHandle | undefined = await get(
                    storedPage.storage.fileHandle,
                  );
                  if (handle) {
                    const loader = async () => {
                      const fromHandle = await FileHandleStorage.fromHandle(
                        handle,
                        storedPage.storage.fileType,
                      );
                      return fromHandle
                        ? {
                            ok: fromHandle,
                          }
                        : { error: { status: 404 } };
                    };
                    pendingPage = new PendingPage(
                      storedPage.storage.fileHandle,
                      {
                        type: "fileHandle",
                        fileType: storedPage.storage.fileType,
                        loader,
                      },
                      storedPage.id,
                    );
                  }
                  break;
                case "cloud":
                case "collab":
                  const path = storedPage.storage.path as string;
                  pendingPage = new PendingPage(
                    storedPage.storage.path,
                    {
                      type: "collab",
                      fileType: storedPage.storage.fileType,
                      loader: cloudLoader(path, false),
                    },
                    storedPage.id,
                  );
                  break;
              }
              if (pendingPage) {
                pendingPage.panelConfiguration = storedPage.panelConfiguration;
                pages.push(pendingPage);
              }
            }
          }
        }
      }
    }
  }
  return { pages, paneState };
}
