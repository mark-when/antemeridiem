<script setup lang="ts">
withDefaults(defineProps<{ priority?: 0 | 1 | 2 }>(), { priority: 1 });
</script>

<template>
  <button
    class="p-1 gap-1 flex flex-row items-center dark:disabled:text-zinc-600 disabled:text-zinc-400 dark:hover:bg-zinc-700 hover:bg-zinc-200 text-xs rounded-sm"
  >
    <slot></slot>
  </button>
</template>

<style scoped></style>
