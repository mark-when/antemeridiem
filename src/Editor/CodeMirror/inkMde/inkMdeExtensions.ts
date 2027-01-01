import { history } from "@codemirror/commands";
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightSpecialChars,
} from "@codemirror/view";
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { yamlFrontmatter } from "@codemirror/lang-yaml";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import { tags as t } from "@lezer/highlight";
import {
  inkMdeBlockquote,
  inkMdeCode,
  inkMdeImages,
  inkMdeLinks,
  inkMdeLists,
} from "./inkMde";
import {
  inkMdeAutocomplete,
  inkMdeAppearance,
  inkMdeClass,
  inkMdeFrontmatterMonospace,
  inkMdeIndentWithTab,
  inkMdePlaceholder,
  inkMdeSearch,
  inkMdeSpellcheck,
  inkMdeTheme,
} from "./inkMdeExtras";
import { inkMdeCodeBlockRenderer } from "./inkMdeCodeBlockRenderer";
import type { Extension } from "@codemirror/state";

const baseHighlight = HighlightStyle.define([
  { tag: t.heading, fontWeight: "700" },
  { tag: t.link, textDecoration: "underline" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strong, fontWeight: "700" },
  {
    tag: t.monospace,
    backgroundColor: "var(--mw-syntax-code-bg, rgba(228, 228, 231, 0.6))",
  },
]);

type InkMdeOptions = {
  placeholder?: string;
  isDark?: boolean;
  enableCodeBlockRendering?: boolean;
};

export const createInkMdeMarkdownExtensions = (
  options: InkMdeOptions = {},
): Extension[] => {
  const {
    placeholder = "Start writing…",
    isDark = false,
    enableCodeBlockRendering = true,
  } = options;
  const md = markdown({
    base: markdownLanguage,
    codeLanguages: languages,
    addKeymap: true,
  });

  const extensions: Extension[] = [
    history(),
    drawSelection(),
    dropCursor(),
    highlightSpecialChars(),
    inkMdeClass(),
    inkMdeAppearance(isDark),
    inkMdeFrontmatterMonospace(),
    inkMdeTheme(),
    indentOnInput(),
    bracketMatching(),
    inkMdeAutocomplete(),
    inkMdeIndentWithTab({ tab: false, shiftTab: true }),
    inkMdeSpellcheck(),
    inkMdeSearch(),
    EditorView.lineWrapping,
    inkMdePlaceholder(placeholder),
    yamlFrontmatter({ content: md }),
    syntaxHighlighting(baseHighlight),
    inkMdeLists({ task: true, bullet: true, number: true }),
    inkMdeBlockquote(),
    inkMdeCode(),
    inkMdeImages(),
    inkMdeLinks(),
  ];

  if (enableCodeBlockRendering) {
    extensions.push(inkMdeCodeBlockRenderer());
  }

  return extensions;
};

// Re-export for external use
export {
  toggleCodeBlockViewEffect,
  type CodeBlockRenderer,
  type InkMdeCodeBlockRendererOptions,
  registerCodeBlockRenderer,
  mermaidRenderer,
  markwhenJsonRenderer,
  markwhenTimelineRenderer,
} from "./inkMdeCodeBlockRenderer";
