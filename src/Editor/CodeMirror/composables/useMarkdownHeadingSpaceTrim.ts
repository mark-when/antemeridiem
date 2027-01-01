import { syntaxTree } from "@codemirror/language";
import { RangeSetBuilder, type Extension } from "@codemirror/state";
import {
  Decoration,
  ViewPlugin,
  EditorView,
  type ViewUpdate,
} from "@codemirror/view";

const NARROW_PANE_WIDTH = 1024;

const cursorOverlapsLine = (view: EditorView, from: number, to: number) => {
  return view.state.selection.ranges.some(
    (range) => range.from <= to && range.to >= from,
  );
};

export const useMarkdownHeadingSpaceTrim = (): Extension => {
  return [
    ViewPlugin.fromClass(
      class {
        decorations;

        constructor(view: EditorView) {
          this.decorations = this.build(view);
        }

        update(update: ViewUpdate) {
          if (
            update.docChanged ||
            update.viewportChanged ||
            update.selectionSet ||
            update.geometryChanged
          ) {
            this.decorations = this.build(update.view);
          }
        }

        private build(view: EditorView) {
          const builder = new RangeSetBuilder<Decoration>();
          const isNarrowPane = view.dom.clientWidth < NARROW_PANE_WIDTH;
          const decoratedLines = new Set<number>();

          for (const vr of view.visibleRanges) {
            syntaxTree(view.state).iterate({
              from: vr.from,
              to: vr.to,
              enter: (node) => {
                if (node.type.name !== "HeaderMark") return;

                const line = view.state.doc.lineAt(node.from);
                const beforeMark = view.state.sliceDoc(line.from, node.from);
                if (beforeMark.trim().length > 0 || beforeMark.length > 3) return;
                if (isNarrowPane && cursorOverlapsLine(view, line.from, line.to)) {
                  return;
                }

                const markText = view.state.sliceDoc(node.from, node.to).trim();
                if (!/^#{1,6}$/.test(markText)) return;

                if (!decoratedLines.has(line.from)) {
                  decoratedLines.add(line.from);
                  builder.add(
                    line.from,
                    line.from,
                    Decoration.line({ attributes: { class: "cm-heading-prefix-line" } }),
                  );
                }

                builder.add(
                  node.from,
                  node.to,
                  Decoration.mark({ class: "cm-heading-hash-mark" }),
                );

                const spaceFrom = node.to;
                const spaceTo = Math.min(node.to + 1, line.to);

                if (spaceTo <= spaceFrom) return;
                if (view.state.sliceDoc(spaceFrom, spaceTo) !== " ") return;

                builder.add(spaceFrom, spaceTo, Decoration.replace({}));
              },
            });
          }

          return builder.finish();
        }
      },
      {
        decorations: (value) => value.decorations,
      },
    ),
    EditorView.theme({
      ".cm-heading-prefix-line": {
        position: "relative",
      },
      ".cm-heading-hash-mark": {
        position: "absolute",
        right: "calc((100% + var(--editor-column-width)) / 2 + 0.5rem)",
        display: "inline-block",
        minWidth: "6ch",
        whiteSpace: "nowrap",
        textAlign: "right",
        opacity: "0.55",
        userSelect: "none",
        pointerEvents: "none",
        color:
          "var(--mw-syntax-muted, var(--ink-internal-syntax-processing-instruction-color, #71717a))",
      },
    }),
  ];
};
