import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { configureDocumentHost } from "@/Documents/documentHost";
import {
  DocumentManagementError,
  type DocumentManagementApi,
} from "@/Documents/documentManagementApi";
import { useStorageStore } from "./storageStore";

const create = vi.fn();

beforeEach(() => {
  setActivePinia(createPinia());
  vi.stubGlobal("alert", vi.fn());
  vi.stubGlobal("fetch", vi.fn());
  create.mockReset();
  configureDocumentHost({
    management: { create } as unknown as DocumentManagementApi,
  });
});
afterEach(() => {
  configureDocumentHost({})();
  vi.unstubAllGlobals();
});

describe("sharing host policy", () => {
  it("delegates document creation to the selected provider", async () => {
    create.mockResolvedValue({ path: "/owner/a.mw", docId: "document" });
    await expect(
      useStorageStore().share("text", "a.mw", true),
    ).resolves.toEqual({ path: "/owner/a.mw", docId: "document" });
    expect(create).toHaveBeenCalledWith({
      text: "text",
      name: "a.mw",
      wait: true,
    });
  });

  it("rejects unavailable providers without account or document requests", async () => {
    configureDocumentHost({});
    await expect(
      useStorageStore().share("text", "a.mw"),
    ).resolves.toBeUndefined();
    expect(alert).toHaveBeenCalledWith(
      "Cloud documents are unavailable in this version of Ante Meridiem.",
    );
    expect(fetch).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it.each([
    {
      error: new DocumentManagementError(
        409,
        "Unable to share",
        "Name already exists",
      ),
      message: "Unable to share: Name already exists",
    },
    { error: new TypeError("offline"), message: "Unable to share, try again?" },
  ])("retains share failure feedback: $message", async ({ error, message }) => {
    create.mockRejectedValue(error);
    await useStorageStore().share("text", "a.mw");
    expect(alert).toHaveBeenCalledWith(message);
  });
});
