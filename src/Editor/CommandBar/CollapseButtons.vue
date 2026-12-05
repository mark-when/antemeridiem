<script setup lang="ts">
import CommandBarButtonGroup from "./CommandBarButtonGroup.vue";
import CommandBarButton from "./CommandBarButton.vue";
import { usePage } from "@/Pages/composables/usePage";

defineProps<{ enabled: boolean }>();
const { codeMirror } = usePage();
</script>

<template>
  <CommandBarButtonGroup>
    <CommandBarButton
      :disabled="!enabled"
      @click.stop="codeMirror.collapseAll"
      title="Collapse all"
    >
      <svg
        class="md:h-4 md:w-4 w-5 h-5"
        focusable="false"
        aria-hidden="true"
        viewBox="0 0 24 24"
        data-testid="UnfoldMoreIcon"
        fill="currentColor"
        stroke-width="1"
        stroke="currentColor"
        stroke-linecap="round"
      >
        <path
          d="M7.41 18.59 8.83 20 12 16.83 15.17 20l1.41-1.41L12 14l-4.59 4.59zm9.18-13.18L15.17 4 12 7.17 8.83 4 7.41 5.41 12 10l4.59-4.59z"
        ></path>
      </svg>
    </CommandBarButton>
    <CommandBarButton
      :disabled="!enabled"
      @click.stop="codeMirror.expandAll"
      title="Expand all"
    >
      <svg
        class="md:h-4 md:w-4 h-5 w-5"
        focusable="false"
        aria-hidden="true"
        viewBox="0 0 24 24"
        data-testid="UnfoldMoreIcon"
        fill="currentColor"
        stroke-width="1"
        stroke="currentColor"
        stroke-linecap="round"
      >
        <path
          d="M12 5.83 15.17 9l1.41-1.41L12 3 7.41 7.59 8.83 9 12 5.83zm0 12.34L8.83 15l-1.41 1.41L12 21l4.59-4.59L15.17 15 12 18.17z"
        ></path>
      </svg>
    </CommandBarButton>
  </CommandBarButtonGroup>
</template>

<style scoped></style>
