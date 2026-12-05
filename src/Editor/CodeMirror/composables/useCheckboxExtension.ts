import {
  ViewPlugin,
  Decoration,
  ViewUpdate,
  type PluginValue,
} from "@codemirror/view";
import { CheckboxWidget } from "../utilities/CheckboxWidget";
import { RangeType, type Range } from "@markwhen/parser";
import { parseResult } from "./markwhenField";

class CheckboxPlugin implements PluginValue {
  widgetRanges: Range[] = [];

  update(viewUpdate: ViewUpdate) {
    if (viewUpdate.docChanged) {
      this.widgetRanges = this.widgetRanges.map((range) => ({
        ...range,
        from: viewUpdate.changes.mapPos(range.from),
        to: viewUpdate.changes.mapPos(range.to),
      }));
    } else {
      for (const tr of viewUpdate.transactions) {
        for (const effect of tr.effects) {
          if (effect.is(parseResult)) {
            this.widgetRanges = effect.value.ranges.filter(
              (r) => r.type === RangeType.CheckboxItemIndicator
            );
          }
        }
      }
    }
  }
}

export const useCheckboxExtension = () => {
  const checkboxExtension = ViewPlugin.fromClass(CheckboxPlugin, {
    decorations(p) {
      const widgetRanges = p.widgetRanges
        .map((r) => {
          const widget = Decoration.widget({
            widget: new CheckboxWidget(!!r.content),
            side: 0,
            block: false,
          });
          return widget.range(r.to);
        })
        .sort((a, b) => a.from - b.from);
      return Decoration.set(widgetRanges);
    },
    eventHandlers: {
      change(this, e, view) {
        let target = e.target as HTMLInputElement;
        if (
          target.parentElement?.classList.contains("cm-checkboxWidgetWrapper")
        ) {
          const checkmarkIndex = view.posAtDOM(target);
          const associatedCheckmarkRange = this.widgetRanges.find(
            (r) => r.to === checkmarkIndex
          );
          if (!associatedCheckmarkRange) {
            return false;
          }
          const { from, to } = associatedCheckmarkRange;
          const checked = target.checked;
          view.dispatch({
            changes: {
              insert: view.state.sliceDoc(from, to).includes("-")
                ? `- [${checked ? "x" : " "}]`
                : `[${checked ? "x" : " "}]`,
              from,
              to,
            },
          });
        }
        return false;
      },
    },
  });

  return checkboxExtension;
};
