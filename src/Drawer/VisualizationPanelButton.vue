<script setup lang="ts">
import { unref, computed, ref } from "vue";
import PanelButton from "./PanelButton.vue";
import { usePageStore } from "@/Pages/pageStore";
import { PanelVisualization } from "@/Panels/panelStore";

const pageStore = usePageStore();

const vizVisible = computed(
  // @ts-ignore
  () => pageStore.activePageState?.panels.visualizationPanelState.visible
);
const toggleViz = () =>
  pageStore.activePageState?.panels.setVisibility(
    PanelVisualization,
    !vizVisible.value
  );

const vizIconPath = computed(() => {
  const path = unref(
    pageStore.activePageState?.visualizations.currentView
  )?.iconSvgPath;
  return path;
});
const pickingView = computed(() => {
  return unref(
    pageStore.activePageState?.visualizations.showingVisualizationsPicker
  );
});
const showPicker = () => {
  pageStore.activePageState?.panels.setVisibility(PanelVisualization, true);
  pageStore.activePageState?.visualizations.showPicker();
};
</script>

<template>
  <PanelButton :selected="!!vizVisible" @click="toggleViz">
    <div class="h-6 w-6 md:w-5 md:h-5 shrink-0">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        class="h-full w-full"
        v-if="vizIconPath && !pickingView"
      >
        <path
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linejoin="round"
          stroke-linecap="round"
          :d="vizIconPath"
        ></path>
      </svg>
      <svg
        v-else
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-full w-full"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <rect x="8" y="8" width="8" height="8" rx="1" />
      </svg>
    </div>
    <button
      @click.stop="showPicker"
      class="hidden md:block rounded-sm hover:bg-zinc-200 dark:hover:bg-zinc-700"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        class="h-5 w-5"
      >
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
        <circle cx="5" cy="12" r="1" />
      </svg>
    </button>
  </PanelButton>
</template>

<style scoped></style>
