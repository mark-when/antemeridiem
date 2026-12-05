import { getStartingPages } from "@/App/composables/resetPages";
import {
  DraftStorage,
  type FileHandleStorage,
  type FileType,
  type Storager,
} from "@/Storage/Storager";
import { useDraftsStore } from "@/Storage/draftsStore";
import { defineStore } from "pinia";
import { computed, reactive, ref, unref, watch, watchEffect } from "vue";
import type { PanelName } from "@/Panels/panelStore";
import { set } from "idb-keyval";
import { type Result, type SomePage, Page, PendingPage } from "./src/Page";
import type { PageInjections } from "./composables/pageInjections";
import { clearOldLocalStorage, type Draft } from "@/Storage/getDrafts";
import { getOptionalDocumentCatalog } from "@/Documents/documentHost";
import { useAppStore } from "@/App/appStore";
import { randomName } from "./randomName";
import { registerStorage } from "@/Storage/storageRegistry";
import { saveDocumentText } from "@/Documents/documentApiForStorage";
import { applyCloudRenameToOpenStorages } from "@/Storage/cloudRename";

type PaneId = number;
type PaneState = { order: number[]; activePageId?: number; width?: number };
type PaneLayout = {
  paneOrder: PaneId[];
  panes: Record<PaneId, PaneState>;
  activePaneId?: PaneId;
};

const pendingCloudRetryDelays = [500, 1_000, 2_000, 4_000];

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const isCloudPendingPage = (pendingPage: PendingPage) =>
  pendingPage.storage?.type === "collab" ||
  (pendingPage.storage?.type as string | undefined) === "cloud";

const shouldRetryPendingLoad = (error: any) => {
  const status = error?.status;
  // An omitted provider cannot become available by retrying a network request.
  if (status === 501) return false;
  if (typeof status !== "number") {
    return true;
  }
  return status === 408 || status === 425 || status === 429 || status >= 500;
};

const loadPendingPageStorage = async (
  pendingPage: PendingPage,
): Promise<Result<Storager | undefined>> => {
  if (!pendingPage.storage) {
    throw new Error("No storage for pending page");
  }

  const retryDelays = isCloudPendingPage(pendingPage)
    ? pendingCloudRetryDelays
    : [];
  let result: Result<Storager | undefined> | undefined;

  for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
    try {
      result = await pendingPage.storage.loader();
    } catch (error) {
      result = { error };
    }

    if (result.ok || !shouldRetryPendingLoad(result.error)) {
      return result;
    }

    const nextDelay = retryDelays[attempt];
    if (typeof nextDelay !== "number") {
      return result;
    }
    await delay(nextDelay);
  }

  return result ?? { error: { status: 0 } };
};

const serializePages = (pages: SomePage[], paneLayout: PaneLayout) => {
  return JSON.stringify(
    {
      // @ts-ignore
      pages: pages.flatMap((p) => {
        if (p instanceof PendingPage && p.storage) {
          if (p.storage.type === "fileHandle") {
            return [
              {
                id: p.id,
                panelConfiguration: p.panelConfiguration,
                storage: {
                  type: "fileHandle",
                  fileType: p.storage.fileType,
                  fileHandle: {
                    name: p.name,
                  },
                },
              },
            ];
          }
          if (p.storage.type === "collab") {
            return [
              {
                id: p.id,
                panelConfiguration: p.panelConfiguration,
                storage: {
                  type: "collab",
                  fileType: p.storage.fileType,
                  path: p.name,
                },
              },
            ];
          }
          return [];
        }
        return [p];
      }),
      panes: paneLayout,
    },
    (key, value) => {
      if (
        key === "savedString" ||
        key === "editState" ||
        key === "initiallyParsed"
      ) {
        return undefined;
      }
      if (key === "fileHandle") {
        return value.name;
      }
      return value;
    },
  );
};

const saveFileHandles = async (pages: SomePage[]) => {
  const promises: Promise<void>[] = [];
  for (const page of pages) {
    if (page instanceof Page) {
      if (page.storage.type === "fileHandle") {
        const fhs = page.storage as FileHandleStorage;
        promises.push(set(fhs.fileHandle.name, fhs.fileHandle));
      }
    }
  }
  return Promise.all(promises);
};

async function serializeAndSavePages(
  pages: SomePage[],
  paneLayout: PaneLayout,
) {
  if (typeof localStorage === "undefined") {
    return;
  }
  await saveFileHandles(pages);
  const pagesStringified = serializePages(pages, paneLayout);
  try {
    localStorage.setItem("pages", pagesStringified);
  } catch (e) {
    if (clearOldLocalStorage()) {
      localStorage.setItem("pages", pagesStringified);
    } else {
      console.error(e);
    }
  }
}

const move = <T>(arr: T[], from: number, to: number) => {
  arr.splice(to, 0, arr.splice(from, 1)[0]);
  return arr;
};

const unloadHandler = (event: BeforeUnloadEvent) => {
  event.preventDefault();
  event.returnValue = true;
};

export const usePageStore = defineStore("page", () => {
  const pendingPages = reactive<PendingPage[]>([]);
  const pages = reactive<Page[]>([]);
  const hasInitted = ref(false);
  const draftsStore = useDraftsStore();
  const appStore = useAppStore();
  const canSplitPanes = computed(() => !appStore.isMobile);

  const pageStates = reactive<{ [id: number]: PageInjections }>({});
  const pendingPanelVisibility = reactive<
    Record<number, PanelName | undefined>
  >({});
  const paneOrder = ref<PaneId[]>([]);
  const panes = reactive<Record<PaneId, PaneState>>({});
  let paneIdCounter = 0;
  const nextPaneId = () => paneIdCounter++;

  const ensurePane = (paneId?: PaneId) => {
    if (typeof paneId === "undefined") {
      return undefined;
    }
    if (
      !canSplitPanes.value &&
      paneOrder.value.length &&
      !paneOrder.value.includes(paneId)
    ) {
      return paneOrder.value[0];
    }
    paneIdCounter = Math.max(paneIdCounter, paneId + 1);
    if (!panes[paneId]) {
      panes[paneId] = { order: [], activePageId: undefined, width: 1 };
    }
    if (!paneOrder.value.includes(paneId)) {
      paneOrder.value.push(paneId);
    }
    return paneId;
  };

  const defaultPaneId = nextPaneId();
  ensurePane(defaultPaneId);
  const activePaneId = ref<PaneId>(defaultPaneId);
  const activePane = computed(() => panes[activePaneId.value]);

  const findPageById = (pageId: number): SomePage | undefined =>
    (pages.find((p) => p.id === pageId) as SomePage | undefined) ||
    pendingPages.find((p) => p.id === pageId);

  const duplicatePage = (page: SomePage): SomePage => {
    const duplicate =
      page instanceof Page
        ? new Page(registerStorage(page.storage))
        : new PendingPage(page.name, page.storage);
    duplicate.panelConfiguration = page.panelConfiguration?.map((panel) => ({
      ...panel,
    }));
    return duplicate;
  };

  const addClonedPageToPane = (sourcePageId: number, paneId: PaneId) => {
    const sourcePage = findPageById(sourcePageId);
    if (!sourcePage) {
      return undefined;
    }
    const clonedPage = duplicatePage(sourcePage);
    if (clonedPage instanceof Page) {
      pages.push(clonedPage);
    } else {
      pendingPages.push(clonedPage);
      if (hasInitted.value && clonedPage.storage) {
        load(clonedPage);
      }
    }
    panes[paneId].order.push(clonedPage.id);
    return clonedPage.id;
  };

  const orderedPagesForPaneValue = (paneId: PaneId): SomePage[] => {
    const pane = panes[paneId];
    if (!pane) {
      return [];
    }
    return pane.order.flatMap((pageId) => {
      const page = findPageById(pageId);
      return page ? [page] : [];
    });
  };

  const orderedPages = computed<SomePage[]>(() =>
    activePaneId.value === undefined
      ? []
      : orderedPagesForPaneValue(activePaneId.value),
  );

  const orderedPagesForPane = (paneId: PaneId) =>
    orderedPagesForPaneValue(paneId);

  const allPagesOrdered = computed<SomePage[]>(() => {
    const seen = new Set<number>();
    const ordered: SomePage[] = [];
    for (const paneId of paneOrder.value) {
      for (const page of orderedPagesForPaneValue(paneId)) {
        if (!seen.has(page.id)) {
          seen.add(page.id);
          ordered.push(page);
        }
      }
    }
    return ordered;
  });

  const activePageId = computed<number | undefined>({
    get: () => activePane.value?.activePageId,
    set: (pageId) => {
      if (pageId === undefined) {
        if (activePane.value) {
          activePane.value.activePageId = undefined;
        }
        return;
      }
      const paneWithPage = paneOrder.value.find((paneId) =>
        (panes[paneId]?.order || []).includes(pageId),
      );
      if (paneWithPage !== undefined) {
        activePaneId.value = paneWithPage;
        panes[paneWithPage].activePageId = pageId;
        return;
      }
      if (activePaneId.value === undefined) {
        return;
      }
      panes[activePaneId.value].activePageId = pageId;
    },
  });

  const newOffline = async (name: string, startingText: string = "") => {
    const storage = new DraftStorage({
      name,
      startingText: startingText,
      lastUsedKey: undefined,
    });
    const newPending = new PendingPage(name, {
      type: "draft",
      loader: () => ({
        ok: storage,
      }),
    });
    if (activePage.value instanceof PendingPage && !activePage.value.storage) {
      replaceActivePage(newPending);
    } else {
      addPage(newPending);
    }
    void saveDocumentText(storage, startingText);
    draftsStore.refreshDrafts();
  };

  const activePageState = computed<(typeof pageStates)[number] | undefined>(
    () =>
      activePageId.value !== undefined
        ? pageStates[activePageId.value]
        : undefined,
  );
  const activePage = computed(() =>
    activePageId.value === undefined
      ? undefined
      : findPageById(activePageId.value),
  );

  const paneSnapshot = computed<PaneLayout>(() => {
    const snap: Record<PaneId, PaneState> = {};
    for (const paneId of paneOrder.value) {
      const pane = panes[paneId];
      snap[paneId] = {
        order: [...(pane?.order ?? [])],
        activePageId: pane?.activePageId,
        width: pane?.width,
      };
    }
    const resolvedActivePaneId =
      activePaneId.value ?? paneOrder.value[0] ?? defaultPaneId;
    return {
      paneOrder: [...paneOrder.value],
      panes: snap,
      activePaneId: resolvedActivePaneId,
    };
  });

  const pagesForSerialization = computed<SomePage[]>(() => {
    const ids = new Set<number>();
    for (const paneId of paneOrder.value) {
      for (const pageId of panes[paneId]?.order ?? []) {
        ids.add(pageId);
      }
    }
    const ordered: SomePage[] = [];
    for (const id of ids) {
      const page = findPageById(id);
      if (page) {
        ordered.push(page);
      }
    }
    return ordered;
  });

  watch(
    () => ({ pages: pagesForSerialization.value, panes: paneSnapshot.value }),
    ({ pages, panes }) => serializeAndSavePages(pages, panes),
    { deep: true },
  );

  const collapsePanesToFirst = () => {
    if (paneOrder.value.length <= 1) {
      return;
    }

    const firstPaneId = paneOrder.value[0] ?? defaultPaneId;
    ensurePane(firstPaneId);

    const combinedOrder: number[] = [];
    const addUnique = (id: number) => {
      if (!combinedOrder.includes(id)) {
        combinedOrder.push(id);
      }
    };

    for (const paneId of paneOrder.value) {
      panes[paneId]?.order.forEach(addUnique);
    }

    const preferredActive = panes[activePaneId.value]?.activePageId;
    panes[firstPaneId].order = combinedOrder;
    panes[firstPaneId].activePageId =
      (preferredActive && combinedOrder.includes(preferredActive)
        ? preferredActive
        : combinedOrder[0]) ?? undefined;
    panes[firstPaneId].width = 1;

    for (const paneId of [...paneOrder.value]) {
      if (paneId !== firstPaneId) {
        delete panes[paneId];
      }
    }
    paneOrder.value = [firstPaneId];
    activePaneId.value = firstPaneId;
  };

  const applyPaneState = (paneState: PaneLayout | undefined) => {
    const fallbackPaneId = paneOrder.value[0] ?? defaultPaneId;
    const desiredPaneOrder = paneState?.paneOrder?.length
      ? paneState.paneOrder
      : [fallbackPaneId];

    paneOrder.value.splice(0, paneOrder.value.length, ...desiredPaneOrder);
    for (const paneId of paneOrder.value) {
      ensurePane(paneId);
      const storedPane = paneState?.panes[paneId];
      panes[paneId].order = (storedPane?.order ?? []).filter(
        (pageId) => !!findPageById(pageId),
      );
      panes[paneId].activePageId = storedPane?.activePageId;
      panes[paneId].width = storedPane?.width ?? panes[paneId].width ?? 1;
    }

    const missingPages = new Set<number>();
    for (const page of [...pendingPages, ...pages]) {
      missingPages.add(page.id);
    }
    for (const paneId of paneOrder.value) {
      for (const pageId of panes[paneId].order) {
        missingPages.delete(pageId);
      }
    }
    const firstPaneId = paneOrder.value[0] ?? defaultPaneId;
    ensurePane(firstPaneId);
    for (const pageId of missingPages) {
      panes[firstPaneId].order.push(pageId);
    }
    if (!panes[firstPaneId].activePageId && panes[firstPaneId].order.length) {
      panes[firstPaneId].activePageId = panes[firstPaneId].order[0];
    }

    activePaneId.value =
      paneState?.activePaneId &&
      paneOrder.value.includes(paneState.activePaneId)
        ? paneState.activePaneId
        : (paneOrder.value[0] ?? firstPaneId);

    if (!canSplitPanes.value) {
      collapsePanesToFirst();
    }
  };

  const setActivePane = (paneId: PaneId) => {
    if (!paneOrder.value.includes(paneId)) {
      return;
    }
    activePaneId.value = paneId;
    if (
      panes[paneId].activePageId === undefined &&
      panes[paneId].order.length
    ) {
      panes[paneId].activePageId = panes[paneId].order[0];
    }
  };

  const addPane = (
    withPageId?: number,
    options?: { showPanel?: PanelName },
  ) => {
    if (!canSplitPanes.value) {
      return undefined;
    }

    const paneId = nextPaneId();
    ensurePane(paneId);
    let newPageId: number | undefined = undefined;
    if (typeof withPageId === "number") {
      newPageId = addClonedPageToPane(withPageId, paneId);
      if (typeof newPageId === "number") {
        panes[paneId].activePageId = newPageId;
      }
    }
    activePaneId.value = paneId;
    if (typeof newPageId === "number" && options?.showPanel) {
      pendingPanelVisibility[newPageId] = options.showPanel;
    }
    return paneId;
  };

  const resizeAdjacentPanes = (
    boundaryIndex: number,
    deltaPx: number,
    containerWidth: number,
    minPanePx: number = 200,
  ) => {
    if (containerWidth <= 0) {
      return;
    }
    const leftPaneId = paneOrder.value[boundaryIndex];
    const rightPaneId = paneOrder.value[boundaryIndex + 1];
    if (typeof leftPaneId !== "number" || typeof rightPaneId !== "number") {
      return;
    }

    ensurePane(leftPaneId);
    ensurePane(rightPaneId);

    const totalWeight = paneOrder.value.reduce(
      (sum, pid) => sum + (panes[pid]?.width ?? 1),
      0,
    );
    if (totalWeight === 0) {
      return;
    }

    const leftWeight = panes[leftPaneId].width ?? 1;
    const rightWeight = panes[rightPaneId].width ?? 1;
    const leftPx = (leftWeight / totalWeight) * containerWidth;
    const rightPx = (rightWeight / totalWeight) * containerWidth;

    const minPx = Math.min(minPanePx, containerWidth / 2);
    let nextLeftPx = Math.min(
      Math.max(minPx, leftPx + deltaPx),
      leftPx + rightPx - minPx,
    );
    if (!Number.isFinite(nextLeftPx)) {
      return;
    }
    const nextRightPx = leftPx + rightPx - nextLeftPx;
    const weightPerPx = totalWeight / containerWidth;
    panes[leftPaneId].width = nextLeftPx * weightPerPx;
    panes[rightPaneId].width = nextRightPx * weightPerPx;
  };

  const paneContainingPage = (pageId: number) => {
    const sourcePage = findPageById(pageId);
    if (!sourcePage) {
      return;
    }

    const pane = paneOrder.value.find((pid) =>
      panes[pid]?.order.includes(pageId),
    );
    return pane;
  };

  const setActivePage = (pageId: number, paneId?: PaneId) => {
    const pane = paneContainingPage(pageId);

    const targetPaneId =
      ensurePane(paneId ?? pane ?? activePaneId.value ?? defaultPaneId) ??
      defaultPaneId;
    const targetPane = panes[targetPaneId];

    let finalPageId = pageId;
    const alreadyInTarget = targetPane.order.includes(pageId);

    if (!alreadyInTarget) {
      if (typeof pane === "number" && pane !== targetPaneId) {
        const clonedId = addClonedPageToPane(pageId, targetPaneId);
        if (typeof clonedId !== "number") {
          return;
        }
        finalPageId = clonedId;
      } else {
        targetPane.order.push(pageId);
      }
    }

    targetPane.activePageId = finalPageId;
    activePaneId.value = targetPaneId;
  };

  const addPage = (
    page: PendingPage,
    inBackground: boolean = false,
    paneId: PaneId = activePaneId.value ?? defaultPaneId,
  ) => {
    ensurePane(paneId);
    pendingPages.push(page);
    if (!panes[paneId].order.includes(page.id)) {
      panes[paneId].order.push(page.id);
    }
    if (!inBackground) {
      setActivePage(page.id, paneId);
    }
    if (hasInitted.value && page.storage) {
      load(page);
    }
    return page.id;
  };

  const normalizeCollabPath = (path: string) =>
    path.startsWith("/") ? path : `/${path}`;

  const addOrGoToPage = (page: PendingPage, _paneId?: PaneId) => {
    const paneId = _paneId ?? activePaneId.value ?? defaultPaneId;
    if (page.storage?.type === "collab") {
      const pane = panes[paneId];
      const targetPath = normalizeCollabPath(page.name);
      const existingPage = pane.order
        .map((pageId) => findPageById(pageId))
        .find(
          (p): p is SomePage =>
            !!p &&
            p.storage?.type === "collab" &&
            ((p instanceof PendingPage &&
              normalizeCollabPath(p.name) === targetPath) ||
              (p instanceof Page &&
                normalizeCollabPath(p.storage.providerMetadata?.path ?? "") ===
                  targetPath)),
        );
      if (existingPage) {
        setActivePage(existingPage.id, paneId);
        return;
      }
    }
    addPage(page, false, paneId);
  };

  const movePages = (from: number, to: number, paneId?: PaneId) => {
    const targetPaneId = paneId ?? activePaneId.value ?? defaultPaneId;
    ensurePane(targetPaneId);
    panes[targetPaneId].order = move(panes[targetPaneId].order, from, to);
  };

  const replaceActivePage = (
    pendingPage: PendingPage,
    paneId: PaneId = activePaneId.value ?? defaultPaneId,
  ) => {
    ensurePane(paneId);
    pendingPages.push(pendingPage);
    const formerlyActivePageId = panes[paneId].activePageId;
    const insertionIndex =
      typeof formerlyActivePageId === "number"
        ? panes[paneId].order.indexOf(formerlyActivePageId)
        : panes[paneId].order.length;

    if (typeof formerlyActivePageId === "number") {
      closePage(formerlyActivePageId);
    }

    panes[paneId].order.splice(
      insertionIndex < 0 ? panes[paneId].order.length : insertionIndex,
      0,
      pendingPage.id,
    );
    setActivePage(pendingPage.id, paneId);
    if (hasInitted.value && pendingPage.storage) {
      load(pendingPage);
    }
  };

  const load = (page: PendingPage) => {
    const pendingPage =
      pendingPages.find((pending) => pending.id === page.id) ?? page;
    if (!pendingPage.storage) {
      throw new Error("No storage for pending page");
    }
    pendingPage.error = undefined;
    return loadPendingPageStorage(pendingPage)
      .then((storager) => {
        if (storager.ok) {
          replacePendingPage(pendingPage, storager.ok);
        } else {
          const redirect = storager.error?.redirect;
          if (typeof redirect === "string") {
            window.location.replace(redirect);
            return;
          }
          pendingPage.error = storager.error ?? {
            status: 500,
            message: "Could not open this document.",
          };
        }
      })
      .catch((error) => {
        pendingPage.error = {
          status: error?.status ?? 500,
          message:
            error instanceof Error
              ? error.message
              : "Could not open this document.",
        };
      });
  };

  const replacePendingPage = (pendingPage: PendingPage, storager: Storager) => {
    const index = pendingPages.findIndex((p) => p.id === pendingPage.id);
    if (index >= 0) {
      const sharedStorage = registerStorage(storager);
      const resolvedPage = new Page(sharedStorage, pendingPage.id, {
        documentRef: pendingPage.documentRef,
      });
      resolvedPage.panelConfiguration = pendingPage.panelConfiguration;
      pendingPages.splice(index, 1);
      pages.push(resolvedPage);
    }
  };

  watchEffect(() => {
    const someUnsaved = Object.values(pageStates).some(
      (p) => unref(p.storage.saveState) === "dirty",
    );

    if (someUnsaved) {
      window.addEventListener("unload", unloadHandler);
      window.addEventListener("beforeunload", unloadHandler);
    } else {
      window.removeEventListener("unload", unloadHandler);
      window.removeEventListener("beforeunload", unloadHandler);
    }
  });

  const panesContainingPage = (pageId: number) =>
    paneOrder.value.filter((paneId) => panes[paneId]?.order.includes(pageId));

  const closePage = (
    pageId: number,
    options?: { paneId?: PaneId; removeEverywhere?: boolean },
  ) => {
    const paneIdsWithPage = panesContainingPage(pageId);
    if (!paneIdsWithPage.length) {
      return;
    }

    const removeEverywhere = options?.removeEverywhere !== false;
    const targetPanes = removeEverywhere
      ? paneIdsWithPage
      : options?.paneId !== undefined
        ? paneIdsWithPage.filter((pid) => pid === options.paneId)
        : [paneIdsWithPage[0]];

    const willRemoveFromAllPanes =
      removeEverywhere || targetPanes.length === paneIdsWithPage.length;

    if (willRemoveFromAllPanes) {
      const pendingPageIndex = pendingPages.findIndex((p) => p.id === pageId);
      if (pendingPageIndex < 0) {
        const pageState = pageStates[pageId];
        if (pageState && unref(pageState.storage.saveState) === "dirty") {
          if (!confirm("Close page? You have unsaved changes.")) {
            return;
          }
        }
      }
    }

    for (const paneId of targetPanes) {
      const pane = panes[paneId];
      if (!pane) continue;
      const index = pane.order.indexOf(pageId);
      if (index === -1) continue;
      pane.order.splice(index, 1);
      if (pane.activePageId === pageId) {
        if (pane.order.length) {
          pane.activePageId =
            pane.order[Math.min(index, pane.order.length - 1)];
        } else {
          pane.activePageId = undefined;
        }
      }
    }

    if (willRemoveFromAllPanes) {
      const pendingPageIndex = pendingPages.findIndex((p) => p.id === pageId);
      if (pendingPageIndex >= 0) {
        pendingPages.splice(pendingPageIndex, 1);
      } else {
        const pageIndex = pages.findIndex((p) => p.id === pageId);
        if (pageIndex >= 0) {
          pages.splice(pageIndex, 1);
        }
        pageStates[pageId]?._onClose();
        delete pageStates[pageId];
      }
    }

    if (!activePane.value || !paneOrder.value.includes(activePaneId.value)) {
      activePaneId.value = paneOrder.value[0] ?? defaultPaneId;
    }
    const currentPane = activePane.value;
    if (
      currentPane &&
      (!currentPane.activePageId ||
        !currentPane.order.includes(currentPane.activePageId))
    ) {
      currentPane.activePageId = currentPane.order[0];
    }
  };

  watch(
    () => draftsStore.drafts,
    (d) => {
      const nameForDays = (days: Draft[][]) => {
        const draft = days[0][0];
        if (draft.name) {
          if (draft.name === "__draft") {
            return "Draft";
          }
          return draft.name;
        }
        return "Other";
      };

      let _validDraftNames: string[] | undefined = undefined;
      const validDraftNames = () => {
        if (_validDraftNames) {
          return _validDraftNames;
        }
        _validDraftNames = (d || []).map(nameForDays);
        return _validDraftNames;
      };

      for (const page of pages) {
        if (page.storage.type === "draft") {
          const draftStorage = page.storage as DraftStorage;
          if (
            draftStorage.name &&
            !validDraftNames().includes(draftStorage.name)
          ) {
            closePage(page.id);
          }
        }
      }
    },
  );

  watch(
    () => getOptionalDocumentCatalog()?.documents(),
    (documents) => {
      // Losing a session is not a server-confirmed document deletion. Keep
      // received text (including pending edits) available for local recovery.
      if (!documents) return;
      for (const page of pages) {
        const metadata = page.storage.providerMetadata;
        if (!metadata?.ownedByCurrentUser) continue;
        const document = documents.find((entry) =>
          metadata.documentId
            ? entry.docId === metadata.documentId
            : entry.path === metadata.path,
        );
        if (!document) {
          closePage(page.id);
        } else if (document.path !== metadata.path) {
          // A server-confirmed rename changes the route, not the open editor,
          // its collaboration session, undo history, or pending writes.
          applyCloudRenameToOpenStorages(
            [page.storage],
            metadata.name,
            document.name,
            metadata.accountName,
          );
        }
      }
    },
    { deep: true },
  );

  const newEmptyPage = () => addPage(new PendingPage("(empty)"));

  const consumePendingPanelVisibility = (pageId: number) => {
    const desired = pendingPanelVisibility[pageId];
    if (!desired) {
      return;
    }
    const pageState = pageStates[pageId];
    if (pageState) {
      pageState.panels.setVisibility(desired, true);
      delete pendingPanelVisibility[pageId];
    }
  };

  const openAcrossTwoPanes = (
    page: PendingPage | Page,
    panelsToShow: { primary: PanelName; secondary: PanelName },
    options?: { primaryPaneId?: PaneId },
  ) => {
    const existing = findPageById(page.id);
    const targetPaneId =
      options?.primaryPaneId ?? activePaneId.value ?? defaultPaneId;

    if (!existing) {
      addPage(page as PendingPage, false, targetPaneId);
    } else {
      setActivePage(page.id, targetPaneId);
    }

    pendingPanelVisibility[page.id] = panelsToShow.primary;
    consumePendingPanelVisibility(page.id);
    const newPaneId = addPane(page.id, { showPanel: panelsToShow.secondary });
    if (typeof newPaneId === "number") {
      setActivePane(newPaneId);
    }
  };

  watchEffect(() => {
    const totalPages = new Set<number>();
    for (const paneId of paneOrder.value) {
      for (const pageId of panes[paneId]?.order ?? []) {
        totalPages.add(pageId);
      }
    }
    for (const paneId of [...paneOrder.value]) {
      const pane = panes[paneId];
      if (pane && pane.order.length === 0 && paneOrder.value.length > 1) {
        if (activePaneId.value === paneId) {
          const nextActivePaneId = paneOrder.value.find((id) => id !== paneId);
          if (typeof nextActivePaneId === "number") {
            activePaneId.value = nextActivePaneId;
          }
        }
        paneOrder.value.splice(paneOrder.value.indexOf(paneId), 1);
        delete panes[paneId];
      }
    }
    if (hasInitted.value && totalPages.size === 0) {
      newEmptyPage();
    }
  });

  watch(
    () => canSplitPanes.value,
    (canSplit) => {
      if (canSplit) {
        return;
      }

      collapsePanesToFirst();
    },
    { immediate: true },
  );

  const createNew = (
    fileType: FileType = "markwhen",
    startingText: string = "",
  ) => {
    const name = randomName();
    const storage = new DraftStorage({
      name,
      startingText,
      lastUsedKey: undefined,
      fileType,
    });
    const pending = new PendingPage(name, {
      type: "draft",
      loader: () => ({ ok: storage }),
      fileType,
    });
    addPage(pending);
  };

  getStartingPages().then(({ pages: startingPages, paneState }) => {
    const hasRequestedPage = pendingPages.length > 0;
    if (pendingPages.length) {
      const pending = pendingPages[0];
      const indexInStartingPages = startingPages.findIndex(
        (p) =>
          p.storage?.type === pending.storage?.type && p.name === pending.name,
      );
      if (indexInStartingPages === -1) {
        pendingPages.unshift(...startingPages);
        activePageId.value = pending.id;
      } else {
        pendingPages.splice(0, 1, ...startingPages);
        activePageId.value = startingPages[indexInStartingPages].id;
      }
    } else if (startingPages.length) {
      pendingPages.push(...startingPages);
      activePageId.value = pendingPages[0].id;
    }

    const requestedPageId = hasRequestedPage ? activePageId.value : undefined;
    applyPaneState(
      paneState ?? {
        paneOrder: [defaultPaneId],
        panes: {
          [defaultPaneId]: {
            order: pendingPages.map((p) => p.id),
            activePageId: pendingPages[0]?.id,
          },
        },
        activePaneId: defaultPaneId,
      },
    );
    // A document opened explicitly by URL takes precedence over the previous
    // session's active tab, including after signing back in.
    if (requestedPageId !== undefined) setActivePage(requestedPageId);

    for (const page of pendingPages) {
      if (page.storage?.type !== "fileHandle") {
        load(page);
      }
    }
    hasInitted.value = true;
  });

  return {
    hasInitted,
    pages,
    pageStates,
    panes,
    paneOrder,
    resizeAdjacentPanes,
    activePaneId,
    activePageId,
    activePane,
    orderedPages,
    orderedPagesForPane,
    allPagesOrdered,
    activePageState,
    activePage,
    canSplitPanes,
    pendingPages,
    paneContainingPage,
    setActivePane,
    setActivePage,
    addOrGoToPage,
    movePages,
    closePage,
    load,
    replaceActivePage,
    newOffline,
    createNew,
    newEmptyPage,
    consumePendingPanelVisibility,
    addPane,
    addPage,
    openAcrossTwoPanes,
  };
});
