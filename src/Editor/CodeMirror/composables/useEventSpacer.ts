import { Range, EditorState, StateField, Transaction } from "@codemirror/state";
import {
  type DecorationSet,
  EditorView,
  WidgetType,
  Decoration,
} from "@codemirror/view";
import { isEvent, iter, type Event, type Timeline } from "@markwhen/parser";
import { parseResult } from "./markwhenField";

export class SeparatorWidget extends WidgetType {
  constructor(
    readonly height: number,
    readonly top: boolean
  ) {
    super();
  }
  eq(widget: WidgetType): boolean {
    return widget instanceof SeparatorWidget;
  }
  toDOM(view: EditorView): HTMLElement {
    const div = document.createElement("div");
    div.className = "cm-eventSpacer flex flex-col";
    div.style.height = `${this.height}px`;
    const top = div.appendChild(document.createElement("div"));
    const bottom = div.appendChild(document.createElement("div"));
    top.classList.add("rounded-b-full", "bg-zinc-600/50");
    top.style.height = "2px";
    top.style.marginRight = "calc(max(0px, (100% - 768px) / 2) + 1rem)";
    top.style.marginLeft = "calc(max(0px, (100% - 768px) / 2))";
    bottom.classList.add("rounded-t-full", "bg-zinc-600/50", "mt-auto");
    bottom.style.marginRight = "calc(max(0px, (100% - 768px) / 2) + 1rem)";
    bottom.style.marginLeft = "calc(max(0px, (100% - 768px) / 2))";
    bottom.style.height = "2px";
    return div;
  }
  get estimatedHeight(): number {
    return this.height;
  }
}
const separatorWidget = (top: boolean) => new SeparatorWidget(10, top);

export const useEventSpacer = (mw: StateField<Timeline>) => {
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
      if (endIndex) {
        widgets.push(
          Decoration.widget({
            widget: separatorWidget(false),
            block: true,
          }).range(endIndex)
        );
      }
    }
    return Decoration.set(widgets);
  }

  const eventSpacers = StateField.define<DecorationSet>({
    create(state: EditorState) {
      return getSpacers(state, state.field(mw));
    },
    update(value: DecorationSet, tr: Transaction) {
      for (const effect of tr.effects) {
        if (effect.is(parseResult)) {
          return getSpacers(tr.state, effect.value);
        }
      }
      return value.map(tr.changes);
    },
    provide: (f) => EditorView.decorations.from(f),
  });

  return eventSpacers;
};
