import { usePage } from "@/Pages/composables/usePage";
import { ref, watchEffect, unref, type MaybeRef } from "vue";

export const useTagColor = (path: string, tag: MaybeRef<string>) => {
  const { colorMap } = usePage();

  const color = ref<string>();

  watchEffect(() => {
    color.value = colorMap.value?.[path]?.[unref(tag).replace(/^\)/, "")];
  });

  return color;
};
