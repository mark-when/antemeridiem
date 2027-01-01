<script setup lang="ts">
const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ (event: "update:modelValue", v: boolean): void }>();
</script>

<template>
  <button
    @click="emit('update:modelValue', !modelValue)"
    class="flex flex-col items-center justify-center px-px border-transparent border-2 rounded-sm"
    :class="{
      'bg-mw-hover text-mw-text': modelValue,
      'text-mw-text-secondary bg-transparent': !modelValue,
    }"
  >
    <svg
      xmlns="http://www.w3.org/2000/svg"
      class="h-5 w-5"
      width="40"
      height="40"
      viewBox="0 0 24 24"
      stroke-width="2.5"
      stroke="currentColor"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
    >
      <path stroke="none" d="M0 0h24v24H0z" fill="none"></path>
      <path d="M18 16l4 -4l-4 -4"></path>
      <path d="M3 12h18"></path>
      <path d="M3 8v8"></path>
    </svg>
  </button>
</template>

<style scoped></style>
