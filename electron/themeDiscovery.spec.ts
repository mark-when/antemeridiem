import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  createDesktopThemeWatcher,
  getSnippetsDirectory,
  getThemesDirectory,
  scanSnippetsDirectory,
  scanThemesDirectory,
} from "./themeDiscovery";
import type {
  DesktopSnippetsSnapshot,
  DesktopThemesSnapshot,
} from "../src/types/desktopElectron";

const validThemeJson = (id: string, name: string, accent = "#268bd2") =>
  JSON.stringify(
    {
      schemaVersion: 1,
      id,
      name,
      variants: {
        dark: {
          isDark: true,
          tokens: {
            "bg-primary": "#002b36",
            "bg-secondary": "#073642",
            "bg-elevated": "#0a3f4d",
            "border-default": "#185160",
            "text-primary": "#93a1a1",
            "text-muted": "#657b83",
            accent,
          },
        },
      },
    },
    null,
    2,
  );

describe("electron/themeDiscovery", () => {
  let tmpRoot: string;

  beforeEach(async () => {
    tmpRoot = await mkdtemp(path.join(os.tmpdir(), "mw-theme-discovery-"));
  });

  afterEach(async () => {
    await rm(tmpRoot, { recursive: true, force: true });
  });

  it("discovers standalone *.theme.json, folder theme.json + theme.css, and manifest.json contributions.themes", async () => {
    const themesDir = getThemesDirectory(tmpRoot);
    await mkdir(themesDir, { recursive: true });

    // 1. Standalone *.theme.json with optional companion .css
    await writeFile(
      path.join(themesDir, "standalone.theme.json"),
      validThemeJson("standalone", "Standalone Theme"),
    );
    await writeFile(
      path.join(themesDir, "standalone.css"),
      "/* standalone companion */ .mw-x { opacity: 0.9; }",
    );

    // 2. Extension manifest.json with contributions.themes + cssPath
    const extDir = path.join(themesDir, "ext-catppuccin");
    await mkdir(path.join(extDir, "themes"), { recursive: true });
    await writeFile(
      path.join(extDir, "manifest.json"),
      JSON.stringify({
        id: "example.catppuccin",
        name: "Catppuccin Ext",
        version: "1.0.0",
        apiVersion: "1.0",
        contributions: {
          themes: [
            {
              id: "ext-mocha",
              label: "Ext Mocha",
              appearance: "dark",
              path: "./themes/mocha.theme.json",
              cssPath: "./themes/mocha.css",
            },
          ],
        },
      }),
    );
    await writeFile(
      path.join(extDir, "themes", "mocha.theme.json"),
      validThemeJson("mocha-raw", "Mocha Raw"),
    );
    await writeFile(
      path.join(extDir, "themes", "mocha.css"),
      ":root { --mw-radius-md: 8px; }",
    );

    // 3. Invalid JSON & path traversal manifest are captured cleanly in errors
    await writeFile(path.join(themesDir, "broken.theme.json"), "{ not json");
    const evilDir = path.join(themesDir, "evil-ext");
    await mkdir(evilDir, { recursive: true });
    await writeFile(
      path.join(evilDir, "manifest.json"),
      JSON.stringify({
        id: "evil.ext",
        name: "Evil",
        version: "1.0.0",
        apiVersion: "1.0",
        contributions: {
          themes: [{ id: "escape", path: "../../etc/passwd" }],
        },
      }),
    );

    const snapshot = await scanThemesDirectory(themesDir);
    expect(snapshot.themes.map((t) => t.definition.id)).toEqual([
      "ext-mocha",
      "standalone",
    ]);
    const extMocha = snapshot.themes.find(
      (t) => t.definition.id === "ext-mocha",
    );
    expect(extMocha?.definition.name).toBe("Ext Mocha");
    expect(extMocha?.manifestId).toBe("example.catppuccin");
    expect(extMocha?.companionCss).toContain("--mw-radius-md: 8px");

    const standalone = snapshot.themes.find(
      (t) => t.definition.id === "standalone",
    );
    expect(standalone?.companionCss).toContain("standalone companion");

    expect(snapshot.errors.length).toBe(2);
  });

  it("discovers *.css snippets and ignores non-css and dotfiles", async () => {
    const snippetsDir = getSnippetsDirectory(tmpRoot);
    await mkdir(snippetsDir, { recursive: true });
    await writeFile(
      path.join(snippetsDir, "compact.css"),
      ":root { --mw-radius-sm: 2px; }",
    );
    await writeFile(path.join(snippetsDir, ".hidden.css"), "body {}");
    await writeFile(path.join(snippetsDir, "readme.txt"), "ignore me");

    const snapshot = await scanSnippetsDirectory(snippetsDir);
    expect(snapshot.errors).toEqual([]);
    expect(snapshot.snippets).toHaveLength(1);
    expect(snapshot.snippets[0].id).toBe("desktop:compact.css");
    expect(snapshot.snippets[0].name).toBe("compact");
    expect(snapshot.snippets[0].css).toContain("--mw-radius-sm: 2px");
  });

  it("hot-reloads themes and snippets live via chokidar when files change", async () => {
    const themeSnapshots: DesktopThemesSnapshot[] = [];
    const snippetSnapshots: DesktopSnippetsSnapshot[] = [];

    let resolveThemeChange: (() => void) | undefined;
    let resolveSnippetChange: (() => void) | undefined;
    const themeChanged = new Promise<void>((r) => {
      resolveThemeChange = r;
    });
    const snippetChanged = new Promise<void>((r) => {
      resolveSnippetChange = r;
    });

    const watcher = createDesktopThemeWatcher({
      userDataPath: tmpRoot,
      debounceMs: 40,
      onThemesChanged: (snap) => {
        themeSnapshots.push(snap);
        if (snap.themes.some((t) => t.definition.id === "live-theme")) {
          resolveThemeChange?.();
        }
      },
      onSnippetsChanged: (snap) => {
        snippetSnapshots.push(snap);
        if (snap.snippets.some((s) => s.id === "desktop:live.css")) {
          resolveSnippetChange?.();
        }
      },
    });

    try {
      await watcher.start();

      await writeFile(
        path.join(watcher.themesDir, "live.theme.json"),
        validThemeJson("live-theme", "Live Theme", "#88c0d0"),
      );
      await writeFile(
        path.join(watcher.snippetsDir, "live.css"),
        "[data-mw-region='toolbar'] { padding: 4px; }",
      );

      await Promise.race([
        Promise.all([themeChanged, snippetChanged]),
        new Promise((_, reject) =>
          setTimeout(
            () => reject(new Error("Timed out waiting for chokidar hot-reload")),
            5000,
          ),
        ),
      ]);

      expect(
        themeSnapshots.at(-1)?.themes.some((t) => t.definition.id === "live-theme"),
      ).toBe(true);
      expect(
        snippetSnapshots
          .at(-1)
          ?.snippets.some((s) => s.id === "desktop:live.css"),
      ).toBe(true);
    } finally {
      await watcher.close();
    }
  });
});
