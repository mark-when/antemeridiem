import type { FileType, StorageType, Storager } from "@/Storage/storage";
import type { DocumentRef } from "@/Documents/documentApi";
import type { Panel } from "@/Panels/panelStore";

export type SomePage = Page | PendingPage;

let pageId = 0;
export class Page {
  storage: Storager;
  id: number;
  documentRef?: DocumentRef;
  panelConfiguration?: Panel[];

  constructor(
    storage: Storager,
    id?: number,
    options?: { documentRef?: DocumentRef },
  ) {
    this.storage = storage;
    this.documentRef = options?.documentRef;
    this.id = typeof id !== "undefined" ? id : pageId++;
    pageId = Math.max(pageId, this.id + 1);
  }
}
export type Result<T> =
  | {
      ok: T;
      error?: undefined;
    }
  | { ok?: undefined; error: any };
export type Loader = () =>
  Result<Storager | undefined> | Promise<Result<Storager | undefined>>;
export class PendingPage {
  id: number;
  storage?: {
    type: StorageType;
    loader: Loader;
    fileType?: FileType;
  };
  name: string;
  error?: { status: number; message?: string };
  documentRef?: DocumentRef;
  panelConfiguration?: Panel[];

  constructor(
    name: string,
    storage?: {
      type: StorageType;
      loader: Loader;
      fileType?: FileType;
    },
    id?: number,
    options?: { documentRef?: DocumentRef },
  ) {
    this.name = name;
    this.storage = storage;
    this.documentRef = options?.documentRef;
    this.id = typeof id !== "undefined" ? id : pageId++;
    pageId = Math.max(pageId, this.id + 1);
  }

  setStorage(storage: { type: StorageType; loader: Loader }) {
    this.storage = storage;
  }
}
