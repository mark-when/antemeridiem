<script setup lang="ts">
import {
  dateRangeToString,
  type DisplayScale,
} from "@/Markwhen/utilities/dateTimeUtilities";
import { usePage } from "@/Pages/composables/usePage";
import type { DateFormat, DateRangePart } from "@markwhen/parser";
import { computed } from "vue";

const props = defineProps<{
  range?: DateRangePart;
  scale?: DisplayScale;
  selected: boolean;
  last: boolean;
}>();
const { markwhen } = usePage();

const dateRangeString = computed(
  () =>
    props.range &&
    dateRangeToString(
      props.range,
      props.scale || "day",
      markwhen.header.value.dateFormat as DateFormat
    )
);
</script>

<template>
  <button
    class="px-2 font-bold py-1 flex flex-row font-mono items-start"
    :class="{
      'bg-theme-700 text-white': selected,
      'text-zinc-500 dark:text-zinc-400': !selected,
      'rounded-b': last,
    }"
    v-if="range"
    style="text-overflow: ellipsis; white-space: nowrap; overflow: hidden"
  >
    {{ dateRangeString }}
  </button>
</template>

<style scoped></style>
