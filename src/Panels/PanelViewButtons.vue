<script setup lang="ts">
import { computed } from "vue";
import CommandBarButton from "@/Editor/CommandBar/CommandBarButton.vue";
import { usePage } from "@/Pages/composables/usePage";

const props = defineProps<{
  moveListener: (e: MouseEvent | TouchEvent) => void;
}>();
const emit = defineEmits<{ (event: "close"): void }>();

const page = usePage();
const isMoving = page.panels.isMoving;
</script>

<template>
  <div class="flex flex-row items-center justify-center pointer-events-none ml-auto">
    <slot></slot>
    <div
      class="flex flex-row items-center justify-center dark:bg-zinc-800 pointer-events-auto h-8"
    >
      <div
        class="px-2 py-1 dark:text-zinc-600 text-zinc-300"
        :class="{
          'cursor-grab': !isMoving,
          'cursor-grabbing': isMoving,
        }"
        @mousedown="moveListener"
        @touchstart="moveListener"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="w-4 h-4"
          width="40"
          height="40"
          viewBox="-2 -2 28 28"
          stroke-width="2"
          stroke="currentColor"
          fill="none"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
          <circle cx="5" cy="5" r="1"></circle>
          <circle cx="12" cy="5" r="1"></circle>
          <circle cx="19" cy="5" r="1"></circle>
          <circle cx="5" cy="12" r="1"></circle>
          <circle cx="12" cy="12" r="1"></circle>
          <circle cx="19" cy="12" r="1"></circle>
          <circle cx="5" cy="19" r="1"></circle>
          <circle cx="12" cy="19" r="1"></circle>
          <circle cx="19" cy="19" r="1"></circle>
        </svg>
      </div>
      <CommandBarButton
        role="button"
        title="Close/collapse sidebar"
        @click="emit('close')"
        class="transition"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="h-4 w-4"
          viewBox="-1 -1 22 22"
          fill="currentColor"
        >
          <path
            fill-rule="evenodd"
            d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
            clip-rule="evenodd"
          />
        </svg>
      </CommandBarButton>
    </div>
  </div>
</template>

<style scoped></style>
