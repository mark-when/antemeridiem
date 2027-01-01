<script setup lang="ts">
import { useSettingsStore } from "@/Settings/settingsStore";
import {
  computed,
  nextTick,
  onMounted,
  onUnmounted,
  ref,
  watch,
  type WatchStopHandle,
} from "vue";
import { useTagColorHead } from "./composables/useTagColorHead";
import { usePage } from "@/Pages/composables/usePage";
import { useThrottleFn } from "@vueuse/core";
import { useAppStore } from "@/App/appStore";
import { EditorView } from "@codemirror/view";

const codeMirrorContainer = ref<HTMLDivElement | null>(null);
const { codeMirror, page } = usePage();
const settingsStore = useSettingsStore();
const fileType = computed(() => page.storage.fileType ?? "markwhen");
const resolvedAppearance = computed(() =>
  settingsStore.resolveEditorAppearance(fileType.value),
);
const font = computed(() => resolvedAppearance.value.font);
const topShadow = ref(false);
const appStore = useAppStore();
const scroller = ref<HTMLDivElement>();

const scroll = useThrottleFn(
  () => {
    topShadow.value = shouldShowTopShadow();
  },
  100,
  true,
  true,
);

const shouldShowTopShadow = () => {
  const c = scroller.value;
  if (!c) {
    return false;
  }
  return c.scrollTop > 0;
};

const bindScroller = () => {
  scroller.value?.removeEventListener("scroll", scroll);
  scroller.value = codeMirrorContainer.value
    ?.getElementsByClassName("cm-scroller")
    .item(0) as HTMLDivElement;
  scroller.value?.addEventListener("scroll", scroll, { passive: true });
  topShadow.value = shouldShowTopShadow();
};

const initCodeMirror = async () => {
  await nextTick();
  codeMirror.init(codeMirrorContainer);
  bindScroller();
};

useTagColorHead();
let watchStop: WatchStopHandle;
let fileTypeWatchStop: WatchStopHandle;
onMounted(() => {
  initCodeMirror();
  setTimeout(() => {
    codeMirror.editorView.value?.dispatch({
      effects: EditorView.scrollIntoView(0),
    });
  }, 0);

  watchStop = watch(
    () => appStore.windowDimensions,
    ({ width }, prev) => {
      const compartments = codeMirror.getCompartments();
      const foldGutter = compartments?.foldGutter;
      const foldExtension = codeMirror.getConfiguredFoldGutterExtension?.();
      if (!foldGutter || !foldExtension) {
        return;
      }
      if ((!prev || prev.width >= 1024) && width < 1024) {
        codeMirror.editorView.value?.dispatch({
          effects: foldGutter.reconfigure([]),
        });
      } else if ((!prev || prev.width < 1024) && width >= 1024) {
        codeMirror.editorView.value?.dispatch({
          effects: foldGutter.reconfigure(foldExtension),
        });
      }
    },
    {
      immediate: true,
    },
  );

  fileTypeWatchStop = watch(fileType, async (next, prev) => {
    if (!prev || next === prev) {
      return;
    }
    await initCodeMirror();
  });
});

onUnmounted(() => {
  watchStop?.();
  fileTypeWatchStop?.();
  scroller.value?.removeEventListener("scroll", scroll);
  codeMirror.destroy?.();
});

// const kd = (e: KeyboardEvent) => e.key === "Escape" && codeMirror.blur();
</script>

<template>
  <div
    class="relative noScrollBar"
    style="overflow-y: scroll; overflow-x: auto"
  >
    <div
      class="absolute top-0 w-full"
      style="
        clip-path: polygon(0 0, 100% 0, calc(100% - 1rem) 100%, 1rem 100%);
        z-index: 2;
      "
      :style="{
        background: `linear-gradient(
    to top,
    rgba(255, 255, 255, 0) 50%,
    rgba(0, 0, 0, ${settingsStore.inferredDarkMode ? 0.2 : 0.04})
  )`,
        height: topShadow ? '0.6rem' : 0,
        transition: `height 0.15s ease-in-out`,
      }"
    ></div>
    <div
      class="text-base h-full mainCodeMirror"
      :class="settingsStore.eventSpacers ? 'spaced' : ''"
      ref="codeMirrorContainer"
    ></div>
  </div>
</template>

<style>
@reference "../../index.css";

.foldButton {
  color: var(--mw-editor-gutter-fg, #a1a1aa);
  opacity: 0;
}
.foldButtonRight {
  opacity: 1;
}
.foldButton.cm-foldButton-visible {
  opacity: 1;
}
.foldButtonDown {
  color: var(--mw-editor-gutter-fg, #a1a1aa);
}
.mainCodeMirror {
  color: var(--mw-editor-fg, #3f3f46);
  background-color: var(--mw-editor-bg, transparent);
  --editor-column-width: clamp(20rem, var(--mw-editor-max-width), 200rem);
  --editor-center-inset: max(0px, (100% - var(--editor-column-width)) / 2);
  --table-border-color: var(--mw-border-default, #e4e4e7);
  --table-header-bg: var(--mw-bg-elevated, #fafafa);

  .cm-gutters {
    background-color: var(--mw-editor-gutter-bg, transparent);
    color: var(--mw-editor-gutter-fg, #a1a1aa);
    left: var(--editor-center-inset);
    margin-right: clamp(0px, var(--mw-editor-gutter-gap), 3rem);
  }
  .cm-gutter .cm-gutterElement:hover .foldButton {
    opacity: 1;
  }
  .cm-editor {
    @apply h-full;
    color: var(--mw-editor-fg, #3f3f46);
  }
  .cm-content {
    caret-color: var(--mw-editor-cursor, #18181b);
    margin-left: var(--editor-center-inset);
    margin-right: calc(var(--editor-center-inset) + 1rem);
  }
  .cm-activeLine,
  .cm-activeLineGutter {
    background-color: var(--mw-editor-active-line, rgba(24, 24, 27, 0.05));
  }
  .firstInlineImage {
    margin-left: calc(var(--editor-center-inset) + 0.5rem);
  }
  .lastInlineImage {
    margin-right: calc((100% - var(--editor-column-width)) / 2 + 1rem);
  }
  .cm-scroller {
    margin-inline: clamp(0px, var(--mw-editor-padding-x), 4rem);
  }
  .cm-table-widget {
    .cm-scroller {
      @apply mx-0;
    }
  }
  .cm-table-cell-content {
    code {
      background-color: var(--mw-syntax-code-bg, rgba(228, 228, 231, 0.6));
      color: var(--mw-text-primary, #18181b);
      padding-inline: 0.25rem;
    }
  }
  .cm-gutter-marker-container {
    color: var(--mw-editor-gutter-fg, #a1a1aa);
  }
  .cm-gutter-marker-default {
    background-color: var(--mw-editor-gutter-fg, #a1a1aa);
  }
  .cm-gutter-marker-muted {
    background-color: color-mix(
      in srgb,
      var(--mw-editor-gutter-fg, #a1a1aa) 50%,
      transparent
    );
  }
  .cm-event-spacer-bar {
    background-color: color-mix(
      in srgb,
      var(--mw-border-strong, #d4d4d8) 50%,
      transparent
    );
  }
}

.mainCodeMirror {
  .tok-meta {
    color: var(--mw-syntax-muted, #71717a);
  }
  .tok-link {
    color: var(--mw-syntax-link, #2563eb);
    text-decoration: underline;
  }
  .tok-heading {
    color: var(--mw-syntax-heading, #18181b);
    font-weight: 700;
    text-decoration: underline;
  }
  .tok-emphasis {
    font-style: italic;
  }
  .tok-strong {
    font-weight: 700;
  }
  .tok-strikethrough {
    text-decoration: line-through;
  }
  .tok-keyword {
    color: var(--mw-syntax-section, #6b21a8);
  }
  .tok-atom,
  .tok-bool,
  .tok-url,
  .tok-contentSeparator,
  .tok-labelName {
    color: var(--mw-syntax-tag, #1e40af);
  }
  .tok-literal,
  .tok-inserted {
    color: var(--mw-status-success, #15803d);
  }
  .tok-string,
  .tok-deleted {
    color: var(--mw-status-error, #dc2626);
  }
  .tok-regexp,
  .tok-escape,
  .tok-stringSpecial {
    color: var(--mw-syntax-recurrence, #c2410c);
  }
  .tok-variableName.tok-definition {
    color: var(--mw-syntax-link, #2563eb);
  }
  .tok-variableName.tok-local {
    color: var(--mw-syntax-section, #6b21a8);
  }
  .tok-typeName,
  .tok-namespace {
    color: var(--mw-status-success, #15803d);
  }
  .tok-className {
    color: var(--mw-status-info, #1d4ed8);
  }
  .tok-variableName.tok-special,
  .tok-macroName {
    color: var(--mw-syntax-section, #6b21a8);
  }
  .tok-propertyName.tok-definition {
    color: var(--mw-syntax-tag, #1e40af);
  }
  .tok-comment {
    color: var(--mw-syntax-comment, #71717a);
  }
  .tok-invalid {
    color: var(--mw-status-error, #dc2626);
  }
}

.mainCodeMirror {
  .cm-heading-1 {
    font-size: 1.4rem;
  }
  .cm-heading-2 {
    font-size: 1.3rem;
  }
  .cm-heading-3 {
    font-size: 1.2rem;
  }
  .cm-heading-4 {
    font-size: 1.1rem;
  }
  .cm-heading-5,
  .cm-heading-6 {
    font-size: 1rem;
  }
}

.mainCodeMirror .ink-mde-container {
  --ink-internal-font-family:
    v-bind(font),
    var(
      --mw-font-ui,
      system-ui,
      -apple-system,
      BlinkMacSystemFont,
      "Segoe UI",
      sans-serif
    );
  --ink-internal-syntax-atom-color: var(--mw-syntax-section, #6b21a8);
  --ink-internal-syntax-meta-color: var(--mw-syntax-value, #64748b);
  --ink-internal-syntax-emphasis-color: var(--mw-text-primary, #18181b);
  --ink-internal-syntax-emphasis-font-style: italic;
  --ink-internal-syntax-strong-color: var(--mw-text-primary, #18181b);
  --ink-internal-syntax-strong-font-weight: 700;
  --ink-internal-syntax-strikethrough-color: var(--mw-syntax-muted, #71717a);
  --ink-internal-syntax-strikethrough-text-decoration: line-through;
  --ink-internal-syntax-comment-color: var(--mw-syntax-comment, #71717a);
  --ink-internal-syntax-comment-font-style: italic;
  --ink-internal-syntax-code-color: var(--mw-accent-hover, #375a37);
  --ink-internal-syntax-code-font-family: var(
    --mw-font-mono,
    "SF Mono",
    ui-monospace,
    SFMono-Regular,
    Menlo,
    Monaco,
    Consolas,
    "Liberation Mono",
    "Courier New",
    monospace
  );
  --ink-internal-syntax-name-color: var(--mw-editor-fg, #3f3f46);
  --ink-internal-syntax-name-label-color: var(--mw-syntax-value, #64748b);
  --ink-internal-syntax-name-property-color: var(--mw-text-secondary, #3f3f46);
  --ink-internal-syntax-name-property-definition-color: var(
    --mw-syntax-tag,
    #1e40af
  );
  --ink-internal-syntax-name-variable-color: var(--mw-text-primary, #18181b);
  --ink-internal-syntax-name-variable-definition-color: var(
    --mw-syntax-tag,
    #1e40af
  );
  --ink-internal-syntax-name-variable-local-color: var(
    --mw-text-primary,
    #18181b
  );
  --ink-internal-syntax-name-variable-special-color: var(
    --mw-syntax-section,
    #6b21a8
  );
  --ink-internal-syntax-heading-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading-font-weight: 700;
  --ink-internal-syntax-heading1-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading1-font-weight: 700;
  --ink-internal-syntax-heading2-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading2-font-weight: 700;
  --ink-internal-syntax-heading3-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading3-font-weight: 600;
  --ink-internal-syntax-heading4-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading4-font-weight: 600;
  --ink-internal-syntax-heading5-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading5-font-weight: 600;
  --ink-internal-syntax-heading6-color: var(--mw-syntax-heading, #18181b);
  --ink-internal-syntax-heading6-font-weight: 600;
  --ink-internal-syntax-keyword-color: var(--mw-syntax-section, #6b21a8);
  --ink-internal-syntax-number-color: var(--mw-status-success, #15803d);
  --ink-internal-syntax-operator-color: var(--mw-text-primary, #18181b);
  --ink-internal-syntax-punctuation-color: var(--mw-syntax-muted, #71717a);
  --ink-internal-syntax-link-color: var(--mw-syntax-link, #2563eb);
  --ink-internal-syntax-url-color: var(--mw-syntax-link, #2563eb);
  --ink-internal-syntax-string-color: var(--mw-status-error, #dc2626);
  --ink-internal-syntax-string-special-color: var(
    --mw-syntax-recurrence,
    #c2410c
  );
  --ink-internal-syntax-processing-instruction-color: var(
    --mw-syntax-muted,
    #71717a
  );
}

.mainCodeMirror .ink-mde-search-panel {
  background-color: var(--mw-bg-elevated, #fafafa);
  border: 1px solid var(--mw-border-default, #e4e4e7);
  border-radius: var(--mw-radius-lg, 0.5rem);
  padding: 6px 8px;
  position: absolute;
  right: 12px;
  top: 12px;
  width: clamp(10rem, 40%, 18rem);
  z-index: 10;
}

.mainCodeMirror .ink-mde-search-input {
  width: 100%;
  border: none;
  outline: none;
  font-size: 12px;
  color: var(--mw-text-primary, #18181b);
  background: transparent;
}

.mainCodeMirror .ink-tooltip-option[aria-selected] {
  background: var(--mw-editor-tooltip-selected-bg, #dbeafe);
  color: var(--mw-editor-tooltip-selected-fg, #1d4ed8);
}

.mainCodeMirror .cm-blockquote {
  background-color: var(--mw-bg-secondary, #f4f4f5);
  border-left: 4px solid var(--mw-syntax-blockquote-border, #d4d4d8);
}

.mainCodeMirror {
  .cm-blockquote-open {
    border-top-left-radius: 8px;
    border-top-right-radius: 8px;
  }
  .cm-blockquote-close {
    border-bottom-left-radius: 8px;
    border-bottom-right-radius: 8px;
  }
  .cm-codeblock {
    background-color: var(--mw-syntax-code-bg, rgba(228, 228, 231, 0.6));
    font-family: var(
      --mw-font-mono,
      ui-monospace,
      SFMono-Regular,
      Menlo,
      monospace
    );
  }
  .cm-codeblock-open {
    @apply rounded-t-lg;
  }
  .cm-codeblock-close,
  .cm-codeblock-end {
    @apply rounded-b-lg;
  }
  .cm-code {
    background-color: var(--mw-syntax-code-bg, rgba(228, 228, 231, 0.6));
    color: var(--mw-syntax-date, #78350f);
    border-color: var(--mw-border-default, #e4e4e7);
    padding: 0 4px;
  }
  .cm-code-open {
    border-radius: 4px 0 0 4px;
    padding-left: 4px;
    padding-right: 0;
  }
  .cm-code-close {
    border-radius: 0 4px 4px 0;
    padding-left: 0;
    padding-right: 4px;
  }

  .cm-image-backdrop {
    background-color: var(--mw-bg-secondary, #f4f4f5);
    border: 1px solid var(--mw-border-default, #e4e4e7);
  }
}

@media (min-width: 1024px) {
  .mainCodeMirror .cm-line {
    margin-left: var(--editor-center-inset);
  }
  .mainCodeMirror .firstInlineImage {
    margin-left: calc(var(--editor-center-inset) + 0.25rem);
  }
}
.mainCodeMirror .cm-focused {
  outline: none !important;
}
.mainCodeMirror .inlineImageText {
  @apply hidden;
}
.mainCodeMirror .cm-link-punctuation-hidden {
  @apply hidden;
}
.mainCodeMirror .cm-link-text {
  text-decoration-line: underline;
  text-decoration-style: dotted;
  text-decoration-color: var(--mw-text-muted, #71717a);
}

.mainCodeMirror {
  .cm-recurrence {
    color: var(--mw-syntax-recurrence, #c2410c) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-daterange {
    color: var(--mw-syntax-date, #78350f) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-daterangeColon {
    color: var(--mw-syntax-muted, #71717a) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-comment {
    color: var(--mw-syntax-comment, #71717a) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-section {
    color: var(--mw-syntax-section, #6b21a8) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-foldPlaceholder {
    background-color: var(--mw-bg-elevated, #fafafa) !important;
    border: 1px solid var(--mw-border-default, #e4e4e7) !important;
    color: var(--mw-text-secondary, #3f3f46) !important;
    padding-inline: 0.125rem !important;
    margin-inline: 0.25rem !important;
  }
  .cm-tag {
    color: var(--mw-syntax-tag, #1e40af) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-colorPicker {
    @apply rounded-xs cursor-pointer;
  }
}

.cm-gutters {
  @apply border-none!;
}

.mainCodeMirror .cm-colorPickerWrapper {
  display: inline-flex;
  margin-right: 0.2ch;
  height: 0.6em;
  width: 0.6em;
}
.mainCodeMirror .cm-colorPickerWrapper input[type="color"] {
  cursor: pointer;
  height: 100%;
  width: 100%;
  padding: 0;
  border: none;
}

.mainCodeMirror
  .cm-colorPickerWrapper
  input[type="color"]::-webkit-color-swatch-wrapper {
  padding: 0;
}

.mainCodeMirror
  .cm-colorPickerWrapper
  input[type="color"]::-webkit-color-swatch {
  border: none;
  border-radius: 0.125rem;
}
.mainCodeMirror .cm-colorPickerWrapper input[type="color"]::-moz-color-swatch {
  border: none;
  border-radius: 0.125rem;
}
.mainCodeMirror {
  .cm-event-hover {
    background-color: color-mix(
      in srgb,
      var(--mw-bg-hover, #e4e4e7) 60%,
      transparent
    );
    box-shadow: 0 0 0 1px var(--mw-border-strong, #d4d4d8);
    border-radius: var(--mw-radius-sm, 0.25rem);
  }
  .cm-listItemIndicator {
    color: var(--mw-syntax-list, #a16207) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-checkboxItemIndicator {
    color: var(--mw-syntax-list, #a16207) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-frontMatterDelimiter {
    color: var(--mw-syntax-muted, #71717a) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerKey {
    color: var(--mw-syntax-key, #b45309) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerKeyColon {
    color: var(--mw-syntax-muted, #71717a) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerValue {
    color: var(--mw-syntax-value, #64748b) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyKey {
    color: var(--mw-syntax-key, #b45309) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyValue {
    color: var(--mw-syntax-value, #64748b) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyKeyColon {
    color: var(--mw-syntax-muted, #71717a) !important;
    & * {
      color: inherit !important;
    }
  }
  .cm-selectionBackground {
    background-color: var(--mw-editor-selection, #d4d4d8) !important;
  }
  .cm-cursor,
  .cm-dropCursor {
    border-left-color: var(--mw-editor-cursor, #18181b) !important;
  }
  .cm-changedLine {
    border-style: dashed;
    border-color: var(--mw-text-muted, #71717a) !important;
  }
  .cm-merge-b {
    .cm-changedText {
      background: none;
    }
  }
  .cm-message-error {
    text-decoration: underline wavy var(--mw-status-error, #dc2626) 1px;
  }
  .cm-message-warning {
    text-decoration: underline wavy var(--mw-status-warning, #a16207) 1px;
  }
  .cm-completionIcon-date {
    height: 0.8rem;
    background-color: currentColor;
    content: "";
    mask-type: alpha;
    mask-size: contain;
    mask-repeat: no-repeat;
    mask-image: url("data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIyLjUiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIgY2xhc3M9Imx1Y2lkZSBsdWNpZGUtY2FsZW5kYXItaWNvbiBsdWNpZGUtY2FsZW5kYXIiPjxwYXRoIGQ9Ik04IDJ2NCIvPjxwYXRoIGQ9Ik0xNiAydjQiLz48cmVjdCB3aWR0aD0iMTgiIGhlaWdodD0iMTgiIHg9IjMiIHk9IjQiIHJ4PSIyIi8+PHBhdGggZD0iTTMgMTBoMTgiLz48L3N2Zz4=");
    margin-bottom: -0.05rem;
  }
  .cm-completionIcon-tz {
    &:after {
      content: "TZ";
      font-size: smaller;
      vertical-align: middle;
    }
  }
  .indented-wrapped-line {
    border-left: var(--indented) solid transparent;
  }
  .indented-wrapped-line:before {
    content: "";
    margin-left: calc(-1 * var(--indented));
  }
}

.mainCodeMirror .cm-checkboxWidgetWrapper {
  display: inline-flex;
}
.mainCodeMirror .cm-checkbox {
  height: 11px;
  width: 11px;
}
.mainCodeMirror .cm-event-detail {
  background-color: color-mix(
    in srgb,
    var(--mw-accent-subtle, #e8f1e7) 65%,
    transparent
  );
}

.mainCodeMirror .quickInsertContainer {
  color: var(--mw-border-strong, #d4d4d8);
}

@media (hover: hover) {
  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonDateRange {
    color: var(--mw-syntax-date, #78350f);
  }

  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonColon {
    color: var(--mw-syntax-muted, #71717a);
  }
  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonCursor {
    border-color: var(--mw-syntax-muted, #71717a);
    border-style: solid;
  }
}

.mainCodeMirror .quickInsertButtonCursor {
  border-right: 1px dotted var(--mw-border-strong, #d4d4d8);
}

.mainCodeMirror .cm-tooltip {
  background-color: var(--mw-editor-tooltip-bg, #fafafa) !important;
  color: var(--mw-editor-tooltip-fg, #71717a) !important;
  border: 1px solid var(--mw-editor-tooltip-border, #d4d4d8) !important;
  border-radius: var(--mw-radius-md, 0.375rem) !important;
  padding-inline: 0.25rem !important;
  box-shadow: var(--mw-shadow-md, 0 8px 18px rgba(0, 0, 0, 0.14)) !important;
}
.mainCodeMirror .cm-tooltip-section {
  border-radius: var(--mw-radius-md, 0.375rem) !important;
}
.mainCodeMirror .cm-completionLabel {
}
.mainCodeMirror .cm-completionInfo-right {
  top: 0 !important;
  @apply ml-1;
}
.mainCodeMirror .cm-tooltip-autocomplete {
  @apply py-0.5;
  box-shadow: var(--mw-shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.06));
}
.mainCodeMirror .cm-tooltip-autocomplete ul li[aria-selected] {
  color: var(--mw-editor-tooltip-selected-fg, #1d4ed8) !important;
  background-color: var(--mw-editor-tooltip-selected-bg, #dbeafe) !important;
}
.mainCodeMirror .cm-reLink {
  display: inline-flex;
  padding: 0.25rem;
  border-radius: var(--mw-radius-sm, 0.25rem);
  background-color: var(--mw-bg-elevated, #fafafa);
}
.mainCodeMirror .cm-reLink:hover {
  background-color: var(--mw-bg-hover, #e4e4e7);
}
.mainCodeMirror .cm-import {
  border-radius: var(--mw-radius-lg, 0.5rem);
  padding-inline: 0.25rem;
  border: 1px solid var(--mw-border-default, #e4e4e7);
}
.mainCodeMirror .cm-importEnabled {
  background-color: var(--mw-accent-subtle, #e8f1e7);
  border-color: var(--mw-accent-border, #a9cca9);
}
.mainCodeMirror .cm-importDisabled {
  background-color: var(--mw-bg-secondary, #f4f4f5);
  border-color: var(--mw-border-strong, #d4d4d8);
}
.mainCodeMirror .cm-importCheckbox {
  @apply px-1;
}
.mainCodeMirror .cm-importEnabledCheckbox {
  @apply pr-1;
}
.mainCodeMirror .cm-importStatus {
  display: inline-flex;
  @apply pl-1;
}
.mainCodeMirror .cm-openImportWidget {
  display: inline-flex;
  border-radius: 5px;
  background-color: currentColor;
  @apply ml-1;
}
.mainCodeMirror .cm-openImportWidget > svg {
  stroke: var(--mw-editor-bg, #ffffff);
}
.mainCodeMirror .cm-collabCursor {
  width: 0px;
  height: 1.3em;
  vertical-align: top;
  display: inline-flex;
  position: relative;
}
.mainCodeMirror .cm-collabCursor-inner {
  @apply rounded;
  position: absolute;
  top: 0;
  left: -1px;
  right: -1px;
  bottom: 0;
}
.mainCodeMirror .cm-collabCursor-top {
  position: absolute;
  top: 0;
  left: -2px;
  right: -2px;
  height: 4px;
}
.mainCodeMirror .cm-collabCursor-innerDisplayName {
  @apply px-1;
}
.mainCodeMirror .cm-collabCursor-displayName {
  border-radius: var(--mw-radius-sm, 0.25rem);
  font-size: 0.875rem;
  line-height: 1.25rem;
  background-color: var(--mw-editor-bg, #ffffff);
  color: var(--mw-text-primary, #18181b);
  font-weight: 500;
  position: absolute;
  top: calc(-100% - 2px);
  left: -2px;
  width: max-content;
  border-width: 1px;
  z-index: 10;
  font-family: var(
    --mw-font-ui,
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Roboto,
    sans-serif
  );
}
.mainCodeMirror .cm-gutter.cm-gutter-hover {
  overflow: visible;
}

.mainCodeMirror a {
  text-decoration: underline;
}

.mainCodeMirror.spaced {
  .cm-event-line {
    background-color: var(--mw-editor-active-line, rgba(24, 24, 27, 0.05));
  }
  .cm-event-spacer {
    height: 8px;
    @apply cursor-text;
  }
  .cm-event-start-line {
    @apply rounded-t-lg;
  }
  .cm-event-end-line {
    @apply rounded-b-lg;
  }
}

.cm-gutter-marker-color-bar {
  width: 0.125rem;
}
.mainCodeMirror {
  .cm-collapsed-old {
    margin-left: calc(var(--editor-center-inset) + 0.375rem);
    margin-right: calc(var(--editor-center-inset) + 1rem);

    @apply cursor-pointer;

    .cm-collapsed-old-inner {
      @apply flex flex-row items-center justify-center text-xs h-full italic py-4;
    }
    button {
      font-family: var(
        --mw-font-ui,
        system-ui,
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        Roboto,
        sans-serif
      );
      color: var(--mw-text-muted, #71717a);
      background-color: var(--mw-bg-elevated, #fafafa);
      border-radius: var(--mw-radius-lg, 0.5rem);
      cursor: pointer;
      box-shadow: var(--mw-shadow-sm, 0 1px 2px rgba(0, 0, 0, 0.06));
      border: 1px solid var(--mw-border-default, #e4e4e7);
    }
  }
  .cm-collapsed-old:hover {
    button {
      background-color: var(--mw-bg-hover, #e4e4e7);
    }
    .spacer-line {
      background-color: var(--mw-border-strong, #d4d4d8);
    }
  }
  .spacer-line {
    height: 1px;
    background-color: var(--mw-border-default, #e4e4e7);
    flex-grow: 1;
  }
}
</style>
