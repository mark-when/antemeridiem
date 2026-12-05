import { defineStore } from "pinia";
import { useMagicKeys, useActiveElement, whenever } from "@vueuse/core";
import { computed, watch, type ComputedRef, type Ref } from "vue";
import type { Storager } from "@/Storage/Storager";
import { saveDocumentText } from "@/Documents/documentApiForStorage";

export const useKeyboardStore = (
  storage: Storager,
  currentText: () => string
) => {
  const activeElement = useActiveElement();

  const notUsingInput = computed(
    () =>
      activeElement.value?.tagName !== "INPUT" &&
      activeElement.value?.tagName !== "TEXTAREA" &&
      !activeElement.value?.isContentEditable
  );

  const { ctrl, command, s } = useMagicKeys();

  const period = useMagicKeys()["."];
  const comma = useMagicKeys()[","];

  const and = (a: Ref<boolean>, b: Ref<boolean>) =>
    computed(() => a.value && b.value);

  const or = (a: Ref<boolean>, b: Ref<boolean>) =>
    computed(() => a.value || b.value);

  const key = (k: ComputedRef<boolean>, f: () => void) =>
    whenever(and(notUsingInput, k), f);

  whenever(and(ctrl, s), () => {
    void saveDocumentText(storage, currentText());
  });
};
