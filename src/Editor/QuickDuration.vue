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
    class="rounded-sm flex flex-row items-center bg-mw-secondary mt-px"
  >
    <button
      @click="emit('update:modelValue', amount)"
      class="rounded-sm hover:bg-mw-hover border-mw-border hover:text-mw-text px-2 text-sm font-bold"
      v-for="amount in amounts"
      :class="{
        'bg-mw-elevated text-mw-text': amount === modelValue,
        'bg-mw-secondary text-mw-text-muted': amount !== modelValue,
      }"
    >
      {{ amount }}
    </button>
  </div>
</template>

<style scoped></style>
