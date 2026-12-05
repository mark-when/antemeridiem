import { afterEach, describe, expect, it } from "vitest";
import type { DocumentHostServices } from "./documentHost";
type DocumentCatalog = NonNullable<DocumentHostServices["catalog"]>;
import type { DocumentPresenceApi } from "./documentPresenceApi";
import type { DocumentEditorProvider } from "./documentHost";
import type { DocumentManagementApi } from "./documentManagementApi";
import type { DocumentListApi } from "./documentListApi";
import type { DocumentImportApi } from "./documentImportApi";
import {
  configureDocumentHost,
  DocumentHostConfigurationError,
  getOptionalDocumentCatalog,
  getOptionalDocumentEditorProvider,
  getOptionalProviderDocumentApi,
  getOptionalDocumentRefForFile,
  getDocumentPresenceApi,
  registerDocumentHostServices,
  getDocumentManagementApi,
  getOptionalDocumentManagementApi,
  getOptionalDocumentListApi,
  getOptionalDocumentImportApi,
  DocumentProviderUnavailableError,
} from "./documentHost";

const disposeHost = () => configureDocumentHost({})();

afterEach(disposeHost);

describe("document host configuration", () => {
  it("owns list and import capabilities and removes them with their package", () => {
    const documentList = {} as DocumentListApi;
    const imports = {} as DocumentImportApi;
    expect(getOptionalDocumentListApi()).toBeUndefined();
    expect(getOptionalDocumentImportApi()).toBeUndefined();
    const dispose = registerDocumentHostServices("cloud-documents", {
      documentList,
      imports,
    });
    try {
      expect(getOptionalDocumentListApi()).toBe(documentList);
      expect(getOptionalDocumentImportApi()).toBe(imports);
      expect(() =>
        registerDocumentHostServices("other", { documentList }),
      ).toThrow(DocumentHostConfigurationError);
      expect(() => registerDocumentHostServices("other", { imports })).toThrow(
        DocumentHostConfigurationError,
      );
    } finally {
      dispose();
    }
    expect(getOptionalDocumentListApi()).toBeUndefined();
    expect(getOptionalDocumentImportApi()).toBeUndefined();
  });
  it("owns and disposes document management as a singleton capability", () => {
    expect(getOptionalDocumentManagementApi()).toBeUndefined();
    expect(() => getDocumentManagementApi()).toThrow(
      DocumentProviderUnavailableError,
    );
    const management = {} as DocumentManagementApi;
    const dispose = registerDocumentHostServices("cloud-documents", {
      management,
    });
    try {
      expect(getDocumentManagementApi()).toBe(management);
      expect(() =>
        registerDocumentHostServices("other", { management }),
      ).toThrow(DocumentHostConfigurationError);
    } finally {
      dispose();
    }
    expect(getOptionalDocumentManagementApi()).toBeUndefined();
  });
  it("replaces prior services rather than retaining a disabled package", () => {
    const first = configureDocumentHost({
      catalog: {} as DocumentCatalog,
      documentRefForFile: (uid, docId) => ({
        id: `${uid}/${docId}`,
      }),
    });

    expect(getOptionalDocumentCatalog()).toBeDefined();
    expect(getOptionalDocumentRefForFile("owner", "doc")).toEqual({
      id: "owner/doc",
    });

    const second = configureDocumentHost({});
    expect(getOptionalDocumentCatalog()).toBeUndefined();
    expect(getOptionalDocumentRefForFile("owner", "doc")).toBeUndefined();

    // A stale package disposer cannot erase the newer host configuration.
    first();
    expect(getOptionalDocumentCatalog()).toBeUndefined();
    second();
  });

  it("unregisters only the configuration that installed a service", () => {
    const dispose = configureDocumentHost({
      catalog: {} as DocumentCatalog,
    });
    expect(getOptionalDocumentCatalog()).toBeDefined();

    dispose();
    expect(getOptionalDocumentCatalog()).toBeUndefined();
  });

  it("composes independent package services and disposes them independently", () => {
    const catalog = {} as DocumentCatalog;
    const presence = {} as DocumentPresenceApi;
    const editor = {} as DocumentEditorProvider;
    const disposeCloud = registerDocumentHostServices("cloud-documents", {
      catalog,
      presence,
      editor,
      documentForStorage: () => undefined,
    });
    const disposeFiles = registerDocumentHostServices("file-links", {
      documentRefForFile: (uid, docId) => ({
        id: `sync/${uid}/${docId}`,
      }),
    });

    expect(getOptionalDocumentCatalog()).toBe(catalog);
    expect(getDocumentPresenceApi()).toBe(presence);
    expect(getOptionalDocumentEditorProvider()).toBe(editor);
    expect(getOptionalProviderDocumentApi({} as any)).toBeUndefined();
    expect(getOptionalDocumentRefForFile("owner", "doc")).toEqual({
      id: "sync/owner/doc",
    });

    disposeFiles();
    expect(getOptionalDocumentCatalog()).toBe(catalog);
    expect(getDocumentPresenceApi()).toBe(presence);
    expect(getOptionalDocumentRefForFile("owner", "doc")).toBeUndefined();

    disposeCloud();
    expect(getOptionalDocumentCatalog()).toBeUndefined();
    expect(getOptionalDocumentEditorProvider()).toBeUndefined();
  });

  it("rejects a second owner for a singleton host service", () => {
    const dispose = registerDocumentHostServices("cloud-documents", {
      catalog: {} as DocumentCatalog,
    });

    try {
      expect(() =>
        registerDocumentHostServices("another-catalog-provider", {
          catalog: {} as DocumentCatalog,
        }),
      ).toThrow(DocumentHostConfigurationError);
    } finally {
      dispose();
    }
  });
});
