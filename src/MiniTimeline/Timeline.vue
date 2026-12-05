<script setup lang="ts">
import type { DateRange } from "@markwhen/parser";
import { computed } from "vue";

const props = defineProps<{ modelValue: DateRange }>();

const emit = defineEmits<{
  (event: "update:modelValue", dateRange: DateRange): void;
}>();

const timelineRange = computed(() => {
  
})

</script>

<template></template>

<style scoped></style>
