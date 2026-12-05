import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getLocalStoragerLiveText } from "@/Documents/localStoragerDocumentApi";
import { DraftStorage } from "@/Storage/Storager";
import { useStorageSyncExtension } from "./useStorageSyncExtension";

const createEditor = (storage: DraftStorage, doc: string) =>
  new EditorView({
    state: EditorState.create({
      doc,
      extensions: [useStorageSyncExtension(storage)],
    }),
    parent: globalThis.document.createElement("div"),
  });

describe("useStorageSyncExtension", () => {
  const localStore = new Map<string, string>();

  beforeEach(() => {
    localStore.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => localStore.get(key) ?? null,
      setItem: (key: string, value: string) => localStore.set(key, value),
      removeItem: (key: string) => localStore.delete(key),
      clear: () => localStore.clear(),
    } satisfies Partial<Storage>);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("starts a split pane from live unsaved text and syncs subsequent edits", () => {
    const storage = new DraftStorage({
      name: "roadmap.mw",
      startingText: "Plan today",
      lastUsedKey: undefined,
    });
    const first = createEditor(storage, storage.savedString);

    try {
      first.dispatch({ changes: { from: 10, insert: " now" } });
      expect(storage.savedString).toBe("Plan today");

      const second = createEditor(
        storage,
        getLocalStoragerLiveText(storage) ?? storage.savedString,
      );
      try {
        expect(second.state.doc.toString()).toBe("Plan today now");

        second.dispatch({ changes: { from: 14, insert: " tomorrow" } });
        expect(first.state.doc.toString()).toBe("Plan today now tomorrow");

        first.dispatch({ changes: { from: 23, insert: "!" } });
        expect(second.state.doc.toString()).toBe("Plan today now tomorrow!");
      } finally {
        second.destroy();
      }
    } finally {
      first.destroy();
    }
  });
});
