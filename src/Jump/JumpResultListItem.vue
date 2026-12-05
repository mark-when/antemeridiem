<script setup lang="ts">
const emit = defineEmits<{ (event: "click"): void }>();
const props = defineProps<{
  selected: boolean;
  last: boolean;
}>();
</script>

<template>
  <div
    class="px-2 font-bold py-1 flex flex-col hover:bg-theme-700 dark:hover:bg-theme-600 hover:text-white"
    :class="{
      'bg-theme-700 text-white dark:bg-theme-600': selected,
      'dark:text-zinc-200': !selected,
      'rounded-b': last,
    }"
    role="button"
    @click="emit('click')"
  >
    <div class="flex flex-row shrink">
      <div
        class=""
        style="text-overflow: ellipsis; white-space: nowrap; overflow: hidden"
      >
        <slot></slot>
      </div>
      <div class="ml-auto flex items-center justify-center pl-1">
        <slot name="right"></slot>
      </div>
    </div>
    <slot name="bottom"></slot>
  </div>
</template>

<style scoped></style>
