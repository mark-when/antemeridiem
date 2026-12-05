<script setup lang="ts">
const props = defineProps<{
  folder?: boolean;
  expanded?: boolean;
  fileType?: ".mw" | ".md";
}>();
</script>

<template>
  <svg
    v-if="folder"
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="size-4 shrink-0"
  >
    <path d="m9 18 6-6-6-6" v-if="!expanded" />
    <path d="m6 9 6 6 6-6" v-if="expanded" />
  </svg>
  <svg
    v-else-if="fileType === '.md'"
    xmlns="http://www.w3.org/2000/svg"
    xmlns:xlink="http://www.w3.org/1999/xlink"
    aria-hidden="true"
    role="img"
    width="1em"
    height="1em"
    viewBox="0 0 24 24"
    class="h-4 w-4 dark:text-slate-400 text-slate-600 shrink-0"
  >
    <g
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
    >
      <path
        d="M8 16V8.5a.5.5 0 0 1 .9-.3l2.7 3.599a.5.5 0 0 0 .8 0l2.7-3.6a.5.5 0 0 1 .9.3V16"
      ></path>
      <rect width="18" height="18" x="3" y="3" rx="2"></rect>
    </g>
  </svg>
  <svg
    v-else-if="fileType === '.mw'"
    xmlns="http://www.w3.org/2000/svg"
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    class="size-4 dark:text-yellow-600 text-yellow-700 shrink-0"
  >
    <g
      fill="none"
      stroke="currentColor"
      stroke-linecap="round"
      stroke-linejoin="round"
      stroke-width="2"
    >
      <path d="M2 6h4m-4 4h4m-4 4h4m-4 4h4"></path>
      <rect width="16" height="20" x="4" y="2" rx="2"></rect>
      <path d="M16 2v20"></path>
    </g>
  </svg>
</template>

<style scoped></style>
