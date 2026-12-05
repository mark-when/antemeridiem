<script setup lang="ts">
const props = defineProps<{ active: boolean; secondary: boolean }>();
</script>

<template>
  <button
    v-bind="$attrs"
    class="mx-2 pb-px flex items-stretch text-zinc-600 dark:text-zinc-300 group shrink-0 grow rounded-sm overflow-hidden"
    style="font-size: 90%"
  >
    <div
      :class="{
        'bg-zinc-100 dark:bg-zinc-800': active,
      }"
      class="px-2 py-[2px] flex items-center gap-2 storageButtonInner w-full group-hover:bg-zinc-100 dark:group-hover:bg-zinc-700/50 rounded-sm"
    >
      <slot></slot>
    </div>
  </button>
</template>

<style scoped>
.storageButtonInner {
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
</style>
