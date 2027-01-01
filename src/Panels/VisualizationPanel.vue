<script setup lang="ts">
import { computed } from "vue";
import Panel from "./Panel.vue";
import VisualizationsBar from "@/Views/VisualizationsBar.vue";
import Visualizations from "../Views/Visualizations.vue";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import Sort from "@/Drawer/ViewSettings/Sort.vue";
import JumpButton from "@/Jump/JumpButton.vue";
import Filter from "@/Drawer/ViewSettings/Tags/Filter.vue";
import { usePage } from "@/Pages/composables/usePage";

const page = usePage();
const { panels } = page;
const fileType = computed(
  () => (page.page.storage as any).fileType ?? "markwhen",
);
const isMarkwhen = computed(() => fileType.value === "markwhen");
const supportsPreview = computed(() => fileType.value === "markwhen");

const switchView = () => {
  if (!supportsPreview.value) {
    return;
  }
  const ps = panels.panelState.value;
  if (ps("editor").visible) {
    panels.setVisibility("visualization", true);
  } else {
    panels.setVisibility("editor", true);
  }
};
</script>

<template>
  <Panel :name="'visualization'" data-mw-region="view">
    <template #left>
      <VisualizationsBar v-if="isMarkwhen"></VisualizationsBar>
    </template>
    <template #right>
      <template v-if="isMarkwhen">
        <Sort></Sort>
        <JumpButton></JumpButton>
        <Filter></Filter>
        <span class="px-1"></span>
      </template>
      <UTooltip v-if="supportsPreview" arrow text="Editor">
        <command-bar-button aria-label="Editor" @click="switchView">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round"
            class="h-3.5 w-3.5"
          >
            <path
              d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
            ></path>
            <path d="m15 5 4 4"></path>
          </svg>
        </command-bar-button>
      </UTooltip>
    </template>
    <Visualizations v-if="isMarkwhen"></Visualizations>
    <div
      v-else
      class="flex items-center justify-center text-sm text-mw-text-muted px-6"
    >
      Preview is not available for this file type.
    </div>
    <div v-if="isMarkwhen" class="absolute inset-0 frameCover"></div>
  </Panel>
</template>

<style scoped>
.frameCover {
  pointer-events: none;
}
.resizing .frameCover {
  pointer-events: auto;
}
</style>
