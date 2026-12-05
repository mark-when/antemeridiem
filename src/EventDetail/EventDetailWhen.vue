<script setup lang="ts">
import { humanDuration } from "@/Markwhen/utilities/dateTimeUtilities";
import type { DateRange } from "@markwhen/parser";
import Duration from "./Duration.vue";
import { computed, ref } from "vue";
import { useTimeAgo } from "@vueuse/core";

const props = defineProps<{ dateHtml: string; dateRange: DateRange }>();
const duration = computed(() => humanDuration(props.dateRange));
const from = useTimeAgo(() => props.dateRange.fromDateTime.toJSDate());
const to = useTimeAgo(() => props.dateRange.toDateTime.toJSDate());

const showingDuration = ref(false);
const toggleDuration = () => {
  showingDuration.value = !showingDuration.value;
};
</script>

<template>
  <div class="flex gap-1 flex-col pt-1">
    <Duration
      @click="toggleDuration"
      :duration="showingDuration ? duration : dateHtml"
      class="px-3 cursor-pointer"
      :start-date="from"
      :end-date="to"
    ></Duration>
  </div>
</template>

<style scoped></style>
