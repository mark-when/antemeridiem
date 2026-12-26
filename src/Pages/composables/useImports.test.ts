import { emptyTimeline, parse } from "@markwhen/parser";
import { effectScope, nextTick, shallowReactive, shallowRef } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Storager } from "@/Storage/storage";
import { DraftStorage } from "@/Storage/Storager";
import { Page } from "@/Pages/src/Page";
import { transformRoot } from "@/Markwhen/composables/useTransform";
import {
  configureDocumentHost,
  DocumentProviderUnavailableError,
} from "@/Documents/documentHost";
import {
  DocumentImportError,
  type DocumentImportApi,
} from "@/Documents/documentImportApi";
import { useImports } from "./useImports";

class ExampleProviderStorage extends Storager {
  readonly type = "collab" as const;
  readonly storageKey = "example:document";
  savedString = "";
  initiallyParsed = emptyTimeline();
  editState = "saved" as const;
  name = "folder/self.mw";
  get providerMetadata() {
    return {
      name: this.name,
      path: "/ada/folder/self.mw",
      ownedByCurrentUser: false,
    };
  }
  async save() {}
}

const load = vi.fn<DocumentImportApi["load"]>();
const scopes: ReturnType<typeof effectScope>[] = [];
const data = parse("2026: Imported event");
const result = { data, statusCode: 200, redirected: false };
const start = (
  imported: unknown,
  storage: Storager = new ExampleProviderStorage(),
) => {
  const scope = effectScope();
  scopes.push(scope);
  const header = shallowRef({ import: imported });
  const state = scope.run(() =>
    useImports(
      { header } as Parameters<typeof useImports>[0],
      new Page(storage),
    ),
  )!;
  return { ...state, header, scope };
};
const settle = async () => {
  await nextTick();
  await vi.advanceTimersByTimeAsync(1500);
};

beforeEach(() => {
  vi.useFakeTimers();
  load.mockReset().mockResolvedValue(result);
  configureDocumentHost({ imports: { load } });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  configureDocumentHost({})();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("provider-backed hosted imports", () => {
  it.each(["123", "true", "{ path: ada/other }", "null"])(
    "ignores a non-string import header: %s",
    async (value) => {
      const state = start(
        parse(`import: ${value}\n\n2026: Event`).header.import,
      );
      await settle();
      expect(state.imports).toEqual({});
      expect(load).not.toHaveBeenCalled();
    },
  );

  it("loads only string paths from a mixed import list", async () => {
    start(
      parse(
        "import: [ada/other, 123, true, null, {path: invalid}]\n\n2026: Event",
      ).header.import,
    );
    await settle();
    expect(load).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledWith({
      path: "ada/other",
      exclude: "folder/self.mw",
      signal: expect.any(AbortSignal),
    });
  });

  it("filters imported groups through the timeline transform", async () => {
    const imported = JSON.parse(
      JSON.stringify(
        parse("section Imported group\n2026: Keep #keep\n2027: Drop #drop\nendSection"),
      ),
    );
    load.mockResolvedValueOnce({ ...result, data: imported });
    const state = start("other");
    await settle();
    const filtered = transformRoot(
      emptyTimeline().events,
      state.enabledAndLoadedImports.value,
      { other: ["keep"] },
      false,
      "none",
    );
    expect(filtered).toMatchObject({
      children: [
        {
          title: "Imported group",
          children: [{ firstLine: { restTrimmed: "Keep" } }],
        },
      ],
    });
  });

  it("normalizes and deduplicates paths and excludes the current document by name", async () => {
    start(["/folder/self.mw/", "/other/", "other", ""]);
    await settle();
    expect(load).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledWith({
      path: "other",
      exclude: "folder/self.mw",
      signal: expect.any(AbortSignal),
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("keeps local imports free of provider-specific exclusions", async () => {
    start(
      "other",
      new DraftStorage({
        name: "self.mw",
        startingText: "",
        lastUsedKey: undefined,
      }),
    );
    await settle();
    expect(load).toHaveBeenCalledWith({
      path: "other",
      exclude: undefined,
      signal: expect.any(AbortSignal),
    });
  });

  it("merges only enabled successful imports and retains selections on header updates", async () => {
    const state = start("other");
    await settle();
    expect(state.enabledAndLoadedImports.value).toEqual([["other", data]]);
    state.imports.other.enabled = false;
    expect(state.enabledAndLoadedImports.value).toEqual([]);
    state.header.value = { import: ["other", "another"] };
    await settle();
    expect(load).toHaveBeenCalledTimes(2);
    expect(state.imports.other.enabled).toBe(false);
    expect(state.enabledAndLoadedImports.value).toEqual([["another", data]]);
  });

  it("reports unavailable imports without calling any transport", async () => {
    configureDocumentHost({});
    const state = start("other");
    await settle();
    expect(state.imports.other.fetch).toMatchObject({
      statusCode: 501,
      isFetching: false,
    });
    expect(state.imports.other.fetch.error).toBeInstanceOf(
      DocumentProviderUnavailableError,
    );
    expect(state.enabledAndLoadedImports.value).toEqual([]);
    expect(load).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("cancels removed imports and ignores a stale completion after readding the path", async () => {
    let finish!: (value: typeof result) => void;
    load.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const state = start("other");
    await settle();
    const signal = load.mock.calls[0][0].signal;
    expect(state.imports.other.fetch.isFetching).toBe(true);
    state.header.value = { import: [] };
    await settle();
    expect(signal.aborted).toBe(true);
    expect(state.imports.other).toBeUndefined();
    state.header.value = { import: "other" };
    await settle();
    finish({ ...result, statusCode: 201 });
    await settle();
    expect(state.imports.other.fetch.statusCode).toBe(200);
    expect(state.enabledAndLoadedImports.value).toEqual([["other", data]]);
  });

  it("aborts pending requests on disposal and does not publish late results", async () => {
    let finish!: (value: typeof result) => void;
    load.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const state = start("other");
    await settle();
    state.scope.stop();
    expect(load.mock.calls[0][0].signal.aborted).toBe(true);
    finish(result);
    await settle();
    expect(state.enabledAndLoadedImports.value).toEqual([]);
  });

  it("does not run a debounced header change after disposal", async () => {
    const state = start([]);
    state.header.value = { import: "other" };
    await nextTick();
    state.scope.stop();
    await settle();
    expect(load).not.toHaveBeenCalled();
  });

  it("updates exclusions on rename, cancels old queries, and preserves disabled imports", async () => {
    const storage = shallowReactive(new ExampleProviderStorage());
    const state = start(["folder/self.mw", "other"], storage);
    await settle();
    state.imports.other.enabled = false;
    const signal = load.mock.calls[0][0].signal;
    storage.name = "renamed.mw";
    await settle();
    expect(signal.aborted).toBe(true);
    expect(load).toHaveBeenCalledWith({
      path: "other",
      exclude: "renamed.mw",
      signal: expect.any(AbortSignal),
    });
    expect(state.imports.other.enabled).toBe(false);
    expect(state.imports["folder/self.mw"]).toBeDefined();
  });

  it.each([
    new DocumentImportError(403, "Forbidden"),
    new TypeError("Offline"),
  ])(
    "contains provider errors and leaves imports out of merged results: %s",
    async (error) => {
      load.mockRejectedValueOnce(error);
      const state = start("other");
      await settle();
      expect(state.imports.other.fetch.error).toBe(error);
      expect(state.imports.other.fetch.isFetching).toBe(false);
      expect(state.enabledAndLoadedImports.value).toEqual([]);
      if (error instanceof DocumentImportError)
        expect(state.imports.other.fetch.statusCode).toBe(403);
    },
  );

  it("contains synchronous provider failures", async () => {
    load.mockImplementationOnce(() => {
      throw new Error("Provider failed");
    });
    const state = start("other");
    await settle();
    expect(state.imports.other.fetch.error).toMatchObject({
      message: "Provider failed",
    });
    expect(state.imports.other.fetch.isFetching).toBe(false);
  });
});
