import {
  autocompletion,
  closeBrackets,
  type Completion,
  type CompletionResult,
  type CompletionSource,
} from "@codemirror/autocomplete";
import { indentLess, indentMore } from "@codemirror/commands";
import {
  SearchQuery,
  findNext,
  findPrevious,
  getSearchQuery,
  search as searchExtension,
  searchKeymap,
  setSearchQuery,
} from "@codemirror/search";
import { EditorState, type Extension } from "@codemirror/state";
import {
  Decoration,
  type DecorationSet,
  EditorView,
  keymap,
  placeholder as cmPlaceholder,
  runScopeHandlers,
  ViewPlugin,
} from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";
import { suggestFiles } from "@/Search/useFileSearch";
import { getOptionalDocumentCatalog } from "@/Documents/documentHost";

export const inkMdeAutocomplete = (): Extension => {

  const cloudTargetFromPath = (path: string) => `@${path.replace(/^\/+/, "")}`;

  const findWikiLinkContext = (context: any) => {
    const pos = context.pos ?? context.state?.selection?.main?.head;
    if (pos === undefined) return null;
    const line = context.state.doc.lineAt(pos);
    const before = line.text.slice(0, pos - line.from);
    const startDouble = before.lastIndexOf("[[");
    if (startDouble !== -1 && before.indexOf("]]", startDouble) === -1) {
      const inner = before.slice(startDouble + 2);
      const pipeIndex = inner.indexOf("|");
      if (pipeIndex >= 0 && inner.length > pipeIndex) {
        return null;
      }
      const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
      if (targetPart.includes("#")) {
        return null;
      }
      return {
        from: line.from + startDouble,
        to: pos,
        targetPart,
        needsOpeningBracket: false,
      };
    }

    const startSingle = before.lastIndexOf("[");
    const at = pos - line.from;
    const nextChar = line.text.slice(at, at + 1);
    let to = pos;
    if (startSingle === -1) {
      return null;
    }
    if (nextChar !== "]") {
      const lastClose = before.lastIndexOf("]");
      if (lastClose !== before.length - 1 || lastClose !== startSingle + 1) {
        return null;
      }
      to = line.from + lastClose;
    }
    const inner = before.slice(startSingle + 1, to - line.from);
    const pipeIndex = inner.indexOf("|");
    if (pipeIndex >= 0 && inner.length > pipeIndex) {
      return null;
    }
    const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
    if (targetPart.includes("#")) {
      return null;
    }
    return {
      from: line.from + startSingle,
      to,
      targetPart,
      needsOpeningBracket: true,
    };
  };

  const wikiApply =
    (target: string, needsOpeningBracket: boolean) =>
    (view: any, _completion: Completion, from: number, to: number) => {
      const trailing = view.state.sliceDoc(to, to + 2);
      const prefix = needsOpeningBracket ? "[" : "";
      const insertTarget = `${prefix}${target}`;
      const insert = trailing === "]]" ? insertTarget : `${insertTarget}]]`;
      view.dispatch({ changes: { from, to, insert } });
    };

  const tokenized = (query: string) =>
    query
      .toLowerCase()
      .split(/\s+/)
      .map((t) => t.trim())
      .filter(Boolean);

  const matchesTokens = (value: string, tokens: string[]) => {
    if (!tokens.length) return true;
    const lower = value.toLowerCase();
    return tokens.every((token) => lower.includes(token));
  };

  const scoreMatch = (value: string, tokens: string[]) => {
    const lower = value.toLowerCase();
    if (!tokens.length) return 2;
    const first = tokens[0];
    if (first && lower.startsWith(first)) return 0;
    if (tokens.every((token) => lower.includes(token))) return 1;
    return 2;
  };

  const wikiLinkSource: CompletionSource = (context) => {
    const ctx = findWikiLinkContext(context);
    if (!ctx) {
      return null;
    }

    const rawQuery = ctx.targetPart.trim();
    const applyFor = (target: string) =>
      wikiApply(target, ctx.needsOpeningBracket);
    const startsWithCloud = rawQuery.startsWith("@");
    const queryText = rawQuery.startsWith("@")
      ? rawQuery.slice(1).trim()
      : rawQuery;
    const tokens = tokenized(queryText);
    const query = queryText.toLowerCase();

    const cloudRaw = (getOptionalDocumentCatalog()?.documents() || []).map((timeline) => {
      const target = timeline.path ? cloudTargetFromPath(timeline.path) : "";
      return {
        label: timeline.name || target,
        detail: "cloud",
        type: "link",
        apply: applyFor(target),
        _target: target,
        _name: timeline.name?.toLowerCase() ?? "",
        _path: timeline.path?.toLowerCase() ?? "",
        _updated: timeline.metadata?.updated || "",
      } as Completion & {
        _target: string;
        _name: string;
        _path: string;
        _updated: string;
      };
    });

    const cloud = cloudRaw
      .filter((entry) => entry._target.length > 1)
      .filter((entry) => {
        if (!tokens.length) return true;
        return (
          matchesTokens(entry._name, tokens) ||
          matchesTokens(entry._path, tokens)
        );
      })
      .sort((a, b) => {
        if (!query) {
          return b._updated.localeCompare(a._updated);
        }
        const scoreA = Math.min(
          scoreMatch(a._name, tokens),
          scoreMatch(a._path, tokens),
        );
        const scoreB = Math.min(
          scoreMatch(b._name, tokens),
          scoreMatch(b._path, tokens),
        );
        if (scoreA !== scoreB) return scoreA - scoreB;
        return a.label.localeCompare(b.label);
      })
      .map(({ _target, _name, _path, _updated, ...rest }) => rest);

    let locals: Completion[] = [];
    if (!startsWithCloud) {
      const entries = suggestFiles(queryText, { limit: 30 });
      locals = entries.map((result) => ({
        label: result.displayName,
        detail: "local",
        type: "file",
        apply: applyFor(result.displayName),
      }));
    }

    const localLimit = startsWithCloud ? 0 : 15;
    const cloudLimit = startsWithCloud ? 30 : 15;
    const options = locals
      .slice(0, localLimit)
      .concat(cloud.slice(0, cloudLimit));
    if (!options.length) {
      return null;
    }

    // const validFor = (_text: string, _from: number, to: number, state: EditorState) => {
    //   try {
    //     const line = state.doc.lineAt(to);
    //     const before = line.text.slice(0, to - line.from);
    //     const startDouble = before.lastIndexOf("[[");
    //     if (startDouble !== -1 && before.indexOf("]]", startDouble) === -1) {
    //       return true;
    //     }
    //     const startSingle = before.lastIndexOf("[");
    //     if (startSingle === -1) {
    //       return false;
    //     }
    //     const at = to - line.from;
    //     if (line.text.slice(at, at + 1) === "]") return true;
    //     const lastClose = before.lastIndexOf("]");
    //     return lastClose === before.length - 1 && lastClose === startSingle + 1;
    //   } catch {
    //     return false;
    //   }
    // };
    // const validFor = (
    //   _text: string,
    //   _from: number,
    //   to: number,
    //   state: EditorState,
    // ) => {
    //   try {
    //     const line = state.doc.lineAt(to);
    //     const before = line.text.slice(0, to - line.from);

    //     // Check double brackets first
    //     const startDouble = before.lastIndexOf("[[");
    //     if (startDouble !== -1 && before.indexOf("]]", startDouble) === -1) {
    //       const inner = before.slice(startDouble + 2);
    //       const pipeIndex = inner.indexOf("|");
    //       if (pipeIndex >= 0 && inner.length > pipeIndex) {
    //         return false;
    //       }
    //       const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
    //       return !targetPart.includes("#");
    //     }

    //     // Check single bracket
    //     const startSingle = before.lastIndexOf("[");
    //     if (startSingle === -1) {
    //       return false;
    //     }

    //     const at = to - line.from;
    //     const nextChar = line.text.slice(at, at + 1);
    //     if (nextChar !== "]") {
    //       const lastClose = before.lastIndexOf("]");
    //       if (
    //         lastClose !== before.length - 1 ||
    //         lastClose !== startSingle + 1
    //       ) {
    //         return false;
    //       }
    //     }

    //     const inner = before.slice(startSingle + 1);
    //     const pipeIndex = inner.indexOf("|");
    //     if (pipeIndex >= 0 && inner.length > pipeIndex) {
    //       return false;
    //     }
    //     const targetPart = pipeIndex >= 0 ? inner.slice(0, pipeIndex) : inner;
    //     return !targetPart.includes("#");
    //   } catch {
    //     return false;
    //   }
    // };

    return {
      from: ctx.from + (ctx.needsOpeningBracket ? 1 : 2),
      to: ctx.to,
      options,
      filter: false,
      // validFor,
    } as CompletionResult;
  };

  return [
    autocompletion({
      defaultKeymap: true,
      icons: false,
      override: [wikiLinkSource],
      optionClass: () => "ink-tooltip-option",
    }),
    closeBrackets(),
  ];
};

export const inkMdeSearch = (): Extension => {
  return [
    searchExtension({
      top: true,
      createPanel: (view) => {
        let query = getSearchQuery(view.state);

        const wrapper = document.createElement("div");
        const input = document.createElement("input");

        wrapper.setAttribute("class", "ink-mde-search-panel");
        input.setAttribute("attr:main-field", "true");
        input.setAttribute("class", "ink-mde-search-input");
        input.setAttribute("type", "text");
        input.setAttribute("value", query.search);

        wrapper.appendChild(input);

        const handleKeyDown = (event: KeyboardEvent) => {
          if (runScopeHandlers(view, event, "search-panel")) {
            return event.preventDefault();
          }
          if (event.code === "Enter") {
            event.preventDefault();
            if (event.shiftKey) {
              findPrevious(view);
            } else {
              findNext(view);
            }
          }
        };

        const updateSearch = (event: Event) => {
          const target = event.target as HTMLInputElement;
          query = new SearchQuery({ search: target.value });
          view.dispatch({ effects: setSearchQuery.of(query) });
        };

        input.addEventListener("input", updateSearch);
        input.addEventListener("keydown", handleKeyDown);

        return {
          dom: wrapper,
          mount: () => {
            input.focus();
          },
          top: true,
        };
      },
    }),
    keymap.of(searchKeymap),
  ];
};

export const inkMdeIndentWithTab = (
  options: { tab?: boolean; shiftTab?: boolean } = {},
): Extension => {
  const { tab = true, shiftTab = true } = options;
  return keymap.of([
    {
      key: "Tab",
      run: tab ? indentMore : undefined,
    },
    {
      key: "Shift-Tab",
      run: shiftTab ? indentLess : undefined,
    },
  ]);
};

export const inkMdePlaceholder = (text: string): Extension =>
  cmPlaceholder(text);

export const inkMdeReadOnly = (): Extension => EditorState.readOnly.of(true);

export const inkMdeSpellcheck = (): Extension =>
  EditorView.contentAttributes.of({
    spellcheck: "true",
  });

export const inkMdeAppearance = (isDark = false): Extension => {
  return EditorView.theme(
    {
      ".cm-scroller": {
        fontFamily: "var(--ink-internal-font-family)",
      },
    },
    { dark: isDark },
  );
};

const getFrontmatterRange = (state: EditorState) => {
  if (state.doc.lines < 2 || state.doc.line(1).text !== "---") {
    return null;
  }

  for (let lineNo = 2; lineNo <= state.doc.lines; lineNo++) {
    const line = state.doc.line(lineNo);
    if (line.text === "---" || line.text === "...") {
      return { from: 0, to: line.to };
    }
  }

  return null;
};

export const inkMdeFrontmatterMonospace = (): Extension => {
  const frontmatterMark = Decoration.mark({
    class: "cm-frontmatter-monospace",
  });

  const createFrontmatterDecorations = (state: EditorState): DecorationSet => {
    const range = getFrontmatterRange(state);
    if (!range) {
      return Decoration.none;
    }

    return Decoration.set([frontmatterMark.range(range.from, range.to)]);
  };

  const frontmatterTheme = EditorView.theme({
    ".cm-frontmatter-monospace": {
      fontFamily: "var(--ink-internal-syntax-code-font-family)",
      fontSize: "90%",
    },
  });

  const frontmatterDecorations = ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;

      constructor(view: EditorView) {
        this.decorations = createFrontmatterDecorations(view.state);
      }

      update(update: { docChanged: boolean; state: EditorState }) {
        if (update.docChanged) {
          this.decorations = createFrontmatterDecorations(update.state);
        }
      }
    },
    {
      decorations: (value) => value.decorations,
    },
  );

  return [frontmatterTheme, frontmatterDecorations];
};

export const inkMdeTheme = (): Extension => {
  return syntaxHighlighting(
    HighlightStyle.define([
      { tag: tags.atom, color: "var(--ink-internal-syntax-atom-color)" },
      { tag: tags.meta, color: "var(--ink-internal-syntax-meta-color)" },
      {
        tag: tags.emphasis,
        color: "var(--ink-internal-syntax-emphasis-color)",
        fontStyle: "var(--ink-internal-syntax-emphasis-font-style)",
      },
      {
        tag: tags.strong,
        color: "var(--ink-internal-syntax-strong-color)",
        fontWeight: "var(--ink-internal-syntax-strong-font-weight)",
      },
      {
        tag: tags.strikethrough,
        color: "var(--ink-internal-syntax-strikethrough-color)",
        textDecoration:
          "var(--ink-internal-syntax-strikethrough-text-decoration)",
      },
      {
        tag: tags.comment,
        color: "var(--ink-internal-syntax-comment-color)",
        fontStyle: "var(--ink-internal-syntax-comment-font-style)",
      },
      {
        tag: tags.monospace,
        color: "var(--ink-internal-syntax-code-color)",
        fontFamily: "var(--ink-internal-syntax-code-font-family)",
        backgroundColor: "transparent",
      },
      { tag: tags.name, color: "var(--ink-internal-syntax-name-color)" },
      {
        tag: tags.labelName,
        color: "var(--ink-internal-syntax-name-label-color)",
      },
      {
        tag: tags.propertyName,
        color: "var(--ink-internal-syntax-name-property-color)",
      },
      {
        tag: tags.definition(tags.propertyName),
        color: "var(--ink-internal-syntax-name-property-definition-color)",
      },
      {
        tag: tags.variableName,
        color: "var(--ink-internal-syntax-name-variable-color)",
      },
      {
        tag: tags.definition(tags.variableName),
        color: "var(--ink-internal-syntax-name-variable-definition-color)",
      },
      {
        tag: tags.local(tags.variableName),
        color: "var(--ink-internal-syntax-name-variable-local-color)",
      },
      {
        tag: tags.special(tags.variableName),
        color: "var(--ink-internal-syntax-name-variable-special-color)",
      },
      {
        tag: tags.heading,
        color: "var(--ink-internal-syntax-heading-color)",
        fontWeight: "var(--ink-internal-syntax-heading-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading1,
        color: "var(--ink-internal-syntax-heading1-color)",
        fontSize: "var(--ink-internal-syntax-heading1-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading1-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading2,
        color: "var(--ink-internal-syntax-heading2-color)",
        fontSize: "var(--ink-internal-syntax-heading2-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading2-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading3,
        color: "var(--ink-internal-syntax-heading3-color)",
        fontSize: "var(--ink-internal-syntax-heading3-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading3-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading4,
        color: "var(--ink-internal-syntax-heading4-color)",
        fontSize: "var(--ink-internal-syntax-heading4-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading4-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading5,
        color: "var(--ink-internal-syntax-heading5-color)",
        fontSize: "var(--ink-internal-syntax-heading5-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading5-font-weight)",
        position: "relative",
      },
      {
        tag: tags.heading6,
        color: "var(--ink-internal-syntax-heading6-color)",
        fontSize: "var(--ink-internal-syntax-heading6-font-size)",
        fontWeight: "var(--ink-internal-syntax-heading6-font-weight)",
        position: "relative",
      },
      { tag: tags.keyword, color: "var(--ink-internal-syntax-keyword-color)" },
      { tag: tags.number, color: "var(--ink-internal-syntax-number-color)" },
      {
        tag: tags.operator,
        color: "var(--ink-internal-syntax-operator-color)",
      },
      {
        tag: tags.punctuation,
        color: "var(--ink-internal-syntax-punctuation-color)",
      },
      {
        tag: tags.link,
        textDecoration: "underline",
        textDecorationStyle: "dotted",
        wordBreak: "break-all",
      },
      {
        tag: tags.url,
        wordBreak: "break-all",
      },
      { tag: tags.string, color: "var(--ink-internal-syntax-string-color)" },
      {
        tag: tags.special(tags.string),
        color: "var(--ink-internal-syntax-string-special-color)",
      },
      {
        tag: tags.processingInstruction,
        color: "var(--ink-internal-syntax-processing-instruction-color)",
      },
    ]),
  );
};

export const inkMdeClass = (): Extension => {
  return [
    EditorView.editorAttributes.of({
      class: "ink-mde-container",
    }),
    EditorView.contentAttributes.of({
      class: "ink-mde-editor-content",
    }),
  ];
};
