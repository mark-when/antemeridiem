<script setup lang="ts">
import type { DateTime } from "luxon";

import BumpDownButton from "./BumpDownButton.vue";
import BumpUpButton from "./BumpUpButton.vue";

const props = defineProps<{ modelValue: DateTime }>();
const emit = defineEmits<{
  (event: "update:modelValue", dateTime: DateTime): void;
}>();
</script>

<template>
  <div class="dateAdjuster font-bold text-sm group">
    <div class="contents">
      <BumpDownButton class="bumpDown col-span-1"></BumpDownButton>
      <div class="flex flex-row justify-center col-span-1">
        {{ modelValue.year }}
      </div>
      <BumpUpButton class="bumpUp col-span-1"></BumpUpButton>
    </div>
    <div class="contents">
      <BumpDownButton class="bumpDown"></BumpDownButton>
      <div class="flex flex-row justify-center">
        {{ modelValue.monthShort }}
      </div>
      <BumpUpButton class="bumpUp"></BumpUpButton>
    </div>
    <div class="contents">
      <BumpDownButton class="bumpDown"></BumpDownButton>
      <div class="flex flex-row justify-center">{{ modelValue.day }}</div>
      <BumpUpButton class="bumpUp"></BumpUpButton>
    </div>
    <BumpDownButton class="bumpDown"></BumpDownButton>
    <div class="flex flex-row justify-center">
      {{ modelValue.hour < 10 ? `0${modelValue.hour}` : modelValue.hour }}:{{
        modelValue.minute < 10 ? `0${modelValue.minute}` : modelValue.minute
      }}
    </div>
    <BumpUpButton class="bumpUp"></BumpUpButton>
  </div>
</template>

<style scoped>
.dateAdjuster {
  display: grid;
  grid-template-columns: 2fr 3fr 2fr;
}
</style>
