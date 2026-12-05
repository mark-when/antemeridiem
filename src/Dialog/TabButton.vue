<script setup lang="ts">
const props = defineProps<{ selected: boolean }>();
</script>

<template>
  <button
    class="py-1 px-2 lg:mx-2 rounded-sm flex flex-row items-center snap-start hover:bg-zinc-100 dark:hover:bg-zinc-800"
    :class="{
      'text-zinc-600 dark:text-zinc-400 active:text-zinc-800 dark:active:text-zinc-300':
        !selected,
      'dark:bg-zinc-800 text-zinc-800 dark:text-zinc-100 border-zinc-400 bg-zinc-100':
        selected,
    }"
    @click="$emit('click')"
  >
    <div class="flex flex-row gap-2 items-center w-full">
      <slot></slot>
    </div>
  </button>
</template>

<style scoped></style>
