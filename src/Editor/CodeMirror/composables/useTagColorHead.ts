import { usePage } from "@/Pages/composables/usePage";
import { useHead } from "@vueuse/head";
import { computed } from "vue";

export const useTagColorHead = () => {
  const { colorMap, tags } = usePage();
  const tagMeta = computed(() =>
    Object.keys(tags.value["default"])
      .map(
        (t) =>
          `.cm-completionIcon-${t} { 
            display: inline-flex !important; 
            height: 0.75em !important; 
            width: 0.75em !important; 
            border-radius: 0.1rem; 
            background-color: rgba(${colorMap.value[t]}, 1); 
            opacity: 1 !important; 
            padding: 0 !important;
            margin-right: 0.25rem;
          }`
      )
      .join(" ")
  );
  useHead({
    style: [
      {
        children: tagMeta,
      },
    ],
  });
};
