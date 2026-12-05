import { createPinia, setActivePinia } from "pinia";
import { effectScope, nextTick, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DraftStorage } from "@/Storage/Storager";
import type { useDraftsStore } from "@/Storage/draftsStore";
import { useStorage } from "./useStorage";

describe("useStorage", () => {
  const localStore = new Map<string, string>();

  beforeEach(() => {
    localStore.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => localStore.get(key) ?? null,
      setItem: (key: string, value: string) => localStore.set(key, value),
      removeItem: (key: string) => localStore.delete(key),
      clear: () => localStore.clear(),
    } satisfies Partial<Storage>);
    setActivePinia(createPinia());
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("refreshes drafts only after a queued autosave is persisted", async () => {
    const storage = new DraftStorage({
      name: "notes.md",
      startingText: "",
      lastUsedKey: undefined,
      fileType: "markdown",
    });
    const currentText = ref("");
    let persistedTextAtRefresh: string | undefined;
    const refreshDrafts = vi.fn(() => {
      const persisted = localStorage.getItem(storage.lastUsedKey!);
      persistedTextAtRefresh = persisted
        ? JSON.parse(persisted).rawString
        : undefined;
    });
    const draftsStore = {
      refreshDrafts,
    } as unknown as ReturnType<typeof useDraftsStore>;
    const scope = effectScope();

    scope.run(() => useStorage(currentText, storage, draftsStore));
    currentText.value = "# Notes";
    await nextTick();
    await vi.advanceTimersByTimeAsync(1500);

    expect(refreshDrafts).toHaveBeenCalledOnce();
    expect(persistedTextAtRefresh).toBe("# Notes");
    scope.stop();
  });
});
