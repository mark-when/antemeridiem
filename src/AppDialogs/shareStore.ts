import { defineStore } from "pinia";
import { ref, watch } from "vue";

export const useShareStore = defineStore("share", () => {
  const showingDialog = ref(false);
  const isNew = ref(true);

  watch(showingDialog, (s) => {
    if (!s) {
      isNew.value = true;
    }
  });

  return {
    showingDialog,
    isNew,
  };
});
