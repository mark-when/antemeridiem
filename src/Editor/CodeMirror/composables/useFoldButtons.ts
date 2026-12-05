import {
  StateEffect,
  StateField,
  type EditorState,
  type Transaction,
} from "@codemirror/state";

export const showFoldButtons = StateEffect.define<boolean>();
export const showingFoldButtons = StateField.define<boolean>({
  create: (state: EditorState) => {
    return false;
  },
  update: (value: boolean, transaction: Transaction) => {
    for (let effect of transaction.effects) {
      if (effect.is(showFoldButtons)) {
        return effect.value;
      }
    }
    return value;
  },
});
