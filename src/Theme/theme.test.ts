import { describe, expect, it } from "vitest";
import {
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
  DEFAULT_LAYOUT_TOKENS,
  DEFAULT_THEME_DEFINITION,
  generateAccentRamp,
  MW_TOKEN_NAMES,
  parseThemeDefinition,
  parseThemeExtensionManifest,
  pickContrastingTextColor,
  resolveThemeVariant,
  THEME_JSON_SCHEMA_V1,
  toViewThemePayload,
} from "./index";

describe("Theme token contract & schema", () => {
  it("contains unique canonical MW_TOKEN_NAMES", () => {
    expect(new Set(MW_TOKEN_NAMES).size).toBe(MW_TOKEN_NAMES.length);
  });

  it("validates Default theme definition and resolves Light/Dark variants cleanly", () => {
    const parsed = parseThemeDefinition(DEFAULT_THEME_DEFINITION);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);

    const light = resolveThemeVariant(parsed.value, "light");
    expect(light.isDark).toBe(false);
    expect(light.tokens["bg-primary"]).toBe(DEFAULT_LIGHT_TOKENS["bg-primary"]);
    expect(light.tokens.accent).toBe("#467445");

    const dark = resolveThemeVariant(parsed.value, "dark");
    expect(dark.isDark).toBe(true);
    expect(dark.tokens["bg-primary"]).toBe(DEFAULT_DARK_TOKENS["bg-primary"]);
    expect(dark.tokens.accent).toBe("#598f58");
  });

  it("resolves optional layout tokens independently in each variant", () => {
    const parsed = parseThemeDefinition({
      ...DEFAULT_THEME_DEFINITION,
      variants: {
        light: {
          isDark: false,
          tokens: {
            ...DEFAULT_LIGHT_TOKENS,
            "--mw-tab-width": "10rem",
            "tab-gap": "0",
            "editor-gutter-gap": "3px",
          },
        },
        dark: {
          isDark: true,
          tokens: {
            "bg-primary": "#111",
            "bg-secondary": "#222",
            "bg-elevated": "#333",
            "border-default": "#444",
            "text-primary": "#fff",
            "text-muted": "#ccc",
            accent: "#123456",
          },
        },
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.warnings).toEqual([]);
    const light = resolveThemeVariant(parsed.value, "light");
    expect(light.tokens).toMatchObject({
      "tab-width": "10rem",
      "tab-gap": "0px",
      "editor-gutter-gap": "3px",
    });
    expect(light.customTokens).toEqual({});
    expect(resolveThemeVariant(parsed.value, "dark").tokens).toMatchObject(
      DEFAULT_LAYOUT_TOKENS
    );
  });

  it.each(["-1rem", "12", "red", "20%", "auto", "1px 2px", "var(--unknown)"])(
    "ignores invalid layout length %s on import and direct resolution",
    (length) => {
      const theme = {
        ...DEFAULT_THEME_DEFINITION,
        variants: {
          light: {
            isDark: false,
            tokens: { ...DEFAULT_LIGHT_TOKENS, "tab-width": length },
          },
        },
      };
      const parsed = parseThemeDefinition(theme);
      expect(parsed.ok).toBe(true);
      if (!parsed.ok) return;
      expect(parsed.warnings).toEqual([expect.stringContaining("tab-width")]);
      expect(parsed.value.variants.light?.tokens).not.toHaveProperty("tab-width");
      const resolved = resolveThemeVariant(theme, "light");
      expect(resolved.tokens["tab-width"]).toBe(DEFAULT_LAYOUT_TOKENS["tab-width"]);
      expect(resolved.warnings).toEqual([expect.stringContaining("tab-width")]);
    }
  );

  it("parses minimal theme.json, derives downstream tokens, and drops unsafe CSS values", () => {
    const outcome = parseThemeDefinition({
      schemaVersion: 1,
      id: "solarized",
      name: "Solarized",
      variants: {
        light: {
          isDark: false,
          tokens: {
            "bg-primary": "#fdf6e3",
            "bg-secondary": "#eee8d5",
            "bg-elevated": "#ffffff",
            "border-default": "#d3cbb7",
            "text-primary": "#586e75",
            "text-muted": "#93a1a1",
            accent: "#268bd2",
            "custom-ribbon": "#cb4b16",
            "bad-injection": "url(https://evil.example/x.png)",
          },
          tagPalette: ["#268bd2", "#859900", "javascript:alert(1)"],
        },
      },
    });

    expect(outcome.ok).toBe(true);
    if (!outcome.ok) return;
    expect(outcome.warnings.some((w) => w.includes("bad-injection"))).toBe(true);
    expect(outcome.warnings.some((w) => w.includes("custom-ribbon"))).toBe(true);
    expect(outcome.value.variants.light?.tagPalette).toEqual([
      "#268bd2",
      "#859900",
    ]);

    const resolved = resolveThemeVariant(outcome.value, "light");
    // Surface-coupled derived tokens inherit from bg-primary / bg-secondary / text-primary
    expect(resolved.tokens["editor-bg"]).toBe("#fdf6e3");
    expect(resolved.tokens["sidebar-bg"]).toBe("#eee8d5");
    expect(resolved.tokens["timeline-bg"]).toBe("#fdf6e3");
    expect(resolved.tokens["calendar-grid-border"]).toBe("#d3cbb7");
    expect(resolved.tokens["editor-fg"]).toBe("#586e75");
    // Custom token preserved for CSS snippets & view payload
    expect(resolved.customTokens["custom-ribbon"]).toBe("#cb4b16");

    const viewPayload = toViewThemePayload(resolved);
    expect(viewPayload.id).toBe("solarized:light");
    expect(viewPayload.isDark).toBe(false);
    expect(viewPayload.tokens["bg-primary"]).toBe("#fdf6e3");
    expect(viewPayload.tokens["custom-ribbon"]).toBe("#cb4b16");
  });

  it("rejects structurally invalid theme definitions", () => {
    const badSchema = parseThemeDefinition({
      schemaVersion: 2,
      id: "bad id!",
      name: "",
      variants: {},
    });
    expect(badSchema.ok).toBe(false);
    if (badSchema.ok) return;
    expect(badSchema.errors.length).toBeGreaterThanOrEqual(4);
  });

  it("validates Phase 3 extension manifest and blocks path traversal", () => {
    const good = parseThemeExtensionManifest({
      id: "example.catppuccin",
      name: "Catppuccin",
      version: "1.0.0",
      apiVersion: "1.0",
      contributions: {
        themes: [
          {
            id: "catppuccin-mocha",
            label: "Catppuccin Mocha",
            appearance: "dark",
            path: "./themes/mocha.theme.json",
            cssPath: "./themes/mocha.css",
          },
        ],
      },
    });
    expect(good.ok).toBe(true);

    const traversal = parseThemeExtensionManifest({
      id: "evil.ext",
      name: "Evil",
      version: "1.0.0",
      apiVersion: "1.0",
      contributions: {
        themes: [
          {
            id: "escape",
            path: "../../etc/passwd",
          },
        ],
      },
    });
    expect(traversal.ok).toBe(false);
  });

  it("generates full accent ramp with WCAG-contrasting text-on-accent and applies user override", () => {
    const brightYellow = generateAccentRamp("#facc15", false);
    expect(brightYellow).not.toBeNull();
    expect(brightYellow?.["text-on-accent"]).toBe("#18181b");
    expect(pickContrastingTextColor("#1e3a8a")).toBe("#ffffff");

    const resolved = resolveThemeVariant(DEFAULT_THEME_DEFINITION, "dark", {
      accentOverride: "#7c3aed",
    });
    expect(resolved.tokens.accent).toBe("#7c3aed");
    expect(resolved.tokens["ring-focus"]).toBe("#7c3aed");
    expect(resolved.tokens["accent-500"]).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("exports a JSON schema covering all canonical MW_TOKEN_NAMES", () => {
    const schemaTokenKeys = Object.keys(
      THEME_JSON_SCHEMA_V1.$defs.variant.properties.tokens.properties
    );
    expect(schemaTokenKeys).toEqual([...MW_TOKEN_NAMES]);
  });
});
