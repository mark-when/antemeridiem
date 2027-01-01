import { HighlightStyle } from "@codemirror/language";
import { tags } from "@lezer/highlight";

export const lightHighlightStyle = HighlightStyle.define([
  { tag: tags.meta, color: "var(--mw-syntax-muted, #71717a)" },
  {
    tag: tags.link,
    color: "var(--mw-syntax-link, #2563eb)",
    textDecoration: "underline",
  },
  {
    tag: tags.heading,
    color: "var(--mw-syntax-heading, #18181b)",
    textDecoration: "underline",
    fontWeight: "bold",
  },
  { tag: tags.emphasis, fontStyle: "italic" },
  { tag: tags.strong, fontWeight: "bold" },
  { tag: tags.strikethrough, textDecoration: "line-through" },
  { tag: tags.keyword, color: "var(--mw-syntax-section, #6b21a8)" },
  {
    tag: [
      tags.atom,
      tags.bool,
      tags.url,
      tags.contentSeparator,
      tags.labelName,
    ],
    color: "var(--mw-syntax-tag, #1e40af)",
  },
  {
    tag: [tags.literal, tags.inserted],
    color: "var(--mw-status-success, #15803d)",
  },
  {
    tag: [tags.string, tags.deleted],
    color: "var(--mw-status-error, #dc2626)",
  },
  {
    tag: [tags.regexp, tags.escape, tags.special(tags.string)],
    color: "var(--mw-syntax-recurrence, #c2410c)",
  },
  {
    tag: tags.definition(tags.variableName),
    color: "var(--mw-syntax-link, #2563eb)",
  },
  {
    tag: tags.local(tags.variableName),
    color: "var(--mw-syntax-section, #6b21a8)",
  },
  {
    tag: [tags.typeName, tags.namespace],
    color: "var(--mw-status-success, #15803d)",
  },
  { tag: tags.className, color: "var(--mw-status-info, #1d4ed8)" },
  {
    tag: [tags.special(tags.variableName), tags.macroName],
    color: "var(--mw-syntax-section, #6b21a8)",
  },
  {
    tag: tags.definition(tags.propertyName),
    color: "var(--mw-syntax-tag, #1e40af)",
  },
  { tag: tags.comment, color: "var(--mw-syntax-comment, #71717a)" },
  { tag: tags.invalid, color: "var(--mw-status-error, #dc2626)" },
]);
