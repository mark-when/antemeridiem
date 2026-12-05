import type { useMarkwhen } from "@/Markwhen/useMarkwhen";
import {
  computed,
  markRaw,
  onScopeDispose,
  reactive,
  type ComputedRef,
} from "vue";
import { watchDebounced } from "@vueuse/core";
import type { Page } from "../src/Page";
import { normalizePath } from "@/utilities/normalizePath";
import type { ParseResult } from "@markwhen/parser";
import {
  DocumentProviderUnavailableError,
  getOptionalDocumentImportApi,
} from "@/Documents/documentHost";
import { DocumentImportError } from "@/Documents/documentImportApi";

type Mw = ReturnType<typeof useMarkwhen>;
type ImportState = {
  enabled: boolean;
  fetch: {
    data?: ParseResult;
    statusCode?: number;
    response?: { redirected: boolean };
    isFetching: boolean;
    error?: unknown;
  };
};

const normalizedSetFromArrayOrString = (imports: unknown): Set<string> =>
  new Set(
    (typeof imports === "string"
      ? [imports]
      : Array.isArray(imports)
        ? imports
        : []
    )
      .filter((path): path is string => typeof path === "string" && !!path)
      .map(normalizePath),
  );

export const useImports = (markwhen: Mw, page: Page) => {
  const imports = reactive<Record<string, ImportState>>({});
  const requests = new Map<
    string,
    { controller: AbortController; exclude?: string }
  >();
  let disposed = false;
  const cancel = (path: string) => {
    requests.get(path)?.controller.abort();
    requests.delete(path);
  };

  watchDebounced(
    // Track provider names too, so renames update self-exclusion and queries.
    () => ({
      header: markwhen.header.value,
      name: page.storage.providerMetadata?.name,
    }),
    ({ header, name }) => {
      if (disposed) return;
      const set = normalizedSetFromArrayOrString(header.import);
      const exclude = name === undefined ? undefined : normalizePath(name);
      if (exclude !== undefined) set.delete(exclude);
      for (const path of Object.keys(imports)) {
        if (!set.has(path)) {
          cancel(path);
          delete imports[path];
        }
      }
      for (const path of set) {
        if (imports[path] && requests.get(path)?.exclude === exclude) continue;
        const enabled = imports[path]?.enabled ?? true;
        cancel(path);
        const controller = new AbortController();
        requests.set(path, { controller, exclude });
        imports[path] = { enabled, fetch: { isFetching: false } };
        const state = imports[path].fetch;
        const api = getOptionalDocumentImportApi();
        if (!api) {
          state.statusCode = 501;
          state.error = new DocumentProviderUnavailableError();
          continue;
        }
        state.isFetching = true;
        const isCurrent = () =>
          !disposed &&
          !controller.signal.aborted &&
          requests.get(path)?.controller === controller;
        // Catch synchronous provider failures as well as rejected requests.
        void Promise.resolve()
          .then(() => {
            if (!isCurrent()) return;
            return api.load({ path, exclude, signal: controller.signal });
          })
          .then((result) => {
            if (!isCurrent() || !result) return;
            // Timeline transforms clone groups; Vue proxies cannot be cloned.
            state.data = markRaw(result.data);
            state.statusCode = result.statusCode;
            state.response = { redirected: result.redirected };
          })
          .catch((error: unknown) => {
            if (!isCurrent()) return;
            state.error = error;
            if (error instanceof DocumentImportError) {
              state.statusCode = error.status;
              state.response = { redirected: error.redirected };
            }
          })
          .finally(() => {
            if (isCurrent()) state.isFetching = false;
          });
      }
    },
    { debounce: 1500, immediate: true, deep: true },
  );

  onScopeDispose(() => {
    disposed = true;
    for (const path of requests.keys()) cancel(path);
  });

  const enabledAndLoadedImports: ComputedRef<[string, ParseResult][]> =
    computed(() =>
      Object.entries(imports).flatMap(([path, { enabled, fetch }]) =>
        enabled &&
        fetch.data &&
        (fetch.statusCode ?? 400) >= 200 &&
        (fetch.statusCode ?? 400) < 300
          ? [[path, fetch.data] as [string, ParseResult]]
          : [],
      ),
    );

  return { imports, enabledAndLoadedImports };
};
