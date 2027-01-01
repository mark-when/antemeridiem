import {
  isEvent,
  iter,
  parse,
  parseICal,
  toICal,
  type EventGroup,
  type ParseResult,
} from "@markwhen/parser";
import { buildColorMap, type ColorMap } from "./colorMap";
import {
  cliSortToTransformSort,
  defaultSourceName,
  transformRoot,
  type CliSort,
  type Filters,
  type Sort,
  type Sourced,
} from "./transform";
import { DEFAULT_DARK_TOKENS, DEFAULT_LIGHT_TOKENS } from "../Theme/defaultTheme";
import { renderThemeCssVariables } from "../Theme/applyTheme";
import type { ViewThemePayload } from "../Theme/tokens";

export type BundledViewId = "timeline" | "calendar" | "resume";
export const BUNDLED_VIEW_IDS: readonly BundledViewId[] = [
  "timeline",
  "calendar",
  "resume",
];
export type ThemeMode = "light" | "dark";

export interface TransformOptions {
  sort?: Sort | CliSort;
  tags?: string[];
  includeUntagged?: boolean;
}

export interface ViewStateResult {
  parsed: ParseResult;
  markwhenState: {
    rawText: string;
    parsed: ParseResult;
    transformed?: Sourced<EventGroup>;
  };
  appState: {
    isDark: boolean;
    colorMap: ColorMap;
  };
}

export interface RenderHtmlOptions {
  title?: string;
  favicon?: string;
  wssUrl?: string;
  theme?: ViewThemePayload;
  documentKey?: string;
}

export interface CheckDiagnostic {
  type: string;
  message: string;
  line?: number;
  from?: number;
  to?: number;
}

export interface CheckResult {
  ok: boolean;
  diagnostics: CheckDiagnostic[];
  eventCount: number;
}

export function normalizeSort(sort?: Sort | CliSort): Sort {
  if (!sort || sort === "none") {
    return "none";
  }
  if (sort === "down" || sort === "up") {
    return sort;
  }
  return cliSortToTransformSort(sort);
}

export function buildViewStates(
  rawText: string,
  options?: TransformOptions & { isDark?: boolean }
): ViewStateResult {
  const parsed = parse(rawText);
  const normalizedTags = (options?.tags ?? [])
    .map((tag) => tag.replace(/^#/, "").trim())
    .filter(Boolean);

  const filters: Filters = normalizedTags.length
    ? { [defaultSourceName]: normalizedTags }
    : {};

  // In transformRoot, filterUntagged=true with tags includes untagged events
  // alongside matching tags; without tags it would exclude all tagged events.
  // Only enable it when filtering by tags and includeUntagged is requested.
  const filterUntagged = Boolean(
    normalizedTags.length && options?.includeUntagged
  );
  const sort = normalizeSort(options?.sort);
  const transformed = transformRoot(
    parsed.events as Sourced<EventGroup>,
    [],
    filters,
    filterUntagged,
    sort
  );
  const colorMap = buildColorMap(parsed);

  return {
    parsed,
    markwhenState: {
      rawText,
      parsed,
      transformed,
    },
    appState: {
      isDark: Boolean(options?.isDark),
      colorMap,
    },
  };
}

export function resolvePreferredView(
  parsed: ParseResult,
  fallback?: BundledViewId
): BundledViewId {
  const preferred =
    typeof parsed.header?.preferredView === "string"
      ? parsed.header.preferredView.trim().toLowerCase()
      : undefined;
  if (
    preferred &&
    (BUNDLED_VIEW_IDS as readonly string[]).includes(preferred)
  ) {
    return preferred as BundledViewId;
  }
  return fallback ?? "timeline";
}

export function escapeScriptJson(value: unknown): string {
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
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderSelfContainedHtml(
  templateHtml: string,
  state: Pick<ViewStateResult, "markwhenState" | "appState">,
  options?: RenderHtmlOptions
): string {
  const resolvedTitle =
    options?.title ??
    (typeof state.markwhenState.parsed?.header?.title === "string" &&
    state.markwhenState.parsed.header.title.length > 0
      ? state.markwhenState.parsed.header.title
      : undefined);

  const isDark = Boolean(options?.theme?.isDark ?? state.appState.isDark);
  const resolvedTheme: ViewThemePayload = options?.theme ?? {
    id: isDark ? "default:dark" : "default:light",
    isDark,
    colorScheme: isDark ? "dark" : "light",
    tokens: isDark ? { ...DEFAULT_DARK_TOKENS } : { ...DEFAULT_LIGHT_TOKENS },
  };
  const initialDocument = {
    key: options?.documentKey ?? defaultSourceName,
    rawText: state.markwhenState.rawText,
    parsed: state.markwhenState.parsed,
    transformed: state.markwhenState.transformed,
    colorMap: state.appState.colorMap,
  };

  const themeStyleTag = `<style data-mw-theme>${renderThemeCssVariables(
    resolvedTheme,
    ":root"
  )}</style>`;

  const scriptLines = [
    `window.__markwhen_initial_theme = ${escapeScriptJson(resolvedTheme)};`,
    `window.__markwhen_initial_document = ${escapeScriptJson(initialDocument)};`,
    `window.__markwhen_initial_state = ${escapeScriptJson(state.markwhenState)};`,
    `window.__markwhen_initial_app_state = ${escapeScriptJson(state.appState)};`,
  ];
  if (options?.wssUrl) {
    scriptLines.push(
      `window.__markwhen_wss_url = ${escapeScriptJson(options.wssUrl)};`
    );
  }
  const injectedScript = `<script>${scriptLines.join("\n")}</script>`;

  // Only search/replace <html>, <title>, and <link rel="icon"> before the first
  // <script> so we never touch strings inside bundled inline JavaScript.
  const firstScriptMatch = /<script\b/i.exec(templateHtml);
  let prefix = firstScriptMatch
    ? templateHtml.slice(0, firstScriptMatch.index)
    : templateHtml;
  const suffix = firstScriptMatch
    ? templateHtml.slice(firstScriptMatch.index)
    : "";

  prefix = prefix.replace(/<html\b([^>]*)>/i, (_match, attrs: string) => {
    const mode = resolvedTheme.isDark ? "dark" : "light";
    let nextAttrs = attrs;
    if (/\bdata-theme\s*=/i.test(nextAttrs)) {
      nextAttrs = nextAttrs.replace(
        /\bdata-theme\s*=\s*["'][^"']*["']/i,
        `data-theme="${mode}"`
      );
    } else {
      nextAttrs += ` data-theme="${mode}"`;
    }
    if (resolvedTheme.isDark) {
      if (/\bclass\s*=\s*["']([^"']*)["']/i.test(nextAttrs)) {
        nextAttrs = nextAttrs.replace(
          /\bclass\s*=\s*["']([^"']*)["']/i,
          (_m, classes: string) =>
            /\bdark\b/.test(classes)
              ? `class="${classes}"`
              : `class="${classes ? `${classes} ` : ""}dark"`
        );
      } else {
        nextAttrs += ` class="dark"`;
      }
    }
    return `<html${nextAttrs}>`;
  });

  const headInjections: string[] = [themeStyleTag, injectedScript];

  if (resolvedTitle) {
    const escapedTitle = escapeHtml(resolvedTitle);
    const titleTag = `<title>${escapedTitle}</title>`;
    const titleRegex = /<title\b[^>]*>[\s\S]*?<\/title>/i;
    if (titleRegex.test(prefix)) {
      prefix = prefix.replace(titleRegex, () => titleTag);
    } else {
      headInjections.push(titleTag);
    }
  }

  if (options?.favicon) {
    const escapedFavicon = escapeHtml(options.favicon);
    const faviconTag = `<link rel="icon" href="${escapedFavicon}" />`;
    const faviconRegex =
      /<link\b[^>]*\brel=["'](?:shortcut\s+)?icon["'][^>]*\/?>/i;
    if (faviconRegex.test(prefix)) {
      prefix = prefix.replace(faviconRegex, () => faviconTag);
    } else {
      headInjections.push(faviconTag);
    }
  }

  const headOpenMatch = /<head\b[^>]*>/i.exec(prefix);
  const injectionBlock = headInjections.join("\n");
  if (headOpenMatch) {
    const insertAt = headOpenMatch.index + headOpenMatch[0].length;
    prefix =
      prefix.slice(0, insertAt) +
      "\n" +
      injectionBlock +
      prefix.slice(insertAt);
    return prefix + suffix;
  }

  return injectionBlock + "\n" + prefix + suffix;
}

export function exportJson(
  rawText: string,
  options?: TransformOptions & {
    pretty?: boolean;
    transformed?: boolean;
    isDark?: boolean;
  }
): string {
  const state = buildViewStates(rawText, options);
  const hasTransform = Boolean(
    options?.transformed ||
      options?.tags?.length ||
      (options?.sort && options.sort !== "none")
  );
  const payload = hasTransform
    ? {
        ...state.parsed,
        transformed: state.markwhenState.transformed,
        appState: state.appState,
      }
    : state.parsed;
  return JSON.stringify(payload, null, options?.pretty ? 2 : undefined);
}

export function exportIcal(
  rawText: string,
  options?: { name?: string }
): string {
  const parsed = parse(rawText);
  const name =
    options?.name ??
    (typeof parsed.header?.title === "string" && parsed.header.title
      ? parsed.header.title
      : undefined);
  return toICal(parsed, name ? { name } : undefined);
}

export function importIcal(icsText: string): string {
  const result = parseICal(icsText, { output: "markwhen" });
  return typeof result === "string" ? result : "";
}

function offsetToLine(text: string, offset: number): number {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  for (let i = 0; i < clamped; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
    }
  }
  return line;
}

export function checkDocument(rawText: string): CheckResult {
  const parsed = parse(rawText);
  const diagnostics: CheckDiagnostic[] = [];

  for (const msg of parsed.parseMessages ?? []) {
    const from = msg.pos?.[0];
    const to = msg.pos?.[1];
    diagnostics.push({
      type: msg.type,
      message: msg.message,
      line: typeof from === "number" ? offsetToLine(rawText, from) : undefined,
      from,
      to,
    });
  }

  let eventCount = 0;
  for (const { eventy } of iter(parsed.events)) {
    if (isEvent(eventy)) {
      eventCount++;
    }
  }

  const ok = !diagnostics.some((d) => d.type === "error");
  return {
    ok,
    diagnostics,
    eventCount,
  };
}
