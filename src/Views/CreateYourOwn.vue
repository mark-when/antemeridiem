<script setup lang="ts">
import ShadowCard from "./ShadowCard.vue";
</script>

<template>
  <div
    class="flex flex-col gap-2 col-span-1 w-full text-mw-text-muted group"
  >
    <ShadowCard
      ><div class="flex flex-row items-center gap-4 h-10">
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
          class="h-8 w-8"
        >
          <path
            d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
          />
          <circle cx="12" cy="12" r="4" />
        </svg>
        <span>Dial</span>
      </div>
      <div class="flex text-sm">Create and edit visualizations with an in-browser editor.</div>
    </ShadowCard>
  </div>
</template>

<style scoped></style>
