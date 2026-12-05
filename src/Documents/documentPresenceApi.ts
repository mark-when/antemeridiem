import type { DocumentRef } from "./documentApi";

/**
 * Host contract for ephemeral collaboration presence. Presence is advisory:
 * it never participates in document writes, revisions, or recovery. The
 * document reference is an opaque identity issued by the host; providers map
 * it to their own presence route internally.
 */
export type DocumentPresenceParticipant = {
  id: string;
  name: string;
  color: string;
  userId?: string;
  revision: number;
  lastActiveAt?: number;
  selection?: {
    main: number;
    ranges: Array<{ anchor: number; head: number }>;
  };
};

export interface DocumentPresenceApi {
  publish(
    ref: DocumentRef,
    participant: DocumentPresenceParticipant,
  ): Promise<void>;
  subscribe(
    ref: DocumentRef,
    listener: (
      participants: Record<string, DocumentPresenceParticipant>,
    ) => void,
  ): () => void;
  /** Returns a cleanup function for the connectivity observer. */
  removeOnDisconnect(ref: DocumentRef, participantId: string): () => void;
  remove(ref: DocumentRef, participantId: string): Promise<void>;
}
