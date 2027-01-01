import { syntaxTree } from "@codemirror/language";
import {
  EditorState,
  RangeSet,
  RangeSetBuilder,
  StateField,
  type Extension,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import type { SyntaxNodeRef } from "@lezer/common";
import { addHttpIfNeeded } from "@/utilities/html";
import {
  createWikiLinkClickHandler,
  LinkIconWidget,
  wikiMetaFromTarget,
} from "../composables/linkShared";

const tabSize = 2;

type WidgetOptions = {
  id?: string;
  eq?: (other: InlineWidget) => boolean;
  ignoreEvent?: () => boolean;
  toDOM: (view: EditorView) => HTMLElement;
};

class InlineWidget extends WidgetType {
  constructor(readonly options: WidgetOptions) {
    super();
  }

  toDOM(view: EditorView) {
    return this.options.toDOM(view);
  }

  eq(other: WidgetType) {
    if (!(other instanceof InlineWidget)) return false;
    if (this.options.eq) return this.options.eq(other);
    if (this.options.id && other.options.id) {
      return this.options.id === other.options.id;
    }
    return false;
  }

  ignoreEvent() {
    return this.options.ignoreEvent ? this.options.ignoreEvent() : true;
  }
}

const spacerWidget = () =>
  new InlineWidget({
    id: "ink-mde-spacer",
    toDOM: () => {
      const spacer = document.createElement("span");
      spacer.className = "ink-mde-indent";
      spacer.style.width = "2rem";
      spacer.style.textDecoration = "none";
      spacer.style.display = "inline-flex";

      const spacerLine = document.createElement("span");
      spacerLine.className = "ink-mde-indent-marker";
      spacerLine.innerHTML = "&nbsp;";
      spacer.appendChild(spacerLine);

      return spacer;
    },
  });

const createWrapper = () => {
  const wrapper = document.createElement("label");
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.setAttribute("tabindex", "-1");
  wrapper.className = "ink-mde-list-marker";
  wrapper.style.minWidth = "2rem";
  return wrapper;
};

const taskWidget = (isChecked: boolean, from: number, to: number) =>
  new InlineWidget({
    id: `ink-mde-task-${from}-${to}-${isChecked ? "checked" : "unchecked"}`,
    eq: (other) =>
      other.options.id ===
      `ink-mde-task-${from}-${to}-${isChecked ? "checked" : "unchecked"}`,
    ignoreEvent: () => false,
    toDOM: (view) => {
      const wrapper = createWrapper();
      const input = document.createElement("input");
      input.setAttribute("aria-hidden", "true");
      input.setAttribute("tabindex", "-1");
      input.className = "ink-mde-task-marker";
      input.type = "checkbox";
      input.checked = isChecked;
      input.addEventListener("mousedown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        view.dispatch({
          changes: { from, to, insert: isChecked ? "[ ]" : "[x]" },
        });
      });
      wrapper.classList.add("ink-mde-task");
      wrapper.appendChild(input);
      return wrapper;
    },
  });

const dotWidget = () =>
  new InlineWidget({
    id: "ink-mde-dot",
    toDOM: () => {
      const wrapper = createWrapper();
      wrapper.setAttribute("inert", "true");
      wrapper.innerHTML = "&bull;";
      return wrapper;
    },
  });

const numberWidget = (marker: string) =>
  new InlineWidget({
    id: `ink-mde-number-${marker}`,
    toDOM: () => {
      const wrapper = createWrapper();
      const content = document.createElement("span");
      wrapper.setAttribute("inert", "true");
      wrapper.appendChild(content);
      content.setAttribute("aria-hidden", "true");
      content.setAttribute("tabindex", "-1");
      content.className = "ink-mde-number-marker";
      content.innerHTML = `${marker}`;
      return wrapper;
    },
  });

const getVals = (state: EditorState, { from, to, type }: SyntaxNodeRef) => {
  if (type.name === "Blockquote") {
    return false;
  }

  if (type.name !== "ListMark") {
    return;
  }

  const line = state.doc.lineAt(from);
  const lineStart = line.from;
  const marker = state.sliceDoc(from, to);
  const markerStart = from;
  const markerEnd = to;
  const markerHasTrailingSpace =
    state.sliceDoc(markerEnd, markerEnd + 1) === " ";
  const indentation = markerStart - lineStart;

  if (!markerHasTrailingSpace) {
    return;
  }

  const indentLevel = Math.floor(indentation / tabSize);
  const spacerDecorations: Range<Decoration>[] = [];

  for (const index of Array(indentLevel).keys()) {
    const from = lineStart + index * tabSize;
    const to = from + tabSize;
    const spacerDec = Decoration.replace({ widget: spacerWidget() }).range(
      from,
      to,
    );
    spacerDecorations.push(spacerDec);
  }

  return {
    indentLevel,
    lineStart,
    marker,
    markerEnd,
    markerStart,
    spacerDecorations,
  };
};

const bulletLists = (): Extension => {
  const decorate = (state: EditorState): [DecorationSet, DecorationSet] => {
    const atomicRanges: Range<Decoration>[] = [];
    const decorationRanges: Range<Decoration>[] = [];

    syntaxTree(state).iterate({
      enter: (node) => {
        const result = getVals(state, node);
        if (!result) return result;

        const {
          indentLevel,
          lineStart,
          marker,
          markerEnd,
          markerStart,
          spacerDecorations,
        } = result;
        if (!["-", "*"].includes(marker)) return;

        const lineDec = Decoration.line({
          attributes: {
            class: "ink-mde-list ink-mde-bullet-list",
            style: `--indent-level: ${indentLevel}`,
          },
        }).range(lineStart);

        decorationRanges.push(lineDec, ...spacerDecorations);
        atomicRanges.push(...spacerDecorations);

        const textStart = markerEnd + 1;
        const dotDec = Decoration.replace({ widget: dotWidget() }).range(
          markerStart,
          textStart,
        );
        decorationRanges.push(dotDec);
        atomicRanges.push(dotDec);
      },
    });

    return [
      Decoration.set(decorationRanges, true),
      Decoration.set(atomicRanges, true),
    ];
  };

  const stateField = StateField.define<[DecorationSet, DecorationSet]>({
    create(state) {
      return decorate(state);
    },
    update(_refs, { state }) {
      return decorate(state);
    },
    provide(field) {
      return [
        EditorView.decorations.of((view) => view.state.field(field)[0]),
        EditorView.atomicRanges.of((view) => view.state.field(field)[1]),
      ];
    },
  });

  return [stateField];
};

const numberLists = (): Extension => {
  const decorate = (state: EditorState): [DecorationSet, DecorationSet] => {
    const atomicRanges: Range<Decoration>[] = [];
    const decorationRanges: Range<Decoration>[] = [];

    syntaxTree(state).iterate({
      enter: (node) => {
        const result = getVals(state, node);
        if (!result) return result;

        const {
          indentLevel,
          lineStart,
          marker,
          markerEnd,
          markerStart,
          spacerDecorations,
        } = result;
        if (["-", "*"].includes(marker)) return;

        const lineDec = Decoration.line({
          attributes: {
            class: "ink-mde-list ink-mde-number-list",
            style: `--indent-level: ${indentLevel}`,
          },
        }).range(lineStart);

        decorationRanges.push(lineDec, ...spacerDecorations);
        atomicRanges.push(...spacerDecorations);

        const textStart = markerEnd + 1;
        const dotDec = Decoration.replace({
          widget: numberWidget(marker),
        }).range(markerStart, textStart);
        decorationRanges.push(dotDec);
        atomicRanges.push(dotDec);
      },
    });

    return [
      Decoration.set(decorationRanges, true),
      Decoration.set(atomicRanges, true),
    ];
  };

  const stateField = StateField.define<[DecorationSet, DecorationSet]>({
    create(state) {
      return decorate(state);
    },
    update(_refs, { state }) {
      return decorate(state);
    },
    provide(field) {
      return [
        EditorView.decorations.of((view) => view.state.field(field)[0]),
        EditorView.atomicRanges.of((view) => view.state.field(field)[1]),
      ];
    },
  });

  return [stateField];
};

const taskLists = (): Extension => {
  const decorate = (state: EditorState): [DecorationSet, DecorationSet] => {
    const atomicRanges: Range<Decoration>[] = [];
    const decorationRanges: Range<Decoration>[] = [];

    syntaxTree(state).iterate({
      enter: (node) => {
        const result = getVals(state, node);
        if (!result) return result;

        const {
          indentLevel,
          lineStart,
          marker,
          markerEnd,
          markerStart,
          spacerDecorations,
        } = result;
        if (!["-", "*"].includes(marker)) return;

        const taskStart = markerEnd + 1;
        const taskEnd = taskStart + 3;
        const task = state.sliceDoc(taskStart, taskEnd);
        if (!["[ ]", "[x]", "[X]"].includes(task)) return;

        const textStart = taskEnd + 1;
        const taskHasTrailingSpace = state.sliceDoc(taskEnd, textStart) === " ";
        if (!taskHasTrailingSpace) return;

        const isChecked = task.toLowerCase() === "[x]";

        const lineDec = Decoration.line({
          attributes: {
            class: `ink-mde-list ink-mde-task-list ${
              isChecked ? "ink-mde-task-checked" : "ink-mde-task-unchecked"
            }`,
            style: `--indent-level: ${indentLevel}`,
          },
        }).range(lineStart);

        decorationRanges.push(lineDec, ...spacerDecorations);
        atomicRanges.push(...spacerDecorations);

        const taskDec = Decoration.replace({
          widget: taskWidget(isChecked, taskStart, taskEnd),
        }).range(markerStart, textStart);
        decorationRanges.push(taskDec);
        atomicRanges.push(taskDec);
      },
    });

    return [
      Decoration.set(decorationRanges, true),
      Decoration.set(atomicRanges, true),
    ];
  };

  const stateField = StateField.define<[DecorationSet, DecorationSet]>({
    create(state) {
      return decorate(state);
    },
    update(_refs, { state }) {
      return decorate(state);
    },
    provide(field) {
      return [
        EditorView.decorations.of((view) => view.state.field(field)[0]),
        EditorView.atomicRanges.of((view) => view.state.field(field)[1]),
      ];
    },
  });

  return [stateField];
};

export const inkMdeLists = (config: {
  task: boolean;
  bullet: boolean;
  number: boolean;
}): Extension => {
  return [
    config.task ? taskLists() : [],
    config.bullet ? bulletLists() : [],
    config.number ? numberLists() : [],
    EditorView.theme({
      ":where(.ink-mde-indent)": {
        display: "inline-flex",
        justifyContent: "center",
      },
      ":where(.ink-mde-indent-marker)": {
        borderLeft:
          "1px solid var(--mw-border-strong, var(--ink-mde-indent-marker-border, #d4d4d8))",
        bottom: "0",
        overflow: "hidden",
        position: "absolute",
        top: "0",
        width: "0",
      },
      ":where(.ink-mde-list)": {
        paddingLeft: "calc(var(--indent-level) * 2rem + 2rem) !important",
        position: "relative",
        textIndent: "calc((var(--indent-level) * 2rem + 2rem) * -1)",
      },
      ":where(.ink-mde-list *)": {
        textIndent: "0",
      },
      ":where(.ink-mde-list-marker)": {
        alignItems: "center",
        color: "var(--mw-syntax-value, #64748b)",
        display: "inline-flex",
        justifyContent: "center",
        minWidth: "2rem",
      },
      ":where(.ink-mde-task-marker)": {
        cursor: "pointer",
        margin: "0",
        transform: "scale(1.1)",
        transformOrigin: "center center",
      },
      ":where(.ink-mde-task-list.ink-mde-task-checked)": {
        textDecoration: "line-through",
        textDecorationColor: "var(--mw-syntax-muted, #71717a)",
      },
    }),
  ];
};

export const inkMdeBlockquote = (): Extension => {
  const blockquoteDecoration = Decoration.line({
    attributes: { class: "cm-blockquote" },
  });
  const blockquoteOpenDecoration = Decoration.line({
    attributes: { class: "cm-blockquote-open" },
  });
  const blockquoteCloseDecoration = Decoration.line({
    attributes: { class: "cm-blockquote-close" },
  });

  const decorate = (view: EditorView) => {
    const builder = new RangeSetBuilder<Decoration>();
    const tree = syntaxTree(view.state);

    for (const visibleRange of view.visibleRanges) {
      for (let position = visibleRange.from; position < visibleRange.to; ) {
        const line = view.state.doc.lineAt(position);

        tree.iterate({
          enter({ type, from, to }) {
            if (type.name === "Blockquote") {
              builder.add(line.from, line.from, blockquoteDecoration);
              const openLine = view.state.doc.lineAt(from);
              const closeLine = view.state.doc.lineAt(to);

              if (openLine.number === line.number) {
                builder.add(line.from, line.from, blockquoteOpenDecoration);
              }
              if (closeLine.number === line.number) {
                builder.add(line.from, line.from, blockquoteCloseDecoration);
              }
              return false;
            }
          },
          from: line.from,
          to: line.to,
        });

        position = line.to + 1;
      }
    }

    return builder.finish();
  };

  const blockquotePlugin = ViewPlugin.define(
    (view) => ({
      update: () => decorate(view),
    }),
    { decorations: (plugin) => plugin.update() },
  );

  return [blockquotePlugin];
};

export const inkMdeCode = (): Extension => {
  const codeBlockSyntaxNodes = [
    "CodeBlock",
    "FencedCode",
    "HTMLBlock",
    "CommentBlock",
  ];
  const sharedAttributes = {
    "data-enable-grammarly": "false",
    "data-gramm": "false",
    "data-grammarly-skip": "true",
    spellcheck: "false",
  };

  const codeBlockDecoration = Decoration.line({
    attributes: { ...sharedAttributes, class: "cm-codeblock" },
  });
  const codeBlockOpenDecoration = Decoration.line({
    attributes: { ...sharedAttributes, class: "cm-codeblock-open" },
  });
  const codeBlockCloseDecoration = Decoration.line({
    attributes: { ...sharedAttributes, class: "cm-codeblock-close" },
  });
  const codeDecoration = Decoration.mark({
    attributes: { ...sharedAttributes, class: "cm-code" },
  });
  const codeOpenDecoration = Decoration.mark({
    attributes: { ...sharedAttributes, class: "cm-code cm-code-open" },
  });
  const codeCloseDecoration = Decoration.mark({
    attributes: { ...sharedAttributes, class: "cm-code cm-code-close" },
  });

  const decorate = (view: EditorView) => {
    const builder = new RangeSetBuilder<Decoration>();
    const tree = syntaxTree(view.state);

    for (const visibleRange of view.visibleRanges) {
      for (let position = visibleRange.from; position < visibleRange.to; ) {
        const line = view.state.doc.lineAt(position);
        let inlineCode:
          | { from: number; to: number; innerFrom: number; innerTo: number }
          | undefined;

        tree.iterate({
          enter({ type, from, to }) {
            if (codeBlockSyntaxNodes.includes(type.name)) {
              builder.add(line.from, line.from, codeBlockDecoration);
              const openLine = view.state.doc.lineAt(from);
              const closeLine = view.state.doc.lineAt(to);
              if (openLine.number === line.number) {
                builder.add(line.from, line.from, codeBlockOpenDecoration);
              }
              if (closeLine.number === line.number) {
                builder.add(line.from, line.from, codeBlockCloseDecoration);
              }
              return false;
            } else if (type.name === "InlineCode") {
              inlineCode = { from, to, innerFrom: from, innerTo: to };
            } else if (type.name === "CodeMark" && inlineCode) {
              if (from === inlineCode.from) {
                inlineCode.innerFrom = to;
                builder.add(from, to, codeOpenDecoration);
              } else if (to === inlineCode.to) {
                inlineCode.innerTo = from;
                builder.add(
                  inlineCode.innerFrom,
                  inlineCode.innerTo,
                  codeDecoration,
                );
                builder.add(from, to, codeCloseDecoration);
              }
            }
          },
          from: line.from,
          to: line.to,
        });

        position = line.to + 1;
      }
    }

    return builder.finish();
  };

  const codeBlockPlugin = ViewPlugin.define(
    (view) => ({
      update: () => decorate(view),
    }),
    { decorations: (plugin) => plugin.update() },
  );

  return [codeBlockPlugin];
};

class ImageWidget extends WidgetType {
  constructor(readonly url: string) {
    super();
  }

  eq(other: WidgetType) {
    return other instanceof ImageWidget && other.url === this.url;
  }

  toDOM() {
    const container = document.createElement("div");
    const backdrop = container.appendChild(document.createElement("div"));
    const figure = backdrop.appendChild(document.createElement("figure"));
    const image = figure.appendChild(document.createElement("img"));

    container.setAttribute("aria-hidden", "true");
    container.className = "cm-image-container";
    backdrop.className = "cm-image-backdrop";
    figure.className = "cm-image-figure";
    image.className = "cm-image-img";
    image.src = this.url;

    container.style.paddingBottom = "0.5rem";
    container.style.paddingTop = "0.5rem";

    backdrop.style.borderRadius = "8px";
    backdrop.style.display = "flex";
    backdrop.style.alignItems = "center";
    backdrop.style.justifyContent = "center";
    backdrop.style.overflow = "hidden";
    backdrop.style.maxWidth = "100%";

    figure.style.margin = "0";

    image.style.display = "block";
    image.style.maxHeight = "320px";
    image.style.maxWidth = "100%";
    image.style.width = "100%";

    return container;
  }
}

export const inkMdeImages = (): Extension => {
  const imageRegex = /!\[.*?\]\((?<url>.*?)\)/;

  const imageDecoration = (url: string) =>
    Decoration.widget({
      widget: new ImageWidget(url),
      side: -1,
      block: true,
    });

  const decorate = (state: EditorState) => {
    const widgets: Range<Decoration>[] = [];

    syntaxTree(state).iterate({
      enter: ({ type, from, to }) => {
        if (type.name === "Image") {
          const result = imageRegex.exec(state.doc.sliceString(from, to));
          if (result?.groups?.url) {
            widgets.push(
              imageDecoration(result.groups.url).range(
                state.doc.lineAt(from).from,
              ),
            );
          }
        }
      },
    });

    return widgets.length > 0 ? RangeSet.of(widgets) : Decoration.none;
  };

  const imagesField = StateField.define<DecorationSet>({
    create(state) {
      return decorate(state);
    },
    update(images, transaction) {
      if (transaction.docChanged) return decorate(transaction.state);
      return images.map(transaction.changes);
    },
    provide(field) {
      return EditorView.decorations.from(field);
    },
  });

  return [imagesField];
};

export const inkMdeLinks = (): Extension => {
  const linkRegex = /\[(?<title>[^\]]*)\]\((?<url>[^)\s]+)(?:\s+"[^"]*")?\)/;
  const wikiLinkRegex = /\[\[(?<inner>[^\]]+)\]\]/g;

  const isCursorInRange = (state: EditorState, range: [number, number]) =>
    state.selection.ranges.some(
      (selection) => range[0] <= selection.to && selection.from <= range[1],
    );

  const decorate = (state: EditorState) => {
    const widgets: Range<Decoration>[] = [];
    const hideWidgets: Range<Decoration>[] = [];
    const textWidgets: Range<Decoration>[] = [];

    syntaxTree(state).iterate({
      enter: ({ type, from, to, node }) => {
        if (type.name === "URL") {
          const parent = node.parent;
          if (parent && ["Link", "Image"].includes(parent.name)) return;
          let rawUrl = state.doc.sliceString(from, to);
          let start = from;
          let end = to;
          if (rawUrl.startsWith("<") && rawUrl.endsWith(">")) {
            rawUrl = rawUrl.slice(1, -1);
            start += 1;
            end -= 1;
          }
          if (start < end) {
            textWidgets.push(
              Decoration.mark({ class: "cm-link-text" }).range(start, end),
            );
            widgets.push(
              Decoration.widget({
                widget: new LinkIconWidget(addHttpIfNeeded(rawUrl)),
                side: 1,
              }).range(end),
            );
          }
          return;
        }

        if (type.name !== "Link") return;
        const text = state.doc.sliceString(from, to);
        const match = linkRegex.exec(text);
        if (!match?.groups?.url) return;

        const rawTitle = match.groups?.title ?? "";
        const rawUrl = match.groups?.url ?? "";
        let url = rawUrl;
        if (url && url.indexOf("://") === -1) {
          url = decodeURI(url);
        }

        const matchIndex = match.index ?? 0;
        const linkStart = from + matchIndex;
        const titleStart = linkStart + 1;
        const titleEnd = titleStart + rawTitle.length;
        const closeBracket = titleEnd;
        const openParen = closeBracket + 1;
        const closeParen = from + matchIndex + match[0].length - 1;
        const linkEnd = closeParen + 1;

        if (!isCursorInRange(state, [linkStart, linkEnd])) {
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              linkStart,
              linkStart + 1,
            ),
          );
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              closeBracket,
              closeBracket + 1,
            ),
          );
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              openParen,
              openParen + 1,
            ),
          );
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              closeParen,
              closeParen + 1,
            ),
          );
          if (openParen + 1 < closeParen) {
            hideWidgets.push(
              Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
                openParen + 1,
                closeParen,
              ),
            );
          }
        }

        widgets.push(
          Decoration.widget({
            widget: new LinkIconWidget(url),
            side: 1,
          }).range(linkEnd),
        );
      },
    });

    const docText = state.doc.toString();
    let m: RegExpMatchArray | null;
    while ((m = wikiLinkRegex.exec(docText)) !== null) {
      if (m.index === wikiLinkRegex.lastIndex) {
        wikiLinkRegex.lastIndex++;
      }
      const inner = m.groups?.inner ?? "";
      if (!inner) continue;
      const from = m.index!;
      const to = from + m[0].length;
      const linkStart = from;
      const linkEnd = to;
      const innerStart = from + 2;
      const pipeIndex = inner.indexOf("|");
      const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
      const labelPart = pipeIndex >= 0 ? inner.slice(pipeIndex + 1) : "";
      const targetStart = innerStart;
      const targetEnd = targetStart + targetPart.length;
      const labelStart =
        pipeIndex >= 0 ? innerStart + pipeIndex + 1 : undefined;
      const labelEnd =
        labelStart !== undefined ? labelStart + labelPart.length : undefined;

      const isEditing = isCursorInRange(state, [linkStart, linkEnd]);
      if (labelPart.length > 0) {
        if (isEditing) {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              targetStart,
              targetEnd,
            ),
          );
        } else if (labelStart !== undefined && labelEnd !== undefined) {
          textWidgets.push(
            Decoration.mark({ class: "cm-link-text" }).range(
              labelStart,
              labelEnd,
            ),
          );
        }
      } else if (targetPart.length > 0) {
        textWidgets.push(
          Decoration.mark({ class: "cm-link-text" }).range(
            targetStart,
            targetEnd,
          ),
        );
      }

      if (!isEditing) {
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            linkStart,
            linkStart + 2,
          ),
        );
        hideWidgets.push(
          Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
            linkEnd - 2,
            linkEnd,
          ),
        );
        if (pipeIndex >= 0) {
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              targetStart,
              targetEnd,
            ),
          );
          hideWidgets.push(
            Decoration.mark({ class: "cm-link-punctuation-hidden" }).range(
              innerStart + pipeIndex,
              innerStart + pipeIndex + 1,
            ),
          );
        }
      }

      const { href, wikiKind, wikiTarget } = wikiMetaFromTarget(targetPart);
      widgets.push(
        Decoration.widget({
          widget: new LinkIconWidget(href, wikiKind, wikiTarget),
          side: 1,
        }).range(linkEnd),
      );
    }

    return Decoration.set(widgets.concat(hideWidgets, textWidgets), true);
  };

  const linksField = StateField.define<DecorationSet>({
    create(state) {
      return decorate(state);
    },
    update(_links, transaction) {
      return decorate(transaction.state);
    },
    provide(field) {
      return EditorView.decorations.from(field);
    },
  });

  return [linksField, createWikiLinkClickHandler()];
};
