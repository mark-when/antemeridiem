import { watch, watchEffect, computed, ref } from "vue";
import { useViewOrchestrator } from "./ViewOrchestrator/useViewOrchestrator";
import { useSettingsStore } from "@/Settings/settingsStore";
import type { ViewProvider } from "@/viewProvider";
import { isElectron } from "@/App/composables/isElectron";
import { hostedServicesEnabled } from "@/ProductPackages/productProfile";
import {
  useBundledViews,
  getBundledManifest,
  manifestUrlForView,
  resolveBundledUrl,
} from "./bundledViews";

const ports: number[] = [];
for (let i = 6180; i < 6281; i++) {
  ports.push(i);
}

const restoredViewUrl = (url?: string) => {
  if (!url || hostedServicesEnabled) return url;
  try {
    // A hosted build's remote default should not make local startup depend on
    // that server. Users can still explicitly choose custom views in the picker.
    return new URL(url).origin === window.location.origin ? url : undefined;
  } catch {
    return undefined;
  }
};

export const useVisualizations = () => {
  const settings = useSettingsStore();
  const frames = ref<Set<HTMLIFrameElement>>(new Set());
  const selectedViewUrl = ref<string | undefined>(
    restoredViewUrl(settings.defaultVisualizationUrl),
  );
  const currentView = ref<ViewProvider>();

  const bundledViewsRef = useBundledViews();
  const bundledViews = computed(() =>
    isElectron() || !hostedServicesEnabled ? bundledViewsRef.value : [],
  );
  const bundledViewUrls = computed(() =>
    bundledViews.value.map(({ url }) => url),
  );

  const viewOptions = computed(() => {
    const merged = new Set<string>([...bundledViewUrls.value]);
    settings.viewUrls.forEach((v) => merged.add(v));
    return Array.from(merged);
  });

  const showingVisualizationsPicker = ref(!selectedViewUrl.value);

  watchEffect(() => {
    if (!isElectron() && hostedServicesEnabled) {
      return;
    }
    // The bundled catalog loads asynchronously. Saved custom views must not
    // become the local default while that catalog is still loading.
    const defaultOptions = hostedServicesEnabled
      ? viewOptions.value
      : bundledViewUrls.value;
    if (!selectedViewUrl.value && defaultOptions.length > 0) {
      selectedViewUrl.value = defaultOptions[0];
      showingVisualizationsPicker.value = false;
    }
  });

  watch(
    selectedViewUrl,
    async (url) => {
      if (!url) {
        return;
      }
      showingVisualizationsPicker.value = false;
      const resolvedBundledUrl = resolveBundledUrl(url);
      if (resolvedBundledUrl && resolvedBundledUrl !== url) {
        selectedViewUrl.value = resolvedBundledUrl;
        return;
      }

      const bundledManifest = getBundledManifest(resolvedBundledUrl ?? url);
      if (bundledManifest) {
        settings.defaultVisualizationUrl = resolvedBundledUrl ?? url;
        currentView.value = bundledManifest;
        return;
      }

      settings.defaultVisualizationUrl = url;
      const manifestUrl = manifestUrlForView(url);
      if (!manifestUrl) {
        currentView.value = undefined;
        return;
      }

      const cachedVp = url.includes("localhost")
        ? null
        : localStorage.getItem(manifestUrl);
      let shouldRefresh = true;
      if (cachedVp !== null) {
        try {
          const parsed = JSON.parse(cachedVp) as {
            vp: ViewProvider;
            cached: number;
          };
          currentView.value = parsed.vp;
          shouldRefresh = parsed.cached < Date.now() - 1000 * 60 * 60 * 24;
        } catch (e) {
          console.error(e);
          currentView.value = undefined;
        }
      }
      if (!shouldRefresh) return;
      try {
        const resp = await fetch(manifestUrl);
        if (resp.ok) {
          const json = await resp.json();
          localStorage.setItem(
            manifestUrl,
            JSON.stringify({
              vp: json,
              cached: Date.now(),
            }),
          );
          if (selectedViewUrl.value === url) {
            currentView.value = json;
          }
        }
      } catch (e) {
        console.info("Unable to load manifest", manifestUrl);
        currentView.value = undefined;
      }
    },
    { immediate: true },
  );

  const viewParam = ref("");
  const addFrame = (frame?: HTMLIFrameElement) => {
    if (frame) {
      frames.value.add(frame);
    }
  };

  const removeFrame = (frame?: HTMLIFrameElement) => {
    if (frame) {
      frames.value.delete(frame);
    }
  };

  const { jumpToRange, jumpToPath, lpc, trigger, listeners } =
    useViewOrchestrator(frames);

  const showPicker = (show: boolean = true) => {
    showingVisualizationsPicker.value = show;
  };

  const foundScanned = ref<string[]>([]);
  async function scan() {
    foundScanned.value = [];
    return Promise.all(
      ports.map((port) => {
        const base = `http://localhost:${port}`;
        const url = `${base}/mw.json`;
        return fetch(url)
          .then((resp) => {
            if (resp.ok) {
              return resp.json();
            }
          })
          .then((json) => {
            if (json) {
              foundScanned.value.push(base);
            }
          })
          .catch((e) => {});
      }),
    );
  }

  return {
    viewOptions,
    selectedViewUrl,
    currentView,
    lpc,
    trigger,
    listeners,
    showPicker,
    showingVisualizationsPicker,
    viewParam,
    scan,
    foundScanned,

    setViewParam: (s: string) => {
      viewParam.value = s;
    },
    addFrame,
    removeFrame,
    jumpToRange,
    jumpToPath,
  };
};
