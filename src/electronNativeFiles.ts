import { watch } from "vue";
import { setActivePinia, type Pinia } from "pinia";
import { isElectron } from "@/App/composables/isElectron";
import { usePageStore } from "@/Pages/pageStore";
import { PendingPage } from "@/Pages/src/Page";
import { NativeFileStorage } from "@/Storage/NativeFileStorage";
import { inferFileType, type FileType } from "@/Storage/storage";
import type { NativeOpenFileDescriptor } from "@/types/desktopElectron";

const pendingNativeFilePaths = new WeakMap<PendingPage, string>();

const isIcalFile = (name: string) => /\.(?:ics|ical)$/i.test(name);

const fileTypeForNativeFile = (name: string): FileType =>
  isIcalFile(name) ? "plaintext" : inferFileType(name);

export type NativeFilePageStoreLike = Pick<
  ReturnType<typeof usePageStore>,
  "pages" | "pendingPages" | "hasInitted" | "addPage" | "setActivePage"
>;

const findExistingPageIdForPath = (
  pageStore: NativeFilePageStoreLike,
  filePath: string,
): number | undefined => {
  const targetStorageKey = `nativeFile_${filePath}`;
  const openPage = pageStore.pages.find(
    (page) =>
      (page.storage instanceof NativeFileStorage &&
        page.storage.filePath === filePath) ||
      page.storage.storageKey === targetStorageKey,
  );
  if (openPage) {
    return openPage.id;
  }

  return pageStore.pendingPages.find(
    (pending) => pendingNativeFilePaths.get(pending) === filePath,
  )?.id;
};

export const openNativeFilesInStore = (
  pageStore: NativeFilePageStoreLike,
  files: readonly NativeOpenFileDescriptor[],
  readNativeFile: (filePath: string) => Promise<string>,
) => {
  for (const descriptor of files) {
    if (!descriptor?.path) {
      continue;
    }

    const existingId = findExistingPageIdForPath(pageStore, descriptor.path);
    if (typeof existingId === "number") {
      pageStore.setActivePage(existingId);
      continue;
    }

    const fileType = fileTypeForNativeFile(descriptor.name);
    const pending = new PendingPage(descriptor.name, {
      type: "nativeFile",
      fileType,
      loader: async () => {
        try {
          const text = await readNativeFile(descriptor.path);
          return {
            ok: new NativeFileStorage(
              descriptor.path,
              descriptor.name,
              text,
              fileType,
            ),
          };
        } catch (error) {
          return {
            error: {
              status: 500,
              message:
                error instanceof Error
                  ? error.message
                  : `Could not open ${descriptor.name}.`,
            },
          };
        }
      },
    });
    pendingNativeFilePaths.set(pending, descriptor.path);
    pageStore.addPage(pending);
  }
};

export const setupElectronNativeFiles = (pinia: Pinia) => {
  const electronAPI = window.electronAPI;
  if (!isElectron() || !electronAPI?.readNativeFile) {
    return () => {};
  }

  setActivePinia(pinia);
  const pageStore = usePageStore();
  const readNativeFile = electronAPI.readNativeFile;
  const queuedBeforeInit: NativeOpenFileDescriptor[] = [];

  const flushQueued = () => {
    if (!queuedBeforeInit.length) {
      return;
    }
    const batch = queuedBeforeInit.splice(0, queuedBeforeInit.length);
    openNativeFilesInStore(pageStore, batch, readNativeFile);
  };

  const handleFiles = (files?: NativeOpenFileDescriptor[] | null) => {
    if (!Array.isArray(files) || files.length === 0) {
      return;
    }
    if (!pageStore.hasInitted) {
      for (const descriptor of files) {
        if (
          descriptor?.path &&
          !queuedBeforeInit.some((entry) => entry.path === descriptor.path)
        ) {
          queuedBeforeInit.push(descriptor);
        }
      }
      return;
    }
    openNativeFilesInStore(pageStore, files, readNativeFile);
  };

  const stopWatch = watch(
    () => pageStore.hasInitted,
    (initted) => {
      if (initted) {
        flushQueued();
      }
    },
    { immediate: true },
  );

  const unsubscribeOpenFiles = electronAPI.onOpenFiles?.(handleFiles);
  electronAPI
    .getInitialOpenFiles?.()
    .then(handleFiles)
    .catch((error) => {
      console.error("Failed to fetch initial native open files", error);
    });

  return () => {
    stopWatch();
    unsubscribeOpenFiles?.();
  };
};
