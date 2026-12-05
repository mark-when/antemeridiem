import { useSettingsStore } from "@/Settings/settingsStore";
import { DraftStorage, type Storager } from "@/Storage/Storager";
import { saveDocumentText } from "@/Documents/documentApiForStorage";
import type { useDraftsStore } from "@/Storage/draftsStore";
import { watchDebounced } from "@vueuse/core";
import { computed, watch, type Ref, type WatchStopHandle } from "vue";

export const useStorage = (
  currentText: Ref<string>,
  storage: Storager,
  draftsStore: ReturnType<typeof useDraftsStore>,
) => {
  const settingsStore = useSettingsStore();

  const editState = computed(() => storage.editState);
  const savedS = computed(() => storage.savedString);
  const saveState = computed(() => {
    if (editState.value === "saving") {
      return "saving";
    }
    if (editState.value === "error") {
      return "error";
    }
    return savedS.value === currentText.value ? "saved" : "dirty";
  });

  let watchStop: WatchStopHandle;
  watch(
    () => settingsStore.autosave,
    (autosave) => {
      if (autosave) {
        if (storage.type !== "collab") {
          watchStop = watchDebounced(
            currentText,
            async (text, oldText) => {
              if (typeof text !== undefined) {
                // Saving flushes the editor/session's current changes. It is
                // intentionally not a whole-document DocumentApi transform.
                await saveDocumentText(storage, text);
              }
              if (storage instanceof DraftStorage) {
                draftsStore.refreshDrafts();
              }
            },
            { debounce: 1500 },
          );
        }
      } else {
        watchStop?.();
      }
    },
    { immediate: true },
  );

  return {
    saveState,
  };
};
