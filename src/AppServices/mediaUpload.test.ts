import { afterEach, describe, expect, it, vi } from "vitest";
import { ref } from "vue";
import { registerApplicationHostServices } from "./applicationHost";
import { useUpload } from "./mediaUpload";

const disposers: (() => void)[] = [];
afterEach(() => {
  disposers
    .splice(0)
    .reverse()
    .forEach((dispose) => dispose());
  vi.unstubAllGlobals();
});

describe("optional media upload service", () => {
  it("does not contact hosted services or insert text in the local application", async () => {
    vi.stubGlobal("fetch", vi.fn());
    const upload = useUpload();
    expect(upload.available).toBe(false);
    await upload.uploadFiles(
      [new File(["image"], "photo.png", { type: "image/png" })],
      0,
    );
    expect(upload.status.value).toBe("idle");
    expect(upload.percent.value).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("delegates files and position to the selected provider and exposes its progress", async () => {
    const controller = {
      status: ref("uploading"),
      percent: ref(0.5),
      uploadFiles: vi.fn(async () => {}),
    };
    const create = vi.fn(() => controller);
    disposers.push(
      registerApplicationHostServices("connected", { mediaUpload: create }),
    );
    const upload = useUpload();
    const files = [new File(["image"], "photo.png")];
    await upload.uploadFiles(files, 0);
    expect(upload.available).toBe(true);
    expect(create).toHaveBeenCalledOnce();
    expect(controller.uploadFiles).toHaveBeenCalledWith(files, 0);
    controller.percent.value = 1;
    expect(upload.percent.value).toBe(1);
  });

  it("enforces ownership and restores local behavior after disposal", () => {
    const create = () => ({
      status: ref("idle"),
      percent: ref(0),
      uploadFiles: async () => {},
    });
    const dispose = registerApplicationHostServices("connected", {
      mediaUpload: create,
    });
    disposers.push(dispose);
    expect(() =>
      registerApplicationHostServices("other", { mediaUpload: create }),
    ).toThrow("already owned");
    dispose();
    expect(useUpload().available).toBe(false);
  });
});
