<script setup lang="ts">
import type { DateRange } from "@markwhen/parser";
import { computed, ref } from "vue";
import DateAdjuster from "./DateAdjuster.vue";
import DurationLockButton from "./DurationLockButton.vue";

const props = defineProps<{ modelValue: DateRange }>();

const emit = defineEmits<{
  (event: "update:modelValue", dateRange: DateRange): void;
}>();

const isInstant = computed(
  () => props.modelValue.fromDateTime === props.modelValue.toDateTime
);

const durationLocked = ref(true);
</script>

<template>
  <div class="flex flex-row">
    <DateAdjuster v-model="modelValue.fromDateTime"></DateAdjuster>
    <div class="flex flex-col items-center justify-center px-1">
      <DurationLockButton v-model="durationLocked"></DurationLockButton>
    </div>
    <DateAdjuster v-model="modelValue.toDateTime"></DateAdjuster>
  </div>
</template>

<style scoped></style>
