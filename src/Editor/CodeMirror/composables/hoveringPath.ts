import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { StateEffect, StateField } from "@codemirror/state";

export const hoveringPathEffect = StateEffect.define<EventPath | undefined>();
export const hoveringPathField = StateField.define<EventPath | undefined>({
  create(state) {
    return undefined;
  },
  update(paths, transaction) {
    let newPaths = paths;
    for (const effect of transaction.effects) {
      if (effect.is(hoveringPathEffect)) {
        newPaths = effect.value;
      }
    }
    return newPaths;
  },
});