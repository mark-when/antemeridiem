import { ref } from "vue";
import type { ViewProvider } from "@/viewProvider";

interface BundledViewDescriptor {
  path: string;
  aliases?: string[];
}

export interface BundledView {
  url: string;
  manifest: ViewProvider;
  aliases?: string[];
}

const bundledViewsRef = ref<BundledView[]>([]);
let loadPromise: Promise<void> | null = null;

const resolveManifestPath = (): string | undefined => {
  if (typeof window === "undefined") {
    return undefined;
  }
  try {
    const base = new URL(import.meta.env.BASE_URL, window.location.href);
    return new URL("_bundled-views/manifest.json", base).toString();
  } catch (e) {
    console.error(e);
    return undefined;
  }
};

export function manifestUrlForView(url: string): string | undefined {
  try {
    return new URL("./mw.json", url).toString();
  } catch (e) {
    console.error(e);
    return undefined;
  }
}

const fetchBundledViews = async () => {
  if (typeof window === "undefined") {
    return;
  }
  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      const manifestPath = resolveManifestPath();
      if (!manifestPath) {
        return;
      }
      const manifestResp = await fetch(manifestPath);
      if (!manifestResp.ok) {
        console.error("Failed to load bundled views manifest", manifestPath);
        return;
      }
      const manifestJson = (await manifestResp.json()) as {
        views?: BundledViewDescriptor[];
      };
      const views = manifestJson.views ?? [];
      const resolved = (
        await Promise.all(
          views.map(async (view) => {
            try {
              const viewPath = view.path.startsWith("/")
                ? `.${view.path}`
                : view.path;
              const base = new URL(
                import.meta.env.BASE_URL,
                window.location.href,
              );
              const url = new URL(viewPath, base).toString();
              const manifestUrl = manifestUrlForView(url);
              if (!manifestUrl) {
                return undefined;
              }
              const vpResp = await fetch(manifestUrl);
              if (!vpResp.ok) {
                return undefined;
              }
              const vp = (await vpResp.json()) as ViewProvider;
              return {
                url,
                manifest: vp,
                aliases: view.aliases,
              } as BundledView;
            } catch (e) {
              console.error(e);
              return undefined;
            }
          }),
        )
      ).filter((v): v is BundledView => !!v);

      bundledViewsRef.value = resolved;
    } catch (e) {
      console.error(e);
    }
  })();

  return loadPromise;
};

export const useBundledViews = () => {
  void fetchBundledViews();
  return bundledViewsRef;
};

export const getBundledManifest = (url?: string): ViewProvider | undefined => {
  if (!url) {
    return undefined;
  }
  const exact = bundledViewsRef.value.find((v) => v.url === url);
  if (exact) {
    return exact.manifest;
  }
  const aliasMatch = bundledViewsRef.value.find((v) =>
    v.aliases?.includes(url),
  );
  return aliasMatch?.manifest;
};

export const resolveBundledUrl = (url: string): string | undefined => {
  const match = bundledViewsRef.value.find(
    (v) => v.url === url || v.aliases?.includes(url),
  );
  return match?.url;
};
