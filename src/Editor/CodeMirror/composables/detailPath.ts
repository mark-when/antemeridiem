import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { StateEffect, StateField } from "@codemirror/state";

export const detailPathEffect = StateEffect.define<EventPath | undefined>();
export const detailPathField = StateField.define<EventPath | undefined>({
  create(state) {
    return undefined;
  },
  update(path, transaction) {
    let newPath = path;
    for (const effect of transaction.effects) {
      if (effect.is(detailPathEffect)) {
        newPath = effect.value;
      }
    }
    return newPath;
  },
});
