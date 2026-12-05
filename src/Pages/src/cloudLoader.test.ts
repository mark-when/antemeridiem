import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DocumentProviderUnavailableError,
  registerDocumentHostServices,
} from "@/Documents/documentHost";
import { cloudLoader } from "./cloudLoader";

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  vi.unstubAllGlobals();
});

describe("cloud loading through the document host", () => {
  it("reports an unavailable provider without fetching or creating cloud storage", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);

    const result = await cloudLoader("/owner/roadmap")();

    expect(result.error).toBeInstanceOf(DocumentProviderUnavailableError);
    expect(result.error.status).toBe(501);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("resolves the provider when loading and preserves the path and redirect policy", async () => {
    const load = cloudLoader("/owner/folder/notes.md", false);
    const result = { error: { status: 404 } };
    const loader = vi.fn().mockResolvedValue(result);
    const documentLoaderForPath = vi.fn(() => loader);
    dispose = registerDocumentHostServices("test-cloud", {
      documentLoaderForPath,
    });

    await expect(load()).resolves.toBe(result);
    expect(documentLoaderForPath).toHaveBeenCalledWith(
      "/owner/folder/notes.md",
      false,
    );
    expect(loader).toHaveBeenCalledOnce();

    dispose();
    expect((await load()).error).toBeInstanceOf(
      DocumentProviderUnavailableError,
    );
    expect(loader).toHaveBeenCalledOnce();
  });
});
