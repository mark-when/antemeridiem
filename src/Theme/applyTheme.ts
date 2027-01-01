import type {
  ColorScheme,
  ResolvedTheme,
  ThemeDefinition,
  ThemeSnippet,
  ViewThemePayload,
} from "./theme.types";
import { isSafeCssTokenValue, normalizeTokenName } from "./tokens";

const THEME_CSS_STYLE_ATTR = "data-mw-theme-css";
const SNIPPETS_STYLE_ATTR = "data-mw-snippets";
const appliedTokenRegistry = new WeakMap<HTMLElement, Set<string>>();

/**
 * Applies a resolved theme live to `document.documentElement` (or a supplied target):
 * sets `data-theme`, `data-mw-theme`, `.dark`, `color-scheme`, and all validated
 * `--mw-*` custom properties, removing stale properties from previous themes.
 */
export const applyThemeToDocument = (
  resolved: ResolvedTheme,
  target?: HTMLElement | null,
): string[] => {
  const element =
    target ??
    (typeof document !== "undefined" ? document.documentElement : null);
  if (!element) {
    return [];
  }

  const isDark = Boolean(resolved.isDark);
  const colorScheme: ColorScheme = resolved.colorScheme ?? (isDark ? "dark" : "light");

  element.dataset.theme = isDark ? "dark" : "light";
  element.dataset.mwTheme = `${resolved.id}:${resolved.variant}`;
  element.classList.toggle("dark", isDark);
  element.style.colorScheme = colorScheme;

  // Put host tokens before snippets at equal specificity. Inline tokens would
  // require !important in every :root snippet. Scoped targets stay inline.
  const doc = element.ownerDocument;
  let style = element.style;
  if (element === doc.documentElement && doc.head) {
    let sheet = doc.head.querySelector<HTMLStyleElement>("style[data-mw-theme]");
    if (!sheet) {
      sheet = doc.createElement("style");
      sheet.setAttribute("data-mw-theme", "");
      sheet.textContent = ":root {}";
      doc.head.insertBefore(
        sheet,
        doc.head.querySelector(`style[${THEME_CSS_STYLE_ATTR}]`) ??
          doc.head.querySelector(`style[${SNIPPETS_STYLE_ATTR}]`),
      );
    }
    const rule = sheet.sheet?.cssRules[0] as CSSStyleRule | undefined;
    if (rule) style = rule.style;
  }

  const previousVars = appliedTokenRegistry.get(element) ?? new Set<string>();
  const nextVars = new Set<string>();

  const combinedTokens: Record<string, string> = {
    ...resolved.tokens,
    ...resolved.customTokens,
  };

  for (const [rawKey, rawVal] of Object.entries(combinedTokens)) {
    const key = normalizeTokenName(rawKey);
    if (!key || typeof rawVal !== "string" || !isSafeCssTokenValue(rawVal)) {
      continue;
    }
    const cssVar = `--mw-${key}`;
    style.setProperty(cssVar, rawVal.trim());
    nextVars.add(cssVar);
  }

  for (const oldVar of previousVars) {
    if (!nextVars.has(oldVar)) {
      style.removeProperty(oldVar);
    }
  }

  appliedTokenRegistry.set(element, nextVars);
  return Array.from(nextVars);
};

export interface ApplyThemeCssOptions {
  targetDocument?: Document | null;
  safeMode?: boolean;
}

/**
 * Injects active theme companion CSS (built-in `theme.css` or custom/desktop
 * theme `theme.css`) into `<style data-mw-theme-css>` in `document.head`,
 * ordered after `<style data-mw-theme>` and before `<style data-mw-snippets>`.
 * In safe mode or when no theme CSS is active, removes the style element cleanly.
 */
export const applyThemeCssToDocument = (
  companionCss: readonly string[],
  options?: ApplyThemeCssOptions,
): string => {
  const doc =
    options?.targetDocument ??
    (typeof document !== "undefined" ? document : null);
  if (!doc || !doc.head) {
    return "";
  }

  const existing = doc.head.querySelector<HTMLStyleElement>(
    `style[${THEME_CSS_STYLE_ATTR}]`,
  );

  if (options?.safeMode) {
    existing?.remove();
    return "";
  }

  const blocks: string[] = [];
  for (const css of companionCss) {
    const trimmed = css.trim();
    if (trimmed) {
      blocks.push(trimmed);
    }
  }

  const combined = blocks.join("\n\n");
  if (!combined) {
    existing?.remove();
    return "";
  }

  const styleEl = existing ?? doc.createElement("style");
  if (!existing) {
    styleEl.setAttribute(THEME_CSS_STYLE_ATTR, "");
    doc.head.insertBefore(
      styleEl,
      doc.head.querySelector(`style[${SNIPPETS_STYLE_ATTR}]`),
    );
  }
  styleEl.textContent = combined;
  return combined;
};

export interface ApplyCssSnippetsOptions {
  targetDocument?: Document | null;
  companionCss?: readonly string[];
  safeMode?: boolean;
}

/**
 * Injects active theme companion CSS into `<style data-mw-theme-css>` and
 * enabled host CSS snippets into `<style data-mw-snippets>` in `document.head`.
 * In safe mode or when no CSS is active, removes the corresponding style elements cleanly.
 */
export const applyCssSnippetsToDocument = (
  snippets: readonly ThemeSnippet[],
  options?: ApplyCssSnippetsOptions,
): string => {
  const doc =
    options?.targetDocument ??
    (typeof document !== "undefined" ? document : null);
  if (!doc || !doc.head) {
    return "";
  }

  const themeCssApplied =
    options?.companionCss !== undefined || options?.safeMode
      ? applyThemeCssToDocument(options?.companionCss ?? [], {
          targetDocument: doc,
          safeMode: options?.safeMode,
        })
      : "";

  const existing = doc.head.querySelector<HTMLStyleElement>(
    `style[${SNIPPETS_STYLE_ATTR}]`,
  );

  if (options?.safeMode) {
    existing?.remove();
    return "";
  }

  const blocks: string[] = [];
  for (const snippet of snippets) {
    if (!snippet.enabled) {
      continue;
    }
    const trimmed = snippet.css.trim();
    if (!trimmed) {
      continue;
    }
    const safeLabel = snippet.name.replace(/\*\//g, "* /");
    blocks.push(`/* snippet: ${safeLabel} */\n${trimmed}`);
  }

  const combinedSnippets = blocks.join("\n\n");
  if (!combinedSnippets) {
    existing?.remove();
    return themeCssApplied;
  }

  const styleEl = existing ?? doc.createElement("style");
  if (!existing) {
    styleEl.setAttribute(SNIPPETS_STYLE_ATTR, "");
    doc.head.appendChild(styleEl);
  }
  styleEl.textContent = combinedSnippets;
  return themeCssApplied
    ? `${themeCssApplied}\n\n${combinedSnippets}`
    : combinedSnippets;
};

/**
 * Detects whether safe-theme bypass mode is active via `?safeTheme=1` (web) or
 * `--safe-theme` exposed on `window.envVars.safeTheme` (Electron).
 */
export const isSafeThemeModeEnabled = (options?: {
  search?: string;
  electronSafeTheme?: boolean;
}): boolean => {
  if (options?.electronSafeTheme === true) {
    return true;
  }
  if (
    options?.electronSafeTheme === undefined &&
    typeof window !== "undefined" &&
    (window as unknown as { envVars?: { safeTheme?: boolean } }).envVars
      ?.safeTheme === true
  ) {
    return true;
  }

  const search =
    options?.search ??
    (typeof window !== "undefined" ? window.location?.search ?? "" : "");
  if (!search) {
    return false;
  }
  try {
    const params = new URLSearchParams(search);
    const value = params.get("safeTheme");
    return value === "1" || value === "true";
  } catch {
    return false;
  }
};

/**
 * Renders a static CSS block declaring `:root` custom properties and `color-scheme`
 * for standalone HTML exports (`ExportDialog` and `@markwhen/mw --theme`).
 */
export const renderThemeCssVariables = (
  theme: ViewThemePayload,
  selector = ":root",
): string => {
  const colorScheme: ColorScheme =
    theme.colorScheme === "dark" || theme.colorScheme === "light"
      ? theme.colorScheme
      : theme.isDark
        ? "dark"
        : "light";

  const sanitized: Array<[string, string]> = [];
  for (const [rawKey, rawVal] of Object.entries(theme.tokens ?? {})) {
    const key = normalizeTokenName(rawKey);
    if (!key || typeof rawVal !== "string" || !isSafeCssTokenValue(rawVal)) {
      continue;
    }
    sanitized.push([key, rawVal.trim()]);
  }
  sanitized.sort(([a], [b]) => a.localeCompare(b));

  const lines = [`  color-scheme: ${colorScheme};`];
  for (const [key, value] of sanitized) {
    lines.push(`  --mw-${key}: ${value};`);
  }
  return `${selector} {\n${lines.join("\n")}\n}`;
};

const escapeInlineScriptJson = (value: unknown): string => {
  const json = JSON.stringify(value);
  if (json === undefined) {
    return "undefined";
  }
  return json
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
};

/**
 * Embeds View Protocol v2 theme & document bootstrap state plus inline `:root`
 * `--mw-*` CSS variables into an exported standalone HTML document (preventing FOUC).
 */
export const injectViewProtocolV2ExportTheme = (
  html: string,
  payload: {
    theme: ViewThemePayload;
    document?: unknown;
  },
): string => {
  const cssBlock = renderThemeCssVariables(payload.theme, ":root");
  const styleTag = `<style data-mw-theme>${cssBlock}</style>`;

  const scriptLines = [
    `window.__markwhen_initial_theme = ${escapeInlineScriptJson(payload.theme)};`,
  ];
  if (payload.document !== undefined) {
    scriptLines.push(
      `window.__markwhen_initial_document = ${escapeInlineScriptJson(payload.document)};`,
    );
  }
  const scriptTag = `<script>${scriptLines.join("\n")}</script>`;
  const injection = `${styleTag}\n${scriptTag}`;

  let output = html;

  // Mark <html> with data-theme (and dark class when dark) before scripts run.
  output = output.replace(/<html\b([^>]*)>/i, (_match, attrs: string) => {
    const mode = payload.theme.isDark ? "dark" : "light";
    let nextAttrs = attrs;
    if (/\bdata-theme\s*=/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(
        /\bdata-theme\s*=\s*["'][^"']*["']/i,
        `data-theme="${mode}"`,
      );
    } else {
      nextAttrs += ` data-theme="${mode}"`;
    }
    if (payload.theme.isDark) {
      if (/\bclass\s*=\s*["']([^"']*)["']/i.test(nextAttrs)) {
        nextAttrs = nextAttrs.replace(
          /\bclass\s*=\s*["']([^"']*)["']/i,
          (_m, classes: string) =>
            /\bdark\b/.test(classes)
              ? `class="${classes}"`
              : `class="${classes ? `${classes} ` : ""}dark"`,
        );
      } else {
        nextAttrs += ` class="dark"`;
      }
    }
    return `<html${nextAttrs}>`;
  });

  const headOpenMatch = /<head\b[^>]*>/i.exec(output);
  if (headOpenMatch) {
    const insertAt = headOpenMatch.index + headOpenMatch[0].length;
    return (
      output.slice(0, insertAt) +
      "\n" +
      injection +
      output.slice(insertAt)
    );
  }

  return `${injection}\n${output}`;
};

export const serializeThemeDefinition = (theme: ThemeDefinition): string => {
  const { css: _ignoredCss, ...serializable } = theme;
  return JSON.stringify(
    {
      $schema:
        serializable.$schema ??
        "https://meridiem.markwhen.com/schemas/theme-v1.json",
      ...serializable,
    },
    null,
    2,
  );
};
