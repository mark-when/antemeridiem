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
      class="text-base dark:text-zinc-300 text-zinc-700 h-full mainCodeMirror"
      :class="settingsStore.eventSpacers ? 'spaced' : ''"
      ref="codeMirrorContainer"
    ></div>
  </div>
</template>

<style>
@reference "../../index.css";

.foldButton {
  @apply dark:text-zinc-500 text-zinc-400;
  opacity: 0;
}
.foldButtonRight {
  opacity: 1;
}
.foldButton.cm-foldButton-visible {
  opacity: 1;
}
.foldButtonDown {
  @apply dark:text-zinc-500 text-zinc-400;
}
.mainCodeMirror {
  .cm-gutters {
    @apply bg-transparent;
    left: calc(max(0px, (100% - 768px) / 2));
  }
  .cm-gutter .cm-gutterElement:hover .foldButton {
    opacity: 1;
  }
  .cm-editor {
    @apply h-full;
  }
  .cm-content {
    margin-left: calc(max(0px, (100% - 768px) / 2));
    margin-right: calc(max(0px, (100% - 768px) / 2) + 1rem);
  }
  .firstInlineImage {
    margin-left: calc(max(0px, (100% - 768px) / 2) + 0.5rem);
  }
  .lastInlineImage {
    margin-right: calc((100% - 768px) / 2 + 1rem);
  }
}
.dark .mainCodeMirror .cm-content {
  @apply caret-zinc-300;
}
.mainCodeMirror {
  .cm-scroller {
    @apply mx-4;
  }
  .cm-table-widget {
    .cm-scroller {
      @apply mx-0;
    }
  }
  .cm-table-cell-content {
    code {
      color: var(--ink-internal-syntax-code-color);
      @apply bg-zinc-200/70 text-zinc-900 dark:bg-zinc-900/70 dark:text-zinc-100 px-1;
    }
  }
}

.mainCodeMirror {
  .tok-meta {
    @apply text-slate-600;
  }
  .tok-link {
    @apply text-blue-600 underline;
  }
  .tok-heading {
    @apply text-blue-700 font-bold underline;
  }
  .tok-emphasis {
    @apply italic;
  }
  .tok-strong {
    @apply font-bold;
  }
  .tok-strikethrough {
    @apply line-through;
  }
  .tok-keyword {
    @apply text-purple-600;
  }
  .tok-atom,
  .tok-bool,
  .tok-url,
  .tok-contentSeparator,
  .tok-labelName {
    @apply text-indigo-600;
  }
  .tok-literal,
  .tok-inserted {
    @apply text-green-700;
  }
  .tok-string,
  .tok-deleted {
    @apply text-red-600;
  }
  .tok-regexp,
  .tok-escape,
  .tok-stringSpecial {
    @apply text-orange-600;
  }
  .tok-variableName.tok-definition {
    @apply text-blue-600;
  }
  .tok-variableName.tok-local {
    @apply text-fuchsia-600;
  }
  .tok-typeName,
  .tok-namespace {
    @apply text-emerald-800;
  }
  .tok-className {
    @apply text-cyan-700;
  }
  .tok-variableName.tok-special,
  .tok-macroName {
    @apply text-violet-700;
  }
  .tok-propertyName.tok-definition {
    @apply text-blue-700;
  }
  .tok-comment {
    @apply text-amber-700;
  }
  .tok-invalid {
    @apply text-red-600;
  }
}

.dark .mainCodeMirror {
  .tok-meta {
    @apply text-slate-400;
  }
  .tok-link {
    @apply text-blue-400 underline;
  }
  .tok-heading {
    @apply text-blue-300 font-bold underline;
  }
  .tok-keyword {
    @apply text-purple-400;
  }
  .tok-atom,
  .tok-bool,
  .tok-url,
  .tok-contentSeparator,
  .tok-labelName {
    @apply text-indigo-400;
  }
  .tok-literal,
  .tok-inserted {
    @apply text-green-400;
  }
  .tok-string,
  .tok-deleted {
    @apply text-red-400;
  }
  .tok-regexp,
  .tok-escape,
  .tok-stringSpecial {
    @apply text-orange-400;
  }
  .tok-variableName.tok-definition {
    @apply text-blue-400;
  }
  .tok-variableName.tok-local {
    @apply text-fuchsia-400;
  }
  .tok-typeName,
  .tok-namespace {
    @apply text-emerald-500;
  }
  .tok-className {
    @apply text-cyan-400;
  }
  .tok-variableName.tok-special,
  .tok-macroName {
    @apply text-violet-400;
  }
  .tok-propertyName.tok-definition {
    @apply text-blue-300;
  }
  .tok-comment {
    @apply text-amber-400;
  }
  .tok-invalid {
    @apply text-red-500;
  }
}

.dark .mainCodeMirror {
  --table-border-color: #444;
  --table-header-bg: #2d2d2d;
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
    v-bind(font), system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
    sans-serif;
  --ink-internal-syntax-atom-color: #7c3aed;
  --ink-internal-syntax-meta-color: #475569;
  --ink-internal-syntax-emphasis-color: #0f172a;
  --ink-internal-syntax-emphasis-font-style: italic;
  --ink-internal-syntax-strong-color: #0f172a;
  --ink-internal-syntax-strong-font-weight: 700;
  --ink-internal-syntax-strikethrough-color: #64748b;
  --ink-internal-syntax-strikethrough-text-decoration: line-through;
  --ink-internal-syntax-comment-color: #94a3b8;
  --ink-internal-syntax-comment-font-style: italic;
  --ink-internal-syntax-code-color: #052608;
  --ink-internal-syntax-code-font-family:
    "SF Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas,
    "Liberation Mono", "Courier New", monospace;
  --ink-internal-syntax-name-color: #1e293b;
  --ink-internal-syntax-name-label-color: #64748b;
  --ink-internal-syntax-name-property-color: #334155;
  --ink-internal-syntax-name-property-definition-color: #1d4ed8;
  --ink-internal-syntax-name-variable-color: #0f172a;
  --ink-internal-syntax-name-variable-definition-color: #1d4ed8;
  --ink-internal-syntax-name-variable-local-color: #0f172a;
  --ink-internal-syntax-name-variable-special-color: #7c3aed;
  --ink-internal-syntax-heading-color: #0f172a;
  --ink-internal-syntax-heading-font-weight: 700;
  --ink-internal-syntax-heading1-color: #0f172a;
  /* --ink-internal-syntax-heading1-font-size: 60%; */
  --ink-internal-syntax-heading1-font-weight: 700;
  --ink-internal-syntax-heading2-color: #0f172a;
  /* --ink-internal-syntax-heading2-font-size: 65%; */
  --ink-internal-syntax-heading2-font-weight: 700;
  --ink-internal-syntax-heading3-color: #0f172a;
  /* --ink-internal-syntax-heading3-font-size: 80%; */
  --ink-internal-syntax-heading3-font-weight: 600;
  --ink-internal-syntax-heading4-color: #0f172a;
  /* --ink-internal-syntax-heading4-font-size: 80%; */
  --ink-internal-syntax-heading4-font-weight: 600;
  --ink-internal-syntax-heading5-color: #0f172a;
  /* --ink-internal-syntax-heading5-font-size: 80%; */
  --ink-internal-syntax-heading5-font-weight: 600;
  --ink-internal-syntax-heading6-color: #0f172a;
  /* --ink-internal-syntax-heading6-font-size: 80%; */
  --ink-internal-syntax-heading6-font-weight: 600;
  --ink-internal-syntax-keyword-color: #7c3aed;
  --ink-internal-syntax-number-color: #16a34a;
  --ink-internal-syntax-operator-color: #0f172a;
  --ink-internal-syntax-punctuation-color: #475569;
  --ink-internal-syntax-link-color: #2563eb;
  --ink-internal-syntax-url-color: #2563eb;
  --ink-internal-syntax-string-color: #dc2626;
  --ink-internal-syntax-string-special-color: #b91c1c;
  --ink-internal-syntax-processing-instruction-color: #94a3b8;
}

.dark .mainCodeMirror .ink-mde-container {
  --ink-internal-syntax-atom-color: #c4b5fd;
  --ink-internal-syntax-meta-color: #94a3b8;
  --ink-internal-syntax-emphasis-color: #e2e8f0;
  --ink-internal-syntax-strong-color: #f8fafc;
  --ink-internal-syntax-strikethrough-color: #94a3b8;
  --ink-internal-syntax-comment-color: #94a3b8;
  --ink-internal-syntax-code-color: #98c292;
  --ink-internal-syntax-name-color: #e2e8f0;
  --ink-internal-syntax-name-label-color: #94a3b8;
  --ink-internal-syntax-name-property-color: #cbd5f5;
  --ink-internal-syntax-name-property-definition-color: #93c5fd;
  --ink-internal-syntax-name-variable-color: #e2e8f0;
  --ink-internal-syntax-name-variable-definition-color: #93c5fd;
  --ink-internal-syntax-name-variable-local-color: #e2e8f0;
  --ink-internal-syntax-name-variable-special-color: #c4b5fd;
  --ink-internal-syntax-heading-color: #f8fafc;
  --ink-internal-syntax-heading1-color: #f8fafc;
  --ink-internal-syntax-heading2-color: #f1f5f9;
  --ink-internal-syntax-heading3-color: #e2e8f0;
  --ink-internal-syntax-heading4-color: #e2e8f0;
  --ink-internal-syntax-heading5-color: #cbd5f5;
  --ink-internal-syntax-heading6-color: #cbd5f5;
  --ink-internal-syntax-keyword-color: #c4b5fd;
  --ink-internal-syntax-number-color: #86efac;
  --ink-internal-syntax-operator-color: #e2e8f0;
  --ink-internal-syntax-punctuation-color: #94a3b8;
  --ink-internal-syntax-link-color: #93c5fd;
  --ink-internal-syntax-url-color: #93c5fd;
  --ink-internal-syntax-string-color: #fca5a5;
  --ink-internal-syntax-string-special-color: #f87171;
  --ink-internal-syntax-processing-instruction-color: #94a3b8;
}

.mainCodeMirror .ink-mde-search-panel {
  background-color: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 6px 8px;
  position: absolute;
  right: 12px;
  top: 12px;
  width: clamp(10rem, 40%, 18rem);
  z-index: 10;
}

.dark .mainCodeMirror .ink-mde-search-panel {
  @apply bg-zinc-800 border-zinc-700;
}

.mainCodeMirror .ink-mde-search-input {
  width: 100%;
  border: none;
  outline: none;
  font-size: 12px;
  color: #0f172a;
  background: transparent;
}

.dark .mainCodeMirror .ink-mde-search-input {
  @apply text-zinc-100;
}

.mainCodeMirror .ink-tooltip-option[aria-selected] {
  background: rgba(148, 163, 184, 0.2);
}

.mainCodeMirror .cm-blockquote {
  background-color: #f8fafc;
  border-left: 4px solid #cbd5f5;
}

.dark .mainCodeMirror .cm-blockquote {
  @apply bg-zinc-900 border-indigo-500/40;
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
    @apply bg-zinc-200/50 dark:bg-zinc-900/70 font-mono;
  }
  .cm-codeblock-open {
    @apply rounded-t-lg;
  }
  .cm-codeblock-close,
  .cm-codeblock-end {
    @apply rounded-b-lg;
  }
  .cm-code {
    @apply bg-green-700/10 text-amber-900 dark:bg-zinc-900/70 dark:text-amber-100  border-green-950/50 dark:border-green-950;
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
    background: #f8fafc;
    border: 1px solid #e2e8f0;
  }
}

.dark .mainCodeMirror .cm-image-backdrop {
  @apply bg-zinc-900 border-zinc-700;
}
/* .mainCodeMirror .cm-line {
  margin-left: calc(max(0px, (100% - 768px) / 2));
  margin-right: calc(max(0px, (100% - 768px) / 2) + 1rem);
} */
@media (min-width: 1024px) {
  .mainCodeMirror .cm-line {
    margin-left: calc(max(0px, (100% - 768px) / 2));
  }
  .mainCodeMirror .firstInlineImage {
    margin-left: calc(max(0px, (100% - 768px) / 2) + 0.25rem);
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
  @apply underline decoration-dotted dark:decoration-zinc-400 decoration-zinc-700;
}
/* .dark .cmt-keyword {
  @apply text-red-300;
}

.cmt-keyword {
  @apply text-red-700;
} */

.mainCodeMirror {
  .cm-recurrence {
    @apply text-orange-700! dark:text-orange-400!;
    & * {
      color: inherit !important;
    }
  }
  .cm-daterange {
    @apply text-amber-900! dark:text-amber-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-daterangeColon {
    @apply dark:text-zinc-400! text-zinc-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-comment {
    @apply text-zinc-500! dark:text-zinc-400!;
    & * {
      color: inherit !important;
    }
  }
  .cm-section {
    @apply dark:text-purple-400! text-purple-800!;
    & * {
      color: inherit !important;
    }
  }
  .cm-foldPlaceholder {
    @apply bg-zinc-100! dark:bg-zinc-800! dark:border-zinc-700! dark:text-zinc-100! border! border-zinc-200! text-zinc-600! px-0.5! mx-1!;
  }
  .cm-tag {
    @apply text-blue-800! dark:text-blue-300!;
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
    /* @apply bg-zinc-200/75 dark:bg-zinc-600 rounded-sm; */
    @apply bg-zinc-200/50 ring-zinc-300 ring-1 rounded-xs dark:ring-zinc-600 dark:bg-zinc-700;
  }
  .cm-listItemIndicator {
    @apply dark:text-yellow-300! text-yellow-700!;
    & * {
      color: inherit !important;
    }
  }
  .cm-checkboxItemIndicator {
    @apply dark:text-yellow-300! text-yellow-700!;
    & * {
      color: inherit !important;
    }
  }
  .cm-frontMatterDelimiter {
    @apply dark:text-zinc-500! text-zinc-400!;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerKey {
    @apply dark:text-amber-400! text-amber-700!;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerKeyColon {
    @apply dark:text-zinc-400! text-zinc-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-headerValue {
    @apply dark:text-slate-400! text-slate-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyKey {
    @apply dark:text-amber-400! text-amber-700!;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyValue {
    @apply dark:text-slate-400! text-slate-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-propertyKeyColon {
    @apply dark:text-zinc-400! text-zinc-500!;
    & * {
      color: inherit !important;
    }
  }
  .cm-selectionBackground {
    @apply bg-zinc-300! dark:bg-zinc-600!;
  }
  .cm-cursor {
    @apply border-zinc-900 dark:border-zinc-400;
  }
  .cm-changedLine {
    border-style: dashed;
    @apply border-zinc-600! dark:border-zinc-400!;
  }
  .cm-merge-b {
    .cm-changedText {
      background: none; /*linear-gradient(#22bb2266, #22bb2266) bottom/100% 2px no-repeat; */
    }
  }
  .cm-message-error {
    @apply underline decoration-wavy dark:decoration-red-600 decoration-red-500 decoration-1;
  }
  .cm-message-warning {
    @apply underline decoration-wavy dark:decoration-zinc-500 decoration-zinc-300 decoration-1;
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
  @apply dark:bg-theme-900/75 bg-theme-300/25;
}

.mainCodeMirror .quickInsertContainer {
  @apply text-zinc-300 dark:text-zinc-600;
}

@media (hover: hover) {
  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonDateRange {
    @apply text-amber-800 dark:text-amber-500;
  }

  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonColon {
    @apply dark:text-zinc-400 text-zinc-500;
  }
  .mainCodeMirror .quickInsertContainer:hover .quickInsertButtonCursor {
    @apply dark:border-zinc-400 border-zinc-500 border-solid;
  }
}

.mainCodeMirror .quickInsertButtonCursor {
  @apply border-r border-dotted border-zinc-300 dark:border-zinc-600;
}

.mainCodeMirror .cm-tooltip {
  @apply dark:bg-zinc-700! text-zinc-500! dark:text-zinc-400! border-zinc-300! bg-zinc-50! dark:border-zinc-600! rounded! px-1! shadow-lg!;
}
.mainCodeMirror .cm-tooltip-section {
  @apply rounded!;
}
.mainCodeMirror .cm-completionLabel {
}
.mainCodeMirror .cm-completionInfo-right {
  top: 0 !important;
  @apply ml-1;
}
.mainCodeMirror .cm-tooltip-autocomplete {
  @apply py-0.5 shadow;
}
.mainCodeMirror .cm-tooltip-autocomplete ul li[aria-selected] {
  @apply text-blue-700! dark:text-blue-200! bg-blue-100! dark:bg-blue-900!;
}
.mainCodeMirror .cm-reLink {
  display: inline-flex;
  @apply p-1 hover:bg-zinc-200 dark:hover:bg-zinc-400 dark:bg-zinc-500 rounded;
}
.mainCodeMirror .cm-import {
  @apply rounded-lg px-1 border;
}
.mainCodeMirror .cm-importEnabled {
  @apply bg-theme-100 border-theme-300 dark:bg-theme-800 dark:border-theme-500;
}
.mainCodeMirror .cm-importDisabled {
  @apply bg-zinc-100 dark:bg-zinc-700 dark:border-zinc-500;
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
  @apply stroke-white dark:stroke-black;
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
  @apply rounded-xs text-sm dark:bg-zinc-900 bg-white font-medium;
  position: absolute;
  top: calc(-100% - 2px);
  left: -2px;
  width: max-content;
  border-width: 1px;
  z-index: 10;
  font-family:
    system-ui,
    -apple-system,
    BlinkMacSystemFont,
    "Segoe UI",
    Roboto,
    Oxygen,
    Ubuntu,
    Cantarell,
    "Open Sans",
    "Helvetica Neue",
    sans-serif;
}
.mainCodeMirror .cm-gutter.cm-gutter-hover {
  overflow: visible;
}

.mainCodeMirror a {
  text-decoration: underline;
}

.mainCodeMirror.spaced {
  .cm-event-line {
    @apply dark:bg-zinc-900/50 bg-zinc-300/25;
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
  /* .cm-event-hover-line {
      @apply bg-zinc-300/50 dark:bg-zinc-950/50;
    } */
}

/* .cm-event-hover-line {
  @apply bg-zinc-200/50 dark:bg-zinc-700/50;
} */
.cm-gutter-marker-color-bar {
  width: 0.125rem;
}
.mainCodeMirror {
  .cm-collapsed-old {
    margin-left: calc(max(0px, (100% - 768px) / 2) + 0.375rem);
    margin-right: calc(max(0px, (100% - 768px) / 2) + 1rem);

    @apply cursor-pointer;

    .cm-collapsed-old-inner {
      @apply flex flex-row items-center justify-center text-xs h-full italic py-4;
    }
    button {
      font-family:
        system-ui,
        -apple-system,
        BlinkMacSystemFont,
        "Segoe UI",
        Roboto,
        Oxygen,
        Ubuntu,
        Cantarell,
        "Open Sans",
        "Helvetica Neue",
        sans-serif;
      @apply text-zinc-500 bg-zinc-200/25 dark:bg-zinc-800 dark:text-zinc-400 rounded-lg cursor-pointer shadow-xs border border-zinc-200/50 dark:border-zinc-700/50;
    }
  }
  .cm-collapsed-old:hover {
    button {
      @apply bg-zinc-200/50 dark:bg-zinc-700/50;
    }
    .spacer-line {
      @apply bg-zinc-200 dark:bg-zinc-700/50;
    }
  }
  .spacer-line {
    height: 1px;
    @apply bg-zinc-300/50 dark:bg-zinc-700/50 grow;
  }
}
</style>
