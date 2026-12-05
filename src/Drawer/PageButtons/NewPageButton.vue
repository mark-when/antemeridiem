<script setup lang="ts">
import { useIsTouchscreen } from "@/App/composables/useIsTouchscreen";
import { usePageStore } from "@/Pages/pageStore";

const pageStore = usePageStore();
const { canHover } = useIsTouchscreen();
const newPage = () => {
  pageStore.newEmptyPage();
};
</script>

<template>
  <div class="flex items-center justify-center ml-px pb-1">
    <UTooltip text="New tab" arrow>
      <button
        aria-label="New tab"
        @click="newPage"
        :class="{
          'dark:hover:bg-zinc-800 hover:bg-zinc-200 hover:border-inherit dark:hover:border-zinc-700 rounded-sm':
            canHover,
        }"
        class="text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0 p-1 m-[2px] active:text-zinc-800 dark:active:text-zinc-200"
      >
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
          class="h-4 w-4 p-px"
        >
          <path d="M5 12h14" />
          <path d="M12 5v14" />
        </svg>
      </button>
    </UTooltip>
  </div>
</template>

<style scoped></style>
