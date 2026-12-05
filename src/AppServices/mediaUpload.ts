import { ref, type Ref } from "vue";
import { getOptionalMediaUploadFactory } from "./applicationHost";

/** Optional first-party upload controller; hosted transport belongs to its provider. */
export interface MediaUploadController {
  status: Ref<string>;
  percent: Ref<number>;
  uploadFiles(files: File[] | null, position?: number): Promise<void>;
}
export type MediaUploadFactory = () => MediaUploadController;

export const acceptedFileTypes: Record<string, string> = {
  "image/gif": ".gif",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/png": ".png",
  "image/svg+xml": ".svg",
  "image/svg": ".svg",
  "image/webp": ".webp",
};

export const acceptedMimeTypes = Object.keys(acceptedFileTypes);

/** Local consumers remain inert when the product supplies no upload service. */
export const useUpload = () => {
  const create = getOptionalMediaUploadFactory();
  return {
    available: !!create,
    ...(create?.() ?? {
      status: ref("idle"),
      percent: ref(0),
      uploadFiles: async (_files: File[] | null, _position?: number) => {},
    }),
  };
};
