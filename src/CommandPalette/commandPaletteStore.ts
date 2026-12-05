import { defineStore } from "pinia";
import { ref } from "vue";

export const useCommandPaletteStore = defineStore("commandPalette", () => {
  const open = ref(false);

  const show = () => {
    open.value = true;
  };

  const hide = () => {
    open.value = false;
  };

  const toggle = () => {
    open.value = !open.value;
  };

  const setOpen = (val: boolean) => {
    open.value = val;
  };

  return {
    open,
    show,
    hide,
    toggle,
    setOpen,
  };
});
