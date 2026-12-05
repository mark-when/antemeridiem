import { syntaxTree } from "@codemirror/language";
import {
  EditorState,
  RangeSet,
  StateEffect,
  StateField,
  type Extension,
  type Range,
} from "@codemirror/state";
import {
  Decoration,
  EditorView,
  WidgetType,
  type DecorationSet,
} from "@codemirror/view";
import type { SyntaxNode } from "@lezer/common";
import { parse, type Timeline, RangeType, type Range as MwRange } from "@markwhen/parser";

/**
 * Effect to toggle the view mode of a code block.
 * The value is the document position (from) of the code block.
 */
export const toggleCodeBlockViewEffect = StateEffect.define<number>();

/**
 * State field that tracks which code blocks are collapsed (showing only rendered view).
 * By default, code blocks show both the code and the rendered output.
 * When collapsed, only the rendered output is shown.
 */
const collapsedCodeBlocksField = StateField.define<Set<number>>({
  create() {
    return new Set();
  },
  update(collapsed, tr) {
    let newCollapsed = collapsed;
    
    // Handle toggle effects
    for (const effect of tr.effects) {
      if (effect.is(toggleCodeBlockViewEffect)) {
        newCollapsed = new Set(collapsed);
        if (newCollapsed.has(effect.value)) {
          newCollapsed.delete(effect.value);
        } else {
          newCollapsed.add(effect.value);
        }
      }
    }
    
    // Map positions through document changes
    if (tr.docChanged && newCollapsed.size > 0) {
      const mapped = new Set<number>();
      for (const pos of newCollapsed) {
        const newPos = tr.changes.mapPos(pos, 1);
        mapped.add(newPos);
      }
      newCollapsed = mapped;
    }
    
    return newCollapsed;
  },
});

/**
 * A registry of code block renderers.
 * Each renderer is responsible for rendering a specific language's code block.
 */
export type CodeBlockRenderer = {
  /** The language identifier (e.g., "mermaid", "math", "plantuml") */
  language: string;
  /** Alternative language identifiers that should also trigger this renderer */
  aliases?: string[];
  /** 
   * Render the code block content to HTML.
   * Can be async for renderers that need to load external resources.
   */
  render: (code: string, container: HTMLElement) => void | Promise<void>;
  /** Optional CSS class to add to the container */
  containerClass?: string;
};

/** Default renderers for common diagramming languages */
const defaultRenderers: CodeBlockRenderer[] = [];

/** User-registered renderers */
let registeredRenderers: CodeBlockRenderer[] = [];

/** Mermaid API type (minimal interface for what we use) */
interface MermaidAPI {
  initialize: (config: {
    startOnLoad?: boolean;
    theme?: string;
    securityLevel?: string;
    fontFamily?: string;
  }) => void;
  render: (id: string, code: string) => Promise<{ svg: string }>;
}

/** Mermaid instance (lazy loaded) */
let mermaidInstance: MermaidAPI | null = null;
let mermaidInitialized = false;

/**
 * Lazily initializes and returns the mermaid instance.
 */
async function getMermaid(): Promise<MermaidAPI> {
  if (!mermaidInstance) {
    // Dynamic import - mermaid is an optional peer dependency
    // @ts-ignore - mermaid types are optional
    const mermaidModule = await import("mermaid");
    mermaidInstance = mermaidModule.default as MermaidAPI;
  }
  if (!mermaidInitialized) {
    mermaidInstance.initialize({
      startOnLoad: false,
      theme: "default",
      securityLevel: "loose",
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
    });
    mermaidInitialized = true;
  }
  return mermaidInstance;
}

/**
 * Creates a mermaid renderer.
 */
export const mermaidRenderer: CodeBlockRenderer = {
  language: "mermaid",
  containerClass: "cm-mermaid-container",
  async render(code: string, container: HTMLElement) {
    try {
      const mermaid = await getMermaid();
      const id = `mermaid-${Math.random().toString(36).substring(2, 11)}`;
      const { svg } = await mermaid.render(id, code);
      container.innerHTML = svg;
      
      // Make SVG responsive
      const svgElement = container.querySelector("svg");
      if (svgElement) {
        svgElement.style.maxWidth = "100%";
        svgElement.style.height = "auto";
      }
    } catch (error) {
      container.innerHTML = `<pre class="cm-codeblock-render-error">${escapeHtml(
        error instanceof Error ? error.message : String(error)
      )}</pre>`;
    }
  },
};

/**
 * Syntax highlighting classes for markwhen ranges.
 * Uses the same class names as the main markwhen editor (defined in CodeMirror.vue)
 * for consistent syntax highlighting.
 */
const rangeTypeToClass: Partial<Record<RangeType, string>> = {
  [RangeType.DateRange]: "cm-daterange",
  [RangeType.Section]: "cm-section",
  [RangeType.Viewer]: "cm-tag",
  [RangeType.Editor]: "cm-tag",
  [RangeType.Title]: "cm-section",
  [RangeType.Description]: "cm-section",
  [RangeType.View]: "cm-section",
  [RangeType.Edit]: "cm-section",
  [RangeType.Comment]: "cm-comment",
  [RangeType.Recurrence]: "cm-recurrence",
  [RangeType.listItemIndicator]: "cm-listItemIndicator",
  [RangeType.CheckboxItemIndicator]: "cm-checkboxItemIndicator",
  [RangeType.FrontmatterDelimiter]: "cm-frontMatterDelimiter",
  [RangeType.DateRangeColon]: "cm-daterangeColon",
  [RangeType.HeaderKey]: "cm-headerKey",
  [RangeType.Tag]: "cm-tag",
  [RangeType.HeaderKeyColon]: "cm-headerKeyColon",
  [RangeType.HeaderValue]: "cm-headerValue",
  [RangeType.PropertyKey]: "cm-propertyKey",
  [RangeType.PropertyKeyColon]: "cm-propertyKeyColon",
  [RangeType.PropertyValue]: "cm-propertyValue",
};

/**
 * Creates mark decorations for markwhen syntax highlighting within a code block.
 * @param code The markwhen code content
 * @param codeStartOffset The document offset where the code content starts (after opening fence + newline)
 * @returns Array of decoration ranges to apply
 */
function createMarkwhenSyntaxDecorations(
  code: string,
  codeStartOffset: number
): Range<Decoration>[] {
  const decorations: Range<Decoration>[] = [];
  
  try {
    const parsed = parse(code);
    const ranges = parsed.ranges;
    
    for (const range of ranges) {
      const className = rangeTypeToClass[range.type];
      if (className && range.to > range.from) {
        const from = codeStartOffset + range.from;
        const to = codeStartOffset + range.to;
        decorations.push(
          Decoration.mark({ class: className }).range(from, to)
        );
      }
    }
  } catch {
    // If parsing fails, return no decorations (code will display without highlighting)
  }
  
  return decorations;
}

/**
 * Markwhen JSON renderer (mw.json).
 * Code block gets syntax highlighting; widget shows parsed JSON.
 */
export const markwhenJsonRenderer: CodeBlockRenderer = {
  language: "mw.json",
  containerClass: "cm-markwhen-json-container",
  render(code: string, container: HTMLElement) {
    try {
      const parsed = parse(code);
      const jsonOutput = JSON.stringify(parsed, null, 2);
      container.innerHTML = `<pre class="cm-mw-json-output"><code>${escapeHtml(jsonOutput)}</code></pre>`;
    } catch (error) {
      container.innerHTML = `<pre class="cm-codeblock-render-error">${escapeHtml(
        error instanceof Error ? error.message : String(error)
      )}</pre>`;
    }
  },
};

/**
 * Markwhen Timeline renderer (mw.timeline).
 * Code block gets syntax highlighting; widget shows timeline visualization.
 */
export const markwhenTimelineRenderer: CodeBlockRenderer = {
  language: "mw.timeline",
  aliases: ["mw.gantt"],
  containerClass: "cm-markwhen-timeline-container",
  render(code: string, container: HTMLElement) {
    // Create iframe to embed timeline2 visualization
    const iframe = document.createElement("iframe");
    iframe.className = "cm-mw-timeline-iframe";
    iframe.setAttribute("sandbox", "allow-scripts allow-same-origin");
    iframe.setAttribute("loading", "lazy");
    
    // Encode markwhen content for URL
    const encoded = btoa(encodeURIComponent(code));
    iframe.src = `https://timeline2.markwhen.com#mw=${encoded}`;
    
    container.appendChild(iframe);
  },
};

/** Languages that get markwhen syntax highlighting in the code block itself */
const MARKWHEN_SYNTAX_LANGUAGES = ["mw", "mw.json", "mw.timeline", "mw.gantt"];

/**
 * Check if a language should have markwhen syntax highlighting
 */
function isMarkwhenLanguage(language: string): boolean {
  return MARKWHEN_SYNTAX_LANGUAGES.includes(language.toLowerCase());
}

/**
 * Escapes HTML special characters.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Registers a custom code block renderer.
 */
export function registerCodeBlockRenderer(renderer: CodeBlockRenderer): void {
  registeredRenderers.push(renderer);
}

/**
 * Clears all registered renderers.
 */
export function clearCodeBlockRenderers(): void {
  registeredRenderers = [];
}

/**
 * Gets all available renderers (default + registered).
 */
function getAllRenderers(): CodeBlockRenderer[] {
  return [...defaultRenderers, ...registeredRenderers];
}

/**
 * Finds a renderer for the given language.
 */
function findRenderer(language: string): CodeBlockRenderer | undefined {
  const normalizedLang = language.toLowerCase().trim();
  return getAllRenderers().find(
    (r) =>
      r.language.toLowerCase() === normalizedLang ||
      r.aliases?.some((a) => a.toLowerCase() === normalizedLang)
  );
}

/**
 * Creates the toggle button element.
 */
function createToggleButton(
  isCollapsed: boolean,
  language: string,
  onToggle: () => void
): HTMLElement {
  const button = document.createElement("button");
  button.className = "cm-codeblock-toggle";
  button.type = "button";
  button.title = isCollapsed ? "Show code" : "Hide code";
  button.setAttribute("aria-label", button.title);
  
  // Icon based on state
  const icon = isCollapsed
    ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>`  // code/expand icon
    : `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`;  // image/collapse icon
  
  button.innerHTML = icon;
  
  const label = document.createElement("span");
  label.className = "cm-codeblock-toggle-label";
  label.textContent = isCollapsed ? "Show code" : "Hide code";
  button.appendChild(label);
  
  button.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggle();
  });
  
  return button;
}

/**
 * Widget that renders a code block using its registered renderer.
 * Supports toggling between showing rendered output only or both code and output.
 */
class RenderedCodeBlockWidget extends WidgetType {
  private readonly code: string;
  private readonly language: string;
  private readonly renderer: CodeBlockRenderer;
  private readonly hash: string;
  private readonly codeBlockFrom: number;
  private readonly isCollapsed: boolean;

  constructor(
    code: string,
    language: string,
    renderer: CodeBlockRenderer,
    codeBlockFrom: number,
    isCollapsed: boolean
  ) {
    super();
    this.code = code;
    this.language = language;
    this.renderer = renderer;
    this.codeBlockFrom = codeBlockFrom;
    this.isCollapsed = isCollapsed;
    // Create a hash for comparison (include collapsed state)
    this.hash = `${language}:${code}:${isCollapsed}`;
  }

  eq(other: WidgetType): boolean {
    return (
      other instanceof RenderedCodeBlockWidget && other.hash === this.hash
    );
  }

  /**
   * Provide an estimated height for the widget to help CodeMirror with initial layout.
   * This is especially important for block widgets.
   */
  get estimatedHeight(): number {
    // Estimate based on language - mermaid tends to be larger
    if (this.language === "mermaid") {
      return 200;
    }
    if (this.language === "mw.timeline" || this.language === "mw.gantt") {
      return 300;
    }
    if (this.language === "mw.json") {
      // Estimate based on code length
      const lines = this.code.split("\n").length;
      return Math.min(400, 40 + lines * 16);
    }
    return 100;
  }

  toDOM(view: EditorView): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = `cm-codeblock-widget ${this.isCollapsed ? "cm-codeblock-collapsed" : ""}`;
    
    // Header with toggle button and language label
    const header = document.createElement("div");
    header.className = "cm-codeblock-header";
    
    const langLabel = document.createElement("span");
    langLabel.className = "cm-codeblock-lang";
    langLabel.textContent = this.language;
    header.appendChild(langLabel);
    
    const toggleBtn = createToggleButton(
      this.isCollapsed,
      this.language,
      () => {
        view.dispatch({
          effects: toggleCodeBlockViewEffect.of(this.codeBlockFrom),
        });
      }
    );
    header.appendChild(toggleBtn);
    
    wrapper.appendChild(header);
    
    // Rendered content container
    const container = document.createElement("div");
    container.className = `cm-codeblock-rendered ${this.renderer.containerClass || ""}`;
    container.setAttribute("aria-label", `Rendered ${this.language} diagram`);
    
    // Add a loading indicator
    const loading = document.createElement("div");
    loading.className = "cm-codeblock-loading";
    loading.textContent = `Rendering ${this.language}...`;
    container.appendChild(loading);

    // Render asynchronously
    const renderPromise = this.renderer.render(this.code, container);
    if (renderPromise instanceof Promise) {
      renderPromise.then(() => {
        // Remove loading indicator after render
        loading.remove();
        // Request CodeMirror to re-measure the document layout
        // This is critical for correct cursor positioning after async render
        view.requestMeasure();
      }).catch((error) => {
        loading.textContent = `Error rendering ${this.language}: ${error}`;
        loading.className = "cm-codeblock-render-error";
        view.requestMeasure();
      });
    } else {
      loading.remove();
    }

    wrapper.appendChild(container);
    return wrapper;
  }

  /**
   * Called when the widget DOM is being updated. We need to re-measure
   * if the content has changed.
   */
  updateDOM(dom: HTMLElement, view: EditorView): boolean {
    // Return false to indicate we want a full re-render
    // This ensures the widget is properly re-measured
    return false;
  }

  ignoreEvent(event: Event): boolean {
    // Allow click events on the toggle button
    if (event.type === "mousedown" || event.type === "click") {
      return false;
    }
    return true;
  }
}

/**
 * Parses a fenced code block to extract language and content.
 */
function parseFencedCodeBlock(
  state: EditorState,
  node: SyntaxNode
): { language: string; code: string; from: number; to: number } | null {
  const text = state.sliceDoc(node.from, node.to);
  const lines = text.split("\n");
  
  if (lines.length < 2) return null;
  
  // First line should be the opening fence with optional language
  // Allow dots in language (e.g., mw.json, mw.timeline)
  const openingLine = lines[0];
  const fenceMatch = openingLine.match(/^(`{3,}|~{3,})([\w.]*)/);
  if (!fenceMatch) return null;
  
  const fence = fenceMatch[1];
  const language = fenceMatch[2] || "";
  
  // Last line should be the closing fence
  const closingLine = lines[lines.length - 1].trim();
  if (!closingLine.startsWith(fence.charAt(0).repeat(fence.length))) {
    // Code block might not be closed yet
    return null;
  }
  
  // Extract code content (everything between opening and closing fences)
  const codeLines = lines.slice(1, -1);
  const code = codeLines.join("\n");
  
  return {
    language,
    code,
    from: node.from,
    to: node.to,
  };
}

/**
 * Options for the code block renderer extension.
 */
export type InkMdeCodeBlockRendererOptions = {
  /** 
   * Custom renderers to register. 
   * Default includes mermaid and markwhen renderers.
   */
  renderers?: CodeBlockRenderer[];
  /**
   * Whether to include the default mermaid renderer.
   * @default true
   */
  includeMermaid?: boolean;
  /**
   * Whether to include the markwhen renderers (mw, mw.json, mw.timeline).
   * @default true
   */
  includeMarkwhen?: boolean;
};

/**
 * Creates a CodeMirror extension that renders code blocks inline.
 * Supports languages like mermaid diagrams and markwhen.
 */
export const inkMdeCodeBlockRenderer = (
  options: InkMdeCodeBlockRendererOptions = {}
): Extension => {
  const { renderers = [], includeMermaid = true, includeMarkwhen = true } = options;

  // Register renderers (only for languages that need a widget, not plain mw)
  clearCodeBlockRenderers();
  if (includeMermaid) {
    registerCodeBlockRenderer(mermaidRenderer);
  }
  if (includeMarkwhen) {
    // Note: plain "mw" doesn't need a renderer - it only gets syntax highlighting
    registerCodeBlockRenderer(markwhenJsonRenderer);
    registerCodeBlockRenderer(markwhenTimelineRenderer);
  }
  renderers.forEach(registerCodeBlockRenderer);

  /**
   * Creates decorations for rendered code blocks.
   * - Adds syntax highlighting marks for markwhen code blocks
   * - Adds widget decorations for renderers that have them
   * - When collapsed, replaces the code block with the widget
   */
  const decorate = (state: EditorState): { 
    widgets: DecorationSet; 
    syntaxMarks: DecorationSet;
  } => {
    const widgets: Range<Decoration>[] = [];
    const syntaxMarks: Range<Decoration>[] = [];
    const collapsed = state.field(collapsedCodeBlocksField);

    syntaxTree(state).iterate({
      enter: (nodeRef) => {
        if (nodeRef.type.name === "FencedCode") {
          const node = nodeRef.node;
          const parsed = parseFencedCodeBlock(state, node);
          
          if (parsed && parsed.language) {
            // Check if there's a widget renderer for this language
            const renderer = findRenderer(parsed.language);
            const isCollapsed = renderer ? collapsed.has(parsed.from) : false;
            
            // Apply markwhen syntax highlighting to the code block content (only when not collapsed)
            if (!isCollapsed && includeMarkwhen && isMarkwhenLanguage(parsed.language)) {
              // Calculate offset: from + fence line + newline
              const firstLineEnd = state.doc.lineAt(parsed.from).to;
              const codeStartOffset = firstLineEnd + 1; // +1 for the newline after fence
              
              const mwDecorations = createMarkwhenSyntaxDecorations(
                parsed.code,
                codeStartOffset
              );
              syntaxMarks.push(...mwDecorations);
            }
            
            if (renderer) {
              // Create widget decoration
              const widget = new RenderedCodeBlockWidget(
                parsed.code,
                parsed.language,
                renderer,
                parsed.from,
                isCollapsed
              );
              
              if (isCollapsed) {
                // When collapsed, use Decoration.replace to replace the entire code block
                // This properly handles the height calculation in CodeMirror
                widgets.push(
                  Decoration.replace({
                    widget,
                    block: true,
                  }).range(parsed.from, parsed.to)
                );
              } else {
                // When expanded, show widget after the code block
                widgets.push(
                  Decoration.widget({
                    widget,
                    side: 1, // After the code block
                    block: true,
                  }).range(parsed.to)
                );
              }
            }
          }
        }
      },
    });

    return {
      widgets: widgets.length > 0 ? RangeSet.of(widgets, true) : Decoration.none,
      syntaxMarks: syntaxMarks.length > 0 ? RangeSet.of(syntaxMarks.sort((a, b) => a.from - b.from)) : Decoration.none,
    };
  };

  const buildDecorations = (state: EditorState): DecorationSet => {
    const { widgets, syntaxMarks } = decorate(state);
    const ranges: Range<Decoration>[] = [];
    widgets.between(0, state.doc.length, (from, to, value) => {
      ranges.push(value.range(from, to));
    });
    syntaxMarks.between(0, state.doc.length, (from, to, value) => {
      ranges.push(value.range(from, to));
    });
    return ranges.length > 0 ? RangeSet.of(ranges, true) : Decoration.none;
  };

  const codeBlockDecorationsField = StateField.define<DecorationSet>({
    create(state) {
      return buildDecorations(state);
    },
    update(value, tr) {
      const hasToggle = tr.effects.some((effect) =>
        effect.is(toggleCodeBlockViewEffect),
      );
      const treeChanged = syntaxTree(tr.startState) !== syntaxTree(tr.state);

      if (tr.docChanged || hasToggle || treeChanged) {
        return buildDecorations(tr.state);
      }

      return tr.changes.empty ? value : value.map(tr.changes);
    },
    provide(field) {
      return EditorView.decorations.from(field);
    },
  });

  // Styles for rendered code blocks
  const codeBlockRendererStyles = EditorView.baseTheme({
    // Widget wrapper
    ".cm-codeblock-widget": {
      margin: "0rem 0",
      borderRadius: "0.5rem",
      border: "1px solid rgba(0, 0, 0, 0.1)",
      overflow: "hidden",
      backgroundColor: "rgba(0, 0, 0, 0.02)",
    },
    // Header with toggle button
    ".cm-codeblock-header": {
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "0.375rem 0.75rem",
      backgroundColor: "rgba(0, 0, 0, 0.04)",
      borderBottom: "1px solid rgba(0, 0, 0, 0.08)",
      fontSize: "0.75rem",
    },
    ".cm-codeblock-lang": {
      fontFamily: "ui-monospace, monospace",
      color: "#6b7280",
      fontWeight: "500",
      textTransform: "uppercase",
      letterSpacing: "0.025em",
    },
    ".cm-codeblock-toggle": {
      display: "inline-flex",
      alignItems: "center",
      gap: "0.375rem",
      padding: "0.25rem 0.5rem",
      border: "none",
      borderRadius: "0.25rem",
      backgroundColor: "transparent",
      color: "#6b7280",
      cursor: "pointer",
      fontSize: "0.75rem",
      fontFamily: "inherit",
      transition: "background-color 0.15s, color 0.15s",
    },
    ".cm-codeblock-toggle:hover": {
      backgroundColor: "rgba(0, 0, 0, 0.08)",
      color: "#374151",
    },
    ".cm-codeblock-toggle-label": {
      display: "none",
    },
    "@media (min-width: 640px)": {
      ".cm-codeblock-toggle-label": {
        display: "inline",
      },
    },
    // Rendered content
    ".cm-codeblock-rendered": {
      padding: "1rem",
      overflow: "auto",
    },
    ".cm-codeblock-loading": {
      color: "#6b7280",
      fontStyle: "italic",
      fontSize: "0.875rem",
    },
    ".cm-codeblock-render-error": {
      color: "#dc2626",
      fontSize: "0.875rem",
      whiteSpace: "pre-wrap",
      fontFamily: "ui-monospace, monospace",
    },
    // Mermaid specific
    ".cm-mermaid-container": {
      display: "flex",
      justifyContent: "center",
      alignItems: "center",
    },
    ".cm-mermaid-container svg": {
      maxWidth: "100%",
      height: "auto",
    },
    // Markwhen JSON output
    ".cm-markwhen-json-container": {
      padding: "0",
    },
    ".cm-mw-json-output": {
      margin: "0",
      padding: "0.75rem 1rem",
      fontSize: "0.75rem",
      lineHeight: "1.4",
      fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
      whiteSpace: "pre-wrap",
      wordBreak: "break-word",
      maxHeight: "400px",
      overflow: "auto",
    },
    // Markwhen Timeline iframe
    ".cm-markwhen-timeline-container": {
      padding: "0",
      minHeight: "300px",
    },
    ".cm-mw-timeline-iframe": {
      width: "100%",
      height: "300px",
      minHeight: "300px",
      border: "none",
      borderRadius: "0 0 0.375rem 0.375rem",
    },
    // Dark mode styles
    "&.dark .cm-codeblock-widget, .dark & .cm-codeblock-widget": {
      backgroundColor: "rgba(255, 255, 255, 0.03)",
      borderColor: "rgba(255, 255, 255, 0.1)",
    },
    "&.dark .cm-codeblock-header, .dark & .cm-codeblock-header": {
      backgroundColor: "rgba(255, 255, 255, 0.05)",
      borderBottomColor: "rgba(255, 255, 255, 0.08)",
    },
    "&.dark .cm-codeblock-lang, .dark & .cm-codeblock-lang": {
      color: "#9ca3af",
    },
    "&.dark .cm-codeblock-toggle, .dark & .cm-codeblock-toggle": {
      color: "#9ca3af",
    },
    "&.dark .cm-codeblock-toggle:hover, .dark & .cm-codeblock-toggle:hover": {
      backgroundColor: "rgba(255, 255, 255, 0.1)",
      color: "#d1d5db",
    },
    "&.dark .cm-codeblock-loading, .dark & .cm-codeblock-loading": {
      color: "#9ca3af",
    },
  });

  return [
    collapsedCodeBlocksField,
    codeBlockDecorationsField,
    codeBlockRendererStyles,
  ];
};

export default inkMdeCodeBlockRenderer;
