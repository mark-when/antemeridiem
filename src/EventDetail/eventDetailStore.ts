import { ref, computed, watch, unref } from "vue";
import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import { type usePanels } from "@/Panels/panelStore";
import { getLast } from "@markwhen/parser";
import {
  equivalentPaths,
  type EventPath,
} from "@/Views/ViewOrchestrator/useStateSerializer";
import { useGlobalEventDetailStore } from "./globalEventDetailStore";

export type EventDetail = ReturnType<typeof useEventDetail>;

export const useEventDetail = (eventFinder: EventFinder, pageId?: number) => {
  const shouldOpenDetailWhenJumping = ref(false);
  const globalDetail = useGlobalEventDetailStore();

  const detailEventPath = computed<EventPath | undefined>(() => {
    const selection = unref(globalDetail.selection);
    if (
      !selection ||
      selection.pageId === undefined ||
      selection.pageId === null
    ) {
      return undefined;
    }
    if (typeof pageId === "number" && selection.pageId !== pageId) {
      return undefined;
    }
    return selection.path;
  });

  const detailEvent = eventFinder(detailEventPath);

  const setShouldOpenDetailWhenJumping = (should: boolean) => {
    shouldOpenDetailWhenJumping.value = should;
  };

  const clearDetailEventPath = () => {
    if (globalDetail.selection?.pageId === pageId) {
      globalDetail.clearSelection();
    }
  };

  const setDetailEventPath = (path: EventPath) => {
    if (typeof pageId !== "number") {
      return;
    }
    const selection = globalDetail.selection;
    const isSamePage = selection?.pageId === pageId;
    if (isSamePage && equivalentPaths(path, selection?.path)) {
      globalDetail.clearSelection();
      return;
    }
    globalDetail.setSelection({ pageId, path });
  };

  const isDetailEventPath = computed(
    () => (path: EventPath | undefined) =>
      !!path && equivalentPaths(path, detailEventPath.value)
  );

  const prev = computed<EventPath | undefined>(() => {
    if (!detailEventPath.value) {
      return;
    }

    let tempPath = detailEventPath.value;
    const last = () => tempPath[tempPath.length - 1];
    do {
      if (last() > 0) {
        tempPath = [...tempPath.slice(0, -1), last() - 1];
        if (!tempPath.length) {
          return undefined;
        }
        const possibleSibling = eventFinder(tempPath);
        if (possibleSibling.value) {
          const lastOfSibling = getLast(possibleSibling.value);
          return [...tempPath, ...lastOfSibling.path];
        }
      } else {
        tempPath = [...tempPath.slice(0, -1)];
        if (!tempPath.length) {
          return undefined;
        }
        const possibleNode = eventFinder(tempPath);
        if (possibleNode.value) {
          return tempPath;
        }
      }
    } while (tempPath.length);
  });

  const next = computed<EventPath | undefined>(() => {
    if (!detailEventPath.value || !detailEventPath.value.length) {
      return;
    }
    // [0, 3, 6, 1, 0]
    let tempPath = detailEventPath.value;
    let pathAttempt = [...tempPath, 0];
    let possibleNode = eventFinder(
      // next nested group
      pathAttempt
    );
    if (possibleNode.value) {
      return pathAttempt;
    }
    do {
      pathAttempt = [
        ...tempPath.slice(0, -1),
        tempPath[tempPath.length - 1] + 1,
      ];
      possibleNode = eventFinder(
        // next sibling
        pathAttempt
      );
      if (possibleNode.value) {
        return pathAttempt;
      }
      if (tempPath.length > 1) {
        // only try this is we're at the right level
        pathAttempt = [
          ...tempPath.slice(0, -2),
          tempPath[tempPath.length - 2] + 1,
        ];
        possibleNode = eventFinder(
          // next uncle
          pathAttempt
        );
        if (possibleNode.value) {
          return pathAttempt;
        }
      }
      // go up one and continue
      tempPath = tempPath.slice(0, -1);
    } while (tempPath.length);
  });

  return {
    // state
    detailEvent,
    detailEventPath,
    shouldOpenDetailWhenJumping,

    // actions
    setDetailEventPath,
    setShouldOpenDetailWhenJumping,
    clearDetailEventPath,

    // getters
    isDetailEventPath,
    prev,
    next,
  };
};
