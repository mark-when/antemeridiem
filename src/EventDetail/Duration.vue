<template>
  <div
    class="duration-timeline text-xs font-medium text-mw-text-muted"
  >
    <div class="start-date border-l px-2 border-mw-border">
      {{ startDate }}
    </div>
    <div class="duration relative py-2">
      <div
        class="absolute left-0 top-0 h-1/2 w-px bg-mw-border"
      ></div>
      <span class="bg-mw-secondary px-2 rounded-sm relative z-10">{{
        duration
      }}</span>
      <div
        class="absolute top-1/2 h-px bg-mw-border w-full"
      ></div>
      <div
        class="absolute right-0 bottom-0 h-1/2 w-px bg-mw-border"
      ></div>
    </div>
    <div class="end-date border-r px-2 border-mw-border">
      {{ endDate }}
    </div>
  </div>
</template>

<script setup lang="ts">
interface Props {
  startDate: string;
  endDate: string;
  duration: string;
}

withDefaults(defineProps<Props>(), {
  startDate: "2025",
  endDate: "2026",
  duration: "1 year",
});
</script>

<style scoped>
.duration-timeline {
  display: grid;
  grid-template-rows: auto auto auto;
  grid-template-columns: 1fr;
  gap: 0;
}

.duration {
  text-align: center;
  position: relative;
}

.end-date {
  text-align: right;
}
</style>
