import { defineStore } from "pinia";
import { ref, shallowRef } from "vue";
import { type Draft, getNamedDrafts } from "./getDrafts";

export const useDraftsStore = defineStore("drafts", () => {
  const drafts = shallowRef<Draft[][][]>();

  const refreshDrafts = () => {
    drafts.value = getNamedDrafts();
  };

  const getMostRecentDraft = () => {
    if (!drafts.value) {
      refreshDrafts();
    }
    try {
      if (drafts.value && drafts.value.length && drafts.value[0].length) {
        const draft = drafts.value[0][0][0];
        return draft;
      }
    } catch (e) {
      alert("Cannot read from local storage. Are cookies blocked?");
    }
  };

  const showingDialog = ref(false);

  return {
    getMostRecentDraft,
    drafts,
    refreshDrafts,
    showingDialog,
  };
});
