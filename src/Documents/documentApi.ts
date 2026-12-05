/**
 * The implementation-independent contract for editing a Meridiem document.
 *
 * Text edit offsets are zero-based and refer to the requested base revision.
 * Multiple edits must be ordered, non-overlapping ranges in that base text.
 */
export type DocumentRef = { id: string };
export type DocumentTypeId = string;

/**
 * Identifies the host-recognized source of a document mutation. Public
 * extension and external-client facades must stamp this from the caller's
 * granted identity rather than trusting an arbitrary caller-supplied ID.
 */
export type DocumentOrigin =
  | { kind: "editor" }
  | { kind: "extension"; extensionId: string }
  | { kind: "external"; appId: string };

export interface DocumentSnapshot {
  ref: DocumentRef;
  revision: string;
  text: string;
  type: DocumentTypeId;
}

export interface TextEdit {
  from: number;
  to: number;
  insert: string;
}

export interface DocumentChangeCause {
  origin: DocumentOrigin;
  transactionId: string;
}

export interface DocumentEditChange {
  kind: "edits";
  ref: DocumentRef;
  previousRevision: string;
  revision: string;
  edits: readonly TextEdit[];
  origin: DocumentOrigin;
  transactionId: string;
}

/**
 * An OT update that cannot be represented as edits against this session's
 * current text (for example, a remote batch rebased over local changes).
 * Consumers must reread `snapshot` rather than treating it as an empty edit.
 */
export interface DocumentResyncChange {
  kind: "resync";
  ref: DocumentRef;
  previousRevision: string;
  revision: string;
  snapshot: DocumentSnapshot;
  causes: readonly DocumentChangeCause[];
}

export type DocumentChange = DocumentEditChange | DocumentResyncChange;

export interface DocumentConflict {
  status: "conflict";
  current: DocumentSnapshot;
}

export interface DocumentApplied {
  status: "applied";
  revision: string;
  transactionId: string;
}

export type ApplyEditsResult = DocumentApplied | DocumentConflict;

export interface DocumentApi {
  read(ref: DocumentRef): Promise<DocumentSnapshot>;
  applyEdits(request: {
    ref: DocumentRef;
    baseRevision: string;
    edits: readonly TextEdit[];
    origin: DocumentOrigin;
    /**
     * An optional caller correlation ID. The host creates one when omitted
     * and emits the effective value on the resulting DocumentChange.
     */
    transactionId?: string;
  }): Promise<ApplyEditsResult>;
  subscribe(
    ref: DocumentRef,
    listener: (change: DocumentChange) => void,
  ): () => void;
}

/**
 * Extension callbacks are observational: a faulty listener must not change
 * the result of an already-committed document write or block other listeners.
 */
export const notifyDocumentListeners = <T>(
  listeners: Iterable<(change: T) => void>,
  change: T,
) => {
  for (const listener of listeners) {
    try {
      listener(change);
    } catch (error) {
      // The extension host will eventually route this to its extension
      // console. Keep the adapter boundary safe until that service exists.
      console.error("Document change listener failed", error);
    }
  }
};

let generatedTransactionSequence = 0;

/** Creates an opaque host transaction ID for document-event correlation. */
export const createDocumentTransactionId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  generatedTransactionSequence += 1;
  return `document:${Date.now().toString(36)}:${generatedTransactionSequence}`;
};

export const applyTextEdits = (
  text: string,
  edits: readonly TextEdit[],
): string => {
  let previousEnd = 0;

  for (const { from, to } of edits) {
    if (
      !Number.isInteger(from) ||
      !Number.isInteger(to) ||
      from < previousEnd ||
      from > to ||
      to > text.length
    ) {
      throw new Error(
        "Text edits must be ordered, non-overlapping base ranges",
      );
    }
    previousEnd = to;
  }

  return edits.reduceRight(
    (nextText, { from, to, insert }) =>
      `${nextText.slice(0, from)}${insert}${nextText.slice(to)}`,
    text,
  );
};
