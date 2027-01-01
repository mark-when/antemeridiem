<script setup lang="ts">
const props = defineProps<{ selected: boolean }>();
</script>

<template>
  <button
    class="py-mw-button-y px-mw-button-x lg:mx-mw-dialog rounded-sm flex flex-row items-center snap-start hover:bg-mw-hover"
    :class="{
      'text-mw-text-muted active:text-mw-text':
        !selected,
      'bg-mw-elevated text-mw-text border-mw-border-strong':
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
