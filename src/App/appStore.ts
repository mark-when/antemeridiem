import { useMediaQuery } from "@vueuse/core";
import { defineStore } from "pinia";
import { computed, ref } from "vue";

export const useAppStore = defineStore("app", () => {
  const globalClass = ref("");
  const windowDimensions = ref({
    width: 0,
    height: 0,
  });
  const isMobile = useMediaQuery("(max-width: 767.98px)");

  function setGlobalClass(gc: string) {
    globalClass.value = gc;
  }

  function clearGlobalClass() {
    globalClass.value = "";
  }

  return {
    // state
    globalClass,
    windowDimensions,
    isMobile,

    // actions
    setGlobalClass,
    clearGlobalClass,
  };
});
