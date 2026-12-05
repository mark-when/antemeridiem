import type { Storager } from "@/Storage/storage";
import type { DocumentApi, DocumentRef } from "./documentApi";
import { getLocalStoragerDocumentApi } from "./localStoragerDocumentApi";
import {
  DocumentProviderUnavailableError,
  getOptionalProviderDocumentApi,
} from "./documentHost";

export type ResolvedDocumentApi = DocumentApi & { ref: DocumentRef };

/** Returns the host document contract for the active storage implementation. */
export const getDocumentApiForStorage = (
  storage: Storager,
): ResolvedDocumentApi => {
  const providerDocument = getOptionalProviderDocumentApi(storage);
  if (providerDocument) {
    return providerDocument;
  }

  const document = getLocalStoragerDocumentApi(storage);
  if (document) {
    return document;
  }

  if (storage.type === "collab") {
    throw new DocumentProviderUnavailableError();
  }
  throw new Error(`Unsupported document storage: ${storage.type}`);
};

/**
 * Internal save entrypoint for UI autosave/manual-save paths. Local writes use
 * the same queue as revision-checked extension edits; cloud retains its own
 * collaboration-backed save implementation.
 */
export const saveDocumentText = (storage: Storager, text: string) => {
  const localDocument = getLocalStoragerDocumentApi(storage);
  return localDocument ? localDocument.saveText(text) : storage.save(text);
};
