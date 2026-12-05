<script setup lang="ts">
import { usePageStore } from "@/Pages/pageStore";
import Page from "@/Pages/Page.vue";
import EmptyPage from "@/Pages/EmptyPage/EmptyPage.vue";
import PendingPage from "./PendingPage.vue";
import { Page as PageModel, PendingPage as PendingPageModel } from "./src/Page";
import { useWindowChrome } from "@/App/composables/useWindowChrome";
const pageStore = usePageStore();
const { isStandalone } = useWindowChrome();
</script>

<template>
  <div class="flex w-full h-full" v-if="pageStore.paneOrder.length">
    <div
      v-for="(paneId, i) in pageStore.paneOrder"
      :key="paneId"
      class="flex flex-col w-full h-full flex-1"
      :class="{
        'border-l dark:border-zinc-700 border-zinc-300': i > 0,
      }"
      @mousedown="pageStore.setActivePane(paneId)"
    >
      <EmptyPage
        v-if="!pageStore.orderedPagesForPane(paneId).length"
        :class="{
          'border-b': isStandalone,
          'border-t': isStandalone,
        }"
      ></EmptyPage>
      <template
        v-for="page in pageStore.orderedPagesForPane(paneId)"
        :key="page.id"
      >
        <Page
          v-if="page instanceof PageModel"
          :page="page"
          v-show="page.id === pageStore.panes[paneId]?.activePageId"
        ></Page>
        <PendingPage
          v-else-if="page instanceof PendingPageModel"
          :pending="page"
          v-show="page.id === pageStore.panes[paneId]?.activePageId"
        ></PendingPage>
      </template>
    </div>
  </div>
  <EmptyPage
    v-else
    :class="{
      'border-b': isStandalone,
      'border-t': isStandalone,
    }"
  ></EmptyPage>
</template>

<style scoped></style>
