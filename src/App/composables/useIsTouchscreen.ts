import { useMediaQuery } from "@vueuse/core";
import { computed } from "vue";

export const useIsTouchscreen = () => ({
  isTouchscreen: computed(() => !useMediaQuery("(any-pointer: fine)").value),
  canHover: useMediaQuery("(hover)"),
});
