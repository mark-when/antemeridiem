import { getOptionalDocumentStorageRename } from "@/Documents/documentHost";

/** Host-facing entrypoint for the optional trusted provider's optimistic rename. */
export const applyCloudRenameToOpenStorages = (
  storages: Iterable<unknown>,
  fromName: string,
  toName: string,
  username?: string,
): (() => void) =>
  getOptionalDocumentStorageRename()?.(storages, fromName, toName, username) ??
  (() => {});
