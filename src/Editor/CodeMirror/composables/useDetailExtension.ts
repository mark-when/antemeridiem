import {
  ViewPlugin,
  type DecorationSet,
  type EditorView,
  Decoration,
  type ViewUpdate,
} from "@codemirror/view";
import { RangeSetBuilder } from "@codemirror/state";
import { rangeInTextWithOffset } from "@/EditorOrchestrator/usePageAdjustedRanges";
import type { EventFinder } from "@/Views/ViewOrchestrator/useEventFinder";
import { detailPathField } from "./detailPath";
const detailEventMark = Decoration.line({ class: "cm-event-detail" });

export const useDetailExtension = (
  eventFinder: EventFinder
) => {
  const detailExtension = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = Decoration.set([]);
      }
      update(viewUpdate: ViewUpdate) {
        if (viewUpdate.docChanged) {
          this.decorations = this.decorations.map(viewUpdate.changes);
          return;
        }
        const detailEventPath = viewUpdate.view.state.field(detailPathField);
        if (!detailEventPath) {
          this.decorations = Decoration.set([]);
        } else {
          const range = rangeInTextWithOffset(detailEventPath, eventFinder);
          if (range.value) {
            const builder = new RangeSetBuilder<Decoration>();
            for (const { from, to } of viewUpdate.view.visibleRanges) {
              let pos = from;
              while (pos <= to) {
                const line = viewUpdate.view.lineBlockAt(pos);
                if (
                  line.from >= range.value.from &&
                  line.to <= range.value.to
                ) {
                  builder.add(line.from, line.from, detailEventMark);
                }
                pos = line.to + 1;
              }
            }
            this.decorations = builder.finish();
          }
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );

  return detailExtension;
};
