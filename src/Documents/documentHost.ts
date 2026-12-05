import type { DocumentApi, DocumentRef } from "./documentApi";
import type { DocumentPresenceApi } from "./documentPresenceApi";
import type {
  ManagedDocument,
  DocumentManagementApi,
} from "./documentManagementApi";
import type { DocumentListApi } from "./documentListApi";
import type { DocumentImportApi } from "./documentImportApi";
import type { Storager } from "@/Storage/storage";
import type { Extension } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import type { Ref } from "vue";
import type { CollabUser } from "@/Editor/CodeMirror/collab/collabUser";
import type { Loader } from "@/Pages/src/Page";
import { productName } from "@/ProductPackages/productComposition";

/** Reactive editor state supplied by the host to a trusted collaboration provider. */
export interface DocumentCollaborationState {
  ourCollabUser: Ref<CollabUser | undefined>;
  otherCollabUsers: Ref<Record<string, CollabUser>>;
  loading: Ref<boolean>;
  error: Ref<unknown>;
  onClose(callback: () => void): void;
}

/** Internal, trusted editor integration supplied by a document provider. */
export type DocumentEditorProvider = {
  supports(storage: Storager): boolean;
  initialText(storage: Storager): string | undefined;
  startVersion(storage: Storager, view?: EditorView): number | undefined;
  createExtension(
    storage: Storager,
    collab: DocumentCollaborationState,
    startVersion?: number,
  ): Extension | undefined;
};

export type ProviderDocumentApi = DocumentApi & { ref: DocumentRef };

/**
 * Host-composition registry. Feature code consumes only these contracts;
 * product packages select their concrete providers during application startup.
 */
/** Reactive provider catalog. Undefined means unavailable, not an empty/deleted list. */
export interface DocumentCatalogApi {
  documents(): ManagedDocument[] | undefined;
  sharedDocumentCount(): number;
}

export type DocumentHostServices = {
  management?: DocumentManagementApi;
  catalog?: DocumentCatalogApi;
  documentRefForFile?: (
    rootName: string,
    relativePath: string,
  ) => DocumentRef | undefined;
  documentList?: DocumentListApi;
  imports?: DocumentImportApi;
  documentLoaderForPath?: (path: string, redirect: boolean) => Loader;
  renameDocumentStorages?: (
    storages: Iterable<unknown>,
    fromName: string,
    toName: string,
    accountName?: string,
  ) => () => void;
  presence?: DocumentPresenceApi;
  editor?: DocumentEditorProvider;
  documentForStorage?: (storage: Storager) => ProviderDocumentApi | undefined;
};

export type DocumentHostPackageId = string;

const registrations = new Map<DocumentHostPackageId, DocumentHostServices>();

export class DocumentHostConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DocumentHostConfigurationError";
  }
}

const serviceKeys = [
  "management",
  "catalog",
  "documentRefForFile",
  "documentList",
  "imports",
  "documentLoaderForPath",
  "renameDocumentStorages",
  "presence",
  "editor",
  "documentForStorage",
] as const satisfies ReadonlyArray<keyof DocumentHostServices>;

const assertNoConflicts = (
  packageId: DocumentHostPackageId,
  next: DocumentHostServices,
) => {
  for (const key of serviceKeys) {
    if (!next[key]) continue;
    const owner = [...registrations.entries()].find(
      ([existingPackageId, services]) =>
        existingPackageId !== packageId && services[key],
    )?.[0];
    if (owner) {
      throw new DocumentHostConfigurationError(
        `Document host service \"${key}\" is already registered by \"${owner}\"`,
      );
    }
  }
};

/**
 * Adds one product package's services to the host. A package may replace only
 * its own registration; it cannot silently overwrite another package's
 * capability. The returned disposer removes only this registration.
 */
export const registerDocumentHostServices = (
  packageId: DocumentHostPackageId,
  next: DocumentHostServices,
) => {
  assertNoConflicts(packageId, next);
  const configured = { ...next };
  registrations.set(packageId, configured);
  return () => {
    if (registrations.get(packageId) === configured) {
      registrations.delete(packageId);
    }
  };
};

/** @deprecated Prefer package-owned registerDocumentHostServices calls. */
export const configureDocumentHost = (next: DocumentHostServices) =>
  registerDocumentHostServices("legacy", next);

const getService = <Key extends keyof DocumentHostServices>(key: Key) => {
  for (const services of registrations.values()) {
    const service = services[key];
    if (service) return service;
  }
  return undefined;
};

export const getOptionalDocumentManagementApi = () => getService("management");

export const getOptionalDocumentListApi = () => getService("documentList");

export const getOptionalDocumentImportApi = () => getService("imports");

export const getDocumentManagementApi = (): DocumentManagementApi => {
  const management = getOptionalDocumentManagementApi();
  if (!management) throw new DocumentProviderUnavailableError();
  return management;
};

export const getDocumentPresenceApi = (): DocumentPresenceApi => {
  const presence = getService("presence");
  if (!presence) {
    throw new Error(
      `This ${productName} host does not provide document presence`,
    );
  }
  return presence;
};

export const getOptionalDocumentEditorProvider = () => getService("editor");

export const getOptionalDocumentLoaderForPath = (
  path: string,
  redirect: boolean,
) => getService("documentLoaderForPath")?.(path, redirect);

export const getOptionalDocumentStorageRename = () =>
  getService("renameDocumentStorages");

export const getOptionalProviderDocumentApi = (storage: Storager) =>
  getService("documentForStorage")?.(storage);

export class DocumentProviderUnavailableError extends Error {
  readonly status = 501;

  constructor() {
    super(`Cloud documents are unavailable in this version of ${productName}.`);
    this.name = "DocumentProviderUnavailableError";
  }
}

export const getOptionalDocumentCatalog = () => getService("catalog");
export const getOptionalDocumentRefForFile = (
  rootName: string,
  relativePath: string,
) => getService("documentRefForFile")?.(rootName, relativePath);
