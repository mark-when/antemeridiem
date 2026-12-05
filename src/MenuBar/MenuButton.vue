<script setup lang="ts">
defineProps<{ item: any }>();
</script>

<template>
  <button
    class="shrink-0 flex flex-row items-center w-full px-2 py-px transition-all duration-100 bg-zinc-50 disabled:hover:bg-zinc-50 disabled:text-zinc-400 dark:disabled:hover:bg-zinc-800 dark:disabled:text-zinc-500 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 font-medium"
    :disabled="item.disabled"
    @click="item.click"
    style="text-overflow: ellipsis; white-space: nowrap; overflow: hidden"
  >
    <div
      class="h-4 w-4 ml-2 mr-4"
      v-html="item.icon"
      v-if="!item.loading"
    ></div>
    <div class="h-4 w-4 ml-2 mr-4" v-else>
      <svg
        class="animate-spin h-full w-full"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          class="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          stroke-width="4"
        ></circle>
        <path
          class="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        ></path>
      </svg>
    </div>
    <div :class="{ 'font-bold': item.bold, 'text-sm': item.small }">
      {{ item.text }}
    </div>
  </button>
</template>

<style scoped></style>
