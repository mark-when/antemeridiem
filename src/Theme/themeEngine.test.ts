import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { COLORS, HUMAN_COLORS, parse } from "@markwhen/parser";
import {
  applyCssSnippetsToDocument,
  applyThemeCssToDocument,
  applyThemeToDocument,
  BUILTIN_THEMES,
  DEFAULT_DARK_TOKENS,
  DEFAULT_LIGHT_TOKENS,
  DEFAULT_THEME_CSS,
  DEFAULT_THEME_DEFINITION,
  getBuiltinTheme,
  injectViewProtocolV2ExportTheme,
  isSafeThemeModeEnabled,
  MW_TOKEN_NAMES,
  parseThemeDefinition,
  resolveThemeVariant,
  serializeThemeDefinition,
  toViewThemePayload,
} from "./index";
import { buildColorMap } from "@/core/colorMap";
import { useSettingsStore } from "@/Settings/settingsStore";

const here = dirname(fileURLToPath(import.meta.url));
const indexCssPath = resolve(here, "../index.css");

describe("Built-in themes & live theme application", () => {
  it("ships 6 curated built-in themes with valid light/dark variants and cohesive tagPalette", () => {
    expect(BUILTIN_THEMES.map((t) => t.id)).toEqual([
      "default",
      "paper",
      "solarized",
      "catppuccin",
      "nord",
      "high-contrast",
    ]);

    for (const theme of BUILTIN_THEMES) {
      const parsed = parseThemeDefinition(theme);
      expect(parsed.ok, `Theme ${theme.id} should parse cleanly`).toBe(true);
      if (!parsed.ok) continue;
      expect(parsed.warnings).toEqual([]);
      expect(theme.variants.light?.isDark).toBe(false);
      expect(theme.variants.dark?.isDark).toBe(true);
      expect(theme.variants.light?.tagPalette?.length).toBeGreaterThanOrEqual(6);
      expect(theme.variants.dark?.tagPalette?.length).toBeGreaterThanOrEqual(6);

      const resolvedLight = resolveThemeVariant(theme, "light");
      const resolvedDark = resolveThemeVariant(theme, "dark");
      expect(resolvedLight.isDark).toBe(false);
      expect(resolvedDark.isDark).toBe(true);
      expect(resolvedLight.tokens["bg-primary"]).toBeTruthy();
      expect(resolvedDark.tokens["bg-primary"]).toBeTruthy();
    }
  });

  it("applies --mw-* tokens, data-theme, .dark, color-scheme and cleans up stale custom vars", () => {
    const target = document.createElement("div");
    const customParsed = parseThemeDefinition({
      schemaVersion: 1,
      id: "custom-a",
      name: "Custom A",
      variants: {
        dark: {
          isDark: true,
          tokens: {
            "bg-primary": "#101014",
            "bg-secondary": "#08080c",
            "bg-elevated": "#1c1c24",
            "border-default": "#2d2d3a",
            "text-primary": "#f5f5fa",
            "text-muted": "#9999b3",
            accent: "#89b4fa",
            "custom-glow": "#ff00ff",
          },
        },
      },
    });
    expect(customParsed.ok).toBe(true);
    if (!customParsed.ok) return;

    const resolvedDark = resolveThemeVariant(customParsed.value, "dark");
    applyThemeToDocument(resolvedDark, target);

    expect(target.dataset.theme).toBe("dark");
    expect(target.dataset.mwTheme).toBe("custom-a:dark");
    expect(target.classList.contains("dark")).toBe(true);
    expect(target.style.colorScheme).toBe("dark");
    expect(target.style.getPropertyValue("--mw-bg-primary")).toBe("#101014");
    expect(target.style.getPropertyValue("--mw-custom-glow")).toBe("#ff00ff");

    // Switching to Default Light removes stale custom var and updates attributes
    const resolvedLight = resolveThemeVariant(DEFAULT_THEME_DEFINITION, "light");
    applyThemeToDocument(resolvedLight, target);

    expect(target.dataset.theme).toBe("light");
    expect(target.classList.contains("dark")).toBe(false);
    expect(target.style.colorScheme).toBe("light");
    expect(target.style.getPropertyValue("--mw-custom-glow")).toBe("");
    expect(target.style.getPropertyValue("--mw-bg-primary")).toBe("#ffffff");
  });

  it("keeps index.css :where(:root) and :where(:root.dark) in exact parity with DEFAULT_LIGHT_TOKENS / DEFAULT_DARK_TOKENS", () => {
    const css = readFileSync(indexCssPath, "utf8");
    const lightBlock = css.match(/:where\(:root\)\s*\{([\s\S]*?)\}/)?.[1];
    const darkBlock = css.match(/:where\(:root\.dark\)\s*\{([\s\S]*?)\}/)?.[1];

    expect(lightBlock).toBeTruthy();
    expect(darkBlock).toBeTruthy();

    for (const token of MW_TOKEN_NAMES) {
      expect(lightBlock).toContain(`--mw-${token}: ${DEFAULT_LIGHT_TOKENS[token]};`);
      expect(darkBlock).toContain(`--mw-${token}: ${DEFAULT_DARK_TOKENS[token]};`);
    }

    // Default Dark tab + pane parity
    expect(DEFAULT_DARK_TOKENS["bg-secondary"]).toBe("#18181b");
    expect(DEFAULT_DARK_TOKENS["sidebar-bg"]).toBe("#18181b");
    expect(DEFAULT_DARK_TOKENS["tab-bg"]).toBe("#121215");
    for (const token of [
      "bg-primary",
      "tab-active-bg",
      "editor-bg",
      "editor-gutter-bg",
      "timeline-bg",
      "calendar-bg",
      "resume-bg",
      "toolbar-bg",
    ] as const) {
      expect(DEFAULT_DARK_TOKENS[token]).toBe("#27272a");
    }

    // Default Light tab + pane parity
    expect(DEFAULT_LIGHT_TOKENS["bg-primary"]).toBe("#ffffff");
    expect(DEFAULT_LIGHT_TOKENS["tab-active-bg"]).toBe("#ffffff");
    expect(DEFAULT_LIGHT_TOKENS["bg-secondary"]).toBe("#f4f4f5");
    expect(DEFAULT_LIGHT_TOKENS["tab-bg"]).toBe("#e4e4e7");
  });

  it("injects theme companion CSS into <style data-mw-theme-css> before <style data-mw-snippets> and cleans up on switch or safeMode", () => {
    document.head.querySelector("style[data-mw-theme]")?.remove();
    document.head.querySelector("style[data-mw-theme-css]")?.remove();
    document.head.querySelector("style[data-mw-snippets]")?.remove();

    applyThemeToDocument(
      resolveThemeVariant(DEFAULT_THEME_DEFINITION, "dark"),
      document.documentElement,
    );

    applyCssSnippetsToDocument(
      [
        {
          id: "web:1",
          name: "Compact",
          enabled: true,
          css: ":root { --mw-radius-md: 2px; }",
          source: "web-storage",
        },
        {
          id: "web:2",
          name: "Disabled",
          enabled: false,
          css: "body { opacity: 0; }",
          source: "web-storage",
        },
      ],
      {
        targetDocument: document,
        companionCss: [DEFAULT_THEME_CSS],
      },
    );

    const themeVarsEl = document.head.querySelector("style[data-mw-theme]");
    const themeCssEl = document.head.querySelector("style[data-mw-theme-css]");
    const snippetsEl = document.head.querySelector("style[data-mw-snippets]");

    expect(themeVarsEl).not.toBeNull();
    expect(themeCssEl).not.toBeNull();
    expect(snippetsEl).not.toBeNull();

    // Cascade ordering: tokens -> theme CSS -> user snippets
    const headChildren = Array.from(document.head.children);
    expect(headChildren.indexOf(themeVarsEl!)).toBeLessThan(
      headChildren.indexOf(themeCssEl!),
    );
    expect(headChildren.indexOf(themeCssEl!)).toBeLessThan(
      headChildren.indexOf(snippetsEl!),
    );

    expect(themeCssEl?.textContent).toContain('[data-mw-tab][data-mw-active="true"]');
    expect(snippetsEl?.textContent).toContain("--mw-radius-md: 2px");
    expect(snippetsEl?.textContent).not.toContain('[data-mw-tab][data-mw-active="true"]');
    expect(snippetsEl?.textContent).not.toContain("opacity: 0");

    // Switching to a theme without companion CSS removes <style data-mw-theme-css> while keeping snippets
    applyCssSnippetsToDocument(
      [
        {
          id: "web:1",
          name: "Compact",
          enabled: true,
          css: ":root { --mw-radius-md: 2px; }",
          source: "web-storage",
        },
      ],
      { targetDocument: document, companionCss: [] },
    );
    expect(document.head.querySelector("style[data-mw-theme-css]")).toBeNull();
    expect(document.head.querySelector("style[data-mw-snippets]")).not.toBeNull();

    // Re-applying built-in theme CSS directly inserts before snippets
    applyThemeCssToDocument([DEFAULT_THEME_CSS], { targetDocument: document });
    const reinsertedThemeCss = document.head.querySelector("style[data-mw-theme-css]");
    const currentSnippets = document.head.querySelector("style[data-mw-snippets]");
    expect(reinsertedThemeCss).not.toBeNull();
    expect(Array.from(document.head.children).indexOf(reinsertedThemeCss!)).toBeLessThan(
      Array.from(document.head.children).indexOf(currentSnippets!),
    );

    // Safe mode removes both <style data-mw-theme-css> and <style data-mw-snippets> immediately
    applyCssSnippetsToDocument(
      [
        {
          id: "web:1",
          name: "Compact",
          enabled: true,
          css: ":root { --mw-radius-md: 2px; }",
          source: "web-storage",
        },
      ],
      {
        targetDocument: document,
        companionCss: [DEFAULT_THEME_CSS],
        safeMode: true,
      },
    );
    expect(document.head.querySelector("style[data-mw-theme-css]")).toBeNull();
    expect(document.head.querySelector("style[data-mw-snippets]")).toBeNull();
  });

  it("omits internal built-in css field when serializing theme.json exports", () => {
    const exported = JSON.parse(serializeThemeDefinition(DEFAULT_THEME_DEFINITION));
    expect(exported.id).toBe("default");
    expect(exported.css).toBeUndefined();
  });

  it("detects safe theme mode from ?safeTheme=1 or electron envVars", () => {
    expect(isSafeThemeModeEnabled({ search: "", electronSafeTheme: false })).toBe(
      false,
    );
    expect(
      isSafeThemeModeEnabled({ search: "?safeTheme=1", electronSafeTheme: false }),
    ).toBe(true);
    expect(
      isSafeThemeModeEnabled({
        search: "?foo=bar&safeTheme=true",
        electronSafeTheme: false,
      }),
    ).toBe(true);
    expect(
      isSafeThemeModeEnabled({ search: "", electronSafeTheme: true }),
    ).toBe(true);
  });

  it("embeds View Protocol v2 theme, document, and inline :root --mw-* CSS variables in exported HTML", () => {
    const catppuccin = getBuiltinTheme("catppuccin")!;
    const resolved = resolveThemeVariant(catppuccin, "dark");
    const themePayload = toViewThemePayload(resolved);
    const template =
      '<!doctype html><html><head><meta charset="utf-8"><title>Test</title></head><body><script>console.log(1)</script></body></html>';

    const exported = injectViewProtocolV2ExportTheme(template, {
      theme: themePayload,
      document: {
        key: "doc:1",
        rawText: "2026-01-01: </script> launch",
        parsed: { header: {}, events: { children: [] } },
        colorMap: { default: {} },
      },
    });

    expect(exported).toContain('<html data-theme="dark" class="dark">');
    expect(exported).toContain("<style data-mw-theme>:root {");
    expect(exported).toContain("--mw-bg-primary: #1e1e2e;");
    expect(exported).toContain("window.__markwhen_initial_theme = ");
    expect(exported).toContain("window.__markwhen_initial_document = ");
    // Closing script tags inside rawText are escaped safely
    expect(exported).toContain("\\u003c/script\\u003e");
  });
});

describe("buildColorMap tagPalette integration", () => {
  it("uses optional theme tagPalette for auto-assigned tags while preserving explicit #tag: color frontmatter", () => {
    const parsed = parse(
      [
        "---",
        "#explicitHex: #ff00aa",
        "#explicitName: blue",
        "---",
        "2026-01-01: Work #explicitHex #explicitName #autoA #autoB",
      ].join("\n"),
    );

    const catppuccinDark = getBuiltinTheme("catppuccin")!.variants.dark!;
    const colorMap = buildColorMap(parsed, [], catppuccinDark.tagPalette);

    expect(colorMap.default.explicitHex).toBe("255, 0, 170");
    expect(colorMap.default.explicitName).toBe(
      COLORS[HUMAN_COLORS.indexOf("blue")],
    );
    // #89b4fa -> "137, 180, 250", #a6e3a1 -> "166, 227, 161"
    expect(colorMap.default.autoA).toBe("137, 180, 250");
    expect(colorMap.default.autoB).toBe("166, 227, 161");
  });
});

describe("settingsStore theming & migration", () => {
  const storageMap = new Map<string, string>();

  beforeEach(() => {
    storageMap.clear();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storageMap.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storageMap.set(key, String(value));
      },
      removeItem: (key: string) => {
        storageMap.delete(key);
      },
      clear: () => {
        storageMap.clear();
      },
    });
    delete window.envVars;
    setActivePinia(createPinia());
  });

  it("migrates legacy settings.theme cleanly to appearanceMode and default light/dark theme IDs", () => {
    localStorage.setItem(
      "settings",
      JSON.stringify({
        version: 1,
        theme: "Dark",
      }),
    );

    const store = useSettingsStore();
    expect(store.appearanceMode).toBe("Dark");
    expect(store.theme).toBe("Dark");
    expect(store.lightThemeId).toBe("default");
    expect(store.darkThemeId).toBe("default");
    expect(store.inferredDarkMode).toBe(true);
    expect(store.resolvedTheme.id).toBe("default");
    expect(store.resolvedTheme.variant).toBe("dark");
  });

  it("supports paired System themes, independent overrides, accent override, custom import, snippets, and one-action reset", () => {
    const store = useSettingsStore();
    store.appearanceMode = "System";

    // Auto-pairs when lightThemeId === darkThemeId
    store.selectLightTheme("solarized", { autoPair: true });
    expect(store.lightThemeId).toBe("solarized");
    expect(store.darkThemeId).toBe("solarized");

    // Allows independent dark choice (e.g. Paper for day, Nord for night)
    store.selectLightTheme("paper", { autoPair: true });
    expect(store.lightThemeId).toBe("paper");
    expect(store.darkThemeId).toBe("paper");
    store.selectDarkTheme("nord", { autoPair: false });
    expect(store.lightThemeId).toBe("paper");
    expect(store.darkThemeId).toBe("nord");

    // Accent override applies onto resolvedTheme
    store.setAccentOverride("#7c3aed");
    expect(store.resolvedTheme.tokens.accent).toBe("#7c3aed");

    // Custom theme import & rejection of reserved "default"
    const rejected = store.importCustomTheme({
      schemaVersion: 1,
      id: "default",
      name: "Fake Default",
      variants: { light: { isDark: false, tokens: {} } },
    });
    expect(rejected.ok).toBe(false);

    const imported = store.importCustomTheme(
      JSON.stringify({
        schemaVersion: 1,
        id: "forest-custom",
        name: "Forest Custom",
        variants: {
          light: {
            isDark: false,
            tokens: {
              "bg-primary": "#f5faf5",
              "bg-secondary": "#eaf4ea",
              "bg-elevated": "#ffffff",
              "border-default": "#cfe3cf",
              "text-primary": "#163016",
              "text-muted": "#4d6b4d",
              accent: "#2e7d32",
            },
          },
        },
      }),
    );
    expect(imported.ok).toBe(true);
    expect(store.customThemes.some((t) => t.id === "forest-custom")).toBe(true);

    // Web CSS snippet CRUD & reset
    const snip = store.upsertWebCssSnippet({
      name: "Tight Tabs",
      css: "[data-mw-region='tabs'] { font-size: 12px; }",
    });
    expect(store.enabledCssSnippets).toHaveLength(1);
    expect(store.enabledCssSnippets[0].id).toBe(snip.id);

    store.resetThemeAndDisableSnippets();
    expect(store.lightThemeId).toBe("default");
    expect(store.darkThemeId).toBe("default");
    expect(store.accentOverride).toBeNull();
    expect(store.enabledCssSnippets).toHaveLength(0);
  });

  it("bypasses custom themes and CSS snippets when Electron safeTheme flag is enabled", () => {
    window.envVars = { isElectron: true, safeTheme: true };
    localStorage.setItem(
      "settings",
      JSON.stringify({
        version: 2,
        appearanceMode: "Dark",
        darkThemeId: "nord",
        accentOverride: "#ff0000",
        cssSnippets: [{ id: "web:1", name: "Broken", css: "body{display:none}" }],
        enabledSnippetIds: { "web:1": true },
      }),
    );

    const store = useSettingsStore();
    expect(store.safeThemeMode).toBe(true);
    expect(store.resolvedTheme.id).toBe("default");
    expect(store.resolvedTheme.tokens.accent).toBe("#598f58");
    expect(store.enabledCssSnippets).toEqual([]);
    expect(store.activeThemeCompanionCss).toEqual([]);
  });

  it("exposes Default theme built-in CSS via activeThemeCompanionCss and clears it on non-Default themes", () => {
    const store = useSettingsStore();
    store.appearanceMode = "Dark";

    expect(store.activeThemeId).toBe("default");
    expect(store.activeThemeCompanionCss).toEqual([DEFAULT_THEME_CSS]);

    store.selectDarkTheme("catppuccin", { autoPair: false });
    expect(store.activeThemeId).toBe("catppuccin");
    expect(store.activeThemeCompanionCss).toEqual([]);

    store.selectDarkTheme("default", { autoPair: false });
    expect(store.activeThemeCompanionCss).toEqual([DEFAULT_THEME_CSS]);
  });

  it("subscribes to desktop theme & snippet hot-reload events cleanly", async () => {
    let themesCb: ((snap: any) => void) | undefined;
    let snippetsCb: ((snap: any) => void) | undefined;
    const unsubThemes = vi.fn();
    const unsubSnippets = vi.fn();

    window.electronAPI = {
      onDeepLink: () => () => {},
      listThemes: vi.fn().mockResolvedValue({
        folderPath: "/tmp/themes",
        themes: [],
        errors: [],
      }),
      listSnippets: vi.fn().mockResolvedValue({
        folderPath: "/tmp/snippets",
        snippets: [],
        errors: [],
      }),
      onThemesChanged: vi.fn((cb) => {
        themesCb = cb;
        return unsubThemes;
      }),
      onSnippetsChanged: vi.fn((cb) => {
        snippetsCb = cb;
        return unsubSnippets;
      }),
    };

    const store = useSettingsStore();
    const dispose = store.initDesktopTheming();
    await Promise.resolve();

    themesCb?.({
      folderPath: "/tmp/themes",
      themes: [
        {
          definition: {
            schemaVersion: 1,
            id: "hot-reload-theme",
            name: "Hot Reload",
            variants: {
              dark: {
                isDark: true,
                tokens: {
                  "bg-primary": "#111827",
                  "bg-secondary": "#0f172a",
                  "bg-elevated": "#1e293b",
                  "border-default": "#334155",
                  "text-primary": "#f8fafc",
                  "text-muted": "#94a3b8",
                  accent: "#38bdf8",
                },
              },
            },
          },
          companionCss: ".hot { color: red; }",
          sourcePath: "/tmp/themes/hot.theme.json",
          warnings: [],
        },
      ],
      errors: [],
    });

    snippetsCb?.({
      folderPath: "/tmp/snippets",
      snippets: [
        {
          id: "desktop:compact.css",
          name: "compact",
          fileName: "compact.css",
          css: ":root { --mw-radius-sm: 1px; }",
          sourcePath: "/tmp/snippets/compact.css",
        },
      ],
      errors: [],
    });

    expect(
      store.themeCatalog.some((e) => e.definition.id === "hot-reload-theme"),
    ).toBe(true);
    expect(store.allCssSnippets.map((s) => s.id)).toContain(
      "desktop:compact.css",
    );

    dispose();
    expect(unsubThemes).toHaveBeenCalledTimes(1);
    expect(unsubSnippets).toHaveBeenCalledTimes(1);
    delete window.electronAPI;
  });
});
