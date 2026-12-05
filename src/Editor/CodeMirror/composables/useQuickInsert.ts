import type { InsertionInformation } from "@/Pages/composables/useProvidePage";
import {
  EditorState,
  RangeSet,
  StateField,
  Transaction,
  type Extension,
  StateEffect,
} from "@codemirror/state";
import {
  EditorView,
  ViewPlugin,
  type DecorationSet,
  Decoration,
  WidgetType,
  ViewUpdate,
} from "@codemirror/view";
import { DateTime } from "luxon";
import { parseResult } from "./markwhenField";

export class InlineQuickInsertWidget extends WidgetType {
  constructor(readonly timeText: string) {
    super();
  }

  eq(widget: WidgetType): boolean {
    return (
      widget instanceof InlineQuickInsertWidget &&
      this.timeText === widget.timeText
    );
  }

  toDOM(view: EditorView): HTMLElement {
    const container = document.createElement("div");
    container.style.display = "flex";
    container.style.marginLeft = `calc(max(0px, (100% - 768px) / 2))`;
    container.style.padding = `0 2px 0 6px`;
    container.className = "quickInsertContainer";
    container.dataset.toInsert = this.timeText;
    container.style.cursor = "text";
    const button = container.appendChild(document.createElement("button"));
    button.className = "quickInsertButton";
    button.dataset.toInsert = this.timeText;
    const span = button.appendChild(document.createElement("span"));
    span.className = "quickInsertButtonDateRange";
    span.innerText = this.timeText;
    span.dataset.toInsert = this.timeText;
    const colon = button.appendChild(document.createElement("span"));
    colon.innerText = ":";
    colon.dataset.toInsert = this.timeText;
    colon.className = "quickInsertButtonColon";
    const cursor = button.appendChild(document.createElement("span"));
    cursor.style.paddingLeft = "calc(1ch - 2px)";
    cursor.style.height = "100%";
    cursor.className = "quickInsertButtonCursor";
    cursor.dataset.toInsert = this.timeText;
    return container;
  }

  ignoreEvent(event: Event): boolean {
    return event.type !== "click";
  }
}

const tickEffect = StateEffect.define<number>();

export function useTickPlugin(
  directionAndInsertionField: StateField<InsertionInformation>
) {
  return ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      tick: number;
      constructor(view: EditorView) {
        addEventListener("visibilitychange", (event) => {
          if (document.visibilityState === "visible") {
            view.dispatch({
              effects: tickEffect.of(Date.now()),
            });
            t(getInitialTimeout());
          } else {
            clearTimeout(this.tick);
          }
        });

        this.decorations = Decoration.none;
        const getInitialTimeout = () =>
          (60 - (Math.floor(Date.now() / 1000) % 60)) * 1000;

        const t = (timeout: number) => {
          return window.setTimeout(() => {
            view.dispatch({
              effects: tickEffect.of(Date.now()),
            });
            this.tick = t(timeout + 60000);
          }, timeout);
        };

        this.tick = t(getInitialTimeout());
      }
      update(viewUpdate: ViewUpdate) {}
    },
    {
      decorations: (p) => p.decorations,
      eventHandlers: {
        click(event: MouseEvent, view: EditorView) {
          const t = event.target as HTMLElement;
          if (
            [
              "quickInsertContainer",
              "quickInsertButton",
              "quickInsertButtonDateRange",
              "quickInsertButtonColon",
              "quickInsertButtonCursor",
            ].some((c) => t.classList.contains(c))
          ) {
            const { insertionIndex, prefix, suffix } = view.state.field(
              directionAndInsertionField
            );
            const toInsert =
              t.dataset.toInsert!.length > 10
                ? `${prefix}${DateTime.now().toISODate()} ${DateTime.now()
                    .toFormat("h:mma")
                    .toLowerCase()}: ${suffix}`
                : `${prefix}${t.dataset.toInsert}: ${suffix}`;
            view.dispatch({
              changes: {
                insert: toInsert,
                from: insertionIndex,
              },
              selection: {
                anchor: insertionIndex + toInsert.length - suffix.length,
              },
            });
          }
        },
      },
    }
  ).extension;
}

const quickCreateWidget = (timeText: string, direction: "up" | "down") =>
  Decoration.widget({
    widget: new InlineQuickInsertWidget(timeText),
    side: direction === "up" ? -1 : 1,
    block: true,
  });

export const useQuickInsert = (
  directionAndInsertionField: StateField<InsertionInformation>
): Extension => {
  const decorate = (state: EditorState) => {
    const n = DateTime.now();
    const { insertionIndex, direction } = state.field(
      directionAndInsertionField
    );
    return RangeSet.of([
      quickCreateWidget(n.toISODate()!, direction).range(insertionIndex),
      quickCreateWidget(
        `${n.toISODate()!} ${n.toFormat("h:mma").toLowerCase()}`,
        direction
      ).range(insertionIndex),
    ]);
  };

  const widgetsField = StateField.define<DecorationSet>({
    create(state: EditorState) {
      return decorate(state);
    },
    update(insertWidgets: DecorationSet, transaction: Transaction) {
      for (const effect of transaction.effects) {
        if (effect.is(tickEffect) || effect.is(parseResult)) {
          return decorate(transaction.state);
        }
      }
      return insertWidgets.map(transaction.changes);
    },
    provide(field: StateField<DecorationSet>) {
      return [
        EditorView.decorations.from(field),
        useTickPlugin(directionAndInsertionField),
      ];
    },
  });

  return [widgetsField];
};
