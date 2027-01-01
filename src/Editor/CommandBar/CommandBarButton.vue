<script setup lang="ts">
withDefaults(defineProps<{ priority?: 0 | 1 | 2 }>(), { priority: 1 });
</script>

<template>
  <button
    class="p-1 gap-1 flex flex-row items-center disabled:text-mw-text-muted/60 hover:bg-mw-hover text-xs rounded-sm"
  >
    <slot></slot>
  </button>
</template>

<style scoped></style>
