<script setup lang="ts">
import { computed } from "vue";
import MarkdownIt from "markdown-it";
import { usePage } from "@/Pages/composables/usePage";

const page = usePage();

const markdown = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});

const rawText = computed(() => page.codeMirror.currentTextRef.value || "");
const rendered = computed(() => markdown.render(rawText.value));
const empty = computed(() => !rawText.value.trim().length);
</script>

<template>
  <div class="markdown-preview overflow-y-auto w-full h-full">
    <div
      v-if="empty"
      class="text-sm text-zinc-500 dark:text-zinc-400 px-6 py-4"
    >
      Nothing to preview yet. Add some markdown in the editor to see it rendered here.
    </div>
    <div
      v-else
      class="px-6 py-5 prose-base leading-6 text-zinc-800 dark:text-zinc-100 markdown-preview__body"
      v-html="rendered"
    ></div>
  </div>
</template>

<style scoped>
@reference "../index.css";

.markdown-preview {
  @apply dark:bg-zinc-800;
  color: #111827;
}

.dark .markdown-preview {
  color: #e5e7eb;
}

.markdown-preview__body :deep(h1),
.markdown-preview__body :deep(h2),
.markdown-preview__body :deep(h3),
.markdown-preview__body :deep(h4),
.markdown-preview__body :deep(h5),
.markdown-preview__body :deep(h6) {
  font-weight: 700;
  letter-spacing: -0.01em;
  margin: 0.75em 0 0.4em;
}

.markdown-preview__body :deep(p) {
  margin: 0.4em 0 0.8em;
}

.markdown-preview__body :deep(a) {
  color: #0f766e;
  text-decoration: underline;
}

.dark .markdown-preview__body :deep(a) {
  color: #5eead4;
}

.markdown-preview__body :deep(code) {
  background: rgba(0, 0, 0, 0.04);
  padding: 0.15rem 0.35rem;
  border-radius: 0.3rem;
  font-family: ui-monospace, SFMono-Regular, SFMono-Regular, Menlo, Monaco,
    Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 0.95em;
}

.dark .markdown-preview__body :deep(code) {
  background: rgba(255, 255, 255, 0.06);
}

.markdown-preview__body :deep(pre) {
  background: rgba(0, 0, 0, 0.04);
  padding: 0.9rem 1rem;
  border-radius: 0.5rem;
  overflow-x: auto;
}

.dark .markdown-preview__body :deep(pre) {
  background: rgba(255, 255, 255, 0.06);
}

.markdown-preview__body :deep(ul),
.markdown-preview__body :deep(ol) {
  padding-left: 1.5rem;
  margin: 0.2em 0 0.8em;
}

.markdown-preview__body :deep(blockquote) {
  border-left: 4px solid #e5e7eb;
  padding-left: 0.9rem;
  color: #4b5563;
  margin: 0.6em 0;
}

.dark .markdown-preview__body :deep(blockquote) {
  border-left-color: #27272a;
  color: #d1d5db;
}

.markdown-preview__body :deep(table) {
  border-collapse: collapse;
  margin: 0.8em 0;
}

.markdown-preview__body :deep(th),
.markdown-preview__body :deep(td) {
  border: 1px solid #e5e7eb;
  padding: 0.35rem 0.6rem;
}

.dark .markdown-preview__body :deep(th),
.dark .markdown-preview__body :deep(td) {
  border-color: #27272a;
}
</style>
