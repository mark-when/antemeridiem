import { rgbStringToHex } from "@/utilities/colorUtils";
import {
  ViewPlugin,
  Decoration,
  EditorView,
  type PluginValue,
  ViewUpdate,
} from "@codemirror/view";
import { ColorPickerWidget } from "../utilities/ColorPickerWidget";
import { RangeType, type Range, type Timeline } from "@markwhen/parser";
import { StateEffect } from "@codemirror/state";
import { watch, type Ref } from "vue";
import { markwhenField, parseResult } from "./markwhenField";
import { set } from "../utilities/header";
import type { ColorMap } from "@/core/colorMap";

export const tagColorsChanged = StateEffect.define<void>();

export const useColorPickerExtension = (colorMap: Ref<ColorMap>) => {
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
      private readonly stopWatchingColors: () => void;

      constructor(editorView: EditorView) {
        const mw = editorView.state.field(markwhenField);
        this.setRangesFromMarkwhen(mw);
        // The page updates its shared map after parsing and on theme changes.
        // Refresh just the mounted editor, without changing or reparsing text.
        this.stopWatchingColors = watch(
          () => colorMap.value.default,
          (colors, previous) => {
            if (
              Object.keys(previous).length === Object.keys(colors).length &&
              Object.entries(colors).every(([tag, color]) => previous[tag] === color)
            ) {
              return;
            }
            editorView.dispatch({ effects: tagColorsChanged.of() });
          },
        );
      }

      destroy() {
        this.stopWatchingColors();
      }

      setRangesFromMarkwhen(mw: Timeline) {
        this.ranges = (mw.ranges ?? []).filter(
          (r) => r.type === RangeType.Tag && r.content?.tag,
        );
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
          .flatMap((r) => {
            // The shared map already accounts for frontmatter and the active palette.
            const color = colorMap.value.default?.[r.content.tag];
            if (!color) return [];
            const asHex = rgbStringToHex(color);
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
