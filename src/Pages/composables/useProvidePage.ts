import { usePageStore } from "../pageStore";
import {
  provide,
  shallowRef,
  ref,
  computed,
  unref,
  type ComputedRef,
  watch,
} from "vue";
import type { Page } from "../src/Page";
import { pageKey } from "./pageKey";
import { Event } from "@markwhen/parser";
import { useTransform } from "@/Markwhen/useTransform";
import { useEventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import { useEventMap } from "@/Markwhen/eventMapStore";
import {
  PanelEditor,
  PanelVisualization,
  usePanels,
} from "@/Panels/panelStore";
import { useEventDetail } from "@/EventDetail/eventDetailStore";
import { useCodeMirror } from "@/Editor/CodeMirror/composables/useCodeMirror";
import { useNewEvent } from "@/NewEvent/newEventStore";
import { useVisualizations } from "@/Views/visualizationStore";
import { useStorage } from "./useStorage";
import { useMarkwhen } from "@/Markwhen/useMarkwhen";
import { useImports } from "./useImports";
import { useTags } from "./useTags";
import { useColors } from "./useColors";
import { useCollab } from "./useCollab";
import { useCommandRunner } from "@/Commands/useCommandRunner";
import { useJump } from "@/Jump/jump";
import { useOptionsMenu } from "./useOptionsMenu";
import { useDraftsStore } from "@/Storage/draftsStore";
import { useKeyboardStore } from "@/Keyboard/keyboardStore";
import { markwhenField } from "@/Editor/CodeMirror/composables/markwhenField";
import { storageKey } from "@/Storage/storageKey";
import { useGlobalHoverStore } from "@/Hover/globalHoverStore";
import { equivalentPaths } from "@/Views/ViewOrchestrator/useStateSerializer";

export type Direction = "up" | "down";
export interface InsertionInformation {
  direction: Direction;
  insertionIndex: number;
  prefix: string;
  suffix: string;
}

export const useProvidePage = (page: Page) => {
  const pageStore = usePageStore();
  const draftsStore = useDraftsStore();
  const exportDialogShowing = ref(false);

  const onCloseFunctions: Function[] = [];
  const pushToOnCloseFunctions = (f: Function) => onCloseFunctions.push(f);
  const onClose = () => onCloseFunctions.forEach((f) => f());

  // TODO: This shouldn't be necessary - use the state field directly
  const markwhen = shallowRef(page.storage.initiallyParsed!);
  const mw = useMarkwhen(markwhen);

  const imports = useImports(mw, page);
  const tags = useTags(mw, imports);
  const transform = useTransform(markwhen, tags, imports);
  const eventFinder = useEventFinder(transform.transformedEvents);
  const eventMap = useEventMap(transform, eventFinder);
  const jump = useJump(eventMap, mw);
  const panels = usePanels(page.panelConfiguration);
  // Each tab (including another pane of the same document) owns its view.
  // Keep this snapshot on the page so session serialization restores it.
  watch(
    panels.panels,
    (configuration) => {
      page.panelConfiguration = configuration.map(
        ({ name, visible, width }) => ({
          name,
          visible,
          width,
          translation: 0,
        }),
      );
    },
    { deep: true, immediate: true },
  );
  const eventDetail = useEventDetail(eventFinder, page.id);
  const colorMap = useColors(mw, imports);
  const collab = useCollab(pushToOnCloseFunctions);
  const optionsMenu = useOptionsMenu(eventFinder, eventMap, eventDetail);
  const storageKeyRef = computed(() => storageKey(page.storage));
  const hasSameStorageOpenInAnotherPane = computed(() => {
    const key = storageKeyRef.value;
    if (!key) {
      return false;
    }
    return pageStore.paneOrder.some((paneId) => {
      const activePageId = pageStore.panes[paneId]?.activePageId;
      if (activePageId === undefined || activePageId === page.id) {
        return false;
      }
      const pageState = pageStore.pageStates[activePageId];
      return pageState ? storageKey(pageState.page.storage) === key : false;
    });
  });

  const codeMirror = useCodeMirror(
    page,
    markwhen,
    eventFinder,
    eventDetail,
    eventMap,
    colorMap,
    panels,
    imports,
    tags,
    collab,
    optionsMenu,
    hasSameStorageOpenInAnotherPane,
  );
  watch(hasSameStorageOpenInAnotherPane, (enabled) => {
    if (!enabled) {
      codeMirror.clearHoveringEvent();
    }
  });
  const storage = useStorage(
    codeMirror.currentTextRef,
    page.storage,
    draftsStore,
  );
  const globalHover = useGlobalHoverStore();
  const visualizations = useVisualizations();
  const newEvent = useNewEvent();
  const commandRunner = useCommandRunner(mw, codeMirror);
  useKeyboardStore(page.storage, codeMirror.currentText);

  const globalHoverPathForPage = computed(() => {
    const sel = unref(globalHover.selection);
    if (!sel || sel.storageKey !== storageKeyRef.value) {
      return undefined;
    }
    return sel.path;
  });

  watch(
    globalHoverPathForPage,
    (path) => {
      const current = codeMirror.hoveringEventPaths.value;
      if (!path) {
        if (current) {
          codeMirror.clearHoveringEvent();
        }
        return;
      }
      if (!equivalentPaths(path, current)) {
        codeMirror.setHoveringEventPaths(path);
      }
    },
    { immediate: true },
  );

  watch(
    () => codeMirror.hoveringEventPaths.value,
    (path) => {
      const key = storageKeyRef.value;
      if (!key) {
        return;
      }
      const currentSelection = unref(globalHover.selection);
      const isSame =
        currentSelection?.storageKey === key &&
        equivalentPaths(currentSelection?.path, path);
      if (isSame) {
        return;
      }
      if (!path) {
        if (currentSelection?.storageKey === key && currentSelection?.path) {
          globalHover.clearHover();
        }
        return;
      }
      globalHover.setHover(key, path);
    },
    { immediate: true },
  );

  const isActive: ComputedRef<boolean> = computed<boolean>(() => {
    return pageStore.activePageId === page.id;
  });

  const isActivePane: ComputedRef<boolean> = computed(() => {
    const paneId = unref(pageStore.activePaneId);
    const pane =
      typeof paneId === "number" ? pageStore.panes[paneId] : undefined;
    const activePane = !!pane?.order.includes(page.id);
    return activePane;
  });

  const split = (to?: string) => {
    pageStore.addPane(page.id);
  };

  const splitToEditor = () => {
    pageStore.addPane(page.id, { showPanel: PanelEditor });
  };

  const splitToVisualization = () => {
    pageStore.addPane(page.id, { showPanel: PanelVisualization });
  };

  const pageValues = {
    page,
    markwhen: mw,
    imports,
    tags,
    markwhenField,
    transform,
    eventFinder,
    eventMap,
    panels,
    eventDetail,
    colorMap,
    codeMirror,
    visualizations,
    newEvent,
    storage,
    exportDialogShowing,
    collab,
    commandRunner,
    jump,
    optionsMenu,
    isActive,
    isActivePane,
    split,
    _onClose: onClose,
    splitToEditor,
    splitToVisualization,
  };

  provide(pageKey, pageValues);
  pageStore.pageStates[page.id] = pageValues;
  pageStore.consumePendingPanelVisibility(page.id);
  return pageValues;
};
