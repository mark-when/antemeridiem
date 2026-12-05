import { rgbStringToHex } from "@/utilities/colorUtils";
import {
  ViewPlugin,
  Decoration,
  EditorView,
  type PluginValue,
  ViewUpdate,
} from "@codemirror/view";
import { ColorPickerWidget } from "../utilities/ColorPickerWidget";
import type { Range, Timeline } from "@markwhen/parser";
import { parseResult } from "./markwhenField";
import { set } from "../utilities/header";
import {
  colorMapAndRangesFromMarkwhen,
  type ColorMap,
} from "@/Pages/composables/useColors";
import { markwhenField } from "./markwhenField";

export const useColorPickerExtension = () => {
  const doneChoosingColor = (e: MouseEvent | TouchEvent) => {
    // codeMirrorStore.setChoosingColor(false);
    document.removeEventListener("mousedown", doneChoosingColor);
    document.removeEventListener("touchstart", doneChoosingColor);
  };

  const setColorForTag = (
    editorView: EditorView,
    tag: string,
    color: string
  ) => {
    const { header } = editorView.state.field(markwhenField);
    let key = `)${tag}`;
    if (typeof header !== "undefined") {
      const inHeaderDef = key;
      const inHeader = header[inHeaderDef];
      if (!!inHeader && typeof inHeader === "object") {
        key += ".color";
      }
    }
    const changes = set(editorView.state.sliceDoc(0), key, color);
    editorView.dispatch({ changes });
  };

  const colorPickerExtension = ViewPlugin.fromClass(
    class ColorPickerPlugin implements PluginValue {
      ranges: Range[] = [];
      colorIndex = 0;
      colorMap: ColorMap = {};

      constructor(editorView: EditorView) {
        const mw = editorView.state.field(markwhenField);
        this.setRangesFromMarkwhen(mw);
      }

      setRangesFromMarkwhen(mw: Timeline) {
        this.colorIndex = 0;
        const [unused, ranges, _] = colorMapAndRangesFromMarkwhen(
          mw,
          this.colorIndex
        );
        this.ranges = ranges;
      }

      update(viewUpdate: ViewUpdate): void {
        if (viewUpdate.docChanged) {
          this.ranges = this.ranges.map((range) => ({
            ...range,
            from: viewUpdate.changes.mapPos(range.from),
            to: viewUpdate.changes.mapPos(range.to),
          }));
        } else {
          for (const tr of viewUpdate.transactions) {
            for (const effect of tr.effects) {
              if (effect.is(parseResult)) {
                this.setRangesFromMarkwhen(effect.value);
              }
            }
          }
        }
      }
    },
    {
      decorations(p) {
        const ranges = p.ranges
          .map((r) => {
            const asHex = rgbStringToHex(r.content.color);
            const widget = Decoration.widget({
              widget: new ColorPickerWidget(asHex, r.content.tag),
              side: 0,
              block: false,
            });
            return widget.range(r.from);
          })
          .sort((a, b) => a.from - b.from);
        return Decoration.set(ranges);
      },
      eventHandlers: {
        click(e, view) {
          let target = e.target as HTMLInputElement;
          if (
            !target.parentElement?.classList.contains("cm-colorPickerWrapper")
          ) {
            return;
          }
          // codeMirrorStore.setChoosingColor(true);
          document.addEventListener("mousedown", doneChoosingColor);
          document.addEventListener("touchstart", doneChoosingColor);
        },
        change: (e, view) => {
          let target = e.target as HTMLInputElement;
          if (
            target.parentElement?.classList.contains("cm-colorPickerWrapper")
          ) {
            const tagIndex = view.posAtDOM(target);
            const associatedTagRange = view.state
              .field(markwhenField)
              .ranges.find((r) => r.type === "tag" && r.from === tagIndex);
            if (!associatedTagRange) {
              return false;
            }
            const newColor = target.value;
            setColorForTag(view, associatedTagRange.content.tag, newColor);
          }
          return false;
        },
      },
    }
  );

  return colorPickerExtension;
};
