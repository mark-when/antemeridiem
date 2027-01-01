import { useSettingsStore } from "@/Settings/settingsStore";
import { computed } from "@vue/reactivity";
import { useHead } from "@vueuse/head";
import { productName } from "@/ProductPackages/productComposition";

export const useAppHead = () => {
  const settings = useSettingsStore();

  const title = productName;

  const description = "Create, view, and share markwhen";

  const theme = computed(
    () =>
      settings.resolvedTheme.tokens["bg-secondary"] ||
      settings.resolvedTheme.tokens["bg-primary"],
  );

  useHead({
    title,
    meta: [
      { name: "description", content: description },
      { name: "theme-color", content: theme },
    ],
    link: [
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "mask-icon", href: "/maskable-icon.svg", color: "#FFFFFF" },
      {
        rel: "apple-touch-icon",
        href: "/apple-touch-icon.png",
        sizes: "180x180",
      },
    ],
  });
};
