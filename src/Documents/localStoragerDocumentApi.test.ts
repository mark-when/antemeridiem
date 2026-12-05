import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { DraftStorage } from "@/Storage/Storager";
import {
  attachLocalStoragerDocumentSession,
  getLocalStoragerDocumentApi,
  LocalStoragerDocumentApi,
  observeLocalStoragerDocumentUpdate,
  recordLocalStoragerDocumentSave,
} from "./localStoragerDocumentApi";
import { getDocumentApiForStorage } from "./documentApiForStorage";
import { runDocumentApiContract } from "./documentApiContract.testSupport";

const extensionOrigin = {
  kind: "extension",
  extensionId: "test.command",
} as const;

const createDocument = (text = "Plan today") => {
  const storage = new DraftStorage({
    name: "roadmap.mw",
    startingText: text,
    lastUsedKey: undefined,
  });
  return { storage, document: new LocalStoragerDocumentApi(storage) };
};

describe("LocalStoragerDocumentApi", () => {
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

  runDocumentApiContract("local Storager", () => {
    const { document } = createDocument();
    return {
      document,
      apply: ({ baseRevision, edits, origin }) =>
        document.applyEdits({
          ref: document.ref,
          baseRevision,
          edits,
          origin,
        }),
      cleanup() {},
    };
  });

  it("reads a local draft as a versioned document snapshot", async () => {
    const { document } = createDocument();

    await expect(document.read(document.ref)).resolves.toMatchObject({
      ref: document.ref,
      revision: expect.stringMatching(/^local:/),
      text: "Plan today",
      type: "markwhen",
    });
  });

  it("persists revision-checked edits and notifies subscribers after commit", async () => {
    const { storage, document } = createDocument();
    const initial = await document.read(document.ref);
    const received = vi.fn();
    document.subscribe(document.ref, received);

    const result = await document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 5, to: 10, insert: "tomorrow" }],
      origin: extensionOrigin,
    });

    expect(result).toMatchObject({
      status: "applied",
      revision: expect.stringMatching(/^local:/),
      transactionId: expect.any(String),
    });
    await expect(document.read(document.ref)).resolves.toMatchObject({
      text: "Plan tomorrow",
    });
    expect(JSON.parse(localStore.get(storage.lastUsedKey!)!)).toEqual({
      rawString: "Plan tomorrow",
    });
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        previousRevision: initial.revision,
        edits: [{ from: 5, to: 10, insert: "tomorrow" }],
        origin: extensionOrigin,
        transactionId:
          result.status === "applied" ? result.transactionId : undefined,
      }),
    );
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("edits the live local editor and does not let a stale autosave overwrite it", async () => {
    const { storage } = createDocument();
    const document = getLocalStoragerDocumentApi(storage)!;
    const initial = await document.read(document.ref);
    const received = vi.fn();
    document.subscribe(document.ref, received);
    let view: EditorView;
    view = new EditorView({
      state: EditorState.create({
        doc: "Plan today",
        extensions: [
          EditorView.updateListener.of((update) =>
            observeLocalStoragerDocumentUpdate(storage, view, update),
          ),
        ],
      }),
      parent: globalThis.document.createElement("div"),
    });
    const detach = attachLocalStoragerDocumentSession(storage, view)!;

    try {
      // The user has typed, but autosave's old callback has not run yet.
      view.dispatch({ changes: { from: 10, insert: " now" } });
      const live = await document.read(document.ref);
      expect(live).toMatchObject({ text: "Plan today now" });

      await expect(
        document.applyEdits({
          ref: document.ref,
          baseRevision: live.revision,
          edits: [{ from: 5, to: 10, insert: "tomorrow" }],
          origin: extensionOrigin,
        }),
      ).resolves.toMatchObject({ status: "applied" });

      expect(view.state.doc.toString()).toBe("Plan tomorrow now");
      expect(storage.savedString).toBe("Plan tomorrow now");
      expect(received).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: "resync",
          previousRevision: initial.revision,
          snapshot: expect.objectContaining({ text: "Plan tomorrow now" }),
          causes: [
            { origin: { kind: "editor" }, transactionId: expect.any(String) },
            {
              origin: extensionOrigin,
              transactionId: expect.any(String),
            },
          ],
        }),
      );
      expect(received).toHaveBeenCalledTimes(1);

      // A debounced callback captured before the extension write must save the
      // coordinator's live text instead of restoring its stale argument.
      await document.saveText("Plan today now");
      expect(storage.savedString).toBe("Plan tomorrow now");
    } finally {
      detach();
      view.destroy();
    }
  });

  it("publishes a persisted storage-bus edit after its live view updates", () => {
    const { storage } = createDocument();
    const document = getLocalStoragerDocumentApi(storage)!;
    const received = vi.fn();
    document.subscribe(document.ref, received);
    let view: EditorView;
    view = new EditorView({
      state: EditorState.create({
        doc: "Plan today",
        extensions: [
          EditorView.updateListener.of((update) =>
            observeLocalStoragerDocumentUpdate(storage, view, update),
          ),
        ],
      }),
      parent: globalThis.document.createElement("div"),
    });
    const detach = attachLocalStoragerDocumentSession(storage, view)!;

    try {
      storage.setSavedText("Ship today");
      view.dispatch({ changes: { from: 0, to: 10, insert: "Ship today" } });
      recordLocalStoragerDocumentSave(storage);

      expect(received).toHaveBeenCalledWith(
        expect.objectContaining({
          edits: [{ from: 0, to: 10, insert: "Ship today" }],
          origin: { kind: "editor" },
        }),
      );
    } finally {
      detach();
      view.destroy();
    }
  });

  it("contains subscriber failures after a successful commit", async () => {
    const { document } = createDocument();
    const initial = await document.read(document.ref);
    const received = vi.fn();
    const report = vi.spyOn(console, "error").mockImplementation(() => {});
    document.subscribe(document.ref, () => {
      throw new Error("extension listener failed");
    });
    document.subscribe(document.ref, received);

    await expect(
      document.applyEdits({
        ref: document.ref,
        baseRevision: initial.revision,
        edits: [{ from: 5, to: 10, insert: "tomorrow" }],
        origin: extensionOrigin,
      }),
    ).resolves.toMatchObject({ status: "applied" });

    expect(received).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith(
      "Document change listener failed",
      expect.any(Error),
    );
    report.mockRestore();
  });

  it("returns a conflict without saving when the base revision is stale", async () => {
    const { storage, document } = createDocument();
    const initial = await document.read(document.ref);
    const save = vi.spyOn(storage, "save");

    await document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 5, to: 10, insert: "tomorrow" }],
      origin: extensionOrigin,
    });
    const conflict = await document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 0, to: 4, insert: "Ship" }],
      origin: extensionOrigin,
    });

    expect(conflict).toEqual({
      status: "conflict",
      current: expect.objectContaining({ text: "Plan tomorrow" }),
    });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("serializes concurrent writes and rechecks the later base revision", async () => {
    const { storage, document } = createDocument();
    const initial = await document.read(document.ref);
    let finishSave: (() => void) | undefined;
    const save = vi.spyOn(storage, "save").mockImplementation(
      (text) =>
        new Promise<void>((resolve) => {
          finishSave = () => {
            storage.savedString = text;
            resolve();
          };
        }),
    );

    const first = document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 5, to: 10, insert: "tomorrow" }],
      origin: extensionOrigin,
    });
    await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    const second = document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 0, to: 4, insert: "Ship" }],
      origin: extensionOrigin,
    });

    finishSave!();

    await expect(first).resolves.toMatchObject({ status: "applied" });
    await expect(second).resolves.toEqual({
      status: "conflict",
      current: expect.objectContaining({ text: "Plan tomorrow" }),
    });
    expect(save).toHaveBeenCalledTimes(1);
    save.mockRestore();
  });

  it("does not reuse a revision when text returns to an earlier value", async () => {
    const { document } = createDocument("Plan today");
    const initial = await document.read(document.ref);

    const first = await document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [{ from: 5, to: 10, insert: "tomorrow" }],
      origin: extensionOrigin,
    });
    expect(first.status).toBe("applied");
    if (first.status !== "applied") return;

    const second = await document.applyEdits({
      ref: document.ref,
      baseRevision: first.revision,
      edits: [{ from: 5, to: 13, insert: "today" }],
      origin: extensionOrigin,
    });
    expect(second.status).toBe("applied");
    if (second.status !== "applied") return;
    expect(second.revision).not.toBe(initial.revision);

    await expect(
      document.applyEdits({
        ref: document.ref,
        baseRevision: initial.revision,
        edits: [{ from: 0, to: 4, insert: "Ship" }],
        origin: extensionOrigin,
      }),
    ).resolves.toEqual({
      status: "conflict",
      current: expect.objectContaining({ revision: second.revision }),
    });
  });

  it("applies multiple edits against the same base text", async () => {
    const { document } = createDocument("one two three");
    const initial = await document.read(document.ref);

    await document.applyEdits({
      ref: document.ref,
      baseRevision: initial.revision,
      edits: [
        { from: 0, to: 3, insert: "1" },
        { from: 8, to: 13, insert: "3" },
      ],
      origin: extensionOrigin,
    });

    await expect(document.read(document.ref)).resolves.toMatchObject({
      text: "1 two 3",
    });
  });

  it("publishes a post-commit event for normal editor saves", async () => {
    const { storage, document } = createDocument();
    const initial = await document.read(document.ref);
    const received = vi.fn();
    document.subscribe(document.ref, received);

    await storage.save("Plan tomorrow");

    await expect(document.read(document.ref)).resolves.toMatchObject({
      text: "Plan tomorrow",
    });
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        previousRevision: initial.revision,
        edits: [{ from: 0, to: 10, insert: "Plan tomorrow" }],
        origin: { kind: "editor" },
        transactionId: expect.any(String),
      }),
    );
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("publishes a post-commit event for an externally persisted file update", async () => {
    const { storage, document } = createDocument();
    const initial = await document.read(document.ref);
    const received = vi.fn();
    document.subscribe(document.ref, received);

    storage.setSavedText("Ship today");

    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        previousRevision: initial.revision,
        edits: [{ from: 0, to: 10, insert: "Ship today" }],
        origin: { kind: "editor" },
      }),
    );
    expect(received).toHaveBeenCalledTimes(1);
  });

  it("resolves the active local storage through the host document contract", () => {
    const { storage } = createDocument();

    expect(getDocumentApiForStorage(storage)).toBe(
      getLocalStoragerDocumentApi(storage),
    );
  });
});
