import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  isSafeCssTokenValue,
  MW_CALENDAR_TOKENS,
  MW_EDITOR_TOKENS,
  MW_REQUIRED_CORE_TOKENS,
  MW_RESUME_TOKENS,
  MW_TIMELINE_TOKENS,
  MW_TOKEN_NAMES,
  parseThemeDefinition,
  parseThemeExtensionManifest,
  resolveThemeVariant,
  toViewThemePayload,
} from "../../src/Theme";

const THEMES_DIR = path.dirname(fileURLToPath(import.meta.url));
const BENCHMARK_PACKS = ["minimal", "things", "anuppuccin", "border"] as const;

const CANONICAL_MW_REGIONS = new Set([
  "sidebar",
  "tabs",
  "toolbar",
  "editor",
  "view",
  "right-sidebar",
  "dialog",
]);

const UNSAFE_CSS_PATTERNS: ReadonlyArray<{ label: string; re: RegExp }> = [
  { label: "@import directive", re: /@import\b/i },
  { label: "url() reference", re: /\burl\s*\(/i },
  { label: "CSS expression()", re: /\bexpression\s*\(/i },
  { label: "javascript: URI", re: /javascript:/i },
  { label: "IE behavior property", re: /\bbehavior\s*:/i },
  { label: "-moz-binding property", re: /-moz-binding\s*:/i },
];

const HARDCODED_COLOR_RE =
  /#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\s*\(/i;

const stripCssComments = (css: string): string =>
  css.replace(/\/\*[\s\S]*?\*\//g, "");

const hasBalancedBraces = (css: string): boolean => {
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
};

describe("Obsidian theme emulation & validation benchmark packs", () => {
  for (const packName of BENCHMARK_PACKS) {
    describe(`pack: ${packName}`, () => {
      const packDir = path.join(THEMES_DIR, packName);
      const manifestPath = path.join(packDir, "manifest.json");

      it("provides a valid Phase 3 ThemeExtensionManifest with existing safe paths", () => {
        expect(fs.existsSync(manifestPath)).toBe(true);
        const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        const parsed = parseThemeExtensionManifest(rawManifest);

        expect(parsed.ok).toBe(true);
        if (!parsed.ok) return;
        expect(parsed.warnings).toEqual([]);
        expect(parsed.value.contributions.themes.length).toBeGreaterThanOrEqual(
          1
        );

        for (const contribution of parsed.value.contributions.themes) {
          const resolvedThemePath = path.resolve(packDir, contribution.path);
          expect(resolvedThemePath.startsWith(packDir + path.sep)).toBe(true);
          expect(fs.existsSync(resolvedThemePath)).toBe(true);

          if (contribution.cssPath) {
            const resolvedCssPath = path.resolve(packDir, contribution.cssPath);
            expect(resolvedCssPath.startsWith(packDir + path.sep)).toBe(true);
            expect(fs.existsSync(resolvedCssPath)).toBe(true);
          }
        }
      });

      it("validates theme.json with zero errors, zero warnings, full surface coverage, and cohesive tagPalette", () => {
        const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        const parsedManifest = parseThemeExtensionManifest(rawManifest);
        expect(parsedManifest.ok).toBe(true);
        if (!parsedManifest.ok) return;

        for (const contribution of parsedManifest.value.contributions.themes) {
          const themePath = path.resolve(packDir, contribution.path);
          const rawTheme = JSON.parse(fs.readFileSync(themePath, "utf8"));
          const parsedTheme = parseThemeDefinition(rawTheme);

          expect(parsedTheme.ok).toBe(true);
          if (!parsedTheme.ok) return;
          expect(parsedTheme.warnings).toEqual([]);

          const { light, dark } = parsedTheme.value.variants;
          expect(light).toBeDefined();
          expect(dark).toBeDefined();
          if (!light || !dark) return;

          expect(light.isDark).toBe(false);
          expect(dark.isDark).toBe(true);
          expect(light.tokens["bg-primary"]).not.toBe(
            dark.tokens["bg-primary"]
          );

          for (const variant of [light, dark]) {
            for (const key of MW_REQUIRED_CORE_TOKENS) {
              expect(variant.tokens[key]).toBeTruthy();
            }
            for (const key of MW_EDITOR_TOKENS) {
              expect(variant.tokens[key]).toBeTruthy();
            }
            for (const key of MW_TIMELINE_TOKENS) {
              expect(variant.tokens[key]).toBeTruthy();
            }
            for (const key of MW_CALENDAR_TOKENS) {
              expect(variant.tokens[key]).toBeTruthy();
            }
            for (const key of MW_RESUME_TOKENS) {
              expect(variant.tokens[key]).toBeTruthy();
            }
            expect(variant.tagPalette?.length).toBeGreaterThanOrEqual(6);
          }
        }
      });

      it("resolves both light and dark variants cleanly with resolveThemeVariant() and accent overrides", () => {
        const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        const parsedManifest = parseThemeExtensionManifest(rawManifest);
        expect(parsedManifest.ok).toBe(true);
        if (!parsedManifest.ok) return;

        for (const contribution of parsedManifest.value.contributions.themes) {
          const themePath = path.resolve(packDir, contribution.path);
          const rawTheme = JSON.parse(fs.readFileSync(themePath, "utf8"));
          const parsedTheme = parseThemeDefinition(rawTheme);
          expect(parsedTheme.ok).toBe(true);
          if (!parsedTheme.ok) return;

          for (const variantKey of ["light", "dark"] as const) {
            const resolved = resolveThemeVariant(parsedTheme.value, variantKey);
            expect(resolved.warnings).toEqual([]);
            expect(resolved.variant).toBe(variantKey);
            expect(resolved.isDark).toBe(variantKey === "dark");
            expect(resolved.colorScheme).toBe(variantKey);
            expect(Object.keys(resolved.customTokens)).toEqual([]);
            expect(resolved.tagPalette?.length).toBeGreaterThanOrEqual(6);

            for (const tokenName of MW_TOKEN_NAMES) {
              const value = resolved.tokens[tokenName];
              expect(value).toBeTruthy();
              expect(isSafeCssTokenValue(value)).toBe(true);
            }

            const viewPayload = toViewThemePayload(resolved);
            expect(viewPayload.id).toBe(
              `${parsedTheme.value.id}:${variantKey}`
            );
            expect(viewPayload.isDark).toBe(variantKey === "dark");
            expect(Object.keys(viewPayload.tokens).length).toBe(
              MW_TOKEN_NAMES.length
            );

            const overridden = resolveThemeVariant(
              parsedTheme.value,
              variantKey,
              { accentOverride: "#0ea5e9" }
            );
            expect(overridden.warnings).toEqual([]);
            expect(overridden.tokens.accent).toBe("#0ea5e9");
            expect(overridden.tokens["ring-focus"]).toBe("#0ea5e9");
          }
        }
      });

      it("keeps companion theme.css safe, token-driven, region-scoped, and protective of guarded dialogs", () => {
        const rawManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
        const parsedManifest = parseThemeExtensionManifest(rawManifest);
        expect(parsedManifest.ok).toBe(true);
        if (!parsedManifest.ok) return;

        for (const contribution of parsedManifest.value.contributions.themes) {
          if (!contribution.cssPath) continue;
          const cssPath = path.resolve(packDir, contribution.cssPath);
          const rawCss = fs.readFileSync(cssPath, "utf8");
          const css = stripCssComments(rawCss);

          expect(css.trim().length).toBeGreaterThan(0);
          expect(hasBalancedBraces(css)).toBe(true);

          for (const { label, re } of UNSAFE_CSS_PATTERNS) {
            expect(css, `${packName} theme.css must not contain ${label}`).not.toMatch(
              re
            );
          }

          // All color values must come from --mw-* tokens so light/dark and accent overrides work.
          expect(css).toMatch(/var\(--mw-[a-z0-9-]+\)/);
          expect(css).not.toMatch(HARDCODED_COLOR_RE);

          // Every CSS rule must reference canonical [data-mw-region="..."] hooks.
          const regionMatches = [
            ...css.matchAll(/\[data-mw-region="([^"]+)"\]/g),
          ];
          expect(regionMatches.length).toBeGreaterThan(0);
          for (const match of regionMatches) {
            expect(CANONICAL_MW_REGIONS.has(match[1])).toBe(true);
          }

          // Protected dialogs/auth surfaces must never be directly targeted or hidden.
          const ruleBlocks = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
          expect(ruleBlocks.length).toBeGreaterThan(0);
          for (const [, rawSelector, body] of ruleBlocks) {
            const selectors = rawSelector
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean);

            for (const selector of selectors) {
              expect(selector).toMatch(/\[data-mw-region="[^"]+"\]/);

              if (selector.includes('data-mw-region="dialog"')) {
                expect(selector).toContain(":not([data-mw-protected])");
              }

              // Never directly style [data-mw-protected] outside :not(...)
              const withoutNotProtected = selector.replace(
                /:not\(\[data-mw-protected(?:=[^\]]+)?\]\)/g,
                ""
              );
              expect(withoutNotProtected).not.toContain("data-mw-protected");
            }

            // Never hide layout regions or dialogs.
            expect(body).not.toMatch(/\bdisplay\s*:\s*none\b/i);
            expect(body).not.toMatch(/\bvisibility\s*:\s*hidden\b/i);
            expect(body).not.toMatch(/\bopacity\s*:\s*0(?:\.0+)?\s*(?:;|$)/i);
            expect(body).not.toMatch(/\bpointer-events\s*:\s*none\b/i);
          }
        }
      });
    });
  }
});
