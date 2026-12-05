/** Internal trusted-provider contract; account identity and UI policy stay in the host. */
export interface ManagedDocument {
  path: string;
  name: string;
  docId?: string;
  metadata: { timeCreated: string; updated: string };
}

export interface DocumentManagementApi {
  create(input: {
    text?: string;
    name?: string;
    wait?: boolean;
  }): Promise<{ path: string; docId?: string } | undefined>;
  rename(input: { fromName: string; toName: string }): Promise<void>;
  delete(name: string): Promise<void>;
  /** Undefined leaves the cached list intact when the service declines a refresh. */
  list(): Promise<ManagedDocument[] | undefined>;
}

export class DocumentManagementError extends Error {
  constructor(
    readonly status: number,
    fallback: string,
    readonly serverMessage?: string,
  ) {
    super(serverMessage || fallback);
    this.name = "DocumentManagementError";
  }
}
