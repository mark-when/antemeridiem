<template>
  <div
    class="duration-timeline text-xs font-medium text-zinc-500 dark:text-zinc-400"
  >
    <div class="start-date border-l px-2 dark:border-zinc-700 border-zinc-200">
      {{ startDate }}
    </div>
    <div class="duration relative py-2">
      <div
        class="absolute left-0 top-0 h-1/2 w-px dark:bg-zinc-700 bg-zinc-200"
      ></div>
      <span class="dark:bg-zinc-900 bg-zinc-100 px-2 rounded-sm relative z-10">{{
        duration
      }}</span>
      <div
        class="absolute top-1/2 h-px dark:bg-zinc-700 bg-zinc-200 w-full"
      ></div>
      <div
        class="absolute right-0 bottom-0 h-1/2 w-px dark:bg-zinc-700 bg-zinc-200"
      ></div>
    </div>
    <div class="end-date border-r px-2 dark:border-zinc-700 border-zinc-200">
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
