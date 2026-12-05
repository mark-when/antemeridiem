import { defineStore } from "pinia";
import { ref, watch, watchEffect } from "vue";

export type Error = {
  title: string;
  message: string;
};

export const useErrorStore = defineStore("error", () => {
  const dialogShowing = ref(false);
  const error = ref<Error>();

  return {
    dialogShowing,
    error,
  };
});
