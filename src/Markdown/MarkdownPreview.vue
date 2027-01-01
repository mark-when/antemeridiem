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
      class="text-sm text-mw-text-muted px-6 py-4"
    >
      Nothing to preview yet. Add some markdown in the editor to see it rendered here.
    </div>
    <div
      v-else
      class="px-6 py-5 prose-base leading-6 text-mw-text markdown-preview__body"
      v-html="rendered"
    ></div>
  </div>
</template>

<style scoped>
@reference "../index.css";

.markdown-preview {
  @apply bg-mw-primary;
  color: var(--mw-text-primary);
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
  color: var(--mw-syntax-heading);
}

.markdown-preview__body :deep(p) {
  margin: 0.4em 0 0.8em;
}

.markdown-preview__body :deep(a) {
  color: var(--mw-syntax-link);
  text-decoration: underline;
}

.markdown-preview__body :deep(code) {
  background: var(--mw-syntax-code-bg);
  padding: 0.15rem 0.35rem;
  border-radius: 0.3rem;
  font-family: var(--mw-font-mono);
  font-size: 0.95em;
}

.markdown-preview__body :deep(pre) {
  background: var(--mw-syntax-code-bg);
  padding: 0.9rem 1rem;
  border-radius: 0.5rem;
  overflow-x: auto;
}

.markdown-preview__body :deep(ul),
.markdown-preview__body :deep(ol) {
  padding-left: 1.5rem;
  margin: 0.2em 0 0.8em;
}

.markdown-preview__body :deep(blockquote) {
  border-left: 4px solid var(--mw-syntax-blockquote-border);
  padding-left: 0.9rem;
  color: var(--mw-text-secondary);
  margin: 0.6em 0;
}

.markdown-preview__body :deep(table) {
  border-collapse: collapse;
  margin: 0.8em 0;
}

.markdown-preview__body :deep(th),
.markdown-preview__body :deep(td) {
  border: 1px solid var(--mw-border-default);
  padding: 0.35rem 0.6rem;
}
</style>
