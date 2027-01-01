import type { ThemeDefinition } from "./theme.types";
import { DEFAULT_LAYOUT_TOKENS, type MwTokenName } from "./tokens";

/**
 * Visually faithful Default Light baseline matching Meridiem's existing
 * Tailwind zinc surface hierarchy, sage-green `--theme-primary-*` accent,
 * CodeMirror syntax palette, and bundled view styles.
 */
export const DEFAULT_LIGHT_TOKENS: Record<MwTokenName, string> = {
  // Core surfaces
  "bg-primary": "#ffffff",
  "bg-secondary": "#f4f4f5",
  "bg-elevated": "#fafafa",
  "bg-hover": "#e4e4e7",
  "bg-active": "#d4d4d8",
  "bg-backdrop": "rgba(9, 9, 11, 0.35)",

  // Borders & dividers
  "border-subtle": "#f4f4f5",
  "border-default": "#e4e4e7",
  "border-strong": "#d4d4d8",
  "ring-focus": "#598f58",

  // Text
  "text-primary": "#18181b",
  "text-secondary": "#3f3f46",
  "text-muted": "#71717a",
  "text-on-accent": "#ffffff",

  // Accent (existing sage-green --theme-primary-* scale)
  accent: "#467445",
  "accent-hover": "#375a37",
  "accent-subtle": "#e8f1e7",
  "accent-muted": "#cfe3cf",
  "accent-border": "#a9cca9",
  "accent-50": "#f4f9f4",
  "accent-100": "#e8f1e7",
  "accent-200": "#cfe3cf",
  "accent-300": "#a9cca9",
  "accent-400": "#7cad7b",
  "accent-500": "#598f58",
  "accent-600": "#467445",
  "accent-700": "#375a37",
  "accent-800": "#304b30",
  "accent-900": "#293e29",
  "accent-950": "#132013",

  // Semantic status
  "status-error": "#dc2626",
  "status-error-bg": "#fef2f2",
  "status-warning": "#a16207",
  "status-warning-bg": "#fefce8",
  "status-success": "#15803d",
  "status-success-bg": "#f0fdf4",
  "status-info": "#1d4ed8",
  "status-info-bg": "#eff6ff",

  // Chrome & shape
  "radius-sm": "0.25rem",
  "radius-md": "0.375rem",
  "radius-lg": "0.5rem",
  "shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.06)",
  "shadow-md": "0 8px 18px rgba(0, 0, 0, 0.14)",
  "sidebar-bg": "#f4f4f5",
  "tab-bg": "#e4e4e7",
  "tab-active-bg": "#ffffff",
  "toolbar-bg": "#ffffff",
  "dialog-bg": "#ffffff",

  ...DEFAULT_LAYOUT_TOKENS,

  // Typography
  "font-ui":
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  "font-mono": '"iA-Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  "font-editor": '"iA-Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  "font-size-ui": "14px",

  // Editor & syntax (aligned with CodeMirror.vue & @markwhen/editor/src/style.css)
  "editor-bg": "#ffffff",
  "editor-fg": "#3f3f46",
  "editor-gutter-bg": "#ffffff",
  "editor-gutter-fg": "#a1a1aa",
  "editor-cursor": "#18181b",
  "editor-selection": "#d4d4d8",
  "editor-active-line": "rgba(24, 24, 27, 0.05)",
  "editor-tooltip-bg": "#fafafa",
  "editor-tooltip-fg": "#71717a",
  "editor-tooltip-border": "#d4d4d8",
  "editor-tooltip-selected-bg": "#dbeafe",
  "editor-tooltip-selected-fg": "#1d4ed8",
  "syntax-date": "#78350f",
  "syntax-recurrence": "#c2410c",
  "syntax-section": "#6b21a8",
  "syntax-tag": "#1e40af",
  "syntax-list": "#a16207",
  "syntax-key": "#b45309",
  "syntax-value": "#64748b",
  "syntax-comment": "#71717a",
  "syntax-muted": "#71717a",
  "syntax-link": "#2563eb",
  "syntax-code-bg": "rgba(228, 228, 231, 0.6)",
  "syntax-heading": "#18181b",
  "syntax-blockquote-border": "#d4d4d8",

  // Timeline view
  "timeline-bg": "#ffffff",
  "timeline-header-bg": "#fafafa",
  "timeline-marker-stroke": "#d4d4d8",
  "timeline-marker-hover-stroke": "#a1a1aa",
  "timeline-weekend-fill": "rgba(161, 161, 170, 0.14)",
  "timeline-now-line": "#93c5fd",
  "timeline-group-fill": "rgba(161, 161, 170, 0.1)",
  "timeline-group-stroke": "rgba(113, 113, 122, 0.3)",
  "timeline-group-text": "#27272a",
  "timeline-event-title": "#18181b",
  "timeline-event-date": "#52525b",
  "timeline-event-bar-fill": "rgba(59, 130, 246, 0.3)",
  "timeline-event-bar-stroke": "rgba(37, 99, 235, 0.8)",
  "timeline-percent-fill": "rgba(22, 163, 74, 0.7)",

  // Calendar view
  "calendar-bg": "#ffffff",
  "calendar-grid-border": "#e4e4e7",
  "calendar-today-bg": "#f4f9f4",
  "calendar-header-bg": "#fafafa",
  "calendar-event-text": "#18181b",

  // Resume view
  "resume-bg": "#ffffff",
  "resume-surface": "#fafafa",
  "resume-border": "#e4e4e7",
  "resume-heading": "#18181b",
  "resume-link": "#1e40af",
};

/**
 * Visually faithful Default Dark baseline matching Meridiem's existing
 * dark Tailwind zinc surfaces, sage-green accent, CodeMirror dark syntax,
 * and bundled view dark modes.
 */
export const DEFAULT_DARK_TOKENS: Record<MwTokenName, string> = {
  // Core surfaces
  "bg-primary": "#27272a",
  "bg-secondary": "#18181b",
  "bg-elevated": "#303036",
  "bg-hover": "#3f3f46",
  "bg-active": "#52525b",
  "bg-backdrop": "rgba(0, 0, 0, 0.55)",

  // Borders & dividers
  "border-subtle": "#303036",
  "border-default": "#3f3f46",
  "border-strong": "#52525b",
  "ring-focus": "#7cad7b",

  // Text
  "text-primary": "#f4f4f5",
  "text-secondary": "#d4d4d8",
  "text-muted": "#a1a1aa",
  "text-on-accent": "#ffffff",

  // Accent
  accent: "#598f58",
  "accent-hover": "#7cad7b",
  "accent-subtle": "#293e29",
  "accent-muted": "#304b30",
  "accent-border": "#467445",
  "accent-50": "#f4f9f4",
  "accent-100": "#e8f1e7",
  "accent-200": "#cfe3cf",
  "accent-300": "#a9cca9",
  "accent-400": "#7cad7b",
  "accent-500": "#598f58",
  "accent-600": "#467445",
  "accent-700": "#375a37",
  "accent-800": "#304b30",
  "accent-900": "#293e29",
  "accent-950": "#132013",

  // Semantic status
  "status-error": "#f87171",
  "status-error-bg": "rgba(220, 38, 38, 0.16)",
  "status-warning": "#facc15",
  "status-warning-bg": "rgba(202, 138, 4, 0.16)",
  "status-success": "#4ade80",
  "status-success-bg": "rgba(22, 163, 74, 0.16)",
  "status-info": "#60a5fa",
  "status-info-bg": "rgba(37, 99, 235, 0.16)",

  // Chrome & shape
  "radius-sm": "0.25rem",
  "radius-md": "0.375rem",
  "radius-lg": "0.5rem",
  "shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.3)",
  "shadow-md": "0 8px 20px rgba(0, 0, 0, 0.45)",
  "sidebar-bg": "#18181b",
  "tab-bg": "#121215",
  "tab-active-bg": "#27272a",
  "toolbar-bg": "#27272a",
  "dialog-bg": "#27272a",

  ...DEFAULT_LAYOUT_TOKENS,

  // Typography
  "font-ui":
    'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  "font-mono": '"iA-Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  "font-editor": '"iA-Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
  "font-size-ui": "14px",

  // Editor & syntax
  "editor-bg": "#27272a",
  "editor-fg": "#d4d4d8",
  "editor-gutter-bg": "#27272a",
  "editor-gutter-fg": "#71717a",
  "editor-cursor": "#f4f4f5",
  "editor-selection": "#52525b",
  "editor-active-line": "rgba(244, 244, 245, 0.06)",
  "editor-tooltip-bg": "#3f3f46",
  "editor-tooltip-fg": "#a1a1aa",
  "editor-tooltip-border": "#52525b",
  "editor-tooltip-selected-bg": "#1e3a8a",
  "editor-tooltip-selected-fg": "#bfdbfe",
  "syntax-date": "#f59e0b",
  "syntax-recurrence": "#fb923c",
  "syntax-section": "#c084fc",
  "syntax-tag": "#93c5fd",
  "syntax-list": "#fde047",
  "syntax-key": "#fbbf24",
  "syntax-value": "#94a3b8",
  "syntax-comment": "#a1a1aa",
  "syntax-muted": "#a1a1aa",
  "syntax-link": "#93c5fd",
  "syntax-code-bg": "rgba(24, 24, 27, 0.7)",
  "syntax-heading": "#f4f4f5",
  "syntax-blockquote-border": "#52525b",

  // Timeline view
  "timeline-bg": "#27272a",
  "timeline-header-bg": "#18181b",
  "timeline-marker-stroke": "#52525b",
  "timeline-marker-hover-stroke": "#a1a1aa",
  "timeline-weekend-fill": "rgba(113, 113, 122, 0.18)",
  "timeline-now-line": "#94a3b8",
  "timeline-group-fill": "rgba(113, 113, 122, 0.12)",
  "timeline-group-stroke": "rgba(161, 161, 170, 0.3)",
  "timeline-group-text": "#f4f4f5",
  "timeline-event-title": "#f4f4f5",
  "timeline-event-date": "#d4d4d8",
  "timeline-event-bar-fill": "rgba(37, 99, 235, 0.35)",
  "timeline-event-bar-stroke": "rgba(59, 130, 246, 0.8)",
  "timeline-percent-fill": "rgba(34, 197, 94, 0.7)",

  // Calendar view
  "calendar-bg": "#27272a",
  "calendar-grid-border": "#3f3f46",
  "calendar-today-bg": "rgba(89, 143, 88, 0.18)",
  "calendar-header-bg": "#18181b",
  "calendar-event-text": "#f4f4f5",

  // Resume view
  "resume-bg": "#27272a",
  "resume-surface": "#303036",
  "resume-border": "#3f3f46",
  "resume-heading": "#f4f4f5",
  "resume-link": "#93c5fd",
};

export const DEFAULT_THEME_CSS = `/* Default Meridiem theme: classic attached folder tabs */
[data-mw-region="tabs"] {
  background-color: var(--mw-bg-secondary);
}

[data-mw-region="tabs"] [data-mw-tab] {
  border: 0;
  padding: 1px 0.25rem;
}

[data-mw-region="tabs"] [data-mw-tab-content] {
  padding-inline: 0.375rem 0.25rem;
}

/* Keep the full hit target, but paint only the inset face of inactive tabs. */
[data-mw-region="tabs"] [data-mw-tab][data-mw-active="false"] {
  background-clip: content-box;
  border-radius: calc(var(--mw-tab-radius) + 0.25rem - 1px) / var(--mw-tab-radius);
}

[data-mw-region="tabs"] [data-mw-tab][data-mw-active="true"] {
  padding-bottom: 7px;
  margin-bottom: -2px;
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
  box-shadow: none;
}

[data-mw-region="tabs"] [data-mw-tab][data-mw-active="true"]::before,
[data-mw-region="tabs"] [data-mw-tab][data-mw-active="true"]::after {
  content: "";
  position: absolute;
  width: 1.125rem;
  height: 1.125rem;
  bottom: 1px;
  background: transparent;
  border-radius: 100%;
  box-shadow: 0 0 0 1.5rem var(--mw-tab-active-bg);
  pointer-events: none;
}

[data-mw-region="tabs"] [data-mw-tab][data-mw-active="true"]::before {
  left: -1.125rem;
  clip-path: inset(50% -1px -1px 50%);
}

[data-mw-region="tabs"] [data-mw-tab][data-mw-active="true"]::after {
  right: -1.125rem;
  clip-path: inset(50% 50% -1px -1px);
}
`;

export const DEFAULT_TAG_PALETTE: readonly string[] = [
  "#16a34c",
  "#0284c7",
  "#d43238",
  "#f2ca2d",
  "#5049e5",
  "#9139ea",
  "#d62d7b",
  "#ea580b",
];

export const DEFAULT_THEME_DEFINITION: ThemeDefinition = {
  schemaVersion: 1,
  id: "default",
  name: "Default",
  author: "Markwhen",
  description: "Default Meridiem light and dark theme.",
  css: DEFAULT_THEME_CSS,
  variants: {
    light: {
      isDark: false,
      tokens: { ...DEFAULT_LIGHT_TOKENS },
      tagPalette: [...DEFAULT_TAG_PALETTE],
    },
    dark: {
      isDark: true,
      tokens: { ...DEFAULT_DARK_TOKENS },
      tagPalette: [...DEFAULT_TAG_PALETTE],
    },
  },
};
