import {
  EditorState,
  Range,
  RangeSet,
  RangeSetBuilder,
  StateField,
  Transaction,
} from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  WidgetType,
} from "@codemirror/view";
import { getter, type EventMap } from "./useNodeRanges";
import { isEvent, iter, type Timeline } from "@markwhen/parser";
import { getNode } from "@/Views/ViewOrchestrator/useEventFinder";
import { parseResult, markwhenField } from "./markwhenField";
import { foldEffect, foldState, unfoldEffect } from "@codemirror/language";
import { hoveringPathEffect } from "./hoveringPath";

const eventStartLineMark = Decoration.line({ class: "cm-event-start-line" });
const eventEndLineMark = Decoration.line({ class: "cm-event-end-line" });
const eventLineMark = Decoration.line({ class: "cm-event-line" });
const activeLineMark = Decoration.line({ class: "cm-event-active" });

export class SeparatorWidget extends WidgetType {
  constructor(
    readonly height: number,
    readonly top: boolean
  ) {
    super();
  }
  eq(widget: WidgetType): boolean {
    return (
      widget instanceof SeparatorWidget &&
      widget.height === this.height &&
      widget.top === this.top
    );
  }
  toDOM(view: EditorView): HTMLElement {
    const div = document.createElement("div");
    div.classList.add(
      "cm-event-spacer",
      this.top ? "cm-event-spacer-top" : "cm-event-spacer-bottom"
    );
    return div;
  }
  get estimatedHeight(): number {
    return this.height;
  }
}

function separatorWidget(top: boolean) {
  return new SeparatorWidget(8, top);
}

export function useEventLines(nodeRanges: StateField<EventMap>) {
  function getSpacers(state: EditorState, timeline: Timeline) {
    const widgets: Range<Decoration>[] = [];
    for (const { eventy } of iter(timeline.events, [])) {
      if (!eventy) {
        continue;
      }
      let index: number | undefined;
      let endIndex: number | undefined;
      if (isEvent(eventy)) {
        index = eventy.textRanges.whole.from;
        endIndex = eventy.textRanges.whole.to;
      }
      if (index) {
        widgets.push(
          Decoration.widget({
            widget: separatorWidget(true),
            block: true,
          }).range(index)
        );
      }
    }
    return widgets;
  }

  const startAndEndSeparators = StateField.define<Range<Decoration>[]>({
    create(state: EditorState) {
      return getSpacers(state, state.field(markwhenField));
    },
    update(value: Range<Decoration>[], tr: Transaction) {
      for (const effect of tr.effects) {
        if (effect.is(parseResult)) {
          return getSpacers(tr.state, effect.value);
        }
      }
      try {
        const mapPos = (v: { from: number; to: number }) => ({
          from: tr.changes.mapPos(Math.min(v.from, tr.state.doc.length - 2)),
          to: tr.changes.mapPos(Math.min(v.to, tr.state.doc.length - 2)),
        });
        if (tr.docChanged) {
          return value.map((range) => {
            return {
              ...mapPos(range),
              value: range.value,
            };
          });
        }
      } catch {}
      return value;
    },
  });

  const separators = StateField.define<DecorationSet>({
    create(state: EditorState) {
      return Decoration.set(state.field(startAndEndSeparators));
    },
    update(value, tr) {
      return Decoration.set(tr.state.field(startAndEndSeparators));
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  function lineDecos(view: EditorView) {
    let builder = new RangeSetBuilder<Decoration>();
    // let ranges = [] as Range<Decoration>[];
    for (let i = 1; i <= view.state.doc.lines; i++) {
      const line = view.state.doc.line(i);
      const eventPath = getter(line.from, view.state.field(nodeRanges));
      const eventy = getNode(eventPath, view.state.field(markwhenField).events);
      if (eventy) {
        if (isEvent(eventy) && line.from < eventy.textRanges.whole.to) {
          // ranges.push(eventLineMark.range(line.from, line.from));
          builder.add(line.from, line.from, eventLineMark);
          const { from: eventFrom, to: eventTo } = eventy.textRanges.whole;
          if (eventFrom >= line.from && line.to >= eventFrom) {
            // ranges.push(eventStartLineMark.range(line.from, line.from));
            builder.add(line.from, line.from, eventStartLineMark);
          }
          if (line.to >= eventTo - 1) {
            builder.add(line.from, line.from, eventEndLineMark);
          }
          if (
            view.state.selection.ranges.some((r) => {
              return r.from >= eventFrom && r.from <= eventTo - 1;
            })
          ) {
            builder.add(line.from, line.from, activeLineMark);
          }
          view.state
            .field(foldState)
            .between(line.from, line.to, (from, to, deco) => {
              const eventPath = getter(to, view.state.field(nodeRanges));
              const eventy = getNode(
                eventPath,
                view.state.field(markwhenField).events
              );
              if (eventy && to >= eventy.textRanges.whole.to - 1) {
                builder.add(line.from, line.from, eventEndLineMark);
              }
            });
        }
      }
    }
    return builder.finish();
  }

  const eventLines = ViewPlugin.fromClass(
    class {
      decorations: RangeSet<Decoration>;

      constructor(view: EditorView) {
        this.decorations = lineDecos(view);
      }

      update(update: ViewUpdate) {
        for (const tr of update.transactions) {
          for (const effect of tr.effects) {
            if (
              effect.is(parseResult) ||
              effect.is(foldEffect) ||
              effect.is(unfoldEffect) ||
              effect.is(hoveringPathEffect)
            ) {
              this.decorations = lineDecos(update.view);
              return;
            }
          }
        }
        if (update.docChanged) {
          this.decorations = this.decorations.map(update.changes);
        }
      }
    },
    {
      decorations: (v) => v.decorations,
    }
  );

  return [eventLines, startAndEndSeparators, separators];
}
let j = 0;
let i = 0;
