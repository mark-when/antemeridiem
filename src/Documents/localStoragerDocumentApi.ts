import {
  DraftStorage,
  FileHandleStorage,
  FileStorage,
  NativeFileStorage,
  type Storager,
} from "@/Storage/Storager";
import { ChangeSet } from "@codemirror/state";
import { type EditorView, type ViewUpdate } from "@codemirror/view";
import { storageKey } from "@/Storage/storageKey";
import {
  applyTextEdits,
  createDocumentTransactionId,
  notifyDocumentListeners,
  type ApplyEditsResult,
  type DocumentApi,
  type DocumentChange,
  type DocumentOrigin,
  type DocumentRef,
  type DocumentSnapshot,
  type TextEdit,
} from "./documentApi";

type LocalStorager =
  | DraftStorage
  | FileStorage
  | FileHandleStorage
  | NativeFileStorage;

const isLocalStorager = (storage: Storager): storage is LocalStorager =>
  storage instanceof DraftStorage ||
  storage instanceof FileStorage ||
  storage instanceof FileHandleStorage ||
  storage instanceof NativeFileStorage;

const documents = new WeakMap<LocalStorager, LocalStoragerDocumentApi>();
const coordinators = new WeakMap<LocalStorager, LocalDocumentCoordinator>();

/**
 * Keeps a local document's live CodeMirror text and its durable storage writes
 * in one place. Without this boundary, an extension can write `savedString`
 * while an editor still holds newer, unsaved text that later autosave replaces.
 */
class LocalDocumentCoordinator {
  private readonly sessions = new Set<EditorView>();
  private primary?: EditorView;
  private text: string;
  private revision = 0;
  private writeTail: Promise<void> = Promise.resolve();

  constructor(private readonly storage: LocalStorager) {
    this.text = storage.savedString;
  }

  attach(view: EditorView) {
    this.sessions.add(view);
    this.primary ??= view;
    this.observeText(view.state.doc.toString());

    return () => {
      this.sessions.delete(view);
      if (this.primary === view) {
        this.primary = this.sessions.values().next().value;
        this.observeText(
          this.primary?.state.doc.toString() ?? this.storage.savedString,
        );
      }
    };
  }

  observeUpdate(view: EditorView, update: ViewUpdate) {
    if (!update.docChanged) {
      return;
    }
    this.primary = view;
    this.observeText(view.state.doc.toString());
  }

  snapshot(ref: DocumentRef): DocumentSnapshot {
    const text = this.textForInitialEditor();
    this.observeText(text);
    return {
      ref,
      revision: `local:${this.revision}`,
      text,
      type: this.storage.fileType,
    };
  }

  /**
   * A second editor must begin with the live document, not the last durable
   * save. Otherwise its ChangeSets are based on stale text and cannot be
   * applied by the first editor.
   */
  textForInitialEditor() {
    return this.primary?.state.doc.toString() ?? this.storage.savedString;
  }

  dispatchEdits(edits: readonly TextEdit[]) {
    if (!this.primary) {
      return false;
    }
    const changes = ChangeSet.of([...edits], this.primary.state.doc.length);
    this.primary.dispatch({ changes });
    return true;
  }

  /** Prefer the current editor text over a possibly stale autosave callback. */
  textForSave(fallback: string) {
    return this.primary?.state.doc.toString() ?? fallback;
  }

  observeStoredText() {
    if (!this.primary) {
      this.observeText(this.storage.savedString);
    }
  }

  exclusively<T>(work: () => Promise<T>) {
    const next = this.writeTail.then(work, work);
    this.writeTail = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private observeText(text: string) {
    if (text !== this.text) {
      this.text = text;
      this.revision += 1;
    }
  }
}

const coordinatorFor = (storage: LocalStorager) => {
  let coordinator = coordinators.get(storage);
  if (!coordinator) {
    coordinator = new LocalDocumentCoordinator(storage);
    coordinators.set(storage, coordinator);
  }
  return coordinator;
};

/**
 * Adapts the current local Storager implementations without changing their
 * persistence or CodeMirror synchronization behavior. Cloud storage is kept
 * out of this first contract slice deliberately.
 */
export class LocalStoragerDocumentApi implements DocumentApi {
  readonly ref: DocumentRef;
  private readonly listeners = new Set<(change: DocumentChange) => void>();
  private lastSnapshot: DocumentSnapshot;
  private pendingApply?: { text: string };

  constructor(private readonly storage: LocalStorager) {
    this.ref = { id: `local:${storageKey(storage)}` };
    this.lastSnapshot = this.snapshot();
    storage.subscribeToSaves(() => this.handleStorageSave());
  }

  async read(ref: DocumentRef): Promise<DocumentSnapshot> {
    this.assertRef(ref);
    return this.snapshot();
  }

  applyEdits({
    ref,
    baseRevision,
    edits,
    origin,
    transactionId = createDocumentTransactionId(),
  }: {
    ref: DocumentRef;
    baseRevision: string;
    edits: readonly TextEdit[];
    origin: DocumentOrigin;
    transactionId?: string;
  }): Promise<ApplyEditsResult> {
    this.assertRef(ref);
    return coordinatorFor(this.storage).exclusively(async () => {
      const current = this.snapshot();
      const previousPublished = this.lastSnapshot;
      if (baseRevision !== current.revision) {
        return { status: "conflict", current };
      }

      const nextText = applyTextEdits(current.text, edits);
      const pendingApply = { text: nextText };
      this.pendingApply = pendingApply;
      let next: DocumentSnapshot;
      try {
        coordinatorFor(this.storage).dispatchEdits(edits);
        await this.storage.save(nextText);
        coordinatorFor(this.storage).observeStoredText();
        this.handleStorageSave();
        next = this.snapshot();
        this.lastSnapshot = next;
      } finally {
        if (this.pendingApply === pendingApply) {
          this.pendingApply = undefined;
        }
      }

      if (this.storage.savedString !== nextText) {
        throw new Error(
          "Local storage did not persist the requested document edit",
        );
      }

      // User changes can be live but not yet durable when an extension write
      // begins. Subscribers have not seen a change for that intermediate
      // revision, so publish one resync from their last known snapshot rather
      // than an edit delta that starts at an unseen revision.
      if (
        previousPublished.revision !== current.revision ||
        next.text !== nextText
      ) {
        this.emit({
          kind: "resync",
          ref: this.ref,
          previousRevision: previousPublished.revision,
          revision: next.revision,
          snapshot: next,
          causes: [
            {
              origin: { kind: "editor" },
              transactionId: createDocumentTransactionId(),
            },
            { origin, transactionId },
          ],
        });
        return { status: "applied", revision: next.revision, transactionId };
      }

      this.emit({
        kind: "edits",
        ref: this.ref,
        previousRevision: current.revision,
        revision: next.revision,
        edits,
        origin,
        transactionId,
      });

      return { status: "applied", revision: next.revision, transactionId };
    });
  }

  subscribe(ref: DocumentRef, listener: (change: DocumentChange) => void) {
    this.assertRef(ref);
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Queues an editor save with extension writes and drops stale save text. */
  saveText(text: string) {
    return coordinatorFor(this.storage).exclusively(async () => {
      await this.storage.save(coordinatorFor(this.storage).textForSave(text));
      coordinatorFor(this.storage).observeStoredText();
      this.handleStorageSave();
    });
  }

  /** Records a persisted storage-bus edit after the live view has applied it. */
  recordStorageSave() {
    this.handleStorageSave();
  }

  private snapshot(): DocumentSnapshot {
    return coordinatorFor(this.storage).snapshot(this.ref);
  }

  private handleStorageSave() {
    const previous = this.lastSnapshot;
    const next = this.snapshot();
    this.lastSnapshot = next;

    if (previous.text === next.text || this.pendingApply) {
      return;
    }

    this.emit({
      kind: "edits",
      ref: this.ref,
      previousRevision: previous.revision,
      revision: next.revision,
      edits: [{ from: 0, to: previous.text.length, insert: next.text }],
      origin: { kind: "editor" },
      transactionId: createDocumentTransactionId(),
    });
  }

  private emit(change: DocumentChange) {
    notifyDocumentListeners(this.listeners, change);
  }

  private assertRef(ref: DocumentRef) {
    if (ref.id !== this.ref.id) {
      throw new Error(`Unknown local document: ${ref.id}`);
    }
  }
}

export const getLocalStoragerDocumentApi = (storage: Storager) => {
  if (!isLocalStorager(storage)) {
    return undefined;
  }

  const existing = documents.get(storage);
  if (existing) {
    return existing;
  }

  const document = new LocalStoragerDocumentApi(storage);
  documents.set(storage, document);
  return document;
};

/** Returns the current local editor text when a document already has a pane. */
export const getLocalStoragerLiveText = (storage: Storager) => {
  if (!isLocalStorager(storage)) {
    return undefined;
  }
  return coordinatorFor(storage).textForInitialEditor();
};

/** Connects a local editor's live state to its document API coordinator. */
export const attachLocalStoragerDocumentSession = (
  storage: Storager,
  view: EditorView,
) => {
  if (!isLocalStorager(storage)) {
    return undefined;
  }
  getLocalStoragerDocumentApi(storage);
  return coordinatorFor(storage).attach(view);
};

export const observeLocalStoragerDocumentUpdate = (
  storage: Storager,
  view: EditorView,
  update: ViewUpdate,
) => {
  if (isLocalStorager(storage)) {
    coordinatorFor(storage).observeUpdate(view, update);
  }
};

/** Call after a persisted storage edit has been dispatched into a local view. */
export const recordLocalStoragerDocumentSave = (storage: Storager) => {
  getLocalStoragerDocumentApi(storage)?.recordStorageSave();
};
