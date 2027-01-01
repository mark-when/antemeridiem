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
          'hover:bg-mw-hover hover:border-mw-border rounded-sm':
            canHover,
        }"
        class="text-mw-text-muted flex items-center justify-center shrink-0 p-1 m-[2px] active:text-mw-text"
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
