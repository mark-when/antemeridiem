import { describe, expect, it } from "vitest";
import { DraftStorage, FileHandleStorage, FileStorage } from "./Storager";
import { storageKey } from "./storageKey";

describe("host storage identity", () => {
  it("preserves local storage key namespaces", () => {
    expect(
      storageKey(
        new DraftStorage({
          name: "notes.md",
          startingText: "",
          lastUsedKey: undefined,
        }),
      ),
    ).toBe("draft_notes.md");
    expect(
      storageKey(
        new DraftStorage({
          name: undefined,
          startingText: "",
          lastUsedKey: undefined,
        }),
      ),
    ).toBe("draft___draft__");
    expect(storageKey(new FileStorage("notes.txt", ""))).toBe("file_notes.txt");
  });

  it("shares a key for the same handle and distinguishes different handles with the same name", () => {
    const handle = { name: "notes.txt" } as FileSystemFileHandle;
    const first = new FileHandleStorage(handle, "");
    const second = new FileHandleStorage(handle, "");
    const other = new FileHandleStorage(
      { name: "notes.txt" } as FileSystemFileHandle,
      "",
    );

    expect(storageKey(first)).toMatch(/^fileHandle_notes\.txt_.+/);
    expect(storageKey(second)).toBe(storageKey(first));
    expect(storageKey(other)).not.toBe(storageKey(first));
    expect(first.providerMetadata).toBeUndefined();
  });
});
