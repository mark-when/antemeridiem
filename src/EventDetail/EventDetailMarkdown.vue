<script setup lang="ts">
import EventMarkdown from "@/Markwhen/EventMarkdown.vue";
import type { MarkdownBlock, Range } from "@markwhen/parser";

const props = defineProps<{
  markdownBlocks: MarkdownBlock[];
  matchedListItems: Range[];
  pageId: number;
}>();
</script>

<template>
  <div class="px-3 overflow-auto">
    <EventMarkdown
      :supplemental="markdownBlocks"
      :matched-list-items="matchedListItems"
      :page-id="pageId"
    />
  </div>
</template>

<style scoped></style>
