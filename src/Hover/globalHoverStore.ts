import { defineStore } from "pinia";
import { computed, ref } from "vue";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";

interface HoverSelection {
  storageKey: string | null;
  path?: EventPath;
}

export const useGlobalHoverStore = defineStore("globalHover", () => {
  const selection = ref<HoverSelection | null>(null);

  const setHover = (storageKey: string, path?: EventPath) => {
    selection.value = { storageKey, path };
  };

  const clearHover = () => {
    selection.value = null;
  };

  const selectionPath = computed<EventPath | undefined>(
    () => selection.value?.path
  );

  const selectionStorageKey = computed<string | null>(
    () => selection.value?.storageKey ?? null
  );

  return {
    selection,
    selectionPath,
    selectionStorageKey,
    setHover,
    clearHover,
  };
});
