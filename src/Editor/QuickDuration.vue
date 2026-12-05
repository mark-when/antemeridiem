<script setup lang="ts">
export type QuickDurationAmount = ":15" | ":30" | "1 hr" | "1 day" | "1 week";
const props = defineProps<{ modelValue: QuickDurationAmount }>();
const emit = defineEmits<{
  (event: "update:modelValue", duration: QuickDurationAmount): void;
}>();

const amounts = [
  ":15",
  ":30",
  "1 hr",
  "1 day",
  "1 week",
] as QuickDurationAmount[];
</script>

<template>
  <div
    class="rounded-sm flex flex-row items-center dark:bg-zinc-700 bg-zinc-200 mt-px"
  >
    <button
      @click="emit('update:modelValue', amount)"
      class="rounded-sm hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900 dark:hover:text-zinc-100 px-2 text-sm font-bold"
      v-for="amount in amounts"
      :class="{
        'bg-zinc-50 dark:bg-zinc-800': amount === modelValue,
        'bg-zinc-200 dark:bg-zinc-700': amount !== modelValue,
      }"
    >
      {{ amount }}
    </button>
  </div>
</template>

<style scoped></style>
