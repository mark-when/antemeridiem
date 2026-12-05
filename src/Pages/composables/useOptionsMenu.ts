import type { useEventDetail } from "@/EventDetail/eventDetailStore";
import type { useEventMap } from "@/Markwhen/eventMapStore";
import type { useEventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import type { Eventy } from "@markwhen/parser";
import { ref, unref, watchEffect } from "vue";

export type OnOptionsMenu = (
  index: number,
  clickingElement: HTMLElement
) => boolean;

export const useOptionsMenu = (
  eventFinder: ReturnType<typeof useEventFinder>,
  eventMap: ReturnType<typeof useEventMap>,
  eventDetail: ReturnType<typeof useEventDetail>
) => {
  const showingMenu = ref(false);
  const lineIndex = ref<number>();
  const clickingElement = ref<HTMLElement>();
  const path = ref<EventPath>();
  const node = ref<Eventy>();

  const onOptionsMenu: OnOptionsMenu = (index: number, el: HTMLElement) => {
    showingMenu.value = true;
    lineIndex.value = index;
    clickingElement.value = el;
    const path = eventMap.value(lineIndex.value);
    if (path) {
      eventDetail.setDetailEventPath(path);
    }
    return true;
  };

  watchEffect(() => {
    if (!showingMenu.value || typeof lineIndex.value === "undefined") {
      path.value = undefined;
      node.value = undefined;
    } else {
      path.value = eventMap.value(lineIndex.value);
      node.value = eventFinder(path).value;
    }
  });

  const dismiss = () => {
    showingMenu.value = false;
    lineIndex.value = undefined;
    clickingElement.value = undefined;
    path.value = undefined;
  };

  return {
    showingMenu,
    onOptionsMenu,
    path,
    node,
    clickingElement,
    dismiss,
  };
};
