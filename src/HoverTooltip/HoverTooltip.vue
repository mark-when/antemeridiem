<script setup lang="ts">
import { usePage } from "@/Pages/composables/usePage";
import type { EventPath } from "@/Views/ViewOrchestrator/useStateSerializer";
import { computed, toRaw } from "vue";

const { codeMirror, visualizations, eventDetail } = usePage();

const hovering = computed(() => codeMirror.hoveringEventPaths.value);
const showInEditor = () =>
  hovering.value && codeMirror.showInEditor(hovering.value);
const select = () =>
  hovering.value && eventDetail.setDetailEventPath(hovering.value!);

const showInTimeline = () => {
  if (visualizations.currentView.value?.name !== "Timeline") {
    visualizations.selectedViewUrl.value = "markwhen.timeline";
  }
  if (hovering.value) {
    const path = toRaw(hovering.value) as EventPath;
    visualizations.jumpToPath(path);
  }
};
</script>

<template>
  <div class="flex flex-row items-center gap-1 px-px py-px">
    <button
      class="p-1 hover:bg-zinc-300 dark:hover:bg-zinc-800"
      title="Show in editor"
      @click="showInEditor"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        class="h-4 w-4"
        viewBox="0 0 20 20"
        fill="currentColor"
      >
        <path
          d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z"
        />
      </svg>
    </button>
    <button
      class="p-1 hover:bg-zinc-300 dark:hover:bg-zinc-800"
      title="Show details"
      @click="select"
    >
      <svg
        class="h-4 w-4"
        focusable="false"
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="currentColor"
      >
        <path
          d="M17 10H7v2h10v-2zm2-7h-1V1h-2v2H8V1H6v2H5c-1.11 0-1.99.9-1.99 2L3 19c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H5V8h14v11zm-5-5H7v2h7v-2z"
        ></path>
      </svg>
    </button>
    <!-- <button
      class="p-1 disabled:text-zinc-400 dark:disabled:text-zinc-500 dark:hover:bg-zinc-800 hover:bg-zinc-300"
      @click="showInTimeline"
      title="Show in timeline"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        class="h-4 w-4"
      >
        <path
          fill="currentColor"
          d="m 13 13 h -5 c -0.55 0 -1 -0.45 -1 -1 s 0.45 -1 1 -1 h 5 c 0.55 0 1 0.45 1 1 s -0.45 1 -1 1 z m -1 -4 h -7 c -0.55 0 -1 -0.45 -1 -1 s 0.45 -1 1 -1 h 7 c 0.55 0 1 0.45 1 1 s -0.45 1 -1 1 z m -9 -4 h 0 c -0.55 0 -1 -0.45 -1 -1 s 0.45 -1 1 -1 h 2 c 0.55 0 1 0.45 1 1 s -0.45 1 -1 1 z"
        ></path>
      </svg>
    </button> -->
  </div>
</template>

<style scoped></style>
