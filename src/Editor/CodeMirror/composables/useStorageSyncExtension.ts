import type { Storager, StorageEdit } from "@/Storage/Storager";
import {
  attachLocalStoragerDocumentSession,
  observeLocalStoragerDocumentUpdate,
  recordLocalStoragerDocumentSave,
} from "@/Documents/localStoragerDocumentApi";
import { Annotation, type ChangeSet } from "@codemirror/state";
import {
  EditorView,
  type PluginValue,
  ViewPlugin,
  ViewUpdate,
} from "@codemirror/view";

interface StorageAnnotation {
  clientId: string;
  fromStorage: boolean;
  persisted: boolean;
}

// Marks transactions that originated from the storage bus so we can avoid
// rebroadcasting and needless saves.
export const storageEditAnnotation = Annotation.define<StorageAnnotation>();

const randomId = () => Math.random().toString(36).slice(2, 8);

export const useStorageSyncExtension = (storage: Storager) => {
  const clientId = `storage-${randomId()}`;

  const plugin = ViewPlugin.fromClass(
    class implements PluginValue {
      unsubscribe?: () => void;
      releaseDocumentSession?: () => void;

      constructor(private view: EditorView) {
        this.releaseDocumentSession = attachLocalStoragerDocumentSession(
          storage,
          view,
        );
        this.unsubscribe = storage.subscribeToEdits((edit: StorageEdit) => {
          if (edit.clientId === clientId) {
            return;
          }

          this.view.dispatch({
            changes: edit.changes,
            annotations: [
              storageEditAnnotation.of({
                clientId: edit.clientId,
                fromStorage: true,
                persisted: edit.persisted ?? true,
              }),
            ],
          });

          if (edit.persisted ?? true) {
            storage.setSavedText(this.view.state.doc.toString());
            storage.editState = "saved";
            recordLocalStoragerDocumentSave(storage);
          }
        });
      }

      update(update: ViewUpdate) {
        observeLocalStoragerDocumentUpdate(storage, this.view, update);
        for (const tr of update.transactions) {
          const origin = tr.annotation(storageEditAnnotation);
          const fromStorage = origin?.fromStorage ?? false;
          const persisted = origin?.persisted ?? false;

          if (tr.docChanged && !fromStorage) {
            storage.localEdit({
              changes: tr.changes as ChangeSet,
              clientId,
              persisted,
            });
          }

          if (persisted) {
            storage.setSavedText(update.state.doc.toString());
            storage.editState = "saved";
          }
        }
      }

      destroy() {
        this.unsubscribe?.();
        this.releaseDocumentSession?.();
      }
    }
  );

  return plugin.extension;
};
