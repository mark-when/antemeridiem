import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { useSidebarStore } from "@/Sidebar/sidebarStore";

interface Selection {
  pageId: number | null;
  paneId?: number | null;
  path: EventPath | undefined;
}

export const useGlobalEventDetailStore = defineStore("globalEventDetail", () => {
  const selection = ref<Selection | null>(null);
  const sidebarStore = useSidebarStore();

  const selectionPath = computed<EventPath | undefined>(
    () => selection.value?.path
  );

  const setSelection = (payload: Selection) => {
    if (
      selection.value?.pageId === payload.pageId &&
      JSON.stringify(selection.value?.path) === JSON.stringify(payload.path)
    ) {
      clearSelection();
      return;
    }
    selection.value = {
      pageId: payload.pageId,
      paneId: payload.paneId ?? null,
      path: payload.path,
    };
    sidebarStore.setRightVisible(true);
  };

  const clearSelection = () => {
    selection.value = null;
  };

  return {
    selection,
    selectionPath,
    setSelection,
    clearSelection,
  };
});
