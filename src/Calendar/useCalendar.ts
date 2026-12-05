import { defineStore } from "pinia";
import { ref } from "vue";

export const useCalendarStore = defineStore("calendar", () => {
  const showingDialog = ref(false);

  return {
    showingDialog,
  };
});
