import type { ManagedDocument } from "./documentManagementApi";

/** Trusted account-list capability; account selection stays with the host. */
export interface DocumentListApi {
  subscribe(
    account: { uid: string; username: string },
    listener: (documents: ManagedDocument[]) => void,
    onError: (error: unknown) => void,
  ): () => void;
}
