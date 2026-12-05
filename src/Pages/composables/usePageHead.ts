import type { Timeline } from "@markwhen/parser";
import { computed } from "@vue/reactivity";
import { useHead } from "@vueuse/head";
import type { Ref } from "vue";
import { productName } from "@/ProductPackages/productComposition";

export const usePageHead = (markwhen: Ref<Timeline>) => {
  const title = computed(() => {
    const pageTitle = markwhen.value?.header?.title;
    if (pageTitle) {
      return `${pageTitle} - ${productName}`;
    }
    return productName;
  });

  const description = computed(
    () =>
      markwhen.value?.header?.description ??
      "Create, view, and share markwhen"
  );

  useHead({
    title,
    meta: [{ name: "description", content: description }],
  });
};
