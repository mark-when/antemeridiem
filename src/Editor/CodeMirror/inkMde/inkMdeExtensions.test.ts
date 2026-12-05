import { syntaxTree } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import { createDocumentExtensions } from "@markwhen/editor";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, it } from "vitest";
import { createInkMdeMarkdownExtensions } from "./inkMdeExtensions";

describe("Ink MDE Markdown extensions", () => {
  beforeEach(() => setActivePinia(createPinia()));

  it("parses fenced code blocks", () => {
    const state = EditorState.create({
      doc: "```js\nconst answer = 42\n```\n",
      extensions: createInkMdeMarkdownExtensions({
        enableCodeBlockRendering: false,
      }),
    });

    expect(() => syntaxTree(state)).not.toThrow();
  });

  it("parses shared Markwhen document extensions", () => {
    const state = EditorState.create({
      doc: "#Project\n\n2026-09-15: Milestone\n",
      extensions: createDocumentExtensions("markwhen"),
    });

    expect(() => syntaxTree(state)).not.toThrow();
  });
});
