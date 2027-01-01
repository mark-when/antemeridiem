import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import chokidar, { type FSWatcher } from "chokidar";
import {
  parseThemeDefinition,
  parseThemeExtensionManifest,
} from "../src/Theme/themeSchema";
import type {
  DesktopDiscoveryError,
  DesktopSnippetEntry,
  DesktopSnippetsSnapshot,
  DesktopThemeEntry,
  DesktopThemesSnapshot,
} from "../src/types/desktopElectron";

const MAX_THEME_FILE_BYTES = 1024 * 1024; // 1 MiB
const MAX_CSS_FILE_BYTES = 1024 * 1024; // 1 MiB

export const getThemesDirectory = (userDataPath: string): string =>
  path.join(userDataPath, "themes");

export const getSnippetsDirectory = (userDataPath: string): string =>
  path.join(userDataPath, "snippets");

const isPathWithinRoot = async (
  rootDir: string,
  candidatePath: string,
): Promise<boolean> => {
  try {
    const resolvedRoot = await realpath(rootDir);
    const resolvedCandidate = await realpath(candidatePath);
    const rel = path.relative(resolvedRoot, resolvedCandidate);
    return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  } catch {
    return false;
  }
};

const readTextFileBounded = async (
  filePath: string,
  maxBytes: number,
): Promise<string> => {
  const info = await stat(filePath);
  if (!info.isFile()) {
    throw new Error("Not a regular file.");
  }
  if (info.size > maxBytes) {
    throw new Error(`File exceeds maximum size (${maxBytes} bytes).`);
  }
  return readFile(filePath, "utf8");
};

const readOptionalCompanionCss = async (
  rootDir: string,
  cssPath: string,
): Promise<string | undefined> => {
  if (!existsSync(cssPath)) {
    return undefined;
  }
  if (!(await isPathWithinRoot(rootDir, cssPath))) {
    return undefined;
  }
  try {
    const css = await readTextFileBounded(cssPath, MAX_CSS_FILE_BYTES);
    return css.trim() ? css : undefined;
  } catch {
    return undefined;
  }
};

const loadStandaloneThemeFile = async (
  rootDir: string,
  filePath: string,
  companionCssPath: string | undefined,
  overrides: { id?: string; label?: string; manifestId?: string },
  themes: DesktopThemeEntry[],
  errors: DesktopDiscoveryError[],
): Promise<void> => {
  if (!(await isPathWithinRoot(rootDir, filePath))) {
    errors.push({
      path: filePath,
      message: "Theme path resolves outside themes directory.",
    });
    return;
  }

  let rawJson: unknown;
  try {
    const text = await readTextFileBounded(filePath, MAX_THEME_FILE_BYTES);
    rawJson = JSON.parse(text);
  } catch (err) {
    errors.push({
      path: filePath,
      message:
        err instanceof Error ? err.message : "Failed to read or parse JSON.",
    });
    return;
  }

  const parsed = parseThemeDefinition(rawJson);
  if (!parsed.ok) {
    errors.push({
      path: filePath,
      message: parsed.errors.join(" "),
    });
    return;
  }

  const definition = {
    ...parsed.value,
    ...(overrides.id ? { id: overrides.id } : {}),
    ...(overrides.label ? { name: overrides.label } : {}),
  };

  const companionCss = companionCssPath
    ? await readOptionalCompanionCss(rootDir, companionCssPath)
    : undefined;

  themes.push({
    definition,
    ...(companionCss ? { companionCss } : {}),
    sourcePath: filePath,
    ...(overrides.manifestId ? { manifestId: overrides.manifestId } : {}),
    warnings: parsed.warnings,
  });
};

export const scanThemesDirectory = async (
  themesDir: string,
): Promise<DesktopThemesSnapshot> => {
  const themes: DesktopThemeEntry[] = [];
  const errors: DesktopDiscoveryError[] = [];

  if (!existsSync(themesDir)) {
    return { folderPath: themesDir, themes, errors };
  }

  let entries;
  try {
    entries = await readdir(themesDir, { withFileTypes: true });
  } catch (err) {
    errors.push({
      path: themesDir,
      message:
        err instanceof Error ? err.message : "Failed to read themes directory.",
    });
    return { folderPath: themesDir, themes, errors };
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.name.startsWith(".")) {
      continue;
    }
    const entryPath = path.join(themesDir, entry.name);

    if (entry.isFile() && entry.name.endsWith(".theme.json")) {
      const stem = entry.name.slice(0, -".theme.json".length);
      const companionCssPath = path.join(themesDir, `${stem}.css`);
      await loadStandaloneThemeFile(
        themesDir,
        entryPath,
        companionCssPath,
        {},
        themes,
        errors,
      );
      continue;
    }

    if (!entry.isDirectory()) {
      continue;
    }

    if (!(await isPathWithinRoot(themesDir, entryPath))) {
      errors.push({
        path: entryPath,
        message: "Theme subfolder resolves outside themes directory.",
      });
      continue;
    }

    const manifestPath = path.join(entryPath, "manifest.json");
    if (existsSync(manifestPath)) {
      let rawManifest: unknown;
      try {
        const text = await readTextFileBounded(
          manifestPath,
          MAX_THEME_FILE_BYTES,
        );
        rawManifest = JSON.parse(text);
      } catch (err) {
        errors.push({
          path: manifestPath,
          message:
            err instanceof Error
              ? err.message
              : "Failed to parse manifest.json.",
        });
        continue;
      }

      const parsedManifest = parseThemeExtensionManifest(rawManifest);
      if (!parsedManifest.ok) {
        errors.push({
          path: manifestPath,
          message: parsedManifest.errors.join(" "),
        });
        continue;
      }

      const defaultCompanionCss = path.join(entryPath, "theme.css");
      for (const contribution of parsedManifest.value.contributions.themes) {
        const themeFilePath = path.resolve(entryPath, contribution.path);
        const cssFilePath = contribution.cssPath
          ? path.resolve(entryPath, contribution.cssPath)
          : defaultCompanionCss;
        await loadStandaloneThemeFile(
          entryPath,
          themeFilePath,
          cssFilePath,
          {
            id: contribution.id,
            label: contribution.label,
            manifestId: parsedManifest.value.id,
          },
          themes,
          errors,
        );
      }
      continue;
    }

    // Folder without manifest.json: look for theme.json or *.theme.json + optional theme.css
    const defaultThemeFile = path.join(entryPath, "theme.json");
    const defaultCompanionCss = path.join(entryPath, "theme.css");
    if (existsSync(defaultThemeFile)) {
      await loadStandaloneThemeFile(
        entryPath,
        defaultThemeFile,
        defaultCompanionCss,
        {},
        themes,
        errors,
      );
      continue;
    }

    try {
      const subEntries = await readdir(entryPath, { withFileTypes: true });
      subEntries.sort((a, b) => a.name.localeCompare(b.name));
      for (const sub of subEntries) {
        if (sub.isFile() && sub.name.endsWith(".theme.json")) {
          await loadStandaloneThemeFile(
            entryPath,
            path.join(entryPath, sub.name),
            defaultCompanionCss,
            {},
            themes,
            errors,
          );
        }
      }
    } catch (err) {
      errors.push({
        path: entryPath,
        message:
          err instanceof Error
            ? err.message
            : "Failed to read theme subfolder.",
      });
    }
  }

  return { folderPath: themesDir, themes, errors };
};

export const scanSnippetsDirectory = async (
  snippetsDir: string,
): Promise<DesktopSnippetsSnapshot> => {
  const snippets: DesktopSnippetEntry[] = [];
  const errors: DesktopDiscoveryError[] = [];

  if (!existsSync(snippetsDir)) {
    return { folderPath: snippetsDir, snippets, errors };
  }

  let entries;
  try {
    entries = await readdir(snippetsDir, { withFileTypes: true });
  } catch (err) {
    errors.push({
      path: snippetsDir,
      message:
        err instanceof Error
          ? err.message
          : "Failed to read snippets directory.",
    });
    return { folderPath: snippetsDir, snippets, errors };
  }

  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    if (entry.name.startsWith(".") || !entry.isFile()) {
      continue;
    }
    if (!entry.name.toLowerCase().endsWith(".css")) {
      continue;
    }
    const filePath = path.join(snippetsDir, entry.name);
    if (!(await isPathWithinRoot(snippetsDir, filePath))) {
      errors.push({
        path: filePath,
        message: "Snippet resolves outside snippets directory.",
      });
      continue;
    }
    try {
      const css = await readTextFileBounded(filePath, MAX_CSS_FILE_BYTES);
      const name = entry.name.slice(0, -4);
      snippets.push({
        id: `desktop:${entry.name}`,
        name,
        fileName: entry.name,
        css,
        sourcePath: filePath,
      });
    } catch (err) {
      errors.push({
        path: filePath,
        message:
          err instanceof Error ? err.message : "Failed to read CSS snippet.",
      });
    }
  }

  return { folderPath: snippetsDir, snippets, errors };
};

export interface DesktopThemeWatcherOptions {
  userDataPath: string;
  debounceMs?: number;
  onThemesChanged?: (snapshot: DesktopThemesSnapshot) => void;
  onSnippetsChanged?: (snapshot: DesktopSnippetsSnapshot) => void;
  onError?: (error: unknown) => void;
}

export interface DesktopThemeWatcher {
  themesDir: string;
  snippetsDir: string;
  ensureDirectories: () => Promise<void>;
  listThemes: () => Promise<DesktopThemesSnapshot>;
  listSnippets: () => Promise<DesktopSnippetsSnapshot>;
  start: () => Promise<void>;
  close: () => Promise<void>;
}

export const createDesktopThemeWatcher = (
  options: DesktopThemeWatcherOptions,
): DesktopThemeWatcher => {
  const themesDir = getThemesDirectory(options.userDataPath);
  const snippetsDir = getSnippetsDirectory(options.userDataPath);
  const debounceMs = options.debounceMs ?? 120;

  let themesWatcher: FSWatcher | null = null;
  let snippetsWatcher: FSWatcher | null = null;
  let themesTimer: ReturnType<typeof setTimeout> | null = null;
  let snippetsTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;

  const ensureDirectories = async () => {
    await mkdir(themesDir, { recursive: true });
    await mkdir(snippetsDir, { recursive: true });
  };

  const listThemes = () => scanThemesDirectory(themesDir);
  const listSnippets = () => scanSnippetsDirectory(snippetsDir);

  const scheduleThemesBroadcast = () => {
    if (closed) return;
    if (themesTimer) {
      clearTimeout(themesTimer);
    }
    themesTimer = setTimeout(() => {
      themesTimer = null;
      if (closed) return;
      void listThemes()
        .then((snapshot) => {
          if (!closed) {
            options.onThemesChanged?.(snapshot);
          }
        })
        .catch((err) => options.onError?.(err));
    }, debounceMs);
  };

  const scheduleSnippetsBroadcast = () => {
    if (closed) return;
    if (snippetsTimer) {
      clearTimeout(snippetsTimer);
    }
    snippetsTimer = setTimeout(() => {
      snippetsTimer = null;
      if (closed) return;
      void listSnippets()
        .then((snapshot) => {
          if (!closed) {
            options.onSnippetsChanged?.(snapshot);
          }
        })
        .catch((err) => options.onError?.(err));
    }, debounceMs);
  };

  const start = async () => {
    if (closed || themesWatcher || snippetsWatcher) {
      return;
    }
    await ensureDirectories();

    themesWatcher = chokidar.watch(themesDir, {
      ignoreInitial: true,
      depth: 3,
      awaitWriteFinish: {
        stabilityThreshold: 80,
        pollInterval: 25,
      },
    });
    themesWatcher.on("all", scheduleThemesBroadcast);
    themesWatcher.on("error", (err) => options.onError?.(err));

    snippetsWatcher = chokidar.watch(snippetsDir, {
      ignoreInitial: true,
      depth: 1,
      awaitWriteFinish: {
        stabilityThreshold: 80,
        pollInterval: 25,
      },
    });
    snippetsWatcher.on("all", scheduleSnippetsBroadcast);
    snippetsWatcher.on("error", (err) => options.onError?.(err));

    await Promise.all([
      new Promise<void>((resolve) => themesWatcher?.once("ready", resolve)),
      new Promise<void>((resolve) => snippetsWatcher?.once("ready", resolve)),
    ]);
  };

  const close = async () => {
    closed = true;
    if (themesTimer) {
      clearTimeout(themesTimer);
      themesTimer = null;
    }
    if (snippetsTimer) {
      clearTimeout(snippetsTimer);
      snippetsTimer = null;
    }
    const closing: Promise<void>[] = [];
    if (themesWatcher) {
      closing.push(themesWatcher.close());
      themesWatcher = null;
    }
    if (snippetsWatcher) {
      closing.push(snippetsWatcher.close());
      snippetsWatcher = null;
    }
    await Promise.all(closing);
  };

  return {
    themesDir,
    snippetsDir,
    ensureDirectories,
    listThemes,
    listSnippets,
    start,
    close,
  };
};
