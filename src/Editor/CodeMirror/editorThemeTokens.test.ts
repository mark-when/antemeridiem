import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
} from "@/Theme/defaultTheme";
import { MW_EDITOR_TOKENS } from "@/Theme/tokens";

const here = dirname(fileURLToPath(import.meta.url));
const editorStylePath = resolve(here, "../../../../editor/src/style.css");

const walkFiles = (dir: string): string[] => {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (/\.(vue|ts|css)$/.test(entry) && !entry.endsWith(".test.ts")) {
      results.push(full);
    }
  }
  return results;
};

describe("Editor & CodeMirror --mw-* theme token unification", () => {
  it("defines all canonical --mw-editor-* and --mw-syntax-* fallbacks in @markwhen/editor/src/style.css", () => {
    if (!existsSync(editorStylePath)) {
      return;
    }
    const css = readFileSync(editorStylePath, "utf8");
    const lightBlockMatch = css.match(/:root\s*\{([\s\S]*?)\}/);
    const darkBlockMatch = css.match(
      /:root\[data-theme="dark"\]\s*\{([\s\S]*?)\}/,
    );

    expect(lightBlockMatch).not.toBeNull();
    expect(darkBlockMatch).not.toBeNull();

    const lightBlock = lightBlockMatch![1];
    const darkBlock = darkBlockMatch![1];

    for (const token of MW_EDITOR_TOKENS) {
      expect(lightBlock).toContain(
        `--mw-${token}: ${DEFAULT_LIGHT_TOKENS[token]};`,
      );
      expect(darkBlock).toContain(
        `--mw-${token}: ${DEFAULT_DARK_TOKENS[token]};`,
      );
    }

    expect(css).not.toMatch(
      /--(?:background|foreground|gutter|tooltip-|message-)/,
    );
    expect(css).not.toMatch(/(^|[^a-zA-Z0-9-])--syntax-/m);
  });

  it("consumes canonical --mw-editor-* / --mw-syntax-* tokens in CodeMirror.vue with no dark: or zinc/slate color classes", () => {
    const codeMirrorFiles = walkFiles(here);
    expect(codeMirrorFiles.length).toBeGreaterThan(0);

    for (const file of codeMirrorFiles) {
      const content = readFileSync(file, "utf8");
      expect(
        content,
        `${file} should not contain dark: utility classes`,
      ).not.toMatch(/\bdark:[a-z]/);
      expect(
        content,
        `${file} should not contain hardcoded zinc-* or slate-* classes`,
      ).not.toMatch(/\b(?:zinc|slate)-\d{2,3}\b/);
    }

    const codeMirrorVue = readFileSync(join(here, "CodeMirror.vue"), "utf8");
    for (const token of [
      "editor-bg",
      "editor-fg",
      "editor-gutter-bg",
      "editor-gutter-fg",
      "editor-cursor",
      "editor-selection",
      "editor-active-line",
      "editor-tooltip-bg",
      "editor-tooltip-fg",
      "editor-tooltip-border",
      "editor-tooltip-selected-bg",
      "editor-tooltip-selected-fg",
      "syntax-date",
      "syntax-recurrence",
      "syntax-section",
      "syntax-tag",
      "syntax-list",
      "syntax-key",
      "syntax-value",
      "syntax-comment",
      "syntax-muted",
      "syntax-link",
      "syntax-code-bg",
      "syntax-heading",
      "syntax-blockquote-border",
    ]) {
      expect(codeMirrorVue).toContain(`--mw-${token}`);
    }
  });
});
