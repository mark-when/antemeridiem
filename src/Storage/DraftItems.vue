<script setup lang="ts">
import NamedDraftItem from "@/Menu/Drafts/NamedDraftItem.vue";
import { useDraftsStore } from "./draftsStore";
import type { SomePage } from "@/Pages/src/Page";
import type { Draft } from "./getDrafts";
import { DraftStorage } from "./Storager";
import { usePageStore } from "@/Pages/pageStore";
import { onMounted } from "vue";

const draftsStore = useDraftsStore();
const pageStore = usePageStore();

const nameForDays = (days: Draft[][]) => {
  const draft = days[0][0];
  if (draft.name) {
    if (draft.name === "__draft") {
      return "Draft";
    }
    return draft.name;
  }
  return "Other";
};

const isDraftPage = (page: SomePage | undefined, days: Draft[][]) => {
  if (page) {
    if (page.storage instanceof DraftStorage) {
      return page.storage.name === nameForDays(days);
    }
  }
  return false;
};
const isActive = (days: Draft[][]) => isDraftPage(pageStore.activePage, days);

const isSecondary = (days: Draft[][]) =>
  pageStore.pages.some((page) => isDraftPage(page as SomePage, days));

onMounted(() => {
  draftsStore.refreshDrafts();
});
</script>

<template>
  <NamedDraftItem
    :active="isActive(namedDraft)"
    :secondary="isSecondary(namedDraft)"
    :days="namedDraft"
    v-for="namedDraft in draftsStore.drafts"
  />
</template>

<style scoped></style>
