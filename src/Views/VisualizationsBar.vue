<script setup lang="ts">
import CommandBarButtonGroup from "@/Editor/CommandBar/CommandBarButtonGroup.vue";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import Sort from "@/Drawer/ViewSettings/Sort.vue";
import JumpButton from "@/Jump/JumpButton.vue";
import Filter from "@/Drawer/ViewSettings/Tags/Filter.vue";
import { usePage } from "@/Pages/composables/usePage";
import { computed } from "vue";

const { visualizations } = usePage();

const selectedUrl = computed(() => visualizations.selectedViewUrl.value);
const selectedView = computed(() => visualizations.currentView.value);
const vizIconPath = computed(() => selectedView.value?.iconSvgPath);
</script>

<template>
  <div
    class="flex flex-row text-sm gap-2 noScrollBar font-medium font-sans w-full"
  >
    <div class="flex flex-row overflow-scroll gap-2 noScrollBar">
      <CommandBarButtonGroup>
        <CommandBarButton
          @click="visualizations.showingVisualizationsPicker.value = true"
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
            class="h-3.5 w-3.5"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <rect x="8" y="8" width="8" height="8" rx="1" />
          </svg>
          <div>Views</div>
        </CommandBarButton>
        <svg
          v-if="!visualizations.showingVisualizationsPicker.value"
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
          class="h-3 w-3"
        >
          <path d="m9 18 6-6-6-6" />
        </svg>
        <CommandBarButton
          v-if="!visualizations.showingVisualizationsPicker.value"
          @click="visualizations.showingVisualizationsPicker.value = true"
          ><svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            class="h-4 w-4"
            v-if="vizIconPath"
          >
            <path
              stroke="currentColor"
              fill="none"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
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
            class="h-4 w-4"
          >
            <rect x="3" y="3" width="18" height="18" rx="2" />
            <rect x="8" y="8" width="8" height="8" rx="1" />
          </svg>
          <div>{{ selectedView?.name ?? selectedUrl }}</div>
        </CommandBarButton>
      </CommandBarButtonGroup>
    </div>
    <div class="justify-center grow hidden @lg:flex"></div>
    <div class="flex flex-row ml-auto">
    </div>
  </div>
</template>

<style scoped></style>
